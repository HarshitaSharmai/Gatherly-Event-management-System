// Single source of truth for "can people register right now?" — used by the public
// page (to show banners), the ticket widget, AND re-checked inside the DB transaction.
import type { EventStatus } from "@prisma/client";

export type RegCode =
  | "OPEN" | "NOT_PUBLISHED" | "NOT_STARTED" | "ENDED" | "CLOSED" | "SOLD_OUT" | "CANCELLED" | "EVENT_PASSED";

export type RegState = {
  open: boolean;
  code: RegCode;
  message: string;
  /** ISO timestamp for NOT_STARTED, so the client can render it in the visitor's timezone */
  opensAt?: string;
  totalRegistered: number;
  seatsRemaining: number;
  categories: { id: string; remaining: number }[];
};

type EventLike = {
  status: EventStatus; date: Date; maxCapacity: number; regStartDate: Date | null; regEndDate: Date | null;
};
type CategoryLike = { id: string; capacity: number; registeredCount: number };

export function getRegistrationState(event: EventLike, cats: CategoryLike[], now = new Date()): RegState {
  const totalRegistered = cats.reduce((s, c) => s + c.registeredCount, 0);
  const eventRemaining = Math.max(0, event.maxCapacity - totalRegistered);
  const catRemaining = cats.map((c) => ({ id: c.id, remaining: Math.max(0, c.capacity - c.registeredCount) }));
  const sumRemaining = catRemaining.reduce((s, c) => s + c.remaining, 0);
  const seatsRemaining = Math.min(eventRemaining, sumRemaining);
  // A category can never show more seats than the event as a whole has left.
  const categories = catRemaining.map((c) => ({ id: c.id, remaining: Math.min(c.remaining, eventRemaining) }));

  const result = (code: RegCode, message: string, extra: Partial<RegState> = {}): RegState => ({
    open: code === "OPEN", code, message, totalRegistered, seatsRemaining, categories, ...extra,
  });

  const eventEnd = event.date.getTime() + 24 * 3600 * 1000; // event date is a UTC calendar date
  if (event.status === "CANCELLED") return result("CANCELLED", "This event has been cancelled");
  if (event.status === "DRAFT") return result("NOT_PUBLISHED", "This event is not published yet");
  if (event.status === "CLOSED") return result("CLOSED", "Registrations Closed");
  if (event.regStartDate && now < event.regStartDate)
    return result("NOT_STARTED", "Registration opens soon", { opensAt: event.regStartDate.toISOString() });
  if (event.regEndDate && now > event.regEndDate) return result("ENDED", "Registrations Closed");
  if (now.getTime() > eventEnd) return result("EVENT_PASSED", "This event has already taken place");
  if (seatsRemaining <= 0) return result("SOLD_OUT", "Sold Out");
  return result("OPEN", "Registration is open");
}
