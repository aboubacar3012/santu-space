"use client";

import { Paperclip, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { fr } from "@/i18n/fr";
import { formatFileSize } from "@/lib/utils";
import { fileTypes, maxUploadBytes, resolveFileType, uploadKinds, type UploadKind } from "@/lib/upload-rules";
import { UploadError, uploadFile, type UploadedFile } from "@/lib/upload";

function failureMessage(error: unknown, kind: UploadKind, file: File) {
  if (error instanceof UploadError) {
    if (error.reason === "size") return fr.upload.errors.size.replace("{max}", formatFileSize(maxUploadBytes(kind, resolveFileType(file.name, file.type))));
    if (error.reason in fr.upload.errors) return fr.upload.errors[error.reason as keyof typeof fr.upload.errors];
  }
  return error instanceof Error && error.message ? error.message : fr.upload.errors.network;
}

export function SecureUpload({ kind, label, icon, value, onUploaded, onRemove, variant = "secondary", disabled, className }: {
  kind: UploadKind;
  label: ReactNode;
  icon?: ReactNode;
  value?: UploadedFile | null;
  onUploaded: (file: UploadedFile) => void | Promise<void>;
  onRemove?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const busy = progress !== null;
  const percent = Math.round((progress ?? 0) * 100);

  useEffect(() => () => controller.current?.abort(), []);

  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const current = new AbortController();
    controller.current = current;
    setError(null);
    setProgress(0);
    try {
      const uploaded = await uploadFile({ kind, file, signal: current.signal, onProgress: setProgress });
      setProgress(1);
      await onUploaded(uploaded);
    } catch (failure) {
      if (!(failure instanceof UploadError && failure.reason === "aborted")) setError(failureMessage(failure, kind, file));
    } finally {
      if (controller.current === current) controller.current = null;
      setProgress(null);
    }
  }

  return (
    <div className={`secure-upload${className ? ` ${className}` : ""}`}>
      <input
        ref={input}
        hidden
        type="file"
        accept={uploadKinds[kind].types.flatMap((type) => [type, `.${fileTypes[type].extension}`]).join(",")}
        onChange={(event) => void select(event)}
        tabIndex={-1}
      />
      <Button
        variant={variant}
        disabled={disabled || busy}
        aria-describedby={error ? errorId : undefined}
        onClick={() => input.current?.click()}
      >
        {icon}
        {label}
      </Button>
      <div className="secure-upload-status" aria-live="polite">
        {busy ? (
          <>
            <div
              className="secure-upload-progress"
              role="progressbar"
              aria-label={fr.upload.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <Button variant="ghost" size="icon" aria-label={fr.upload.cancel} onClick={() => controller.current?.abort()}>
              <X size={16} aria-hidden="true" />
            </Button>
          </>
        ) : value ? (
          <span className="secure-upload-file">
            <Paperclip size={15} aria-hidden="true" />
            <span className="secure-upload-name" title={value.name}>{value.name}</span>
            <small>{formatFileSize(value.size)}</small>
            {onRemove ? (
              <button type="button" className="secure-upload-remove" aria-label={fr.upload.remove} onClick={onRemove}>
                <X size={15} aria-hidden="true" />
              </button>
            ) : null}
          </span>
        ) : null}
      </div>
      {error ? <p id={errorId} role="alert" className="secure-upload-error">{error}</p> : null}
    </div>
  );
}
