import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("failed cloud sign-out keeps the current account state intact", () => {
  const start = app.indexOf('$("#logout-button").addEventListener("click"');
  const end = app.indexOf('$("#header-account").addEventListener("click"', start);
  assert.ok(start >= 0 && end > start, "logout handler must exist");
  const handler = app.slice(start, end);
  const signOut = handler.indexOf("await client.auth.signOut()");
  const errorGuard = handler.indexOf("if (error) throw error;", signOut);
  const catchBlock = handler.indexOf("catch (error)", errorGuard);
  const failureReturn = handler.indexOf("return;", catchBlock);
  const clearState = handler.indexOf("currentUser = null;");
  assert.ok(signOut >= 0 && errorGuard > signOut && catchBlock > errorGuard);
  assert.ok(failureReturn > catchBlock && failureReturn < clearState, "sign-out errors must return before clearing local account state");
});

test("logout failure is announced in both profile and settings entry points", () => {
  const start = app.indexOf('$("#logout-button").addEventListener("click"');
  const end = app.indexOf('$("#header-account").addEventListener("click"', start);
  const handler = app.slice(start, end);
  assert.ok(handler.includes('announce("#logout-message", message)'));
  assert.ok(handler.includes('announce("#settings-message", message)'));
  assert.ok(html.includes('id="logout-message"'));
  assert.ok(html.includes('id="settings-message"'));
});
