# JuvynDiary development status

Updated: 2026-12-10 (UTC+8)
Working branch: `feature/pwa-cross-platform-foundation`
Latest feature branch commit: `dcec5cdc20673dc024cf3a77ec8a55b9a6336fbd`
Pull request: [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) — open, draft, not merged.

## Completed in recent development sessions

- Added public-square comment UI for signed-in users, including replies and author-only soft deletion; guests can read comments but cannot post. Added a dedicated RLS-backed SQL migration with same-diary reply validation and per-user rate limiting.
- Added iOS/Android safe-area padding to the authentication screen and main app shell so the top status-bar area is not covered on notched devices.

- Repaired the malformed `record_login_failure` PL/pgSQL function in `supabase/schema.sql`, including masked-email validation, transaction locking, and per-identifier hourly rate limiting.
- Added migration `202612090002_repair_login_failure_function.sql` so an existing database can receive the same repair after the initial schema.
- Removed the obsolete email-OTP code-change approval implementation from the feature branch, including its Edge Function, approval page, migration, bootstrap instructions, and workflow configuration.
- Removed the obsolete email-OTP approval-request and validation workflows, bootstrap guide, Edge Function, migration, and configuration from both `main` and the feature branch after the owner cancelled the email-OTP code-change gate. No OTP-related source files remain in either branch.
- Changed the APK workflow to manual dispatch only. It will not automatically build APK artifacts on every push; APK generation can be explicitly started when release testing is appropriate.
- Added Node's built-in test runner and 22 privacy, access-control, PWA, and cleanup contract tests under `web/tests/`.
- Added the tests to the PWA build workflow and documented `npm test`.
- Added a production-bundle secret scanner that rejects server-secret environment names and Supabase service-role JWTs; it runs automatically after every PWA production build.
- Lazy-loaded QR generation and camera-scanning libraries. The initial JavaScript bundle is about 254 KB (gzip about 68 KB); QR scanning and QR generation load separately.
- Fixed diary-photo cleanup when an upload or diary write fails. Cleanup failures are now non-blocking and logged for diagnosis; diary deletion reports if photo cleanup could not complete. Temporary preview object URLs are revoked when previews are cleared.
- Corrected the PWA manifest paths for Vite's hashed manifest asset and removed a duplicate stale public manifest.
- Added iOS home-screen metadata and updated the service worker to cache only static, same-origin GET assets. It does not cache API calls, POSTs, or cross-origin responses.
- Added regression checks for registration consent, masked login-failure auditing, guest restrictions, self-report prevention, duplicate reports, friend-request transition rules, audited admin report actions, RLS enablement on every public application table, private feedback storage, and the complete inventory of SECURITY DEFINER functions. The SQL-function audit recognizes both `$` and tagged dollar-quote bodies.

## Verified checks

For the current feature branch changes (comment UI, migration, and safe-area fixes):

- `npm test`: 22 tests passed, 0 failed (GitHub Actions run #197 before the final additional table-privacy assertion; that assertion is now included and awaiting its run).
- `npm run build`: passed; production PWA artifact uploaded by GitHub Actions.
- Production bundle secret scan: passed.
- Supabase backend SQL validation: passed, including parsing the new comments migration (GitHub Actions run #145).
- Deno type-check of both Edge Functions: passed.

The test suite contains source-contract checks; it does not replace live RLS integration tests. No browser/device test or production deployment has been performed.

## Live Supabase project inspection (read-only, 2026-12-09)

- The connected project currently exposes only the obsolete empty table `public.code_change_otp_challenges` in the `public` schema; it contains 0 rows.
- The database migration history currently contains only one entry, `revoke_public_execute_rls_auto_enable`. The JuvynDiary application schema and feature migrations have not been applied to this project.
- Supabase advisors report an informational RLS-enabled/no-policy finding and an unused index for the obsolete OTP table.
- No live database changes were made during this inspection. Do not drop the obsolete table or apply the application schema/migrations without the owner's explicit authorization.

## Outstanding release gates

- The new comments migration has been added to the repository but has **not** been applied to the live Supabase project; comments will not be live until the migration is run and the updated PWA is deployed.

- PR #2 remains draft and unmerged.
- Supabase project URL and publishable/anon key must be configured for the web build. Never place the service-role key in browser code.
- Configure and test Supabase email confirmation/SMTP; WeChat and QQ OAuth remain disabled placeholders.
- Deploy Edge Functions and configure moderation/Resend secrets only after the owner approves the service configuration and any potential charges. Do not subscribe or deploy automatically.
- Add the verified owner account UUID to `public.admin_users` manually after the first real account exists.
- Run two-account RLS and storage isolation tests before storing real private diaries.
- Choose and approve hosting/domain, complete legal review, and test direct mainland-China access on multiple carriers. No network availability or speed guarantee has been made.
- Test installability and behavior on real iPhone Safari and Android browsers.

## Next work

1. Review remaining app flows and Supabase policies against the agreed product requirements.
2. Expand automated checks for private-diary, photo-storage, guest, and admin boundaries.
3. Prepare safe, repeatable deployment and database-migration instructions without executing them.
4. After the required credentials/approvals are supplied, perform live integration tests and device tests.
