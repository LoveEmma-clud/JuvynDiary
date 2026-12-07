import fs from "node:fs";
import assert from "node:assert/strict";

const schema = fs.readFileSync("supabase/schema.sql", "utf8");
const app = fs.readFileSync("docs/app.js", "utf8");
const html = fs.readFileSync("docs/index.html", "utf8");
const styles = fs.readFileSync("docs/styles.css", "utf8");
const authSource = fs.readFileSync("docs/auth.js", "utf8");
const feedbackFunction = fs.readFileSync("supabase/functions/submit-feedback/index.ts", "utf8");
const supabaseConfig = fs.readFileSync("supabase/config.toml", "utf8");

assert.match(html, /id="welcome-gate"/);
assert.match(html, /data-entry-choice="login"/);
assert.match(html, /data-entry-choice="register"/);
assert.match(html, /data-entry-choice="guest"/);
assert.match(html, /class="app-shell" hidden/);
assert.match(html, /class="bottom-nav" aria-label="主导航" hidden/);
assert.match(html, /window\.addEventListener\("juvyn:authenticated"/);
assert.match(authSource, /new CustomEvent\("juvyn:authenticated"\)/);
assert.match(authSource, /new CustomEvent\("juvyn:signed-out"\)/);
assert.match(styles, /\.welcome-gate/);


assert.match(schema, /alter table public\.diary_entries enable row level security/i);
assert.match(schema, /create or replace view public\.public_diary_feed[\s\S]*?where visibility='public'/i);
assert.match(schema, /grant select on public\.public_diary_feed to anon, authenticated/i);
assert.match(schema, /revoke select on table public\.diary_entries from anon, authenticated/i);
assert.ok(schema.includes("create function public.get_my_diary_entries()"));
assert.ok(schema.includes("moderation_status text"));
assert.match(schema, /where auth\.uid\(\) is not null and d\.user_id=auth\.uid\(\)/i);
assert.doesNotMatch(schema, /grant select(?: \([^)]*\))? on (?:table )?public\.diary_entries to anon/i);
assert.match(schema, /alter table public\.diary_likes enable row level security/i);
assert.match(schema, /alter table public\.diary_favorites enable row level security/i);
assert.match(schema, /create policy "users read own favorites"[\s\S]*?using\(user_id=auth\.uid\(\)\)/i);
assert.match(schema, /create or replace function public\.get_public_diary_like_counts/i);
const likeFnStart = schema.indexOf("create or replace function public.get_public_diary_like_counts");
const moderationColumnAt = schema.indexOf("add column if not exists moderation_status");
const ownerDiaryRpcAt = schema.indexOf("create function public.get_my_diary_entries()");
const likeFnEnd = schema.indexOf("$;", likeFnStart);
assert.ok(moderationColumnAt >= 0 && ownerDiaryRpcAt > moderationColumnAt);
assert.ok(likeFnStart >= 0);
assert.match(schema.slice(likeFnStart, likeFnEnd), /from public[.]public_diary_feed d/i);
assert.doesNotMatch(schema.slice(likeFnStart, likeFnEnd), /d[.]moderation_status/i);
const finalFeedAt = schema.lastIndexOf("create or replace view public.public_diary_feed");
assert.ok(finalFeedAt > moderationColumnAt);
assert.match(schema.slice(finalFeedAt), /where visibility='public' and moderation_status='visible'/i);
assert.match(schema, /create or replace function public\.require_public_diary_review\(\)[\s\S]*?as \$\$[\s\S]*?end;\s*\$\$;/i);
assert.match(schema, /d\.visibility='public'[\s\S]*?cardinality\(coalesce\(p_entry_ids, array\[\]::uuid\[\]\)\) <= 50/i);
assert.match(schema, /from public\.public_diary_feed d where d\.photo_path=storage\.objects\.name/i);
assert.ok(schema.includes("where visibility='public' and moderation_status='visible'"));
assert.ok(schema.includes("from public.public_diary_feed d where d.photo_path=storage.objects.name"));

assert.match(app, /rpc\("get_my_diary_entries"\)/);
assert.match(app, /from\("public_diary_feed"\)/);
assert.match(app, /\.eq\("visibility","public"\)/);
assert.doesNotMatch(app, /select\("id,user_id,title,body,tags,created_at,photo_path"\)/);
assert.match(app, /visibility:row\.visibility,moderationStatus:row\.moderation_status,ownerId:currentUserId/);
assert.match(app, /Only remove the previous object after the diary row safely points to its new state/);

console.log("Privacy invariants passed (static source checks only).");

