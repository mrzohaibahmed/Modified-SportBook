import Link from "next/link";

export const metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-orange">404</p>
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">We couldn't find that page</h1>
      <p className="max-w-md text-gray-600">
        The page may have moved, or the ground you're looking for is no longer listed.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-md bg-orange px-4 py-2 font-medium text-white hover:bg-orange/90">
          Go home
        </Link>
        <Link
          href="/grounds"
          className="rounded-md border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-white"
        >
          Browse grounds
        </Link>
      </div>
    </main>
  );
}
