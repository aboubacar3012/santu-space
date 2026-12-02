"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import type { Comment, Member } from "@/types";
import { Card } from "@/components/ui/card";
import { CommentForm } from "@/components/comments/CommentForm";
import { CommentThread } from "@/components/comments/CommentThread";
import { EmptyState } from "@/components/shared/EmptyState";
import { useToast } from "@/components/shared/Toast";
import { Loader } from "@/components/shared/Loader";
import { useCommunity } from "@/components/community/CommunityContext";
import { commentDraftsSchema, useDrafts } from "@/lib/drafts";

type Props = {
  postId: string;
  members: Member[];
  user: Member;
  variant?: "page" | "inline";
  onCountChange?: (delta: number, lastCommenterId?: string) => void;
};

export function CommentsSection({ postId, members, user, variant = "page", onCountChange }: Props) {
  const client = useQueryClient();
  const { community } = useCommunity();
  const query = useQuery(queries.comments(postId));
  const storedDrafts = useDrafts(`santu:drafts:comments:${community.id}:${user.id}:${postId}`, commentDraftsSchema);
  const [sendingIds, setSendingIds] = useState<string[]>([]);
  const savedDraftIds = useMemo(() => new Set((query.data ?? []).filter((item) => item.authorId === user.id).map((item) => item.id)), [query.data, user.id]);
  const comments = useMemo(() => [...(query.data ?? []), ...storedDrafts.items.filter((draft) => !savedDraftIds.has(draft.id)).map((draft): Comment => ({
    ...draft, status: sendingIds.includes(draft.id) ? "sending" : "failed",
  }))], [query.data, storedDrafts.items, savedDraftIds, sendingIds]);
  const editorPrefix = `santu:editor:comment:${community.id}:${user.id}:${postId}`;
  const loading = query.isPending;
  const error = query.isError && !query.data;
  const setComments = (update: (items: Comment[]) => Comment[]) => {
    void client.cancelQueries({ queryKey: queries.comments(postId).queryKey });
    client.setQueryData(queries.comments(postId).queryKey, (items) => update(items ?? []));
  };
  const { showToast } = useToast();
  const updateDrafts = storedDrafts.update;
  useEffect(() => {
    if (!storedDrafts.items.some((draft) => savedDraftIds.has(draft.id))) return;
    try { updateDrafts((items) => items.filter((draft) => !savedDraftIds.has(draft.id))); }
    catch { showToast(fr.feed.draftStorageError); }
  }, [savedDraftIds, storedDrafts.items, updateDrafts, showToast]);
  const inline = variant === "inline";
  useEffect(() => {
    if (loading || !window.location.hash.startsWith("#comment-")) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [loading, comments]);

  async function submit(content: string, parentId: string | null) {
    const optimistic = {
      id: crypto.randomUUID(),
      postId,
      authorId: user.id,
      content,
      parentId,
      createdAt: new Date().toISOString(),
      likes: 0,
      status: "failed" as const,
    };
    try {
      storedDrafts.update((items) => [...items, optimistic]);
    } catch {
      showToast(fr.feed.draftStorageError);
      throw new Error(fr.feed.draftStorageError);
    }
    await retry(optimistic);
  }

  async function retry(comment: Comment) {
    if (sendingIds.includes(comment.id)) return;
    setSendingIds((items) => [...items, comment.id]);
    try {
      const saved = await api.createComment(postId, comment.content, comment.parentId, comment.id);
      await client.cancelQueries({ queryKey: queries.comments(postId).queryKey });
      const alreadyLoaded = client.getQueryData(queries.comments(postId).queryKey)?.some((item) => item.id === saved.id);
      setComments((items) => [...items.filter((item) => item.id !== saved.id), saved]);
      storedDrafts.update((items) => items.filter((item) => item.id !== comment.id));
      void client.invalidateQueries({ queryKey: queries.comments(postId).queryKey });
      if (!alreadyLoaded) onCountChange?.(1, user.id);
      showToast(fr.post.sent);
    } catch { showToast(fr.post.commentFailed); }
    finally { setSendingIds((items) => items.filter((id) => id !== comment.id)); }
  }

  async function like(comment: Comment) {
    const previous = comment.likes;
    setComments((items) =>
      items.map((item) => (item.id === comment.id ? { ...item, likes: item.likes + 1 } : item)),
    );
    try {
      const next = await api.toggleCommentLike(comment.id);
      setComments((items) =>
        items.map((item) => (item.id === comment.id ? { ...item, likes: next.likes } : item)),
      );
    } catch {
      setComments((items) =>
        items.map((item) => (item.id === comment.id ? { ...item, likes: previous } : item)),
      );
      showToast(fr.state.error);
    }
  }

  async function edit(comment: Comment, content: string) {
    const updated = await api.updateComment(comment.id, content);
    setComments((items) =>
      items.map((item) => (item.id === comment.id ? { ...item, content: updated.content } : item)),
    );
    showToast(fr.post.commentUpdated);
  }

  async function remove(comment: Comment) {
    await api.deleteComment(comment.id);
    const removed = comments.filter(
      (item) => item.id === comment.id || item.parentId === comment.id,
    ).length;
    setComments((items) =>
      items.filter((item) => item.id !== comment.id && item.parentId !== comment.id),
    );
    void client.invalidateQueries({ queryKey: queries.reports().queryKey });
    void client.invalidateQueries({ queryKey: ["admin", "comments"] });
    onCountChange?.(-removed);
    showToast(fr.post.commentDeleted);
  }

  const composer = (
    <CommentForm user={user} draftKey={`${editorPrefix}:root`} compact={inline} onSubmit={(content) => submit(content, null)} />
  );

  return (
    <section
      id={inline ? undefined : "comments"}
      className={inline ? "inline-comments" : "comments-section"}
      aria-busy={loading}
    >
      {inline ? null : (
        <div className="comments-heading">
          <h2>{fr.post.responses}</h2>
          <span>{comments.length}</span>
        </div>
      )}
      {inline ? composer : <Card className="comment-composer-card">{composer}</Card>}
      {storedDrafts.error ? <p role="alert">{fr.feed.draftStorageError}</p> : null}
      {loading ? <Loader className="comments-status" /> : null}
      {error ? <p className="comments-status" role="alert">{fr.state.error}</p> : null}
      {comments.length ? (
        <CommentThread
          comments={comments}
          members={members}
          user={user}
          draftPrefix={editorPrefix}
          onReply={submit}
          onRetry={retry}
          onLike={like}
          onEdit={edit}
          onDelete={remove}
          onReport={async (comment, reason) => {
            await api.reportComment(comment.id, reason);
            await Promise.all([
              client.invalidateQueries({ queryKey: queries.comments(postId).queryKey }),
              client.invalidateQueries({ queryKey: queries.reports().queryKey }),
              client.invalidateQueries({ queryKey: ["admin", "comments"] }),
            ]);
            showToast(fr.report.sent);
          }}
          onDiscard={async (comment) => {
            try { storedDrafts.update((items) => items.filter((item) => item.id !== comment.id)); }
            catch { showToast(fr.feed.draftStorageError); }
          }}
        />
      ) : !loading && !error && inline ? (
        <p className="comments-status">{fr.post.noComments}</p>
      ) : !loading && !error ? (
        <EmptyState title={fr.post.noComments} />
      ) : null}
    </section>
  );
}
