# Gatherly — Event Management & Registration Platform

Organizations sign up, create events, design a public landing page with a no-code builder, define a custom registration form, cap seats per ticket category, and manage participants from a dashboard. All events are free (no payment gateway).

## Architecture

```
Browser ──► Next.js App Router (RSC pages + client islands)
              │  server pages: requireOrgPage()/requireAdminPage()   (redirect if not allowed)
              │  route handlers /api/*: requireOrg()/requireAdmin() + getOwnedEvent(id, orgId)
              ▼
           Prisma ──► PostgreSQL (Supabase / Neon / local)
              ▲
   lib/ (pure, shared by client + server): form-schema.ts, landing.ts, availability.ts
```

- **One renderer, two uses.** `LandingRenderer` draws the public page and the builder preview (the preview is an iframe that receives the draft config over `postMessage`, so Desktop/Mobile toggles use real media queries).
- **One availability function.** `getRegistrationState()` drives the public banners, the ticket widget, and is re-run inside the registration transaction.
- **One validation source.** `buildResponseSchema(fields)` turns the organizer's saved field definitions into a Zod schema used by React Hook Form in the browser *and* by the API.

## Tech stack & why

| Choice | Reason |
|---|---|
| Next.js 14 App Router + TypeScript | Server components for fast public pages; route handlers for the API; one deploy. |
| Tailwind + a small hand-written shadcn-style UI kit (`components/ui`) | No CLI/runtime dependency; same look and API shape as shadcn/ui. |
| PostgreSQL + Prisma | Relational integrity for events → tickets → registrations, plus row locks and constraints for concurrency-safe seat booking. |
| JSONB columns (`landingConfig`, `formFields`, `Registration.responses`) | Landing pages and forms are *organizer-defined* and change shape (sections, field types). JSONB stores them without a migration per field/section, while everything we filter, count or constrain (status, capacity, email, ticket) stays a real column. Zod validates the JSON on every write and read. |
| Custom JWT (jose) in an HTTP-only cookie + bcryptjs (cost 12) | Small and explainable. The session is re-checked against the DB on every request, so deactivating an org takes effect immediately. |
| Zod + React Hook Form | Same schemas on client and server. |
| Nodemailer | Any SMTP; falls back to an Ethereal sandbox and logs the preview URL. |
| `@dnd-kit` / Recharts / `qrcode` / Sonner | Drag-and-drop with keyboard support, charts, QR tickets, toasts. |

## Local setup

```bash
npm install
cp .env.example .env          # fill DATABASE_URL and AUTH_SECRET (openssl rand -base64 32)
npx prisma db push            # create tables
npx prisma db seed            # demo accounts + sample event (requires seed passwords below)
npm run dev                   # http://localhost:3000
```

Requirements: Node 18.18+, a PostgreSQL database (local, Supabase or Neon).
Set `SEED_ADMIN_PASSWORD` and `SEED_ORG_PASSWORD` in `.env` before seeding; use unique passwords and never commit `.env`.
Without `SMTP_HOST`, confirmation emails go to an Ethereal inbox and the preview link is printed in the server console. Without `CLOUDINARY_URL`, uploads are saved to `public/uploads` (local development only; use Cloudinary on Vercel/Render because their filesystems are read-only/ephemeral).

### Demo accounts (created by the seed)

The seed creates an organization at `test@org.com` and a platform admin at `admin@platform.com`. Their passwords are the values configured in `SEED_ORG_PASSWORD` and `SEED_ADMIN_PASSWORD`.

Sample public page: `/event/techfest-2027`.

## Database schema

```mermaid
erDiagram
  User ||--o{ Event : owns
  Event ||--o{ TicketCategory : has
  Event ||--o{ Registration : receives
  TicketCategory ||--o{ Registration : "chosen by"

  User {
    string id PK
    string email UK
    string passwordHash
    enum role "ORG | ADMIN"
    bool isActive
  }
  Event {
    string id PK
    string orgId FK
    string slug UK
    enum status "DRAFT|PUBLISHED|CLOSED|CANCELLED"
    bool takenDown
    int maxCapacity
    datetime regStartDate
    datetime regEndDate
    json landingConfig
    json formFields
  }
  TicketCategory {
    string id PK
    string eventId FK
    int capacity
    int registeredCount
  }
  Registration {
    string id PK
    string registrationCode UK
    string eventId FK
    string ticketCategoryId FK
    string participantEmail "unique per event"
    json responses
  }
```

