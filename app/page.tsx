import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  const events = await prisma.event
    .findMany({ where: { status: "PUBLISHED", takenDown: false, org: { isActive: true } }, orderBy: { date: "asc" }, take: 6 })
    .catch(() => []);
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
      <header className="flex items-center justify-between">
        <span className="text-lg font-semibold tracking-tight">Gatherly</span>
        <nav className="flex items-center gap-2 text-sm">
          {user ? (
            <Link className="rounded-md bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark" href={user.role === "ADMIN" ? "/admin" : "/dashboard"}>Open dashboard</Link>
          ) : (
            <>
              <Link className="rounded-md px-3 py-2 font-medium hover:bg-slate-100" href="/login">Sign in</Link>
              <Link className="rounded-md bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark" href="/register">Create account</Link>
            </>
          )}
        </nav>
      </header>

      <section className="py-16 sm:py-24">
        <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Build the event page, collect the registrations, skip the spreadsheet.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-slate-600">
          Design a landing page with drag-and-drop sections, shape your own registration form, cap seats per ticket type and watch sign-ups arrive. Free events only.
        </p>
        <Link href={user ? "/dashboard/events/new" : "/register"} className="mt-8 inline-flex h-11 items-center rounded-md bg-accent px-6 font-medium text-white hover:bg-accent-dark">
          Create your first event
        </Link>
      </section>

      {events.length > 0 && (
        <section aria-labelledby="open-events">
          <h2 id="open-events" className="mb-4 text-lg font-semibold">Happening soon</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/event/${e.slug}`} className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-accent">
                  <p className="font-medium">{e.title}</p>
                  <p className="mt-1 text-sm text-slate-500">{formatDate(e.date)} · {e.category}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
