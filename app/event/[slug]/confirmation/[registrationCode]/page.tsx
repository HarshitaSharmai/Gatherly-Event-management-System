import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, CheckCircle2, Clock, MapPin } from "lucide-react";
import { prisma } from "@/lib/db";
import { TicketActions, TicketQr } from "@/components/landing/ticket-pass";
import { formatDate, formatTime } from "@/lib/utils";

export const metadata = { title: "Registration confirmed", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ConfirmationPage({ params }: { params: { slug: string; registrationCode: string } }) {
  // The code is unguessable (6 random chars) and must belong to THIS event's slug.
  const reg = await prisma.registration.findUnique({
    where: { registrationCode: params.registrationCode },
    include: { ticketCategory: { select: { name: true } }, event: true },
  });
  if (!reg || reg.event.slug !== params.slug) notFound();
  const e = reg.event;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
      <div className="no-print mb-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h1 className="mt-3 text-2xl font-semibold">You&apos;re registered, {reg.participantName.split(" ")[0]}!</h1>
        <p className="mt-1 text-sm text-slate-600">A confirmation email is on its way to {reg.participantEmail}.</p>
      </div>

      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Event pass">
        <div className="bg-accent px-6 py-5 text-white">
          <p className="text-sm opacity-90">{reg.ticketCategory.name} pass</p>
          <h2 className="text-xl font-bold leading-snug">{e.title}</h2>
        </div>
        <div className="space-y-3 px-6 py-5 text-sm">
          <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-slate-400" />{formatDate(e.date, { weekday: "long" })}</p>
          <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-slate-400" />{formatTime(e.startTime)} – {formatTime(e.endTime)}</p>
          <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span className="break-words">{e.mode === "ONLINE" ? `Online — ${e.venue}` : e.venue}</span></p>
        </div>
        <div className="border-t border-dashed border-slate-300 px-6 py-6 text-center">
          <div className="flex justify-center"><TicketQr code={reg.registrationCode} /></div>
          <p className="mt-3 text-xs text-slate-500">Registration ID</p>
          <p className="font-mono text-xl font-bold tracking-wider">{reg.registrationCode}</p>
          <p className="mt-2 text-sm font-medium">{reg.participantName}</p>
          <p className="text-xs text-slate-500">Show this QR code at check-in</p>
        </div>
      </article>

      <div className="mt-6 space-y-3 text-center">
        <TicketActions code={reg.registrationCode} />
        <Link href={`/event/${e.slug}`} className="no-print inline-block text-sm text-accent hover:underline">Back to event page</Link>
      </div>
    </main>
  );
}
