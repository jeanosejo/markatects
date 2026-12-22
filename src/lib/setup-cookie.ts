import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Short-lived, signed, HTTP-only cookie issued right after a first application.
 * It proves "this browser just created this account", so the same browser can
 * set the first password without an emailed link.
 */
const NAME = "mk_setup";
const TTL_SECONDS = 30 * 60;

function secret() {
  const s = process.env.SETUP_COOKIE_SECRET;
  if (!s) throw new Error("SETUP_COOKIE_SECRET is not set");
  return s;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export async function issueSetupCookie(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const payload = `${userId}.${exp}`;
  const jar = await cookies();
  jar.set(NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

/** Returns the user id if the cookie is present, untampered and unexpired. */
export async function readSetupCookie(): Promise<string | null> {
  const jar = await cookies();
  const raw = jar.get(NAME)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts;
  const expected = sign(`${userId}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
  return userId;
}

export async function clearSetupCookie() {
  (await cookies()).delete(NAME);
}