## Security notes

- **Tenant isolation:** every org route calls `requireOrg()` (session → DB → role + `isActive`) and then `getOwnedEvent(id, session.orgId)`, which queries `WHERE id AND orgId`. Foreign and missing events both return **403** from the API; workspace *pages* render a 404. Ticket routes additionally scope the ticket to the owned event. `orgId` is never read from a request body.
- Passwords hashed with bcrypt; login timing is equalised for unknown emails; deactivated accounts are blocked at login and on every request.
- All inputs validated with Zod server-side; uploads are size-limited and type-sniffed from magic bytes (SVG is rejected); URLs are restricted to http(s) or `/uploads/`; map embeds are limited to Google Maps / OpenStreetMap; CSV export neutralizes formula injection.
- No secrets in the repo: use `.env` (see `.env.example`).
- Middleware is a redirect convenience only; it is not the security boundary.

## Concurrency-safe registration

`lib/registration.ts` runs one `$transaction`: lock the event row (`SELECT … FOR UPDATE`) → re-evaluate `getRegistrationState` → check duplicate email → guarded `UPDATE … WHERE registeredCount < capacity` → insert the registration. Two people can't take the last seat.

## Feature checklist

**Core (modules 1–9):** ✅ org sign-up/login/logout, deactivation block · ✅ dashboard KPIs, upcoming/past, recent registrations · ✅ 2-step event wizard with auto slug · ✅ landing builder (7 section types, add/remove/hide/reorder, colors/fonts/background, live preview, full-page preview) · ✅ dynamic form builder (all 9 types + file) · ✅ ticket categories, capacity, registration window, auto-cutoff · ✅ unique readable public URL, publish/unpublish/close/reopen/cancel/delete · ✅ participant registration, unique ID, confirmation page, email · ✅ per-event dashboard, search, filters, detail drawer, CSV export.

**Bonus:** ✅ admin panel · ✅ QR ticket + print/PDF · ✅ drag-and-drop + arrow buttons · ✅ 2 templates · ✅ registrations-over-time chart · ✅ file-upload field · ✅ min/max validation rules · ✅ gallery + promo video.

## Assumptions

- Event date is a calendar date (stored as UTC midnight); start/end times are shown as entered (no timezone conversion). Registration open/close times are instants shown in the visitor's timezone.
- A new event gets a default "General" category (100 seats) and event limit of 100.
- One registration per email per event.
- "Rich text" in *About* is plain text with blank-line paragraphs plus a highlights list.
- Admin takedown sets `takenDown` and returns the event to draft; the organizer cannot re-publish until restored. Deactivated orgs' events disappear from the public site.
- The confirmation page is reachable by anyone holding the (unguessable) registration code.
- Full-page preview (`?preview=true`) shows the last *saved* landing page, and only to the owning org when signed in.

## Known limitations

- Not run end-to-end in the authoring sandbox (see below): please run the setup above and smoke-test.
- Rate limiting is in-memory (single instance); use Redis for multi-instance deployments.
- The confirmation email is awaited (never throws) so serverless hosts don't kill it; this adds SMTP latency to the registration response.
- No automated tests, no email verification / password reset, no registration cancellation by participants.
- Registration-over-time chart buckets by UTC day.
- Changing a form field's type after registrations exist does not rewrite old answers.

## Project layout

```
app/            pages + route handlers (api/…), event/[slug] public pages, admin/, preview-frame/
components/     ui kit, landing renderer, builder studio, form/ticket managers, dashboard widgets
lib/            auth, jwt, db, validators, form-schema, landing, availability, registration, mailer, storage
prisma/         schema.prisma, seed.ts
```
