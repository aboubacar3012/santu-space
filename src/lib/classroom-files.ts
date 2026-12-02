/** Adresse d'un fichier de cours téléversé : l'API vérifie l'appartenance à l'espace puis redirige vers S3. */
export function lessonFileUrl(communityId: string, key: string, options: { inline?: boolean; name?: string } = {}) {
  const search = new URLSearchParams({ key });
  if (options.inline) search.set("inline", "1");
  if (options.name) search.set("name", options.name);
  return `/api/communities/${encodeURIComponent(communityId)}/files?${search}`;
}
