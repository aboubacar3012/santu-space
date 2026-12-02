import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { S3Client } from "@aws-sdk/client-s3";
import { checkUpload, matchesSignature, maxUploadBytes, typeFromExtension } from "../../src/lib/upload-rules";
import { createDownloadUrl, createUpload, isLessonFileKey, parseUploadKey, verifyUpload } from "../../src/lib/server/uploads";
import { postSchema, uploadRequestSchema } from "../../src/lib/server/schemas";

const saved = { ...process.env };
const community = "c1";
const user = "u1";
const uuid = "123e4567-e89b-12d3-a456-426614174000";
const logoKey = `communities/${community}/community-logo/${user}/${uuid}.png`;
const pdfKey = `communities/${community}/post-attachment/${user}/${uuid}.pdf`;

beforeEach(() => {
  Object.assign(process.env, {
    AWS_REGION: "eu-west-3",
    AWS_ACCESS_KEY_ID: "test-access",
    AWS_SECRET_ACCESS_KEY: "test-secret",
    UPLOAD_IMAGE_BUCKET: "images-test",
    UPLOAD_DOCUMENT_BUCKET: "documents-test",
  });
});
afterEach(() => {
  mock.restoreAll();
  process.env = { ...saved };
});

const status = async (promise: Promise<unknown>) => {
  try { await promise; } catch (error) { return (error as { status?: number }).status; }
  return undefined;
};

test("règles : types, tailles et signatures", () => {
  assert.equal(checkUpload("community-logo", "application/pdf", 10), "type");
  assert.equal(checkUpload("community-logo", "image/png", 0), "empty");
  assert.equal(checkUpload("community-logo", "image/png", 1024 * 1024), null);
  assert.equal(checkUpload("community-logo", "image/png", 1024 * 1024 + 1), "size");
  assert.equal(maxUploadBytes("post-attachment", "application/pdf"), 10 * 1024 * 1024);
  assert.equal(maxUploadBytes("post-attachment", "text/html"), 0);
  assert.equal(checkUpload("user-avatar", "image/png", 2 * 1024 * 1024), null);
  assert.equal(checkUpload("user-avatar", "image/png", 2 * 1024 * 1024 + 1), "size");
  assert.equal(checkUpload("user-avatar", "application/pdf", 10), "type");
  assert.equal(typeFromExtension("jpg"), "image/jpeg");
  assert.equal(typeFromExtension("exe"), null);
  assert.ok(matchesSignature("image/png", Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0)));
  assert.ok(!matchesSignature("image/png", Uint8Array.of(137, 80, 78)));
  assert.ok(matchesSignature("image/jpeg", Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)));
  assert.ok(matchesSignature("image/webp", new TextEncoder().encode("RIFF\0\0\0\0WEBP")));
  assert.ok(!matchesSignature("image/webp", new TextEncoder().encode("RIFF")));
  assert.ok(matchesSignature("application/pdf", new TextEncoder().encode("%PDF-1.7")));
  assert.ok(!matchesSignature("application/vnd.openxmlformats-officedocument.sheet", Uint8Array.of(0x50, 0x4b, 3, 4)));
  assert.ok(matchesSignature("application/vnd.openxmlformats-officedocument.wordprocessingml.document", Uint8Array.of(0x50, 0x4b, 3, 4)));
  assert.ok(!matchesSignature("application/pdf", new TextEncoder().encode("<html>")));
});

test("parseUploadKey n'accepte que les clés de l'utilisateur et de la communauté", () => {
  assert.deepEqual(parseUploadKey(logoKey, "community-logo", community, user), { type: "image/png", bucket: "image" });
  assert.equal(parseUploadKey(pdfKey, "post-attachment", community, user).bucket, "document");
  for (const [key, kind, c, u] of [
    [logoKey, "community-logo", community, "autre"],
    [logoKey, "community-logo", "autre", user],
    [logoKey, "post-attachment", community, user],
    [pdfKey, "community-logo", community, user],
    [`communities/${community}/community-logo/${user}/${uuid}.exe`, "community-logo", community, user],
    [`communities/${community}/community-logo/${user}/../${uuid}.png`, "community-logo", community, user],
    [`communities/${community}/community-logo/${user}/nom.png`, "community-logo", community, user],
  ] as const) {
    assert.throws(() => parseUploadKey(key, kind, c, u), { status: 422 });
  }
});

test("createUpload signe la taille, le type et la clé", async () => {
  const result = await createUpload({ kind: "post-attachment", communityId: community, userId: user, type: "application/pdf", size: 100 });
  assert.ok(result.key.startsWith(`communities/${community}/post-attachment/${user}/`) && result.key.endsWith(".pdf"));
  assert.equal(result.fields["Content-Type"], "application/pdf");
  const policy = JSON.parse(Buffer.from(result.fields.Policy, "base64").toString());
  assert.ok(policy.conditions.some((c: unknown[]) => c[0] === "content-length-range" && c[1] === 1 && c[2] === 10 * 1024 * 1024));
  assert.ok(policy.conditions.some((c: unknown[]) => c[0] === "eq" && c[1] === "$Content-Type"));
  assert.ok(result.url.includes("documents-test"));
  const image = await createUpload({ kind: "community-logo", communityId: community, userId: user, type: "image/png", size: 100 });
  assert.ok(image.url.includes("images-test"));
  const request = (type: string, size: number, kind: "community-logo" | "post-attachment" = "community-logo") =>
    createUpload({ kind, communityId: community, userId: user, type, size });
  assert.equal(await status(request("text/html", 10)), 415);
  assert.equal(await status(request("application/pdf", 10)), 415);
  assert.equal(await status(request("image/png", 0)), 422);
  assert.equal(await status(request("image/png", 1024 * 1024 + 1)), 413);
  delete process.env.UPLOAD_IMAGE_BUCKET;
  assert.equal(await status(request("image/png", 10)), 503);
});

