import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("device preferences are restored from local storage during application startup", () => {
  const loadStart = app.indexOf("function loadUserSettings()");
  const loadEnd = app.indexOf("// Keep open tabs", loadStart);
  assert.ok(loadStart >= 0 && loadEnd > loadStart, "settings loader must exist");
  const loader = app.slice(loadStart, loadEnd);
  assert.match(loader, /JSON\.parse\(localStorage\.getItem\(SETTINGS_KEY\) \|\| "\{\}"\)/);
  assert.match(app, /loadUserSettings\(\);[\s\S]{0,120}function initialize|loadUserSettings\(\);/);
});

test("fresh installs use the approved Sakura-friendly display defaults", () => {
  const start = app.indexOf("const DEFAULT_SETTINGS =");
  const end = app.indexOf(";", start);
  assert.ok(start >= 0 && end > start, "default settings must be declared");
  const defaults = app.slice(start, end);
  for (const expected of [
    'fontSize: "normal"',
    'defaultVisibility: "private"',
    'reduceMotion: false',
    'frameRate: "60"',
    'particleDensity: "moderate"',
    'language: "zh-CN"'
  ]) assert.ok(defaults.includes(expected), "missing approved default: " + expected);
});

test("invalid or partially corrupted preferences fall back to safe defaults", () => {
  const loadStart = app.indexOf("function loadUserSettings()");
  const loadEnd = app.indexOf("// Keep open tabs", loadStart);
  const loader = app.slice(loadStart, loadEnd);
  for (const expected of [
    'saved.fontSize === "large" ? "large" : "normal"',
    'saved.defaultVisibility === "public" ? "public" : "private"',
    'saved.reduceMotion === true',
    '["30", "60", "120"].includes(String(saved.frameRate))',
    '["none", "few", "moderate", "many"].includes(saved.particleDensity)',
    '["zh-CN", "ja", "en", "zh-TW"].includes(saved.language)'
  ]) assert.ok(loader.includes(expected), "missing normalization: " + expected);
  assert.match(loader, /catch\s*\{\s*userSettings = \{ \.\.\.DEFAULT_SETTINGS \};\s*\}/);
});

test("preference changes in another same-origin tab are restored without reload", () => {
  assert.match(app, /window\.addEventListener\("storage", event => \{[\s\S]*?if \(event\.key !== SETTINGS_KEY && event\.key !== null\) return;\s*loadUserSettings\(\);\s*\}\);/);
});

test("saving preferences reports storage failure instead of claiming success", () => {
  const saveStart = app.indexOf("function saveUserSettings()");
  const saveEnd = app.indexOf("function updateSettingsAccount()", saveStart);
  const saver = app.slice(saveStart, saveEnd);
  assert.match(saver, /localStorage\.setItem\(SETTINGS_KEY, JSON\.stringify\(userSettings\)\)/);
  assert.match(saver, /catch\s*\{[\s\S]*?announce\("#settings-message", "当前浏览器无法保存设置，请检查存储权限。"\);\s*\}/);
  assert.ok(saver.indexOf("localStorage.setItem") < saver.indexOf("已立即保存到当前设备"));
});

test("failed preference writes roll back the in-memory settings and controls", () => {
  const saveStart = app.indexOf("function saveUserSettings()");
  const saveEnd = app.indexOf("function updateSettingsAccount()", saveStart);
  const saver = app.slice(saveStart, saveEnd);
  assert.match(saver, /const previousSettings = userSettings;/);
  assert.match(saver, /catch\s*\{\s*userSettings = previousSettings;\s*applyUserSettings\(\);/);
});

test("clearing local storage in another same-origin tab restores safe preference defaults", () => {
  assert.ok(app.includes('window.addEventListener("storage", event => {'));
  assert.ok(app.includes("if (event.key !== SETTINGS_KEY && event.key !== null) return;"));
  assert.ok(app.includes("loadUserSettings();"));
});
