"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import type { Comment, Member } from "@/types";
import { Card } from "@/components/ui/card";
import { CommentForm } from "@/components/CommentForm";
import { CommentThread } from "@/components/CommentThread";
import { EmptyState } from "@/components/EmptyState";
import { useToast } from "@/components/Toast";
import { Loader } from "@/components/Loader";

type Props = {
  postId: string;
  members: Member[];
  user: Member;
  variant?: "page" | "inline";
  onCountChange?: (delta: number, lastCommenterId?: string) => void;
};

export function CommentsSection({ postId, members, user, variant = "page", onCountChange }: Props) {
  const client = useQueryClient();
  const query = useQuery(queries.comments(postId));
  const [drafts, setDrafts] = useState<Comment[]>([]);
  const comments = useMemo(() => [...(query.data ?? []), ...drafts], [query.data, drafts]);
  const loading = query.isPending;
  const error = query.isError && !query.data;
  const setComments = (update: (items: Comment[]) => Comment[]) => {
    void client.cancelQueries({ queryKey: queries.comments(postId).queryKey });
    client.setQueryData(queries.comments(postId).queryKey, (items) => update(items ?? []));
  };
  const { showToast } = useToast();
  const inline = variant === "inline";

  async function submit(content: string, parentId: string | null) {
    const optimistic: Comment = {
      id: `optimistic-${Date.now()}`,
      postId,
      authorId: user.id,
      content,
      parentId,
      createdAt: new Date().toISOString(),
      likes: 0,
      status: "sending",
    };
    setDrafts((items) => [...items, optimistic]);
    try {
      const saved = await api.createComment(postId, content, parentId);
      await client.cancelQueries({ queryKey: queries.comments(postId).queryKey });
      setComments((items) => [...items.filter((item) => item.id !== saved.id), saved]);
      setDrafts((items) => items.filter((item) => item.id !== optimistic.id));
      void client.invalidateQueries({ queryKey: queries.comments(postId).queryKey });
      onCountChange?.(1, user.id);
      showToast(fr.post.sent);
    } catch {
      setDrafts((items) =>
        items.map((item) => (item.id === optimistic.id ? { ...item, status: "failed" } : item)),
      );
    }
  }

  async function retry(comment: Comment) {
    setDrafts((items) =>
      items.map((item) => (item.id === comment.id ? { ...item, status: "sending" } : item)),
    );
    try {
      const saved = await api.createComment(postId, comment.content, comment.parentId);
      await client.cancelQueries({ queryKey: queries.comments(postId).queryKey });
      setComments((items) => [...items.filter((item) => item.id !== saved.id), saved]);
      setDrafts((items) => items.filter((item) => item.id !== comment.id));
      void client.invalidateQueries({ queryKey: queries.comments(postId).queryKey });
      onCountChange?.(1, user.id);
    } catch {
      setDrafts((items) =>
        items.map((item) => (item.id === comment.id ? { ...item, status: "failed" } : item)),
      );
    }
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
    onCountChange?.(-removed);
    showToast(fr.post.commentDeleted);
  }

  const composer = (
    <CommentForm user={user} compact={inline} onSubmit={(content) => submit(content, null)} />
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
      {loading ? (
        <Loader className="comments-status" />
      ) : error ? (
        <p className="comments-status" role="alert">
          {fr.state.error}
        </p>
      ) : comments.length ? (
        <CommentThread
          comments={comments}
          members={members}
          user={user}
          onReply={submit}
          onRetry={retry}
          onLike={like}
          onEdit={edit}
          onDelete={remove}
        />
      ) : inline ? (
        <p className="comments-status">{fr.post.noComments}</p>
      ) : (
        <EmptyState title={fr.post.noComments} />
      )}
    </section>
  );
}
