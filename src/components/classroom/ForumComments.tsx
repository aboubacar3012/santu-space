"use client";

import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ReactionButton } from "@/components/posts/ReactionButton";
import { fr } from "@/i18n/fr";
import { relativeTime } from "@/lib/utils";
import type { Member } from "@/types";
import type { ForumComment } from "@/types/classroom";

function CommentForm({ user, placeholder, autoFocus, onSubmit, onCancel }: {
  user: Member;
  placeholder: string;
  autoFocus?: boolean;
  onSubmit: (content: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = value.trim();
    if (!content || sending) return;
    setSending(true);
    setError(false);
    try {
      await onSubmit(content);
      setValue("");
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="forum-comment-form" onSubmit={submit}>
      <Avatar member={user} size="sm" />
      <label>
        <span className="sr-only">{placeholder}</span>
        <textarea rows={1} autoFocus={autoFocus} maxLength={2000} value={value} placeholder={placeholder} onChange={(event) => setValue(event.target.value)} />
      </label>
      {onCancel ? <Button variant="ghost" size="sm" onClick={onCancel}>{fr.actions.cancel}</Button> : null}
      <Button type="submit" size="sm" disabled={sending || !value.trim()}>
        {sending ? fr.classroom.forum.sending : fr.classroom.forum.send}
      </Button>
      {error ? <p role="alert" className="forum-error">{fr.classroom.forum.commentFailed}</p> : null}
    </form>
  );
}

function CommentItem({ comment, user, canReply, onReply, onLike }: {
  comment: ForumComment;
  user: Member;
  canReply: boolean;
  onReply: (parentId: string, content: string) => Promise<void>;
  onLike: (commentId: string) => void;
}) {
  const [replying, setReplying] = useState(false);
  return (
    <li className="forum-comment">
      <Avatar member={comment.author} size="sm" />
      <div>
        <div className="forum-comment-bubble">
          <strong>{comment.author.name}</strong>
          <p>{comment.content}</p>
        </div>
        <div className="forum-comment-actions">
          <span>{relativeTime(comment.createdAt)}</span>
          <ReactionButton count={comment.likes} active={comment.liked} onClick={() => onLike(comment.id)} />
          {canReply ? (
            <button type="button" aria-expanded={replying} onClick={() => setReplying((open) => !open)}>
              {fr.classroom.forum.reply}
            </button>
          ) : null}
        </div>
        {replying ? (
          <CommentForm
            user={user}
            autoFocus
            placeholder={fr.classroom.forum.replyTo.replace("{name}", comment.author.name)}
            onCancel={() => setReplying(false)}
            onSubmit={async (content) => { await onReply(comment.id, content); setReplying(false); }}
          />
        ) : null}
      </div>
    </li>
  );
}

export function ForumComments({ comments, user, onAdd, onLike }: {
  comments: ForumComment[];
  user: Member;
  onAdd: (content: string, parentId: string | null) => Promise<void>;
  onLike: (commentId: string) => void;
}) {
  const roots = comments.filter((comment) => !comment.parentId);
  return (
    <div className="forum-comments">
      {roots.length ? (
        <ul>
          {roots.map((root) => (
            <li key={root.id} className="forum-thread">
              <ul>
                <CommentItem comment={root} user={user} canReply onLike={onLike} onReply={(parentId, content) => onAdd(content, parentId)} />
              </ul>
              <ul className="forum-replies">
                {comments.filter((reply) => reply.parentId === root.id).map((reply) => (
                  <CommentItem key={reply.id} comment={reply} user={user} canReply onLike={onLike} onReply={(_, content) => onAdd(`@${reply.author.name} ${content}`, root.id)} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : <p className="forum-muted">{fr.classroom.forum.noComments}</p>}
      <CommentForm user={user} placeholder={fr.classroom.forum.commentPlaceholder} onSubmit={(content) => onAdd(content, null)} />
    </div>
  );
}
