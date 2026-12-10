import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { settingsSchema } from "@/lib/validators";

// Event-level capacity + registration window
export const PUT = api<{ params: { id: string } }>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const d = settingsSchema.parse(await req.json());

  const total = await prisma.registration.count({ where: { eventId: event.id } });
  if (d.maxCapacity < total)
    throw new HttpError(409, `${total} people have already registered — the limit can't be lower than that.`, {
      maxCapacity: `Cannot be lower than current registrations (${total})`,
    });

  await prisma.event.update({
    where: { id: event.id },
    data: {
      maxCapacity: d.maxCapacity,
      regStartDate: d.regStartDate ? new Date(d.regStartDate) : null,
      regEndDate: d.regEndDate ? new Date(d.regEndDate) : null,
    },
  });
  return json({ ok: true });
});
