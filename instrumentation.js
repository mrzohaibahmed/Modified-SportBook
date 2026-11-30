// instrumentation.js -- runs once when a server instance starts.
// (Next.js 14 requires experimental.instrumentationHook in next.config.mjs.)
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { validateServerEnv } = await import("./lib/env");
    validateServerEnv();
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}
