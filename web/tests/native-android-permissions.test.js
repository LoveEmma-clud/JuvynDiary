import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Android WebView grants camera and gallery access only to the packaged app origin", async () => {
  const manifest = await readFile(new URL("../../app/src/main/AndroidManifest.xml", import.meta.url), "utf8");
  const activity = await readFile(new URL("../../app/src/main/java/com/juvyn/diary/MainActivity.kt", import.meta.url), "utf8");
  assert.match(manifest, /uses-permission android:name="android\.permission\.CAMERA"/);
  assert.match(activity, /override fun onShowFileChooser/);
  assert.match(activity, /imagePicker\.launch\(arrayOf\("image\/\*"\)\)/);
  assert.match(activity, /override fun onPermissionRequest/);
  assert.match(activity, /appassets\.androidplatform\.net/);
  assert.match(activity, /PermissionRequest\.RESOURCE_VIDEO_CAPTURE/);
  assert.match(activity, /Manifest\.permission\.CAMERA/);
});


test("Android back navigation targets the nested WebView and destroys it with the Activity", async () => {
  const activity = await readFile(new URL("../../app/src/main/java/com/juvyn/diary/MainActivity.kt", import.meta.url), "utf8");
  assert.ok(activity.includes('private var activeWebView: WebView? = null'));
  assert.ok(activity.includes('activeWebView = webView'));
  assert.ok(activity.includes('val webView = activeWebView'));
  assert.ok(!activity.includes('content.getChildAt(0) as? WebView'));
  assert.ok(activity.includes('activeWebView?.apply'));
  assert.ok(activity.includes('destroy()'));
});