function stubS3(head: object | Error, body?: Uint8Array) {
  mock.method(S3Client.prototype, "send", async (command: { constructor: { name: string } }) => {
    if (command.constructor.name === "HeadObjectCommand") {
      if (head instanceof Error) throw head;
      return head;
    }
    return { Body: { transformToByteArray: async () => body } };
  });
}
const pngHead = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0);

test("verifyUpload contrôle existence, type, taille et en-tête", async () => {
  stubS3({ ContentLength: 500, ContentType: "image/png" }, pngHead);
  assert.deepEqual(await verifyUpload(logoKey, "community-logo", community, user), { key: logoKey, type: "image/png", size: 500 });
  mock.restoreAll();
  stubS3({ ContentLength: 500, ContentType: "image/jpeg" }, pngHead);
  assert.equal(await status(verifyUpload(logoKey, "community-logo", community, user)), 422);
  mock.restoreAll();
  stubS3({ ContentLength: 2 * 1024 * 1024, ContentType: "image/png" }, pngHead);
  assert.equal(await status(verifyUpload(logoKey, "community-logo", community, user)), 422);
  mock.restoreAll();
  stubS3({ ContentLength: 500, ContentType: "image/png" }, new TextEncoder().encode("<script>alert(1)"));
  assert.equal(await status(verifyUpload(logoKey, "community-logo", community, user)), 422);
  mock.restoreAll();
  stubS3(Object.assign(new Error("absent"), { name: "NotFound" }));
  assert.equal(await status(verifyUpload(logoKey, "community-logo", community, user)), 422);
  mock.restoreAll();
  stubS3(new Error("panne"));
  assert.equal(await status(verifyUpload(logoKey, "community-logo", community, user)), 502);
  assert.equal(await status(verifyUpload(logoKey, "community-logo", community, "intrus")), 422);
});

test("createDownloadUrl force le téléchargement et encode le nom", async () => {
  const url = new URL(await createDownloadUrl(pdfKey, { name: 'Cours "été".pdf' }));
  const disposition = url.searchParams.get("response-content-disposition") ?? "";
  assert.ok(disposition.startsWith("attachment;"));
  assert.ok(disposition.includes("filename*=UTF-8''Cours%20%22%C3%A9t%C3%A9%22.pdf"));
  assert.ok(!disposition.includes("é"));
  assert.equal(new URL(await createDownloadUrl(logoKey, { inline: true })).searchParams.get("response-content-disposition"), "inline");
  assert.equal(await status(createDownloadUrl("communities/x/fichier.exe")), 404);
});

test("schémas : pièce jointe et demande d'upload", () => {
  const base = { title: "Titre", content: "Contenu de test", categoryId: "c" };
  assert.ok(postSchema.safeParse({ ...base, attachment: { key: logoKey, name: "a.png" } }).success);
  assert.ok(postSchema.safeParse({ ...base, attachment: null }).success);
  assert.ok(!postSchema.safeParse({ ...base, attachment: { key: "", name: "a.png" } }).success);
  assert.ok(uploadRequestSchema.safeParse({ kind: "community-logo", type: "image/png", size: 10 }).success);
  assert.ok(!uploadRequestSchema.safeParse({ kind: "inconnu", type: "image/png", size: 10 }).success);
  assert.ok(!uploadRequestSchema.safeParse({ kind: "community-logo", type: "image/png", size: -1 }).success);
});

test("fichiers de cours : vidéos et documents, jamais pour les publications", () => {
  assert.equal(checkUpload("lesson-video", "video/mp4", 200 * 1024 * 1024), null);
  assert.equal(checkUpload("lesson-video", "video/mp4", 200 * 1024 * 1024 + 1), "size");
  assert.equal(checkUpload("lesson-video", "application/pdf", 10), "type");
  assert.equal(checkUpload("post-attachment", "video/mp4", 10), "type");
  assert.equal(checkUpload("lesson-resource", "video/mp4", 10), "type");
  assert.equal(checkUpload("lesson-resource", "application/pdf", 20 * 1024 * 1024), null);
  assert.equal(checkUpload("lesson-resource", "application/pdf", 20 * 1024 * 1024 + 1), "size");
  assert.ok(matchesSignature("video/mp4", Uint8Array.of(0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d)));
  assert.ok(!matchesSignature("video/mp4", new TextEncoder().encode("<html>......")));
  assert.ok(matchesSignature("video/webm", Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3, 0)));
  assert.ok(!matchesSignature("video/webm", Uint8Array.of(0, 0, 0, 0)));
  assert.equal(uploadRequestSchema.safeParse({ kind: "lesson-video", type: "video/mp4", size: 10 }).success, true);
});

test("isLessonFileKey limite l'accès aux fichiers de cours de la même communauté", () => {
  const video = `communities/${community}/lesson-video/${user}/${uuid}.mp4`;
  const doc = `communities/${community}/lesson-resource/${user}/${uuid}.pdf`;
  assert.ok(isLessonFileKey(video, community));
  assert.ok(isLessonFileKey(doc, community));
  assert.ok(!isLessonFileKey(video, "autre"));
  assert.ok(!isLessonFileKey(logoKey, community));
  assert.ok(!isLessonFileKey(`communities/${community}/post-attachment/${user}/${uuid}.pdf`, community));
  assert.ok(!isLessonFileKey(`communities/${community}/lesson-video/${user}/${uuid}.exe`, community));
  assert.ok(!isLessonFileKey(`communities/${community}/lesson-video/${user}/../../${uuid}.mp4`, community));
  assert.ok(!isLessonFileKey("", community));
});
