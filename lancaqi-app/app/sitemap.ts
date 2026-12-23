import type { MetadataRoute } from "next";

import { getURLPublica } from "@/lib/url";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getURLPublica();
  return ["/", "/login", "/cadastro"].map((caminho) => ({
    url: new URL(caminho, base).href,
  }));
}
