import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { ticketSchema } from "@/lib/validators";

type Ctx = { params: { id: string; ticketId: string } };

async function loadTicket(ctx: Ctx["params"], orgId: string) {
  const event = await getOwnedEvent(ctx.id, orgId); // ownership first…
  const ticket = await prisma.ticketCategory.findFirst({ where: { id: ctx.ticketId, eventId: event.id } }); // …then scope the ticket to that event
  if (!ticket) throw new HttpError(404, "Ticket category not found.");
  return ticket;
}

export const PATCH = api<Ctx>(async (req, { params }) => {
  const org = await requireOrg();
  const ticket = await loadTicket(params, org.id);
  const d = ticketSchema.parse(await req.json());
  if (d.capacity < ticket.registeredCount)
    throw new HttpError(409, `${ticket.registeredCount} seats are already taken in this category.`, {
      capacity: `Cannot be lower than current registrations (${ticket.registeredCount})`,
    });
  const updated = await prisma.ticketCategory.update({
    where: { id: ticket.id },
    data: { name: d.name, description: d.description || null, capacity: d.capacity },
  });
  return json(updated);
});

export const DELETE = api<Ctx>(async (_req, { params }) => {
  const org = await requireOrg();
  const ticket = await loadTicket(params, org.id);
  if (ticket.registeredCount > 0)
    throw new HttpError(409, "This category already has registrations and can't be deleted.");
  await prisma.ticketCategory.delete({ where: { id: ticket.id } });
  return json({ ok: true });
});
