import Link from "next/link";
import { auth, signOut } from "@/auth";

export default async function Header() {
  const session = await auth();
  const user = session?.user;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-bold text-slate-900">
          Mark<span className="text-rose-600">atects</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium text-slate-700">
          {user ? (
            <>
              <Link href={user.role === "admin" ? "/admin" : "/dashboard"} className="hover:text-rose-700">
                {user.role === "admin" ? "Admin" : "My applications"}
              </Link>
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/login" });
                }}
              >
                <button className="rounded-full border border-slate-300 px-4 py-1.5 hover:bg-slate-100">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-rose-700">Log in</Link>
              <Link href="/apply" className="rounded-full bg-rose-600 px-4 py-1.5 text-white hover:bg-rose-700">
                Apply now
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
