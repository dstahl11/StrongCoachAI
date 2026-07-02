import { Skeleton } from "@/components/Skeleton";

export default function ExercisesLoading() {
  return (
    <div className="mx-auto max-w-2xl animate-fadein px-4 py-6" aria-busy="true">
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      <Skeleton className="mb-3 h-10 w-full" />
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
