import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");

test("seasonal particle renderer creates a bounded, viewport-distributed particle field", () => {
  const start = app.indexOf("function ensureSeasonalParticles()");
  const end = app.indexOf("function applySeasonalParticleDensity()", start);
  assert.ok(start >= 0 && end > start, "particle creation routine must exist");
  const create = app.slice(start, end);
  assert.match(create, /for\s*\(let i = 0; i < 34; i\+\+\)/);
  for (const property of ["--x", "--size", "--alpha", "--duration", "--delay", "--drift-a", "--drift-b", "--drift-c", "--drift-d"]) {
    assert.ok(create.includes(property), "missing particle motion/layout property " + property);
  }
  assert.match(create, /particles\.appendChild\(particle\)/);
  assert.match(create, /document\.body\.append\(landscape, particles\)/);
});

test("particle density updates both visibility and display for every generated particle", () => {
  const start = app.indexOf("function applySeasonalParticleDensity()");
  const end = app.indexOf("function paintSeasonalParticles()", start);
  assert.ok(start >= 0 && end > start, "particle density routine must exist");
  const density = app.slice(start, end);
  assert.match(density, /const counts = \{\s*none:\s*0,\s*few:\s*8,\s*moderate:\s*18,\s*many:\s*34\s*\}/);
  assert.match(density, /particle\.hidden = !visible/);
  assert.match(density, /particle\.style\.display = visible \? "block" : "none"/);
});

test("all four seasonal particles are drawn with local CSS pseudo-elements", () => {
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    assert.match(css, new RegExp("#seasonal-particles \\.season-particle\\[data-season=\"" + season + "\"\\]::before"));
  }
  assert.match(css, /#seasonal-particles\s*\{[^}]*position:fixed/s);
  assert.match(css, /#seasonal-particles \.season-particle\s*\{[^}]*position:absolute/s);
});

test("reduced-motion preference stops particle animation without removing the seasonal scene", () => {
  assert.match(app, /window\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?#seasonal-particles \.season-particle\s*\{\s*animation:none!important/);
});
