import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("friend QR identity can be imported from a gallery image", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.match(html, /id="choose-friend-qr"/);
  assert.match(html, /id="friend-qr-image"[^>]*type="file"[^>]*accept="image\/\*"/);
  assert.ok(app.includes('$("#friend-qr-image").addEventListener("change"'));
  assert.ok(app.includes("qrReader.decodeFromImageUrl(imageUrl)"));
  assert.ok(app.includes('URL.revokeObjectURL(imageUrl)'));
  assert.ok(app.includes('event.target.value = ""'));
});

test("developer preview allows decoded friend identity to be reviewed without cloud submission", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.ok(app.includes('$("#friend-identity").disabled = false;'));
  assert.ok(app.includes("发送好友申请需要云端服务"));
});

test("developer preview keeps camera QR scanning available but blocks cloud friend submission", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.ok(app.includes('$("#scan-friend-qr").disabled = false;'));
  assert.ok(app.includes('$("#add-friend-button").disabled = true;'));
  assert.ok(app.includes("function applyFriendQrIdentity(raw, source)"));
  assert.ok(app.includes("identity.length > 64"));
  assert.ok(app.includes("char.charCodeAt(0) < 32"));
  assert.ok(app.includes('applyFriendQrIdentity(result.getText(), "camera")'));
  assert.ok(app.includes('applyFriendQrIdentity(result.getText(), "gallery")'));
});
