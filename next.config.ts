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

const nextConfig: NextConfig = {
  /* config options here */
  async headers() {
    return [{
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
