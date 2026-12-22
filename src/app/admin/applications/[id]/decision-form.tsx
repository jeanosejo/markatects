"use client";

import { useActionState, useState } from "react";
import { decide } from "./actions";

export default function DecisionForm({
  id,
  status,
  open,
  summary,
}: {
  id: string;
  status: string;
  open: boolean;
  summary: React.ReactNode;
}) {
  const [state, action, pending] = useActionState(decide.bind(null, id), undefined);
  // controlled: React resets uncontrolled fields after an action, which would erase the note on error
  const [note, setNote] = useState("");

  // This component stays mounted after a decision so the confirmation below survives
  // the page refresh; only the form controls are swapped for the decided summary.
  const banner = state?.ok && (
    <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{state.ok}</p>
  );
  if (!open) {
    return (
      <>
        {banner}
        {summary}
      </>
    );
  }

  return (
    <form action={action} className="grid gap-3">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Note to client (required when declining)</span>
        <textarea
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
        />
      </label>
      {state?.error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{state.error}</p>}
      {banner}
      <div className="flex flex-wrap gap-3">
        <button name="decision" value="approve" disabled={pending} className="rounded-full bg-emerald-600 px-5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Approve</button>
        <button name="decision" value="decline" disabled={pending} className="rounded-full bg-rose-600 px-5 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">Decline</button>
        {status === "submitted" && (
          <button name="decision" value="review" disabled={pending} className="rounded-full border border-slate-300 px-5 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50">Mark under review</button>
        )}
      </div>
    </form>
  );
}
