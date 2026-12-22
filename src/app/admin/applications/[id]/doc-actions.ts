"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { recomputeApplicationStatus } from "@/lib/documents";
import { appChannel, publish } from "@/lib/realtime";
import { requireAdmin } from "@/lib/session";

export async function reviewDocument(documentId: string, decision: "accept" | "reject", note?: string) {
  const admin = await requireAdmin();
  const cleanNote = (note ?? "").trim().slice(0, 500);
  if (decision === "reject" && !cleanNote) return { error: "Tell the client what's wrong with this file." };

  const doc = await db.document.findUnique({
    where: { id: documentId },
    select: { applicationId: true, application: { select: { status: true } } },
  });
  if (!doc) return { error: "Document not found." };
  if (!["approved", "docs_pending", "completed"].includes(doc.application.status)) {
    return { error: "This application isn't open for document review." };
  }

  await db.$transaction([
    db.document.update({
      where: { id: documentId },
      data: { status: decision === "accept" ? "accepted" : "rejected", reviewNote: decision === "reject" ? cleanNote : null },
    }),
    db.auditLog.create({
      data: {
        actorId: admin.id,
        action: `document.${decision === "accept" ? "accepted" : "rejected"}`,
        entity: "Application",
        entityId: doc.applicationId,
        metadata: { documentId, ...(cleanNote && { note: cleanNote }) },
      },
    }),
  ]);
  await recomputeApplicationStatus(doc.applicationId);
  publish(appChannel(doc.applicationId), "document", { documentId });
  revalidatePath(`/admin/applications/${doc.applicationId}`);
  return {};
}
