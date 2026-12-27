import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("app shell keeps semantic navigation and a single primary content landmark", () => {
  assert.match(html, /<main\s+id="view-root"/);
  assert.match(html, /<nav\s+class="bottom-nav"\s+aria-label="主导航"/);
  assert.match(html, /<header\s+class="app-header"/);
  assert.equal((html.match(/<main\b/g) || []).length, 1);
});

test("important asynchronous forms expose polite status regions", () => {
  for (const id of ["auth-message", "square-message", "diary-message", "feedback-message", "logout-message", "settings-message"]) {
    assert.match(html, new RegExp('<p[^>]*id="' + id + '"[^>]*role="status"'));
  }
});

test("disabled OAuth providers are not presented as working login actions", () => {
  for (const provider of ["wechat", "qq"]) {
    const button = html.match(new RegExp('<button[^>]*data-provider="' + provider + '"[^>]*>'));
    assert.ok(button, "missing " + provider + " provider status");
    assert.match(button[0], /disabled/, provider + " must remain disabled until credentials are configured");
  }
});

test("guest entry remains an explicit separate auth action", () => {
  assert.match(html, /id="guest-enter"[^>]*type="button"/);
  assert.match(html, /游客只能浏览日记广场/);
});
