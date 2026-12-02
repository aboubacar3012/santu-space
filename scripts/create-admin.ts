import { z } from "zod";
import { auth } from "../src/lib/auth";
import { prisma } from "../src/lib/prisma";

async function main() {
  const email = z.email().max(180).parse(process.argv[2]?.trim().toLowerCase());
  const password = z.string().min(12).max(128).parse(process.env.SANTU_BOOTSTRAP_PASSWORD);
  const communityId = process.env.SANTU_COMMUNITY_ID;
  if (!communityId) throw new Error("SANTU_COMMUNITY_ID manquant.");
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    throw new Error("Ce compte existe déjà ; aucun droit n'a été modifié.");
  }
  const result = await auth.api.signUpEmail({
    body: { email, password, name: "Équipe Santu", firstName: "Équipe", lastName: "Santu" },
  });
  await prisma.$transaction([
    prisma.membership.update({
      where: { userId_communityId: { userId: result.user.id, communityId } },
      data: { role: "ADMIN", approved: true },
    }),
    prisma.session.deleteMany({ where: { userId: result.user.id } }),
  ]);
  console.log("Compte administrateur créé.");
}

main()
  .catch((error: unknown) => {
    console.error(
      "Échec de création de l'administrateur :",
      error instanceof Error ? error.name : "erreur inconnue",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
