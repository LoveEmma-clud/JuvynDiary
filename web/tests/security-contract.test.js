import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const schema = readFileSync(new URL("../../supabase/schema.sql", import.meta.url), "utf8");
const publicDiaryViewMigration = readFileSync(new URL("../../supabase/migrations/202612100002_public_diary_view_omit_owner_uuid.sql", import.meta.url), "utf8");
const publicTableAccessMigration = readFileSync(new URL("../../supabase/migrations/202612100003_restrict_public_table_reads.sql", import.meta.url), "utf8");
const feedback = readFileSync(new URL("../../supabase/functions/submit-feedback/index.ts", import.meta.url), "utf8");
const moderationModule = readFileSync(new URL("../../supabase/functions/submit-feedback/moderation.js", import.meta.url), "utf8");
import { runAiModeration } from "../../supabase/functions/submit-feedback/moderation.js";
const manifest = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
const serviceWorker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const androidActivity = readFileSync(new URL("../../app/src/main/java/com/juvyn/diary/MainActivity.kt", import.meta.url), "utf8");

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
  assert.match(schema, /create policy "diary owner reads own diaries"[\s\S]*?for select to authenticated using \(user_id = auth\.uid\(\)\)/);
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
  assert.match(feedback, /if \(!supabaseUrl \|\| !anonKey \|\| !serviceRoleKey \|\| !resendKey/);
  assert.match(feedback, /runAiModeration\(content\)/);
  assert.match(feedback, /moderationOutcome\.status !== "approved"/);
  assert.doesNotMatch(feedback, /OPENAI_API_KEY|api\.openai\.com\/v1\/moderations/);
  assert.match(feedback, /所有已配置的免费 AI 审核服务暂时不可用/);
  assert.match(schema, /grant execute on function public\.reserve_feedback_submission\(uuid, text, text, text\) to service_role/);
});


test("private photo URL refresh rejects cross-origin, insecure, credentialed, and wrong-bucket URLs", () => {
  const refreshHandler = app.slice(app.indexOf('img.addEventListener("error"'), app.indexOf('photos.append(img)'));
  assert.match(refreshHandler, /refreshedUrl\.protocol === "https:"/);
  assert.match(refreshHandler, /refreshedUrl\.origin === configuredOrigin/);
  assert.match(refreshHandler, /!refreshedUrl\.username && !refreshedUrl\.password/);
  assert.match(refreshHandler, /!refreshedUrl\.hash/);
  assert.match(refreshHandler, /expectedPhotoPath/);
  assert.match(refreshHandler, /expectedPhotoPath/);
  assert.match(refreshHandler, /decodeURIComponent\(refreshedUrl\.pathname\) === expectedPhotoPath/);
  assert.doesNotMatch(refreshHandler, /refreshedUrl\.pathname\.startsWith/);
  assert.match(refreshHandler, /setAttribute\("aria-busy", "true"\)/);
  assert.match(refreshHandler, /removeAttribute\("aria-busy"\)/);
  assert.match(refreshHandler, /照片暂时无法加载，请重新打开日记重试/);
});

test("browser bundle never contains the Supabase service-role secret", () => {
  assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);
  assert.match(app, /VITE_SUPABASE_ANON_KEY/);
});

test("public square is backed by a view that filters private diaries", () => {
  assert.match(schema, /create or replace view public\.public_diaries[\s\S]*?where d\.visibility = 'public'/);
  assert.match(schema, /security_invoker\s*=\s*false/i, "public_diaries must use its owner only for the explicitly public projection");
  assert.match(schema, /create policy "diary owner reads own diaries"[\s\S]*?for select to authenticated using \(user_id = auth\.uid\(\)\)/);
  assert.match(schema, /revoke all on public\.public_profile_names from public, anon, authenticated/i);
  assert.match(schema, /create table if not exists public\.public_profile_names/);
  assert.match(schema, /alter table public\.public_profile_names enable row level security/);
  assert.match(schema, /revoke all on public\.public_profile_names from public, anon, authenticated/i);
  assert.doesNotMatch(schema, /grant select on public\.public_profile_names to anon, authenticated/i);
  assert.match(schema, /grant select on public\.diaries to authenticated/);
  assert.match(schema, /revoke all on public\.diaries from public, anon/i);
  assert.match(schema, /left join public\.public_profile_names p on p\.user_id = d\.user_id/);
  assert.doesNotMatch(schema, /left join public\.user_profiles p on p\.user_id = d\.user_id/, "public square must not expose private profile columns");
  assert.match(app, /from\("public_diaries"\)/);
  const viewStart = schema.indexOf("create or replace view public.public_diaries");
  const viewEndMarker = "where d.visibility = 'public';";
  const viewEnd = schema.indexOf(viewEndMarker, viewStart);
  assert.ok(viewStart >= 0 && viewEnd > viewStart, "public_diaries view definition must be present");
  const viewDefinition = schema.slice(viewStart, viewEnd + viewEndMarker.length);
  const projectionStart = viewDefinition.indexOf("as") + 2;
  const projectionEnd = viewDefinition.indexOf("from public.diaries");
  const viewProjection = viewDefinition.slice(projectionStart, projectionEnd);
  assert.ok(!viewProjection.includes("d.user_id"), "public diary projection must not disclose internal account UUIDs");
  assert.ok(viewDefinition.includes("left join public.public_profile_names p on p.user_id = d.user_id"));
  assert.ok(app.includes('.from("public_diaries")\n      .select("id,title,body,tags,photo_paths,created_at,author_name")'));
  assert.ok(!app.includes('.from("public_diaries")\n      .select("id,user_id'));
  assert.ok(publicDiaryViewMigration.includes("drop view if exists public.public_diaries"));
  assert.ok(publicDiaryViewMigration.includes('drop policy if exists "owners and public diary readers view photos" on storage.objects'));
  assert.ok(publicDiaryViewMigration.includes('drop policy if exists "authenticated users comment on public diaries" on public.diary_comments'));
  assert.ok(publicDiaryViewMigration.includes('drop policy if exists "users create reports for public diaries" on public.content_reports'));
  assert.ok(publicDiaryViewMigration.includes("security_invoker = false"));
  const migrationSelectStart = publicDiaryViewMigration.indexOf("as\nselect");
  const migrationSelectEnd = publicDiaryViewMigration.indexOf("from public.diaries");
  assert.ok(migrationSelectStart >= 0 && migrationSelectEnd > migrationSelectStart);
  assert.ok(!publicDiaryViewMigration.slice(migrationSelectStart, migrationSelectEnd).includes("d.user_id"));
});

