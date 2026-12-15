import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("developer preview rolls back an in-memory diary when persistent storage fails", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const previousDiaries = localDiaries;\s*localDiaries = \[\.\.\.localDiaries\];/);
  assert.match(app, /if \(!saveLocalDiaries\(\)\) \{\s*localDiaries = previousDiaries;\s*throw new Error\("设备存储不可用或空间不足，日记未保存。"\);\s*\}/);
});

test("developer preview checks persistence before announcing a successful save", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const start = app.indexOf("const previousDiaries = localDiaries;");
  const success = app.indexOf("本地测试日记已保存", start);
  assert.ok(start >= 0 && success > start);
  assert.ok(app.indexOf("if (!saveLocalDiaries())", start) < success);
});

test("local diary persistence helper converts storage exceptions into a failure result", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const saveLocalDiaries = \(\) => \{\s*try \{ localStorage\.setItem\(LOCAL_DIARIES_KEY, JSON\.stringify\(localDiaries\)\); return true; \}\s*catch \{ return false; \}\s*\};/);
});
