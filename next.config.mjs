/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  async redirects() { return [
    { source: "/finances", destination: "/reports", permanent: true },
    // Public marketing website (static files in public/site)
    { source: "/website", destination: "/site/index.html", permanent: false },
    { source: "/site", destination: "/site/index.html", permanent: false },
  ]; },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ...(process.env.NODE_ENV !== "production" ? [] : [{ key: "Content-Security-Policy", value: [
        "default-src 'self'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:", "img-src 'self' data: blob: https://tile.googleapis.com", "connect-src 'self' blob: data: https://tile.googleapis.com https://api.open-meteo.com",
        "worker-src 'self' blob:",
        "frame-ancestors 'self'", "base-uri 'self'", "object-src 'none'",
      ].join("; ") }]),
    ] }, {
      // Public marketing website: static, self-contained, so it gets the strictest policy (no inline code, no outside hosts, no framing).
      source: "/site/:path*", headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests" },
      ],
    }];
  },
};
export default nextConfig;
