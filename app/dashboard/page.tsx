import Link from "next/link";
import { Inbox } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { Card, EmptyState } from "@/components/ui";
import { CreateEventButton, EventList, type EventRow } from "@/components/dashboard/event-list";
import { startOfTodayUTC, timeAgo } from "@/lib/utils";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const org = await requireOrgPage();
  const today = startOfTodayUTC();

  // Every query is scoped by orgId from the session.
  const [events, totalRegistrations, recent] = await Promise.all([
    prisma.event.findMany({ where: { orgId: org.id }, orderBy: { date: "asc" }, include: { _count: { select: { registrations: true } } } }),
    prisma.registration.count({ where: { event: { orgId: org.id } } }),
    prisma.registration.findMany({
      where: { event: { orgId: org.id } }, orderBy: { createdAt: "desc" }, take: 8,
      include: { event: { select: { id: true, title: true } }, ticketCategory: { select: { name: true } } },
    }),
  ]);

  const rows: EventRow[] = events.map((e) => ({
    id: e.id, title: e.title, date: e.date.toISOString(), startTime: e.startTime, venue: e.venue, mode: e.mode,
    status: e.status, takenDown: e.takenDown, registrations: e._count.registrations,
  }));
  const upcoming = rows.filter((e) => new Date(e.date) >= today);
  const past = rows.filter((e) => new Date(e.date) < today).reverse();
  const active = events.filter((e) => e.status === "PUBLISHED").length;

  const kpis = [
    { label: "Events created", value: events.length },
    { label: "Active (published) events", value: active },
    { label: "Total registrations", value: totalRegistrations },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome, {org.name}</h1>
          <p className="text-sm text-slate-600">Here&apos;s what&apos;s happening across your events.</p>
        </div>
        <CreateEventButton />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {kpis.map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-sm text-slate-500">{k.label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{k.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        {events.length === 0 ? (
          <EmptyState title="No events yet" description="Your events will show up here. It takes about five minutes to launch your first one." action={<CreateEventButton />} />
        ) : (
          <EventList upcoming={upcoming} past={past} />
        )}

        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="mb-3 text-lg font-semibold">Recent registrations</h2>
          {recent.length === 0 ? (
            <EmptyState icon={<Inbox className="h-7 w-7" />} title="No registrations yet" description="New sign-ups will appear here as they come in." />
          ) : (
            <Card className="divide-y divide-slate-100">
              {recent.map((r) => (
                <Link key={r.id} href={`/dashboard/events/${r.event.id}`} className="block px-4 py-3 hover:bg-slate-50">
                  <p className="truncate text-sm font-medium">{r.participantName}</p>
                  <p className="truncate text-xs text-slate-500">{r.event.title} · {r.ticketCategory.name}</p>
                  <p className="text-xs text-slate-400">{timeAgo(r.createdAt)}</p>
                </Link>
              ))}
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
