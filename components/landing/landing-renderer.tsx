// The ONE renderer for an event landing page. It is used by the public page AND by the
// builder's live preview (inside an iframe), so what you edit is exactly what visitors see.
// Presentational only: no hooks, no server imports.
import type { CSSProperties, ReactNode } from "react";
import { CalendarDays, Check, Clock, ExternalLink, Globe, Mail, MapPin, Phone } from "lucide-react";
import { FONT_STACKS, toEmbedUrl, type LandingConfig, type Section } from "@/lib/landing";
import { formatDate, formatTime } from "@/lib/utils";

export type PublicEvent = {
  title: string; description: string; category: string; date: string; startTime: string; endTime: string;
  mode: "ONLINE" | "OFFLINE"; venue: string; organizerName: string;
  bannerUrl: string | null; logoUrl: string | null; galleryUrls: string[]; promoVideoUrl: string | null;
};

function makeTheme(c: LandingConfig) {
  const brand = c.themeColor;
  const n = parseInt(brand.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  const base =
    c.background === "dark"
      ? { bg: "#0b0f17", fg: "#e8ecf3", muted: "#9aa4b5", surface: "#141b29", line: "rgba(255,255,255,.12)" }
      : c.background === "tint"
      ? { bg: `color-mix(in srgb, ${brand} 8%, #ffffff)`, fg: "#161a22", muted: "#566070", surface: "#ffffff", line: "rgba(0,0,0,.1)" }
      : { bg: "#ffffff", fg: "#161a22", muted: "#566070", surface: "#f5f6f8", line: "rgba(0,0,0,.09)" };
  return { ...base, brand, onBrand: lum > 0.6 ? "#111827" : "#ffffff", deep: `color-mix(in srgb, ${brand} 55%, #000000)` };
}
type Theme = ReturnType<typeof makeTheme>;

export function sectionIsEmpty(s: Section): boolean {
  switch (s.type) {
    case "about": return !s.content.body.trim() && s.content.highlights.length === 0;
    case "venue": return !s.content.address.trim() && !s.content.notes.trim() && !s.content.mapEmbedUrl;
    case "contact": return !s.content.email && !s.content.phone && s.content.socials.length === 0;
    default: return s.content.items.length === 0;
  }
}

export function LandingRenderer({ event, config, registration, showEmpty = false }: {
  event: PublicEvent; config: LandingConfig; registration: ReactNode; showEmpty?: boolean;
}) {
  const t = makeTheme(config);
  const classic = config.templateId === "classic";
  const sections = config.sections.filter((s) => s.visible && (showEmpty || !sectionIsEmpty(s)));
  const video = toEmbedUrl(event.promoVideoUrl);
  const wrap: CSSProperties = { background: t.bg, color: t.fg, fontFamily: FONT_STACKS[config.fontFamily] };
  const heading = config.heroHeading || event.title;

  return (
    <div style={wrap} className="min-h-screen">
      {classic ? <ClassicHero event={event} heading={heading} sub={config.heroSubheading} t={t} /> : <ModernHero event={event} heading={heading} sub={config.heroSubheading} t={t} />}

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:py-14">
        <main className="space-y-12">
          {video && (
            <div className="aspect-video overflow-hidden rounded-lg" style={{ border: `1px solid ${t.line}` }}>
              <iframe src={video} title="Promotional video" className="h-full w-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
            </div>
          )}
          {sections.map((s) => (
            <section key={s.id} id={`section-${s.id}`} aria-labelledby={`h-${s.id}`}>
              <h2 id={`h-${s.id}`} style={classic ? { borderBottom: `2px solid ${t.fg}`, paddingBottom: 8 } : { borderLeft: `4px solid ${t.brand}`, paddingLeft: 12 }}
                className="mb-5 text-2xl font-bold leading-tight tracking-tight">{s.title}</h2>
              <SectionBody s={s} t={t} />
              {showEmpty && sectionIsEmpty(s) && <p style={{ color: t.muted }} className="text-sm italic">This section is empty. Add content in the editor — empty sections are hidden from visitors.</p>}
            </section>
          ))}
          {event.galleryUrls.length > 0 && (
            <section aria-label="Gallery">
              <h2 style={classic ? { borderBottom: `2px solid ${t.fg}`, paddingBottom: 8 } : { borderLeft: `4px solid ${t.brand}`, paddingLeft: 12 }} className="mb-5 text-2xl font-bold tracking-tight">Gallery</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {event.galleryUrls.map((u, i) => <img key={u + i} src={u} alt={`${event.title} photo ${i + 1}`} loading="lazy" className="aspect-video w-full rounded-md object-cover" />)}
              </div>
            </section>
          )}
        </main>
        <aside id="register" className="order-first scroll-mt-6 lg:order-none">
          <div className="lg:sticky lg:top-6">{registration}</div>
        </aside>
      </div>

      <footer style={{ borderTop: `1px solid ${t.line}`, color: t.muted }} className="px-4 py-6 text-center text-sm">
        Hosted by {event.organizerName}
      </footer>
    </div>
  );
}

function Meta({ event, t, tone }: { event: PublicEvent; t: Theme; tone: string }) {
  const items = [
    { icon: <CalendarDays className="h-4 w-4" />, text: formatDate(event.date, { weekday: "long" }) },
    { icon: <Clock className="h-4 w-4" />, text: `${formatTime(event.startTime)} – ${formatTime(event.endTime)}` },
    { icon: event.mode === "ONLINE" ? <Globe className="h-4 w-4" /> : <MapPin className="h-4 w-4" />, text: event.mode === "ONLINE" ? "Online event" : event.venue },
  ];
  void t;
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ color: tone }}>
      {items.map((i, k) => <li key={k} className="flex items-center gap-2">{i.icon}<span>{i.text}</span></li>)}
    </ul>
  );
}

