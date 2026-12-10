"use client";
import { useState } from "react";
import Link from "next/link";
import { CalendarDays, CalendarPlus, MapPin, Users } from "lucide-react";
import { Button, Card, EmptyState, StatusBadge } from "@/components/ui";
import { cn, formatDate, formatTime } from "@/lib/utils";

export type EventRow = {
  id: string; title: string; date: string; startTime: string; venue: string; mode: "ONLINE" | "OFFLINE";
  status: "DRAFT" | "PUBLISHED" | "CLOSED" | "CANCELLED"; takenDown: boolean; registrations: number;
};

export function EventList({ upcoming, past }: { upcoming: EventRow[]; past: EventRow[] }) {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const rows = tab === "upcoming" ? upcoming : past;
  return (
    <section aria-labelledby="events-heading">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="events-heading" className="text-lg font-semibold">Your events</h2>
        <div role="tablist" className="inline-flex rounded-md bg-slate-200/70 p-0.5 text-sm">
          {(["upcoming", "past"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={cn("rounded px-3 py-1 font-medium capitalize transition-colors", tab === t ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink")}>
              {t} ({t === "upcoming" ? upcoming.length : past.length})
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-8 w-8" />}
          title={tab === "upcoming" ? "No upcoming events" : "No past events yet"}
          description={tab === "upcoming" ? "Create an event to get a shareable registration page." : "Events appear here once their date has passed."}
          action={tab === "upcoming" ? <CreateEventButton /> : undefined}
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((e) => (
            <li key={e.id}>
              <Link href={`/dashboard/events/${e.id}`} className="block">
                <Card className="flex flex-col gap-2 p-4 transition-colors hover:border-accent sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">{e.title}</p>
                      <StatusBadge status={e.status} takenDown={e.takenDown} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{formatDate(e.date)} · {formatTime(e.startTime)}</span>
                      <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{e.mode === "ONLINE" ? "Online" : e.venue}</span></span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm text-slate-600"><Users className="h-4 w-4" />{e.registrations} registered</span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CreateEventButton({ className }: { className?: string }) {
  return (
    <Link href="/dashboard/events/new" className={cn("inline-flex h-10 items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-accent-dark", className)}>
      <CalendarPlus className="h-4 w-4" />Create new event
    </Link>
  );
}
