"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { findValidToken } from "@/lib/tokens";
import { passwordSchema } from "@/lib/validation";

export type ResetState = { error?: string } | undefined;

export async function resetPassword(token: string, _prev: ResetState, formData: FormData): Promise<ResetState> {
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) return { error: "Passwords do not match" };
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const t = await findValidToken(token, "reset_password");
  if (!t) return { error: "This link is invalid or has expired. Request a new one." };

  const passwordHash = await hashPassword(parsed.data);
  await db.$transaction([
    db.user.update({
      where: { id: t.userId },
      data: {
        passwordHash,
        failedLogins: 0,
        lockedUntil: null,
        sessionVersion: { increment: 1 }, // logs out every existing session
        emailVerifiedAt: new Date(), // they proved they own the mailbox
      },
    }),
    db.authToken.updateMany({
      where: { userId: t.userId, type: "reset_password", usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);
  redirect("/login?reset=1");
}
