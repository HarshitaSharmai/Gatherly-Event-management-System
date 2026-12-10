import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { EventDetailsForm } from "@/components/events/event-details-form";

export const metadata = { title: "Edit event details" };

export default async function EditEventPage({ params }: { params: { id: string } }) {
  const org = await requireOrgPage();
  const e = await prisma.event.findFirst({ where: { id: params.id, orgId: org.id } });
  if (!e) notFound();
  return (
    <div className="max-w-3xl">
      <EventDetailsForm mode="edit" eventId={e.id} defaults={{
        title: e.title, slug: e.slug, description: e.description, category: e.category, date: e.date.toISOString().slice(0, 10),
        startTime: e.startTime, endTime: e.endTime, mode: e.mode, venue: e.venue, organizerName: e.organizerName,
        contactEmail: e.contactEmail, contactPhone: e.contactPhone, bannerUrl: e.bannerUrl ?? "", logoUrl: e.logoUrl ?? "",
        galleryUrls: e.galleryUrls, promoVideoUrl: e.promoVideoUrl ?? "",
      }} />
    </div>
  );
}
