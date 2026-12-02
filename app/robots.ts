import type { MetadataRoute } from "next";

import { siteBase } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Admin, server endpoints and per-visitor pages stay out of search.
      disallow: [
        "/api/",
        "/gu/admin",
        "/en/admin",
        "/gu/list",
        "/en/list",
        "/gu/search",
        "/en/search",
      ],
    },
    sitemap: `${siteBase()}/sitemap.xml`,
  };
}
