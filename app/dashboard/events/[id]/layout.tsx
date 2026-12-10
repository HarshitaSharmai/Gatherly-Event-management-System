import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { StatusBadge } from "@/components/ui";
import { EventTabs } from "@/components/events/event-tabs";

export default async function EventWorkspaceLayout({ children, params }: { children: React.ReactNode; params: { id: string } }) {
  const org = await requireOrgPage();
  // Ownership check: another organization's event id resolves to a 404 page.
  const event = await prisma.event.findFirst({ where: { id: params.id, orgId: org.id }, select: { id: true, title: true, status: true, takenDown: true } });
  if (!event) notFound();
  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-ink">← All events</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{event.title}</h1>
          <StatusBadge status={event.status} takenDown={event.takenDown} />
        </div>
      </div>
      <EventTabs id={event.id} />
      {children}
    </div>
  );
}
