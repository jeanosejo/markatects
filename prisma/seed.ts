import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const db = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");

  if (process.env.NODE_ENV === "production" && (password.length < 12 || password === "change-me-please")) {
    throw new Error("In production ADMIN_PASSWORD must be at least 12 characters and not the placeholder.");
  }

  const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  await db.user.upsert({
    where: { email },
    update: { passwordHash, role: "admin", sessionVersion: { increment: 1 } },
    create: { email, passwordHash, role: "admin", firstName: "Admin", lastName: "User", emailVerifiedAt: new Date() },
  });
  console.log(`Admin ready: ${email}`);
}

main().finally(() => db.$disconnect());
