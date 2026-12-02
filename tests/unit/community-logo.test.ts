import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_LOGO_BYTES, readLogo } from "../../src/lib/server/community-logo";
import { ApiError } from "../../src/lib/server/auth";

const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0x00);
const webp = new TextEncoder().encode("RIFF1234WEBP");

function request(body: Uint8Array<ArrayBuffer>) {
  return new Request("http://localhost", { method: "PUT", body });
}

function hasStatus(status: number) {
  return (error: unknown) => error instanceof ApiError && error.status === status;
}

test("le type du logo est déterminé par les octets et non l'en-tête fourni", async () => {
  for (const [bytes, type] of [[png, "image/png"], [jpeg, "image/jpeg"], [webp, "image/webp"]] as const) {
    const result = await readLogo(new Request("http://localhost", {
      method: "PUT", body: bytes, headers: { "content-type": "text/html" },
    }));
    assert.equal(result.contentType, type);
    assert.deepEqual(new Uint8Array(result.content), bytes);
  }
  await assert.rejects(readLogo(request(new TextEncoder().encode("<svg></svg>"))), hasStatus(415));
  await assert.rejects(readLogo(request(png.slice(0, 7))), hasStatus(415));
  await assert.rejects(readLogo(request(Uint8Array.of(0xff, 0xd8))), hasStatus(415));
  await assert.rejects(readLogo(request(new TextEncoder().encode("RIFF1234WAVE"))), hasStatus(415));
  await assert.rejects(readLogo(new Request("http://localhost", { method: "PUT" })), hasStatus(400));
});

test("la limite d'un mégaoctet s'applique à l'ensemble des fragments reçus", async () => {
  const fragmented = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(png.slice(0, 4));
      controller.enqueue(png.slice(4));
      controller.close();
    },
  });
  const fragmentedInit = { method: "PUT", body: fragmented, duplex: "half" as const };
  const result = await readLogo(new Request("http://localhost", fragmentedInit));
  assert.equal(result.contentType, "image/png");
  assert.deepEqual(result.content, png);
  const atLimit = new Uint8Array(MAX_LOGO_BYTES);
  atLimit.set(png);
  assert.equal((await readLogo(request(atLimit))).content.length, MAX_LOGO_BYTES);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(atLimit);
      controller.enqueue(Uint8Array.of(1));
      controller.close();
    },
  });
  const init = { method: "PUT", body, duplex: "half" as const };
  await assert.rejects(readLogo(new Request("http://localhost", init)), hasStatus(413));
});
