import ForgotForm from "./forgot-form";

export const metadata = { title: "Forgot password · Markatects" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex max-w-md flex-1 items-center px-4 py-10">
      <div className="w-full rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200 sm:p-8">
        <h1 className="text-2xl font-bold">Forgot your password?</h1>
        <p className="mb-6 mt-1 text-slate-600">
          Enter your email and we&apos;ll send you a link to choose a new one. This also finishes
          setting up an account if you never created a password.
        </p>
        <ForgotForm />
      </div>
    </main>
  );
}
