"use client";
// Event-level capacity + registration window, and ticket-category CRUD with a live seat calculator.
import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, ConfirmDialog, Field, Input } from "@/components/ui";
import { apiFetch, ApiError } from "@/lib/client-api";
import { settingsSchema } from "@/lib/validators";

type Ticket = { id: string; name: string; description: string | null; capacity: number; registeredCount: number };
const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function TicketManager({ eventId, initialTickets, maxCapacity: initMax, regStartDate, regEndDate }: {
  eventId: string; initialTickets: Ticket[]; maxCapacity: number; regStartDate: string | null; regEndDate: string | null;
}) {
  const [tickets, setTickets] = useState(initialTickets);
  const [max, setMax] = useState(String(initMax));
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  // Datetime-local values depend on the browser's timezone → set after mount.
  useEffect(() => { setStart(toLocalInput(regStartDate)); setEnd(toLocalInput(regEndDate)); }, [regStartDate, regEndDate]);

  const totalRegistered = tickets.reduce((s, t) => s + t.registeredCount, 0);
  const allocated = tickets.reduce((s, t) => s + t.capacity, 0);
  const maxN = Number(max) || 0;
  const eventLeft = Math.max(0, maxN - totalRegistered);
  const left = (t: Ticket) => Math.min(Math.max(0, t.capacity - t.registeredCount), eventLeft);

  async function saveSettings() {
    const body = { maxCapacity: Number(max), regStartDate: start ? new Date(start).toISOString() : null, regEndDate: end ? new Date(end).toISOString() : null };
    const check = settingsSchema.safeParse(body);
    if (!check.success) { setErrors(Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setErrors({}); setSavingSettings(true);
    try { await apiFetch(`/api/events/${eventId}/settings`, { method: "PUT", body }); toast.success("Capacity and dates saved"); }
    catch (e) { if (e instanceof ApiError && e.fieldErrors) setErrors(e.fieldErrors); toast.error(e instanceof ApiError ? e.message : "Couldn't save"); }
    finally { setSavingSettings(false); }
  }

  return (
    <section className="space-y-4" aria-labelledby="tickets-heading">
      <div>
        <h2 id="tickets-heading" className="text-lg font-semibold">Tickets & capacity</h2>
        <p className="text-sm text-slate-600">All tickets are free. Categories control who registers and how many seats each group gets.</p>
      </div>

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Maximum registrations (whole event)" htmlFor="max" error={errors.maxCapacity}><Input id="max" type="number" min={1} value={max} onChange={(e) => setMax(e.target.value)} aria-invalid={!!errors.maxCapacity} /></Field>
          <Field label="Registration opens" htmlFor="start" hint="Leave empty to open immediately." error={errors.regStartDate}><Input id="start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Registration closes" htmlFor="end" hint="Leave empty for no deadline." error={errors.regEndDate}><Input id="end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} aria-invalid={!!errors.regEndDate} /></Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm">
          <span><b className="tabular-nums">{eventLeft}</b> of <b className="tabular-nums">{maxN}</b> event seats remaining · <b className="tabular-nums">{allocated}</b> allocated across categories</span>
          {allocated < maxN && <span className="text-amber-700">{maxN - allocated} seats aren&apos;t assigned to any category and can&apos;t be booked.</span>}
          {allocated > maxN && <span className="text-slate-500">Categories add up to more than the event limit; the event limit always wins.</span>}
        </div>
        <Button onClick={saveSettings} loading={savingSettings}><Save className="h-4 w-4" />Save capacity & dates</Button>
      </Card>

      <ul className="space-y-3">
        {tickets.map((t) => (
          <TicketRow key={t.id} eventId={eventId} ticket={t} remaining={left(t)}
            onSaved={(u) => setTickets((all) => all.map((x) => (x.id === u.id ? u : x)))}
            onDeleted={() => setTickets((all) => all.filter((x) => x.id !== t.id))} />
        ))}
      </ul>
      <NewTicket eventId={eventId} onCreated={(t) => setTickets((all) => [...all, t])} />
    </section>
  );
}

function TicketRow({ eventId, ticket, remaining, onSaved, onDeleted }: { eventId: string; ticket: Ticket; remaining: number; onSaved: (t: Ticket) => void; onDeleted: () => void }) {
  const [name, setName] = useState(ticket.name);
  const [desc, setDesc] = useState(ticket.description ?? "");
  const [cap, setCap] = useState(String(ticket.capacity));
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const changed = name !== ticket.name || desc !== (ticket.description ?? "") || Number(cap) !== ticket.capacity;

  async function save() {
    const capN = Number(cap);
    if (!Number.isInteger(capN) || capN < 1) return setErr({ capacity: "Enter a whole number of at least 1" });
    if (capN < ticket.registeredCount) return setErr({ capacity: `Can't be lower than current registrations (${ticket.registeredCount})` });
    setErr({}); setBusy(true);
    try {
      const u = await apiFetch<Ticket>(`/api/events/${eventId}/tickets/${ticket.id}`, { method: "PATCH", body: { name, description: desc, capacity: capN } });
      onSaved(u); toast.success("Ticket category saved");
    } catch (e) { if (e instanceof ApiError && e.fieldErrors) setErr(e.fieldErrors); toast.error(e instanceof ApiError ? e.message : "Couldn't save"); }
    finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await apiFetch(`/api/events/${eventId}/tickets/${ticket.id}`, { method: "DELETE" }); onDeleted(); toast.success("Category deleted"); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : "Couldn't delete"); setBusy(false); setConfirm(false); }
  }

  return (
    <li>
      <Card className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_120px]">
          <Field label="Name" error={err.name}><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Description"><Input value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} /></Field>
          <Field label="Seats" error={err.capacity}><Input type="number" min={ticket.registeredCount || 1} value={cap} onChange={(e) => setCap(e.target.value)} aria-invalid={!!err.capacity} /></Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600"><b className="tabular-nums">{ticket.registeredCount}</b> registered · <b className="tabular-nums">{remaining}</b> seats remaining</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={save} loading={busy} disabled={!changed}>Save</Button>
            <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" disabled={busy || ticket.registeredCount > 0} title={ticket.registeredCount > 0 ? "Categories with registrations can't be deleted" : undefined} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" />Delete</Button>
          </div>
        </div>
      </Card>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={busy} danger title={`Delete "${ticket.name}"?`} description="Visitors will no longer be able to pick this category." confirmLabel="Delete category" />
    </li>
  );
}

