"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

// Shown when a page crashes while rendering, instead of a blank screen.
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold text-navy">Something went wrong</h1>
      <p className="max-w-md text-gray-600">
        Sorry, this page hit an unexpected error. Please try again — if it keeps happening, contact support.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-orange px-4 py-2 font-medium text-white hover:bg-orange/90"
        >
          Try again
        </button>
        <Link href="/" className="rounded-md border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-white">
          Go home
        </Link>
      </div>
    </main>
  );
}
