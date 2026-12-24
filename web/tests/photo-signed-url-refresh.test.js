import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");

test("expired diary photo URLs have a single guarded refresh attempt", () => {
  const start = app.indexOf('img.addEventListener("error"');
  const end = app.indexOf("photos.append(img)", start);
  assert.ok(start >= 0 && end > start, "photo error handler must exist");
  const handler = app.slice(start, end);
  assert.match(handler, /img\.dataset\.urlRefreshAttempted === "true"/);
  assert.match(handler, /img\.dataset\.urlRefreshAttempted = "true"/);
  assert.ok(handler.indexOf('img.dataset.urlRefreshAttempted = "true"') < handler.indexOf("createSignedUrl("),
    "mark the attempt before awaiting the refresh request");
  assert.match(handler, /createSignedUrl\(path, PHOTO_SIGNED_URL_TTL_SECONDS\)/);
  assert.match(handler, /\{ once: true \}/);
});

test("developer preview never requests cloud photo URL refresh", () => {
  const start = app.indexOf('img.addEventListener("error"');
  const end = app.indexOf("photos.append(img)", start);
  const handler = app.slice(start, end);
  assert.match(handler, /if \(developerPreview \|\| !client \|\| !path \|\| img\.dataset\.urlRefreshAttempted === "true"\) return;/);
});

test("failed photo URL refresh does not create a retry loop", () => {
  const start = app.indexOf('img.addEventListener("error"');
  const end = app.indexOf("photos.append(img)", start);
  const handler = app.slice(start, end);
  assert.match(handler, /catch\s*\{[\s\S]*?Do not loop/);
  assert.doesNotMatch(handler, /setTimeout|setInterval|while\s*\(/);
});

test("signed URL refresh only replaces the failed image after an explicit successful response", () => {
  const start = app.indexOf('img.addEventListener("error"');
  const end = app.indexOf("photos.append(img)", start);
  const handler = app.slice(start, end);
  assert.match(handler, /if \(!error && data\?\.signedUrl\) img\.src = data\.signedUrl;/);
  assert.doesNotMatch(handler, /console\.(log|error).*signedUrl/i);
});
