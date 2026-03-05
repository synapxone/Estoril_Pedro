import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const isDev = process.env.NODE_ENV !== 'production';

const connectSrc = [
  "'self'",
  "https://*.supabase.co",
  "https://*.cloudinary.com",
  "https://www.google.com",
  "https://api.estorilmodels.com",
  "https://web-production-6a2696.up.railway.app",
  "https://*.ingest.sentry.io",
  ...(isDev ? ["http://localhost:8000"] : []),
].join(' ');

const imgSrc = [
  "'self'",
  "data: blob:",
  "https://images.unsplash.com",
  "https://estorilmodels.com",
  "https://*.cloudinary.com",
  ...(isDev ? ["http://localhost:8000"] : []),
].join(' ');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.google.com https://www.gstatic.com",
      "style-src 'self' 'unsafe-inline'",
      `img-src ${imgSrc}`,
      "font-src 'self' data:",
      "frame-src 'self' https://www.google.com",
      `connect-src ${connectSrc}`,
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'estorilmodels.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      ...(isDev ? [{ protocol: 'http' as const, hostname: 'localhost', port: '8000' }] : []),
      { protocol: 'https', hostname: 'api.estorilmodels.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  tunnelRoute: "/monitoring",
  disableLogger: true,
  automaticVercelMonitors: true,
});
