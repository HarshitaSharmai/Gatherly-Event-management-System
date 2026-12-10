import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { LandingRenderer, type PublicEvent } from "@/components/landing/landing-renderer";
import { RegistrationWidget } from "@/components/landing/registration-widget";
import { getRegistrationState } from "@/lib/availability";
import { parseFormFields } from "@/lib/form-schema";
import { parseLandingConfig } from "@/lib/landing";

export const dynamic = "force-dynamic"; // seat counts must always be live

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const e = await prisma.event.findUnique({ where: { slug: params.slug }, select: { title: true, description: true, status: true, takenDown: true } });
  if (!e || e.status === "DRAFT" || e.takenDown) return { title: "Event not found" };
  return { title: e.title, description: e.description.slice(0, 160) };
}

export default async function PublicEventPage({ params, searchParams }: { params: { slug: string }; searchParams: { preview?: string } }) {
  const event = await prisma.event.findUnique({
    where: { slug: params.slug },
    include: { ticketCategories: { orderBy: { sortOrder: "asc" } }, org: { select: { isActive: true } } },
  });
  if (!event) notFound();

  // Drafts (and taken-down events) are visible only to the owning organisation with ?preview=true.
  const viewer = searchParams.preview === "true" ? await getCurrentUser() : null;
  const isOwnerPreview = !!viewer && viewer.id === event.orgId;
  const visible = (event.status !== "DRAFT" && !event.takenDown && event.org.isActive) || isOwnerPreview;
  if (!visible) notFound();

  const state = getRegistrationState(event, event.ticketCategories);
  const config = parseLandingConfig(event.landingConfig, event.title);
  const fields = parseFormFields(event.formFields);
  const publicEvent: PublicEvent = {
    title: event.title, description: event.description, category: event.category, date: event.date.toISOString(),
    startTime: event.startTime, endTime: event.endTime, mode: event.mode, venue: event.venue, organizerName: event.organizerName,
    bannerUrl: event.bannerUrl, logoUrl: event.logoUrl, galleryUrls: event.galleryUrls, promoVideoUrl: event.promoVideoUrl,
  };
  const tickets = event.ticketCategories.map((t) => ({
    id: t.id, name: t.name, description: t.description, capacity: t.capacity,
    remaining: state.categories.find((c) => c.id === t.id)?.remaining ?? 0,
  }));
  const dark = config.background === "dark";

  return (
    <>
      {isOwnerPreview && (
        <div className="sticky top-0 z-40 flex items-center justify-center gap-3 bg-ink px-4 py-2 text-sm text-white">
          <span>Preview mode{event.status === "DRAFT" ? " — this event is a draft and not public yet" : ""}.</span>
          <Link className="underline" href={`/dashboard/events/${event.id}`}>Back to dashboard</Link>
        </div>
      )}
      <LandingRenderer
        event={publicEvent} config={config}
        registration={
          <RegistrationWidget
            slug={event.slug} tickets={tickets} fields={fields} state={state} brand={config.themeColor}
            previewNote={isOwnerPreview && event.status === "DRAFT" ? "Preview only — publish the event to open registration." : undefined}
            surface={dark ? "#141b29" : "#ffffff"} fg={dark ? "#e8ecf3" : "#161a22"} line={dark ? "rgba(255,255,255,.14)" : "rgba(0,0,0,.12)"} muted={dark ? "#9aa4b5" : "#566070"}
          />
        }
      />
    </>
  );
}
