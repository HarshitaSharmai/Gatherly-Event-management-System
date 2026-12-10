import { Skeleton } from "@/components/ui";
export default function Loading() {
  return <div className="mx-auto max-w-7xl space-y-6 px-4 py-8" aria-busy><Skeleton className="h-9 w-48" /><div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div><Skeleton className="h-64" /></div>;
}
