# JuvynDiary Supabase setup

This project uses Supabase for authentication, database access, and private photo storage. The browser may contain only the project URL and the anon/public key. **Never put the service_role key in web code, GitHub Pages, an APK, or a public repository.**

## Current status

- The SQL schema is in `supabase/schema.sql`. Code changes use the repository's normal review process; no email OTP approval gate is required.
- The web client is in `web/` and bundles its Supabase SDK locally; it does not need a third-party runtime JavaScript CDN.
- Account creation, email/password sign-in, public diary reading, private diary CRUD, and photo upload are wired in the client. The registration screen also exposes a resend-confirmation action; it calls Supabase Auth `resend({ type: "signup", email })` and does not bypass email confirmation.
- WeChat and QQ sign-in are placeholders until OAuth applications and callback URLs are configured.
- The administrator panel is role-gated by a server-side RPC. It can read security events and public-content reports, update report status through an audited RPC, and read its own action log. It has no policy for private diaries.
- The feedback screen calls the `submit-feedback` Edge Function. It checks the authenticated user, atomically reserves one of at most five daily submissions per account, tries a configurable pool of up to five explicitly free-tier AI providers, and sends approved feedback through Resend. The pool supports OpenAI-compatible Chat Completions, Anthropic Messages, and Gemini generateContent protocols. It is not restricted to a vendor brand; add providers using a supported protocol, or add a new server-side adapter when a provider uses a different protocol. Rejected and moderation-failed attempts remain recorded and count toward the daily limit. If no provider can return a high-confidence approval, it fails closed and sends no email.
- No production credentials are stored in this repository.

## Setup sequence

1. Create a Supabase project only after reviewing its current free-tier limits and data region. Do not upgrade to a paid plan without the owner's explicit approval.
2. Open the project's SQL Editor and run `schema.sql`.
3. In the same SQL Editor session, run `migrations/202612080001_harden_friend_requests.sql` to apply the additional friend-request authorization constraints.
4. Then run `migrations/202612080002_harden_content_reports.sql` to reject blank report reasons, prevent self-reporting, and limit duplicate reports.
5. Run `migrations/202612090001_revoke_public_rls_auto_enable.sql` to ensure the Supabase RLS auto-enable helper cannot be invoked directly by API roles. Confirm the function exists in the target Supabase project before applying it.
6. Run `migrations/202612090002_repair_login_failure_function.sql` to install the corrected masked-login audit function, especially if the initial schema was applied before this repair.
7. Run `migrations/202612100001_public_diary_comments.sql` to enable public-square comments and replies, enforce authenticated-only posting, validate reply targets, apply soft deletion, and rate-limit comment submissions.
8. Run `migrations/202612100002_public_diary_view_omit_owner_uuid.sql` to remove the internal account UUID from the public diary projection. This migration drops and recreates only the public view, then reapplies its read grants.
10. Run `migrations/202612100003_restrict_public_table_reads.sql` after the two public-diary view migrations. It removes direct public-table access to internal profile/comment data, rebuilds the safe public diary/comment projections, and restores narrowly scoped storage/comment/report policies. Verify the public plaza, comments, replies, and public-photo access after this migration before opening the service to users.
10. In Authentication settings, configure the site URL and allowed redirect URLs for the eventual production domain.
11. Enable email confirmation and configure the email templates. Test registration, resend-confirmation, and sign-in using test accounts first. Supabase default SMTP is restricted to pre-authorized team addresses; configure a custom SMTP provider such as the existing Resend account before expecting public users to receive confirmation emails.
12. In the web build environment, set:
   - `VITE_SUPABASE_URL`: the project URL
   - `VITE_SUPABASE_ANON_KEY`: the anon/public key
13. The Supabase function settings in `config.toml` disable JWT verification only for the failed-login audit endpoint; feedback submission continues to require a valid JWT.
14. Deploy the failed-login audit function (it records only a masked email identifier, never a password or token):
   `supabase functions deploy record-login-failure`
