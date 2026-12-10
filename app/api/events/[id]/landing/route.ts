import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { api, json } from "@/lib/http";
import { getOwnedEvent, requireOrg } from "@/lib/auth";
import { landingConfigSchema } from "@/lib/landing";

// Save the whole landing page structure (template, theme, ordered sections + content)
export const PUT = api<{ params: { id: string } }>(async (req, { params }) => {
  const org = await requireOrg();
  const event = await getOwnedEvent(params.id, org.id);
  const config = landingConfigSchema.parse(await req.json());
  await prisma.event.update({ where: { id: event.id }, data: { landingConfig: config as Prisma.InputJsonObject } });
  return json({ ok: true });
});
