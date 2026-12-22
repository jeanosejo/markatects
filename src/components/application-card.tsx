import Image from "next/image";
import Link from "next/link";
import {
  BUDGETS,
  CREDIT_BANDS,
  EMPLOYMENTS,
  STATUS_META,
  TRADE_INS,
  VEHICLES,
  labelOf,
} from "@/lib/constants";

export type CardApplication = {
  id: string;
  reference: string;
  status: string;
  vehicle: string;
  budget: string;
  tradeIn: string;
  credit: string;
  employment: string;
  decisionNote: string | null;
  createdAt: Date;
  docsDone: number;
  docsTotal: number;
  unread: number;
};

const CTA: Record<string, string> = {
  approved: "Open chat & documents",
  docs_pending: "Upload documents",
  completed: "View application",
  declined: "View details",
};

export default function ApplicationCard({ app }: { app: CardApplication }) {
  const status = STATUS_META[app.status] ?? STATUS_META.submitted;
  const unlocked = ["approved", "docs_pending", "completed"].includes(app.status);
  const pct = app.docsTotal ? Math.round((app.docsDone / app.docsTotal) * 100) : 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-md">
      <div className="relative bg-gradient-to-b from-slate-100 to-white px-6 pt-5">
        <span className={`absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>
          {status.label}
        </span>
        <Image
          src={`/images/vehicles/${app.vehicle}.png`}
          alt={`${labelOf(VEHICLES, app.vehicle)} illustration`}
          width={329}
          height={280}
          className="mx-auto h-40 w-auto object-contain"
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{labelOf(VEHICLES, app.vehicle)}</h2>
          <p className="text-sm text-slate-500">
            {app.reference} · {app.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <Item label="Budget" value={labelOf(BUDGETS, app.budget)} />
          <Item label="Trade-in" value={labelOf(TRADE_INS, app.tradeIn)} />
          <Item label="Credit" value={labelOf(CREDIT_BANDS, app.credit)} />
          <Item label="Employment" value={labelOf(EMPLOYMENTS, app.employment)} />
        </dl>

        {app.status === "declined" && app.decisionNote && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{app.decisionNote}</p>
        )}

        {unlocked && app.docsTotal > 0 && (
          <div>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-600">
              <span>Documents</span>
              <span>{app.docsDone} of {app.docsTotal} uploaded</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-2">
          <Link
            href={`/applications/${app.id}`}
            className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
          >
            {CTA[app.status] ?? "View status"}
          </Link>
          {unlocked && app.unread > 0 && (
            <span className="rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold text-white" title="Unread messages">
              {app.unread} new
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="font-medium text-slate-800">{value}</dd>
    </div>
  );
}
