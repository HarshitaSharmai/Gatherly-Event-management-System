// Participant registration. The seat check, counter increment, duplicate check and insert
// all happen in ONE transaction while holding a row lock on the event, so two visitors
// can never take the last seat at the same time.
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { HttpError, zodFieldErrors } from "./http";
import { getRegistrationState } from "./availability";
import { generateRegistrationCode } from "./codes";
import { buildResponseSchema, parseFormFields } from "./form-schema";

export async function registerParticipant(slug: string, input: { ticketCategoryId: string; responses: unknown }) {
  const event = await prisma.event.findUnique({
    where: { slug },
    include: { org: { select: { isActive: true } } },
  });
  // Drafts, taken-down events and deactivated orgs look like they don't exist.
  if (!event || event.status === "DRAFT" || event.takenDown || !event.org.isActive)
    throw new HttpError(404, "Event not found.");

  // 1. Validate answers against the organiser's own form definition (server-side Zod).
  const fields = parseFormFields(event.formFields);
  const parsed = buildResponseSchema(fields).safeParse(input.responses ?? {});
  if (!parsed.success) {
    const raw = zodFieldErrors(parsed.error);
    const fieldErrors = Object.fromEntries(Object.entries(raw).map(([k, v]) => [`responses.${k}`, v]));
    throw new HttpError(400, "Please fix the highlighted fields.", fieldErrors);
  }
  const answers = parsed.data as Record<string, unknown>;
  const participantName = String(answers.full_name);
  const participantEmail = String(answers.email).toLowerCase();
  const participantPhone = answers.phone ? String(answers.phone) : "";

  // 2. Transaction (retry only if the random code collides on the unique index).
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const registration = await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${event.id} FOR UPDATE`;
          const fresh = await tx.event.findUniqueOrThrow({ where: { id: event.id }, include: { ticketCategories: true } });

          const state = getRegistrationState(fresh, fresh.ticketCategories);
          if (!state.open) throw new HttpError(409, state.message);

          const cat = fresh.ticketCategories.find((c) => c.id === input.ticketCategoryId);
          if (!cat) throw new HttpError(400, "Choose a valid ticket category.", { ticketCategoryId: "Choose a ticket category" });
          if (cat.registeredCount >= cat.capacity)
            throw new HttpError(409, `${cat.name} is sold out. Please pick another ticket category.`, { ticketCategoryId: "Sold out" });

          const dup = await tx.registration.findUnique({
            where: { eventId_participantEmail: { eventId: event.id, participantEmail } },
          });
          if (dup) throw new HttpError(409, "This email is already registered for this event.", { "responses.email": "Already registered" });

          // Guarded increment: affects 0 rows if the category filled up meanwhile.
          const updated = await tx.$executeRaw`
            UPDATE "TicketCategory" SET "registeredCount" = "registeredCount" + 1
            WHERE id = ${cat.id} AND "registeredCount" < "capacity"`;
          if (updated === 0) throw new HttpError(409, `${cat.name} is sold out.`);

          return tx.registration.create({
            data: {
              registrationCode: generateRegistrationCode(),
              eventId: event.id,
              ticketCategoryId: cat.id,
              participantName, participantEmail, participantPhone,
              responses: answers as Prisma.InputJsonObject,
            },
            include: { ticketCategory: true },
          });
        },
        { maxWait: 5000, timeout: 10000 }
      );
      return { registration, event };
    } catch (e) {
      const collision = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
      if (!collision || attempt === 3) throw e;
    }
  }
  throw new HttpError(500, "Could not complete registration.");
}
