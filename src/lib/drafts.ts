"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { z } from "zod";

const eventName = "santu:drafts";
const unreadable = "!";

function subscribe(callback: () => void) {
  window.addEventListener(eventName, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(eventName, callback);
    window.removeEventListener("storage", callback);
  };
}

function read(key: string) {
  try { return localStorage.getItem(key) ?? "[]"; }
  catch { return unreadable; }
}

function parse<T>(raw: string, schema: z.ZodType<T[]>): T[] {
  if (raw === unreadable) throw new Error("Stockage local indisponible.");
  return schema.parse(JSON.parse(raw));
}

export function useDrafts<T>(key: string, schema: z.ZodType<T[]>) {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "[]");
  const result = useMemo(() => {
    try { return { items: parse(raw, schema), error: false }; }
    catch { return { items: [] as T[], error: true }; }
  }, [raw, schema]);

  const update = useCallback((change: (items: T[]) => T[]) => {
    const items = parse(read(key), schema);
    const next = schema.parse(change(items));
    if (next.length) localStorage.setItem(key, JSON.stringify(next));
    else localStorage.removeItem(key);
    window.dispatchEvent(new Event(eventName));
  }, [key, schema]);
  return { ...result, update };
}

export const postDraftsSchema = z.array(z.object({
  id: z.uuid(), authorId: z.string(), categoryId: z.string(), title: z.string(), content: z.string(),
  excerpt: z.string(), createdAt: z.string(), likes: z.number(), liked: z.boolean(),
  commentCount: z.number(), pinned: z.boolean(), status: z.literal("failed"),
  attachment: z.object({ key: z.string().optional(), name: z.string(), size: z.number(), type: z.string() }).optional(),
}));
export const commentDraftsSchema = z.array(z.object({
  id: z.uuid(), postId: z.string(), authorId: z.string(), content: z.string(),
  createdAt: z.string(), parentId: z.string().nullable(), likes: z.number(), status: z.literal("failed"),
}));
export const postEditorSchema = z.array(z.object({ title: z.string(), content: z.string(), categoryId: z.string() })).max(1);
export const commentEditorSchema = z.array(z.string()).max(1);
