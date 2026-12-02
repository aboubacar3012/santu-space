import { ApiError } from "@/lib/server/auth";

export const MAX_LOGO_BYTES = 1024 * 1024;

export async function readLogo(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "Image manquante.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_LOGO_BYTES) {
      await reader.cancel();
      throw new ApiError(413, "L'image ne doit pas dépasser 1 Mo.");
    }
    chunks.push(value);
  }
  const content = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    content.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
  const png = content.length >= pngSignature.length && pngSignature.every((byte, index) => content[index] === byte);
  const jpeg = content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  const webp = content.length >= 12 && String.fromCharCode(...content.subarray(0, 4)) === "RIFF" && String.fromCharCode(...content.subarray(8, 12)) === "WEBP";
  if (!png && !jpeg && !webp) throw new ApiError(415, "Utilisez une image PNG, JPEG ou WebP.");
  return { content, contentType: png ? "image/png" : jpeg ? "image/jpeg" : "image/webp" };
}
