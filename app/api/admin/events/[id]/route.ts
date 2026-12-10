import { z } from "zod";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";

// Take down (unpublish + lock) or restore an event reported as inappropriate.
export const PATCH = api<{ params: { id: string } }>(async (req, { params }) => {
  await requireAdmin();
  const { takenDown } = z.object({ takenDown: z.boolean() }).parse(await req.json());
  const event = await prisma.event.findUnique({ where: { id: params.id } });
  if (!event) throw new HttpError(404, "Event not found.");
  await prisma.event.update({
    where: { id: event.id },
    data: takenDown ? { takenDown: true, status: event.status === "CANCELLED" ? "CANCELLED" : "DRAFT" } : { takenDown: false },
  });
  return json({ ok: true });
});
