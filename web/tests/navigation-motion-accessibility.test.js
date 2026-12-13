import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("navigation drag immediately follows the pointer for app and OS reduced-motion preferences", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const reduceMotion = userSettings\.reduceMotion \|\| window\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)\.matches;\s*const progress = reduceMotion \? 1 : 1 - Math\.exp\(-elapsed \/ FOLLOW_TIME_CONSTANT_MS\);/);
});


test("OS reduced-motion changes cancel an in-flight navigation indicator animation", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const motionPreference = window\.matchMedia\?\.\("\\(prefers-reduced-motion: reduce\\)"\);/);
  assert.match(app, /motionPreference\.addEventListener\("change", handleMotionPreferenceChange\)/);
  assert.match(app, /navIndicatorAnimation\?\.cancel\(\);\s*navIndicatorAnimation = null;/);
  assert.match(app, /motionPreference\?\.addListener\?\.\(handleMotionPreferenceChange\)/);
});
