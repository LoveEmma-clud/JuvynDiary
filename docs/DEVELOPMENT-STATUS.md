# JuvynDiary development status

Updated: 2026-12-10 (UTC+8)
Working branch: `feature/android-developer-test-apk`
Pull request: [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) — open, draft, not merged; it still points to `feature/pwa-cross-platform-foundation`. At the latest code-validation commit, the working branch was 76 commits ahead and 43 behind `feature/pwa-cross-platform-foundation`; it is not included in PR #2. Compared with `main`, that code-validation commit was 250 commits ahead and 0 behind. PR #2 still targets the older PWA branch. Do not merge or rebase automatically.

## Completed in recent development sessions

- Repaired the malformed `record_login_failure` PL/pgSQL function in `supabase/schema.sql`, including masked-email validation, transaction locking, and per-identifier hourly rate limiting.
- Added migration `202612090002_repair_login_failure_function.sql` so an existing database can receive the same repair after the initial schema.
- Removed the obsolete email-OTP code-change approval implementation from the feature branch, including its Edge Function, approval page, migration, bootstrap instructions, and workflow configuration.
- Removed the obsolete email-OTP approval-request and validation workflows, bootstrap guide, Edge Function, migration, and configuration from both `main` and the feature branch after the owner cancelled the email-OTP code-change gate. No OTP-related source files remain in either branch.
- The dedicated Android developer-test APK workflow runs on pushes to `feature/android-developer-test-apk` and can also be started manually. It enables the local-only preview flag only for this test APK; production PWA builds retain authentication.
- Added Node's built-in test runner and 35 privacy, access-control, PWA, UI-regression, cleanup, and AI-provider contract tests under `web/tests/`.
- Added the tests to the PWA build workflow and documented `npm test`. The current suite contains 29 existing source-contract tests plus 6 mocked AI-provider tests (35 total).
- Added a production-bundle secret scanner that rejects server-secret environment names and Supabase service-role JWTs; it runs automatically after every PWA production build.
- Lazy-loaded QR generation and camera-scanning libraries. The initial JavaScript bundle is about 254 KB (gzip about 68 KB); QR scanning and QR generation load separately.
- Fixed diary-photo cleanup when an upload or diary write fails. Cleanup failures are now non-blocking and logged for diagnosis; diary deletion reports if photo cleanup could not complete. Temporary preview object URLs are revoked when previews are cleared.
- Corrected the PWA manifest paths for Vite's hashed manifest asset and removed a duplicate stale public manifest.
- Added iOS home-screen metadata and updated the service worker to cache only static, same-origin GET assets. It does not cache API calls, POSTs, or cross-origin responses.
- Added Android WebView system-bar/display-cutout insets and iPhone PWA safe-area/dynamic viewport handling to prevent content being covered by the status bar or home indicator.
- Added a developer-only preview mode for the Android test APK: it opens directly into the app without login, stores test diaries and comments locally, and does not bypass authentication in production builds.
- Added public diary comments with local preview storage and server-backed comments, top-level replies, soft deletion, and a per-user limit of 10 comments per minute. Comment authors and diary owners can delete comments; guests can read but cannot post. The public comments view uses caller privileges and exposes only public diary comments and public display names.
- Hardened the public diary feed design: the public view uses `security_invoker`; public display names are projected into a separate table containing no user codes or QR tokens, so the feed does not need broad access to private profile fields.
- Added regression checks for registration consent, masked login-failure auditing, guest restrictions, self-report prevention, duplicate reports, friend-request transition rules, audited admin report actions, RLS enablement on every public application table, private feedback storage, and the complete inventory of SECURITY DEFINER functions. The SQL-function audit recognizes both `# JuvynDiary development status

Updated: 2026-12-10 (UTC+8)
Working branch: `feature/android-developer-test-apk`
Pull request: [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) — open, draft, not merged; it still points to `feature/pwa-cross-platform-foundation`. At the latest code-validation commit, the working branch was 76 commits ahead and 43 behind `feature/pwa-cross-platform-foundation`; it is not included in PR #2. Compared with `main`, that code-validation commit was 250 commits ahead and 0 behind. PR #2 still targets the older PWA branch. Do not merge or rebase automatically.

## Completed in recent development sessions

- Repaired the malformed `record_login_failure` PL/pgSQL function in `supabase/schema.sql`, including masked-email validation, transaction locking, and per-identifier hourly rate limiting.
- Added migration `202612090002_repair_login_failure_function.sql` so an existing database can receive the same repair after the initial schema.
- Removed the obsolete email-OTP code-change approval implementation from the feature branch, including its Edge Function, approval page, migration, bootstrap instructions, and workflow configuration.
- Removed the obsolete email-OTP approval-request and validation workflows, bootstrap guide, Edge Function, migration, and configuration from both `main` and the feature branch after the owner cancelled the email-OTP code-change gate. No OTP-related source files remain in either branch.
- The dedicated Android developer-test APK workflow runs on pushes to `feature/android-developer-test-apk` and can also be started manually. It enables the local-only preview flag only for this test APK; production PWA builds retain authentication.
- Added Node's built-in test runner and 35 privacy, access-control, PWA, UI-regression, cleanup, and AI-provider contract tests under `web/tests/`.
- Added the tests to the PWA build workflow and documented `npm test`. The current suite contains 29 existing source-contract tests plus 6 mocked AI-provider tests (35 total).
- Added a production-bundle secret scanner that rejects server-secret environment names and Supabase service-role JWTs; it runs automatically after every PWA production build.
- Lazy-loaded QR generation and camera-scanning libraries. The initial JavaScript bundle is about 254 KB (gzip about 68 KB); QR scanning and QR generation load separately.
- Fixed diary-photo cleanup when an upload or diary write fails. Cleanup failures are now non-blocking and logged for diagnosis; diary deletion reports if photo cleanup could not complete. Temporary preview object URLs are revoked when previews are cleared.
- Corrected the PWA manifest paths for Vite's hashed manifest asset and removed a duplicate stale public manifest.
- Added iOS home-screen metadata and updated the service worker to cache only static, same-origin GET assets. It does not cache API calls, POSTs, or cross-origin responses.
- Added Android WebView system-bar/display-cutout insets and iPhone PWA safe-area/dynamic viewport handling to prevent content being covered by the status bar or home indicator.
- Added a developer-only preview mode for the Android test APK: it opens directly into the app without login, stores test diaries and comments locally, and does not bypass authentication in production builds.
- Added public diary comments with local preview storage and server-backed comments, top-level replies, soft deletion, and a per-user limit of 10 comments per minute. Comment authors and diary owners can delete comments; guests can read but cannot post. The public comments view uses caller privileges and exposes only public diary comments and public display names.
- Hardened the public diary feed design: the public view uses `security_invoker`; public display names are projected into a separate table containing no user codes or QR tokens, so the feed does not need broad access to private profile fields.
 and tagged dollar-quote bodies.
- Replaced the feedback moderation's single OpenAI dependency with a vendor-neutral provider router supporting OpenAI-compatible Chat Completions, Anthropic Messages, and Gemini generateContent. Any provider brand can be configured when it supports one of these protocols; a new adapter can be added for other protocols. The router supports up to five configured free-tier providers, failover, per-provider timeouts, strict JSON decision validation, and fail-closed behavior.

## Verified checks

Latest AI-provider source validation is commit `1c40ad0b304be365dcf2ab1d882fbe92e0364987`; Edge Function Deno type-check passed in run #114 and backend SQL parsing passed in run #180. Latest test and production-PWA validation is commit `6146332b97f371d06e3dacdbbc99147930119b26`, PWA workflow run #244.

- `npm test`: 35 tests passed, 0 failed (PWA workflow run #244).
- Production PWA build: passed; artifact uploaded (run #244).
- Production bundle secret scan: passed (run #244).
- Supabase backend SQL parser and PL/pgSQL function-body guard: passed (run #180; no SQL source changed in the AI-provider work).
- Deno type-check for both Edge Functions and the moderation adapters: passed (run #114).
- Android developer test APK: previous build passed in run #70 with 33 tests; latest APK workflow run #72 is validating the expanded 35-test suite and multi-protocol adapters.

The test suite contains source-contract and mocked-provider tests; it does not replace live provider integration, live RLS integration, or device tests. No production deployment has been performed.
 
## Live Supabase project inspection (read-only, 2026-12-10)

- The connected project is healthy and runs PostgreSQL 17.12.
- The initial JuvynDiary schema is not deployed: `public.public_diaries` and `public.diary_comments` do not exist. The public-profile projection and threaded-comments migration therefore remain source-only and have not changed remote data.
- The obsolete empty table `public.code_change_otp_challenges` remains; do not drop it without explicit approval.
- Supabase advisors report an informational RLS-enabled/no-policy finding and an unused index for the obsolete OTP table.
- No live database changes were made during this inspection. Do not drop the obsolete table or apply the application schema/migrations without the owner's explicit authorization.

## Outstanding release gates

- PR #2 remains draft and unmerged.
- Supabase project URL and publishable/anon key must be configured for the web build. Never place the service-role key in browser code.
- Configure and test Supabase email confirmation/SMTP; WeChat and QQ OAuth remain disabled placeholders.
- Deploy Edge Functions and configure moderation/Resend secrets only after the owner approves the service configuration and any potential charges. Do not subscribe or deploy automatically.
- Add the verified owner account UUID to `public.admin_users` manually after the first real account exists.
- Run two-account RLS and storage isolation tests before storing real private diaries.
- Choose and approve hosting/domain, complete legal review, and test direct mainland-China access on multiple carriers. No network availability or speed guarantee has been made.
- Test installability and behavior on real iPhone Safari and Android browsers.

## Latest code review

- Fixed a literal `\\n` sequence in `web/styles.css` that interrupted the comment-reply selector; added a regression test so it cannot silently recur.
- Added `feature/android-developer-test-apk` to the production PWA workflow triggers. This ensures the Android feature branch also receives a production-mode PWA build with the developer-preview bypass unset, separately from the local-preview APK build.
- Added a regression test confirming the production workflow is branch-triggered and does not enable developer preview.
- Developer preview no longer creates a Supabase client at all; report, admin-panel, and logout paths are also guarded so local test actions cannot reach the production backend.
- Friend requests now go only through the authenticated server-side RPC; direct client inserts are revoked. The RPC serializes both directions of a user pair and rejects requests when the users are already friends or either direction already has a pending request.
- Latest moderation code commit: `1c40ad0b304be365dcf2ab1d882fbe92e0364987`; Edge Function type-check run #114 passed. Latest PWA validation commit: `6146332b97f371d06e3dacdbbc99147930119b26`; 35 tests passed and production PWA build/secret scan passed in run #244. Latest Android APK workflow run #72 is still in progress; previous run #70 passed.
- At the latest code-validation commit, the branch was ahead of `main` by 260 commits with no commits missing from `main`; the old PR branch remained independently diverged (76 ahead / 43 behind). Do not merge either branch automatically.

## Next work

1. Configure one or more genuinely free AI-provider keys only after verifying each vendor's free-tier hard stop; test live failover after the owner supplies credentials.
2. Add focused live RLS tests after schema deployment is explicitly approved.
3. Continue reviewing private-diary, photo-storage, guest, and admin boundaries.
4. Prepare safe, repeatable deployment and database-migration instructions without executing them.
5. Resolve the PR/working-branch split before requesting review; do not merge automatically.
6. After the required credentials/approvals are supplied, perform live integration tests and device tests.
