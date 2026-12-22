import { redirect } from "next/navigation";
import { auth } from "@/auth";
import Wizard from "./wizard";

export const metadata = { title: "Get Pre-Approved · Markatects" };

export default async function ApplyPage() {
  const session = await auth();
  if (session?.user?.role === "admin") redirect("/admin");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center px-4 py-10">
      <Wizard loggedInName={session?.user?.name ?? null} />
    </main>
  );
}
