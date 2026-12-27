import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("comment submit rechecks the current session before any local or cloud write", () => {
  const start = app.indexOf('form.addEventListener("submit", async event => {');
  const end = app.indexOf('host.append(status, form);', start);
  assert.ok(start >= 0 && end > start, "comment submit handler must exist");
  const handler = app.slice(start, end);
  const guard = handler.indexOf("if (!currentUser || isGuest)");
  const localWrite = handler.indexOf("localComments.push(localComment)");
  const cloudWrite = handler.indexOf('client.from("diary_comments").insert');
  assert.ok(guard > 0, "submit handler must re-check guest and account state");
  assert.ok(localWrite < 0 || guard < localWrite, "authorization guard must precede local writes");
  assert.ok(cloudWrite < 0 || guard < cloudWrite, "authorization guard must precede cloud writes");
  assert.match(handler, /请登录后再发表评论/);
});
