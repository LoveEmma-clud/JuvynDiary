import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("service worker cache version is bumped for refreshed static assets", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.ok(sw.includes('const CACHE = "juvyndiary-shell-v4";'));
});

test("service worker fallback static-asset matcher includes WebP", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.ok(sw.includes('/\\.(?:webmanifest|ico|png|svg|webp|woff2?)$/i'));
});
