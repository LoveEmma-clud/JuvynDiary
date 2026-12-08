# JuvynDiary Supabase setup

This project uses Supabase for authentication, database access, and private photo storage. The browser may contain only the project URL and the anon/public key. **Never put the service_role key in web code, GitHub Pages, an APK, or a public repository.**

## Current status

- The SQL schema is in `supabase/schema.sql`.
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
5. In Authentication settings, configure the site URL and allowed redirect URLs for the eventual production domain.
6. Enable email confirmation and configure the email templates. Test registration, resend-confirmation, and sign-in using test accounts first. Supabase default SMTP is restricted to pre-authorized team addresses; configure a custom SMTP provider such as the existing Resend account before expecting public users to receive confirmation emails.
7. In the web build environment, set:
   - `VITE_SUPABASE_URL`: the project URL
   - `VITE_SUPABASE_ANON_KEY`: the anon/public key
8. The Supabase function settings in `config.toml` disable JWT verification only for the failed-login audit endpoint; feedback submission continues to require a valid JWT.
9. Deploy the failed-login audit function (it records only a masked email identifier, never a password or token):
   `supabase functions deploy record-login-failure`
10. Deploy the feedback Edge Function only after explicitly approving the AI moderation API usage and confirming the expected cost:
   ```sh
   supabase functions deploy submit-feedback
   supabase secrets set OPENAI_API_KEY=... RESEND_API_KEY=... RESEND_FROM_EMAIL=... FEEDBACK_TO_EMAIL=...
   ```
   Also verify the current OpenAI API pricing and the Resend free-tier limits before enabling it. Do not configure an API key that could create unapproved charges.
11. Build the web app from `web/` with `npm install` and `npm run build`.
12. Before storing real diaries, verify row-level security with at least two independent user accounts:
   - User A can read and edit A's private diary.
   - User B and an anonymous visitor cannot read A's private diary.
   - User B and anonymous visitors can read only public diaries.
   - User B cannot create, update, or delete A's diary or photos.
   - A public diary photo is readable only while it is linked to a public diary.
13. Add an administrator to `public.admin_users` only from the SQL Editor after verifying the correct account UUID. Admin access is deliberately limited to registration/login security events and public-content moderation records; failed sign-ins store only a masked email identifier. Admin access does not grant access to private diaries, passwords, or login tokens.

## Identity code and QR

The database trigger creates a unique user code from the database registration date (`YYYYMMDD`) plus a four-digit random number (`0000–9999`). It checks all 10,000 values in a randomized order and serializes concurrent allocation. If all values for that date are exhausted, it uses a documented fallback format `YYYYMMDD-XXXX-000001` with a global sequence suffix. A unique constraint remains the final guard. The QR token is a separate random UUID and contains no email, password, or access token.

## Important release gates

- A successful build does not mean the service is ready for public launch.
- Verify the exact legal requirements for the real operator, user-generated-content community, and each intended user region before deployment.
- A foreign server does not guarantee fast or uninterrupted access from mainland China. Test direct access on multiple mainland carriers; do not use evasion or circumvention techniques.
- Configure and test AI feedback moderation before enabling feedback delivery. If moderation is unavailable or errors, fail closed: do not send the feedback email.
- Configure Resend only with the free plan initially. Do not subscribe or exceed the previously approved budget without explicit consent.
- Do not store real private diary content until the two-account isolation tests pass.

## Owner email approval for GitHub code changes

The repository now contains the implementation, but this gate is **not active until the external secrets and GitHub main-branch rules are configured**. The two authorized inboxes are fixed in the Edge Function:
- `emmamaker659@gmail.com`
- `2601705048@qq.com`

Either inbox may approve a request. A six-digit code is sent separately to both inboxes. It expires after 10 minutes, allows at most five attempts, and is single-use. The challenge is bound to the exact PR head SHA. A new commit requires a new challenge. The function atomically enforces at most three requests per PR in ten minutes, re-reads the PR from GitHub before accepting the code, and writes the `JuvynDiary/email-otp` commit status only after successful verification.

### Required setup (no secrets in source control or chat)

1. Deploy the schema update by running the latest `supabase/schema.sql` in the Supabase SQL Editor. The OTP table has RLS enabled and no client-role policies or grants.
2. Deploy the function:
   `supabase functions deploy code-change-otp`
3. In Supabase Edge Function secrets, configure:
   - `RESEND_API_KEY`: existing Resend API key (start on the free plan; do not upgrade without approval).
   - `RESEND_FROM_EMAIL`: verified sender address in Resend.
   - `OTP_WEBHOOK_SECRET`: a newly generated high-entropy random secret.
   - `OTP_HASH_SECRET`: a separate newly generated high-entropy random secret.
   - `GITHUB_STATUS_TOKEN`: a GitHub fine-grained token limited to this repository, with Pull requests: read-only and Commit statuses: read/write.
   The function itself serves the approval page on its GET endpoint; no separate `APPROVAL_PAGE_URL` secret is read by the current implementation.
   Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put the service-role key in the browser.
4. In GitHub repository Settings → Secrets and variables → Actions → New repository secret, configure:
   - `JUVYN_OTP_FUNCTION_URL`: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/code-change-otp`
   - `JUVYN_OTP_WEBHOOK_SECRET`: the same value as Supabase `OTP_WEBHOOK_SECRET`.
5. Add the GitHub Actions secrets above. The `pull_request_target` workflow is already present on `main`. For the currently open PR #2, after adding the secrets, push a new commit to its feature branch (or otherwise synchronize the PR) to trigger a fresh approval request for that exact head SHA; do not rely on re-running a push-triggered workflow. Future PRs request codes automatically through `pull_request_target`. In GitHub Settings → Rules → Rulesets (or Branches → Branch protection rules), protect `main`, require pull requests and require the status check named exactly `JuvynDiary/email-otp`. Also require the backend SQL validation and Edge Functions validation checks. Do not allow bypass for ordinary contributors. GitHub administrator access is required; the current connected GitHub integration cannot configure repository administration settings.
6. The approval link in the email opens the Edge Function's own approval page (`/functions/v1/code-change-otp?challenge=...`); the current function does not depend on the web app's `/approve.html` page. The web app still needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for its normal client functions. The public anon key is not a secret; never expose the service-role key.
7. Test with a non-production PR: both authorized inboxes receive the approval email, either inbox can open the function-hosted approval page at `/functions/v1/code-change-otp?challenge=...` and submit the code, wrong codes fail, a code expires, replay fails, and changing the PR head SHA requires a new code. Confirm that the required status stays pending until verification and becomes success only for the verified SHA.

The request workflow uses `pull_request_target` but does not check out or execute PR code. Keep it that way. Do not add checkout or run untrusted PR scripts to this workflow. Until all steps above are completed and tested, the email approval gate must be treated as **not enabled** and no claim should be made that main is protected by it.
