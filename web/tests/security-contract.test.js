import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const schema = readFileSync(new URL("../../supabase/schema.sql", import.meta.url), "utf8");
const feedback = readFileSync(new URL("../../supabase/functions/submit-feedback/index.ts", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
const serviceWorker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("guest mode is read-only and limited to the public square", () => {
  assert.match(app, /const restricted = \["messages", "write", "feedback", "me"\]/);
  assert.match(app, /if \(isGuest && name !== "square"\) return/);
  assert.match(app, /if \(!client \|\| !currentUser \|\| isGuest\) return/);
  assert.match(app, /function openApp\(guest\)/);
  assert.match(html, /游客只能浏览日记广场/);
});

test("admin UI is gated by a server-side role check and never queries private diaries", () => {
  assert.match(app, /client\.rpc\("is_current_user_admin"\)/);
  assert.match(app, /client\.from\("public_diaries"\)/);
  assert.doesNotMatch(app, /admin[^\n]*from\(["']diaries["']\)/i);
  assert.match(schema, /create policy "diary owner or public can read"[\s\S]*?visibility = 'public' or user_id = auth\.uid\(\)/);
  assert.match(schema, /if auth\.uid\(\) is null or not public\.is_current_user_admin\(\) then/);
  assert.match(schema, /insert into public\.admin_action_logs/);
});

test("QR identity contains only the dedicated random token, not account credentials", () => {
  assert.match(app, /QRCode\.toCanvas\(canvas, data\.qr_token/);
  assert.doesNotMatch(app, /QRCode\.toCanvas\([^\n]*(?:user\.email|password)/i);
  assert.match(schema, /qr_token uuid not null unique default gen_random_uuid\(\)/);
});

test("feedback requires an authenticated user and fails closed when moderation is unavailable", () => {
  assert.match(feedback, /userClient\.auth\.getUser\(\)/);
  assert.match(feedback, /if \(userError \|\| !userData\.user\)/);
  assert.match(feedback, /if \(!supabaseUrl \|\| !anonKey \|\| !serviceRoleKey \|\| !openAiKey \|\| !resendKey/);
  assert.match(feedback, /if \(!response\.ok\) throw new Error\("Moderation service unavailable"\)/);
  assert.match(feedback, /内容安全审核暂时不可用，反馈未发送/);
  assert.match(schema, /grant execute on function public\.reserve_feedback_submission\(uuid, text, text, text\) to service_role/);
});

test("browser bundle never contains the Supabase service-role secret", () => {
  assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);
  assert.match(app, /VITE_SUPABASE_ANON_KEY/);
});

test("public square is backed by a view that filters private diaries", () => {
  assert.match(schema, /create or replace view public\.public_diaries[\s\S]*?where d\.visibility = 'public'/);
  assert.match(app, /from\("public_diaries"\)/);
});

test("PWA manifest resolves correctly after Vite moves it into the assets directory", () => {
  assert.equal(manifest.id, "../");
  assert.equal(manifest.start_url, "../");
  assert.equal(manifest.scope, "../");
  assert.deepEqual(manifest.icons.map(icon => icon.sizes).sort(), ["192x192", "512x512"]);
  assert.ok(manifest.icons.every(icon => icon.src.startsWith("../icons/")));
});

test("failed diary writes clean up newly uploaded photo objects", () => {
  assert.match(app, /if \(paths\.length\) await client\.storage\.from\("diary-photos"\)\.remove\(paths\)/);
  assert.match(app, /if \(newPhotoPaths\.length\) await client\.storage\.from\("diary-photos"\)\.remove\(newPhotoPaths\)/);
});

test("iOS home-screen installation metadata is present", () => {
  assert.match(html, /apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /apple-mobile-web-app-status-bar-style/);
  assert.match(html, /apple-mobile-web-app-title" content="JuvynDiary"/);
  assert.match(html, /rel="apple-touch-icon"/);
});

test("offline cache is limited to static same-origin GET assets", () => {
  assert.match(serviceWorker, /STATIC_DESTINATIONS = new Set\(\["document", "script", "style", "image", "font"\]\)/);
  assert.match(serviceWorker, /request\.method !== "GET" \|\| url\.origin !== self\.location\.origin \|\| !isStaticAsset/);
  assert.match(serviceWorker, /fetch\(request\)\.then\(async response/);
  assert.match(serviceWorker, /await cache\.put\(request, response\.clone\(\)\)/);
  assert.match(serviceWorker, /Never cache API calls, POSTs, or cross-origin responses/);
});

test("photo preview object URLs are revoked when previews are cleared", () => {
  assert.match(app, /function clearPhotoPreview\(\)[\s\S]*?photoPreviewUrls\.forEach\(url => URL\.revokeObjectURL\(url\)\)/);
  assert.match(app, /photoPreviewUrls\.push\(previewUrl\)/);
});
