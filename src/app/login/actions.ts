"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type LoginState = { error?: string; email?: string } | undefined;

function safePath(value: FormDataEntryValue | null) {
  const v = typeof value === "string" ? value : "";
  // only same-site relative paths; blocks "//evil.com" and "https://..."
  return v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: safePath(formData.get("callbackUrl")),
    });
  } catch (e) {
    if (e instanceof AuthError) {
      // React resets the form after an action, so echo the email back
      return {
        error: "Invalid email or password, or the account is temporarily locked.",
        email: String(formData.get("email") ?? ""),
      };
    }
    throw e; // NEXT_REDIRECT
  }
}
