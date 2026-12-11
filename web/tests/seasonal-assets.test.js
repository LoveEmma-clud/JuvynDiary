import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("service worker cache version is bumped for refreshed static assets", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.ok(sw.includes('const CACHE = "juvyndiary-shell-v7";'));
});

test("service worker fallback static-asset matcher includes WebP", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.ok(sw.includes('/\\.(?:webmanifest|ico|png|svg|webp|woff2?)$/i'));
});

test("four main destinations retain the requested spring-to-winter mapping", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const seasons = \{\s*square:\s*"spring",\s*messages:\s*"summer",\s*write:\s*"autumn",\s*feedback:\s*"winter"/);
});

test("seasonal particle density remains adjustable and is persisted locally", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const counts = \{\s*none:\s*0,\s*few:\s*8,\s*moderate:\s*18,\s*many:\s*34\s*\}/);
  assert.match(app, /particleDensity:\s*\["none",\s*"few",\s*"moderate",\s*"many"\]/);
  assert.match(app, /localStorage\.setItem\(SETTINGS_KEY,\s*JSON\.stringify\(userSettings\)\)/);
});


test("service worker precaches the four local vector seasonal scenes", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    assert.ok(sw.includes(`./assets/seasonal/${season}.svg`));
  }
});

test("all four seasonal scene references use local vector artwork", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    assert.ok(css.includes(`assets/seasonal/${season}.svg`));
    assert.ok(!css.includes(`assets/seasonal/${season}.webp`));
  }
});
