"use client";

import { createContext, useContext, useRef, useState, useTransition } from "react";
import { decide } from "./applications/[id]/actions";

type Mode = "approve" | "decline";
type Target = { id: string; reference: string; client: string; vehicle: string; mode: Mode };
type Toast = { text: string; kind: "ok" | "error" } | null;

const Ctx = createContext<(t: Target) => void>(() => {});

/**
 * One modal + toast for the whole list. It lives above the table, so it stays mounted
 * when a decided row drops out of the current filter and the confirmation isn't lost.
 */
export function DecisionProvider({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [target, setTarget] = useState<Target | null>(null);
  const [toast, setToast] = useState<Toast>(null);

  const open = (t: Target) => {
    setTarget(t);
    dialog.current?.showModal();
  };

  const showToast = (t: NonNullable<Toast>) => {
    clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };

  return (
    <Ctx.Provider value={open}>
      {children}

      <dialog
        ref={dialog}
        onClose={() => setTarget(null)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()} // click on backdrop
        aria-labelledby="decision-title"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-0 shadow-2xl backdrop:bg-slate-900/50"
      >
        {target && (
          <DialogBody
            key={`${target.id}-${target.mode}`}
            target={target}
            onCancel={() => dialog.current?.close()}
            onDone={(text) => {
              dialog.current?.close();
              showToast({ text, kind: "ok" });
            }}
          />
        )}
      </dialog>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-lg ${
            toast.kind === "ok" ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {toast.text}
        </div>
      )}
    </Ctx.Provider>
  );
}

function DialogBody({
  target,
  onCancel,
  onDone,
}: {
  target: Target;
  onCancel: () => void;
  onDone: (message: string) => void;
}) {
  const approving = target.mode === "approve";
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function confirm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const fd = new FormData();
    fd.set("decision", target.mode);
    fd.set("note", note);
    startTransition(async () => {
      const res = await decide(target.id, undefined, fd);
      if (res?.error) setError(res.error);
      else onDone(res?.ok ?? "Done.");
    });
  }

  return (
    <form onSubmit={confirm} className="p-6">
      <h2 id="decision-title" className="text-lg font-bold">
        {approving ? "Approve" : "Decline"} application?
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        <strong>{target.vehicle}</strong> · {target.reference} · {target.client}
      </p>
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
        {approving
          ? "The client is emailed, and chat plus document upload unlock for this application."
          : "The client is emailed your note explaining the decision."}
      </p>

      <label className="mt-4 block">
        <span className="mb-1 block text-sm font-medium text-slate-700">
          Note to client {approving ? "(optional)" : "(required)"}
        </span>
        <textarea
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-end gap-3">
        <button type="button" onClick={onCancel} disabled={pending} className="rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Cancel
        </button>
        <button
          disabled={pending}
          className={`rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
            approving ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
          }`}
        >
          {pending ? "Saving…" : approving ? "Approve" : "Decline"}
        </button>
      </div>
    </form>
  );
}

export function RowActions(props: Omit<Target, "mode"> & { id: string }) {
  const open = useContext(Ctx);
  return (
    <div className="flex gap-2">
      <button
        onClick={() => open({ ...props, mode: "approve" })}
        className="rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
      >
        Approve
      </button>
      <button
        onClick={() => open({ ...props, mode: "decline" })}
        className="rounded-full border border-rose-300 px-3.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
      >
        Decline
      </button>
    </div>
  );
}
