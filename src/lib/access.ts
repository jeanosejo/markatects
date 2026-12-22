import { db } from "./db";

type Viewer = { id: string; role: "admin" | "client" };

/**
 * The single place that decides "may this user touch this application?".
 * Admins: any application. Clients: only their own. Returns null otherwise,
 * so callers answer 404 and never reveal that the id exists.
 */
export function getAccessibleApplication(viewer: Viewer, applicationId: string) {
  return db.application.findFirst({
    where: viewer.role === "admin" ? { id: applicationId } : { id: applicationId, clientId: viewer.id },
    include: { conversation: true },
  });
}
