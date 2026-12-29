import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("feedback submission snapshots the authenticated user before starting the request", () => {
  const start = app.indexOf('$("#feedback-form").addEventListener("submit"');
  const end = app.indexOf('$("#logout-button").addEventListener("click"', start);
  assert.ok(start >= 0 && end > start, "feedback handler must exist");
  const handler = app.slice(start, end);
  const snapshot = handler.indexOf("const submittingUserId = currentUser.id;");
  const invoke = handler.indexOf('client.functions.invoke("submit-feedback"');
  assert.ok(snapshot >= 0 && invoke > snapshot, "user identity must be captured before the asynchronous request");
});

test("feedback response from a stale or guest session cannot reset the current form", () => {
  const start = app.indexOf('$("#feedback-form").addEventListener("submit"');
  const end = app.indexOf('$("#logout-button").addEventListener("click"', start);
  const handler = app.slice(start, end);
  const invoke = handler.indexOf('client.functions.invoke("submit-feedback"');
  const guard = handler.indexOf("currentUser.id !== submittingUserId", invoke);
  const reset = handler.indexOf('$("#feedback-form").reset()', invoke);
  assert.ok(guard > invoke && reset > guard, "stale response guard must run before resetting the form");
  assert.match(handler.slice(guard, reset), /return;/, "stale response must exit without changing the new session UI");
  const catchBlock = handler.slice(handler.indexOf("} catch (error) {"));
  const catchGuard = catchBlock.indexOf("currentUser.id !== submittingUserId");
  const errorMessage = catchBlock.indexOf('announce("#feedback-message", "提交失败："');
  assert.ok(catchGuard >= 0 && errorMessage > catchGuard, "stale failures must not overwrite the new session UI");
});
