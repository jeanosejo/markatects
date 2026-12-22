import { randomUUID } from "node:crypto";
import path from "node:path";

// UPLOAD_DIR is a runtime setting pointing at a data volume, never at source files, so
// Turbopack must not try to trace/bundle whatever it resolves to.
const root = () =>
  path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR ?? "storage/uploads");

/** Absolute path for a stored file; returns null if it would escape the upload root. */
export function storagePathFor(relative: string) {
  const base = root();
  const abs = path.resolve(/*turbopackIgnore: true*/ base, relative);
  return abs.startsWith(base + path.sep) ? abs : null;
}

/** New random relative path "<applicationId>/<uuid>.<ext>"; the user's filename is never used. */
export function newStorageName(applicationId: string, ext: string) {
  return path.join(/*turbopackIgnore: true*/ applicationId, `${randomUUID()}.${ext}`);
}
