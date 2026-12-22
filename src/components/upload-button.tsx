"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function UploadButton({ applicationId, requirementId }: { applicationId: string; requirementId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (file.size > 10 * 1024 * 1024) {
      setError("File is too large (max 10 MB).");
      e.target.value = "";
      return;
    }
    setBusy(true);
    const body = new FormData();
    body.set("file", file);
    body.set("requirementId", requirementId);
    try {
      const res = await fetch(`/api/applications/${applicationId}/documents`, { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setError(json.error ?? "Upload failed.");
      else router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="hidden" onChange={onPick} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50">
        {busy ? "Uploading…" : "Upload file"}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
