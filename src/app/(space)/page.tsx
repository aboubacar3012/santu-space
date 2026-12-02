"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries, updatePostCaches } from "@/lib/queries";
import { useCommunity } from "@/components/community/CommunityContext";
import { fr } from "@/i18n/fr";
import type { Post, PostAttachment, SortMode } from "@/types";
import { PostComposer } from "@/components/posts/PostComposer";
import { CategoryChips } from "@/components/posts/CategoryChips";
import { PostCard } from "@/components/posts/PostCard";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonPost } from "@/components/shared/Skeleton";
import { CommunitySidebarCard } from "@/components/community/CommunitySidebarCard";
import { TopMembersCard } from "@/components/members/TopMembersCard";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/Toast";
import { focusPost, useFocusRequest } from "@/lib/focus-post";
import { Loader } from "@/components/shared/Loader";
import { resolveAuthor } from "@/lib/utils";
import { postDraftsSchema, useDrafts } from "@/lib/drafts";

const pageSize = 6;
const FOCUS_TTL = 15_000;

function arrange(posts: Post[], category: string, sort: SortMode) {
  const next = posts.filter((post) => category === "all" || post.categoryId === category);
  if (sort === "popular") return [...next].sort((a, b) => b.likes - a.likes);
  if (sort === "pinned") return [...next].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return [...next].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) || +new Date(b.createdAt) - +new Date(a.createdAt),
  );
}

