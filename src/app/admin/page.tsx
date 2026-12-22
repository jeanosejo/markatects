import Image from "next/image";
import Link from "next/link";
import type { ApplicationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { DecisionProvider, RowActions } from "./decision-provider";
import { BUDGETS, CREDIT_BANDS, STATUS_META, VEHICLES, labelOf } from "@/lib/constants";

export const metadata = { title: "Admin · Markatects" };

const FILTERS: { key: string; label: string; statuses?: ApplicationStatus[] }[] = [
  { key: "pending", label: "Needs review", statuses: ["submitted", "under_review"] },
  { key: "approved", label: "Approved", statuses: ["approved", "docs_pending", "completed"] },
  { key: "declined", label: "Declined", statuses: ["declined"] },
  { key: "all", label: "All" },
];

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status } = await searchParams;
  const filter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];
  const where = filter.statuses ? { status: { in: filter.statuses } } : {};

  const [rows, grouped] = await Promise.all([
    db.application.findMany({
      where,
      orderBy: { createdAt: filter.key === "pending" ? "asc" : "desc" }, // oldest waiting first
      take: 100,
      include: {
        client: { select: { firstName: true, lastName: true, email: true, emailVerifiedAt: true } },
        conversation: { select: { _count: { select: { messages: { where: { readAt: null, sender: { role: "client" } } } } } } },
      },
    }),
    db.application.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = (s?: ApplicationStatus[]) =>
    grouped.filter((g) => !s || s.includes(g.status)).reduce((n, g) => n + g._count, 0);

  return (
    <DecisionProvider>
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Applications</h1>
      <nav className="my-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin?status=${f.key}`}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ring-slate-200 ${
              f.key === filter.key ? "bg-slate-900 text-white" : "bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {f.label} <span className="opacity-60">{count(f.statuses)}</span>
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Vehicle</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Budget</th>
              <th className="px-4 py-3">Credit</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/applications/${a.id}`} className="flex items-center gap-3 font-semibold text-slate-900 hover:text-rose-700">
                    <Image src={`/images/vehicles/${a.vehicle}.png`} alt="" width={56} height={48} className="h-10 w-auto" />
                    <span>
                      {labelOf(VEHICLES, a.vehicle)}
                      <span className="block text-xs font-normal text-slate-500">{a.reference}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {a.client.firstName} {a.client.lastName}
                  <span className="block text-xs text-slate-500">
                    {a.client.email}
                    {!a.client.emailVerifiedAt && <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">unverified</span>}
                  </span>
                </td>
                <td className="px-4 py-3">{labelOf(BUDGETS, a.budget)}</td>
                <td className="px-4 py-3">{labelOf(CREDIT_BANDS, a.credit)}</td>
                <td className="px-4 py-3 whitespace-nowrap">{a.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_META[a.status].className}`}>{STATUS_META[a.status].label}</span>
                  {(a.conversation?._count.messages ?? 0) > 0 && (
                    <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white" title="Unread messages from client">
                      {a.conversation!._count.messages}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {a.status === "submitted" || a.status === "under_review" ? (
                    <RowActions
                      id={a.id}
                      reference={a.reference}
                      client={`${a.client.firstName} ${a.client.lastName}`}
                      vehicle={labelOf(VEHICLES, a.vehicle)}
                    />
                  ) : (
                    <Link href={`/admin/applications/${a.id}`} className="text-xs font-semibold text-slate-500 hover:text-rose-700">
                      View
                    </Link>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Nothing here.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
    </DecisionProvider>
  );
}
