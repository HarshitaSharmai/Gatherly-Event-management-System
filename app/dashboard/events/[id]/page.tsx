import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { Card } from "@/components/ui";
import { EventActions } from "@/components/events/event-actions";
import { ParticipantsPanel } from "@/components/events/participants-panel";
import { RegistrationsChart } from "@/components/events/registrations-chart";
import { getRegistrationState } from "@/lib/availability";
import { parseFormFields } from "@/lib/form-schema";

export const metadata = { title: "Event overview" };
export const dynamic = "force-dynamic";

export default async function EventOverviewPage({ params }: { params: { id: string } }) {
  const org = await requireOrgPage();
  const event = await prisma.event.findFirst({
    where: { id: params.id, orgId: org.id },
    include: { ticketCategories: { orderBy: { sortOrder: "asc" } } },
  });
  if (!event) notFound();

  const stamps = await prisma.registration.findMany({ where: { eventId: event.id }, select: { createdAt: true }, orderBy: { createdAt: "asc" } });
  const perDay = new Map<string, number>();
  for (const s of stamps) { const d = s.createdAt.toISOString().slice(0, 10); perDay.set(d, (perDay.get(d) ?? 0) + 1); }
  const chart = Array.from(perDay, ([date, count]) => ({ date: date.slice(5), count }));

  const state = getRegistrationState(event, event.ticketCategories);
  const fill = event.maxCapacity ? Math.min(100, Math.round((state.totalRegistered / event.maxCapacity) * 100)) : 0;
  const kpis = [
    { label: "Total registrations", value: state.totalRegistered },
    { label: "Seats remaining", value: state.seatsRemaining },
    { label: "Capacity filled", value: `${fill}%` },
  ];

  return (
    <div className="space-y-6">
      {event.takenDown && (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />A platform administrator took this event down. It can&apos;t be published until it is restored.
        </p>
      )}
      <EventActions id={event.id} slug={event.slug} status={event.status} takenDown={event.takenDown} />

      <div className="grid gap-4 sm:grid-cols-3">
        {kpis.map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-sm text-slate-500">{k.label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{k.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">By ticket category</h2>
          <ul className="space-y-3">
            {event.ticketCategories.map((c) => (
              <li key={c.id}>
                <div className="flex justify-between text-sm"><span className="font-medium">{c.name}</span><span className="tabular-nums text-slate-600">{c.registeredCount} / {c.capacity}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-accent" style={{ width: `${c.capacity ? Math.min(100, (c.registeredCount / c.capacity) * 100) : 0}%` }} /></div>
                <p className="mt-0.5 text-xs text-slate-500">{Math.max(0, c.capacity - c.registeredCount)} seats left</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Registrations over time</h2>
          {chart.length === 0 ? <p className="py-16 text-center text-sm text-slate-500">No registrations yet — the chart appears with your first sign-up.</p> : <RegistrationsChart data={chart} />}
        </Card>
      </div>

      <ParticipantsPanel eventId={event.id} tickets={event.ticketCategories.map((t) => ({ id: t.id, name: t.name }))} fields={parseFormFields(event.formFields)} />
    </div>
  );
}