test("public table access migration revokes raw UUID-bearing reads before rebuilding safe views", () => {
  assert.match(publicTableAccessMigration, /revoke all on public\.public_profile_names from public, anon, authenticated/i);
  assert.match(publicTableAccessMigration, /revoke all on public\.diaries from public, anon/i);
  assert.match(publicTableAccessMigration, /create policy "diary owner reads own diaries"[\s\S]*?for select to authenticated using \(user_id = auth\.uid\(\)\)/i);
  assert.match(publicTableAccessMigration, /revoke all on public\.diary_comments from public, anon, authenticated/i);
  assert.match(publicTableAccessMigration, /create view public\.public_diaries[\s\S]*?security_invoker = false[\s\S]*?where d\.visibility = 'public'/i);
  assert.match(publicTableAccessMigration, /create view public\.public_diary_comments[\s\S]*?security_invoker = false[\s\S]*?where d\.visibility = 'public'/i);
  const dropViewAt = publicTableAccessMigration.indexOf("drop view if exists public.public_diaries");
  for (const dependency of [
    'drop policy if exists "owners and public diary readers view photos"',
    'drop policy if exists "authenticated users comment on public diaries"',
    'drop policy if exists "users create reports for public diaries"'
  ]) assert.ok(publicTableAccessMigration.indexOf(dependency) >= 0 && publicTableAccessMigration.indexOf(dependency) < dropViewAt);
});

test("PWA manifest resolves correctly after Vite moves it into the assets directory", () => {
  assert.equal(manifest.id, "../");
  assert.equal(manifest.start_url, "../");
  assert.equal(manifest.scope, "../");
  assert.deepEqual(manifest.icons.map(icon => icon.sizes).sort(), ["192x192", "512x512"]);
  assert.ok(manifest.icons.every(icon => icon.src.startsWith("../icons/")));
});

