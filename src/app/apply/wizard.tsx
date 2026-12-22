"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  BUDGETS,
  CREDIT_BANDS,
  EMPLOYMENTS,
  TRADE_INS,
  VEHICLES,
} from "@/lib/constants";
import { setFirstPassword, submitApplication } from "./actions";

type Option = { value: string; label: string };

type Form = {
  vehicle: string;
  budget: string;
  tradeIn: string;
  credit: string;
  employment: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  website: string; // honeypot
};

const EMPTY: Form = {
  vehicle: "car",
  budget: "",
  tradeIn: "",
  credit: "",
  employment: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  website: "",
};

const DRAFT_KEY = "mk_draft";

type Step =
  | { id: "vehicle"; title: string; subtitle: string }
  | { id: "choice"; key: keyof Form; title: string; subtitle: string; options: readonly Option[] }
  | { id: "name"; title: string; subtitle: string }
  | { id: "contact"; title: string; subtitle: string };

const CHOICE_STEPS: Step[] = [
  {
    id: "choice",
    key: "budget",
    title: "What is your budget?",
    subtitle: "Choose an estimate that will fit your budget",
    options: BUDGETS,
  },
  {
    id: "choice",
    key: "tradeIn",
    title: "Do you have a trade-in?",
    subtitle: "If you have a vehicle you want to trade in",
    options: TRADE_INS,
  },
  {
    id: "choice",
    key: "credit",
    title: "What is your estimated credit rating?",
    subtitle: "Choose your best estimate",
    options: CREDIT_BANDS,
  },
  {
    id: "choice",
    key: "employment",
    title: "What is your employment status?",
    subtitle: "Choose your current employment status",
    options: EMPLOYMENTS,
  },
];

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200";
const primaryBtn =
  "rounded-full bg-rose-600 px-6 py-2.5 font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50";
const ghostBtn =
  "rounded-full border border-slate-300 px-6 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-100";

