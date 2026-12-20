import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const activityUrl = new URL("../../app/src/main/java/com/juvyn/diary/MainActivity.kt", import.meta.url);

test("Android back navigation uses the actual WebView reference", async () => {
  const source = await readFile(activityUrl, "utf8");
  assert.match(source, /private var activeWebView: WebView\? = null/);
  assert.match(source, /activeWebView = webView/);
  assert.match(source, /val webView = activeWebView[\s\S]*webView\?\.canGoBack\(\) == true[\s\S]*webView\.goBack\(\)/);
});

test("Android activity destruction releases WebView and pending callbacks", async () => {
  const source = await readFile(activityUrl, "utf8");
  const destroy = source.slice(source.indexOf("override fun onDestroy()"));
  assert.match(destroy, /fileChooserCallback\?\.onReceiveValue\(null\)/);
  assert.match(destroy, /fileChooserCallback = null/);
  assert.match(destroy, /pendingCameraRequest\?\.deny\(\)/);
  assert.match(destroy, /stopLoading\(\)/);
  assert.match(destroy, /webChromeClient = null/);
  assert.match(destroy, /webViewClient = WebViewClient\(\)/);
  assert.match(destroy, /removeAllViews\(\)/);
  assert.match(destroy, /destroy\(\)/);
  assert.match(destroy, /activeWebView = null[\s\S]*super\.onDestroy\(\)/);
});

test("Android file picker and camera permissions are restricted to the packaged origin", async () => {
  const source = await readFile(activityUrl, "utf8");
  assert.match(source, /webView\.url\?\.startsWith\("https:\/\/appassets\.androidplatform\.net\/"\) != true/);
  assert.match(source, /request\.origin\.host != "appassets\.androidplatform\.net"/);
  assert.match(source, /request\.resources\.contains\(PermissionRequest\.RESOURCE_VIDEO_CAPTURE\)/);
});


test("Android WebView denies navigation outside the packaged HTTPS asset origin", async () => {
  const source = await readFile(activityUrl, "utf8");
  assert.match(source, /request\.url\.scheme != "https" \|\|[\s\S]*?request\.url\.host != "appassets\.androidplatform\.net"/);
  assert.match(source, /webView\.loadUrl\("https:\/\/appassets\.androidplatform\.net\/assets\/web\/index\.html"\)/);
});

test("Android WebView keeps file access disabled and grants only camera capture", async () => {
  const source = await readFile(activityUrl, "utf8");
  assert.match(source, /allowFileAccess = false/);
  assert.match(source, /request\.grant\(arrayOf\(PermissionRequest\.RESOURCE_VIDEO_CAPTURE\)\)/);
  assert.match(source, /request\.deny\(\)/);
});
