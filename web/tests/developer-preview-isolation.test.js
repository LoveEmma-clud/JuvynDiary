import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("developer preview never constructs a Supabase client", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const developerPreview = import\.meta\.env\.VITE_DEVELOPER_PREVIEW === "true";/);
  assert.match(app, /const client = configured && !developerPreview\s*\?\s*createClient\(/);
  assert.match(app, /: null;/);
});

test("developer preview diary persistence is explicitly local-only", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /const LOCAL_DIARIES_KEY = "juvyndiary\.developer-preview\.diaries\.v1";/);
  assert.match(app, /if \(developerPreview\) \{[\s\S]*?localStorage\.getItem\(LOCAL_DIARIES_KEY/);
  assert.match(app, /localStorage\.setItem\(LOCAL_DIARIES_KEY, JSON\.stringify\(localDiaries\)\)/);
});

test("developer preview feedback is a local-only interaction and never invokes the cloud function", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const handler = app.slice(app.indexOf('$("#feedback-form").addEventListener'), app.indexOf('$("#logout-button").addEventListener'));
  assert.match(handler, /if \(developerPreview\) \{[\s\S]*?开发者本地预览：[\s\S]*?return;[\s\S]*?\}\s*if \(!client \|\| !currentUser \|\| isGuest\) return;/);
  assert.match(handler, /client\.functions\.invoke\("submit-feedback"/);
  assert.ok(handler.indexOf("if (developerPreview)") < handler.indexOf('client.functions.invoke("submit-feedback"'));
});
