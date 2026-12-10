import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { api, json } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { formFieldsSchema } from "@/lib/form-schema";

export const PUT = api<{ params: { id: string } }>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const fields = formFieldsSchema.parse(await req.json());
  await prisma.event.update({ where: { id: event.id }, data: { formFields: fields as Prisma.InputJsonArray } });
  return json({ ok: true });
});
