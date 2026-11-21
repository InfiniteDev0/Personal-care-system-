import type { NextConfig } from "next";

// Cache Components is OFF on purpose: almost every Dewlane page depends on the visitor's
// login cookie or live stock, so pages render fresh on each request (the "previous model",
// still fully supported in Next 16). See docs/caching-without-cache-components.
const nextConfig: NextConfig = {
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
