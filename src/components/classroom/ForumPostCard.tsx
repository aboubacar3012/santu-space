"use client";

import { useState } from "react";
import { FileText, Flag, MessageCircle, MoreHorizontal, Pin } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { ReactionButton } from "@/components/posts/ReactionButton";
import { ReportDialog } from "@/components/posts/ReportDialog";
import { ForumComments } from "@/components/classroom/ForumComments";
import { useDismissibleMenu } from "@/components/shared/useDismissibleMenu";
import { fr } from "@/i18n/fr";
import { formatFileSize, relativeTime } from "@/lib/utils";
import type { Member } from "@/types";
import type { ForumPost } from "@/types/classroom";

export function ForumPostCard({ post, user, onLike, onCommentLike, onAddComment, onReport }: {
  post: ForumPost;
  user: Member;
  onLike: () => void;
  onCommentLike: (commentId: string) => void;
  onAddComment: (content: string, parentId: string | null) => Promise<void>;
  onReport: (reason: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const { menuRef, onToggle, close } = useDismissibleMenu();
  const images = post.attachments.filter((file) => file.previewUrl);
  const documents = post.attachments.filter((file) => !file.previewUrl);
  const commentsId = `forum-comments-${post.id}`;

  return (
    <>
      <Card className={`post-card ${post.pinned ? "is-pinned" : ""}`}>
        {post.pinned ? (
          <div className="pin-label">
            <Pin size={13} fill="currentColor" />
            {fr.classroom.forum.pinned}
          </div>
        ) : null}
        <div className="post-header">
          <Avatar member={post.author} />
          <div className="post-author">
            <strong title={post.author.name}>{post.author.name}</strong>
            <span>
              {post.author.role ? <>{fr.members[post.author.role]} <i>·</i> </> : null}
              {relativeTime(post.createdAt)}
            </span>
          </div>
          <details ref={menuRef} onToggle={onToggle} className="menu post-menu">
            <summary className="icon-button" aria-label={fr.common.moreActions}>
              <MoreHorizontal size={19} />
            </summary>
            <div className="menu-popover post-menu-popover">
              <button type="button" onClick={() => { close(); setReportOpen(true); }}>
                <Flag size={15} />
                {fr.actions.report}
              </button>
            </div>
          </details>
        </div>
        <div className="post-content">
          <h2>{post.title}</h2>
          <p className="forum-body">{post.content}</p>
          {images.length ? (
            <div className="forum-images">
              {images.map((file) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={file.previewUrl} src={file.previewUrl} alt={file.name} loading="lazy" decoding="async" />
              ))}
            </div>
          ) : null}
          {documents.length ? (
            <ul className="forum-docs" aria-label={fr.classroom.forum.attachments}>
              {documents.map((file) => (
                <li key={file.name} className="attachment-chip">
                  <FileText size={14} />
                  <span className="truncate">{file.name} · {formatFileSize(file.size)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="post-footer">
          <ReactionButton count={post.likes} active={post.liked} onClick={onLike} />
          <button
            type="button"
            className={`comment-button ${open ? "active" : ""}`}
            aria-expanded={open}
            aria-controls={commentsId}
            onClick={() => setOpen((value) => !value)}
          >
            <MessageCircle size={17} />
            {post.comments.length} <span>{fr.classroom.forum.comments}</span>
          </button>
        </div>
        {open ? (
          <div id={commentsId}>
            <ForumComments comments={post.comments} user={user} onAdd={onAddComment} onLike={onCommentLike} />
          </div>
        ) : null}
      </Card>
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} onSubmit={onReport} />
    </>
  );
}