/** Template 1 — bold, full-bleed brand gradient over the banner. */
function ModernHero({ event, heading, sub, t }: { event: PublicEvent; heading: string; sub: string; t: Theme }) {
  return (
    <header className="relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${t.brand}, ${t.deep})`, color: "#fff" }}>
      {event.bannerUrl && <img src={event.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-luminosity" />}
      <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pb-20 sm:pt-10">
        <div className="mb-14 flex items-center gap-3 sm:mb-24">
          {event.logoUrl && <img src={event.logoUrl} alt={`${event.organizerName} logo`} className="h-10 w-10 rounded-md bg-white/90 object-contain p-0.5" />}
          <span className="text-sm font-medium opacity-90">{event.category}</span>
        </div>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{heading}</h1>
        {sub && <p className="mt-4 max-w-2xl text-lg opacity-90 sm:text-xl">{sub}</p>}
        <div className="mt-7"><Meta event={event} t={t} tone="rgba(255,255,255,.92)" /></div>
        <a href="#register" className="mt-8 inline-flex h-12 items-center rounded-full bg-white px-7 text-base font-semibold" style={{ color: t.deep }}>Reserve your seat</a>
      </div>
    </header>
  );
}

/** Template 2 — quiet editorial layout: masthead rule, large type, image below. */
function ClassicHero({ event, heading, sub, t }: { event: PublicEvent; heading: string; sub: string; t: Theme }) {
  return (
    <header className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-3 pb-3" style={{ borderBottom: `3px double ${t.fg}` }}>
        <div className="flex items-center gap-3">
          {event.logoUrl && <img src={event.logoUrl} alt={`${event.organizerName} logo`} className="h-9 w-9 object-contain" />}
          <span className="text-sm font-semibold" style={{ color: t.brand }}>{event.category}</span>
        </div>
        <span className="text-sm" style={{ color: t.muted }}>{formatDate(event.date, { weekday: undefined })}</span>
      </div>
      <h1 className="mt-8 max-w-4xl text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">{heading}</h1>
      {sub && <p className="mt-4 max-w-2xl text-lg" style={{ color: t.muted }}>{sub}</p>}
      <div className="mt-6 pb-8" style={{ borderBottom: `1px solid ${t.line}` }}><Meta event={event} t={t} tone={t.muted} /></div>
      {event.bannerUrl && <img src={event.bannerUrl} alt="" className="mt-8 aspect-[21/9] w-full rounded-sm object-cover" />}
    </header>
  );
}

function SectionBody({ s, t }: { s: Section; t: Theme }) {
  const card: CSSProperties = { background: t.surface, border: `1px solid ${t.line}` };
  switch (s.type) {
    case "about":
      return (
        <div className="space-y-5">
          {s.content.body.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="max-w-prose whitespace-pre-line text-[17px] leading-relaxed">{p}</p>)}
          {s.content.highlights.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {s.content.highlights.filter(Boolean).map((h, i) => (
                <li key={i} className="flex gap-3 rounded-md p-3" style={card}>
                  <Check className="mt-0.5 h-5 w-5 shrink-0" style={{ color: t.brand }} /><span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    case "schedule":
      return (
        <ol className="space-y-0">
          {s.content.items.map((it) => (
            <li key={it.id} className="grid grid-cols-[88px_1fr] gap-4 py-4 sm:grid-cols-[120px_1fr]" style={{ borderTop: `1px solid ${t.line}` }}>
              <span className="font-semibold tabular-nums" style={{ color: t.brand }}>{it.time}</span>
              <div><p className="font-semibold">{it.title}</p>{it.description && <p className="mt-0.5 text-[15px]" style={{ color: t.muted }}>{it.description}</p>}</div>
            </li>
          ))}
        </ol>
      );
    case "speakers":
      return (
        <ul className="grid gap-4 sm:grid-cols-2">
          {s.content.items.map((p) => (
            <li key={p.id} className="flex gap-4 rounded-lg p-4" style={card}>
              {p.photoUrl ? <img src={p.photoUrl} alt={p.name} className="h-16 w-16 shrink-0 rounded-full object-cover" />
                : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold" style={{ background: t.brand, color: t.onBrand }}>{p.name.charAt(0) || "?"}</span>}
              <div className="min-w-0"><p className="font-semibold">{p.name}</p><p className="text-sm" style={{ color: t.brand }}>{p.role}</p>{p.bio && <p className="mt-1 text-sm" style={{ color: t.muted }}>{p.bio}</p>}</div>
            </li>
          ))}
        </ul>
      );
    case "sponsors": {
      const tiers: Record<string, typeof s.content.items> = {};
      for (const it of s.content.items) (tiers[it.tier || "Sponsors"] ||= []).push(it);
      return (
        <div className="space-y-6">
          {Object.entries(tiers).map(([tier, items]) => (
            <div key={tier}>
              <p className="mb-3 text-sm font-semibold" style={{ color: t.muted }}>{tier}</p>
              <ul className="flex flex-wrap gap-3">
                {items.map((it) => (
                  <li key={it.id} className="flex h-20 min-w-[140px] items-center justify-center rounded-md px-5" style={{ background: "#fff", border: `1px solid ${t.line}` }}>
                    {it.logoUrl ? <img src={it.logoUrl} alt={it.name} className="max-h-12 max-w-[130px] object-contain" /> : <span className="font-semibold text-slate-800">{it.name}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    }
    case "venue":
      return (
        <div className="space-y-4">
          {s.content.address && <p className="flex gap-2 text-lg font-medium"><MapPin className="mt-1 h-5 w-5 shrink-0" style={{ color: t.brand }} />{s.content.address}</p>}
          {s.content.notes && <p className="max-w-prose whitespace-pre-line" style={{ color: t.muted }}>{s.content.notes}</p>}
          {s.content.mapEmbedUrl && <iframe src={s.content.mapEmbedUrl} title="Map" loading="lazy" className="h-72 w-full rounded-lg border-0" referrerPolicy="no-referrer-when-downgrade" />}
        </div>
      );
    case "faqs":
      return (
        <div>
          {s.content.items.map((q) => (
            <details key={q.id} className="group py-4" style={{ borderTop: `1px solid ${t.line}` }}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{q.question}<span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span></summary>
              <p className="mt-2 max-w-prose whitespace-pre-line" style={{ color: t.muted }}>{q.answer}</p>
            </details>
          ))}
        </div>
      );
    case "contact":
      return (
        <ul className="space-y-2">
          {s.content.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4" style={{ color: t.brand }} /><a className="underline underline-offset-2" href={`mailto:${s.content.email}`}>{s.content.email}</a></li>}
          {s.content.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4" style={{ color: t.brand }} /><a className="underline underline-offset-2" href={`tel:${s.content.phone.replace(/[^\d+]/g, "")}`}>{s.content.phone}</a></li>}
          {s.content.socials.map((l) => (
            <li key={l.id} className="flex items-center gap-2"><ExternalLink className="h-4 w-4" style={{ color: t.brand }} /><a className="underline underline-offset-2" href={l.url} target="_blank" rel="noopener noreferrer">{l.label || l.url}</a></li>
          ))}
        </ul>
      );
  }
}
