import { NextResponse } from "next/server";
import { auth } from "@/auth";

// Coarse route guard. Every query still enforces ownership itself
// (see src/lib/session.ts) — this is only the first line of defence.
export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const user = req.auth?.user;

  if (!user) {
    const url = new URL("/login", req.nextUrl.origin);
    url.searchParams.set("callbackUrl", pathname + search);
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/admin") && user.role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/dashboard/:path*", "/applications/:path*", "/account/:path*", "/admin/:path*"],
};
