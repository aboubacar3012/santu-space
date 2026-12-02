"use client";

import { ImagePlus, Paperclip, Send, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import type { Category, Member } from "@/types";
import { postEditorSchema, useDrafts } from "@/lib/drafts";
import { useCommunity } from "@/components/community/CommunityContext";
import { useToast } from "@/components/shared/Toast";
import { SecureUpload } from "@/components/shared/SecureUpload";
import type { UploadedFile } from "@/lib/upload";
import { Upcoming } from "@/components/shared/Upcoming";

type Draft = { title: string; content: string; categoryId: string };
export type PublishInput = Draft & { attachment?: UploadedFile };

export function PostComposer({
  user,
  categories,
  onPublish,
}: {
  user: Member;
  categories: Category[];
  onPublish: (draft: PublishInput) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState<UploadedFile | null>(null);
  const { community } = useCommunity();
  const { showToast } = useToast();
  const editor = useDrafts(`santu:editor:post:${community.id}:${user.id}`, postEditorSchema);
  const draft: Draft = editor.items[0] ?? {
    title: "",
    content: "",
    categoryId: categories[0]?.id ?? "",
  };
  function setDraft(next: Draft) {
    try {
      editor.update(() => [next]);
    } catch {
      showToast(fr.feed.draftStorageError);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.content.trim()) return;
    setSending(true);
    try {
      await onPublish({ ...draft, ...(attachment ? { attachment } : {}) });
      editor.update(() => []);
      setAttachment(null);
      setOpen(false);
    } catch {
      showToast(fr.feed.draftStorageError);
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="post-composer">
      {!open ? (
        <button
          type="button"
          className="composer-prompt"
          onClick={() => setOpen(true)}
          aria-label={fr.feed.openEditor}
        >
          <Avatar member={user} />
          <span>{fr.feed.composer}</span>
          <Upcoming>
            <ImagePlus size={19} aria-hidden="true" />
          </Upcoming>
        </button>
      ) : (
        <form onSubmit={submit} className="composer-form">
          {editor.error ? <p role="alert">{fr.feed.draftStorageError}</p> : null}
          <div className="composer-head">
            <Avatar member={user} />
            <strong>{user.name}</strong>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setOpen(false)}
              aria-label={fr.actions.close}
            >
              <X size={18} />
            </Button>
          </div>
          <label>
            <span className="sr-only">{fr.feed.composerTitle}</span>
            <input
              required
              autoFocus
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder={fr.feed.composerTitle}
            />
          </label>
          <label>
            <span className="sr-only">{fr.feed.composerBody}</span>
            <textarea
              required
              rows={5}
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              placeholder={fr.feed.composerBody}
            />
          </label>
          <div className="composer-footer">
            <select
              aria-label={fr.feed.chooseCategory}
              value={draft.categoryId}
              onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <Button
              variant="ghost"
              disabled={sending}
              aria-label={fr.feed.discardDraft}
              title={fr.feed.discardDraft}
              onClick={() => {
                try {
                  editor.update(() => []);
                  setAttachment(null);
                  setOpen(false);
                } catch {
                  showToast(fr.feed.draftStorageError);
                }
              }}
            >
              <Trash2 className="composer-discard-icon" size={18} aria-hidden="true" />
              <span className="composer-action-label">{fr.feed.discardDraft}</span>
            </Button>
            <Button
              type="submit"
              disabled={sending || editor.error}
              aria-label={fr.actions.publish}
              title={fr.actions.publish}
            >
              <Send size={18} aria-hidden="true" />
              <span className="composer-action-label">{fr.actions.publish}</span>
            </Button>
          </div>
          <SecureUpload
            kind="post-attachment"
            className="composer-upload"
            icon={<Paperclip size={18} aria-hidden="true" />}
            label={fr.actions.attach}
            value={attachment}
            onUploaded={setAttachment}
            onRemove={() => setAttachment(null)}
            disabled={sending}
          />
          <small className="composer-upload-hint">{fr.feed.attachmentHint}</small>
        </form>
      )}
    </Card>
  );
}
