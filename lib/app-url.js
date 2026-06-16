function stripTrailingSlash(url) {
  return url.replace(/\/$/, "");
}

function normalizeUrl(url) {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return stripTrailingSlash(trimmed);
  }
  return stripTrailingSlash(`https://${trimmed}`);
}

/**
 * Resolve the public app URL for redirects (Stripe success/cancel URLs, etc.).
 * Priority: NEXT_PUBLIC_APP_URL → request host → Vercel production URL → Vercel deployment URL → localhost.
 */
export function getAppUrl(request) {
  const fromEnv = normalizeUrl(process.env.NEXT_PUBLIC_APP_URL);
  if (fromEnv) return fromEnv;

  if (request) {
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "https";
    if (host) {
      return stripTrailingSlash(`${proto}://${host.split(",")[0].trim()}`);
    }
  }

  const productionUrl = normalizeUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (productionUrl) return productionUrl;

  const vercelUrl = normalizeUrl(process.env.VERCEL_URL);
  if (vercelUrl) return vercelUrl;

  return "http://localhost:3000";
}
