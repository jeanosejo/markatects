export const VEHICLES = [
  { value: "car", label: "Car" },
  { value: "suv", label: "SUV" },
  { value: "van", label: "Van" },
  { value: "truck", label: "Truck" },
] as const;

export const BUDGETS = [
  { value: "under", label: "Under $250 / month" },
  { value: "b250", label: "$250 - 374 / month" },
  { value: "b375", label: "$375 - 500 / month" },
  { value: "over", label: "Over $500 / month" },
] as const;

export const TRADE_INS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Unsure" },
] as const;

export const CREDIT_BANDS = [
  { value: "good", label: "Good (Over 650)" },
  { value: "fair", label: "Fair (550-650)" },
  { value: "poor", label: "Poor (Under 550)" },
  { value: "bankrupt", label: "Current Bankruptcy" },
  { value: "unsure", label: "No Credit / Unsure" },
] as const;

export const EMPLOYMENTS = [
  { value: "employed", label: "Employed" },
  { value: "self", label: "Self-Employed" },
  { value: "student", label: "Student" },
  { value: "retired", label: "Retired / Pension" },
  { value: "other", label: "Other" },
] as const;

export const STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  submitted: { label: "Submitted", className: "bg-slate-100 text-slate-700" },
  under_review: { label: "Under review", className: "bg-amber-100 text-amber-800" },
  approved: { label: "Approved", className: "bg-emerald-100 text-emerald-800" },
  declined: { label: "Declined", className: "bg-rose-100 text-rose-800" },
  docs_pending: { label: "Documents needed", className: "bg-sky-100 text-sky-800" },
  completed: { label: "Completed", className: "bg-emerald-100 text-emerald-800" },
};

export const labelOf = (
  list: readonly { value: string; label: string }[],
  value: string,
) => list.find((i) => i.value === value)?.label ?? value;
