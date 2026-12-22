"use client";

import { useActionState } from "react";
import { requestReset } from "./actions";

export default function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, undefined);

  if (state?.sent) {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-emerald-800">
        If an account exists for that email, a reset link is on its way.
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
        />
      </label>
      {state?.error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.error}</p>}
      <button disabled={pending} className="rounded-full bg-rose-600 px-6 py-2.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