test("failed diary writes clean up newly uploaded photo objects", () => {
  assert.match(app, /if \(paths\.length\) \{[\s\S]*?client\.storage\.from\("diary-photos"\)\.remove\(paths\)/);
  assert.match(app, /if \(newPhotoPaths\.length\) \{[\s\S]*?client\.storage\.from\("diary-photos"\)\.remove\(newPhotoPaths\)/);
});

test("safe-area insets protect the app header, main content, navigation, and auth screen", () => {
  assert.match(css, /padding-top: calc\(10px \+ env\(safe-area-inset-top, 0px\)\)/);
  assert.match(css, /\.view-root \{[\s\S]*?env\(safe-area-inset-right, 0px\)[\s\S]*?env\(safe-area-inset-left, 0px\)/);
  assert.match(css, /\.bottom-nav \{[\s\S]*?env\(safe-area-inset-bottom, 0px\)/);
  assert.match(css, /\.auth-screen \{[\s\S]*?env\(safe-area-inset-top, 0px\)[\s\S]*?env\(safe-area-inset-bottom, 0px\)/);
});

test("liquid-glass surfaces target elements present in the rendered app shell", () => {
  assert.match(html, /class="app-header"/);
  assert.match(html, /class="bottom-nav"/);
  assert.match(html, /class="nav-item/);
  assert.match(html, /class="panel"/);
  assert.match(html, /class="entry-list"/);
  assert.match(css, /\.app-header,[\s\S]*?\.bottom-nav/);
  assert.match(css, /\.nav-item\.active::before/);
  assert.match(css, /\.panel,[\s\S]*?\.auth-card/);
  assert.match(css, /\.entry-card/);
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

test("registration requires a display name and explicit policy consent", () => {
  assert.match(app, /if \(!\$\("#accept-terms"\)\.checked\)/);
  assert.match(app, /const displayName = \$\("#display-name"\)\.value\.trim\(\)/);
  assert.match(app, /options: \{ data: \{ display_name: displayName \} \}/);
  assert.match(html, /隐私政策/);
  assert.match(html, /社区规范/);
});

test("login failure auditing sends only the email identifier and never the password", () => {
  assert.match(app, /client\.functions\.invoke\("record-login-failure", \{ body: \{ email \} \}\)/);
  assert.doesNotMatch(app, /record-login-failure[^\n]*(?:password|token)/i);
  assert.match(schema, /grant execute on function public\.record_login_failure\(text\) to service_role/);
  assert.match(schema, /revoke all on function public\.record_login_failure\(text\) from public, anon, authenticated/);
});

test("primary navigation exposes exactly one active page to assistive technology", () => {
  assert.match(html, /<button class="nav-item active" data-view="square"[^>]*aria-current="page"/);
  assert.match(app, /const selected = button\.dataset\.view === name;[\s\S]*?if \(selected\) button\.setAttribute\("aria-current", "page"\);[\s\S]*?else button\.removeAttribute\("aria-current"\)/);
});

test("guest mode hides all restricted navigation and guards data mutations", () => {
  assert.match(app, /const restricted = \["messages", "write", "feedback", "me"\]/);
  assert.match(app, /if \(isGuest && name !== "square"\) return/);
  assert.match(app, /if \(!client \|\| !currentUser \|\| isGuest\) return/);
  assert.match(app, /if \(!client \|\| !currentUser \|\| isGuest\) return;[\s\S]*?submit-feedback/);
  assert.match(app, /退出游客模式并登录/);
});

test("content reports cannot target the reporter's own diary and are unique per diary", () => {
  const migration = readFileSync(new URL("../../supabase/migrations/202612080002_harden_content_reports.sql", import.meta.url), "utf8");
  assert.match(migration, /d\.user_id <> auth\.uid\(\)/);
  assert.match(migration, /unique index if not exists content_reports_one_per_reporter_diary_idx/);
  assert.match(migration, /char_length\(btrim\(reason\)\) between 1 and 1000/);
});

test("friend request transitions preserve participants and require the recipient", () => {
  const migration = readFileSync(new URL("../../supabase/migrations/202612080001_harden_friend_requests.sql", import.meta.url), "utf8");
  assert.match(migration, /new\.sender_id is distinct from old\.sender_id/);
  assert.match(migration, /new\.receiver_id is distinct from old\.receiver_id/);
  assert.match(migration, /auth\.uid\(\) is distinct from old\.receiver_id/);
  assert.match(migration, /new\.status not in \('accepted', 'declined'\)/);
});

test("admin report status changes are checked server-side and written to an audit log", () => {
  assert.match(schema, /if auth\.uid\(\) is null or not public\.is_current_user_admin\(\) then/);
  assert.match(schema, /insert into public\.admin_action_logs\(admin_user_id, action, target_type, target_id, details\)/);
  assert.match(schema, /revoke all on function public\.admin_update_report_status\(uuid, text\) from public, anon/);
});


test("every SECURITY DEFINER function pins search_path and revokes default public execution", () => {
  const functions = [...schema.matchAll(
    /create or replace function public\.([a-z0-9_]+)\(([^)]*)\)([\s\S]*?)\bas\s+(\$[a-z0-9_]*\$)([\s\S]*?)\4\s*;/gi
  )];
  const privileged = functions.filter(([, , , header]) => /security definer/i.test(header));

  assert.equal(functions.length, 12, "expected to inspect every SQL function definition");
  assert.equal(privileged.length, 9, "expected all nine SECURITY DEFINER functions to be audited");
  for (const [, name, , header] of privileged) {
    assert.match(header, /set search_path\s*=\s*''/i, name + " must pin an empty search_path");
    assert.match(
      schema,
      new RegExp("revoke all on function public\\." + name + "\\(", "i"),
      name + " must revoke PostgreSQL's default PUBLIC execute privilege"
    );
  }
});

test("every public application table enables row-level security", () => {
  const tables = [...schema.matchAll(/create table if not exists public\.([a-z0-9_]+)/gi)]
    .map(([, name]) => name);
  assert.ok(tables.length >= 9, "expected all application tables to be covered");
  for (const name of tables) {
    assert.match(
      schema,
      new RegExp("alter table public\\." + name + " enable row level security", "i"),
      name + " must enable RLS"
    );
  }
});

test("feedback records are inaccessible to browser roles and use private photo storage", () => {
  assert.match(schema, /revoke all on public\.feedback_submissions from public, anon, authenticated/i);
  assert.match(schema, /grant select, insert, update on public\.feedback_submissions to service_role/i);
  assert.match(schema, /values \('diary-photos', 'diary-photos', false,/);
  assert.match(schema, /storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);
  assert.match(schema, /from public\.public_diaries d[\s\S]*?name = any\(d\.photo_paths\)/);
});

test("signed photo URLs have a short five-minute bearer-link exposure window", () => {
  assert.match(app, /PHOTO_SIGNED_URL_TTL_SECONDS = 300/);
  assert.match(app, /createSignedUrl\(path, PHOTO_SIGNED_URL_TTL_SECONDS\)/);
  assert.match(app, /Signed Storage URLs are bearer links and cannot be revoked individually/);
  assert.doesNotMatch(app, /createSignedUrl\(path, 3600\)/);
});

test("developer preview bypass is build-flagged and supports local diary CRUD without Supabase", () => {
  assert.match(app, /import\.meta\.env\.VITE_DEVELOPER_PREVIEW === "true"/);
  assert.match(app, /if \(developerPreview\) \{[\s\S]*?openApp\(false\)/);
  assert.match(app, /localStorage\.getItem\(LOCAL_DIARIES_KEY\)/);
  assert.match(app, /localStorage\.setItem\(LOCAL_DIARIES_KEY/);
  assert.match(app, /if \(developerPreview\) \{[\s\S]*?localDiaries\.filter\(item => item\.id !== entry\.id\)/);
  assert.match(app, /本地测试日记已保存/);
});


test("Android WebView is laid out inside a native safe-area container below system bars and display cutouts", () => {
  assert.match(androidActivity, /WindowCompat\.setDecorFitsSystemWindows\(window, false\)/);
  assert.match(androidActivity, /val contentRoot = android\.widget\.FrameLayout\(this\)/);
  assert.match(androidActivity, /contentRoot\.addView\([\s\S]*?webView[\s\S]*?MATCH_PARENT/);
  assert.match(androidActivity, /WindowInsetsCompat\.Type\.systemBars\(\) or WindowInsetsCompat\.Type\.displayCutout\(\)/);
  assert.match(androidActivity, /ViewCompat\.setOnApplyWindowInsetsListener\(contentRoot\)/);
  assert.match(androidActivity, /view\.setPadding\(safeInsets\.left, safeInsets\.top, safeInsets\.right, safeInsets\.bottom\)/);
  assert.match(androidActivity, /setContentView\(contentRoot\)/);
  assert.match(androidActivity, /ViewCompat\.requestApplyInsets\(contentRoot\)/);
  assert.doesNotMatch(androidActivity, /setOnApplyWindowInsetsListener\(webView\)/);
});

test("PWA layout accounts for iPhone safe areas and dynamic viewport sizing", () => {
  assert.match(html, /name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/);
  assert.match(css, /padding-top: calc\(10px \+ env\(safe-area-inset-top, 0px\)\)/);
  assert.match(css, /padding-bottom: env\(safe-area-inset-bottom, 0px\)/);
  assert.match(css, /100dvh/);
});

test("public diary comments use an invoker view, rate limits, and owner-aware soft deletion", () => {
  const migration = readFileSync(new URL("../../supabase/migrations/202612100001_public_diary_comments.sql", import.meta.url), "utf8");
  assert.match(migration, /alter table public\.diary_comments enable row level security/i);
  assert.match(migration, /revoke all on public\.diary_comments from public, anon, authenticated/i);
  assert.doesNotMatch(migration, /grant select on public\.diary_comments to anon, authenticated/i);
  assert.doesNotMatch(migration, /create policy "read comments on public diaries"/i);
  assert.match(migration, /for insert to authenticated[\s\S]*?user_id = auth\.uid\(\)[\s\S]*?from public\.public_diaries d/i);
  assert.match(migration, /recent_count >= 10/);
  assert.match(migration, /security definer[\s\S]*?set search_path = ''[\s\S]*?auth\.uid\(\)/i);
  assert.match(migration, /create or replace view public\.public_diary_comments[\s\S]*?security_invoker = false/i);
  assert.match(migration, /left join public\.public_profile_names p/);
  assert.match(migration, /create policy "authors or diary owners soft delete comments"[\s\S]*?d\.user_id = auth\.uid\(\)/i);
  assert.match(app, /client\.from\("public_diary_comments"\)/);
  assert.match(app, /client\.from\("diary_comments"\)\s*\.update\(\{ deleted_at:/);
  assert.match(app, /client\.from\("diary_comments"\)\.insert/);
  assert.match(app, /parent_comment_id: replyTo/);
  assert.match(app, /localComments\.push/);
  assert.match(app, /if \(!currentUser \|\| isGuest\)/);
});

test("comment reply styles are parsed without a literal escaped newline", () => {
  assert.doesNotMatch(css, /\\n/);
  assert.match(css, /\.comment-row\.comment-reply\{[^}]*margin-left/);
});

test("production PWA workflow runs on the Android development branch without preview mode", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/build-web.yml", import.meta.url), "utf8");
  assert.match(workflow, /branches:\s*\[[^\]]*feature\/android-developer-test-apk/);
  assert.doesNotMatch(workflow, /VITE_DEVELOPER_PREVIEW/);
});

test("developer preview never initializes or calls the production Supabase client", () => {
  assert.match(app, /const developerPreview = import\.meta\.env\.VITE_DEVELOPER_PREVIEW === "true";[\s\S]*?const client = configured && !developerPreview/);
  assert.match(app, /async function loadAdminPanel\(\)\s*\{\s*if \(developerPreview\)/);
  assert.match(app, /if \(!mine && currentUser && !isGuest && !developerPreview\)/);
  assert.match(app, /if \(client && !developerPreview\) \{\s*try \{\s*const \{ error \} = await client\.auth\.signOut\(\);\s*if \(error\) throw error;/);
  assert.match(app, /catch \(error\) \{\s*const message = "退出登录失败，请检查网络后重试。";[\s\S]*?return;/);
  assert.match(app, /catch \\(error\\) \\{\\s*const message = "退出登录失败，请检查网络后重试。";[\\s\\S]*?return;/);
});

test("friend requests reject existing friendships and pending requests in either direction", () => {
  const friendMigration = readFileSync(new URL("../../supabase/migrations/202612080001_harden_friend_requests.sql", import.meta.url), "utf8");
  assert.match(schema, /revoke insert on public\.friend_requests from public, anon, authenticated/);
  assert.match(schema, /hashtextextended\(\s*'friend-request:'/);
  assert.match(schema, /from public\.friendships f[\s\S]*?f\.user_low = least\(auth\.uid\(\), target_id\)/);
  assert.match(friendMigration, /revoke insert on public\.friend_requests from public, anon, authenticated/);
  assert.match(friendMigration, /fr\.sender_id = target_id and fr\.receiver_id = auth\.uid\(\)/);
  assert.match(friendMigration, /Users are already friends/);
});


test("AI moderation uses a configurable free-only provider pool and fails closed", () => {
  assert.match(moderationModule, /entry\.freeOnly !== true/);
  assert.match(moderationModule, /anthropic-messages/);
  assert.match(moderationModule, /gemini-generate-content/);
  assert.match(moderationModule, /sexual_content/);
  assert.match(moderationModule, /pornography or explicit sexual content/);
  assert.match(moderationModule, /AI_MODERATION_PROVIDERS/);
  assert.match(moderationModule, /AI_MODERATION_KEY_/);
  assert.match(moderationModule, /endpoint\.protocol !== "https:"/);
  assert.match(moderationModule, /confidence >= 0\.85/);
  assert.match(moderationModule, /status: "unavailable"/);
  assert.match(moderationModule, /setTimeout\(\(\) => controller\.abort\(\), 8000\)/);
});

test("AI moderation fails over after a provider error and accepts only high-confidence allow", async () => {
  const providers = [
    { id: "provider_one", endpoint: "https://one.example/v1/chat/completions", model: "free-model-a", apiKeyEnv: "AI_MODERATION_KEY_ONE", freeOnly: true },
    { id: "provider_two", endpoint: "https://two.example/v1/chat/completions", model: "free-model-b", apiKeyEnv: "AI_MODERATION_KEY_TWO", freeOnly: true }
  ];
  const calls = [];
  const outcome = await runAiModeration("A normal product suggestion", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify(providers),
      AI_MODERATION_KEY_ONE: "key-one",
      AI_MODERATION_KEY_TWO: "key-two"
    })[name],
    fetcher: async (url) => {
      calls.push(url);
      if (calls.length === 1) return new Response("rate limited", { status: 429 });
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ decision: "allow", confidence: 0.96, categories: [] }) } }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
  });
  assert.equal(outcome.status, "approved");
  assert.equal(outcome.result.provider, "provider_two");
  assert.deepEqual(outcome.result.attempted, ["provider_one", "provider_two"]);
  assert.equal(calls.length, 2);
});

test("AI moderation rejects unsafe feedback and never calls later providers after a rejection", async () => {
  const providers = [
    { id: "first", endpoint: "https://one.example/v1/chat/completions", model: "free-a", apiKeyEnv: "AI_MODERATION_KEY_ONE", freeOnly: true },
    { id: "second", endpoint: "https://two.example/v1/chat/completions", model: "free-b", apiKeyEnv: "AI_MODERATION_KEY_TWO", freeOnly: true }
  ];
  let calls = 0;
  const outcome = await runAiModeration("Threatening content", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify(providers),
      AI_MODERATION_KEY_ONE: "key-one",
      AI_MODERATION_KEY_TWO: "key-two"
    })[name],
    fetcher: async () => {
      calls += 1;
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ decision: "reject", confidence: 0.99, categories: ["violence"] }) } }]
      }), { status: 200 });
    }
  });
  assert.equal(outcome.status, "rejected");
  assert.equal(outcome.result.provider, "first");
  assert.equal(calls, 1);
});

test("AI moderation skips paid or invalid providers and does not approve uncertain output", async () => {
  const providers = [
    { id: "paid", endpoint: "https://paid.example/v1/chat/completions", model: "model", apiKeyEnv: "AI_MODERATION_KEY_PAID", freeOnly: false },
    { id: "insecure", endpoint: "http://bad.example/v1/chat/completions", model: "model", apiKeyEnv: "AI_MODERATION_KEY_BAD", freeOnly: true },
    { id: "uncertain", endpoint: "https://ok.example/v1/chat/completions", model: "model", apiKeyEnv: "AI_MODERATION_KEY_OK", freeOnly: true }
  ];
  let calls = 0;
  const outcome = await runAiModeration("Ambiguous content", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify(providers),
      AI_MODERATION_KEY_PAID: "paid-key",
      AI_MODERATION_KEY_BAD: "bad-key",
      AI_MODERATION_KEY_OK: "ok-key"
    })[name],
    fetcher: async () => {
      calls += 1;
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ decision: "uncertain", confidence: 0.5, categories: [] }) } }]
      }), { status: 200 });
    }
  });
  assert.equal(outcome.status, "unavailable");
  assert.deepEqual(outcome.result.attempted, ["uncertain"]);
  assert.equal(calls, 1);
});


