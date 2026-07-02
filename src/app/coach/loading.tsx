import { Skeleton } from "@/components/Skeleton";

export default function CoachLoading() {
  return (
    <div className="mx-auto flex h-[calc(100vh-3.5rem)] max-w-2xl flex-col px-4 py-4" aria-busy="true">
      <div className="mb-4 flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-5 w-28" />
      </div>
      <div className="flex-1 space-y-3">
        <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
        <Skeleton className="h-20 w-3/4 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
        <Skeleton className="h-14 w-2/3 rounded-2xl" />
      </div>
      <Skeleton className="mt-4 h-12 w-full rounded-2xl" />
    </div>
  );
}
