import Link from "next/link";

export const metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-orange">404</p>
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">We couldn't find that page</h1>
      <p className="max-w-md text-gray-600">
        The page may have moved, or the ground you're looking for is no longer listed.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="inline-flex h-11 items-center rounded-full bg-orange px-5 font-semibold text-navy hover:bg-orange/90">
          Go home
        </Link>
        <Link
          href="/grounds"
          className="inline-flex h-11 items-center rounded-full bg-secondary px-5 font-semibold text-foreground hover:bg-secondary/70"
        >
          Browse grounds
        </Link>
      </div>
    </main>
  );
}