function NewTicket({ eventId, onCreated }: { eventId: string; onCreated: (t: Ticket) => void }) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [cap, setCap] = useState("50");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function add() {
    const capN = Number(cap);
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Give the category a name";
    if (!Number.isInteger(capN) || capN < 1) e.capacity = "Enter a whole number of at least 1";
    setErr(e); if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const t = await apiFetch<Ticket>(`/api/events/${eventId}/tickets`, { body: { name, description: desc, capacity: capN } });
      onCreated(t); setName(""); setDesc(""); setCap("50"); toast.success("Category added");
    } catch (x) { if (x instanceof ApiError && x.fieldErrors) setErr(x.fieldErrors); toast.error(x instanceof ApiError ? x.message : "Couldn't add"); }
    finally { setBusy(false); }
  }

  return (
    <Card className="space-y-3 border-dashed p-4">
      <p className="text-sm font-medium">Add a ticket category</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_120px_auto] sm:items-start">
        <Field error={err.name}><Input placeholder="e.g. Student Pass" aria-label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
        <Field><Input placeholder="Who is it for? (optional)" aria-label="Description" value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} /></Field>
        <Field error={err.capacity}><Input type="number" min={1} aria-label="Seats" value={cap} onChange={(e) => setCap(e.target.value)} /></Field>
        <Button onClick={add} loading={busy}><Plus className="h-4 w-4" />Add</Button>
      </div>
    </Card>
  );
}