const auth = fs.readFileSync("docs/auth.js", "utf8");
assert.match(schema, /create table if not exists public\.account_security_events/i);
assert.match(schema, /revoke all on public\.account_security_events from anon, authenticated/i);
assert.match(schema, /create or replace function public\.record_login_success\(\)/i);
assert.match(schema, /create or replace function public\.get_admin_security_events\(p_limit integer default 100\)/i);
assert.match(schema, /if not public\.is_juvyndiary_owner\(\) then raise exception 'Administrator access required'/i);
assert.match(schema, /insert into public\.admin_audit_log\(admin_user_id,action\)/i);
assert.match(schema, /returns table\(user_code text,event_type text,occurred_at timestamptz\)/i);
assert.match(auth, /rpc\("record_login_success"\)/);
assert.doesNotMatch(auth, /rpc\("get_admin_security_events"\)/);
const securityTableStart = schema.indexOf("create table if not exists public.account_security_events");
const securityTableEnd = schema.indexOf(");", securityTableStart) + 2;
const securityTableDefinition = schema.slice(securityTableStart, securityTableEnd);
assert.ok(securityTableStart >= 0 && securityTableEnd > securityTableStart);
assert.doesNotMatch(securityTableDefinition, /password|access_token|refresh_token|diary_body/i);

