import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("navigation drag immediately follows the pointer when reduced motion is requested", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const reduceMotion = window\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)\.matches;\s*const progress = reduceMotion \? 1 : 1 - Math\.exp\(-elapsed \/ FOLLOW_TIME_CONSTANT_MS\);/);
});
