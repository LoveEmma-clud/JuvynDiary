# JuvynDiary development status

Updated: 2026-12-10 (UTC+8)
Working branch: `feature/android-developer-test-apk`
Latest code-validation commit: `80862b0d8426e232b6994ed4d9c16b38823672e9`

## Branch and pull request

- PR [#2](https://github.com/LoveEmma-clud/JuvynDiary/pull/2) remains Draft and unmerged. It still targets the older `feature/pwa-cross-platform-foundation` branch, not the current Android developer-test branch.
- Current branch and `feature/pwa-cross-platform-foundation` have diverged (merge base `e054b90ff4dd89b84e8d1e8075fb5984b95b00d4`). Do not merge or rebase automatically.
- Current development branch is ahead of `main`; preserve the branch split and do not merge/rebase automatically.
- Resolve the PR/branch split only after reviewing the complete commit and file differences.

## Implemented

- Android developer-test APK opens in local-only preview mode without login. It stores test diaries/comments locally and does not initialize or call Supabase. Production PWA builds retain normal authentication.
- iPhone PWA safe-area and dynamic viewport support, including landscape left/right content insets for display cutouts; Android WebView system-bar/display-cutout inset handling.
- Registration, email/password login, resend-confirmation flow, public diary feed, private diary CRUD, photo upload, social/friend functions, QR identity, reports, admin review, feedback UI, and public comments/replies are implemented in source. Live environment verification remains outstanding.
- Guest mode is read-only and limited to the public square; guests cannot publish, comment, use friend features, or submit feedback.
- Public diary and comment feeds use security-barrier owner-executed views with explicit public-only filters and restricted column projections. Direct SELECT on `public_profile_names` is revoked; the base `diaries` table is owner-only for authenticated users and not readable by anon; the base `diary_comments` table is not directly readable by browser roles. This closes UUID leakage paths through base-table queries while preserving public feeds through the safe views. The views' explicit public filters and owner execution are intentional and require real two-account RLS/Storage validation before production use.
- Public comments support replies, soft deletion, and rate limiting. Guests can read but cannot post.
- Friend requests are created through an authenticated server-side RPC; direct client inserts are revoked. The RPC serializes both directions of a user pair and rejects existing friendships or pending requests.
- Admin functions are server-side role-checked and audited. Admin scope is limited to security events and public-content reports; no admin policy grants access to private diaries, passwords, or login tokens.
- Feedback submissions are authenticated, limited to five per rolling 24 hours per account, stored in a table inaccessible to browser roles, and sent through Resend only after moderation approval.
- Production PWA bundle scanning rejects server-secret environment names and Supabase service-role JWTs.
- QR generation/scanning libraries are lazy-loaded. Initial JavaScript bundle is approximately 254 KB (about 68 KB gzip).
- Photo upload failures clean up newly uploaded objects; temporary preview object URLs are revoked.
- Diary photo links use five-minute signed Storage URLs instead of one-hour links. When a rendered photo URL expires or fails, the app now attempts one refresh using the corresponding object path; it does not loop or run in developer-local preview. Signed URLs remain bearer links and cannot be individually revoked.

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

## Settings page

- Added a dedicated Settings entry inside the existing My page; the five-item bottom navigation remains unchanged.
- Font size, reduced-motion preference, and default visibility for newly created diaries are editable and saved locally on the current device only. The default visibility does not modify existing diaries and can still be changed per diary before saving.
- Account email and sign-out are available in Settings. Push notifications are explicitly marked as not yet integrated; no nonfunctional notification toggle is shown.
- Settings are device-local preferences, not cloud-synced account settings. No database schema, migrations, production secrets, or server deployment were changed.

## Sakura UI progress

- The initial global Sakura palette is applied across the shared app shell and reusable controls; the install theme color and PWA manifest background/theme colors use the same ivory-pink surface.
- The current refinement adds two low-opacity CSS sakura petals with compositor-only drift, decorative pointer-events disabled, and automatic suppression under `prefers-reduced-motion`.
- Shared navigation and primary controls now have a 44px minimum touch target. Existing iOS safe-area CSS and Android native WebView WindowInsets remain in place; CSS regression tests guard the safe-area selectors.
- User-uploaded image themes, AI-generated custom themes, theme saving/switching, and user-defined visual styles are explicitly out of scope until the owner asks to resume them.
- This is a visual implementation milestone only. Physical iPhone/Android layout and appearance still require real-device verification.

## Automated validation

Latest AI-provider implementation commit: `2d61e9cf35c052c5a4d73e427f5382dbe95d0a61`.
Latest test/PWA validation commit: pending settings-page CI.

- PWA workflow run [#272](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48483344415) on commit `80862b0d8426e232b6994ed4d9c16b38823672e9`: all 48 tests passed (0 failed), production PWA build succeeded, production bundle secret scan passed, and artifact uploaded.
- Android developer APK workflow run [#129](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48483344386) on the same commit: all 48 tests passed (0 failed), packaged-web secret scan passed, Android debug APK built, and artifact uploaded. Artifact size 2,333,561 bytes; expires 2027-01-09; archive digest `sha256:33795477e7bd832b012ec72939f590d93cf4bb963a74b281cb6235bae68f18f0` (archive digest, not a separately verified APK-file checksum).
- Backend SQL validation run [#195](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48483221987) passed on commit `62121ead830573f157e764e4e963b6150cdbd58e`; all SQL files, including migration `202612100003_restrict_public_table_reads.sql`, parsed successfully.
- PWA workflow run [#270](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48482795432) on commit `4c6ee81c3fecf60ec88fbf626e520490a9712786`: all 47 tests passed (0 failed), production PWA build succeeded, production bundle secret scan passed, and artifact uploaded.
- Android developer APK workflow run [#126](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48482795353) on the same commit: all 47 tests passed (0 failed), packaged-web secret scan passed, Android debug APK built, and artifact uploaded. Artifact size 2,333,561 bytes; expires 2027-01-09; archive digest `sha256:0c864aa455d55146b2d6431bb8a9c8e83743e6d71d47501538b8214b17068c68` (archive digest, not a separately verified APK-file checksum).
- Backend SQL validation run [#194](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48482731555) passed on the privacy-hardening migration set, including parsing every SQL file and PL/pgSQL contract checks.
- PWA workflow run [#262](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48475674343) on privacy-hardening commit `b791a43b34c85a05a7c53d2296f02971e0467125`: all 46 tests passed (0 failed), production PWA build succeeded, production bundle secret scan passed, and the PWA artifact uploaded.
- Android developer APK workflow run [#113](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48475675263) on the same commit: all 46 tests passed (0 failed), PWA assets built, packaged-web secret scan passed, Android debug APK built, and artifact uploaded. Artifact `JuvynDiary-Android-Developer-Test-APK` is 2,333,489 bytes, expires 2027-01-09, and its GitHub artifact archive digest is `sha256:52d49c20e61a4f3991de5e282daf3261e7c180b53c673eea4f0c7f1b95af7647` (archive digest, not a separately verified APK-file checksum).
- Backend SQL validation run [#189](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48475731097) passed, including the new public-view privacy migration syntax.
- Edge Function Deno type-check run #117: passed for the feedback function and all moderation adapters.
- Backend SQL validation run #185: passed. No database schema changes were made as part of the AI moderation work.
- Android developer APK workflow run #97: passed; the 40-test suite, PWA asset build, secret scan, Android debug APK build, and artifact upload all succeeded. Artifact expires 2027-01-09; SHA-256 `287ca9575af533f2103c0b427c0b7e0c08d6cbd16c06e24b982778781060235d`.
- Tests include source-contract checks and mocked provider responses. The added Storage/diary checks inspect SQL policy source; they do not execute real two-account RLS or Storage integration. Tests do not replace live AI-provider integration or physical-device testing.

## Supabase and release boundaries

Read-only inspection on 2026-12-10 found the connected Supabase project healthy (PostgreSQL 17.12), but the JuvynDiary application schema is not deployed: `public.public_diaries` and `public.diary_comments` do not exist. The comments migration, public profile projection, and new owner-UUID-removal migration remain source-only; none has been applied to the connected production database.

- No live database schema changes have been made.
- The obsolete empty `public.code_change_otp_challenges` table remains; do not drop it without explicit approval.
- Do not apply schema/migrations, deploy Edge Functions, configure provider/Resend secrets, buy a domain/server, or enable paid services without the owner's explicit approval.
- Browser code may contain only the Supabase URL and publishable/anon key. Never expose the service-role key.
- SMTP/Resend, WeChat/QQ OAuth, owner admin UUID initialization, and actual AI-provider keys remain to be configured.
- Two-account RLS and photo-storage isolation tests must pass before storing real private diaries.
- Real iPhone Safari and Android browser tests, mainland-China multi-carrier direct-access tests, hosting/domain selection, and legal/privacy review remain release gates.
- The foreign server location alone cannot guarantee stable or fast access from mainland China.

## Next work

- CI now validates photo URL refresh and public-view/table-grant privacy contracts. Real two-account RLS and Storage isolation remain release gates; the new views and migrations have not been applied to the connected Supabase project.

1. Install and test the latest developer APK on the user's Android device; the CI build does not prove physical-device behavior. Download it from [Android workflow run #129](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48483344386).
2. After explicit owner approval only, apply the initial schema and migrations `202612100001`–`202612100003` in order; then complete two-account RLS and Storage isolation tests. None has been applied to the connected project.
3. Verify candidate providers' current free quotas and billing hard-stop behavior, then configure keys only after the owner supplies/approves them.
4. Test the feedback moderation chain against real provider APIs and Resend only after configuration approval.
5. Resolve the old PR/current-branch divergence safely.
6. Complete real-device, hosting, legal, and privacy release checks before public launch.
