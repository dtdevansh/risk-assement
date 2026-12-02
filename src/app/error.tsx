"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg p-8">
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-900">
        <h2 className="font-semibold">Something went wrong</h2>
        <p className="mt-1 text-xs text-red-700">
          {error.message || "An unexpected error occurred."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 rounded bg-red-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
