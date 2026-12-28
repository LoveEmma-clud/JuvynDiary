import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("service worker activation only removes older JuvynDiary caches", () => {
  assert.match(worker, /const CACHE = "juvyndiary-shell-v13"/);
  assert.match(worker, /keys\.filter\(key => key\.startsWith\("juvyndiary-shell-"\) && key !== CACHE\)/);
  assert.doesNotMatch(worker, /keys\.filter\(key => key !== CACHE\)/);
});

test("service worker never caches API requests, writes, or cross-origin responses", () => {
  assert.match(worker, /request\.method !== "GET" \|\| url\.origin !== self\.location\.origin/);
  assert.match(worker, /if \(request\.method !== "GET" \|\| url\.origin !== self\.location\.origin \|\| !isStaticAsset\) return/);
});
