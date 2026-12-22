import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

// Credentials provider requires the JWT session strategy in Auth.js.
// `sv` (sessionVersion) lets us revoke every token for a user on demand.
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        if (!rateLimit(`login:${email}`, 20, 15 * 60_000)) return null;

        const user = await db.user.findUnique({ where: { email } });
        if (!user || !user.passwordHash) return null;
        if (user.lockedUntil && user.lockedUntil > new Date()) return null;

        const ok = await verifyPassword(user.passwordHash, password);
        if (!ok) {
          const failed = user.failedLogins + 1;
          await db.user.update({
            where: { id: user.id },
            data:
              failed >= MAX_FAILED
                ? {
                    failedLogins: 0,
                    lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000),
                  }
                : { failedLogins: failed },
          });
          return null;
        }

        if (user.failedLogins > 0 || user.lockedUntil) {
          await db.user.update({
            where: { id: user.id },
            data: { failedLogins: 0, lockedUntil: null },
          });
        }

        return {
          id: user.id,
          email: user.email,
          name: `${user.firstName} ${user.lastName}`,
          role: user.role,
          sv: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.sv = user.sv;
        return token;
      }
      if (!token.id) return null;
      const current = await db.user.findUnique({
        where: { id: String(token.id) },
        select: { sessionVersion: true, role: true },
      });
      if (!current || current.sessionVersion !== token.sv) return null;
      token.role = current.role;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as "admin" | "client";
      return session;
    },
  },
});
