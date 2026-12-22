import Link from "next/link";
import type { ApplicationStatus } from "@prisma/client";
import ApplicationCard from "@/components/application-card";
import { db } from "@/lib/db";
import { requireClient } from "@/lib/session";

export const metadata = { title: "My applications · Markatects" };

const FILTERS: { key: string; label: string; statuses?: ApplicationStatus[] }[] = [
  { key: "all", label: "All" },
  { key: "review", label: "Under review", statuses: ["submitted", "under_review"] },
  { key: "approved", label: "Approved", statuses: ["approved", "docs_pending", "completed"] },
  { key: "declined", label: "Declined", statuses: ["declined"] },
];

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireClient();
  const { status } = await searchParams;
  const filter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];

  // Ownership is enforced here: every row is scoped to the signed-in client.
  const rows = await db.application.findMany({
    where: {
      clientId: user.id,
      ...(filter.statuses ? { status: { in: filter.statuses } } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      requirements: {
        select: {
          documents: { where: { status: { not: "rejected" } }, select: { id: true }, take: 1 },
        },
      },
      conversation: {
        select: {
          _count: {
            select: { messages: { where: { readAt: null, senderId: { not: user.id } } } },
          },
        },
      },
    },
  });

  const apps = rows.map((a) => ({
    id: a.id,
    reference: a.reference,
    status: a.status,
    vehicle: a.vehicle,
    budget: a.budget,
    tradeIn: a.tradeIn,
    credit: a.credit,
    employment: a.employment,
    decisionNote: a.decisionNote,
    createdAt: a.createdAt,
    docsTotal: a.requirements.length,
    docsDone: a.requirements.filter((r) => r.documents.length > 0).length,
    unread: a.conversation?._count.messages ?? 0,
  }));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My applications</h1>
          <p className="text-slate-600">Hi {user.name?.split(" ")[0]}, here is where each of your applications stands.</p>
        </div>
        <nav className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-slate-200">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={f.key === "all" ? "/dashboard" : `/dashboard?status=${f.key}`}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                f.key === filter.key ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {apps.map((a) => (
          <ApplicationCard key={a.id} app={a} />
        ))}
        <Link
          href="/apply"
          className="flex min-h-64 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center text-slate-500 transition hover:border-rose-400 hover:text-rose-700"
        >
          <span className="text-4xl leading-none">+</span>
          <span className="mt-2 font-semibold">New application</span>
          <span className="text-sm">Your details are already saved</span>
        </Link>
      </div>

      {apps.length === 0 && (
        <p className="mt-8 text-center text-slate-500">
          {filter.key === "all" ? "You have no applications yet." : "No applications match this filter."}
        </p>
      )}
    </main>
  );
}
