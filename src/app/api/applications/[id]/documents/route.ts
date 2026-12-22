import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getAccessibleApplication } from "@/lib/access";
import { db } from "@/lib/db";
import {
  MAX_FILES_PER_APPLICATION,
  MAX_FILES_PER_REQUIREMENT,
  MAX_FILE_BYTES,
  recomputeApplicationStatus,
  safeDisplayName,
  sniffType,
} from "@/lib/documents";
import { rateLimit } from "@/lib/rate-limit";
import { appChannel, publish } from "@/lib/realtime";
import { newStorageName, storagePathFor } from "@/lib/storage";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return fail("Unauthorized", 401);
  // Only the owning client uploads; admins review but never upload on a client's behalf.
  if (session.user.role !== "client") return fail("Forbidden", 403);

  const { id } = await params;
  const app = await getAccessibleApplication(session.user, id);
  if (!app) return fail("Not found", 404);
  if (!["approved", "docs_pending"].includes(app.status)) {
    return fail("Documents can't be uploaded for this application right now.", 409);
  }

  if (!rateLimit(`upload:${session.user.id}`, 30, 60 * 60_000)) return fail("Too many uploads. Try again later.", 429);

  // reject oversized bodies before buffering them
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_FILE_BYTES + 100_000) return fail("File is too large (max 10 MB).", 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Invalid upload.", 400);
  }
  const file = form.get("file");
  const requirementId = String(form.get("requirementId") ?? "");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file to upload.", 400);
  if (file.size > MAX_FILE_BYTES) return fail("File is too large (max 10 MB).", 413);

  // the requirement must belong to THIS application
  const requirement = await db.documentRequirement.findFirst({
    where: { id: requirementId, applicationId: id },
    select: { id: true, _count: { select: { documents: true } } },
  });
  if (!requirement) return fail("Unknown document requirement.", 400);
  if (requirement._count.documents >= MAX_FILES_PER_REQUIREMENT) {
    return fail(`You can upload at most ${MAX_FILES_PER_REQUIREMENT} files for one requirement.`, 409);
  }
  if ((await db.document.count({ where: { applicationId: id } })) >= MAX_FILES_PER_APPLICATION) {
    return fail("Upload limit reached for this application.", 409);
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniffType(buf);
  if (!type) return fail("Only PDF, JPG or PNG files are accepted.", 415);

  // random server-side name; the client's filename is display-only
  const relPath = newStorageName(id, type.ext);
  const absPath = storagePathFor(relPath);
  if (!absPath) return fail("Invalid upload.", 400);
  await mkdir(path.dirname(absPath), { recursive: true });
  await writeFile(absPath, buf, { flag: "wx" });

  let doc;
  try {
    doc = await db.document.create({
      data: {
        applicationId: id,
        requirementId: requirement.id,
        uploadedById: session.user.id,
        filename: safeDisplayName(file.name),
        storagePath: relPath,
        mime: type.mime,
        size: buf.length,
      },
      select: { id: true },
    });
  } catch (e) {
    await unlink(absPath).catch(() => {});
    throw e;
  }

  await db.auditLog.create({
    data: { actorId: session.user.id, action: "document.uploaded", entity: "Application", entityId: id, metadata: { documentId: doc.id } },
  });
  await recomputeApplicationStatus(id);
  publish(appChannel(id), "document", { documentId: doc.id });
  return NextResponse.json({ ok: true, id: doc.id });
}
