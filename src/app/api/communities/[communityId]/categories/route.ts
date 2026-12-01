import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { assertCategoryOwnership, assertUniqueCategoryIds } from "@/lib/server/category-access";

const schema = z.object({
  categories: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().trim().min(2).max(60),
        color: z.string().max(24),
      }),
    )
    .max(30),
  replacements: z.array(z.object({ fromId: z.string().min(1), toId: z.string().min(1) })).max(30).default([]),
  deletedIds: z.array(z.string().min(1)).max(30).default([]),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ communityId: string }> },
) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const { categories, replacements, deletedIds } = await parseJson(request, schema);
    const result = await prisma.$transaction(async (tx) => {
      const ids = categories.flatMap((category) => (category.id ? [category.id] : []));
      assertUniqueCategoryIds(ids);
      const existing = await tx.category.findMany({
        where: { communityId, id: { in: ids } },
        select: { id: true },
      });
      assertCategoryOwnership(ids, existing.map((category) => category.id));
      const allCategories = await tx.category.findMany({ where: { communityId }, select: { id: true } });
      const removedIds = allCategories.map((category) => category.id).filter((id) => !ids.includes(id));
      assertUniqueCategoryIds(deletedIds);
      if (removedIds.length !== deletedIds.length || removedIds.some((id) => !deletedIds.includes(id))) {
        throw new ApiError(409, "La liste des catégories a changé. Rechargez la page.");
      }
      assertUniqueCategoryIds(replacements.map((replacement) => replacement.fromId));
      for (const { fromId, toId } of replacements) {
        if (!removedIds.includes(fromId) || !ids.includes(toId)) {
          throw new ApiError(422, "Catégorie de destination invalide.");
        }
        await tx.post.updateMany({ where: { communityId, categoryId: fromId }, data: { categoryId: toId } });
      }
      if (await tx.post.count({ where: { communityId, categoryId: { in: removedIds } } })) {
        throw new ApiError(409, "Déplacez les publications avant de supprimer cette catégorie.");
      }
      await tx.category.deleteMany({
        where: { communityId, ...(ids.length ? { id: { notIn: ids } } : {}) },
      });
      return Promise.all(
        categories.map((category, order) =>
          category.id
            ? tx.category.update({
                where: { id: category.id, communityId },
                data: { name: category.name, color: category.color, order },
              })
            : tx.category.create({
                data: { communityId, name: category.name, color: category.color, order },
              }),
        ),
      );
    });
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}
