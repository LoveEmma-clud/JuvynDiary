# JuvynDiary development status

Updated: 2026-12-09 (UTC+8)
Working branch: `feature/pwa-cross-platform-foundation`
Latest branch commit at update: `fda86802e9b11d078a612f3a5af8fa8c2673f51f`
Pull request: [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) — open, draft, mergeable; not merged.

## Completed in this development session

- Repaired the malformed `record_login_failure` PL/pgSQL function in `supabase/schema.sql`, including masked-email validation, transaction locking, and per-identifier hourly rate limiting.
- Added migration `202612090002_repair_login_failure_function.sql` so an existing database can receive the same repair after the initial schema.
- Removed the obsolete email-OTP code-change approval implementation from the feature branch, including its function, approval page, and configuration. The agreed workflow is normal GitHub code review; no email OTP gate is required for later code edits.
- Added Node's built-in test runner and 11 privacy, access-control, PWA, and cleanup contract tests under `web/tests/`.
- Added the tests to the PWA build workflow and documented `npm test`.
- Lazy-loaded QR generation and camera-scanning libraries. The initial JavaScript bundle is now about 254 KB (gzip about 68 KB); QR scanning and QR generation load separately.
- Fixed diary-photo cleanup when an upload or diary write fails. Deletion removes the diary row before attempting photo cleanup, and temporary preview object URLs are revoked when previews are cleared.
- Corrected the PWA manifest paths for Vite's hashed manifest asset and removed a duplicate stale public manifest.
- Added iOS home-screen metadata and updated the service worker to cache only static, same-origin GET assets. It does not cache API calls, POSTs, or cross-origin responses.
- Updated Supabase setup notes and this development record.

## Verified checks

For the current frontend code through `fda86802e9b11d078a612f3a5af8fa8c2673f51f`:

- `npm test`: 11 tests passed, 0 failed.
- `npm run build`: passed; production PWA artifact uploaded by GitHub Actions.
- Supabase SQL parser and PL/pgSQL/feedback-privacy regression checks: passed on the latest backend/schema change.
- Deno type-check of both deployed Edge Functions: passed on the latest backend/function change.

No live Supabase integration test, browser/device test, or deployment has been performed. The test suite currently contains source-contract checks; it does not replace live RLS testing.

## Outstanding release gates

- The PR remains draft and unmerged. The `main` branch still contains the old email-OTP workflow; it will disappear from the default branch only after the reviewed PR changes are merged. No merge was performed.
- Supabase project URL and publishable/anon key must be configured for the web build. Never place the service-role key in browser code.
- Configure and test Supabase email confirmation/SMTP; WeChat and QQ OAuth remain disabled placeholders.
- Deploy Edge Functions and configure the moderation/Resend secrets only after the owner approves the service configuration and any potential charges. Do not subscribe or deploy automatically.
- Add the verified owner account UUID to `public.admin_users` manually after the first real account exists.
- Run two-account RLS and storage isolation tests before storing real private diaries.
- Choose and approve hosting/domain, complete legal review, and test direct mainland-China access on multiple carriers. No network availability or speed guarantee has been made.
- Test installability and behavior on real iPhone Safari and Android browsers.

## Next work

1. Review remaining app flows and Supabase policies against the agreed product requirements.
2. Expand automated checks for private-diary, photo-storage, guest, and admin boundaries.
3. Prepare safe, repeatable deployment and database-migration instructions without executing them.
4. After the required credentials/approvals are supplied, perform live integration tests and device tests.
