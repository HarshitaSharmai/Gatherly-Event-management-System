import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { ticketSchema } from "@/lib/validators";

export const POST = api<{ params: { id: string } }>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const d = ticketSchema.parse(await req.json());
  const count = await prisma.ticketCategory.count({ where: { eventId: event.id } });
  if (count >= 20) throw new HttpError(400, "An event can have at most 20 ticket categories.");
  const ticket = await prisma.ticketCategory.create({
    data: { eventId: event.id, name: d.name, description: d.description || null, capacity: d.capacity, sortOrder: count },
  });
  return json(ticket, 201);
});
