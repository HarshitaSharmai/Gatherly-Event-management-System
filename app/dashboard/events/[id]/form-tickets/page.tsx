import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOrgPage } from "@/lib/auth";
import { FormBuilder } from "@/components/events/form-builder";
import { TicketManager } from "@/components/events/ticket-manager";
import { parseFormFields } from "@/lib/form-schema";

export const metadata = { title: "Registration form & tickets" };
export const dynamic = "force-dynamic";

export default async function FormTicketsPage({ params }: { params: { id: string } }) {
  const org = await requireOrgPage();
  const e = await prisma.event.findFirst({ where: { id: params.id, orgId: org.id }, include: { ticketCategories: { orderBy: { sortOrder: "asc" } } } });
  if (!e) notFound();
  const regs = e.ticketCategories.reduce((s, t) => s + t.registeredCount, 0);
  return (
    <div className="grid gap-10 xl:grid-cols-2">
      <FormBuilder eventId={e.id} initial={parseFormFields(e.formFields)} hasRegistrations={regs > 0} />
      <TicketManager
        eventId={e.id} maxCapacity={e.maxCapacity}
        regStartDate={e.regStartDate?.toISOString() ?? null} regEndDate={e.regEndDate?.toISOString() ?? null}
        initialTickets={e.ticketCategories.map((t) => ({ id: t.id, name: t.name, description: t.description, capacity: t.capacity, registeredCount: t.registeredCount }))}
      />
    </div>
  );
}
