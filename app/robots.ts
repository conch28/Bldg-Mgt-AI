import type { MetadataRoute } from "next";

/** Keep the app out of search engines: the demo is shared by link only, and a real building's portal is private. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
