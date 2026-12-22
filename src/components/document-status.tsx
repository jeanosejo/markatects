const META = {
  pending: { label: "In review", className: "bg-amber-100 text-amber-800" },
  accepted: { label: "Accepted", className: "bg-emerald-100 text-emerald-800" },
  rejected: { label: "Rejected", className: "bg-rose-100 text-rose-800" },
} as const;

export default function DocumentStatus({ status }: { status: keyof typeof META }) {
  const m = META[status];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.className}`}>{m.label}</span>;
}

export const formatSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
