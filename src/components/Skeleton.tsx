import { cn } from "@/lib/utils";

/** Shimmer placeholder block (see .skeleton in globals.css). */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

/** Standard page-level skeleton: title bar + stacked cards. */
export function PageSkeleton({
  width = "max-w-2xl",
  cards = 2,
}: {
  width?: string;
  cards?: number;
}) {
  return (
    <div className={cn("mx-auto animate-fadein px-4 py-6", width)} aria-busy="true">
      <Skeleton className="mb-5 h-7 w-44" />
      {Array.from({ length: cards }, (_, i) => (
        <div
          key={i}
          className="mb-4 rounded-2xl border border-line bg-card p-5 shadow-sm"
        >
          <Skeleton className="h-5 w-36" />
          <Skeleton className="mt-3 h-4 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <Skeleton className="mt-4 h-24 w-full" />
        </div>
      ))}
    </div>
  );
}
