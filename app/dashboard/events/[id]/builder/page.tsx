import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { BuilderStudio } from "@/components/builder/builder-studio";
import { parseLandingConfig } from "@/lib/landing";

export const metadata = { title: "Landing page builder" };
export const dynamic = "force-dynamic";

export default async function BuilderPage({ params }: { params: { id: string } }) {
  const org = await requireOrgPage();
  const e = await prisma.event.findFirst({ where: { id: params.id, orgId: org.id }, select: { id: true, slug: true, title: true, landingConfig: true } });
  if (!e) notFound();
  return <BuilderStudio eventId={e.id} slug={e.slug} initial={parseLandingConfig(e.landingConfig, e.title)} />;
}
