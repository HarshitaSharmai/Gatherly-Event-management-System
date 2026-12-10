// Server-side authentication + authorization helpers.
// EVERY route handler / server page calls requireOrg() or requireAdmin() first, and
// every event lookup goes through getOwnedEvent(), which scopes the query by orgId.
// The middleware is only a convenience redirect; this file is the real gate.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "./db";
import { HttpError } from "./http";
import { SESSION_COOKIE, SESSION_MAX_AGE, signToken, verifyToken } from "./jwt";

export async function createSession(user: { id: string; role: Role }) {
  const token = await signToken({ sub: user.id, role: user.role });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function destroySession() {
  cookies().delete(SESSION_COOKIE);
}

const publicUserSelect = {
  id: true, name: true, email: true, phone: true, logoUrl: true, description: true, role: true, isActive: true,
} satisfies Prisma.UserSelect;
export type CurrentUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

/** Returns the signed-in, still-active user, or null. Re-reads the DB so deactivation is immediate. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await verifyToken(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.sub }, select: publicUserSelect });
  if (!user || !user.isActive || user.role !== session.role) return null;
  return user;
}

async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please sign in to continue.");
  if (user.role !== role) throw new HttpError(403, "Forbidden: you do not have access to this resource.");
  return user;
}

/** API/Server-Action guard: throws 401/403 unless an active ORG is signed in. */
export const requireOrg = () => requireRole("ORG");
/** API/Server-Action guard: throws 401/403 unless the platform ADMIN is signed in. */
export const requireAdmin = () => requireRole("ADMIN");

/** Page guards: same checks, but redirect instead of throwing. */
export async function requireOrgPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "ADMIN") redirect("/admin");
  return user;
}
export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}

/**
 * Tenant isolation: load an event ONLY if it belongs to this organization.
 * Missing and foreign events are indistinguishable (both 403), so IDs can't be probed.
 */
export async function getOwnedEvent(eventId: string, orgId: string) {
  const event = await prisma.event.findFirst({ where: { id: eventId, orgId } });
  if (!event) throw new HttpError(403, "Forbidden: you do not have access to this event.");
  return event;
}
