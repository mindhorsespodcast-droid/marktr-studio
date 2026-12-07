import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page shows live data from the database (no page caching): right for an
  // internal tool where shoots and statuses change all day.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
