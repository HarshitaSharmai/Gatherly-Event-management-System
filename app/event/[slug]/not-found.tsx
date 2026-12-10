import Link from "next/link";

export default function EventNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-semibold">We couldn&apos;t find that event</h1>
      <p className="max-w-sm text-slate-600">The link may be mistyped, or the organizer may have unpublished the event.</p>
      <Link href="/" className="mt-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white">Go to home</Link>
    </main>
  );
}
