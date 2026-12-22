"use server";

import { revalidatePath } from "next/cache";
import type { ApplicationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { appUrl, sendMail } from "@/lib/mail";
import { requireAdmin } from "@/lib/session";

export type DecisionState = { error?: string; ok?: string } | undefined;

const DEFAULT_REQUIREMENTS = ["Government-issued ID", "Proof of income", "Proof of address"];
const OPEN: ApplicationStatus[] = ["submitted", "under_review"];

export async function decide(id: string, _prev: DecisionState, formData: FormData): Promise<DecisionState> {
  // Re-checked here: server actions are public endpoints, not just buttons on a guarded page.
  const admin = await requireAdmin();

  const decision = String(formData.get("decision"));
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  if (!["review", "approve", "decline"].includes(decision)) return { error: "Unknown action." };
  if (decision === "decline" && !note) return { error: "Add a short note so the client knows why." };

  const target: ApplicationStatus =
    decision === "review" ? "under_review" : decision === "approve" ? "approved" : "declined";

  // Atomic guard: only an application that is still open can be decided (no double-decisions).
  const result = await db.$transaction(async (tx) => {
    const moved = await tx.application.updateMany({
      where: { id, status: { in: decision === "review" ? ["submitted"] : OPEN } },
      data:
        decision === "review"
          ? { status: target }
          : { status: target, decisionNote: note || null, decidedById: admin.id, decidedAt: new Date() },
    });
    if (moved.count === 0) return null;

    if (decision === "approve") {
      await tx.conversation.create({ data: { applicationId: id } });
      await tx.documentRequirement.createMany({
        data: DEFAULT_REQUIREMENTS.map((label) => ({ applicationId: id, label })),
      });
    }
    await tx.auditLog.create({
      data: { actorId: admin.id, action: `application.${target}`, entity: "Application", entityId: id, metadata: note ? { note } : undefined },
    });
    return tx.application.findUnique({
      where: { id },
      select: { reference: true, client: { select: { email: true, firstName: true } } },
    });
  });

  if (!result) return { error: "This application was already decided or no longer exists." };

  if (decision !== "review") {
    const link = `${appUrl()}/applications/${id}`;
    await sendMail({
      to: result.client.email,
      subject:
        decision === "approve"
          ? `Your application ${result.reference} was approved`
          : `Update on your application ${result.reference}`,
      text:
        decision === "approve"
          ? `Hi ${result.client.firstName},\n\nGood news — your application ${result.reference} was approved.${note ? `\n\nNote from our team: ${note}` : ""}\n\nLog in to chat with us and upload your documents:\n${link}`
          : `Hi ${result.client.firstName},\n\nWe weren't able to approve application ${result.reference}.\n\nNote from our team: ${note}\n\nYou can review the details here:\n${link}`,
    });
  }

  revalidatePath(`/admin/applications/${id}`);
  revalidatePath("/admin");
  return { ok: decision === "review" ? "Marked as under review." : decision === "approve" ? "Approved. The client has been emailed." : "Declined. The client has been emailed." };
}
