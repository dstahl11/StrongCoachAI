import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Compass size={22} />
      </div>
      <h1 className="mt-4 text-lg font-bold">Page not found</h1>
      <p className="mt-1 text-sm text-muted">
        That page doesn&apos;t exist (or was deleted).
      </p>
      <Link
        href="/calendar"
        className="mt-5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-brand-700"
      >
        Back to workouts
      </Link>
    </div>
  );
}
