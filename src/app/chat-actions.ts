"use server";

import { auth } from "@/auth";
import { getAccessibleApplication } from "@/lib/access";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { appChannel, publish } from "@/lib/realtime";

export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: "admin" | "client";
  body: string;
  createdAt: string;
};

async function authorize(applicationId: string) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const app = await getAccessibleApplication(session.user, applicationId);
  if (!app?.conversation) return null;
  return { user: session.user, conversationId: app.conversation.id };
}

export async function sendMessage(applicationId: string, body: string): Promise<{ message?: ChatMessage; error?: string }> {
  const ctx = await authorize(applicationId);
  if (!ctx) return { error: "Chat isn't available for this application." };

  const text = String(body ?? "").trim();
  if (!text) return { error: "Message is empty." };
  if (text.length > 2000) return { error: "Message is too long (max 2000 characters)." };
  if (!rateLimit(`chat:${ctx.user.id}`, 30, 60_000)) return { error: "You're sending messages too fast." };

  const row = await db.message.create({
    data: { conversationId: ctx.conversationId, senderId: ctx.user.id, body: text },
    include: { sender: { select: { firstName: true, lastName: true, role: true } } },
  });
  const message: ChatMessage = {
    id: row.id,
    senderId: row.senderId,
    senderName: `${row.sender.firstName} ${row.sender.lastName}`,
    senderRole: row.sender.role,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
  publish(appChannel(applicationId), "message", message);
  return { message };
}

export async function markRead(applicationId: string) {
  const ctx = await authorize(applicationId);
  if (!ctx) return;
  await db.message.updateMany({
    where: { conversationId: ctx.conversationId, readAt: null, senderId: { not: ctx.user.id } },
    data: { readAt: new Date() },
  });
}
