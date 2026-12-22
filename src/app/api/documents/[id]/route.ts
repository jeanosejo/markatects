import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { auth } from "@/auth";
import { getAccessibleApplication } from "@/lib/access";
import { db } from "@/lib/db";
import { storagePathFor } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const doc = await db.document.findUnique({ where: { id } });
  // same 404 whether the file doesn't exist or belongs to someone else
  if (!doc || !(await getAccessibleApplication(session.user, doc.applicationId))) {
    return new Response("Not found", { status: 404 });
  }

  const abs = storagePathFor(doc.storagePath); // null if it would escape the upload root
  if (!abs) return new Response("Not found", { status: 404 });
  const info = await stat(abs).catch(() => null);
  if (!info) return new Response("Not found", { status: 404 });

  return new Response(Readable.toWeb(createReadStream(abs)) as ReadableStream, {
    headers: {
      "Content-Type": doc.mime,
      "Content-Length": String(info.size),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
      "X-Content-Type-Options": "nosniff",
      // uploaded files can never run script or load anything in the browser
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
