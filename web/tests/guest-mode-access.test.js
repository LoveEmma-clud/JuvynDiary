import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");

test("guest entry hides every non-public navigation destination", () => {
  assert.match(app, /function openApp\(guest\)[\s\S]*?const restricted = \["messages", "write", "feedback", "me"\]\.includes\(button\.dataset\.view\);[\s\S]*?button\.classList\.toggle\("hidden", guest && restricted\)/);
  assert.match(app, /if \(isGuest && name !== "square"\) return;/);
});

test("guest session cannot create diaries or submit feedback", () => {
  assert.match(app, /if \(!client \|\| !currentUser \|\| isGuest\) return;[\s\S]{0,900}const title = \$\("#diary-title"\)/);
  assert.match(app, /if \(!client \|\| !currentUser \|\| isGuest\) return;[\s\S]{0,500}client\.functions\.invoke\("submit-feedback"/);
});

test("guest session cannot comment or manage friend connections", () => {
  assert.match(app, /if \(!currentUser \|\| isGuest\) \{[\s\S]{0,220}登录后即可发表评论/);
  assert.match(app, /if \(!client \|\| !currentUser \|\| isGuest\) return;[\s\S]{0,500}get_my_social_connections/);
});

test("guest can exit guest mode and return to login", () => {
  assert.match(app, /if \(isGuest\) \{\s*isGuest = false;\s*show\("#app-screen", false\);\s*show\("#auth-screen", true\);\s*switchAuthMode\("login"\);/);
});
