import Link from "next/link";
import { requireOrgPage } from "@/lib/auth";
import { EventDetailsForm } from "@/components/events/event-details-form";

export const metadata = { title: "Create event" };

export default async function NewEventPage() {
  const org = await requireOrgPage();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-ink">← Back to dashboard</Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Create a new event</h1>
        <p className="text-sm text-slate-600">Start with the basics. You&apos;ll design the page and registration form next.</p>
      </div>
      <EventDetailsForm mode="create" orgDefaults={{ organizerName: org.name, contactEmail: org.email, contactPhone: org.phone, logoUrl: org.logoUrl ?? "" }} />
    </div>
  );
}
