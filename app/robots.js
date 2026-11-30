import { getAppUrl } from "@/lib/app-url";

export default function robots() {
  const base = getAppUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin-dashboard", "/owner-dashboard", "/player-dashboard", "/payment/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
