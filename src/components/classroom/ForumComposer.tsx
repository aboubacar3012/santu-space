"use client";

import { useRef, useState, type FormEvent } from "react";
import { FileText, ImagePlus, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import { fileTypes, resolveFileType, uploadKinds } from "@/lib/upload-rules";
import { formatFileSize } from "@/lib/utils";
import type { Member } from "@/types";
import type { ForumAttachment } from "@/types/classroom";

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const allowed = uploadKinds["post-attachment"].types;
const accept = allowed.flatMap((type) => [type, `.${fileTypes[type].extension}`]).join(",");

export function ForumComposer({ user, onPublish }: {
  user: Member;
  onPublish: (draft: { title: string; content: string; attachments: ForumAttachment[] }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<ForumAttachment[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError("");
    const next = [...files];
    for (const file of Array.from(list)) {
      const type = resolveFileType(file.name, file.type);
      if (next.length >= MAX_FILES) { setError(fr.classroom.forum.tooMany); break; }
      if (!allowed.includes(type)) { setError(fr.classroom.forum.fileInvalid); continue; }
      if (file.size > MAX_BYTES) { setError(fr.classroom.forum.fileTooBig); continue; }
      next.push({ name: file.name, size: file.size, type, previewUrl: type.startsWith("image/") ? URL.createObjectURL(file) : undefined });
    }
    setFiles(next);
    if (input.current) input.current.value = "";
  }

  function removeFile(index: number) {
    const target = files[index];
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    setFiles(files.filter((_, position) => position !== index));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || !title.trim() || !content.trim()) return;
    setSending(true);
    setError("");
    try {
      await onPublish({ title: title.trim(), content: content.trim(), attachments: files });
      setTitle("");
      setContent("");
      setFiles([]);
      setOpen(false);
    } catch {
      setError(fr.classroom.forum.publishFailed);
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <Card className="post-composer">
        <button type="button" className="composer-prompt" onClick={() => setOpen(true)} aria-label={fr.classroom.forum.write}>
          <Avatar member={user} />
          <span>{fr.classroom.forum.write}</span>
          <ImagePlus size={19} aria-hidden="true" />
        </button>
      </Card>
    );
  }

  return (
    <Card className="post-composer">
      <form onSubmit={submit} className="composer-form">
        <div className="composer-head">
          <Avatar member={user} />
          <strong>{user.name}</strong>
          <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={fr.actions.close}>
            <X size={18} />
          </Button>
        </div>
        <label>
          <span className="sr-only">{fr.classroom.forum.postTitle}</span>
          <input required autoFocus maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={fr.classroom.forum.postTitle} />
        </label>
        <label>
          <span className="sr-only">{fr.classroom.forum.postContent}</span>
          <textarea required rows={5} maxLength={5000} value={content} onChange={(event) => setContent(event.target.value)} placeholder={fr.classroom.forum.postContent} />
        </label>
        {files.length ? (
          <ul className="forum-files">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`}>
                {file.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={file.previewUrl} alt={file.name} />
                ) : <FileText size={18} aria-hidden="true" />}
                <span className="truncate">{file.name} · {formatFileSize(file.size)}</span>
                <button type="button" onClick={() => removeFile(index)} aria-label={`${fr.classroom.forum.removeFile} ${file.name}`}>
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? <p role="alert" className="forum-error">{error}</p> : null}
        <div className="composer-footer">
          <input ref={input} type="file" hidden multiple accept={accept} onChange={(event) => addFiles(event.target.files)} />
          <Button variant="secondary" onClick={() => input.current?.click()} disabled={sending}>
            <ImagePlus size={16} />
            {fr.classroom.forum.addFiles}
          </Button>
          <Button type="submit" disabled={sending || !title.trim() || !content.trim()}>
            {sending ? fr.classroom.forum.publishing : fr.classroom.forum.publish}
          </Button>
        </div>
      </form>
    </Card>
  );
}
