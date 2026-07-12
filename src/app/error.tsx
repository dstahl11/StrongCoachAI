"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-bad/10 text-bad">
        <TriangleAlert size={22} />
      </div>
      <h1 className="mt-4 text-lg font-bold">Something went wrong</h1>
      <p className="mt-1 text-sm text-muted">
        That didn&apos;t load. It&apos;s usually temporary — try again, and if it
        keeps happening check the server logs
        {error.digest ? ` (digest ${error.digest})` : ""}.
      </p>
      <button
        onClick={reset}
        className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-brand-700"
      >
        <RotateCcw size={15} /> Try again
      </button>
    </div>
  );
}
