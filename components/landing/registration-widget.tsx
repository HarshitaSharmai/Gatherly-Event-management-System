"use client";
// Ticket + availability widget and the dynamic registration form.
// Validation: Zod schema generated from the organiser's field definitions (same builder the server uses).
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Clock4 } from "lucide-react";
import { Button } from "@/components/ui";
import { DynamicField } from "./dynamic-field";
import { LocalTime } from "@/components/local-time";
import { buildResponseSchema, type FormField } from "@/lib/form-schema";
import type { RegState } from "@/lib/availability";
import { apiFetch, ApiError } from "@/lib/client-api";
import { cn } from "@/lib/utils";

export type TicketView = { id: string; name: string; description: string | null; capacity: number; remaining: number };

export function RegistrationWidget({ slug, tickets, fields, state, previewNote, brand = "#0f766e", surface = "#fff", fg = "#161a22", line = "rgba(0,0,0,.12)", muted = "#566070" }: {
  slug: string; tickets: TicketView[]; fields: FormField[]; state: RegState; previewNote?: string;
  brand?: string; surface?: string; fg?: string; line?: string; muted?: string;
}) {
  const router = useRouter();
  const [ticketId, setTicketId] = useState(tickets.find((t) => t.remaining > 0)?.id ?? "");
  const [formError, setFormError] = useState("");
  const schema = useMemo(() => buildResponseSchema(fields), [fields]);
  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema), mode: "onTouched", defaultValues: {},
  });
  const canRegister = state.open && !previewNote;

  async function onSubmit(values: Record<string, unknown>) {
    setFormError("");
    if (!ticketId) return setFormError("Choose a ticket category.");
    try {
      const res = await apiFetch<{ registrationCode: string }>(`/api/public/events/${slug}/register`, { body: { ticketCategoryId: ticketId, responses: values } });
      router.push(`/event/${slug}/confirmation/${res.registrationCode}`);
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) {
        for (const [k, message] of Object.entries(e.fieldErrors)) if (k.startsWith("responses.")) setError(k.slice(10), { type: "server", message });
      }
      setFormError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    }
  }

  const banner = !state.open && (
    <p role="status" className="flex items-start gap-2 rounded-md bg-amber-100 px-3 py-2.5 text-sm font-medium text-amber-900">
      {state.code === "NOT_STARTED" ? <Clock4 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>
        {state.code === "NOT_STARTED" && state.opensAt ? <>Registration opens on <LocalTime iso={state.opensAt} /></> : state.message}
      </span>
    </p>
  );

  return (
    <div className="rounded-xl p-5 shadow-sm sm:p-6" style={{ background: surface, color: fg, border: `1px solid ${line}` }}>
      <h2 className="text-xl font-bold">Register</h2>
      <p className="mt-0.5 text-sm" style={{ color: muted }}>
        {state.open ? `${state.seatsRemaining} of the remaining seats are still available.` : "Free event."}
      </p>
      <div className="mt-4 space-y-4">
        {previewNote && <p className="rounded-md bg-sky-100 px-3 py-2 text-sm text-sky-900">{previewNote}</p>}
        {banner}

        <fieldset disabled={!canRegister} className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Ticket category</legend>
          {tickets.length === 0 && <p className="text-sm" style={{ color: muted }}>No tickets are available yet.</p>}
          {tickets.map((t) => {
            const out = t.remaining <= 0;
            const selected = ticketId === t.id;
            return (
              <label key={t.id} className={cn("flex cursor-pointer items-start gap-3 rounded-lg p-3 text-sm", out && "cursor-not-allowed opacity-55")}
                style={{ border: `${selected ? 2 : 1}px solid ${selected ? brand : line}`, padding: selected ? 11 : 12 }}>
                <input type="radio" name="ticket" className="mt-1" style={{ accentColor: brand }} checked={selected} disabled={out || !canRegister} onChange={() => setTicketId(t.id)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><span className="font-semibold">{t.name}</span>
                    <span className="text-xs font-medium" style={{ color: out ? "#dc2626" : muted }}>{out ? "Sold out" : `${t.remaining} left`}</span></span>
                  {t.description && <span className="block text-xs" style={{ color: muted }}>{t.description}</span>}
                </span>
              </label>
            );
          })}
        </fieldset>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <fieldset disabled={!canRegister} className="space-y-4">
            {fields.map((f) => (
              <DynamicField key={f.id} field={f} control={control} disabled={!canRegister} error={(errors[f.id] as { message?: string } | undefined)?.message} />
            ))}
          </fieldset>
          {formError && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          <Button type="submit" className="h-11 w-full text-base" style={{ background: brand, color: "#fff" }} loading={isSubmitting} disabled={!canRegister}>
            {isSubmitting ? "Registering…" : state.open ? <><CheckCircle2 className="h-4 w-4" />Complete registration</> : state.code === "SOLD_OUT" ? "Sold out" : "Registration unavailable"}
          </Button>
        </form>
      </div>
    </div>
  );
}
