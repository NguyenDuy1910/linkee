import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactCompiler: true,
  // Native / server-only packages stay out of the bundle.
  serverExternalPackages: ["sharp", "pg"],
  devIndicators: { position: "bottom-right" },
  // Local dev behind a Cloudflare quick tunnel (Meta needs public HTTPS for OAuth, webhooks, media).
  allowedDevOrigins: ["*.trycloudflare.com"],
  // Old workspace addresses keep working (Inbox is Comments now; New post lives under Comments). Query strings carry over.
  async redirects() {
    return [
      { source: "/dashboard/inbox", destination: "/dashboard/comments", permanent: true },
      { source: "/dashboard/publish", destination: "/dashboard/comments/new", permanent: true },
    ];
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
