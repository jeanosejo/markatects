"use client";

import { useActionState } from "react";
import { resetPassword } from "./actions";

const input =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200";

export default function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword.bind(null, token), undefined);
  return (
    <form action={action} className="grid gap-4">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">New password</span>
        <input className={input} name="password" type="password" autoComplete="new-password" required minLength={10} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Confirm password</span>
        <input className={input} name="confirm" type="password" autoComplete="new-password" required />
      </label>
      {state?.error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.error}</p>}
      <button disabled={pending} className="rounded-full bg-rose-600 px-6 py-2.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
