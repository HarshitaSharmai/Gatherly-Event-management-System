import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";

// Activate / deactivate an organization. Deactivated orgs can't sign in and their events go offline.
export const PATCH = api<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { isActive } = z.object({ isActive: z.boolean() }).parse(await req.json());
  const target = await prisma.user.findUnique({ where: { id: params.id } });
  if (!target || target.role !== "ORG") throw new HttpError(404, "Organization not found.");
  if (target.id === admin.id) throw new HttpError(400, "You can't deactivate yourself.");
  await prisma.user.update({ where: { id: target.id }, data: { isActive } });
  return json({ ok: true });
});
