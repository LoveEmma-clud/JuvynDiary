# JuvynDiary development status

Updated: 2026-12-09 (UTC+8)
Working branch: `feature/pwa-cross-platform-foundation`
Latest branch commit at update: `8078e8100ef123e1dceab2df94f77773f3b2c441`
Pull request: [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) — open, draft, mergeable; not merged.

## Completed in this development session

- Repaired the malformed `record_login_failure` PL/pgSQL function in `supabase/schema.sql`, including masked-email validation, transaction locking, and per-identifier hourly rate limiting.
- Removed the obsolete email-OTP code-change approval implementation from the feature branch, including its function, approval page, and configuration. The agreed workflow is normal GitHub code review; no email OTP gate is required for later code edits.
- Added Node's built-in test runner and privacy/access-control contract tests under `web/tests/`.
- Added the tests to the PWA build workflow and documented `npm test`.
- Lazy-loaded QR generation and camera-scanning libraries. This reduced the initial JavaScript bundle from about 690 KB to about 254 KB; the scanner and QR-generation code are separate chunks.
- Fixed diary-photo cleanup when an upload or diary write fails, and made diary deletion remove the database row before attempting photo cleanup.
- Corrected the PWA manifest paths for Vite's hashed manifest asset and removed a duplicate stale public manifest.
- Updated the service-worker shell cache to include only stable shell URLs.
- Updated Supabase setup notes to reflect the removal of the code-change OTP gate.

## Verified checks

For code commit `b68d132519a53b10c3a497611389cc22da3da71c`:

- `npm test`: 8 tests passed, 0 failed.
- `npm run build`: passed; production PWA artifact uploaded by GitHub Actions.
- Supabase SQL parser and PL/pgSQL/feedback-privacy regression checks: passed.
- Deno type-check of both deployed Edge Functions: passed.

The README-only follow-up commit does not change the tested application code. No live Supabase integration test, browser/device test, or deployment has been performed.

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

1. Review the remaining app flows and Supabase policies against the agreed product requirements.
2. Expand automated checks for private-diary, photo-storage, guest, and admin boundaries.
3. Prepare safe, repeatable deployment and database-migration instructions without executing them.
4. After the required credentials/approvals are supplied, perform live integration tests and device tests.
