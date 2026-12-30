import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("service worker activation only removes older JuvynDiary caches", () => {
  assert.ok(worker.includes('const CACHE = "juvyndiary-shell-v13"'));
  assert.ok(worker.includes('key.startsWith("juvyndiary-shell-") && key !== CACHE'));
  assert.ok(!worker.includes("keys.filter(key => key !== CACHE)"));
});

test("service worker never caches API requests, writes, or cross-origin responses", () => {
  assert.ok(worker.includes('request.method !== "GET" || url.origin !== self.location.origin'));
  assert.ok(worker.includes("|| !isStaticAsset) return"));
});

test("offline cache reads are restricted to the JuvynDiary cache namespace", () => {
  assert.ok(worker.includes("const cache = await caches.open(CACHE);"));
  assert.ok(worker.includes("const cached = await cache.match(request);"));
  assert.ok(worker.includes('return cache.match("./index.html")'));
  assert.ok(!worker.includes("caches.match(request)"));
});
