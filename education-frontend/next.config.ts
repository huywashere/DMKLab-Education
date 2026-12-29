import type { NextConfig } from "next";

// Nguồn ws:// / wss:// của live gateway phải ghi rõ trong connect-src: trình duyệt không coi http://host là cho phép ws://host.
const LIVE_WS = process.env.NEXT_PUBLIC_LIVE_GATEWAY_WS;
const LIVE_WS_SRC = LIVE_WS ? `${new URL(LIVE_WS).origin} ` : "";

// Kết nối bản xem trước của nhánh triển khai với backend thử trên Render.
// Bản production và các nhánh khác vẫn nhận cấu hình riêng từ Vercel.
const STAGING_API_URL =
  process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "codex/render-backend-staging" &&
  !process.env.NEXT_PUBLIC_API_URL
    ? "https://dmklab-backend-staging.onrender.com/api/v1"
    : undefined;

const nextConfig: NextConfig = {
  env: STAGING_API_URL ? { NEXT_PUBLIC_API_URL: STAGING_API_URL } : undefined,
  output: process.env.DOCKER_BUILD ? "standalone" : undefined,
  /* Performance & Optimization Options */
  compress: true,
  poweredByHeader: false,
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 31536000, // 1 year cache for optimized images
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=(), browsing-topics=()",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net https://cdn.plyr.io https://accounts.google.com/gsi/client; worker-src 'self' blob:; frame-src 'self' https://accounts.google.com/gsi/ https://res.cloudinary.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.plyr.io https://accounts.google.com/gsi/style; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https: https://api.dicebear.com; media-src 'self' data: blob: https: https://cdn.plyr.io https://commondatastorage.googleapis.com; connect-src 'self' blob: " + LIVE_WS_SRC + "http://localhost:8080 http://localhost:8000 http://localhost:8086 https:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self';",
          },
        ],
      },
      {
        source: "/img-web/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/:all*(svg|ico|png|webp|jpg)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
