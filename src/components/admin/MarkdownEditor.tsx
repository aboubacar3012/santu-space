"use client";

import { useId, useState } from "react";
import { Markdown } from "@/components/shared/Markdown";
import { fr } from "@/i18n/fr";

const text = fr.classroom.modulesAdmin;

export function MarkdownEditor({ value, onChange, maxLength = 20_000 }: { value: string; onChange: (value: string) => void; maxLength?: number }) {
  const [preview, setPreview] = useState(false);
  const id = useId();

  return (
    <div className="markdown-editor">
      <div className="markdown-editor-bar">
        <label htmlFor={id}>{text.content}</label>
        <div role="group" aria-label={text.content}>
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>{text.write}</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>{text.preview}</button>
        </div>
      </div>
      {preview ? (
        value.trim() ? <Markdown source={value} className="markdown-preview" /> : <p className="forum-muted">{text.previewEmpty}</p>
      ) : (
        <textarea id={id} value={value} rows={10} maxLength={maxLength} placeholder={text.contentPlaceholder} onChange={(event) => onChange(event.target.value)} />
      )}
      <small>{text.markdownHelp}</small>
    </div>
  );
}
