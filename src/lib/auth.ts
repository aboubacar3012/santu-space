import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const name = z.string().trim().min(1).max(60);

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql", transaction: true }),
  emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
  session: { expiresIn: 24 * 60 * 60, updateAge: 0, cookieCache: { enabled: false } },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: { "/sign-in/email": { window: 60, max: 5 }, "/sign-up/email": { window: 60, max: 5 } },
  },
  advanced: { ipAddress: { ipAddressHeaders: [] } },
  user: {
    additionalFields: {
      firstName: { type: "string", required: true, validator: { input: name } },
      lastName: { type: "string", required: true, validator: { input: name } },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const communityId = process.env.SANTU_COMMUNITY_ID;
          if (!communityId) throw new Error("SANTU_COMMUNITY_ID n'est pas configuré.");
          await prisma.membership.create({ data: { userId: user.id, communityId } });
        },
      },
    },
  },
});