assert.match(schema, /moderation_status text not null default 'visible'/i);
assert.match(schema, /where visibility='public' and moderation_status='visible'/i);
assert.match(schema, /create table if not exists public\.diary_reports/i);
assert.match(schema, /unique\(reporter_id, entry_id\)/i);
assert.match(schema, /create or replace function public\.submit_diary_report/i);
assert.match(schema, /create or replace function public\.get_admin_moderation_queue/i);
assert.match(schema, /create or replace function public\.resolve_diary_report/i);
assert.match(schema, /if not public\.is_juvyndiary_owner\(\) then raise exception 'Administrator access required'/i);
assert.match(schema, /check \(action in \('view_security_events','view_moderation_queue','hide_public_diary','dismiss_report'\)\)/i);
assert.match(app, /rpc\("submit_diary_report"/);
assert.match(app, /rpc\("get_admin_moderation_queue"/);
assert.match(app, /rpc\("resolve_diary_report"/);
assert.match(app, /rpc\("get_admin_security_events"/);
assert.match(app, /textContent=item\.diary_body/);
assert.match(app, /textContent=event\.user_code/);
assert.match(app, /adminPanel\.hidden=true/);

assert.match(schema, /check \(moderation_status in \('pending','visible','hidden'\)\)/i);
assert.match(schema, /create or replace function public\.require_public_diary_review/i);
assert.match(schema, /if tg_op='INSERT' then/i);
assert.match(schema, /if tg_op='INSERT' then/i);
assert.match(schema, /elsif old\.visibility is distinct from new\.visibility/i);
assert.match(schema, /new\.moderation_status='pending'/i);
assert.match(schema, /create or replace function public\.get_admin_pending_public_entries/i);
assert.match(schema, /create or replace function public\.resolve_public_diary_review/i);
assert.match(app, /rpc\("get_admin_pending_public_entries"/);
assert.match(app, /rpc\("resolve_public_diary_review"/);
assert.match(app, /公开审核中/);

assert.match(schema, /revoke insert, update on public\.diary_entries from authenticated/i);
assert.match(schema, /grant insert \(id,user_id,title,body,tags,visibility,photo_path,created_at,updated_at\)[\s\S]*?on public\.diary_entries to authenticated/i);
assert.doesNotMatch(schema, /grant update \([^)]*moderation_status[^)]*\) on public\.diary_entries/i);


// Friend QR workflows must support both live camera scanning and gallery-image decoding.
assert.ok(html.includes('id="scan-friend-qr"'));
assert.ok(html.includes('id="choose-friend-qr"'));
assert.ok(html.includes('id="friend-qr-image" type="file" accept="image/*"'));
assert.ok(authSource.includes("navigator.mediaDevices?.getUserMedia"));
assert.ok(authSource.includes("createImageBitmap"));
assert.ok(authSource.includes("window.jsQR(pixels.data, pixels.width, pixels.height"));
assert.ok(schema.includes("create or replace function public.send_friend_request_by_identity(p_identity text)"));

// Guests must never load, edit, import, or export local diary records.
assert.ok(app.includes("if(guestBrowseMode||!currentUserId){\n    entries=[];"));
assert.ok(app.includes("const canManage=!!currentUserId&&!guestBrowseMode&&entry.ownerId===currentUserId;"));
assert.ok(app.includes('if(guestBrowseMode||!currentUserId){alert("请登录账号后再管理个人日记备份。");return;}'));
assert.ok(app.includes('if(guestBrowseMode||!currentUserId){alert("请登录账号后再导入个人日记备份。");return;}'));
assert.ok(app.includes('window.addEventListener("juvyn:guest-mode"'));

// Comment, reply, relative-time, and notification requirements.
assert.match(schema, /create table if not exists public\.diary_comments/i);
assert.match(schema, /create table if not exists public\.user_notifications/i);
assert.match(schema, /created_at timestamptz not null default now\(\)/i);
assert.match(schema, /create or replace function public\.validate_diary_comment\(\)/i);
assert.match(schema, /new\.created_at := now\(\)/i);
assert.match(schema, /parent_entry <> new\.entry_id/i);
assert.match(schema, /create or replace function public\.create_comment_notification\(\)/i);
assert.match(schema, /recipient_id <> actor_id/i);
assert.ok(schema.includes('create policy "users read own notifications"'));
assert.ok(schema.includes('create policy "users mark own notifications read"'));
assert.match(schema, /revoke all on public\.user_notifications from anon, authenticated/i);
assert.match(app, /function formatCommentTime\(value\)/);
assert.match(app, /刚刚/);
assert.match(app, /分钟前/);
assert.match(app, /小时前/);
assert.match(app, /昨天 /);
assert.match(app, /mark-all-messages-read/);
assert.match(app, /refreshMessages\(\)/);
assert.match(app, /public_diary_comments/);
assert.match(app, /parent_comment_id:item\.id/);
assert.match(app, /user_notifications/);
assert.match(html, /id="messages-panel"/);
assert.equal((html.match(/class="nav-item"/g)||[]).length, 5);
assert.match(html, /data-tab-target="feedback"/);
assert.match(html, /id="feedback-form"/);
assert.match(html, /functions\.invoke\("submit-feedback"/);
assert.doesNotMatch(html, /mailto:emmamaker659@gmail\.com/);
assert.match(html, /dataset\.guestMode = "true"/);
assert.match(html, /tab\.dataset\.tabTarget !== "square"/);
assert.match(html, /panels\.forEach\(panel => \{ panel\.hidden = panel\.dataset\.tabPanel !== "square"; \}\)/);
assert.match(html, /guestExit\.addEventListener\("click"/);
assert.match(html, /退出游客模式，返回身份选择/);
assert.match(html, /window\.dispatchEvent\(new CustomEvent\("juvyn:guest-mode"\)\)/);
assert.match(app, /if\(currentUserId\)\{actions\.append\(like,favorite,share,report\);card\.append\(actions\);\}/);
assert.match(app, /if\(currentUserId\)\{\s*const commentForm=document\.createElement\("form"\)/);
assert.match(app, /if\(currentUserId&&!item\.deleted_at&&depth===0\)/);
assert.match(html, /document\.body\.dataset\.guestMode === "true" \|\| !window\.JUVYN_AUTH_USER_ID/);

assert.match(schema, /create or replace function public\.consume_feedback_quota\(\)/i);
assert.match(schema, /submitted_count >= 5/i);
assert.match(styles, /data-tab-target="feedback"\]\{grid-column:4\}/);
assert.match(styles, /data-tab-target="write"\]\{grid-column:3\}/);
assert.match(html, /id="message-unread-badge"/);
assert.match(html, /id="mark-all-messages-read"/);
assert.match(styles, /\.comment-highlight/);
assert.match(styles, /\.message-unread/);
assert.match(app, /depth===0/);
assert.match(styles, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);

assert.ok(supabaseConfig.includes("[functions.submit-feedback]"));
assert.ok(supabaseConfig.includes("verify_jwt = true"));
assert.ok(feedbackFunction.includes("/auth/v1/user"));
assert.ok(feedbackFunction.includes("consume_feedback_quota"));
assert.ok(feedbackFunction.includes("generativelanguage.googleapis.com"));
assert.ok(feedbackFunction.includes("verdict.allow !== true"));
assert.ok(feedbackFunction.includes("api.resend.com/emails"));
assert.ok(feedbackFunction.includes('to: ["emmamaker659@gmail.com"]'));
assert.ok(!feedbackFunction.includes("service_role"));
const aiPrompt = feedbackFunction.slice(feedbackFunction.indexOf("const moderationPrompt"), feedbackFunction.indexOf("let aiResponse"));
assert.ok(!aiPrompt.includes("contact"));
assert.ok(!aiPrompt.includes("user.email"));
// Android's bundled web app must stay byte-for-byte aligned with the PWA sources.
assert.equal(fs.readFileSync("app/src/main/assets/index.html", "utf8"), html);
assert.equal(fs.readFileSync("app/src/main/assets/auth.js", "utf8"), authSource);
assert.equal(fs.readFileSync("app/src/main/assets/app.js", "utf8"), app);
assert.equal(fs.readFileSync("app/src/main/assets/styles.css", "utf8"), styles);
assert.equal(fs.readFileSync("app/src/main/assets/sw.js", "utf8"), fs.readFileSync("docs/sw.js", "utf8"));


assert.match(schema, /create table if not exists public\.diary_comments/i);
assert.match(schema, /create table if not exists public\.user_notifications/i);
assert.match(schema, /created_at timestamptz not null default now\(\)/i);
assert.match(schema, /create or replace function public\.validate_diary_comment/i);
assert.match(schema, /new\.parent_comment_id is not null[\s\S]*?parent_entry <> new\.entry_id/i);
assert.match(schema, /create or replace function public\.create_comment_notification/i);
assert.match(schema, /recipient <> new\.user_id/i);
assert.match(schema, /revoke all on public\.user_notifications from anon, authenticated/i);
assert.match(schema, /create policy "users read own notifications"[\s\S]*?recipient_id=auth\.uid\(\)/i);
assert.match(schema, /delete from public\.user_notifications where entry_id=new\.id/i);
assert.match(app, /function formatCommentTime\(/);
assert.match(app, /刚刚/);
assert.match(app, /分钟前/);
assert.match(app, /小时前/);
assert.match(app, /昨天 /);
assert.match(app, /from\("diary_comments"\)\.insert/);
assert.match(app, /from\("user_notifications"\)/);
assert.match(html, /data-tab-target="messages"/);
assert.match(html, /id="mark-all-messages-read"/);
assert.match(styles, /\.comment-highlight/);


// Failed login events must be written only after Supabase Auth rejects credentials.
const loginGateway = fs.readFileSync("supabase/functions/login-with-audit/index.ts", "utf8");
assert.match(schema, /event_type in \('login_success','login_failure'\)/i);
assert.match(schema, /create or replace function public\.record_failed_login\(p_email text\)/i);
assert.match(schema, /if auth\.role\(\) <> 'service_role' then raise exception 'Service role required'/i);
assert.match(schema, /grant execute on function public\.record_failed_login\(text\) to service_role/i);
assert.match(schema, /recent_failures >= 10/i);
assert.match(loginGateway, /auth\/v1\/token\?grant_type=password/);
assert.match(loginGateway, /record_failed_login/);
assert.match(loginGateway, /authResponse\.status !== 400 && authResponse\.status !== 401/);
assert.match(loginGateway, /return json\(200, await authResponse\.json\(\)\)/);
assert.doesNotMatch(loginGateway, /console\.(?:log|info|debug)\([^\n]*(?:password|email)/i);
assert.match(authSource, /functions\.invoke\("login-with-audit"/);
assert.match(authSource, /client\.auth\.setSession/);
assert.ok(supabaseConfig.includes("[functions.login-with-audit]"));
assert.ok(supabaseConfig.includes("verify_jwt = false"));
assert.match(html, /登录成功\/失败事件和时间/);

assert.match(app, /event\.event_type==="login_failure"\?"登录失败"/);

assert.match(feedbackFunction, /AbortSignal\.timeout\(10000\)/);
assert.match(feedbackFunction, /AbortSignal\.timeout\(20000\)/);
assert.match(feedbackFunction, /AbortSignal\.timeout\(15000\)/);
assert.match(feedbackFunction, /Content-Length/);
assert.match(feedbackFunction, /byteLength > 16384/);
assert.match(feedbackFunction, /Array\.isArray\(parsed\)/);
assert.match(feedbackFunction, /typeof parsed !== "object"/);
assert.match(feedbackFunction, /quotaAllowed !== true/);
assert.match(feedbackFunction, /登录验证服务响应异常/);
assert.match(feedbackFunction, /反馈额度服务响应异常/);
assert.match(loginGateway, /AbortSignal\.timeout\(15000\)/);
assert.match(loginGateway, /AbortSignal\.timeout\(5000\)/);
assert.match(feedbackFunction, /catch \{\s*return json\(503, \{ error: "AI 审核服务暂不可用/);
assert.match(feedbackFunction, /catch \{\s*return json\(502, \{ error: "邮件发送暂时失败/);

assert.match(feedbackFunction, /typeof verdict\.allow !== "boolean"/);
assert.match(feedbackFunction, /typeof verdict\.category !== "string"/);
assert.match(feedbackFunction, /typeof verdict\.reason !== "string"/);
assert.match(feedbackFunction, /safeSubjectTitle = title\.replaceAll\(String\.fromCharCode\(13\)/);
