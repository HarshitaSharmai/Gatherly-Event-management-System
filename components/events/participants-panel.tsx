"use client";
import { useEffect, useState } from "react";
import { Download, Search, Users } from "lucide-react";
import { Button, EmptyState, Input, Select, Sheet, Skeleton } from "@/components/ui";
import { QrImage } from "@/components/qr-image";
import { apiFetch } from "@/lib/client-api";
import type { FormField } from "@/lib/form-schema";
import { formatDateTime } from "@/lib/utils";

type Participant = {
  id: string; registrationCode: string; participantName: string; participantEmail: string; participantPhone: string;
  responses: Record<string, unknown>; createdAt: string; ticketCategory: { name: string };
};
type Page = { items: Participant[]; total: number; page: number; pageSize: number };

export function ParticipantsPanel({ eventId, tickets, fields }: { eventId: string; tickets: { id: string; name: string }[]; fields: FormField[] }) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [ticket, setTicket] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Participant | null>(null);

  useEffect(() => { const t = setTimeout(() => { setDebounced(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);

  const params = new URLSearchParams();
  if (debounced) params.set("q", debounced);
  if (ticket) params.set("ticket", ticket);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const filterQs = params.toString();

  useEffect(() => {
    let live = true;
    setLoading(true); setError("");
    const qs = new URLSearchParams(filterQs); qs.set("page", String(page));
    apiFetch<Page>(`/api/events/${eventId}/participants?${qs}`)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Couldn't load participants"))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [eventId, filterQs, page]);

  const csvQs = new URLSearchParams(filterQs); csvQs.set("format", "csv");
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = !!(debounced || ticket || from || to);

  return (
    <section aria-labelledby="participants-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="participants-heading" className="text-lg font-semibold">Participants {data && <span className="text-sm font-normal text-slate-500">({data.total})</span>}</h2>
        <a href={`/api/events/${eventId}/participants?${csvQs}`} download
          className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50">
          <Download className="h-4 w-4" />Export CSV{filtered ? " (filtered)" : ""}
        </a>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_180px_150px_150px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search participants" />
        </div>
        <Select value={ticket} onChange={(e) => { setTicket(e.target.value); setPage(1); }} aria-label="Filter by ticket category">
          <option value="">All ticket categories</option>
          {tickets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
        <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="Registered from" />
        <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="Registered until" />
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : loading && !data ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : data && data.items.length === 0 ? (
        <EmptyState icon={<Users className="h-8 w-8" />} title={filtered ? "No participants match your filters" : "No registrations yet"}
          description={filtered ? "Try clearing the search or date range." : "Share your public link — registrations will appear here."}
          action={filtered ? <Button variant="outline" onClick={() => { setQ(""); setTicket(""); setFrom(""); setTo(""); }}>Clear filters</Button> : undefined} />
      ) : data && (
        <div className={`overflow-x-auto rounded-lg border border-slate-200 bg-white ${loading ? "opacity-60" : ""}`}>
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr><th className="px-4 py-2 font-medium">Participant</th><th className="px-4 py-2 font-medium">Ticket</th><th className="px-4 py-2 font-medium">Registered</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3"><p className="font-medium">{p.participantName}</p><p className="text-xs text-slate-500">{p.participantEmail} · {p.participantPhone || "no phone"}</p></td>
                  <td className="px-4 py-3">{p.ticketCategory.name}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(p.createdAt)}</td>
                  <td className="px-4 py-3 text-right"><Button size="sm" variant="outline" onClick={() => setSelected(p)}>View details</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > data.pageSize && (
        <div className="flex items-center justify-between text-sm">
          <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span className="text-slate-600">Page {page} of {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}

      <Sheet open={!!selected} onClose={() => setSelected(null)} title="Registration details">
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-col items-center gap-2 rounded-lg bg-slate-50 p-4">
              <QrImage value={selected.registrationCode} size={150} />
              <p className="font-mono text-sm font-semibold">{selected.registrationCode}</p>
            </div>
            <dl className="space-y-3 text-sm">
              <Row label="Ticket category" value={selected.ticketCategory.name} />
              <Row label="Registered" value={formatDateTime(selected.createdAt)} />
              {fields.map((f) => <Row key={f.id} label={f.label} value={selected.responses?.[f.id]} />)}
            </dl>
          </div>
        )}
      </Sheet>
    </section>
  );
}

function Row({ label, value }: { label: string; value: unknown }) {
  const isUrl = typeof value === "string" && (value.startsWith("/uploads/") || value.startsWith("https://"));
  const text = Array.isArray(value) ? value.join(", ") : value == null || value === "" ? "—" : String(value);
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{isUrl ? <a href={text} target="_blank" rel="noreferrer" className="text-accent underline">Open file</a> : text}</dd>
    </div>
  );
}
