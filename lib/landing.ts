// Landing-page config: types, Zod validation (used by the API), defaults and helpers.
// Pure module (no server imports) so the builder UI and the public renderer share it.
import { z } from "zod";

export const SECTION_TYPES = ["about", "schedule", "speakers", "sponsors", "venue", "faqs", "contact"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const SECTION_META: Record<SectionType, { label: string; hint: string }> = {
  about: { label: "About the Event", hint: "Description and highlights" },
  schedule: { label: "Event Schedule", hint: "Timeline of sessions" },
  speakers: { label: "Speakers / Guests", hint: "People on stage" },
  sponsors: { label: "Sponsors", hint: "Tiers and logos" },
  venue: { label: "Venue Details", hint: "Address, map or online access" },
  faqs: { label: "FAQs", hint: "Questions and answers" },
  contact: { label: "Contact Information", hint: "Email, phone, social links" },
};

/** Accepts our own uploads, or any http(s) URL. Blocks javascript:, data: etc. */
export const isSafeUrl = (v: string) => v === "" || v.startsWith("/uploads/") || /^https?:\/\/[^\s]+$/i.test(v);
const text = (max: number) => z.string().max(max);
const url = z.string().max(600).refine(isSafeUrl, "Enter a valid http(s) URL");
const itemId = z.string().min(1).max(40);

const base = { id: itemId, title: text(80), visible: z.boolean() };

export const sectionSchema = z.discriminatedUnion("type", [
  z.object({
    ...base, type: z.literal("about"),
    content: z.object({ body: text(5000), highlights: z.array(text(200)).max(12) }),
  }),
  z.object({
    ...base, type: z.literal("schedule"),
    content: z.object({
      items: z.array(z.object({ id: itemId, time: text(40), title: text(120), description: text(300) })).max(40),
    }),
  }),
  z.object({
    ...base, type: z.literal("speakers"),
    content: z.object({
      items: z.array(z.object({ id: itemId, name: text(80), role: text(120), bio: text(400), photoUrl: url })).max(30),
    }),
  }),
  z.object({
    ...base, type: z.literal("sponsors"),
    content: z.object({
      items: z.array(z.object({ id: itemId, tier: text(60), name: text(80), logoUrl: url })).max(40),
    }),
  }),
  z.object({
    ...base, type: z.literal("venue"),
    content: z.object({
      address: text(300),
      notes: text(1000),
      // Only Google Maps / OpenStreetMap embed URLs may be framed.
      mapEmbedUrl: z
        .string()
        .max(1000)
        .refine(
          (v) => v === "" || /^https:\/\/(www\.google\.com\/maps\/embed|www\.openstreetmap\.org\/export\/embed)/.test(v),
          "Use a Google Maps or OpenStreetMap embed URL"
        ),
    }),
  }),
  z.object({
    ...base, type: z.literal("faqs"),
    content: z.object({ items: z.array(z.object({ id: itemId, question: text(200), answer: text(1000) })).max(30) }),
  }),
  z.object({
    ...base, type: z.literal("contact"),
    content: z.object({
      email: text(200), phone: text(40),
      socials: z.array(z.object({ id: itemId, label: text(40), url })).max(8),
    }),
  }),
]);

export const landingConfigSchema = z.object({
  templateId: z.enum(["modern", "classic"]),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #0f766e"),
  background: z.enum(["light", "dark", "tint"]),
  fontFamily: z.enum(["sans", "serif", "mono"]),
  heroHeading: text(120),
  heroSubheading: text(300),
  sections: z.array(sectionSchema).max(30),
});

export type LandingConfig = z.infer<typeof landingConfigSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;

export const uid = (prefix = "i") => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

export function newSection(type: SectionType): Section {
  const b = { id: uid("s"), title: SECTION_META[type].label, visible: true };
  switch (type) {
    case "about": return { ...b, type, content: { body: "", highlights: [] } };
    case "schedule": return { ...b, type, content: { items: [] } };
    case "speakers": return { ...b, type, content: { items: [] } };
    case "sponsors": return { ...b, type, content: { items: [] } };
    case "venue": return { ...b, type, content: { address: "", notes: "", mapEmbedUrl: "" } };
    case "faqs": return { ...b, type, content: { items: [] } };
    case "contact": return { ...b, type, content: { email: "", phone: "", socials: [] } };
  }
}

/** Starting config for a brand-new event: pre-filled from the event details. */
export function defaultLandingConfig(seed: {
  title: string; description: string; venue: string; mode: "ONLINE" | "OFFLINE"; contactEmail: string; contactPhone: string;
}): LandingConfig {
  const about = newSection("about") as SectionOf<"about">;
  about.content.body = seed.description;
  const venue = newSection("venue") as SectionOf<"venue">;
  venue.title = seed.mode === "ONLINE" ? "How to join" : "Venue Details";
  venue.content.address = seed.venue;
  const contact = newSection("contact") as SectionOf<"contact">;
  contact.content.email = seed.contactEmail;
  contact.content.phone = seed.contactPhone;
  const hidden = (t: SectionType) => ({ ...newSection(t), visible: false }) as Section;
  return {
    templateId: "modern",
    themeColor: "#0f766e",
    background: "light",
    fontFamily: "sans",
    heroHeading: seed.title,
    heroSubheading: "",
    sections: [about, newSection("schedule"), hidden("speakers"), hidden("sponsors"), venue, hidden("faqs"), contact]
      .map((s) => (s.type === "schedule" ? ({ ...s, visible: false } as Section) : s)),
  };
}

/** Normalise stored JSON; fall back to a safe default if it is somehow invalid. */
export function parseLandingConfig(raw: unknown, fallbackTitle = ""): LandingConfig {
  const r = landingConfigSchema.safeParse(raw);
  if (r.success) return r.data;
  return defaultLandingConfig({ title: fallbackTitle, description: "", venue: "", mode: "OFFLINE", contactEmail: "", contactPhone: "" });
}

/** YouTube / Vimeo watch URL -> embeddable URL, or null if unsupported. */
export function toEmbedUrl(input?: string | null): string | null {
  if (!input) return null;
  try {
    const u = new URL(input);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (u.pathname === "/watch" && u.searchParams.get("v")) return `https://www.youtube.com/embed/${u.searchParams.get("v")}`;
      if (u.pathname.startsWith("/embed/")) return `https://www.youtube.com${u.pathname}`;
    }
    if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video/${u.pathname.split("/")[1]}`;
    if (host === "player.vimeo.com" && u.pathname.startsWith("/video/")) return `https://player.vimeo.com${u.pathname}`;
  } catch {}
  return null;
}

export const FONT_STACKS = {
  sans: 'ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
} as const;
