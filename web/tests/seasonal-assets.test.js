import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("service worker cache version is bumped for refreshed static assets", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.ok(sw.includes('const CACHE = "juvyndiary-shell-v12";'));
});

test("winter particles use the selected soft rounded snow-pellet treatment", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.ok(css.includes("Winter option 4: soft rounded snow pellets"));
  assert.ok(css.includes('data-season="winter"]::before'));
  assert.ok(css.includes("border-radius:50%"));
  assert.ok(css.includes("radial-gradient(circle at 32% 27%"));
});

test("refined page palette keeps distinct muted hues and flat-color backgrounds", async () => {
  const palette = await readFile(new URL("../palette.css", import.meta.url), "utf8");
  for (const selector of ['data-season="spring"', 'data-season="summer"', 'data-season="autumn"', 'data-season="winter"', 'data-active-view="me"']) {
    assert.ok(palette.includes(selector));
  }
  assert.match(palette, /background-image:none!important/);
  assert.doesNotMatch(palette, /#seasonal-particles\\s*\\{[^}]*display:none/s);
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


test("service worker precaches all four local Tokyo photo scenes", async () => {
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    assert.ok(sw.includes(`./assets/seasonal/${season}.webp`));
  }
});

test("all four section backgrounds use locally bundled WebP photographs", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    assert.ok(css.includes(`assets/seasonal/${season}.webp`));
  }
});

test("PWA build copies local seasonal photos and service worker into dist", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.match(pkg.scripts.build, /cp assets\/seasonal\/\*\.webp dist\/assets\/seasonal\//);
  assert.match(pkg.scripts.build, /cp sw\.js dist\/sw\.js/);
});

test("seasonal landscape layer is visible instead of hidden by test-only CSS", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /#seasonal-landscape\s*\{\s*display:block!important;/);
});


test("authentication mode buttons expose their selected state to assistive technology", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(html, /data-auth-mode="login" aria-pressed="true"/);
  assert.match(html, /data-auth-mode="signup" aria-pressed="false"/);
  assert.match(html, /data-auth-mode="guest" aria-pressed="false"/);
  assert.ok(app.includes('button.setAttribute("aria-pressed", String(selected))'));
});

test("liquid navigation transitions are disabled when reduced motion is requested", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.nav-item[\s\S]*?transition:[^;]+/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.nav-item[\s\S]*?transition:\s*none/);
  assert.match(css, /\.nav-item::before[\s\S]*?transition:[^;]+/);
});

test("interactive controls retain a visible keyboard focus indicator", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*3px solid/s);
  assert.match(css, /outline-offset:\s*3px/);
});