test("AI moderation supports Anthropic Messages protocol without exposing keys in request bodies", async () => {
  const outcome = await runAiModeration("A safe feedback note", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify([{
        id: "anthropic",
        protocol: "anthropic-messages",
        endpoint: "https://api.anthropic.com/v1/messages",
        model: "free-tier-model",
        apiKeyEnv: "AI_MODERATION_KEY_ANTHROPIC",
        freeOnly: true
      }]),
      AI_MODERATION_KEY_ANTHROPIC: "secret-key"
    })[name],
    fetcher: async (_url, options) => {
      const body = JSON.parse(options.body);
      assert.equal(options.headers["x-api-key"], "secret-key");
      assert.equal(body.model, "free-tier-model");
      assert.ok(body.system);
      assert.doesNotMatch(options.body, /secret-key/);
      return new Response(JSON.stringify({
        content: [{ type: "text", text: JSON.stringify({ decision: "allow", confidence: 0.93, categories: [] }) }]
      }), { status: 200 });
    }
  });
  assert.equal(outcome.status, "approved");
  assert.equal(outcome.result.provider, "anthropic");
});

test("AI moderation supports Gemini generateContent protocol", async () => {
  const outcome = await runAiModeration("A safe feedback note", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify([{
        id: "gemini",
        protocol: "gemini-generate-content",
        endpoint: "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash:generateContent",
        model: "gemini-flash",
        apiKeyEnv: "AI_MODERATION_KEY_GEMINI",
        freeOnly: true
      }]),
      AI_MODERATION_KEY_GEMINI: "gemini-secret"
    })[name],
    fetcher: async (_url, options) => {
      const body = JSON.parse(options.body);
      assert.equal(options.headers["x-goog-api-key"], "gemini-secret");
      assert.ok(body.systemInstruction);
      assert.equal(body.generationConfig.responseMimeType, "application/json");
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ decision: "allow", confidence: 0.94, categories: [] }) }] } }]
      }), { status: 200 });
    }
  });
  assert.equal(outcome.status, "approved");
  assert.equal(outcome.result.provider, "gemini");
});


