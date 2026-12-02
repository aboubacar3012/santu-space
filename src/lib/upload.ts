import { api } from "@/lib/api";
import { checkUpload, matchesSignature, resolveFileType, SIGNATURE_BYTES, type UploadKind } from "@/lib/upload-rules";

export type UploadedFile = { key: string; name: string; size: number; type: string };
export type UploadFailure = "type" | "empty" | "size" | "content" | "network" | "aborted" | "refused";

export class UploadError extends Error {
  constructor(public readonly reason: UploadFailure, message?: string) {
    super(message ?? reason);
  }
}

function send(url: string, body: FormData, onProgress: (ratio: number) => void, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    request.open("POST", url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      signal?.removeEventListener("abort", abort);
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new UploadError("refused"));
    };
    request.onerror = () => reject(new UploadError("network"));
    request.onabort = () => reject(new UploadError("aborted"));
    if (signal?.aborted) return reject(new UploadError("aborted"));
    signal?.addEventListener("abort", abort, { once: true });
    request.send(body);
  });
}

// Le fichier part directement du navigateur vers S3 avec une autorisation signée, courte et limitée à ce fichier.
export async function uploadFile(input: {
  kind: UploadKind;
  file: File;
  onProgress?: (ratio: number) => void;
  signal?: AbortSignal;
}): Promise<UploadedFile> {
  const { kind, file, signal } = input;
  const type = resolveFileType(file.name, file.type);
  const rejection = checkUpload(kind, type, file.size);
  if (rejection) throw new UploadError(rejection);
  const header = new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer());
  if (!matchesSignature(type, header)) throw new UploadError("content");
  const { url, fields, key } = await api.createUpload({ kind, type, size: file.size });
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  // S3 exige que le fichier soit le dernier champ du formulaire.
  body.append("file", file);
  await send(url, body, input.onProgress ?? (() => {}), signal);
  return { key, name: file.name, size: file.size, type };
}
