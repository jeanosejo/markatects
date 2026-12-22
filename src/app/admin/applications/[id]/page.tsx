import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { BUDGETS, CREDIT_BANDS, EMPLOYMENTS, STATUS_META, TRADE_INS, VEHICLES, labelOf } from "@/lib/constants";
import ChatPanel from "@/components/chat-panel";
import DocumentStatus, { formatSize } from "@/components/document-status";
import { loadMessages } from "@/lib/chat-data";
import DecisionForm from "./decision-form";
import ReviewButtons from "./review-buttons";

export default async function AdminApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const app = await db.application.findUnique({
    where: { id },
    include: {
      client: true,
      decidedBy: { select: { firstName: true, lastName: true } },
    },
  });
  if (!app) notFound();

  const admin = await requireAdmin();
  const conversation = await db.conversation.findUnique({ where: { applicationId: id }, select: { id: true } });
  const [requirements, messages] = conversation
    ? await Promise.all([
        db.documentRequirement.findMany({
          where: { applicationId: id },
          orderBy: { label: "asc" },
          include: { documents: { orderBy: { createdAt: "desc" } } },
        }),
        loadMessages(conversation.id),
      ])
    : [[], []];

  const [history, otherCount] = await Promise.all([
    db.auditLog.findMany({
      where: { entity: "Application", entityId: id },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { firstName: true, lastName: true } } },
    }),
    db.application.count({ where: { clientId: app.clientId, id: { not: id } } }),
  ]);

  const status = STATUS_META[app.status];
  const open = app.status === "submitted" || app.status === "under_review";
  const rows: [string, string][] = [
    ["Budget", labelOf(BUDGETS, app.budget)],
    ["Trade-in", labelOf(TRADE_INS, app.tradeIn)],
    ["Credit", labelOf(CREDIT_BANDS, app.credit)],
    ["Employment", labelOf(EMPLOYMENTS, app.employment)],
  ];

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <Link href="/admin" className="text-sm font-medium text-slate-500 hover:text-rose-700">← All applications</Link>

      <div className="mt-4 grid gap-6 md:grid-cols-5">
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 md:col-span-3">
          <div className="flex items-center gap-4">
            <Image src={`/images/vehicles/${app.vehicle}.png`} alt="" width={329} height={280} className="h-24 w-auto" />
            <div>
              <h1 className="text-xl font-bold">{labelOf(VEHICLES, app.vehicle)}</h1>
              <p className="text-sm text-slate-500">{app.reference} · {app.createdAt.toLocaleString("en-US")}</p>
              <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
            {rows.map(([k, v]) => (
              <div key={k}><dt className="text-xs uppercase tracking-wide text-slate-400">{k}</dt><dd className="font-medium">{v}</dd></div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 md:col-span-2">
          <h2 className="font-bold">Client</h2>
          <p className="mt-2 font-medium">{app.client.firstName} {app.client.lastName}</p>
          <p className="text-sm text-slate-600">{app.client.email}</p>
          {!app.client.emailVerifiedAt && <p className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Email not verified</p>}
          <p className="text-sm text-slate-600">{app.client.phone}</p>
          {otherCount > 0 && <p className="mt-3 text-sm text-slate-500">{otherCount} other application{otherCount > 1 ? "s" : ""} from this client</p>}
        </section>
      </div>

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-3 font-bold">Decision</h2>
        <DecisionForm
          id={app.id}
          status={app.status}
          open={open}
          summary={
            <p className="text-slate-700">
              {status.label}
              {app.decidedBy && <> by {app.decidedBy.firstName} {app.decidedBy.lastName}</>}
              {app.decidedAt && <> on {app.decidedAt.toLocaleDateString("en-US")}</>}.
              {app.decisionNote && <span className="mt-2 block rounded-lg bg-slate-50 px-4 py-3">{app.decisionNote}</span>}
            </p>
          }
        />
      </section>

      {conversation && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="mb-3 font-bold">Documents</h2>
            <ul className="divide-y divide-slate-100">
              {requirements.map((r) => (
                <li key={r.id} className="py-3">
                  <p className="font-semibold">{r.label}</p>
                  {r.documents.length === 0 ? (
                    <p className="text-sm text-slate-400">Not uploaded yet.</p>
                  ) : (
                    <ul className="mt-2 grid gap-2">
                      {r.documents.map((d) => (
                        <li key={d.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="font-medium hover:text-rose-700 hover:underline">
                              {d.filename} <span className="font-normal text-slate-400">· {formatSize(d.size)}</span>
                            </a>
                            <DocumentStatus status={d.status} />
                          </div>
                          {d.status === "rejected" && d.reviewNote && <p className="mt-1 text-rose-700">{d.reviewNote}</p>}
                          {d.status === "pending" && <ReviewButtons documentId={d.id} />}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <ChatPanel applicationId={app.id} viewerId={admin.id} initialMessages={messages} />
        </div>
      )}

      {history.length > 0 && (
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-3 font-bold">History</h2>
          <ul className="grid gap-2 text-sm text-slate-600">
            {history.map((h) => (
              <li key={h.id}>
                {h.createdAt.toLocaleString("en-US")} — <strong>{h.action.replace("application.", "").replace("_", " ")}</strong>
                {h.actor && <> by {h.actor.firstName} {h.actor.lastName}</>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
