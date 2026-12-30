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

test("service worker fallback matcher accepts only the documented static asset extensions", () => {
  const matcherSource = worker.match(/:\\s*(\\/.*?\\/i)\\.test\\(url\\.pathname\\)/);
  assert.ok(matcherSource, "expected a pathname matcher in the service worker");
  const literal = matcherSource[1];
  const matcher = new RegExp(literal.slice(1, literal.lastIndexOf("/")), "i");
  for (const path of ["/index.webmanifest", "/icons/app.png", "/images/cover.webp", "/fonts/ui.woff2"]) {
    assert.equal(matcher.test(path), true, path + " should be cacheable");
  }
  for (const path of ["/api/diaries.json", "/private/export.csv", "/scripts/app.js"]) {
    assert.equal(matcher.test(path), false, path + " should not be classified as a fallback static asset");
  }
});
