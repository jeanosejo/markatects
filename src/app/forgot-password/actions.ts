"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { appUrl, sendMail } from "@/lib/mail";
import { rateLimit } from "@/lib/rate-limit";
import { createToken } from "@/lib/tokens";

export type ForgotState = { sent?: boolean; error?: string } | undefined;

export async function requestReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!rateLimit(`reset:${ip}`, 10, 60 * 60_000) || !rateLimit(`reset:${email.data}`, 3, 60 * 60_000)) {
    return { error: "Too many requests. Please try again later." };
  }

  const user = await db.user.findUnique({ where: { email: email.data } });
  if (user) {
    const token = await createToken(user.id, "reset_password", 60);
    await sendMail({
      to: user.email,
      subject: "Reset your Markatects password",
      text:
        `Hi ${user.firstName},\n\nUse this link to choose a new password (valid for 1 hour):\n` +
        `${appUrl()}/reset-password/${token}\n\nIf you didn't ask for this, you can ignore this email.`,
    });
  }
  // Same answer whether or not the account exists: no account enumeration.
  return { sent: true };
}
