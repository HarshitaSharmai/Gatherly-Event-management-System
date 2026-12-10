// Zod schemas shared by client forms (React Hook Form) and API routes.
import { z } from "zod";
import { PHONE_RE } from "./form-schema";
import { isSafeUrl, toEmbedUrl } from "./landing";

const phone = z.string().trim().regex(PHONE_RE, "Enter a valid phone number (7–16 digits)");
const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Organization name must be at least 2 characters").max(100),
  email,
  phone,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters")
    .regex(/[A-Za-z]/, "Password needs at least one letter")
    .regex(/[0-9]/, "Password needs at least one number"),
  description: z.string().trim().max(500, "Keep the description under 500 characters").optional().or(z.literal("")),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(72),
});

const assetUrl = z.string().max(600).refine(isSafeUrl, "Enter a valid http(s) URL").optional().or(z.literal(""));
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour)");

export const EVENT_CATEGORIES = [
  "Conference", "Workshop", "Hackathon", "Meetup", "Webinar", "Fest", "Seminar", "Networking", "Other",
] as const;

export const eventDetailsSchema = z
  .object({
    title: z.string().trim().min(3, "Event name must be at least 3 characters").max(120),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "URL must be at least 3 characters")
      .max(60)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens"),
    description: z.string().trim().min(10, "Describe the event in at least 10 characters").max(5000),
    category: z.string().trim().min(2, "Choose a category").max(40),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
    startTime: hhmm,
    endTime: hhmm,
    mode: z.enum(["ONLINE", "OFFLINE"]),
    venue: z.string().trim().min(2, "Enter the venue or meeting link").max(300),
    organizerName: z.string().trim().min(2, "Enter the organizer name").max(100),
    contactEmail: email,
    contactPhone: phone,
    bannerUrl: assetUrl,
    logoUrl: assetUrl,
    galleryUrls: z.array(z.string().max(600).refine(isSafeUrl, "Enter a valid http(s) URL")).max(8, "At most 8 gallery images").default([]),
    promoVideoUrl: z
      .string()
      .max(300)
      .refine((v) => v === "" || toEmbedUrl(v) !== null, "Use a YouTube or Vimeo link")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((v, ctx) => {
    if (v.endTime <= v.startTime) ctx.addIssue({ code: "custom", path: ["endTime"], message: "End time must be after start time" });
    if (v.mode === "ONLINE" && !/^https?:\/\//i.test(v.venue))
      ctx.addIssue({ code: "custom", path: ["venue"], message: "Online events need a meeting link starting with http(s)://" });
    if (Number.isNaN(Date.parse(v.date))) ctx.addIssue({ code: "custom", path: ["date"], message: "Choose a valid date" });
  });
export type EventDetailsInput = z.input<typeof eventDetailsSchema>;
export type EventDetails = z.output<typeof eventDetailsSchema>;

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date and time");
export const settingsSchema = z
  .object({
    maxCapacity: z.number().int("Must be a whole number").min(1, "At least 1 seat").max(1_000_000),
    regStartDate: isoDate.nullable(),
    regEndDate: isoDate.nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.regStartDate && v.regEndDate && Date.parse(v.regEndDate) <= Date.parse(v.regStartDate))
      ctx.addIssue({ code: "custom", path: ["regEndDate"], message: "Registration must end after it starts" });
  });

export const ticketSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  capacity: z.number().int("Must be a whole number").min(1, "At least 1 seat").max(1_000_000),
});

export const statusActionSchema = z.object({
  action: z.enum(["publish", "unpublish", "close", "reopen", "cancel"]),
});

export const publicRegistrationSchema = z.object({
  ticketCategoryId: z.string().min(1, "Choose a ticket category"),
  responses: z.record(z.unknown()),
});

/** Turn "" into null for optional DB columns. */
export const emptyToNull = (v?: string | null) => (v ? v : null);

export function eventDataFromInput(d: EventDetails) {
  return {
    title: d.title, slug: d.slug, description: d.description, category: d.category,
    date: new Date(`${d.date}T00:00:00.000Z`),
    startTime: d.startTime, endTime: d.endTime, mode: d.mode, venue: d.venue,
    organizerName: d.organizerName, contactEmail: d.contactEmail, contactPhone: d.contactPhone,
    bannerUrl: emptyToNull(d.bannerUrl), logoUrl: emptyToNull(d.logoUrl),
    galleryUrls: d.galleryUrls, promoVideoUrl: emptyToNull(d.promoVideoUrl),
  };
}
