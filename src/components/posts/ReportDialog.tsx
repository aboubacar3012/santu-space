"use client";

import { Flag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { fr } from "@/i18n/fr";

export function ReportDialog({
  open,
  onClose,
  onSubmit,
  title = fr.report.title,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
  title?: string;
}) {
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!open) return;
    textareaRef.current?.focus();
    const close = (event: KeyboardEvent) => event.key === "Escape" && !sending && onClose();
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open, onClose, sending]);

  if (!open) return null;
  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && !sending && onClose()}
    >
      <div className="dialog-panel" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div className="dialog-heading">
          <span className="dialog-icon">
            <Flag size={20} />
          </span>
          <button type="button" onClick={onClose} disabled={sending} aria-label={fr.actions.close}>
            <X size={19} />
          </button>
        </div>
        <h2 id="report-title">{title}</h2>
        <p>{fr.report.description}</p>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (reason.trim() && !sending) {
              setSending(true);
              setError(false);
              try {
                await onSubmit(reason);
                setReason("");
                onClose();
              } catch {
                setError(true);
              } finally {
                setSending(false);
              }
            }
          }}
        >
          <label>
            {fr.report.reason}
            <textarea
              ref={textareaRef}
              required
              disabled={sending}
              rows={4}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={fr.report.placeholder}
            />
          </label>
          {error ? <p role="alert">{fr.report.failed}</p> : null}
          <div className="dialog-actions">
            <Button variant="secondary" onClick={onClose} disabled={sending}>
              {fr.actions.cancel}
            </Button>
            <Button type="submit" disabled={sending}>{sending ? fr.post.sending : fr.report.submit}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
