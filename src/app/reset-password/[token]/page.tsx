import Link from "next/link";
import { findValidToken } from "@/lib/tokens";
import ResetForm from "./reset-form";

export const metadata = { title: "Choose a new password · Markatects" };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = await findValidToken(token, "reset_password");

  return (
    <main className="mx-auto flex max-w-md flex-1 items-center px-4 py-10">
      <div className="w-full rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200 sm:p-8">
        {valid ? (
          <>
            <h1 className="text-2xl font-bold">Choose a new password</h1>
            <p className="mb-6 mt-1 text-slate-600">At least 10 characters.</p>
            <ResetForm token={token} />
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Link expired</h1>
            <p className="mt-2 text-slate-600">This reset link is invalid or has already been used.</p>
            <Link href="/forgot-password" className="mt-4 inline-block font-semibold text-rose-700 hover:underline">
              Request a new link
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
