import type { EventStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { statusActionSchema } from "@/lib/validators";

// action -> [allowed current statuses, next status]
const TRANSITIONS: Record<string, [EventStatus[], EventStatus]> = {
  publish: [["DRAFT"], "PUBLISHED"],
  unpublish: [["PUBLISHED", "CLOSED"], "DRAFT"],
  close: [["PUBLISHED"], "CLOSED"],
  reopen: [["CLOSED"], "PUBLISHED"],
  cancel: [["DRAFT", "PUBLISHED", "CLOSED"], "CANCELLED"],
};

export const POST = api<{ params: { id: string } }>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const { action } = statusActionSchema.parse(await req.json());
  const [from, to] = TRANSITIONS[action];

  if (event.takenDown && (action === "publish" || action === "reopen"))
    throw new HttpError(403, "This event was taken down by a platform administrator and cannot be published.");
  if (!from.includes(event.status))
    throw new HttpError(409, `Can't ${action} an event that is ${event.status.toLowerCase()}.`);
  if (action === "publish") {
    const tickets = await prisma.ticketCategory.count({ where: { eventId: event.id } });
    if (tickets === 0) throw new HttpError(400, "Add at least one ticket category before publishing.");
  }

  const updated = await prisma.event.update({ where: { id: event.id }, data: { status: to } });
  return json({ status: updated.status });
});
