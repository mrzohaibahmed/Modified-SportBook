import { getAppUrl } from "@/lib/app-url";

// Public, indexable pages. (Individual ground pages can be added here later
// by reading approved grounds from the database.)
const PUBLIC_PATHS = ["", "/grounds", "/about", "/contact", "/signup", "/login", "/privacy", "/terms"];

export default function sitemap() {
  const base = getAppUrl();
  return PUBLIC_PATHS.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "/grounds" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/grounds" ? 0.9 : 0.5,
  }));
}
