"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Badge, Button, Card, ConfirmDialog, EmptyState, StatusBadge } from "@/components/ui";
import { apiFetch, ApiError } from "@/lib/client-api";
import { formatDate } from "@/lib/utils";

export type AdminOrg = { id: string; name: string; email: string; isActive: boolean; createdAt: string; events: number };
export type AdminEvent = { id: string; slug: string; title: string; orgName: string; status: "DRAFT" | "PUBLISHED" | "CLOSED" | "CANCELLED"; takenDown: boolean; date: string; registrations: number };

export function AdminTables({ orgs, events }: { orgs: AdminOrg[]; events: AdminEvent[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "org" | "event"; id: string; to: boolean; label: string } | null>(null);

  async function run() {
    if (!confirm) return;
    setBusy(confirm.id);
    try {
      await apiFetch(confirm.kind === "org" ? `/api/admin/orgs/${confirm.id}` : `/api/admin/events/${confirm.id}`, {
        method: "PATCH", body: confirm.kind === "org" ? { isActive: confirm.to } : { takenDown: confirm.to },
      });
      toast.success("Updated"); router.refresh();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : "Update failed"); }
    finally { setBusy(null); setConfirm(null); }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="orgs-h">
        <h2 id="orgs-h" className="mb-3 text-lg font-semibold">Organizations</h2>
        {orgs.length === 0 ? <EmptyState title="No organizations yet" /> : (
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-2 font-medium">Organization</th><th className="px-4 py-2 font-medium">Events</th><th className="px-4 py-2 font-medium">Joined</th><th className="px-4 py-2 font-medium">Status</th><th className="px-4 py-2" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {orgs.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3"><p className="font-medium">{o.name}</p><p className="text-xs text-slate-500">{o.email}</p></td>
                    <td className="px-4 py-3 tabular-nums">{o.events}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(o.createdAt, { weekday: undefined })}</td>
                    <td className="px-4 py-3">{o.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant={o.isActive ? "outline" : "primary"} loading={busy === o.id} onClick={() => setConfirm({ kind: "org", id: o.id, to: !o.isActive, label: o.name })}>{o.isActive ? "Deactivate" : "Activate"}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section aria-labelledby="events-h">
        <h2 id="events-h" className="mb-3 text-lg font-semibold">All events</h2>
        {events.length === 0 ? <EmptyState title="No events yet" /> : (
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-2 font-medium">Event</th><th className="px-4 py-2 font-medium">Organization</th><th className="px-4 py-2 font-medium">Date</th><th className="px-4 py-2 font-medium">Registrations</th><th className="px-4 py-2 font-medium">Status</th><th className="px-4 py-2" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-medium">{e.status !== "DRAFT" && !e.takenDown ? <Link className="hover:underline" href={`/event/${e.slug}`} target="_blank">{e.title}</Link> : e.title}</td>
                    <td className="px-4 py-3 text-slate-600">{e.orgName}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(e.date, { weekday: undefined })}</td>
                    <td className="px-4 py-3 tabular-nums">{e.registrations}</td>
                    <td className="px-4 py-3"><StatusBadge status={e.status} takenDown={e.takenDown} /></td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant={e.takenDown ? "outline" : "danger"} loading={busy === e.id} onClick={() => setConfirm({ kind: "event", id: e.id, to: !e.takenDown, label: e.title })}>{e.takenDown ? "Restore" : "Take down"}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={run} loading={!!busy} danger={confirm?.to === !(confirm?.kind === "org")}
        title={confirm ? `${confirm.kind === "org" ? (confirm.to ? "Activate" : "Deactivate") : confirm.to ? "Take down" : "Restore"} "${confirm.label}"?` : ""}
        description={confirm?.kind === "org" ? (confirm.to ? "The organization can sign in again and its published events go back online." : "The organization can no longer sign in and its public event pages stop working immediately.") : confirm?.to ? "The event is unpublished and the organizer can't re-publish it until you restore it." : "The organizer will be able to publish this event again (it stays a draft until they do)."}
        confirmLabel="Confirm" />
    </div>
  );
}
