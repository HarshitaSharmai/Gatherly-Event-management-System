import { prisma } from "@/lib/db";
import { api, json, HttpError } from "@/lib/http";
import { requireOrg } from "@/lib/auth";
import { eventDetailsSchema, eventDataFromInput } from "@/lib/validators";
import { defaultLandingConfig } from "@/lib/landing";
import { DEFAULT_FORM_FIELDS } from "@/lib/form-schema";

export const POST = api(async (req) => {
  const org = await requireOrg();
  const d = eventDetailsSchema.parse(await req.json());

  if (await prisma.event.findUnique({ where: { slug: d.slug } }))
    throw new HttpError(409, "That URL is already taken.", { slug: "This URL is already taken — try another" });

  const event = await prisma.event.create({
    data: {
      ...eventDataFromInput(d),
      orgId: org.id, // always from the session, never from the request body
      status: "DRAFT",
      maxCapacity: 100,
      landingConfig: defaultLandingConfig(d),
      formFields: DEFAULT_FORM_FIELDS,
      ticketCategories: { create: [{ name: "General", description: "General admission", capacity: 100 }] },
    },
  });
  return json({ id: event.id }, 201);
});
