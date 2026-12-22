"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { auth, signIn } from "@/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";
import {
  clearSetupCookie,
  issueSetupCookie,
  readSetupCookie,
} from "@/lib/setup-cookie";
import {
  applicationSchema,
  contactSchema,
  passwordSchema,
} from "@/lib/validation";

export type SubmitResult =
  | { ok: true; reference: string; needsPassword: boolean }
  | {
      ok: false;
      code: "invalid" | "account_exists" | "rate_limited";
      error: string;
      fieldErrors?: Record<string, string>;
    };

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeReference() {
  const bytes = randomBytes(6);
  const code = Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("");
  return `MK-${new Date().getFullYear()}-${code}`;
}

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

function flatten(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
}

export async function submitApplication(input: unknown): Promise<SubmitResult> {
  const data = (input ?? {}) as Record<string, unknown>;

  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (typeof data.website === "string" && data.website.length > 0) {
    return { ok: true, reference: "MK-PENDING", needsPassword: false };
  }

  if (!rateLimit(`submit:${await clientIp()}`, 10, 60 * 60_000)) {
    return {
      ok: false,
      code: "rate_limited",
      error: "Too many submissions. Please try again later.",
    };
  }

  const app = applicationSchema.safeParse(data);
  if (!app.success) {
    return {
      ok: false,
      code: "invalid",
      error: "Please complete every step.",
      fieldErrors: flatten(app.error.issues),
    };
  }

  const session = await auth();

  // Logged-in client: attach to their own account, contact details come from it.
  if (session?.user?.id && session.user.role === "client") {
    const created = await createApplication(session.user.id, app.data);
    return { ok: true, reference: created.reference, needsPassword: false };
  }

  const contact = contactSchema.safeParse(data);
  if (!contact.success) {
    return {
      ok: false,
      code: "invalid",
      error: "Please check your contact details.",
      fieldErrors: flatten(contact.error.issues),
    };
  }

  // Never attach an application to an existing account based on email alone.
  const existing = await db.user.findUnique({
    where: { email: contact.data.email },
    select: { id: true },
  });
  if (existing) {
    return {
      ok: false,
      code: "account_exists",
      error: "An account with this email already exists. Please log in to continue.",
    };
  }

  const user = await db.user.create({
    data: { ...contact.data, role: "client" },
  });
  const created = await createApplication(user.id, app.data);
  await issueSetupCookie(user.id);
  return { ok: true, reference: created.reference, needsPassword: true };
}

async function createApplication(
  clientId: string,
  data: ReturnType<typeof applicationSchema.parse>,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await db.application.create({
        data: { ...data, clientId, reference: makeReference() },
        select: { reference: true },
      });
    } catch (e) {
      // retry on the (very unlikely) unique reference collision
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  throw new Error("Could not generate a unique application reference");
}

export async function setFirstPassword(password: string) {
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const userId = await readSetupCookie();
  if (!userId) {
    return {
      error:
        "Your setup session has expired. Use “Forgot password” on the login page to finish creating your account.",
    };
  }

  const user = await db.user.findUnique({ where: { id: userId } });
  // The cookie may only ever set a FIRST password, never overwrite one.
  if (!user || user.passwordHash) {
    await clearSetupCookie();
    return { error: "This account is already set up. Please log in." };
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data) },
  });
  await clearSetupCookie();

  try {
    await signIn("credentials", {
      email: user.email,
      password: parsed.data,
      redirectTo: "/dashboard",
    });
  } catch (e) {
    if (e instanceof AuthError) {
      return { error: "Password saved, but sign-in failed. Please log in." };
    }
    throw e; // NEXT_REDIRECT must propagate
  }
  return {};
}
