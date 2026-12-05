import type { MetadataRoute } from "next";

// APP_URL is runtime configuration; don't bake the build machine's value into robots.txt.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/api", "/go/", "/oauth/", "/welcome"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
