import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const name = z.string().trim().min(1).max(60);

export function authIpAddressHeaders(vercelEnvironment = process.env.VERCEL_ENV): string[] {
  return vercelEnvironment === "production" || vercelEnvironment === "preview"
    ? ["x-vercel-forwarded-for"]
    : [];
}

const authPrisma = prisma.$extends({
  query: {
    user: {
      create({ args, query }) {
        const communityId = process.env.SANTU_COMMUNITY_ID;
        if (!communityId) throw new Error("SANTU_COMMUNITY_ID n'est pas configuré.");
        return query({
          ...args,
          data: { ...args.data, memberships: { create: { communityId, approved: false } } },
        });
      },
    },
  },
});

export const auth = betterAuth({
  database: prismaAdapter(authPrisma, { provider: "postgresql", transaction: true }),
  emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
  session: { expiresIn: 24 * 60 * 60, updateAge: 0, cookieCache: { enabled: false } },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: { "/sign-in/email": { window: 60, max: 5 }, "/sign-up/email": { window: 60, max: 5 } },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: authIpAddressHeaders(),
    },
  },
  user: {
    additionalFields: {
      firstName: { type: "string", required: true, validator: { input: name } },
      lastName: { type: "string", required: true, validator: { input: name } },
    },
  },
});
