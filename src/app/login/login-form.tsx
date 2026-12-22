"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "./actions";

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200";

export default function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
        <input className={input} name="email" type="email" autoComplete="email" defaultValue={state?.email} required />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Password</span>
        <input className={input} name="password" type="password" autoComplete="current-password" required />
      </label>
      <Link href="/forgot-password" className="-mt-2 justify-self-end text-sm font-medium text-rose-700 hover:underline">
        Forgot password?
      </Link>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.error}</p>
      )}
      <button disabled={pending} className="rounded-full bg-rose-600 px-6 py-2.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
