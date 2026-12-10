import type { Prisma } from "@prisma/client";

export type ParticipantFilters = { q?: string; ticket?: string; from?: string; to?: string };

/** Shared by the table API and CSV export so both always apply identical filters. */
export function participantWhere(eventId: string, f: ParticipantFilters): Prisma.RegistrationWhereInput {
  const where: Prisma.RegistrationWhereInput = { eventId };
  const q = f.q?.trim();
  if (q) {
    where.OR = [
      { participantName: { contains: q, mode: "insensitive" } },
      { participantEmail: { contains: q, mode: "insensitive" } },
      { participantPhone: { contains: q } },
      { registrationCode: { contains: q, mode: "insensitive" } },
    ];
  }
  if (f.ticket) where.ticketCategoryId = f.ticket;
  const range: Prisma.DateTimeFilter = {};
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) range.gte = new Date(`${f.from}T00:00:00.000Z`);
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) range.lte = new Date(`${f.to}T23:59:59.999Z`);
  if (range.gte || range.lte) where.createdAt = range;
  return where;
}
