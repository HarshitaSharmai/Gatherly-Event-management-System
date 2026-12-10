import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { PreviewFrame } from "@/components/builder/preview-frame";
import { getRegistrationState } from "@/lib/availability";
import { parseFormFields } from "@/lib/form-schema";
import { parseLandingConfig } from "@/lib/landing";

export const dynamic = "force-dynamic";
export const metadata = { title: "Preview", robots: { index: false } };

export default async function PreviewFramePage({ params }: { params: { id: string } }) {
  const org = await requireOrgPage();
  const e = await prisma.event.findFirst({ where: { id: params.id, orgId: org.id }, include: { ticketCategories: { orderBy: { sortOrder: "asc" } } } });
  if (!e) notFound();
  const raw = getRegistrationState(e, e.ticketCategories);
  // The editor always shows the "open" look; actual availability is enforced on the live page.
  const state = { ...raw, open: true, code: "OPEN" as const, message: "" };
  return (
    <PreviewFrame
      slug={e.slug} initial={parseLandingConfig(e.landingConfig, e.title)} fields={parseFormFields(e.formFields)} state={state}
      tickets={e.ticketCategories.map((t) => ({ id: t.id, name: t.name, description: t.description, capacity: t.capacity, remaining: raw.categories.find((c) => c.id === t.id)?.remaining ?? 0 }))}
      event={{
        title: e.title, description: e.description, category: e.category, date: e.date.toISOString(), startTime: e.startTime, endTime: e.endTime,
        mode: e.mode, venue: e.venue, organizerName: e.organizerName, bannerUrl: e.bannerUrl, logoUrl: e.logoUrl, galleryUrls: e.galleryUrls, promoVideoUrl: e.promoVideoUrl,
      }}
    />
  );
}
