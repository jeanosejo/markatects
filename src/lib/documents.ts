import type { ApplicationStatus } from "@prisma/client";
import { db } from "./db";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_REQUIREMENT = 5;
export const MAX_FILES_PER_APPLICATION = 30;

/** Identify the real file type from its first bytes; never trust the filename or browser MIME. */
export function sniffType(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", ext: "png" };
  }
  return null;
}

export function safeDisplayName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120) || "file";
}

/**
 * Derive the application status from its documents:
 *  all required requirements accepted        -> completed
 *  a requirement only has rejected files     -> docs_pending (client must re-upload)
 *  otherwise                                 -> approved (waiting on / reviewing uploads)
 * Only applies once approved; open or declined applications are left alone.
 */
export async function recomputeApplicationStatus(applicationId: string): Promise<ApplicationStatus | null> {
  const app = await db.application.findUnique({
    where: { id: applicationId },
    select: {
      status: true,
      requirements: { where: { required: true }, select: { documents: { select: { status: true } } } },
    },
  });
  if (!app || !["approved", "docs_pending", "completed"].includes(app.status)) return null;

  const reqs = app.requirements;
  const allAccepted = reqs.length > 0 && reqs.every((r) => r.documents.some((d) => d.status === "accepted"));
  const needsReupload = reqs.some(
    (r) => r.documents.length > 0 && r.documents.every((d) => d.status === "rejected"),
  );
  const next: ApplicationStatus = allAccepted ? "completed" : needsReupload ? "docs_pending" : "approved";
  if (next !== app.status) {
    await db.application.update({ where: { id: applicationId }, data: { status: next } });
  }
  return next;
}
