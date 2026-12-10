import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { eventDetailsSchema, eventDataFromInput } from "@/lib/validators";

type Ctx = { params: { id: string } };

export const GET = api<Ctx>(async (_req, { params }) => {
  const org = await requireOrg();
  return json(await getOwnedEvent(params.id, org.id));
});

// Edit event details
export const PATCH = api<Ctx>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const d = eventDetailsSchema.parse(await req.json());

  const clash = await prisma.event.findFirst({ where: { slug: d.slug, NOT: { id: event.id } }, select: { id: true } });
  if (clash) throw new HttpError(409, "That URL is already taken.", { slug: "This URL is already taken — try another" });

  await prisma.event.update({ where: { id: event.id }, data: eventDataFromInput(d) });
  return json({ ok: true });
});

// Permanently delete (registrations + tickets cascade)
export const DELETE = api<Ctx>(async (_req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  await prisma.event.delete({ where: { id: event.id } });
  return json({ ok: true });
});
