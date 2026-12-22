import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import LoginForm from "./login-form";

export const metadata = { title: "Log in · Markatects" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; reset?: string }>;
}) {
  const { callbackUrl, reset } = await searchParams;
  const session = await auth();
  if (session?.user) redirect(session.user.role === "admin" ? "/admin" : "/dashboard");

  return (
    <main className="mx-auto flex max-w-md flex-1 items-center px-4 py-10">
      <div className="w-full rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200 sm:p-8">
        <h1 className="text-2xl font-bold">Log in</h1>
        <p className="mb-6 mt-1 text-slate-600">Check the status of your applications.</p>
        {reset && (
          <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Password updated. Log in with your new password.
          </p>
        )}
        <LoginForm callbackUrl={callbackUrl ?? "/dashboard"} />
        <p className="mt-6 text-center text-sm text-slate-500">
          New here?{" "}
          <Link href="/apply" className="font-semibold text-rose-700 hover:underline">
            Start an application
          </Link>
        </p>
      </div>
    </main>
  );
}
