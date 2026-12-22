"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { markRead, sendMessage, type ChatMessage } from "@/app/chat-actions";

function mergeLists(prev: ChatMessage[], incoming: ChatMessage[]) {
  const seen = new Set(prev.map((m) => m.id));
  const add = incoming.filter((m) => !seen.has(m.id));
  return add.length ? [...prev, ...add].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : prev;
}

export default function ChatPanel({
  applicationId,
  viewerId,
  initialMessages,
}: {
  applicationId: string;
  viewerId: string;
  initialMessages: ChatMessage[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const everConnected = useRef(false);

  // After router.refresh() the server sends fresh initialMessages. Merge (never replace) so
  // live messages already on screen aren't lost; done during render, per React's guidance.
  const [seenInitial, setSeenInitial] = useState(initialMessages);
  if (seenInitial !== initialMessages) {
    setSeenInitial(initialMessages);
    setMessages((prev) => mergeLists(prev, initialMessages));
  }
  const merge = useCallback((incoming: ChatMessage[]) => setMessages((prev) => mergeLists(prev, incoming)), []);

  useEffect(() => {
    markRead(applicationId);
    const es = new EventSource(`/api/applications/${applicationId}/events`);
    es.onopen = () => {
      setLive(true);
      if (everConnected.current) router.refresh(); // catch up on anything missed while offline
      everConnected.current = true;
    };
    es.onerror = () => setLive(false);
    es.addEventListener("message", (e) => {
      const m = JSON.parse((e as MessageEvent).data) as ChatMessage;
      merge([m]);
      if (m.senderId !== viewerId && document.visibilityState === "visible") markRead(applicationId);
    });
    es.addEventListener("document", () => router.refresh());
    return () => es.close();
  }, [applicationId, viewerId, merge, router]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length]);

  function send() {
    const text = draft.trim();
    if (!text || pending) return;
    setError("");
    startTransition(async () => {
      const res = await sendMessage(applicationId, text);
      if (res.error) return setError(res.error);
      if (res.message) merge([res.message]);
      setDraft("");
    });
  }

  return (
    <section className="flex h-[32rem] flex-col rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <h2 className="font-bold">Chat</h2>
        <span className={`flex items-center gap-1.5 text-xs font-medium ${live ? "text-emerald-700" : "text-slate-400"}`}>
          <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-slate-300"}`} />
          {live ? "Live" : "Reconnecting…"}
        </span>
      </header>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {messages.length === 0 && <p className="pt-10 text-center text-sm text-slate-400">No messages yet. Say hello 👋</p>}
        {messages.map((m) => {
          const mine = m.senderId === viewerId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${mine ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"}`}>
                {!mine && (
                  <p className="mb-0.5 text-xs font-semibold text-slate-500">
                    {m.senderName}{m.senderRole === "admin" && " · Team"}
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 text-[11px] ${mine ? "text-slate-300" : "text-slate-400"}`}>
                  {new Date(m.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <footer className="border-t border-slate-200 p-3">
        {error && <p role="alert" className="mb-2 text-sm text-rose-700">{error}</p>}
        <div className="flex gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Write a message…"
            aria-label="Message"
            className="max-h-32 flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
          />
          <button onClick={send} disabled={pending || !draft.trim()} className="rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
            Send
          </button>
        </div>
      </footer>
    </section>
  );
}