test("AI moderation does not let a later provider override a prior safety signal", async () => {
  const providers = [
    { id: "flagged", endpoint: "https://one.example/v1/chat/completions", model: "free-a", apiKeyEnv: "AI_MODERATION_KEY_ONE", freeOnly: true },
    { id: "clean", endpoint: "https://two.example/v1/chat/completions", model: "free-b", apiKeyEnv: "AI_MODERATION_KEY_TWO", freeOnly: true }
  ];
  let calls = 0;
  const outcome = await runAiModeration("Potentially unsafe feedback", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify(providers),
      AI_MODERATION_KEY_ONE: "key-one",
      AI_MODERATION_KEY_TWO: "key-two"
    })[name],
    fetcher: async () => {
      calls += 1;
      const result = calls === 1
        ? { decision: "allow", confidence: 0.99, categories: ["harassment"] }
        : { decision: "allow", confidence: 0.99, categories: [] };
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify(result) } }]
      }), { status: 200 });
    }
  });
  assert.equal(outcome.status, "unavailable");
  assert.equal(calls, 2);
});



test("AI moderation sends only the user-submitted feedback text to providers", async () => {
  let submittedText;
  const outcome = await runAiModeration("Only this feedback body", {
    envReader: (name) => ({
      AI_MODERATION_PROVIDERS: JSON.stringify([{
        id: "privacy-check",
        endpoint: "https://one.example/v1/chat/completions",
        model: "free-model",
        apiKeyEnv: "AI_MODERATION_KEY_PRIVACY",
        freeOnly: true
      }]),
      AI_MODERATION_KEY_PRIVACY: "key"
    })[name],
    fetcher: async (_url, options) => {
      const body = JSON.parse(options.body);
      submittedText = JSON.parse(body.messages[1].content);
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ decision: "allow", confidence: 0.95, categories: [] }) } }]
      }), { status: 200 });
    }
  });
  assert.equal(outcome.status, "approved");
  assert.deepEqual(submittedText, { feedback: "Only this feedback body" });
});


test("direct diary table reads are restricted to the owner; public access uses the safe view", () => {
  assert.ok(schema.includes('create policy "diary owner reads own diaries" on public.diaries'));
  assert.ok(schema.includes("for select to authenticated using (user_id = auth.uid());"));
  assert.ok(schema.includes("grant select on public.public_diaries to anon, authenticated;"));
  assert.ok(!schema.includes("grant select on public.diaries to anon, authenticated;"));
  assert.ok(schema.includes('create policy "authenticated user creates own diary" on public.diaries'));
  assert.ok(schema.includes("for insert to authenticated with check (user_id = auth.uid());"));
  assert.ok(schema.includes('create policy "owner updates own diary" on public.diaries'));
  assert.ok(schema.includes("for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());"));
  assert.ok(schema.includes('create policy "owner deletes own diary" on public.diaries'));
  assert.ok(schema.includes("for delete to authenticated using (user_id = auth.uid());"));
});

test("private photo objects are never public and public reads require a public diary reference", () => {
  assert.ok(schema.includes("values ('diary-photos', 'diary-photos', false,"));
  assert.ok(schema.includes('create policy "owners and public diary readers view photos" on storage.objects'));
  assert.ok(schema.includes("for select to anon, authenticated using ("));
  assert.ok(schema.includes("from public.public_diaries d"));
  assert.ok(schema.includes("name = any(d.photo_paths)"));
  assert.ok(schema.includes('create policy "users upload photos to own folder" on storage.objects'));
  assert.ok(schema.includes("for insert to authenticated with check ("));
  assert.ok(schema.includes('create policy "owners delete own photos" on storage.objects'));
  assert.ok(schema.includes("for delete to authenticated using ("));
  assert.ok(schema.includes("cardinality(new.photo_paths) > 6"));
  assert.ok(schema.includes("split_part(photo_path, '/', 1) <> new.user_id::text"));
  assert.ok(schema.includes("split_part(photo_path, '/', 2) <> new.id::text"));
});

test("signed photo URLs are created only after Storage RLS authorizes the requesting account", () => {
  assert.ok(app.includes("const PHOTO_SIGNED_URL_TTL_SECONDS = 300;"));
  assert.ok(app.includes('client.storage.from("diary-photos").createSignedUrl(path, PHOTO_SIGNED_URL_TTL_SECONDS)'));
  assert.ok(app.includes("urls.push(data?.signedUrl || null);"));
});

