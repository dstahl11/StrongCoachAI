import { Skeleton } from "@/components/Skeleton";

export default function CalendarLoading() {
  return (
    <div className="mx-auto max-w-3xl animate-fadein px-4 py-6" aria-busy="true">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-1.5 h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-9 w-40" />
      </div>
      <div className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        <Skeleton className="mb-4 h-8 w-full" />
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }, (_, i) => (
            <Skeleton key={i} className="aspect-square w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
