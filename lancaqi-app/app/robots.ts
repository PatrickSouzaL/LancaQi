import type { MetadataRoute } from "next";

import { getURLPublica } from "@/lib/url";

/** Áreas com sessão e links pessoais não têm o que indexar. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/analista", "/onboarding", "/convite", "/auth", "/redefinir-senha"],
    },
    sitemap: new URL("/sitemap.xml", getURLPublica()).href,
  };
}
