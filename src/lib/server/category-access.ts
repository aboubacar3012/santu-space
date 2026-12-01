import { ApiError } from "./auth";

export function assertUniqueCategoryIds(ids: string[]) {
  if (new Set(ids).size !== ids.length) {
    throw new ApiError(422, "Une catégorie ne peut apparaître qu’une seule fois.");
  }
}

export function assertCategoryOwnership(ids: string[], existingIds: string[]) {
  const existing = new Set(existingIds);
  if (ids.some((id) => !existing.has(id))) {
    throw new ApiError(422, "Catégorie introuvable dans cette communauté.");
  }
}
