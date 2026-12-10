# JuvynDiary development status

Updated: 2026-12-10 (UTC+8)
Working branch: `feature/android-developer-test-apk`
Latest checked branch head: `7bf8863fc5f7eb68deec45bb6812be7f330b2f95`

## Branch and pull request

- PR [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) remains Draft and unmerged. It still targets the older `feature/pwa-cross-platform-foundation` branch, not the current Android developer-test branch.
- Current branch is 99 commits ahead and 43 behind the old PWA branch; the histories have diverged. Do not merge or rebase automatically.
- Current branch is 283 commits ahead of `main` and 0 behind it.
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
Latest test/PWA validation commit: `a817271ee4679eaff693b7d8f2c9de0058a13be4`.

- PWA workflow run #250: 37 tests passed, 0 failed; production PWA build and bundle secret scan passed. Three additional static security-contract tests now cover private diary row policies, private photo Storage policies, and signed-photo URL authorization; the 40-test suite is awaiting a fresh CI result. Android build #95 caught a syntax error in the first draft of the new regex-based assertions; these assertions were rewritten as literal source-contract checks in commit `7bf8863fc5f7eb68deec45bb6812be7f330b2f95`. The previous failure is not being counted as a pass.
- Edge Function Deno type-check run #117: passed for the feedback function and all moderation adapters.
- Backend SQL validation run #185: passed. No database schema changes were made as part of the AI moderation work.
- Android developer APK workflow run #87: passed; the 37-test suite, PWA asset build, secret scan, Android debug APK build, and artifact upload all succeeded. Artifact expires 2027-01-08; SHA-256 `9af50857d5a80c6cb360276683093f69343529758e87d6072dd6a392a009c247`.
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

1. Install and test the latest developer APK on the user's Android device; the CI build does not prove physical-device behavior.
2. Review and test the complete private-diary and Storage RLS boundary; do not deploy schema until explicitly approved.
3. Verify candidate providers' current free quotas and billing hard-stop behavior, then configure keys only after the owner supplies/approves them.
4. Test the feedback moderation chain against real provider APIs and Resend only after configuration approval.
5. Resolve the old PR/current-branch divergence safely.
6. Complete real-device, hosting, legal, and privacy release checks before public launch.
