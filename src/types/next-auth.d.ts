import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: "admin" | "client";
    sv?: number;
  }
  interface Session {
    user: { id: string; role: "admin" | "client" } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: "admin" | "client";
    sv?: number;
  }
}
