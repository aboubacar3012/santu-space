"use client";

import { Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { fr } from "@/i18n/fr";
import type { Member } from "@/types";
import { commentEditorSchema, useDrafts } from "@/lib/drafts";
import { useToast } from "@/components/shared/Toast";

export function CommentForm({
  user,
  compact = false,
  placeholder = fr.post.replyPlaceholder,
  onSubmit,
  onCancel,
  draftKey,
}: {
  user: Member;
  compact?: boolean;
  placeholder?: string;
  onSubmit: (content: string) => Promise<void>;
  onCancel?: () => void;
  draftKey: string;
}) {
  const editor = useDrafts(draftKey, commentEditorSchema);
  const content = editor.items[0] ?? "";
  const { showToast } = useToast();
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!content.trim()) return;
    setSending(true);
    try {
      await onSubmit(content.trim());
      editor.update(() => []);
      onCancel?.();
    } catch {
      showToast(fr.feed.draftStorageError);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className={`comment-form ${compact ? "compact" : ""}`} onSubmit={submit}>
      <Avatar member={user} size={compact ? "sm" : "md"} />
      <div>
        <textarea
          required
          autoFocus={compact}
          rows={compact ? 2 : 3}
          value={content}
          onChange={(event) => {
            try { editor.update(() => [event.target.value]); }
            catch { showToast(fr.feed.draftStorageError); }
          }}
          placeholder={placeholder}
          disabled={sending}
          aria-label={fr.post.replyPlaceholder}
        />
        {editor.error ? <p role="alert">{fr.feed.draftStorageError}</p> : null}
        <div className="comment-form-actions">
          {onCancel ? (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              {fr.actions.cancel}
            </Button>
          ) : null}
          {content ? <Button variant="ghost" size="sm" disabled={sending} onClick={() => {
            try { editor.update(() => []); }
            catch { showToast(fr.feed.draftStorageError); }
          }}>{fr.feed.discardDraft}</Button> : null}
          <Button size="sm" type="submit" disabled={sending || !content.trim() || editor.error}>
            <Send size={14} />
            {sending ? fr.post.sending : fr.actions.send}
          </Button>
        </div>
      </div>
    </form>
  );
}
