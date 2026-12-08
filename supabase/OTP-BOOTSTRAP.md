# One-time bootstrap for the JuvynDiary email OTP gate

This PR contains only the minimum infrastructure needed to start the owner's email approval gate. It is the one-time GitHub manual-review exception explicitly authorized by the repository owner. It does not include the wider PWA/application feature work in PR #2.

## Included

- `supabase/migrations/202612080003_code_change_otp.sql`: private OTP challenge storage and atomic database limits.
- `supabase/functions/code-change-otp/index.ts`: request and verify endpoint, plus its self-hosted approval page.
- `.github/workflows/request-email-otp.yml`: requests approval for the exact head SHA on every PR targeting `main`. It uses `pull_request_target` without checking out or executing PR code.
- `.github/workflows/validate-otp-gate.yml`: type-checks the Edge Function and exercises the migration and database guards.
- `supabase/config.toml`: permits the public OTP verification endpoint to receive requests without a Supabase user JWT; the six-digit one-time code is the approval credential.

## Owner setup after manually reviewing and merging this bootstrap PR

Do not merge PR #2 or any other application-code PR until every step below is complete and tested.

1. In the existing Supabase project, open SQL Editor and run only `supabase/migrations/202612080003_code_change_otp.sql`. Do not run the full application `schema.sql` as part of this bootstrap.
2. Deploy the Edge Function named `code-change-otp` from `supabase/functions/code-change-otp/index.ts`. Configure `verify_jwt = false` for this function as shown in `supabase/config.toml`.
3. In Supabase Edge Function secrets, configure:
   - `RESEND_API_KEY`
   - `RESEND_FROM_EMAIL` (a sender address already verified with Resend)
   - `OTP_WEBHOOK_SECRET` (a new, high-entropy random secret)
   - `OTP_HASH_SECRET` (a different high-entropy random secret)
   - `GITHUB_STATUS_TOKEN` (fine-grained token scoped only to this repository, with Pull requests: read-only and Commit statuses: read/write)
   Supabase automatically supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Never place the service-role key in a browser, GitHub Actions secret, source file, or chat.
4. In GitHub repository Settings → Secrets and variables → Actions, add:
   - `JUVYN_OTP_FUNCTION_URL`: `https://oqkrruvxkzmrzosphxzo.supabase.co/functions/v1/code-change-otp`
   - `JUVYN_OTP_WEBHOOK_SECRET`: exactly the same value as Supabase `OTP_WEBHOOK_SECRET`.
5. In GitHub Settings → Rules → Rulesets (or Branches → Branch protection rules), protect `main`: require pull requests; require the commit status context `JuvynDiary/email-otp`; require the relevant build and validation checks as appropriate; and configure the rule so nobody can bypass it, including repository administrators (no bypass actors / enable the option that prevents bypassing the rules). Do not create an administrator or maintainer bypass exception: every code change must pass the email OTP status. The GitHub administrator must configure this; the connected coding integration cannot change repository administration settings.
6. Only after the function, email delivery, and GitHub status writing have been tested should the owner treat the gate as active. Then make a harmless test PR, verify that at least one configured inbox receives the code, and confirm that either inbox can approve the exact commit. Delivery to both inboxes is attempted, but a temporary failure at one inbox does not block approval through the other. Test wrong codes, the five-attempt limit, expiry, replay rejection, and a changed PR head SHA.
7. Once the gate is active, PR #2 must receive a new commit or be synchronized so the workflow from `main` runs for its latest head SHA. It must receive a successful `JuvynDiary/email-otp` status before it can be merged.

## Security properties

- Approver inboxes are fixed in the function: `emmamaker659@gmail.com` and `2601705048@qq.com`. Either one may approve.
- The same randomly generated six-digit code is delivered separately to both inboxes; one successful verification approves that exact PR head SHA.
- Codes expire after 10 minutes, are stored only as an HMAC-SHA256 hash, allow at most five incorrect attempts, and are single-use.
- At most three challenges can be created per PR in ten minutes, enforced with a transaction-scoped advisory lock.
- The function re-reads the GitHub PR and verifies its current head SHA before setting the success status.
- The challenge table has RLS enabled; client roles have no table privileges. Only the service role has the required table access.
- The workflow never checks out, builds, or executes code from the PR. It sends only the repository, PR number, and event head SHA to the fixed Edge Function.
- Missing secrets or failed email/status operations fail closed.

## Cost and secret handling

Keep Resend on the free plan. Do not buy a domain, subscribe, upgrade, or enable a paid service without the owner's explicit approval. A verified sender is required by Resend; if no already-verified sender is available, stop before activation and discuss a free alternative. Never paste API keys, tokens, app passwords, OTP codes, or other secrets into ChatGPT.
