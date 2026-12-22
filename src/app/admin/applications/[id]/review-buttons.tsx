"use client";

import { useState, useTransition } from "react";
import { reviewDocument } from "./doc-actions";

export default function ReviewButtons({ documentId }: { documentId: string }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run(decision: "accept" | "reject") {
    setError("");
    startTransition(async () => {
      const res = await reviewDocument(documentId, decision, note);
      if (res.error) setError(res.error);
      else setRejecting(false);
    });
  }

  if (rejecting) {
    return (
      <div className="mt-2 grid gap-2">
        <input
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          placeholder="What's wrong with this file?"
          aria-label="Rejection reason"
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-rose-500"
        />
        <div className="flex gap-2">
          <button disabled={pending} onClick={() => run("reject")} className="rounded-full bg-rose-600 px-4 py-1 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">Confirm reject</button>
          <button disabled={pending} onClick={() => setRejecting(false)} className="rounded-full border border-slate-300 px-4 py-1 text-sm font-semibold text-slate-700">Cancel</button>
        </div>
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      </div>
    );
  }
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <button disabled={pending} onClick={() => run("accept")} className="rounded-full bg-emerald-600 px-4 py-1 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Accept</button>
        <button disabled={pending} onClick={() => setRejecting(true)} className="rounded-full border border-rose-300 px-4 py-1 text-sm font-semibold text-rose-700 hover:bg-rose-50">Reject…</button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
