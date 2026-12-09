import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * The browser may only load what Dewlane serves itself. Next starts each page with small inline
 * scripts and the toasts use inline styles, so those two are allowed inline; product photos may
 * come from an https address saved on the product; dev mode also needs eval for hot reload.
 */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

// Cache Components is OFF on purpose: almost every Dewlane page depends on the visitor's
// login cookie or live stock, so pages render fresh on each request (the "previous model",
// still fully supported in Next 16). See docs/caching-without-cache-components.
const nextConfig: NextConfig = {
  // No AGENTS.md written into the project by `next dev`.
  agentRules: false,
  poweredByHeader: false,
  experimental: {
    // Product photos go through a server action on their way to the API.
    serverActions: { bodySizeLimit: "64mb" },
  },
  // Photos are saved by the Java API; passing /photos through keeps the browser on one address.
  async rewrites() {
    const api = process.env.API_URL ?? "http://127.0.0.1:8082";
    return [{ source: "/photos/:path*", destination: `${api}/photos/:path*` }];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: policy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
