import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ChatPanel from "@/components/chat-panel";
import DocumentStatus, { formatSize } from "@/components/document-status";
import UploadButton from "@/components/upload-button";
import { getAccessibleApplication } from "@/lib/access";
import { loadMessages } from "@/lib/chat-data";
import { STATUS_META, VEHICLES, labelOf } from "@/lib/constants";
import { db } from "@/lib/db";
import { MAX_FILES_PER_REQUIREMENT } from "@/lib/documents";
import { requireClient } from "@/lib/session";

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireClient();
  const { id } = await params;

  // id AND clientId: guessing another client's id yields a 404.
  const app = await getAccessibleApplication(user, id);
  if (!app) notFound();

  const status = STATUS_META[app.status];
  const unlocked = !!app.conversation;
  const canUpload = ["approved", "docs_pending"].includes(app.status);

  const [requirements, messages] = unlocked
    ? await Promise.all([
        db.documentRequirement.findMany({
          where: { applicationId: id },
          orderBy: { label: "asc" },
          include: { documents: { orderBy: { createdAt: "desc" } } },
        }),
        loadMessages(app.conversation!.id),
      ])
    : [[], []];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <Link href="/dashboard" className="text-sm font-medium text-slate-500 hover:text-rose-700">← My applications</Link>

      <div className="mt-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-5">
          <Image src={`/images/vehicles/${app.vehicle}.png`} alt="" width={329} height={280} className="h-24 w-auto" />
          <div>
            <h1 className="text-xl font-bold">{labelOf(VEHICLES, app.vehicle)} · {app.reference}</h1>
            <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
          </div>
        </div>
        {app.decisionNote && <p className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-slate-700">{app.decisionNote}</p>}
        {!unlocked && app.status !== "declined" && (
          <p className="mt-5 text-sm text-slate-500">Chat and document uploads unlock here once your application is approved.</p>
        )}
      </div>

      {unlocked && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="font-bold">Required documents</h2>
            <p className="mb-4 text-sm text-slate-500">PDF, JPG or PNG · up to 10 MB each.</p>
            <ul className="divide-y divide-slate-100">
              {requirements.map((r) => (
                <li key={r.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold">{r.label}</p>
                    {canUpload && r.documents.length < MAX_FILES_PER_REQUIREMENT && (
                      <UploadButton applicationId={id} requirementId={r.id} />
                    )}
                  </div>
                  {r.documents.length === 0 ? (
                    <p className="mt-1 text-sm text-slate-400">Nothing uploaded yet.</p>
                  ) : (
                    <ul className="mt-2 grid gap-2">
                      {r.documents.map((d) => (
                        <li key={d.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="font-medium text-slate-800 hover:text-rose-700 hover:underline">
                              {d.filename} <span className="font-normal text-slate-400">· {formatSize(d.size)}</span>
                            </a>
                            <DocumentStatus status={d.status} />
                          </div>
                          {d.status === "rejected" && d.reviewNote && <p className="mt-1 text-rose-700">{d.reviewNote}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <ChatPanel applicationId={id} viewerId={user.id} initialMessages={messages} />
        </div>
      )}
    </main>
  );
}
