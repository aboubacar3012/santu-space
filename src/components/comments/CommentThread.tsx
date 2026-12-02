"use client";

import { Flag, Heart, MessageCircle, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CommentForm } from "@/components/comments/CommentForm";
import { ReportDialog } from "@/components/posts/ReportDialog";
import { fr } from "@/i18n/fr";
import { relativeTime, resolveAuthor } from "@/lib/utils";
import { useToast } from "@/components/shared/Toast";
import type { Author, Comment, Member } from "@/types";

type CommentActions = {
  onReply: (content: string, parentId: string) => Promise<void>;
  onRetry: (comment: Comment) => Promise<void>;
  onLike: (comment: Comment) => Promise<void>;
  onEdit: (comment: Comment, content: string) => Promise<void>;
  onDelete: (comment: Comment) => Promise<void>;
  onDiscard: (comment: Comment) => Promise<void>;
  onReport: (comment: Comment, reason: string) => Promise<void>;
};

export function CommentThread({
  comments,
  members,
  user,
  draftPrefix,
  ...actions
}: {
  comments: Comment[];
  members: Member[];
  user: Member;
  draftPrefix: string;
} & CommentActions) {
  return (
    <div className="comment-threads">
      {comments
        .filter((comment) => !comment.parentId || !comments.some((parent) => parent.id === comment.parentId))
        .map((comment) => {
          const author = resolveAuthor(members, comment.authorId);
          return (
            <CommentBranch
              key={comment.id}
              comment={comment}
              author={author}
              replies={comments.filter((item) => item.parentId === comment.id)}
              members={members}
              user={user}
              draftPrefix={draftPrefix}
              {...actions}
            />
          );
        })}
    </div>
  );
}

function CommentBranch({
  comment,
  author,
  replies,
  members,
  user,
  draftPrefix,
  ...actions
}: {
  comment: Comment;
  author: Author;
  replies: Comment[];
  members: Member[];
  user: Member;
  draftPrefix: string;
} & CommentActions) {
  const [replying, setReplying] = useState(false);
  return (
    <article className="comment-branch" id={`comment-${comment.id}`}>
      <div className="comment-main">
        <Avatar member={author} size="md" />
        <div className="comment-body">
          <CommentEntry
            comment={comment}
            author={author}
            user={user}
            {...actions}
            onReplyClick={() => setReplying((value) => !value)}
          />
          {replying ? (
            <CommentForm
              user={user}
              draftKey={`${draftPrefix}:${comment.id}`}
              compact
              placeholder={`${fr.post.replyTo} ${author.name}…`}
              onSubmit={(content) => actions.onReply(content, comment.id)}
              onCancel={() => setReplying(false)}
            />
          ) : null}
          {replies.length ? (
            <div className="comment-replies">
              {replies.map((reply) => {
                const replyAuthor = resolveAuthor(members, reply.authorId);
                return (
                  <div className="nested-comment" key={reply.id} id={`comment-${reply.id}`}>
                    <Avatar member={replyAuthor} size="sm" />
                    <div>
                      <CommentEntry
                        comment={reply}
                        author={replyAuthor}
                        user={user}
                        {...actions}
                        compact
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function CommentEntry({
  comment,
  author,
  user,
  compact = false,
  onReply,
  onRetry,
  onLike,
  onEdit,
  onDelete,
  onDiscard,
  onReport,
  onReplyClick,
}: {
  comment: Comment;
  author: Author;
  user: Member;
  compact?: boolean;
  onReply?: CommentActions["onReply"];
  onReplyClick?: () => void;
} & Omit<CommentActions, "onReply">) {
  const [editing, setEditing] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [content, setContent] = useState(comment.content);
  const [editError, setEditError] = useState(false);
  const { showToast } = useToast();
  const isAuthor = comment.authorId === user.id;
  const canDelete = isAuthor || (Boolean(comment.hasPendingReport) && (user.role === "admin" || user.role === "moderator"));
  void onReply;

  return (
    <>
      <div className="comment-bubble">
        <div>
          <strong>{author.name}</strong>
          <span>{relativeTime(comment.createdAt)}</span>
        </div>
        {editing ? (
          <form
            className="comment-edit-form"
            onSubmit={async (event) => {
              event.preventDefault();
              setEditError(false);
              try {
                await onEdit(comment, content);
                setEditing(false);
              } catch {
                setEditError(true);
              }
            }}
          >
            <textarea
              required
              rows={3}
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            {editError ? <p role="alert">{fr.post.commentUpdateFailed}</p> : null}
            <div>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                {fr.actions.cancel}
              </Button>
              <Button size="sm" type="submit">
                {fr.actions.save}
              </Button>
            </div>
          </form>
        ) : (
          <p>{comment.content}</p>
        )}
      </div>
      <div className="comment-meta">
        <button type="button" disabled={Boolean(comment.status)} onClick={() => void onLike(comment)}>
          <Heart size={compact ? 12 : 13} />
          {comment.likes}
        </button>
        {!compact && onReplyClick && !comment.status ? (
          <button type="button" onClick={onReplyClick}>
            <MessageCircle size={13} />
            {fr.actions.reply}
          </button>
        ) : null}
        {isAuthor && !comment.status ? (
          <button type="button" onClick={() => setEditing(true)}>
            <Pencil size={12} />
            {fr.actions.edit}
          </button>
        ) : null}
        {!comment.status ? (
          <button type="button" onClick={() => setReportOpen(true)}>
            <Flag size={12} />
            {fr.actions.report}
          </button>
        ) : null}
        {canDelete && !comment.status ? (
          <button type="button" className="failed-label" onClick={() => {
            if (window.confirm(fr.admin.confirmComment)) void onDelete(comment).catch(() => showToast(fr.post.commentDeleteFailed));
          }}>
            <Trash2 size={12} />
            {fr.actions.delete}
          </button>
        ) : null}
        {comment.status === "sending" ? (
          <span className="sending-label">{fr.post.sending}</span>
        ) : null}
        {comment.status === "failed" ? (
          <><button type="button" className="failed-label" onClick={() => void onRetry(comment)}>
            <RotateCcw size={13} />
            {fr.actions.retry}
          </button><button type="button" onClick={() => void onDiscard(comment)}>{fr.feed.discardDraft}</button></>
        ) : null}
      </div>
      <ReportDialog
        open={reportOpen}
        title={fr.report.commentTitle}
        onClose={() => setReportOpen(false)}
        onSubmit={(reason) => onReport(comment, reason)}
      />
    </>
  );
}
