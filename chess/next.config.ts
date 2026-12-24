import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static site: files are processed in the browser and there is no server.
  // cacheComponents and partialPrefetching are not supported with this setting.
  output: "export",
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
