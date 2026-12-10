import { Skeleton } from "@/components/ui";
export default function Loading() {
  return (
    <div aria-busy>
      <Skeleton className="h-72 rounded-none" />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_380px]"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
    </div>
  );
}
