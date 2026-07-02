import { Skeleton } from "@/components/Skeleton";

export default function AdminLoading() {
  return (
    <div className="mx-auto max-w-4xl animate-fadein px-4 py-6" aria-busy="true">
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-48" />
      </div>
      <div className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="mb-3 h-12 w-full last:mb-0" />
        ))}
      </div>
    </div>
  );
}