test("expired signed photo URLs refresh once using the matching private object path", () => {
  assert.match(app, /entry\.photo_urls\.forEach\(\(url, index\) => \{/);
  assert.match(app, /const path = entry\.photo_paths\?\.\[index\]/);
  assert.match(app, /img\.dataset\.urlRefreshAttempted === "true"/);
  assert.match(app, /createSignedUrl\(path, PHOTO_SIGNED_URL_TTL_SECONDS\)[\s\S]*?refreshedUrl\.origin === configuredOrigin[\s\S]*?img\.src = refreshedUrl\.href/);
  assert.match(app, /refreshedUrl\.protocol === "https:"/);
  assert.match(app, /\}, \{ once: true \}\)/);
  assert.match(app, /if \(developerPreview \|\| !client \|\| !path/);
});


test("liquid-glass navigation uses translucent blur with a readable fallback", () => {
  assert.match(css, /backdrop-filter: blur\(24px\) saturate\(1\.55\)/);
  assert.match(css, /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
  assert.match(css, /\.nav-item\.active::before/);
  assert.match(css, /\.bottom-nav[\s\S]*?isolation: isolate/);
});

test("motion uses transform and opacity transitions and respects reduced-motion preferences", () => {
  assert.match(css, /@keyframes view-arrive/);
  assert.match(css, /translate3d\(0,10px,0\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.view \{ animation: none; \}/);
});

test("interactive surfaces provide touch feedback and visible keyboard focus", () => {
  assert.match(css, /\.primary-button:active/);
  assert.match(css, /\.nav-item:active/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /-webkit-tap-highlight-color: transparent/);
});


test("Android requests the highest supported display refresh rate capped at 120Hz", () => {
  assert.match(androidActivity, /requestHighRefreshRateIfSupported\(\)/);
  assert.match(androidActivity, /display\.supportedModes/);
  assert.match(androidActivity, /filter \{ it <= 120f \}/);
  assert.match(androidActivity, /preferredRefreshRate = preferredRate/);
  assert.match(androidActivity, /This is a preference only/);
});


test("sakura theme uses subtle falling petals and respects reduced-motion preferences", () => {
  assert.ok(css.includes("body::before,"));
  assert.ok(css.includes("body::after {"));
  assert.ok(css.includes("@keyframes sakura-petal-drift"));
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?display: none;[\s\S]*?animation: none;/);
  assert.ok(css.includes("--paper: #fff7fa;"));
});

test("primary navigation and key controls meet a 44px touch-target minimum", () => {
  const touchRule = css.slice(css.lastIndexOf(".tab,"));
  assert.ok(touchRule.startsWith(".tab,"));
  assert.ok(touchRule.includes("min-height: 44px;"));
});

 
test("My page exposes a dedicated settings page without adding a sixth bottom-nav item", () => {
  assert.ok(html.includes('id="settings-open"'));
  assert.ok(html.includes('id="settings-view" class="view hidden"'));
  assert.ok(html.includes('id="settings-back"'));
  assert.equal((html.match(/class="nav-item/g) || []).length, 5);
});

test("settings are local preferences and do not alter existing diaries or server account records", () => {
  assert.ok(app.includes('const SETTINGS_KEY = "juvyndiary.preferences.v1"'));
  assert.ok(app.includes('localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings))'));
  assert.ok(app.includes("function applyDefaultDiaryVisibility()"));
  assert.ok(html.includes("此选项只影响之后新建日记的默认值"));
  assert.ok(html.includes("偏好会在更改后立即保存在当前设备"));
  assert.ok(html.includes("推送通知</span><span class=\"soft-pill\">暂未接入"));
});

test("settings support larger text and reduced motion", () => {
  assert.ok(app.includes("settings-large-text"));
  assert.ok(app.includes("settings-reduced-motion"));
  assert.ok(css.includes("body.settings-large-text"));
  assert.ok(css.includes("body.settings-reduced-motion *"));
  assert.ok(html.includes('id="settings-font-size"'));
  assert.ok(html.includes('id="settings-reduce-motion"'));
});


test("bottom navigation uses a compact soft Liquid Glass capsule, sliding state and safe areas", () => {
  const glassStart = css.lastIndexOf("/* Compact, softly rounded translucent Sakura dock");
  assert.notEqual(glassStart, -1);
  const glass = css.slice(glassStart);
  assert.ok(glass.includes("background: rgba(250,244,248,.58)"));
  assert.ok(glass.includes("height: 54px;"));
  assert.ok(glass.includes("border-radius: 28px;"));
  assert.ok(css.includes("bottom: calc(10px + env(safe-area-inset-bottom, 0px))"));
  assert.ok(glass.includes(".nav-indicator"));
  assert.ok(glass.includes("transition:transform .46s cubic-bezier"));
  assert.ok(glass.includes("prefers-reduced-motion"));
  assert.ok(glass.includes("left: 50%;"));
  assert.ok(css.includes("backdrop-filter: blur(26px) saturate(1.65)"));
  assert.ok(css.includes("padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px))"));
});

test("display settings expose four persisted floating-effect density levels", () => {
  assert.ok(html.includes('id="settings-particle-density"'));
  for (const value of ["none", "few", "moderate", "many"]) assert.ok(html.includes('value="' + value + '"'));
  assert.ok(app.includes('particleDensity: ["none", "few", "moderate", "many"].includes(saved.particleDensity)'));
  assert.ok(app.includes('$("#settings-particle-density").value = userSettings.particleDensity'));
  assert.ok(app.includes("--particle-before-shadows"));
  assert.ok(app.includes("--particle-after-shadows"));
  assert.ok(css.includes("box-shadow: var(--particle-before-shadows, none)"));
  assert.ok(css.includes("box-shadow: var(--particle-after-shadows, none)"));
});

test("settings expose a persisted 30/60/120 FPS motion preference with device-limit disclosure", () => {
  assert.ok(html.includes('id="settings-frame-rate"'));
  assert.ok(html.includes('value="30"'));
  assert.ok(html.includes('value="60"'));
  assert.ok(html.includes('value="120"'));
  assert.ok(app.includes('frameRate: ["30", "60", "120"].includes(String(saved.frameRate))'));
  assert.ok(app.includes('$("#settings-frame-rate").value = userSettings.frameRate'));
  assert.ok(app.includes('$("#settings-frame-rate").value === "120"') === false);
  assert.ok(app.includes('--petal-before-steps'));
  assert.ok(html.includes("实际显示效果受浏览器与屏幕刷新率限制"));
});

test("settings layout wraps safely and Sakura theme uses a clear pink palette with visible petals", () => {
  assert.match(css, /\.settings-heading\s*\{[\s\S]*?flex-wrap:\s*wrap/);
  assert.match(css, /--paper:\s*#fff5f9/);
  assert.match(css, /--accent:\s*#d47fa2/);
  assert.match(css, /body::before\s*\{[\s\S]*?opacity:\s*\.58/);
  assert.match(css, /steps\(var\(--petal-before-steps\), end\)/);
});


test("settings are restored on startup and saved immediately whenever a preference changes", () => {
  assert.ok(app.includes('const DEFAULT_SETTINGS = { fontSize: "normal", defaultVisibility: "private", reduceMotion: false, frameRate: "60", particleDensity: "moderate", language: "zh-CN" }'));
  assert.ok(app.includes('control.addEventListener("change", saveUserSettings)'));
  assert.ok(app.includes('localStorage.setItem(SETTINGS_KEY, JSON.stringify(userSettings))'));
  assert.match(app, /^\s*loadUserSettings\(\);\s*$/m);
  assert.ok(html.includes('id="settings-language"'));
  assert.ok(html.includes('value="zh-CN">简体中文'));
  assert.ok(html.includes('value="ja">日本語'));
  assert.ok(html.includes('value="en">English'));
  assert.ok(html.includes('value="zh-TW">繁體中文'));
  assert.ok(html.includes("Juvynz天天开心 安乐无忧"));
});

test("settings toggle layout keeps text flexible and the checkbox fixed at the right", () => {
  assert.match(css, /\.settings-toggle\s*\{[\s\S]*?flex-wrap:\s*nowrap/);
  assert.match(css, /\.settings-toggle > span\s*\{[\s\S]*?min-width:\s*0/);
  assert.match(css, /\.settings-toggle input\s*\{[\s\S]*?flex:\s*0 0 22px/);
});

test("bottom navigation is compact, rounded and restores the earlier soft glass color", () => {
  const finalDock = css.slice(css.lastIndexOf("/* Compact, softly rounded translucent Sakura dock"));
  assert.match(finalDock, /height:\s*54px/);
  assert.match(finalDock, /border-radius:\s*28px/);
  assert.match(finalDock, /background:\s*rgba\(250,244,248,\.58\)/);
  assert.match(finalDock, /\.nav-item\.active,\.nav-item\.active span,\.nav-item\.active small/);
});


test("main pages share full-bleed seasonal scenery without framed banner elements", () => {
  assert.ok(!html.includes('class="japan-scene'));
  assert.match(css, /#seasonal-landscape\s*\{/);
  for (const season of ["summer", "autumn", "winter"]) assert.ok(css.includes(`body[data-season="${season}"] #seasonal-landscape`));
  assert.ok(css.includes("radial-gradient"));
  assert.ok(css.includes("linear-gradient"));
});

test("Easter egg is a separate subview opened only by its settings entry", () => {
  assert.ok(html.includes('id="settings-easter-egg-open"'));
  assert.ok(html.includes('id="settings-easter-egg-view" class="settings-easter-egg-view hidden"'));
  assert.ok(html.includes("Juvynz天天开心 安乐无忧"));
  assert.ok(app.includes('show("#settings-easter-egg-view", true)'));
  assert.ok(app.includes('show("#settings-main-content", false)'));
});

test("settings save immediately without a manual save button", () => {
  assert.ok(!html.includes('id="settings-save"'));
  assert.ok(!app.includes('$("#settings-save")'));
  assert.ok(app.includes('control.addEventListener("change", saveUserSettings)'));
  assert.ok(html.includes("偏好会在更改后立即保存在当前设备"));
});

test("bottom dock slides its indicator using measured tab geometry", () => {
  assert.match(css, /height:\s*52px/);
  assert.match(css, /border-radius:\s*27px/);
  assert.match(css, /background:\s*rgba\(250,244,248,\.58\)/);
  assert.match(css, /\.nav-indicator[\s\S]*?transition:transform \.46s cubic-bezier/);
  assert.ok(app.includes("function updateNavIndicator()"));
  assert.ok(app.includes('activeItem.getBoundingClientRect()'));
  assert.ok(app.includes('const targetTransform = `translate3d(${x}px, 0, 0)`'));
  assert.ok(app.includes("indicator.animate(["));
  assert.ok(app.includes("scaleX(1.17)"));
  assert.ok(app.includes("updateNavIndicator();"));
  assert.ok(app.includes('window.addEventListener("resize", updateNavIndicator'));
  assert.doesNotMatch(css, /--nav-active-offset|--nav-active-gap/);
});


test("floating navigation dock remains horizontally centered", () => {
  const finalDock = css.slice(css.lastIndexOf("/* Compact, softly rounded translucent Sakura dock"));
  assert.ok(finalDock.includes("left: 50%;"));
  assert.ok(finalDock.includes("transform: translateX(-50%);"));
});


test("deleted public comments and their replies are omitted instead of shown as tombstones", () => {
  assert.ok(app.includes("function visibleDiaryComments(comments)"));
  assert.ok(app.includes('(comment.content || comment.body || "") === "该评论已删除"'));
  assert.ok(app.includes("comments = visibleDiaryComments(comments)"));
  assert.ok(app.includes("hiddenIds.has(comment.parent_comment_id)"));
  assert.doesNotMatch(app, /body\.textContent = deleted \? "该评论已删除"/);
  assert.ok(app.includes('update({ deleted_at: new Date().toISOString() })'));
});

test("My Diaries is a dedicated subpage inside Me, not inside Settings", () => {
  assert.ok(html.includes('id="my-diaries-open"'));
  assert.ok(html.includes('id="my-diaries-view" class="my-diaries-view hidden"'));
  assert.ok(html.includes('id="my-diaries-back"'));
  assert.ok(html.includes('id="my-diaries"'));
  const meStart = html.indexOf('id="me-view"');
  const settingsStart = html.indexOf('id="settings-view"');
  const diaryEntry = html.indexOf('id="my-diaries-open"');
  const diaryView = html.indexOf('id="my-diaries-view"');
  assert.ok(diaryEntry > meStart && diaryEntry < settingsStart);
  assert.ok(diaryView > meStart && diaryView < settingsStart);
  assert.ok(app.includes('$("#my-diaries-open").addEventListener("click"'));
  assert.ok(app.includes('await loadMyDiaries()'));
  assert.ok(app.includes('$("#my-diaries-back").addEventListener("click"'));
  assert.ok(app.includes('.eq("user_id", currentUser.id)'));
  assert.ok(app.includes('localDiaries.slice().sort'));
});


test("language preference applies core Japanese English and Traditional Chinese translations", () => {
  assert.ok(app.includes("const LOCALE_TEXT ="));
  for (const locale of ["ja", "en", '"zh-TW"']) assert.ok(app.includes(locale));
  for (const phrase of ["日记广场", "我的日记", "语言设置", "提交反馈", "隐私偏好"]) {
    assert.ok(app.includes('"' + phrase + '"'));
  }
  assert.ok(app.includes("function applyLocale()"));
  assert.ok(app.includes("originalTextNodes"));
  assert.ok(app.includes("translateText(originalTextNodes.get(node), locale)"));
  assert.ok(app.includes("applyLocale();"));
  assert.ok(app.includes("translateText(value || \"\")"));
});

test("language switching retains original interface text so users can switch back and forth", () => {
  assert.ok(app.includes("const originalTextNodes = new WeakMap()"));
  assert.ok(app.includes("const originalAttributes = new WeakMap()"));
  assert.ok(app.includes("document.documentElement.lang = locale"));
  assert.ok(app.includes("settings-language"));
});


test("developer preview handles local storage quota failures without losing UI state", () => {
  assert.match(app, /const saveLocalDiaries = \(\) => \{[\s\S]*?try \{ localStorage\.setItem\(LOCAL_DIARIES_KEY[\s\S]*?catch \{ return false; \}/);
  assert.match(app, /const saveLocalComments = \(\) => \{[\s\S]*?try \{ localStorage\.setItem\(LOCAL_COMMENTS_KEY[\s\S]*?catch \{ return false; \}/);
  assert.ok(app.includes("本机存储空间不足，日记未删除。"));
  assert.ok(app.includes("本机存储空间不足，评论未删除。"));
  assert.ok(app.includes("本机存储空间不足，评论未保存。"));
  assert.ok(app.includes("localComments = localComments.filter(item => item.id !== localComment.id)"));
  assert.ok(app.includes("localDiaries = previousDiaries;"));
  assert.ok(app.includes("localComments = previousComments;"));
});


test("particle density setting controls seasonal particles and persists on change", () => {
  assert.ok(app.includes("function applySeasonalParticleDensity()"));
  assert.ok(app.includes('const counts = { none: 0, few: 8, moderate: 18, many: 34 }'));
  assert.ok(app.includes('const visible = index < density'));
  assert.ok(app.includes('particle.hidden = !visible'));
  assert.ok(app.includes('particle.style.display = visible ? "block" : "none"'));
  assert.ok(app.includes('ensureSeasonalParticles();\n    applySeasonalParticleDensity();'));
  assert.ok(app.includes('applySeasonalParticleDensity();'));
  assert.ok(app.includes('"#settings-particle-density"'));
});

test("season changes morph the existing floating petals into seasonal particles without replacing their drift animation", () => {
  assert.ok(app.includes('function updateSeasonalAtmosphere(viewName)'));
  assert.ok(app.includes('square: "spring"'));
  assert.ok(app.includes('messages: "summer"'));
  assert.ok(app.includes('write: "autumn"'));
  assert.ok(app.includes('feedback: "winter"'));
  assert.ok(!app.includes('me: "autumn"'));
  assert.ok(app.includes('updateSeasonalAtmosphere(name)'));
  assert.ok(css.includes("@keyframes sakura-petal-drift"));
  assert.ok(css.includes('body[data-season="spring"]::before'));
  assert.ok(css.includes('body[data-season="summer"]::before'));
  assert.ok(css.includes('body[data-season="autumn"]::before'));
  assert.ok(css.includes('body[data-season="winter"]::before'));
  assert.ok(css.includes("transition:") && css.includes("1800ms ease"));
  assert.ok(css.includes("clip-path: polygon(50% 0%, 62% 34%"));
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"));
});

test("seasonal scenery stays offline-safe and uses no external image host", () => {
  const sceneryStart = css.lastIndexOf("/* Offline-safe seasonal scene base");
  assert.notEqual(sceneryStart, -1);
  const scenery = css.slice(sceneryStart);
  assert.ok(scenery.includes("#seasonal-landscape"));
  assert.ok(scenery.includes('body[data-season="summer"] #seasonal-landscape'));
  assert.ok(scenery.includes('body[data-season="autumn"] #seasonal-landscape'));
  assert.ok(scenery.includes('body[data-season="winter"] #seasonal-landscape'));
  assert.ok(!scenery.includes("https://"));
  assert.ok(!scenery.includes("url(http"));
});

test("long-press navigation drag uses a frame-rate-independent smooth follow and settles elastically", () => {
  assert.ok(app.includes("const HOLD_TO_DRAG_MS = 220"));
  assert.ok(app.includes("const DRAG_THRESHOLD = 6"));
  assert.ok(app.includes("const FOLLOW_TIME_CONSTANT_MS = 12"));
  assert.ok(app.includes("Math.exp(-elapsed / FOLLOW_TIME_CONSTANT_MS)"));
  assert.ok(app.includes("requestAnimationFrame(paintDragFrame)"));
  assert.ok(app.includes("nav.classList.add(\"nav-drag-test\")"));
  assert.ok(app.includes("nav.classList.remove(\"nav-drag-test\")"));
  assert.ok(app.includes("indicator.animate(["));
  assert.ok(app.includes("scaleX(1.17)"));
  assert.ok(app.includes("scaleX(.94)"));
});

test("navigation uses elastic jelly-glass movement while respecting reduced motion", () => {
  assert.ok(app.includes("indicator.animate(["));
  assert.ok(app.includes("scaleX(1.17)"));
  assert.ok(app.includes("scaleX(.94)"));
  assert.ok(app.includes('window.matchMedia?.("(prefers-reduced-motion: reduce)").matches'));
  const jellyStart = css.lastIndexOf("/* Jelly-glass navigation");
  assert.notEqual(jellyStart, -1);
  const jelly = css.slice(jellyStart);
  assert.ok(jelly.includes("backdrop-filter: blur(30px) saturate(1.8)"));
  assert.ok(jelly.includes("inset 0 1.5px 0 rgba(255,255,255,.96)"));
  assert.ok(jelly.includes("border-radius: 999px;"));
});


test("public Square diary photos open an accessible full-screen viewer with keyboard and gallery navigation", () => {
  assert.ok(app.includes("function openPhotoViewer(urls, startIndex, trigger)"));
  assert.ok(app.includes('overlay.setAttribute("role", "dialog")'));
  assert.ok(app.includes('overlay.setAttribute("aria-modal", "true")'));
  assert.ok(app.includes('event.key === "Escape"'));
  assert.ok(app.includes('event.key === "ArrowRight"'));
  assert.ok(app.includes('event.key === "ArrowLeft"'));
  assert.ok(app.includes('img.addEventListener("click"'));
  assert.ok(app.includes('img.addEventListener("keydown"'));
  assert.ok(app.includes('openPhotoViewer(urls, images.indexOf(img), img)'));
  assert.ok(css.includes(".photo-lightbox{"));
  assert.ok(css.includes("env(safe-area-inset-top,0px)"));
  assert.ok(css.includes(".photo-lightbox-counter"));
});


test("full bleed seasonal atmosphere stays behind functional UI and renders independent seasonal particles", () => {
  assert.ok(app.includes('particle.dataset.season = activeSeason'));
  assert.ok(app.includes('const activeSeason = ["spring", "summer", "autumn", "winter"].includes(season) ? season : "spring"'));
  assert.ok(app.includes('for (let i = 0; i < 34; i++)'));
  assert.match(css, /#seasonal-landscape\s*\{/);
  assert.ok(css.includes("#seasonal-particles{z-index:1}"));
  for (const season of ["spring", "summer", "autumn", "winter"]) {
    assert.ok(css.includes(`.season-particle[data-season="${season}"]::before`));
  }
  assert.ok(!css.includes("data:image/svg+xml"));
  assert.match(css, /#view-root\s*\{\s*position:relative;\s*z-index:1;/);
  assert.ok(css.includes("#seasonal-particles .season-particle{animation:none!important;opacity:.72!important}"));
  assert.ok(!html.includes('class="japan-scene'));
});

test("drag tracking disables competing CSS transitions so RAF remains the sole position writer", () => {
  const dragRules = css.slice(css.lastIndexOf("/* RAF writes the dock indicator"));
  assert.ok(dragRules.includes(".bottom-nav.nav-drag-test .nav-indicator"));
  assert.ok(dragRules.includes("transition:none!important"));
  assert.ok(dragRules.includes("will-change:transform,width"));
});

test("navigation drag defers seasonal DOM work until the selected page is committed", () => {
  const start = app.indexOf("function switchView(name, options = {})");
  const end = app.indexOf("const LOCAL_COMMENTS_KEY", start);
  const block = app.slice(start, end);
  assert.ok(block.includes("if (!options.deferData) updateSeasonalAtmosphere(name)"));
  assert.ok(block.includes("if (!options.deferData)"));
  assert.ok(app.includes('const indicator = nav.querySelector(".nav-indicator")'));
});

test("public-content reports expose a busy state and always recover for retry", () => {
  const start = app.indexOf('report.addEventListener("click"');
  const end = app.indexOf('actions.append(report)', start);
  assert.ok(start >= 0 && end > start, "report action handler must exist");
  const handler = app.slice(start, end);
  assert.match(handler, /if \(report\.disabled\) return/);
  assert.match(handler, /report\.disabled = true/);
  assert.match(handler, /setAttribute\("aria-busy", "true"\)/);
  assert.match(handler, /catch/);
  assert.match(handler, /finally/);
  assert.match(handler, /report\.disabled = false/);
  assert.match(handler, /removeAttribute\("aria-busy"\)/);
  assert.match(handler, /举报提交失败，请检查网络后重试/);
});
