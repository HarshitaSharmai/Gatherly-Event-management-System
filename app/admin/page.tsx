import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth";
import { Card } from "@/components/ui";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { AdminTables } from "@/components/dashboard/admin-tables";

export const metadata = { title: "Admin panel" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await requireAdminPage();
  const [orgs, events, totalRegistrations] = await Promise.all([
    prisma.user.findMany({ where: { role: "ORG" }, orderBy: { createdAt: "desc" }, include: { _count: { select: { events: true } } } }),
    prisma.event.findMany({ orderBy: { createdAt: "desc" }, include: { org: { select: { name: true } }, _count: { select: { registrations: true } } } }),
    prisma.registration.count(),
  ]);
  const kpis = [
    { label: "Organizations", value: orgs.length },
    { label: "Events", value: events.length },
    { label: "Registrations (platform-wide)", value: totalRegistrations },
  ];
  return (
    <div className="min-h-screen">
      <DashboardNav name={admin.name} homeHref="/admin" badge="Admin" />
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Platform admin</h1>
        <div className="grid gap-4 sm:grid-cols-3">
          {kpis.map((k) => <Card key={k.label} className="p-5"><p className="text-sm text-slate-500">{k.label}</p><p className="mt-1 text-3xl font-semibold tabular-nums">{k.value}</p></Card>)}
        </div>
        <AdminTables
          orgs={orgs.map((o) => ({ id: o.id, name: o.name, email: o.email, isActive: o.isActive, createdAt: o.createdAt.toISOString(), events: o._count.events }))}
          events={events.map((e) => ({ id: e.id, slug: e.slug, title: e.title, orgName: e.org.name, status: e.status, takenDown: e.takenDown, date: e.date.toISOString(), registrations: e._count.registrations }))}
        />
      </div>
    </div>
  );
}
