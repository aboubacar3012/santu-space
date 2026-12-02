import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

type WorkerEvent = {
  request: { method: string; mode: string; url: string };
  waitUntil: (promise: Promise<unknown>) => void;
  respondWith: (promise: Promise<Response>) => void;
};

function worker(fetchResponse: () => Promise<Response>, offline: Response | undefined) {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const added: string[] = [];
  const deleted: string[] = [];
  const cache = {
    add: async (url: string) => { added.push(url); },
    match: async () => offline,
  };
  const scope = {
    self: {
      addEventListener: (name: string, handler: (event: WorkerEvent) => void) => handlers.set(name, handler),
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    caches: {
      open: async () => cache,
      keys: async () => ["santu-offline-v1", "santu-offline-old", "other-app"],
      delete: async (name: string) => { deleted.push(name); },
    },
    fetch: fetchResponse,
    Response,
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), scope);

  function dispatch(name: string, request = { method: "GET", mode: "navigate", url: "/" }) {
    let response: Promise<Response> | undefined;
    let completion: Promise<unknown> | undefined;
    handlers.get(name)?.({
      request,
      respondWith: (promise) => { response = promise; },
      waitUntil: (promise) => { completion = promise; },
    });
    return { response, completion };
  }
  return { added, deleted, dispatch };
}

test("le service worker ne met en cache que la page hors ligne et nettoie ses anciens caches", async () => {
  const sw = worker(async () => new Response("en ligne"), undefined);
  await sw.dispatch("install").completion;
  await sw.dispatch("activate").completion;
  assert.deepEqual(sw.added, ["/offline.html"]);
  assert.deepEqual(sw.deleted, ["santu-offline-old"]);
});

test("le service worker laisse les API et mutations au réseau", () => {
  const sw = worker(async () => new Response("en ligne"), undefined);
  assert.equal(sw.dispatch("fetch", { method: "GET", mode: "cors", url: "/api/profile" }).response, undefined);
  assert.equal(sw.dispatch("fetch", { method: "POST", mode: "cors", url: "/api/posts" }).response, undefined);
});

test("une navigation utilise le réseau, puis la page hors ligne uniquement en cas d'échec", async () => {
  const online = worker(async () => new Response("réponse serveur", { status: 500 }), new Response("hors ligne"));
  const response = await online.dispatch("fetch").response;
  assert.equal(response?.status, 500);
  assert.equal(await response?.text(), "réponse serveur");

  const offline = worker(async () => { throw new Error("réseau indisponible"); }, new Response("hors ligne"));
  assert.equal(await (await offline.dispatch("fetch").response)?.text(), "hors ligne");

  const missing = worker(async () => { throw new Error("réseau indisponible"); }, undefined);
  assert.equal((await missing.dispatch("fetch").response)?.status, 503);
});
