import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The requested page could not be found or is unavailable.
      </p>
      <Link
        href="/"
        className="mt-4 inline-block rounded bg-slate-900 px-4 py-2 text-xs font-medium text-white"
      >
        Go home
      </Link>
    </div>
  );
}
