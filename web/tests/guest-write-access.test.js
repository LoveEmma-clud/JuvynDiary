import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("guest sessions never receive a comment or reply form", () => {
  const renderStart = app.indexOf("function renderDiaryComments");
  assert.ok(renderStart >= 0, "comment renderer must exist");
  const guestGate = app.indexOf("if (!currentUser || isGuest)", renderStart);
  const formCreation = app.indexOf('const form = document.createElement("form")', renderStart);
  assert.ok(guestGate > renderStart && formCreation > guestGate, "guest gate must precede comment form creation");
  const earlyReturn = app.indexOf("return;", guestGate);
  assert.ok(earlyReturn > guestGate && earlyReturn < formCreation, "guest gate must return before creating write controls");
});

test("guest sessions cannot reach the cloud diary write path", () => {
  const handlerStart = app.indexOf('$("#diary-form").addEventListener("submit"');
  assert.ok(handlerStart >= 0, "diary submit handler must exist");
  const cloudGate = app.indexOf("if (!client || !currentUser || isGuest) return;", handlerStart);
  const cloudUpload = app.indexOf("uploadPhotos(selectedPhotos, diaryId)", handlerStart);
  assert.ok(cloudGate > handlerStart && cloudUpload > cloudGate, "guest gate must precede cloud photo upload and diary writes");
});

test("guest sessions cannot submit feedback to the server", () => {
  const handlerStart = app.indexOf('$("#feedback-form").addEventListener("submit"');
  assert.ok(handlerStart >= 0, "feedback submit handler must exist");
  const guestGate = app.indexOf("if (!client || !currentUser || isGuest) return;", handlerStart);
  const submitCall = app.indexOf('client.functions.invoke("submit-feedback"', handlerStart);
  assert.ok(guestGate > handlerStart && submitCall > guestGate, "guest gate must precede the server feedback function");
});

test("guest sessions do not receive public-content report controls", () => {
  const reportGate = app.indexOf("if (!mine && currentUser && !isGuest && !developerPreview)");
  const reportButton = app.indexOf('const report = document.createElement("button")', reportGate);
  assert.ok(reportGate >= 0 && reportButton > reportGate, "report controls must be created only inside the signed-in non-guest branch");
});


test("guest entry remains an in-memory read-only mode without account identity setup", () => {
  const start = app.indexOf("function openApp(guest)");
  const end = app.indexOf("let navIndicatorAnimation", start);
  assert.ok(start >= 0 && end > start, "guest entry handler must exist");
  const entry = app.slice(start, end);
  assert.match(entry, /isGuest = guest;/);
  assert.match(entry, /if \(guest\) \{[\s\S]*?游客浏览 · 仅可查看公开日记[\s\S]*?\} else \{/);
  const guestBranch = entry.slice(entry.indexOf("if (guest)"), entry.indexOf("} else {"));
  assert.doesNotMatch(guestBranch, /localStorage|user_code|profile\?\./);
  assert.match(entry, /if \(!guest\) loadMyDiaries\(\);/);
});


test("guest entry cannot persist account or diary identity through helper calls", () => {
  const start = app.indexOf("function openApp(guest)");
  const end = app.indexOf("let navIndicatorAnimation", start);
  assert.ok(start >= 0 && end > start, "guest entry function must exist");
  const entry = app.slice(start, end);
  const guestStart = entry.indexOf("if (guest)");
  const guestEnd = entry.indexOf("} else {", guestStart);
  assert.ok(guestStart >= 0 && guestEnd > guestStart, "guest branch must be explicit");
  const guestBranch = entry.slice(guestStart, guestEnd);
  assert.doesNotMatch(guestBranch, /localStorage|saveLocalDiaries|localDiaries|currentUser\\s*=|profile\\s*=|user_code/i);
  assert.doesNotMatch(guestBranch, /client\\.(from|functions)|auth\\.(signIn|signUp|getSession)/);
});

test("guest navigation remains restricted after the app shell is initialized", () => {
  assert.match(app, /if \\(isGuest && name !== "square"\\) return;/);
  assert.match(app, /button\\.classList\\.toggle\\("hidden", guest && restricted\\)/);
  assert.match(app, /const restricted = \\["messages", "write", "feedback", "me"\\]\\.includes\\(button\\.dataset\\.view\\)/);
});
