"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// Last-resort error screen for crashes in the root layout itself. It
// replaces the whole document, so it renders its own <html>/<body> and uses
// inline styles (global CSS may not have loaded).
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#f9fafb",
          color: "#0b2545",
          padding: 16,
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>SportBook is having trouble</h1>
          <p style={{ color: "#4b5563", marginBottom: 16 }}>Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: "#f97316",
              color: "#fff",
              border: 0,
              borderRadius: 6,
              padding: "8px 16px",
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
