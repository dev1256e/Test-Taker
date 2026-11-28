import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const onVercel = !!process.env.VERCEL;

// The code editor (Monaco) is loaded from jsDelivr; everything else is same-origin.
const MONACO_CDN = "https://cdn.jsdelivr.net";

const csp = [
  "default-src 'self'",
  // Next.js inlines small bootstrap scripts; 'unsafe-eval' only for the dev server's hot reload.
  `script-src 'self' 'unsafe-inline' ${MONACO_CDN}${isDev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline' ${MONACO_CDN}`,
  `font-src 'self' data: ${MONACO_CDN}`,
  "img-src 'self' data: blob:",
  `connect-src 'self' ${MONACO_CDN}${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(onVercel ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(onVercel ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Pin the project root (a stray package-lock.json in the home folder confuses detection).
  turbopack: { root: process.cwd() },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