export default function Wizard({ loggedInName }: { loggedInName: string | null }) {
  const router = useRouter();
  const loggedIn = loggedInName !== null;
  const steps: Step[] = [
    { id: "vehicle", title: "Pick your type of vehicle", subtitle: "Select the type of vehicle that you want" },
    ...CHOICE_STEPS,
    ...(loggedIn
      ? []
      : ([
          { id: "name", title: "What is your name?", subtitle: "Enter your first and last name" },
          { id: "contact", title: "Best way to contact you?", subtitle: "Enter your primary email address and phone number" },
        ] as Step[])),
  ];

  const [form, setForm] = useState<Form>(EMPTY);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"form" | "password">("form");
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ text: string; loginLink?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  // restore a draft saved before sending the user off to log in
  useEffect(() => {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    try {
      // browser-only storage can only be read after mount
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({ ...EMPTY, ...JSON.parse(raw) });
      setIndex(steps.length - 1);
    } catch {}
    sessionStorage.removeItem(DRAFT_KEY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (key: keyof Form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  function validateStep(step: Step) {
    const next: Record<string, string> = {};
    if (step.id === "choice" && !form[step.key]) next[step.key] = "Please choose an option";
    if (step.id === "name") {
      if (!form.firstName.trim()) next.firstName = "First name is required";
      if (!form.lastName.trim()) next.lastName = "Last name is required";
    }
    if (step.id === "contact") {
      if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter a valid email address";
      if (!/^[0-9+()\-.\s]{7,25}$/.test(form.phone.trim())) next.phone = "Enter a valid phone number";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function onNext() {
    if (!validateStep(steps[index])) return;
    if (index < steps.length - 1) return setIndex(index + 1);
    submit();
  }

  function submit() {
    setBanner(null);
    startTransition(async () => {
      const res = await submitApplication(form);
      if (res.ok) {
        setReference(res.reference);
        if (res.needsPassword) return setPhase("password");
        router.push("/dashboard");
        return;
      }
      if (res.code === "account_exists") {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...form, website: "" }));
        setBanner({ text: res.error, loginLink: true });
      } else {
        setBanner({ text: res.error });
      }
      if (res.fieldErrors) setErrors(res.fieldErrors);
    });
  }

  if (phase === "password") {
    return <PasswordStep reference={reference} email={form.email} />;
  }

  const step = steps[index];
  const progress = ((index + 1) / steps.length) * 100;
  const last = index === steps.length - 1;

  return (
    <div className="w-full overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
      <div className="h-1.5 bg-slate-100">
        <div className="h-full bg-rose-600 transition-all" style={{ width: `${progress}%` }} />
      </div>
      <div className="p-6 sm:p-10">
        <p className="text-sm font-medium text-slate-500">
          Step {index + 1} of {steps.length}
          {loggedIn && <> · Applying as {loggedInName}</>}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{step.title}</h1>
        <p className="mb-6 text-slate-600">{step.subtitle}</p>

        {step.id === "vehicle" && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {VEHICLES.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => set("vehicle", v.value)}
                aria-pressed={form.vehicle === v.value}
                className={`rounded-xl border-2 p-3 text-center transition ${
                  form.vehicle === v.value
                    ? "border-rose-600 bg-rose-50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <Image src={`/images/vehicles/${v.value}.png`} alt="" width={329} height={280} className="mx-auto h-auto w-full" />
                <span className="mt-2 block font-semibold text-slate-800">{v.label}</span>
              </button>
            ))}
          </div>
        )}

        {step.id === "choice" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {step.options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => set(step.key, o.value)}
                aria-pressed={form[step.key] === o.value}
                className={`rounded-xl border-2 px-4 py-4 text-left font-medium transition ${
                  form[step.key] === o.value
                    ? "border-rose-600 bg-rose-50 text-rose-900"
                    : "border-slate-200 text-slate-800 hover:border-slate-300"
                }`}
              >
                {o.label}
              </button>
            ))}
            {errors[step.key] && <p className="text-sm text-rose-600 sm:col-span-2">{errors[step.key]}</p>}
          </div>
        )}

        {step.id === "name" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" error={errors.firstName}>
              <input className={input} value={form.firstName} autoComplete="given-name" onChange={(e) => set("firstName", e.target.value)} />
            </Field>
            <Field label="Last name" error={errors.lastName}>
              <input className={input} value={form.lastName} autoComplete="family-name" onChange={(e) => set("lastName", e.target.value)} />
            </Field>
          </div>
        )}

        {step.id === "contact" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email address" error={errors.email}>
              <input className={input} type="email" value={form.email} autoComplete="email" onChange={(e) => set("email", e.target.value)} />
            </Field>
            <Field label="Phone number" error={errors.phone}>
              <input className={input} type="tel" value={form.phone} autoComplete="tel" onChange={(e) => set("phone", e.target.value)} />
            </Field>
          </div>
        )}

        {/* honeypot: hidden from people, tempting to bots */}
        <input
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
          name="website"
          value={form.website}
          onChange={(e) => set("website", e.target.value)}
        />

        {banner && (
          <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {banner.text}{" "}
            {banner.loginLink && (
              <Link href="/login?callbackUrl=/apply" className="font-semibold underline">
                Log in
              </Link>
            )}
          </p>
        )}

        <div className="mt-8 flex items-center justify-between">
          <button type="button" className={ghostBtn} disabled={index === 0 || pending} onClick={() => setIndex(index - 1)} style={{ visibility: index === 0 ? "hidden" : "visible" }}>
            Previous
          </button>
          <button type="button" className={primaryBtn} disabled={pending} onClick={onNext}>
            {pending ? "Sending…" : last ? "Get Pre-Approval" : "Next"}
          </button>
        </div>

        {!loggedIn && (
          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link href="/login?callbackUrl=/apply" className="font-semibold text-rose-700 hover:underline">
              Log in
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error && <span className="mt-1 block text-sm text-rose-600">{error}</span>}
    </label>
  );
}

function PasswordStep({ reference, email }: { reference: string; email: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("Passwords do not match");
    setError("");
    startTransition(async () => {
      const res = await setFirstPassword(password);
      if (res?.error) setError(res.error); // success redirects server-side
    });
  }

  return (
    <div className="w-full rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200 sm:p-10">
      <div className="mb-4 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">
        Application received · {reference}
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Create your password</h1>
      <p className="mb-6 mt-1 text-slate-600">
        Set a password for <strong>{email}</strong> to track your application and log in later.
      </p>
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Password">
          <input className={input} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} />
        </Field>
        <Field label="Confirm password">
          <input className={input} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </Field>
        <p className="text-sm text-slate-500">At least 10 characters.</p>
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
        <button className={`${primaryBtn} justify-self-start`} disabled={pending}>
          {pending ? "Saving…" : "Create account & view my application"}
        </button>
      </form>
    </div>
  );
}
