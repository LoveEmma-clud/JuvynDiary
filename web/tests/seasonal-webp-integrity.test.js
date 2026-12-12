import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const assets = new URL("../assets/seasonal/", import.meta.url);
const seasons = ["spring", "summer", "autumn", "winter"];

test("all four locally bundled seasonal assets are valid WebP files", async () => {
  for (const season of seasons) {
    const path = new URL(`${season}.webp`, assets);
    const [bytes, info] = await Promise.all([readFile(path), stat(path)]);
    assert.ok(info.size > 12, `${season} WebP must not be empty`);
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF", `${season} RIFF signature`);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", `${season} WebP signature`);
    assert.ok(bytes.readUInt32LE(4) + 8 <= bytes.length, `${season} RIFF length must fit the file`);
  }
});

test("seasonal asset files remain local and independent of remote image hosts", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  for (const season of seasons) {
    assert.ok(css.includes(`assets/seasonal/${season}.webp`), `${season} CSS reference`);
    assert.ok(sw.includes(`./assets/seasonal/${season}.webp`), `${season} offline precache`);
  }
  assert.doesNotMatch(css, /https?:\/\/[^\s)]*\.(?:png|jpe?g|webp)(?:[?#][^\s)]*)?/i);
});
