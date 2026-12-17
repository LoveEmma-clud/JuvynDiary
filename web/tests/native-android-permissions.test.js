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
  assert.match(activity, /private var activeWebView: WebView/);
  assert.match(activity, /activeWebView = webView/);
  assert.match(activity, /val webView = activeWebView/);
  assert.doesNotMatch(activity, /content\\.getChildAt\\(0\\) as\\? WebView/);
  assert.match(activity, /activeWebView\\?\\.apply/);
  assert.match(activity, /destroy\\(\\)/);
});
