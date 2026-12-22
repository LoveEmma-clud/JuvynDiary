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


test("guest entry never creates an account identity or loads private diaries", () => {
  const start = app.indexOf("function openApp(guest)");
  const end = app.indexOf("let navIndicatorAnimation", start);
  assert.ok(start >= 0 && end > start, "guest entry function must exist");
  const entry = app.slice(start, end);
  assert.doesNotMatch(entry, /currentUser\s*=/);
  assert.match(entry, /loadSquare\(\);[\s\S]*?if \(!guest\) loadMyDiaries\(\);/);
  assert.match(app, /async function loadMyDiaries\(\)\s*\{[\s\S]*?if \(!client \|\| !currentUser \|\| isGuest\) return;/);
});

test("guest exit returns to login without retaining guest-only account state", () => {
  const start = app.indexOf('$("#header-account").addEventListener("click"');
  const end = app.indexOf('document.querySelectorAll("[data-provider]")', start);
  assert.ok(start >= 0 && end > start, "header account action must exist");
  const handler = app.slice(start, end);
  assert.match(handler, /if \(isGuest\)\s*\{\s*isGuest = false;\s*show\("#app-screen", false\);\s*show\("#auth-screen", true\);\s*switchAuthMode\("login"\);/);
  assert.doesNotMatch(handler, /localStorage\.setItem|currentUser\s*=/);
});



test("guest sessions never receive comment deletion controls", () => {
  assert.match(app, /const canDelete = !isGuest && \\(developerPreview \\|\\| comment\\.can_delete === true\\);/);
});

test("guest sessions never receive reply controls or a comment submission form", () => {
  const rendererStart = app.indexOf("function renderDiaryComments");
  const loaderStart = app.indexOf("async function loadDiaryComments", rendererStart);
  assert.ok(rendererStart >= 0 && loaderStart > rendererStart);
  const renderer = app.slice(rendererStart, loaderStart);
  assert.match(renderer, /if \(!comment\.parent_comment_id && currentUser && !isGuest\)/);
  const loaderEnd = app.indexOf("let activePhotoViewer", loaderStart);
  const loader = app.slice(loaderStart, loaderEnd);
  assert.match(loader, /if \(!currentUser \|\| isGuest\) \{[\s\S]*?return;[\s\S]*?const form = document\.createElement\("form"\)/);
});

test("deleted comments and all descendant replies are removed from visible threads", () => {
  const start = app.indexOf("function visibleDiaryComments");
  const end = app.indexOf("function renderDiaryComments", start);
  assert.ok(start >= 0 && end > start);
  const visibility = app.slice(start, end);
  assert.match(visibility, /Boolean\(comment\.deleted_at\)/);
  assert.match(visibility, /comment\.parent_comment_id && hiddenIds\.has\(comment\.parent_comment_id\)/);
  assert.match(visibility, /return comments\.filter\(comment => !hiddenIds\.has\(comment\.id\)\)/);
});
