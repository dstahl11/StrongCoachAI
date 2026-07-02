import { Skeleton } from "@/components/Skeleton";

export default function DayLoading() {
  return (
    <div className="mx-auto max-w-2xl animate-fadein px-4 py-6" aria-busy="true">
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-9 w-28" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="mb-4 overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
          <div className="bg-brand-50 px-4 py-3">
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="space-y-2 p-4">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
