# JuvynDiary development status

Updated: 2026-12-10 (UTC+8)
Working branch: `feature/android-developer-test-apk`
Latest checked branch head: `b40d7bd510c6d5fc929bbc68c07e0be92994d843`

## Branch and pull request

- PR [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) remains Draft and unmerged. It still targets the older `feature/pwa-cross-platform-foundation` branch, not the current Android developer-test branch.
- Current branch is 106 commits ahead and 43 behind `feature/pwa-cross-platform-foundation`; the histories have diverged (merge base `e054b90ff4dd89b84e8d1e8075fb5984b95b00d4`). Do not merge or rebase automatically.
- Current branch is 290 commits ahead of `main` and 0 behind it (comparison checked against `main` at `367a1c5bcaf04d2d70546de353febd65649af808`).
- Resolve the PR/branch split only after reviewing the complete commit and file differences.

## Implemented

- Android developer-test APK opens in local-only preview mode without login. It stores test diaries/comments locally and does not initialize or call Supabase. Production PWA builds retain normal authentication.
- iPhone PWA safe-area and dynamic viewport support; Android WebView system-bar/display-cutout inset handling.
- Registration, email/password login, resend-confirmation flow, public diary feed, private diary CRUD, photo upload, social/friend functions, QR identity, reports, admin review, feedback UI, and public comments/replies are implemented in source. Live environment verification remains outstanding.
- Guest mode is read-only and limited to the public square; guests cannot publish, comment, use friend features, or submit feedback.
- Public diary feed uses an invoker-security view and a separate public display-name projection. User codes and QR tokens are not included in the public profile projection.
- Public comments support replies, soft deletion, and rate limiting. Guests can read but cannot post.
- Friend requests are created through an authenticated server-side RPC; direct client inserts are revoked. The RPC serializes both directions of a user pair and rejects existing friendships or pending requests.
- Admin functions are server-side role-checked and audited. Admin scope is limited to security events and public-content reports; no admin policy grants access to private diaries, passwords, or login tokens.
- Feedback submissions are authenticated, limited to five per rolling 24 hours per account, stored in a table inaccessible to browser roles, and sent through Resend only after moderation approval.
- Production PWA bundle scanning rejects server-secret environment names and Supabase service-role JWTs.
- QR generation/scanning libraries are lazy-loaded. Initial JavaScript bundle is approximately 254 KB (about 68 KB gzip).
- Photo upload failures clean up newly uploaded objects; temporary preview object URLs are revoked.

## Multi-provider AI feedback moderation

- Removed the single-vendor OpenAI dependency and added a configurable, vendor-neutral AI moderation router at `supabase/functions/submit-feedback/moderation.js`.
- Supported API protocols: OpenAI-compatible Chat Completions, Anthropic Messages, and Gemini generateContent. Providers are not restricted by brand; a new server-side adapter can be added for other protocols.
- Up to five configured free-tier providers are tried in order. Missing keys are skipped; timeout, rate limit, malformed output, and uncertain decisions fall through to the next provider.
- A rejection stops the chain. A feedback message is approved only by an explicit allow decision with model-reported confidence of at least 0.85 and no flagged categories. A prior category signal cannot be overridden by a later provider. If no safe conclusion is reached, the function fails closed and sends no email.
- Each provider request has an eight-second timeout. Provider keys stay in Supabase Edge Function secrets.
- Only the feedback text is sent to an AI provider; the user's email, account ID, private diaries, password, and access tokens are not included.
- The confidence value is self-reported by the model, not a calibrated probability or safety guarantee. Human reporting/review remains necessary.
- The `freeOnly: true` setting is an owner configuration assertion; it cannot detect a provider's billing plan. Only configure providers with a verified free-tier hard stop or billing disabled. No paid fallback, automatic top-up, or unapproved subscription is allowed.
- No AI provider credentials have been configured and no live AI API calls have been made.

## Automated validation

Latest AI-provider implementation commit: `2d61e9cf35c052c5a4d73e427f5382dbe95d0a61`.
Latest test/PWA validation commit: `7bf8863fc5f7eb68deec45bb6812be7f330b2f95`.

- PWA workflow run #256 on `b40d7bd510c6d5fc929bbc68c07e0be92994d843`: all 44 tests passed (0 failed), production PWA build succeeded, production bundle secret scan passed, and PWA artifact uploaded. The detailed job log confirms test cases 1–44 and `# pass 44`, `# fail 0`.
- Android developer APK workflow run #103 on the same commit: all web access-control tests, PWA asset build, packaged-web secret scan, Gradle setup, Android debug APK build, and developer APK artifact upload completed successfully. Artifact `JuvynDiary-Android-Developer-Test-APK` is 2,333,458 bytes, expires 2027-01-09, artifact archive digest `sha256:1e91340f5e0e2e03e1e71bfa83d54a6f3563804d371febdcb572d795cc14f7d5`. This digest is for the GitHub artifact archive, not a separately verified APK-file checksum.
- Edge Function Deno type-check run #117: passed for the feedback function and all moderation adapters.
- Backend SQL validation run #185: passed. No database schema changes were made as part of the AI moderation work.
- Android developer APK workflow run #97: passed; the 40-test suite, PWA asset build, secret scan, Android debug APK build, and artifact upload all succeeded. Artifact expires 2027-01-09; SHA-256 `287ca9575af533f2103c0b427c0b7e0c08d6cbd16c06e24b982778781060235d`.
- Tests include source-contract checks and mocked provider responses. The added Storage/diary checks inspect SQL policy source; they do not execute real two-account RLS or Storage integration. Tests do not replace live AI-provider integration or physical-device testing.

## Supabase and release boundaries

Read-only inspection on 2026-12-10 found the connected Supabase project healthy (PostgreSQL 17.12), but the JuvynDiary application schema is not deployed: `public.public_diaries` and `public.diary_comments` do not exist. The comments migration and public profile projection remain source-only.

- No live database schema changes have been made.
- The obsolete empty `public.code_change_otp_challenges` table remains; do not drop it without explicit approval.
- Do not apply schema/migrations, deploy Edge Functions, configure provider/Resend secrets, buy a domain/server, or enable paid services without the owner's explicit approval.
- Browser code may contain only the Supabase URL and publishable/anon key. Never expose the service-role key.
- SMTP/Resend, WeChat/QQ OAuth, owner admin UUID initialization, and actual AI-provider keys remain to be configured.
- Two-account RLS and photo-storage isolation tests must pass before storing real private diaries.
- Real iPhone Safari and Android browser tests, mainland-China multi-carrier direct-access tests, hosting/domain selection, and legal/privacy review remain release gates.
- The foreign server location alone cannot guarantee stable or fast access from mainland China.

## Next work

1. Install and test the latest developer APK on the user's Android device; the CI build does not prove physical-device behavior. Download artifact from [Android workflow run #103](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48473567893).
2. Review and test the complete private-diary and Storage RLS boundary; do not deploy schema until explicitly approved.
3. Verify candidate providers' current free quotas and billing hard-stop behavior, then configure keys only after the owner supplies/approves them.
4. Test the feedback moderation chain against real provider APIs and Resend only after configuration approval.
5. Resolve the old PR/current-branch divergence safely.
6. Complete real-device, hosting, legal, and privacy release checks before public launch.
