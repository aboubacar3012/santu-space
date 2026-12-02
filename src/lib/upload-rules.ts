export type UploadBucket = "image" | "document";
export type UploadKind = "community-logo" | "post-attachment" | "user-avatar" | "community-banner" | "lesson-video" | "lesson-resource";

const MiB = 1024 * 1024;
const officeTypes = {
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
} as const;

export const fileTypes: Record<string, { extension: string; bucket: UploadBucket }> = {
  "image/png": { extension: "png", bucket: "image" },
  "image/jpeg": { extension: "jpg", bucket: "image" },
  "image/webp": { extension: "webp", bucket: "image" },
  "application/pdf": { extension: "pdf", bucket: "document" },
  "video/mp4": { extension: "mp4", bucket: "document" },
  "video/webm": { extension: "webm", bucket: "document" },
  ...Object.fromEntries(Object.entries(officeTypes).map(([type, extension]) => [type, { extension, bucket: "document" as const }])),
};

export const uploadKinds: Record<UploadKind, { types: string[]; maxBytes: Record<UploadBucket, number> }> = {
  "community-logo": {
    types: ["image/png", "image/jpeg", "image/webp"],
    maxBytes: { image: 1 * MiB, document: 0 },
  },
  "community-banner": {
    types: ["image/png", "image/jpeg", "image/webp"],
    maxBytes: { image: 3 * MiB, document: 0 },
  },
  "user-avatar": {
    types: ["image/png", "image/jpeg", "image/webp"],
    maxBytes: { image: 2 * MiB, document: 0 },
  },
  "post-attachment": {
    types: Object.keys(fileTypes).filter((type) => !type.startsWith("video/")),
    maxBytes: { image: 5 * MiB, document: 10 * MiB },
  },
  // Les vidéos sont rangées dans le bucket « document » : seul ce type d'envoi peut en déposer.
  "lesson-video": {
    types: ["video/mp4", "video/webm"],
    maxBytes: { image: 0, document: 200 * MiB },
  },
  "lesson-resource": {
    types: Object.keys(fileTypes).filter((type) => !type.startsWith("video/")),
    maxBytes: { image: 5 * MiB, document: 20 * MiB },
  },
};

export const SIGNATURE_BYTES = 12;

export function isUploadKind(value: unknown): value is UploadKind {
  return typeof value === "string" && Object.hasOwn(uploadKinds, value);
}

export function maxUploadBytes(kind: UploadKind, type: string) {
  const info = fileTypes[type];
  return info ? uploadKinds[kind].maxBytes[info.bucket] : 0;
}

export type UploadRejection = "type" | "empty" | "size";

export function checkUpload(kind: UploadKind, type: string, size: number): UploadRejection | null {
  if (!uploadKinds[kind].types.includes(type)) return "type";
  if (size < 1) return "empty";
  return size > maxUploadBytes(kind, type) ? "size" : null;
}

export function typeFromExtension(extension: string) {
  return Object.entries(fileTypes).find(([, info]) => info.extension === extension)?.[0] ?? null;
}

// Certains navigateurs ne renseignent pas le type des fichiers Office : on se rabat alors sur l'extension.
export function resolveFileType(name: string, declared: string) {
  if (declared && declared !== "application/octet-stream") return declared;
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  return (extension === "jpeg" ? typeFromExtension("jpg") : typeFromExtension(extension)) ?? declared;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  return bytes.length >= offset + signature.length && signature.every((byte, index) => bytes[offset + index] === byte);
}

// Vérifie l'en-tête réel du fichier : le type déclaré par le navigateur n'est jamais une preuve.
export function matchesSignature(type: string, bytes: Uint8Array) {
  switch (type) {
    case "image/png": return startsWith(bytes, [137, 80, 78, 71, 13, 10, 26, 10]);
    case "image/jpeg": return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/webp": return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
    case "video/mp4": return startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4);
    case "video/webm": return startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case "application/pdf": return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    default: return Object.hasOwn(officeTypes, type) && startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]);
  }
}
