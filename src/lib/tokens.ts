import { createHash, randomBytes } from "node:crypto";
import type { TokenType } from "@prisma/client";
import { db } from "./db";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** Creates a single-use token; only its hash is stored. Returns the raw value for the link. */
export async function createToken(userId: string, type: TokenType, ttlMinutes: number) {
  const raw = randomBytes(32).toString("base64url");
  await db.authToken.updateMany({
    where: { userId, type, usedAt: null },
    data: { usedAt: new Date() }, // newest link wins
  });
  await db.authToken.create({
    data: {
      userId,
      type,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
    },
  });
  return raw;
}

export async function findValidToken(raw: string, type: TokenType) {
  const t = await db.authToken.findUnique({ where: { tokenHash: sha256(raw) } });
  if (!t || t.type !== type || t.usedAt || t.expiresAt < new Date()) return null;
  return t;
}
