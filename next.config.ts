import type { NextConfig } from "next";

if (process.env.VERCEL_ENV === "production") {
  const { DATABASE_URL, SANTU_COMMUNITY_ID, NEXT_PUBLIC_COMMUNITY_ID, BETTER_AUTH_URL, BETTER_AUTH_SECRET } = process.env;
  if (!DATABASE_URL || !SANTU_COMMUNITY_ID || !NEXT_PUBLIC_COMMUNITY_ID || !BETTER_AUTH_URL || !BETTER_AUTH_SECRET) {
    throw new Error("Les variables de production requises ne sont pas toutes configurées.");
  }
  if (SANTU_COMMUNITY_ID !== NEXT_PUBLIC_COMMUNITY_ID) {
    throw new Error("Les identifiants de communauté public et serveur doivent être identiques.");
  }
  let origin: URL;
  try {
    origin = new URL(BETTER_AUTH_URL);
  } catch {
    throw new Error("BETTER_AUTH_URL doit être une origine HTTPS valide.");
  }
  if (origin.protocol !== "https:" || origin.origin !== BETTER_AUTH_URL || BETTER_AUTH_SECRET.length < 32) {
    throw new Error("BETTER_AUTH_URL doit être une origine HTTPS et BETTER_AUTH_SECRET doit contenir au moins 32 caractères.");
  }
}

const isDev = process.env.NODE_ENV !== "production";
const s3 = "https://*.s3.eu-west-3.amazonaws.com";
// Next injecte des scripts et styles inline : 'unsafe-inline' reste nécessaire sans nonce.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${s3}`,
  "font-src 'self' data:",
  `connect-src 'self' ${s3}${isDev ? " ws: wss:" : ""}`,
  `form-action 'self' ${s3}`,
  "worker-src 'self'",
  // Les vidéos de cours peuvent venir de n'importe quelle adresse HTTPS, ou de S3 pour les fichiers téléversés.
  "media-src 'self' https:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }, {
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      ],
    }];
  },
  devIndicators: {
    position: "top-right",
  },
  experimental: {
    agentFeedback: true,
  },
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
};

export default nextConfig;
