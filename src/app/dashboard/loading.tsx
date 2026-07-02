import { Skeleton } from "@/components/Skeleton";

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-4xl animate-fadein px-4 py-6" aria-busy="true">
      <Skeleton className="mb-5 h-7 w-40" />
      <div className="mb-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-3 h-20 w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-line bg-card p-5 shadow-sm">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mt-3 h-48 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
