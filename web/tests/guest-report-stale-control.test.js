import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("report click rechecks an authenticated non-guest cloud session before prompting or writing", () => {
  const start = app.indexOf('report.addEventListener("click", async () => {');
  const end = app.indexOf('const actions = document.createElement("div")', start);
  assert.ok(start >= 0 && end > start, "report handler must exist");
  const handler = app.slice(start, end);
  const guard = handler.indexOf("if (!client || !currentUser || isGuest || developerPreview)");
  const prompt = handler.indexOf("prompt(");
  const write = handler.indexOf('client.from("content_reports").insert');
  assert.ok(guard >= 0 && guard < prompt && guard < write, "authorization must be checked before user prompt and network write");
});
