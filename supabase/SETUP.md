# JuvynDiary backend setup (free-tier-first)

This folder contains the database security foundation. It is not active until a project is configured.

## Why a backend is required
The browser-only diary stores data on one device. It cannot safely provide accounts, cross-device sync, friends, public posts, or per-user isolation by itself.

## Supabase setup
1. Create a Supabase project and choose the free plan. Do not add a paid plan or billing upgrade.
2. Open SQL Editor and run `schema.sql`.
3. In Project Settings → API, copy the Project URL and the **anon/public** key only.
4. Never put the service_role/secret key in website code, GitHub, or chat.
5. Configure Auth → URL Configuration with the eventual HTTPS site URL and redirect URL.
6. Configure email/password sign-in. Provider login for WeChat/QQ is not enabled in this first free baseline; it requires provider credentials and must be reviewed separately.
7. The SQL migration creates a private Storage bucket named `diary-photos` and policies: users can upload/read/update/delete their own files; photo access for public entries is allowed only when the diary is approved and visible in the public feed. Keep the bucket private.
8. Test two separate accounts: each must be unable to read or modify the other's private entries or files.

## User identity
The database trigger creates a user code from the exact UTC account registration date + four random digits. It retries collisions and uses an eight-digit random suffix after repeated collisions. A separate random UUID is used for QR identity; QR content must never expose email or password.

## Administrator limitation
The application can enforce owner-only administrator actions on the backend, for the configured owner email. This cannot prevent someone from copying this public repository and modifying their own copy. Protecting the official source repository requires GitHub account security, branch protection, and review controls; an email prompt inside the app cannot protect GitHub source code.

## Cost and privacy
Free-tier limits and terms can change. Keep the project on free tier and do not enter billing details. If a required capability cannot remain free, leave it disabled rather than silently upgrading. Do not upload real private diary content until storage policies and account isolation have been tested.

## Publish the first web preview
The web files are in `docs/`. The repository owner must enable GitHub Pages once:
1. Open repository Settings → Pages.
2. Under Build and deployment, choose **GitHub Actions** as the source.
3. Merge the reviewed PWA pull request into `main`.
4. The Pages workflow will deploy the site at `https://loveemma-clud.github.io/JuvynDiary/` after the owner enables Pages.
5. On iPhone, open that HTTPS address in Safari → Share → Add to Home Screen. On Android, open it in Chrome → menu → Add to Home screen / Install app.

This workflow has been committed but cannot deploy until Pages is enabled and the pull request is merged. A PWA shortcut is not the same as an App Store app.

## Connect the account screen
1. After running `schema.sql`, open Project Settings → API.
2. Copy the Project URL and anon/public key into `docs/config.js` (replace the two placeholder strings).
3. The anon/public key is intended for browser use; database row-level security is the protection. Never copy the service_role key into `config.js`.
4. In Authentication → Providers, enable Email. Configure email confirmation and the site's redirect URL. The signup screen expects the user to confirm their email before login if confirmation is enabled.
5. The account screen supports email/password sign-up and sign-in, displays the unique code and QR token, sends friend requests by code/QR token, and accepts incoming requests.
6. When signed in, diary entries are synced to the user's account. Public entries and their attached photos can be read by visitors; private entries and photos are restricted to their owner by RLS. Photos remain in a private bucket and use short-lived signed URLs.
7. Test with two separate email accounts before entering personal diary content. Confirm private entries are not visible from the other account and public entries are visible as expected.


## 日记广场与隐私规则
- 日记数据库启用 Row Level Security：用户只能读取自己的私密日记；其他人（包括好友）只能读取作者明确设置为 public 的日记。
- 日记广场只查询 `visibility = 'public'` 的记录，最多显示最新 50 篇；分享链接带有日记记录 ID，但查询仍强制要求公开状态，因此改回私密后旧分享链接也无法查看。
- 点赞与收藏分别写入 `diary_likes`、`diary_favorites`。用户只能读取、添加或删除自己的记录；点赞人数通过受限聚合函数显示，不公开点赞者身份。收藏列表不会对其他用户开放。
- 分享仅生成公开日记的链接；私密日记不会出现在广场，也没有分享入口。
- 重新执行更新后的完整 `schema.sql` 会创建点赞/收藏表和对应 RLS policies。执行后请用两个不同账号验证：A 的私密日记不能被 B 读取；A 的公开日记可在 B 的日记广场查看；B 的收藏不应出现在 A 的账号中。


## Account security records and administrator boundary
- The application records a timestamp only after a successful password sign-in. It does not send or store passwords, access tokens, IP addresses, or diary text in the security-event table.
- The security-event table has no direct browser read permission. The signed-in account can submit only its own successful-login event.
- The owner-only RPC `get_admin_security_events` checks the confirmed owner email on the server and returns only the user's public JuvynDiary code, event type, and timestamp. It does not return email addresses, internal auth UUIDs, passwords, tokens, or diary content.
- Every call to the administrator security-event query is written to `admin_audit_log`.
- Failed login attempts are not copied into this custom table. Use Supabase Authentication's own security/audit facilities for provider-managed authentication diagnostics.
- The web app includes an owner-only administrator screen for security events, pre-publication review, and reports. These controls remain unverified until the complete schema has been run successfully in Supabase and tested with both an owner account and a non-owner account.


## Public-content reports and moderation
- Signed-in users can report only a currently visible public diary. Report reasons are restricted to illegal content, harassment, threats, spam, privacy violation, or other; optional details are limited to 500 characters.
- Reports do not create access to private diaries. The owner-only moderation queue returns the content of reported public diaries only, because those entries were explicitly published publicly.
- The owner can dismiss a report or hide the reported public diary. Hiding sets its moderation status to hidden, so it disappears from the public feed and shared links; the author's private diary area is not exposed to moderators.
- Moderator queue views and moderation actions are written to the administrator audit log.
- This feature is not legal advice and cannot guarantee that all unlawful content will be detected. Provide a clear community policy and a user appeal/contact route before public launch.
- Re-run the complete SQL file in a fresh Supabase project. For an existing deployment, review and run the migration in a controlled maintenance window; do not assume repeated execution is risk-free.


## Pre-publication review
- Newly created public diaries, and material edits to an existing public diary, are set to `pending` by a database trigger.
- Pending public diaries are not returned by the public feed or public-photo access policy. Share links also cannot retrieve them.
- Only the verified owner can read the pending-public queue and approve or reject entries. Approval makes the diary visible; rejection keeps it hidden. The author can see their own pending/rejected status through the owner-only diary RPC.
- Changing a diary back to private keeps it out of the public feed regardless of moderation state.
- This is manual pre-publication review, not automatic legal classification. The owner must review promptly; public launch also needs published community rules, an appeal/contact path, and real account testing.


## Android test APK
- The Android test build wraps the same responsive web app in a WebView. It is a test build, not a production release.
- Diary text and photos can be stored locally on the device. Account, friend, public-feed, and cross-device functions remain unavailable until a Supabase project is configured and the SQL setup is completed.
- Photo selection uses the Android system document/photo picker. QR scanning requests camera permission only when the user starts scanning.
- GitHub Actions builds a debug APK on pushes to the development branch and uploads it as the `JuvynDiary-android-test-apk` workflow artifact. The artifact expires after 30 days.
- Do not store real private diary content until backend policies have passed multi-account testing.
