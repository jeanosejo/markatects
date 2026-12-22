import { db } from "./db";
import type { ChatMessage } from "@/app/chat-actions";

export async function loadMessages(conversationId: string): Promise<ChatMessage[]> {
  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { sender: { select: { firstName: true, lastName: true, role: true } } },
  });
  return rows.reverse().map((r) => ({
    id: r.id,
    senderId: r.senderId,
    senderName: `${r.sender.firstName} ${r.sender.lastName}`,
    senderRole: r.sender.role,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
  }));
}
