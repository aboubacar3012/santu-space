import { randomUUID } from "node:crypto";
import { GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "@/lib/server/auth";
import {
  checkUpload, fileTypes, matchesSignature, maxUploadBytes, SIGNATURE_BYTES, typeFromExtension, uploadKinds,
  type UploadBucket, type UploadKind,
} from "@/lib/upload-rules";

const UPLOAD_TTL_SECONDS = 300;
const DOWNLOAD_TTL_SECONDS = 300;
const KEY_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.([a-z0-9]+)$/;

let client: S3Client | undefined;

function storage(bucket: UploadBucket) {
  const region = process.env.AWS_REGION;
  const name = bucket === "image" ? process.env.UPLOAD_IMAGE_BUCKET : process.env.UPLOAD_DOCUMENT_BUCKET;
  if (!region || !name) throw new ApiError(503, "Le téléversement de fichiers n'est pas configuré.");
  client ??= new S3Client({ region });
  return { client, bucket: name };
}

export function uploadKeyPrefix(kind: UploadKind, communityId: string, userId: string) {
  return `communities/${communityId}/${kind}/${userId}/`;
}

// La clé contient la communauté et l'auteur : seul celui qui a obtenu l'autorisation peut s'en servir ensuite.
export function parseUploadKey(key: string, kind: UploadKind, communityId: string, userId: string) {
  const prefix = uploadKeyPrefix(kind, communityId, userId);
  const extension = key.startsWith(prefix) ? KEY_NAME.exec(key.slice(prefix.length))?.[1] : undefined;
  const type = extension ? typeFromExtension(extension) : null;
  if (!type || !uploadKinds[kind].types.includes(type)) throw new ApiError(422, "Fichier téléversé invalide.");
  return { type, bucket: fileTypes[type].bucket };
}

export async function createUpload(input: { kind: UploadKind; communityId: string; userId: string; type: string; size: number }) {
  const rejection = checkUpload(input.kind, input.type, input.size);
  if (rejection === "type") throw new ApiError(415, "Ce type de fichier n'est pas autorisé.");
  if (rejection === "empty") throw new ApiError(422, "Le fichier est vide.");
  if (rejection === "size") throw new ApiError(413, "Le fichier est trop volumineux.");
  const { extension, bucket } = fileTypes[input.type];
  const key = `${uploadKeyPrefix(input.kind, input.communityId, input.userId)}${randomUUID()}.${extension}`;
  const target = storage(bucket);
  // S3 refuse tout envoi dont la taille, le type ou la clé s'écarte de cette politique signée.
  const { url, fields } = await createPresignedPost(target.client, {
    Bucket: target.bucket,
    Key: key,
    Expires: UPLOAD_TTL_SECONDS,
    Fields: { "Content-Type": input.type },
    Conditions: [
      ["content-length-range", 1, maxUploadBytes(input.kind, input.type)],
      ["eq", "$Content-Type", input.type],
    ],
  });
  return { url, fields, key };
}

function isMissing(error: unknown) {
  return error instanceof Error && ["NotFound", "NoSuchKey"].includes(error.name);
}

// Le fichier a été envoyé directement à S3 : on contrôle donc son existence, sa taille et son en-tête réel.
export async function verifyUpload(key: string, kind: UploadKind, communityId: string, userId: string) {
  const { type, bucket } = parseUploadKey(key, kind, communityId, userId);
  const target = storage(bucket);
  try {
    const head = await target.client.send(new HeadObjectCommand({ Bucket: target.bucket, Key: key }));
    const size = head.ContentLength ?? 0;
    if (head.ContentType !== type || checkUpload(kind, type, size)) throw new ApiError(422, "Fichier téléversé invalide.");
    const object = await target.client.send(new GetObjectCommand({
      Bucket: target.bucket, Key: key, Range: `bytes=0-${SIGNATURE_BYTES - 1}`,
    }));
    const bytes = await object.Body?.transformToByteArray();
    if (!bytes || !matchesSignature(type, bytes)) throw new ApiError(422, "Fichier téléversé invalide.");
    return { key, type, size };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isMissing(error)) throw new ApiError(422, "Fichier téléversé introuvable.");
    throw new ApiError(502, "Vérification du fichier impossible.");
  }
}

const LESSON_FILE = /^communities\/([^/]+)\/lesson-(?:video|resource)\/[^/]+\/[^/]+$/;

// Les fichiers de cours sont lisibles par tous les membres de l'espace, mais seulement ceux de cet espace.
export function isLessonFileKey(key: string, communityId: string) {
  const match = LESSON_FILE.exec(key);
  const extension = KEY_NAME.exec(key.slice(key.lastIndexOf("/") + 1))?.[1];
  return Boolean(match && match[1] === communityId && extension && typeFromExtension(extension));
}

export async function createDownloadUrl(key: string, options: { name?: string; inline?: boolean; ttl?: number } = {}) {
  const extension = KEY_NAME.exec(key.slice(key.lastIndexOf("/") + 1))?.[1];
  const type = extension ? typeFromExtension(extension) : null;
  if (!type) throw new ApiError(404, "Fichier introuvable.");
  const target = storage(fileTypes[type].bucket);
  const name = options.name?.trim() || `fichier.${extension}`;
  const fallback = name.replace(/[^\w. -]/g, "_");
  return getSignedUrl(target.client, new GetObjectCommand({
    Bucket: target.bucket,
    Key: key,
    ResponseContentType: type,
    ResponseContentDisposition: options.inline
      ? "inline"
      : `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`,
  }), { expiresIn: options.ttl ?? DOWNLOAD_TTL_SECONDS });
}