15. Configure the AI moderation provider pool and deploy the feedback Edge Function:
   - Set `AI_MODERATION_PROVIDERS` to a JSON array of at most five provider objects. Each object must contain `id`, `endpoint` (full HTTPS provider endpoint), `model`, `apiKeyEnv` (an environment-variable name beginning with `AI_MODERATION_KEY_`), and `freeOnly: true`. The optional `protocol` field selects the API adapter and defaults to `openai-chat`. Supported protocols are `openai-chat` (endpoint path ends in `/chat/completions`), `anthropic-messages` (endpoint path ends in `/v1/messages`), and `gemini-generate-content` (Gemini model `:generateContent` endpoint). `openai-chat` is the default if `protocol` is omitted.
   - Store each provider key separately in Supabase Edge Function secrets, using the exact `apiKeyEnv` name. Example names: `AI_MODERATION_KEY_DOUBAO`, `AI_MODERATION_KEY_DEEPSEEK`, `AI_MODERATION_KEY_GEMINI`, `AI_MODERATION_KEY_ANTHROPIC`, `AI_MODERATION_KEY_GROQ`, or any future provider using a supported protocol.
   - Example configuration shape (replace example endpoints and model IDs with each provider's current official endpoint and free model):
     ```json
     [
       {"id":"doubao","protocol":"openai-chat","endpoint":"https://PROVIDER-HOST/v1/chat/completions","model":"YOUR_FREE_MODEL","apiKeyEnv":"AI_MODERATION_KEY_DOUBAO","freeOnly":true},
       {"id":"deepseek","protocol":"openai-chat","endpoint":"https://PROVIDER-HOST/v1/chat/completions","model":"YOUR_FREE_MODEL","apiKeyEnv":"AI_MODERATION_KEY_DEEPSEEK","freeOnly":true},
       {"id":"gemini","protocol":"gemini-generate-content","endpoint":"https://generativelanguage.googleapis.com/v1beta/models/YOUR_MODEL:generateContent","model":"YOUR_MODEL","apiKeyEnv":"AI_MODERATION_KEY_GEMINI","freeOnly":true}
     ]
     ```
   - Configure only services/models whose free tier has a hard stop or whose billing is disabled with no paid fallback. The `freeOnly` flag is an owner configuration assertion, not a way to detect a provider's billing plan or guarantee that a vendor will never charge after its quota; verify the vendor's current quota, billing switch, and terms before adding it.
   - The router tries configured providers in order, skips missing keys, falls through on timeout, rate limits, malformed responses, or uncertain/low-confidence decisions, and accepts only an explicit allow with confidence at least 0.85. A rejection stops the chain. If every provider is unavailable or uncertain, the function fails closed and does not send an email. Each provider call has an 8-second timeout; at most five providers are attempted in one submission to keep Edge Function execution bounded. The confidence value is self-reported by the model, not a calibrated probability or safety guarantee; the threshold is only an additional guardrail, and normal user reporting/admin review remains necessary.
   - The moderation request contains only the feedback text. It does not send the user's email, account ID, private diaries, passwords, or access tokens to an AI provider.
   - Keep Resend on the approved free plan initially. Configure the delivery secrets and deploy:
     ```sh
     supabase secrets set AI_MODERATION_PROVIDERS='[...]' AI_MODERATION_KEY_DOUBAO=... AI_MODERATION_KEY_DEEPSEEK=... RESEND_API_KEY=... RESEND_FROM_EMAIL=... FEEDBACK_TO_EMAIL=...
     supabase functions deploy submit-feedback
     ```
   - Never add a paid-only provider or enable paid fallback without the owner's explicit approval.
16. Build the web app from `web/` with `npm install` and `npm run build`.
17. Before storing real diaries, verify row-level security with at least two independent user accounts:
   - User A can read and edit A's private diary.
   - User B and an anonymous visitor cannot read A's private diary.
   - User B and anonymous visitors can read only public diaries.
   - User B cannot create, update, or delete A's diary or photos.
   - A public diary photo is readable only while it is linked to a public diary.
18. Add an administrator to `public.admin_users` only from the SQL Editor after verifying the correct account UUID. Admin access is deliberately limited to registration/login security events and public-content moderation records; failed sign-ins store only a masked email identifier. Admin access does not grant access to private diaries, passwords, or login tokens.

## Identity code and QR

The database trigger creates a unique user code from the database registration date (`YYYYMMDD`) plus a four-digit random number (`0000–9999`). It checks all 10,000 values in a randomized order and serializes concurrent allocation. If all values for that date are exhausted, it uses a documented fallback format `YYYYMMDD-XXXX-000001` with a global sequence suffix. A unique constraint remains the final guard. The QR token is a separate random UUID and contains no email, password, or access token.

## Important release gates

- A successful build does not mean the service is ready for public launch.
- Verify the exact legal requirements for the real operator, user-generated-content community, and each intended user region before deployment.
- A foreign server does not guarantee fast or uninterrupted access from mainland China. Test direct access on multiple mainland carriers; do not use evasion or circumvention techniques.
- Configure and test at least one free-tier AI feedback moderation provider before enabling feedback delivery. The router supports up to five OpenAI-compatible providers; if all are unavailable, rate-limited, uncertain, or missing keys, fail closed and do not send the feedback email. The `freeOnly` flag does not enforce vendor billing, so verify free-tier hard-stop settings and never enable paid fallback without explicit approval.
- Configure Resend only with the free plan initially. Do not subscribe or exceed the previously approved budget without explicit consent.
- Do not store real private diary content until the two-account isolation tests pass.