export default function CommunityPage() {
  const { currentUser, community, members, categories } = useCommunity();
  const client = useQueryClient();
  const postQuery = useQuery(queries.posts(currentUser.id));
  const storedDrafts = useDrafts(
    `santu:drafts:posts:${community.id}:${currentUser.id}`,
    postDraftsSchema,
  );
  const [sendingIds, setSendingIds] = useState<string[]>([]);
  const savedDraftIds = useMemo(
    () =>
      new Set(
        (postQuery.data ?? [])
          .filter((post) => post.authorId === currentUser.id)
          .map((post) => post.id),
      ),
    [postQuery.data, currentUser.id],
  );
  const posts = useMemo(
    () => [
      ...storedDrafts.items
        .filter((draft) => !savedDraftIds.has(draft.id))
        .map(
          (draft): Post => ({
            ...draft,
            status: sendingIds.includes(draft.id) ? "sending" : "failed",
          }),
        ),
      ...(postQuery.data ?? []),
    ],
    [storedDrafts.items, savedDraftIds, sendingIds, postQuery.data],
  );
  const topMembers = useMemo(
    () => [...members].sort((a, b) => b.posts - a.posts).slice(0, 5),
    [members],
  );
  const loading = postQuery.isPending;
  const error = postQuery.isError && !postQuery.data;
  const [selected, setSelected] = useState("all");
  const [sort, setSort] = useState<SortMode>("recent");
  const [visible, setVisible] = useState(pageSize);
  const [loadingMore, setLoadingMore] = useState(false);
  const { showToast } = useToast();
  const updateDrafts = storedDrafts.update;
  useEffect(() => {
    if (!storedDrafts.items.some((draft) => savedDraftIds.has(draft.id))) return;
    try {
      updateDrafts((items) => items.filter((draft) => !savedDraftIds.has(draft.id)));
    } catch {
      showToast(fr.feed.draftStorageError);
    }
  }, [savedDraftIds, storedDrafts.items, updateDrafts, showToast]);
  const focus = useFocusRequest();
  const handledToken = useRef(0);
  const [appliedToken, setAppliedToken] = useState(0);

  const target = focus ? posts.find((post) => post.id === focus.postId) : undefined;

  // Une notification vise un post : on adapte filtre et pagination pour qu'il soit affiché (ajustement pendant le rendu)
  if (focus && target && appliedToken !== focus.token) {
    setAppliedToken(focus.token);
    const nextCategory = selected !== "all" && target.categoryId !== selected ? "all" : selected;
    if (nextCategory !== selected) setSelected(nextCategory);
    const position = arrange(posts, nextCategory, sort).findIndex((post) => post.id === target.id);
    if (position + 1 > visible) setVisible(position + 1);
  }

  const filtered = useMemo(() => arrange(posts, selected, sort), [posts, selected, sort]);

  useEffect(() => {
    if (
      !focus ||
      loading ||
      !target ||
      appliedToken !== focus.token ||
      handledToken.current === focus.token
    )
      return;
    const element = document.getElementById(`post-${focus.postId}`);
    if (!element) return;
    handledToken.current = focus.token;
    if (Date.now() - focus.token < FOCUS_TTL) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      element.classList.add("is-targeted");
      window.setTimeout(() => element.classList.remove("is-targeted"), 2800);
    }
    focusPost.clear();
  }, [focus, loading, target, appliedToken, visible, selected]);

  async function publish(draft: {
    title: string;
    content: string;
    categoryId: string;
    attachment?: PostAttachment;
  }) {
    const optimistic = {
      ...draft,
      id: crypto.randomUUID(),
      authorId: currentUser.id,
      excerpt: draft.content,
      createdAt: new Date().toISOString(),
      likes: 0,
      liked: false,
      commentCount: 0,
      pinned: false,
      status: "failed" as const,
    };
    try {
      storedDrafts.update((items) => [optimistic, ...items]);
    } catch {
      showToast(fr.feed.draftStorageError);
      throw new Error(fr.feed.draftStorageError);
    }
    await retry(optimistic);
  }

  async function retry(post: Post) {
    if (sendingIds.includes(post.id)) return;
    setSendingIds((items) => [...items, post.id]);
    try {
      const saved = await api.createPost(post, currentUser.id, post.id);
      await client.cancelQueries({ queryKey: queries.posts(currentUser.id).queryKey });
      client.setQueryData(queries.posts(currentUser.id).queryKey, (items) => [
        saved,
        ...(items ?? []).filter((item) => item.id !== saved.id),
      ]);
      storedDrafts.update((items) => items.filter((item) => item.id !== post.id));
      void client.invalidateQueries({ queryKey: queries.community().queryKey });
      showToast(fr.feed.published);
    } catch {
      showToast(fr.feed.failed);
    } finally {
      setSendingIds((items) => items.filter((id) => id !== post.id));
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    await new Promise((resolve) => setTimeout(resolve, 350));
    setVisible((count) => count + pageSize);
    setLoadingMore(false);
  }

  return (
    <div className="community-page">
      <section className="feed-column">
        {storedDrafts.error ? <p role="alert">{fr.feed.draftStorageError}</p> : null}
        {error ? (
          <div role="alert">
            <EmptyState
              title={fr.state.error}
              action={
                <Button onClick={() => void postQuery.refetch()}>
                  <AlertCircle size={16} />
                  {fr.actions.retry}
                </Button>
              }
            />
          </div>
        ) : null}
        <div className="page-intro">
          <p className="eyebrow">{community?.name ?? fr.brand}</p>
          <h1>{fr.feed.title}</h1>
          <p>{fr.feed.subtitle}</p>
        </div>
        <PostComposer user={currentUser} categories={categories} onPublish={publish} />
        <CategoryChips
          categories={categories}
          selected={selected}
          sort={sort}
          onSelect={(id) => {
            setSelected(id);
            setVisible(pageSize);
          }}
          onSort={setSort}
        />
        <div
          className="post-list"
          aria-label={loading ? fr.common.loadingPosts : undefined}
          aria-busy={loading}
        >
          {loading ? (
            <Loader className="post-skeleton-list" label={fr.common.loadingPosts}>
              {Array.from({ length: 3 }, (_, index) => (
                <SkeletonPost key={index} />
              ))}
            </Loader>
          ) : filtered.length ? (
            filtered.slice(0, visible).map((post) => {
              const author = resolveAuthor(members, post.authorId);
              const category = categories.find((item) => item.id === post.categoryId) ?? {
                id: post.categoryId,
                name: fr.feed.categoryUnavailable,
                color: "neutral",
                order: 0,
              };
              const lastCommenter = post.lastCommenterId
                ? resolveAuthor(members, post.lastCommenterId)
                : undefined;
              return (
                <PostCard
                  key={post.id}
                  openToken={
                    focus?.postId === post.id && focus.openComments ? focus.token : undefined
                  }
                  post={post}
                  author={author}
                  category={category}
                  lastCommenter={lastCommenter}
                  members={members}
                  user={currentUser}
                  onCommentCountChange={(delta, commenterId) =>
                    updatePostCaches(client, currentUser.id, post.id, (item) => ({
                      ...item,
                      commentCount: Math.max(0, item.commentCount + delta),
                      lastCommenterId: commenterId ?? item.lastCommenterId,
                    }))
                  }
                  onLike={() => {
                    void api
                      .toggleLike(post.id)
                      .then((reaction) =>
                        updatePostCaches(client, currentUser.id, post.id, (item) => ({
                          ...item,
                          ...reaction,
                        })),
                      )
                      .catch(() => showToast(fr.state.error));
                  }}
                  onReport={async (reason) => {
                    await api.reportPost(post.id, reason);
                    await Promise.all([
                      client.invalidateQueries({ queryKey: queries.reports().queryKey }),
                      client.invalidateQueries({ queryKey: queries.post(post.id, currentUser.id).queryKey }),
                      client.invalidateQueries({ queryKey: ["admin", "posts"] }),
                    ]);
                    showToast(fr.report.sent);
                  }}
                  onRetry={post.status === "failed" ? () => void retry(post) : undefined}
                  onDiscard={() => {
                    try {
                      storedDrafts.update((items) => items.filter((item) => item.id !== post.id));
                    } catch {
                      showToast(fr.feed.draftStorageError);
                    }
                  }}
                />
              );
            })
          ) : !error ? (
            <EmptyState title={fr.feed.empty} description={fr.feed.emptyHint} />
          ) : null}
        </div>
        {!loading && filtered.length ? (
          <Pagination
            visible={Math.min(visible, filtered.length)}
            total={filtered.length}
            loading={loadingMore}
            onLoadMore={() => void loadMore()}
          />
        ) : null}
      </section>
      <aside className="community-sidebar" aria-label={fr.community.explore}>
        <CommunitySidebarCard community={community} user={currentUser} />
        <TopMembersCard members={topMembers} />
      </aside>
    </div>
  );
}
