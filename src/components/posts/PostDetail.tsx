"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Flag, MoreHorizontal, Paperclip, Pencil, Pin, Trash2 } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries, updatePostCaches } from "@/lib/queries";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { useCommunity } from "@/components/community/CommunityContext";
import { formatFileSize, relativeTime, resolveAuthor } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { ReactionButton } from "@/components/posts/ReactionButton";
import { CommentsSection } from "@/components/comments/CommentsSection";
import { ReportDialog } from "@/components/posts/ReportDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonPost } from "@/components/shared/Skeleton";
import { useToast } from "@/components/shared/Toast";
import { Loader } from "@/components/shared/Loader";
import { useDismissibleMenu } from "@/components/shared/useDismissibleMenu";

export function PostDetail({ postId }: { postId: string }) {
  const { currentUser, members } = useCommunity();
  const client = useQueryClient();
  const postQuery = useQuery(queries.post(postId, currentUser.id));
  const post = postQuery.data;
  const loading = postQuery.isPending;
  const error = postQuery.isError && !post;
  const [reportOpen, setReportOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(false);
  const [postDraft, setPostDraft] = useState({ title: "", content: "" });
  const { showToast } = useToast();
  const router = useRouter();
  const { menuRef, onToggle, close } = useDismissibleMenu();

  if (loading)
    return (
      <div className="detail-page">
        <Link href="/" className="back-link"><ArrowLeft size={17} />{fr.actions.back}</Link>
        <Loader><SkeletonPost detail /></Loader>
      </div>
    );
  if (error) return <EmptyState title={fr.state.error} action={<Link href="/">{fr.actions.back}</Link>} />;
  if (!post)
    return <EmptyState title={fr.state.empty} action={<Link href="/">{fr.actions.back}</Link>} />;
  const author = resolveAuthor(members, post.authorId);

  function startEditingPost() {
    setPostDraft({ title: post!.title, content: post!.content });
    setEditingPost(true);
  }

  async function savePost() {
    try {
      await api.updatePost(post!.id, postDraft);
      updatePostCaches(client, currentUser.id, postId, (item) => ({ ...item, ...postDraft, excerpt: postDraft.content }));
      setEditingPost(false);
      showToast(fr.post.updated);
    } catch { showToast(fr.state.error); }
  }

  async function togglePin() {
    try {
      await api.togglePin(postId, !post!.pinned);
      updatePostCaches(client, currentUser.id, postId, (item) => ({ ...item, pinned: !post!.pinned }));
      showToast(fr.post.pinned);
    } catch { showToast(fr.state.error); }
  }

  async function remove() {
    try {
      await api.deletePost(postId);
      client.setQueryData(queries.posts(currentUser.id).queryKey, (items) => items?.filter((item) => item.id !== postId));
      client.removeQueries({ queryKey: queries.post(postId, currentUser.id).queryKey });
      void client.invalidateQueries({ queryKey: queries.community().queryKey });
      void client.invalidateQueries({ queryKey: queries.reports().queryKey });
      void client.invalidateQueries({ queryKey: ["admin", "posts"] });
      void client.invalidateQueries({ queryKey: ["admin", "comments"] });
      showToast(fr.post.deleted);
      router.push("/");
    } catch { showToast(fr.state.error); }
  }

  return (
    <div className="detail-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={17} />
        {fr.actions.back}
      </Link>
      <Card className="post-detail-card">
        <div className="post-detail-top">
          <Avatar member={author} size="lg" />
          <div>
            <strong>{author.name}</strong>
            <span>
              {author.role ? `${fr.members[author.role]} · ` : null}{relativeTime(post.createdAt)}
            </span>
          </div>
          <details ref={menuRef} onToggle={onToggle} className="menu post-detail-menu">
            <summary className="icon-button" aria-label={fr.common.moreActions}>
              <MoreHorizontal size={20} />
            </summary>
            <div className="menu-popover post-menu-popover">
              <button type="button" onClick={() => { close(); setReportOpen(true); }}>
                <Flag size={15} />
                {fr.actions.report}
              </button>
              {currentUser.id === post.authorId ? (
                <button type="button" onClick={() => { close(); startEditingPost(); }}>
                  <Pencil size={15} />
                  {fr.actions.edit}
                </button>
              ) : null}
              {currentUser.role === "admin" || currentUser.role === "moderator" ? (
                <button type="button" onClick={() => { close(); void togglePin(); }}>
                  <Pin size={15} />
                  {fr.actions.pin}
                </button>
              ) : null}
              {currentUser.id === post.authorId ||
              (post.hasPendingReport && (currentUser.role === "admin" || currentUser.role === "moderator")) ? (
                <button type="button" onClick={() => { close(); if (window.confirm(fr.admin.confirmPost)) void remove(); }}>
                  <Trash2 size={15} />
                  {fr.actions.delete}
                </button>
              ) : null}
            </div>
          </details>
        </div>
        {post.pinned ? (
          <span className="detail-pin">
            <Pin size={13} />
            {fr.feed.pinnedPost}
          </span>
        ) : null}
        {editingPost ? (
          <form
            className="post-edit-form"
            onSubmit={(event) => {
              event.preventDefault();
              void savePost();
            }}
          >
            <input
              required
              value={postDraft.title}
              onChange={(event) =>
                setPostDraft((draft) => ({
                  ...draft,
                  title: event.target.value,
                }))
              }
              aria-label={fr.feed.composerTitle}
            />
            <textarea
              required
              rows={6}
              value={postDraft.content}
              onChange={(event) =>
                setPostDraft((draft) => ({
                  ...draft,
                  content: event.target.value,
                }))
              }
              aria-label={fr.feed.composerBody}
            />
            <div>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setEditingPost(false)}
              >
                {fr.actions.cancel}
              </button>
              <button className="button button-primary" type="submit">
                {fr.actions.save}
              </button>
            </div>
          </form>
        ) : (
          <>
            <h1>{post.title}</h1>
            <p className="post-full-content">{post.content}</p>
          </>
        )}
        {post.attachment ? (
          <div className="attachment-card">
            <span>
              <Paperclip size={18} />
            </span>
            <div>
              <strong>{post.attachment.name}</strong>
              <small>{fr.post.attachmentMeta} · {formatFileSize(post.attachment.size)}</small>
            </div>
            {post.attachment.key && post.status !== "failed" ? (
              <a className="attachment-download" href={`/api/posts/${post.id}/attachment`} download aria-label={`${fr.post.downloadAttachment} ${post.attachment.name}`}>
                <Download size={16} aria-hidden="true" />
                <span>{fr.post.downloadAttachment}</span>
              </a>
            ) : null}
          </div>
        ) : null}
        <div className="detail-actions">
          <ReactionButton
            count={post.likes}
            active={post.liked}
            onClick={() => {
              void api
                .toggleLike(post.id)
                .then((reaction) => updatePostCaches(client, currentUser.id, postId, (item) => ({ ...item, ...reaction })))
                .catch(() => showToast(fr.state.error));
            }}
          />
          <span>
            {post.commentCount} {fr.feed.comments}
          </span>
        </div>
      </Card>
      <CommentsSection
        postId={postId}
        members={members}
        user={currentUser}
        onCountChange={(delta) =>
          updatePostCaches(client, currentUser.id, postId, (item) => ({
            ...item, commentCount: Math.max(0, item.commentCount + delta),
          }))
        }
      />
      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmit={async (reason) => {
          await api.reportPost(postId, reason);
          await Promise.all([
            client.invalidateQueries({ queryKey: queries.reports().queryKey }),
            client.invalidateQueries({ queryKey: queries.post(postId, currentUser.id).queryKey }),
            client.invalidateQueries({ queryKey: ["admin", "posts"] }),
          ]);
          showToast(fr.report.sent);
        }}
      />
    </div>
  );
}
