# JuvynDiary Supabase setup

This project uses Supabase for authentication, database access, and private photo storage. The browser may contain only the project URL and the anon/public key. **Never put the service_role key in web code, GitHub Pages, an APK, or a public repository.**

## Current status

- The SQL schema is in `supabase/schema.sql`. Code changes use the repository's normal review process; no email OTP approval gate is required.
- The web client is in `web/` and bundles its Supabase SDK locally; it does not need a third-party runtime JavaScript CDN.
- Account creation, email/password sign-in, public diary reading, private diary CRUD, and photo upload are wired in the client. The registration screen also exposes a resend-confirmation action; it calls Supabase Auth `resend({ type: "signup", email })` and does not bypass email confirmation.
- WeChat and QQ sign-in are placeholders until OAuth applications and callback URLs are configured.
- The administrator panel is role-gated by a server-side RPC. It can read security events and public-content reports, update report status through an audited RPC, and read its own action log. It has no policy for private diaries.
- The feedback screen calls the `submit-feedback` Edge Function. It checks the authenticated user, atomically reserves one of at most five daily submissions per account, runs AI moderation, and sends approved feedback through Resend. Rejected and moderation-failed attempts remain recorded and count toward the daily limit. If moderation is unavailable or any required secret is missing, it fails closed and sends no email.
- No production credentials are stored in this repository.

## Setup sequence

1. Create a Supabase project only after reviewing its current free-tier limits and data region. Do not upgrade to a paid plan without the owner's explicit approval.
2. Open the project's SQL Editor and run `schema.sql`.
3. In the same SQL Editor session, run `migrations/202612080001_harden_friend_requests.sql` to apply the additional friend-request authorization constraints.
4. Then run `migrations/202612080002_harden_content_reports.sql` to reject blank report reasons, prevent self-reporting, and limit duplicate reports.
5. Run `migrations/202612090001_revoke_public_rls_auto_enable.sql` to ensure the Supabase RLS auto-enable helper cannot be invoked directly by API roles. Confirm the function exists in the target Supabase project before applying it.
6. Run `migrations/202612090002_repair_login_failure_function.sql` to install the corrected masked-login audit function, especially if the initial schema was applied before this repair.
7. Run `migrations/202612100001_public_diary_comments.sql` to enable public-square comments and replies, enforce authenticated-only posting, validate reply targets, apply soft deletion, and rate-limit comment submissions.
8. In Authentication settings, configure the site URL and allowed redirect URLs for the eventual production domain.
9. Enable email confirmation and configure the email templates. Test registration, resend-confirmation, and sign-in using test accounts first. Supabase default SMTP is restricted to pre-authorized team addresses; configure a custom SMTP provider such as the existing Resend account before expecting public users to receive confirmation emails.
10. In the web build environment, set:
   - `VITE_SUPABASE_URL`: the project URL
   - `VITE_SUPABASE_ANON_KEY`: the anon/public key
11. The Supabase function settings in `config.toml` disable JWT verification only for the failed-login audit endpoint; feedback submission continues to require a valid JWT.
12. Deploy the failed-login audit function (it records only a masked email identifier, never a password or token):
   `supabase functions deploy record-login-failure`
13. Deploy the feedback Edge Function only after explicitly approving the AI moderation API usage and confirming the expected cost:
   ```sh
   supabase functions deploy submit-feedback
   supabase secrets set OPENAI_API_KEY=... RESEND_API_KEY=... RESEND_FROM_EMAIL=... FEEDBACK_TO_EMAIL=...
   ```
   Also verify the current OpenAI API pricing and the Resend free-tier limits before enabling it. Do not configure an API key that could create unapproved charges.
14. Build the web app from `web/` with `npm install` and `npm run build`.
15. Before storing real diaries, verify row-level security with at least two independent user accounts:
   - User A can read and edit A's private diary.
   - User B and an anonymous visitor cannot read A's private diary.
   - User B and anonymous visitors can read only public diaries.
   - User B cannot create, update, or delete A's diary or photos.
   - A public diary photo is readable only while it is linked to a public diary.
16. Add an administrator to `public.admin_users` only from the SQL Editor after verifying the correct account UUID. Admin access is deliberately limited to registration/login security events and public-content moderation records; failed sign-ins store only a masked email identifier. Admin access does not grant access to private diaries, passwords, or login tokens.

## Identity code and QR

The database trigger creates a unique user code from the database registration date (`YYYYMMDD`) plus a four-digit random number (`0000–9999`). It checks all 10,000 values in a randomized order and serializes concurrent allocation. If all values for that date are exhausted, it uses a documented fallback format `YYYYMMDD-XXXX-000001` with a global sequence suffix. A unique constraint remains the final guard. The QR token is a separate random UUID and contains no email, password, or access token.

## Important release gates

- A successful build does not mean the service is ready for public launch.
- Verify the exact legal requirements for the real operator, user-generated-content community, and each intended user region before deployment.
- A foreign server does not guarantee fast or uninterrupted access from mainland China. Test direct access on multiple mainland carriers; do not use evasion or circumvention techniques.
- Configure and test AI feedback moderation before enabling feedback delivery. If moderation is unavailable or errors, fail closed: do not send the feedback email.
- Configure Resend only with the free plan initially. Do not subscribe or exceed the previously approved budget without explicit consent.
- Do not store real private diary content until the two-account isolation tests pass.
