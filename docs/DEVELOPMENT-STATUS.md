## 2027-01-02 — authenticated static requests bypass service-worker cache

- Hardened `web/sw.js`: same-origin GET requests carrying an `Authorization` header are now bypassed before the static-asset cache path, preventing explicitly authenticated responses from entering shared Cache Storage.
- Added a runtime service-worker regression in `web/tests/service-worker-fetch-policy.test.js` that verifies an authorization-bearing image request is neither fetched nor cached by the service worker.
- Updated the source-contract assertion to match the stronger cache policy.
- Commits on `feature/android-developer-test-apk`: `a28a2eb4e379bbe7e2b3d24045e6bfbd0184b919`, `d38ecf2dc83afa8b997383ccd86d7aeaa106b8c4`, and regression-contract correction `1d9e65bd049fb7b5e13a8fac49187b28fe13a2fb`.
- PWA workflow [#53259163893](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53259163893) succeeded: 184/184 tests, production PWA build, server-secret scan, and artifact upload passed. PWA artifact [18449771729](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53259163893/artifacts/18449771729), 293,820 bytes; digest `sha256:a3fbdd6ec35c0c36cfec7e1583ebce77e8b3b98494e70d6e3dd6b5f4f7605d51`.
- Android developer-test workflow [#53259163908](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53259163908) succeeded: access-control tests, production PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation contract, Gradle debug APK build, and artifact upload passed. APK artifact [18449118824](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53259163908/artifacts/18449118824), 2,418,674 bytes; digest `sha256:2b875ea751215bd25ec6b4e4a0887f31a40cb0cfc963a763939f0fd030128c99`.
- Automated tests/build/artifact validation only. No physical-device install, live Supabase two-account RLS/Storage test, production migration, secret change, deployment, or paid service was performed.

## 2027-01-02 — service-worker cache contract regressions corrected and PWA verified

- Fixed the malformed escaped newline in `web/tests/service-worker-cache-isolation.test.js` that caused the 2027-01-01 CI run to fail during module parsing.
- Aligned the cache-version assertion with the current `juvyndiary-shell-v14` cache namespace.
- Updated security-contract tests to match the deliberate network-first navigation policy: navigation documents are not treated as cacheable static assets; only same-origin static GET assets enter the app cache. The service-worker test now checks the separate static-asset guard.
- Test commits on `feature/android-developer-test-apk`: `a568ccd800409471483bedbacff08a7d6b05578d`, `285be6d0bb60f99f0a3fb86b49f2e0726d5e05ab`, `d1c0d4f583e8911b6a703e1a14b30ed0950abcee`, `376a11ede66c6ea7b426d745b0cc9205c271b083`, and final newline correction `780be58885080fba6091c9801338f66e79abd88f`.
- PWA workflow [#564](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53214854772) completed successfully on 2027-01-02: 183/183 tests passed, production PWA build passed, production bundle server-secret scan passed, and artifact upload passed.
- PWA artifact [18430449674](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53214854772/artifacts/18430449674), 293,755 bytes; digest `sha256:1dbb76401677d6fa9f7163579171db67e55e3c168e5efec3883b694ab0ec0569`.
- Android developer-test workflow [#524](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53214854707) was still running when this entry was written; do not claim a new APK until Gradle build and artifact upload complete.
- Automated CI/build evidence only. No physical-device install, live Supabase two-account RLS/Storage test, production migration, secret change, deployment, or paid service was performed.

## 2027-01-01 — offline navigation fallback regression and scoped cache URL

- Added a runtime service-worker regression that exercises an offline document navigation and confirms that the cached app shell is requested using an absolute URL resolved against `self.registration.scope`. This avoids passing a bare relative string to the Cache API.
- Updated `web/sw.js` to resolve the app-shell fallback against the active service-worker scope, and aligned the cache-isolation source-contract test and VM harness with that behavior.
- Code/test commits on `feature/android-developer-test-apk`: `ab9f6b9df49ee499cb84442c79723776c5f3e0e2`, `464257e1845723f62d47d94864e4f412dbbff363`, `c370dd77030b3bfa0679dbaa7df99e2048b1768e`, and `3794ab6a1ef40776688e64aaca4722deb061cd4d`.
- PWA workflow [#552](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53103335336) completed successfully on 2027-01-01: all privacy/access-control tests, production PWA build, production bundle server-secret scan, and PWA artifact upload passed.
- PWA artifact [18385954335](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53103335336/artifacts/18385954335), 293,662 bytes; digest `sha256:5f4994a4bc2d30f0a68f82bfe36fe6a3c9b4c4fb19dd0ba7dad087adca83d6ac`.
- Android developer-test workflow [#512](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53103335332) has passed web tests, PWA asset build, packaged-secret scan, and WebView lifecycle/back-navigation checks; Gradle debug APK build and artifact upload were still running when this entry was written. Do not claim a new APK until the run completes and its artifact is confirmed.
- Automated CI/build evidence only. No physical-device install, live Supabase two-account RLS/Storage test, production migration, secret change, deployment, or paid service was performed.

## 2027-01-01 — service-worker offline and failed-response regressions

- Extended `web/tests/service-worker-fetch-policy.test.js` with runtime service-worker regressions proving that unsuccessful same-origin static responses are not cached and that a previously cached static asset is returned when the network fails.
- Test commit: `decb949f3b9de5c29ef705688c9521e5c06c7b8c` on `feature/android-developer-test-apk`.
- PWA workflow [#549](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53053875806) completed successfully on 2026-12-31: privacy/access-control tests, production PWA build, production bundle secret scan, and PWA artifact upload all passed. PWA artifact [18365499223](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53053875806/artifacts/18365499223), 293,647 bytes; digest `sha256:13de12baed7681901bedefcfd8525fef297e63705076fcaa923c9efcc1e85813`.
- Android developer-test workflow [#507](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/53053875803) has passed web tests, production PWA asset build, packaged-secret scan, and WebView lifecycle/back-navigation contract; Gradle debug APK build and artifact upload were still in progress at this status update. Do not claim a new APK until the run completes and its artifact is confirmed.
- Automated CI/build evidence only. No physical-device installation, live Supabase two-account RLS/Storage test, production migration, secret change, deployment, or paid service was performed.

## 2026-12-31 — add runtime service-worker fetch-policy tests

- Added `web/tests/service-worker-fetch-policy.test.js` with a Node VM harness that exercises the actual service-worker fetch handler for three cases: API/JSON and JavaScript fallback requests plus POST writes are bypassed; cross-origin assets are not intercepted; successful same-origin static GET assets are cached.
- Test commits: `3373cf2a20f0afcbf535b474ea9a162b0b0b8bd4` and `039a3695cbb5f22a1d11e2e3f84439f4257cc798` (cross-realm Promise assertion correction), on `feature/android-developer-test-apk`.
- No workflow run was returned for the corrected test commit by the GitHub Actions commit-run lookup. Treat this new test as **not yet CI-validated**; the previously confirmed Android run #500 belongs to earlier head `702f68a883ec710c28a359b5daac2180a3d02cd3` and does not validate this new test.
- No backend, production database, secret, or deployment changes were made.

## 2026-12-31 — confirm corrected service-worker matcher and Android package

- Rechecked the corrected matcher commit `f7516365fcff45d6f119ae02406e4e28fc0f8841` and the branch's Android developer-test workflow run [#500](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52729664882).
- GitHub Actions confirms every step succeeded: web access-control tests, production PWA asset build, packaged server-secret scan, Android WebView lifecycle/back-navigation contract, Gradle debug APK build, and artifact upload.
- Confirmed Android artifact [18231826700](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52729664882/artifacts/18231826700), 2,418,381 bytes; archive digest `sha256:9ee3a2b9722dc2d818179e3d9b9106b4ccf862627d3575ac3607102cd39ee6f0d`.
- The workflow's artifact metadata identifies head commit `702f68a883ec710c28a359b5daac2180a3d02cd3` on `feature/android-developer-test-apk`. The earlier pending-validation note is superseded for this Android run.
- This confirms automated CI, PWA asset build, Android compilation, and artifact upload only. No standalone PWA artifact is claimed from this run; no physical-device install, live Supabase two-account RLS/Storage test, production migration, deployment, or paid service was performed.

## 2026-12-30 — service-worker static fallback matcher regression

- Added coverage to `web/tests/service-worker-cache-isolation.test.js` for the exact static-asset extension matcher used by the service worker: web manifests, icons, images and fonts are recognized, while JSON/API, CSV and JavaScript paths are not classified as fallback static assets.
- Test commit: `93615c64d660feeac8085104730377e7b2d048f8`. The first PWA and Android CI attempts correctly failed because the new test's matcher was over-escaped (172/173 passed before the test module parse error).
- Corrected the test matcher in follow-up commits `1e3b3b9313723c3feda5d172da4391cc0cf077a9` and `f7516365fcff45d6f119ae02406e4e28fc0f8841` on `feature/android-developer-test-apk`.
- **Validation pending:** no GitHub Actions run is currently associated with the corrected head commit. Do not treat the corrected regression as passing, and do not claim a new PWA or APK artifact from these commits.
- The last confirmed successful PWA and Android artifacts remain those recorded in the 2026-12-30 offline-cache namespace entry below. No physical-device install, live Supabase RLS/Storage validation, production migration, secret change, or deployment was performed.

## 2026-12-29 — feedback response isolation across account changes

- Hardened the feedback submit handler in `web/app.js`: it snapshots the authenticated user ID before invoking `submit-feedback`, then ignores both successful and failed asynchronous responses if the active session has changed or become a guest session. This prevents an old request from resetting or overwriting the next account's feedback form state.
- Added `web/tests/feedback-stale-session.test.js` with regressions for identity snapshot ordering, stale success responses, and stale failure responses.
- Runtime commit: `c96eae17a8f9cf61c05f2561df5858dde25f21e5`; focused regression test commit: `87aa86e686f7ebe7408320c81a388f48f8953600`; catch-path hardening: `4d6c4b77a2cbd091717fab227daeeae29dbdac47`; final test update: `8db9fb74dda4f665eaf388e16025279423252ba7`, all on `feature/android-developer-test-apk`.
- PWA workflow [#52504673479](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52504673479) succeeded on 2026-12-29: access-control test step, production PWA build, production-bundle secret scan, and artifact upload passed. PWA artifact [18137756687](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52504673479/artifacts/18137756687), 293,567 bytes; digest `sha256:66d1108ee0cba3973104707ef132b474f72f4f38fcdbc2e382d51bb038aee424`.
- Android developer APK workflow [#52504673466](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52504673466) succeeded on 2026-12-29: web access-control tests, PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation contract, Gradle debug APK build, and artifact upload passed. APK artifact [18136553992](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52504673466/artifacts/18136553992), 2,418,296 bytes; digest `sha256:e09b19a242444cb7cb20a0714ad374ae37c6d6510568a229e4e99151a1c54220`.
- Automated tests/build/artifact verification only. No physical-device install, live Supabase two-account RLS/Storage validation, production migration, secret change, deployment, or paid service was performed.

## 2026-12-28 — guest identity regression and cross-platform build verification

- Added a regression to `web/tests/guest-write-access.test.js` asserting guest entry remains an ephemeral, read-only mode: the guest branch does not initialize profile/user-code identity or local persistence, and guest sessions do not load personal diaries.
- Commit: `e61c435756faa5adee43a9d61effca40ce372905` on `feature/android-developer-test-apk`.
- PWA workflow [#529](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52274567006) passed: 169/169 tests, production PWA build, server-secret scan, and artifact upload. Artifact [18040932782](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52274567006/artifacts/18040932782), 293,501 bytes; digest `sha256:0c1b16f325f955a6d90a33c79180ee41116687c7edf1c4cec7c1684609bd3e24`.
- Android developer APK workflow [#473](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52274566971) passed: 169/169 tests, production PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation checks, Gradle debug APK build, and artifact upload. APK artifact [18042700004](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52274566971/artifacts/18042700004), 2,418,298 bytes; digest `sha256:a147358139ca07be3ccb3dec0d0bf0c787398c812d75ef63d4fac04955ed6ba1`.
- CI/build/artifact verification only. No Android/iPhone physical installation, live Supabase two-account RLS/Storage validation, production migration, or deployment was performed.

## 2026-12-27 — sign-out failure recovery and guest-write coverage

- Hardened the account logout flow: a Supabase sign-out error is now surfaced in an accessible status message on both the profile and settings entry points; local account state is retained when sign-out fails instead of falsely presenting the user as logged out.
- Added `web/tests/logout-error-recovery.test.js` to cover state retention and accessible error reporting, alongside the previously added `web/tests/guest-write-access.test.js` guest write guards.
- Runtime/UI/test commits: `9f8ee7232ae0723253ff2065720bfb8b967669c5`, `df7cd020a19530701eafd88e2f2af41966832261`, `bc817e5cea2fd6c689035c9a4258de300addf943`; follow-up security-contract matcher corrections: `5f36dcffdf663b79a4fb688cd44b0ab23d36c280`, `1012abaed24292f8bc495a92f025b99710f21870`, and `9e255dab4b995a53bd5ef4b40d854d7eab73e9bf`.
- The first CI attempt correctly exposed a stale source-contract assertion that expected the old one-line sign-out call. The test matcher was updated to validate the guarded try/catch behavior; a duplicate over-escaped matcher was removed. The final PWA workflow [#521](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071728353) passed access-control tests, production PWA build, server-secret scan, and artifact upload.
- Android developer-test workflow [#458](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071728346) completed successfully: all web access-control tests, production PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation checks, Gradle debug APK build, and artifact upload passed. APK artifact [17960404760](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071728346/artifacts/17960404760), 2,418,246 bytes; uploaded artifact digest `sha256:acdcb3b116d457dca3272f578af379bf5064ac3bb213c27b77db17058a5d85f4`.
- PWA artifact [17960633342](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071728353), 293,413 bytes; uploaded artifact digest `sha256:fdedd3c12cf31415cbdb2018033c97215661f09f6936d6d8155e611f0091b8fd`;
- Automated tests/build only; no physical-device installation, live Supabase sign-out integration, two-account RLS/Storage test, production migration, deployment, or paid service was performed.

## 2026-12-27 — guest write-access regression coverage

- Added `web/tests/guest-write-access.test.js` with four source-contract regressions: guest sessions do not receive comment/reply forms, do not reach cloud diary/photo writes, cannot submit feedback, and do not receive public-content report controls.
- Test commit: `9663d923c2621884180bf9418790719d56abf847` on `feature/android-developer-test-apk`.
- PWA workflow [#515](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071341094) completed successfully: privacy/access-control tests, production PWA build, packaged server-secret scan, and artifact upload passed. PWA artifact [17959509858](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071341094/artifacts/17959509858), 293,345 bytes.
- Android developer-test workflow [#451](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071341111) completed successfully: web access-control tests, PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation contract, Gradle debug APK build, and artifact upload passed. APK artifact [17959893736](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52071341111/artifacts/17959893736), 2,418,239 bytes.
- Automated source-contract/CI/build evidence only. No physical-device installation, visual inspection, live Supabase two-account RLS/Storage test, production migration, deployment, or paid service was performed.

## 2026-12-27 — private photo storage policy regression checks

- Added `web/tests/private-photo-storage-policy.test.js` to guard the private `diary-photos` bucket, owner-folder access, public-photo access through the safe `public_diaries` view, and authenticated owner-only diary-row reads.
- The first attempt failed because the newly-authored static matchers were over-escaped; corrected the test source and reran the workflows. The PWA workflow [#514](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52023975197) completed successfully, including privacy/access-control tests, production PWA build, and server-secret scan. Artifact [17941607681](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52023975197/artifacts/17941607681), 293,345 bytes.
- Android developer-test workflow [#447](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52023975256) completed successfully for commit `dd6e2e3f5fe0f8c4b84658819888a7e0b733dcea`: access-control tests, PWA build, secret scan, WebView lifecycle checks, Android debug APK build, and artifact upload all passed. APK artifact [17941049248](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52023975256/artifacts/17941049248), 2,418,239 bytes.
- These are source-contract and automated build checks. They do not replace a real two-account Supabase RLS/storage test or physical-device validation.

## 2026-12-26 — cross-tab preference clear recovery

- Updated the settings storage listener so a browser `storage` event with `key === null` (the cross-tab `localStorage.clear()` case) reloads preferences through the existing validator and restores the safe defaults. Ordinary unrelated storage-key events remain ignored.
- Added regression coverage in `web/tests/settings-persistence.test.js` and updated the existing cross-tab settings assertion in `web/tests/navigation-motion-accessibility.test.js` to include the clear-event case.
- Initial CI attempts exposed two test-only issues: the first new assertion was over-escaped and then two existing assertions still expected the previous key-only condition. Corrected those assertions without changing runtime behavior beyond the intended storage-clear recovery.
- PWA workflow [#51933289468](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51933289468) passed on commit `419d879a0faced23ce0dbeab93f93c9a7c0df278`: 150/150 tests, production PWA build, production bundle secret scan, and artifact upload all passed. PWA artifact [17906228460](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51933289468/artifacts/17906228460), 293,345 bytes.
- Android developer-test workflow [#51933289521](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51933289521) passed all 150 web tests, production PWA asset build, packaged-secret scan, and WebView lifecycle/back-navigation contract; Gradle debug APK build and artifact upload were still running at this status update. Do not claim a new APK until the run completes and the artifact is confirmed.
- Automated test/build evidence only; no physical Android/iPhone installation or live Supabase RLS/Storage integration test was performed. No production migration, secret update, deployment, or paid service was used.

## 2026-12-26 — seasonal particle Android build verification

- Android developer APK workflow [#51867211305](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211305) completed successfully after the PWA workflow: 148/148 tests, production PWA asset build, packaged server-secret scan, WebView lifecycle/back-navigation contract, Gradle debug APK build, and artifact upload all passed.
- Android developer test APK artifact [17880222030](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211305/artifacts/17880222030), 2,418,224 bytes.
- Automated CI/build/artifact evidence only. No physical Android/iPhone install, visual inspection, QR/camera interaction, or live Supabase RLS/Storage integration test was performed.

## 2026-12-26 — seasonal particle PWA regression verification

- PWA workflow [#51867211009](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211009) completed successfully: 148/148 tests passed, production PWA build passed, production bundle secret scan passed, and artifact upload succeeded.
- PWA artifact [17879674289](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211009/artifacts/17879674289), 293,338 bytes.
- Android developer APK workflow [#51867211305](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211305) had passed the same web test/build/secret-scan checks and WebView lifecycle contract; Gradle APK build was still running at this update. APK generation is not yet confirmed for this commit.
- The PWA result is automated CI evidence only, not physical-device visual acceptance.

## 2026-12-26 — seasonal particle rendering regression guard

- Added `web/tests/seasonal-particle-rendering.test.js` to guard viewport particle creation, density visibility, CSS-drawn seasonal forms, and reduced-motion behavior. This is regression coverage for the four-season floating-effect implementation; it does not claim a physical-device visual acceptance test.
- Test commit: `9532e3751888efddfe211cb88097fa4250b94a2f`. The first CI attempt exposed an incorrect test boundary marker (the source function has parameters); corrected the marker in `ebb23f264033609e3bc275b57f1a2c89253dc916`.
- PWA workflow [#51867211009](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211009) and Android developer APK workflow [#51867211305](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51867211305) were still running at the time of this status update. Do not treat this change as validated until both workflows complete successfully.
- No live backend changes, migrations, secrets, production deployment, paid services, or physical-device tests were performed.

## 2026-12-25 — private-photo path binding and report retry state

- Hardened signed-photo URL refresh in `web/app.js`: a refreshed URL must match HTTPS, the configured Supabase origin, have no embedded credentials or fragment, and decode to the exact requested object path in the `diary-photos` bucket. This prevents accepting a different signed object URL from the same bucket.
- Hardened public-content reporting: duplicate submissions are blocked while pending; the button exposes an accessible busy state, catches network failures, and always restores the retry control in `finally`.
- Added/updated source-contract regression checks in `web/tests/photo-signed-url-refresh.test.js` and `web/tests/security-contract.test.js` for exact object-path binding and report busy/error recovery.
- Final validation at branch head `5aa6a729ba644199780475126f86656dd00b4df3`: PWA workflow [#504](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51773853254) and Android workflow [#430](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51773853234) both succeeded. `npm test`: 144/144; production PWA build and server-secret scan passed; Android WebView lifecycle contract and Gradle debug APK build passed.
- PWA artifact [17844156999](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51773853254/artifacts/17844156999), 293,338 bytes. Android developer APK artifact [17844037959](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51773853234/artifacts/17844037959), 2,418,223 bytes.
- Automated CI/build/artifact verification only. No physical Android/iPhone installation, interaction, camera/QR, or live Supabase RLS/Storage integration test was performed. No migrations, secrets, production deployment, or paid provider were enabled.

## 2026-12-25 — private-photo URL refresh regression guard

- Added a source-contract regression test in `web/tests/security-contract.test.js` to ensure a refreshed private-photo URL is accepted only for HTTPS, the configured Supabase origin, the expected signed-photo bucket path, and without embedded credentials or fragments. It also guards the accessible busy and fallback states.
- Test commit: `b556a6b594aec752c84ad709f1324e8c4a26174a` on `feature/android-developer-test-apk`.
- PWA workflow [#497](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51740545330) completed successfully: `npm test` passed 143/143, production PWA build passed, and production-bundle server-secret scan passed. PWA artifact [17831326063](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51740545330/artifacts/17831326063), 293,262 bytes.
- Android developer APK workflow [#422](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51740545252) completed successfully: all 143 web tests passed, PWA assets and secret scan passed, WebView lifecycle/back-navigation contract passed, Android debug APK built, and artifact upload succeeded. Artifact [17830747535](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51740545252/artifacts/17830747535), 2,418,226 bytes; archive SHA-256 `e296ec0c53354369beaf9ac44200e0e37c7bcc61a0e8c9dd1e2700641b4576c6`.
- CI/artifact verification only: no physical-device installation/interaction or live Supabase RLS/Storage integration test was performed. No migration, production deployment, or paid provider was enabled.

# JuvynDiary development status

Updated: 2026-12-24 (JST)

## 2026-12-24 — validate refreshed private-photo URLs and accessible error recovery

- Updated the one-shot signed-photo URL refresh in web/app.js: a refreshed URL is accepted only when it is an absolute HTTPS URL on the configured Supabase origin. Malformed, non-HTTPS, or cross-origin values are rejected rather than assigned to the image element.
- Added an aria-busy state during refresh and a non-sensitive accessible fallback label when refresh fails. The one-shot retry guard and developer-preview no-cloud behavior remain intact.
- Code commit: 486f400f0c4d5628c5328fd726e5ec8219e13154. Regression-test updates: 7a507d43542b39ddc769208b5c39084cd70cb17f and 0d347613c40e0300586b80891957fed35d01f242 on feature/android-developer-test-apk.
- Initial CI attempts exposed two stale source-contract assertions that still expected the old direct URL assignment. Updated both the focused photo test and security-contract test to require same-origin HTTPS validation; no production code was rolled back.
- PWA workflow [51568084848](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51568084848) completed successfully: all 141 privacy/access-control tests passed, production PWA build and server-secret scan passed, and artifact upload passed. Artifact 17760523805, 293,211 bytes; archive SHA-256 7cc3b35366c1e84009ce0af6f5a1893511ab97c676b7e05eb2404239a072cb11.
- Android developer APK workflow [51568081550](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51568081550) completed successfully: web tests, PWA asset build, secret scan, WebView lifecycle/back-navigation contract, Android debug APK build, and artifact upload all passed. Artifact 17761285137, 2,418,225 bytes; archive SHA-256 4fc34e04ced0a90b0ae96f466f6170497b4fde565a633f5a08fba3d598d2fb79.
- This verifies automated tests, CI, and artifact upload only. No physical-device install/interaction or live Supabase RLS/Storage integration test was performed. Do not apply migrations, deploy functions, configure secrets, or enable paid providers without explicit owner approval.

# JuvynDiary development status

Updated: 2026-12-24 (JST)

## 2026-12-22 — developer-preview isolation regression guard

- Added `web/tests/developer-preview-isolation.test.js` to guard the Android developer-preview boundary: preview mode must not instantiate a Supabase client, and its diary persistence must remain in the explicitly namespaced local-only storage key.
- Commit: `826cf5e65d39ebb9e9a416256f1c75b117a3341c` on `feature/android-developer-test-apk`.
- GitHub Actions PWA run [50927110560](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50927110560) completed successfully: `npm test` reported 131/131 passing tests, the production PWA build passed, the production-bundle server-secret scan passed, and the PWA artifact upload passed.
- This is a regression-test hardening change, not a claim that production Supabase services are deployed or that device-level authentication/privacy has been verified.


Working branch: `feature/android-developer-test-apk`
Latest inspected branch head before this update: `674cf39becd9b0cd269e6ad5343e78b8e937eba4` (verified via branch commit history on 2026-12-14).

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
- Public comments support replies, one-way soft deletion by comment authors or diary owners, and rate limiting. Guests can read but cannot post.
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
- The five-item bottom navigation has been refined into a floating, translucent glass capsule with an elevated central write action, active-item glass highlight, and reduced-motion / no-backdrop-filter fallbacks.
- Shared navigation and primary controls now have a 44px minimum touch target. Existing iOS safe-area CSS and Android native WebView WindowInsets remain in place; CSS regression tests guard the safe-area selectors.
- User-uploaded image themes, AI-generated custom themes, theme saving/switching, and user-defined visual styles are explicitly out of scope until the owner asks to resume them.
- This is a visual implementation milestone only. Physical iPhone/Android layout and appearance still require real-device verification, especially status-bar overlap, bottom gesture areas, and narrow screens.

## Automated validation

Latest test/PWA/Android validation commit: `af1f78c17b0507789c36f8f23a180992a47d7534`.

- PWA workflow run [#288](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48583617356) on the latest commit: all 55 web access-control contract tests passed, production PWA build succeeded, production bundle secret scan passed, and artifact uploaded.
- Android developer APK workflow run [#146](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48583617836) on the same commit: all 55 web access-control contract tests passed, packaged-web secret scan passed, Android debug APK built, and artifact uploaded. Artifact size 2,338,972 bytes; expires 2027-01-09.
- Earlier backend SQL validation run [#195](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48483221987) passed on commit `62121ead830573f157e764e4e963b6150cdbd58e`; all SQL files, including migration `202612100003_restrict_public_table_reads.sql`, parsed successfully.
- Tests include source-contract checks and mocked provider responses. SQL checks inspect migration source and parse SQL; they do not execute real two-account RLS or Storage integration. Tests do not replace live AI-provider integration or physical-device testing.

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

- The latest CI run validates the glass navigation, safe-area selectors, photo URL refresh, public-view/table-grant privacy contracts, and feedback moderation source contracts. Real two-account RLS and Storage isolation remain release gates; the new views and migrations have not been applied to the connected Supabase project.
1. Install and test the latest developer APK from [Android workflow run #146](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48583617836); CI does not prove physical-device behavior.
2. After explicit owner approval only, apply the initial schema and migrations `202612100001`–`202612100003` in order; then complete two-account RLS and Storage isolation tests. None has been applied to the connected project.
3. Verify candidate providers' current free quotas and billing hard-stop behavior, then configure keys only after the owner supplies/approves them.
4. Test the feedback moderation chain against real provider APIs and Resend only after configuration approval.
5. Resolve the old PR/current-branch divergence safely after reviewing the complete diffs.
6. Complete real-device, hosting, legal, and privacy release checks before public launch.


## Latest user-reported visual refinements (2026-12-11)

- Settings heading and preference cards now wrap and constrain their contents on narrow screens to prevent button/select overflow.
- Added a device-local 30/60/120 FPS preference for the decorative Sakura petal animation. CSS keyframe segments use frame-step counts calibrated to their segment durations; actual visible cadence remains limited by browser scheduling and the device display refresh rate. The setting does not claim to force the physical display refresh rate.
- Strengthened the Sakura palette (pink/ivory tokens, rose-tinted glass surfaces, and more visible petal layers) while retaining reduced-motion suppression.
- Automated source-contract checks added; real Android/iPhone layout and motion smoothness still require device verification.


## Liquid Glass navigation redesign (2026-12-11)

- Replaced the exaggerated custom glass dock appearance with a restrained iOS-style floating tab bar: translucent neutral glass, backdrop blur/saturation, fine edge highlight, subtle shadow, and a simple selected-item glass surface.
- Removed the moving glint and oversized raised center action treatment; the five destinations and centered diary action remain intact.
- Kept Sakura identity in the app palette and selected-state accent rather than tinting the entire dock heavily pink.
- Automated source-contract checks updated. Visual validation on physical Android and iPhone devices remains outstanding.


## Settings persistence and layout refinement (2026-12-11)

- Settings save on each control change to device-local persistent storage and restore during app startup; the redundant manual Save button has been removed. Storage errors are announced rather than silently treated as success.
- Added a language preference selector in the requested order (Simplified Chinese, Japanese, English, Traditional Chinese). The selected locale is persisted and applied to document language metadata. Full translation of all interface strings is not yet complete and is explicitly disclosed in Settings.
- Added a dedicated Easter-egg entry; the exact greeting appears only after opening its separate subview.
- Corrected settings toggle flex layout so its label can shrink/wrap while the checkbox retains fixed width; constrained settings panels and increased top/bottom scroll clearance for sticky header, floating navigation and device safe areas.
- Refined the five-item navigation into a shorter, rounder, soft translucent ivory-pink glass capsule with a sliding active indicator. Added restrained per-page background washes to distinguish page moods without piling decorative objects into one screen.
- Source-contract tests added. Device/browser layout and persistence behavior still require physical-device verification; clearing browser/app data or uninstalling can erase local preferences.


## Japanese scenery and navigation/settings refinement (2026-12-11)

- Added five distinct, restrained CSS landscape scenes: sakura path for Square, quiet Japanese garden for Messages, Mount Fuji morning for Write, Kyoto lantern street for Feedback, and machiya afternoon for My. Each is decorative-only, does not intercept taps, and keeps content readable.
- Restored the earlier soft translucent ivory-pink glass navigation color, tightened the dock to a compact rounded capsule, and added a shared sliding active indicator with eased movement. Reduced-motion preference disables the transition.
- Removed the manual Settings save button; every settings control continues to persist immediately on change.
- Changed Easter egg into a dedicated entry and hidden subview. The greeting appears only after opening the entry.
- Updated source-contract tests. Real-device appearance, animation smoothness, and Android/iPhone safe-area verification remain necessary.


## My Diaries subpage and deleted-comment display (2026-12-11)

- Moved the existing owned-diary list out of the Me landing page into a dedicated "我的日记" entry and subpage under Me, separate from Settings. It lists the signed-in user's own public and private diaries; production reads remain scoped by the authenticated user ID and existing RLS, while developer-preview diaries remain local to that test device.
- Deleted comments are now omitted from the rendered comment list rather than displayed as "该评论已删除". Replies whose parent comment was deleted are also hidden, preventing orphaned replies from appearing as standalone comments. The underlying soft-delete/audit-compatible record remains in storage.
- Added source-contract tests for the subpage boundary, owner scoping, local preview behavior, and comment filtering.


## Developer-preview storage resilience (2026-12-11)

- Local diary and comment persistence now reports write failures instead of allowing localStorage quota/security exceptions to interrupt the UI.
- Failed local diary deletion and comment deletion roll back their in-memory changes; failed comment submission removes the unsaved item and re-enables the submit control.
- Added source-contract regression coverage for these failure paths. Browser quota behavior and real-device storage limits still require runtime testing.


## Japanese scenery and jelly navigation refinement (2026-12-11)

- Reworked the five page-specific Japanese landscape strips to dissolve into the page with masked edges, softer atmospheric gradients, reduced contrast, and softened distant forms instead of hard-edged banner-like illustrations.
- Refined the bottom navigation into a brighter, rounded jelly-glass capsule with layered highlights, deeper optical shadow, and a moving selection pill that stretches and rebounds during travel.
- The selection animation checks `prefers-reduced-motion`; static layout remains available when reduced motion is enabled or the Web Animations API is unavailable.
- Added regression checks for scenery blending and elastic navigation behavior. Actual visual quality, animation smoothness, and safe-area layout still need Android and iPhone device/browser testing.


- Diary photo viewing: photos in public Square cards and diary cards open an accessible full-screen lightbox on tap/click; multi-photo entries support previous/next controls and keyboard arrows, Escape closes, and the viewer respects device safe areas.


## Photographic scenery refinement (2026-12-11)

- Replaced the CSS-drawn torii/sun/landscape shapes and heavy blur layers with a real photograph of the Itsukushima Shrine torii at sunset (Miyajima, Japan). The photograph is by Jakub Hałun and licensed CC BY 4.0; attribution and license are retained here: https://commons.wikimedia.org/wiki/File:Itsukushima-jinja_torii_at_sunset,_Miyajima,_Japan,_20240816_1839_4180.jpg
- Kept the remaining page scenery deliberately quiet, using restrained natural color fields rather than pretending to be photographs or adding more synthetic Japanese motifs.
- Removed decorative pseudo-elements and masks from the scene strips to reduce the artificial/AI-generated appearance. Physical-device visual checks and network availability of the remote photo remain outstanding.


## Automated development check (2026-12-11, 19:45 JST)

- Active branch head before this status-only update: `af1f78c17b0507789c36f8f23a180992a47d7534`.
- Navigation drag now requires a 220 ms hold before horizontal drag begins, so ordinary taps and vertical scrolling are not misclassified as dock drags.
- During drag, the glass indicator follows the finger with frame-rate-independent exponential interpolation in requestAnimationFrame; on release it settles through the existing elastic selection animation. Reduced-motion behavior remains respected.
- Updated the navigation regression contract to assert the hold threshold, follow time constant, RAF loop, and elastic release behavior.
- PWA run [#48766329878](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48766329878), standard Android APK run [#48766329855](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48766329855), and developer-test APK run [#48766329927](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48766329927) all passed on that code commit. The developer-test APK artifact is #16512507308 (2,362,522 bytes).
- The four-season Japanese photo backgrounds are still not integrated into the repository or APK. The current `#seasonal-landscape` layer remains CSS color fields/gradients; no claim of photo-background completion should be made. The four-season Tokyo Tower source image has been retrieved and cropped into four local WebP files, but the binary files have not yet been committed to the app.
- Email OTP approval is no longer required for source-code changes, per the owner's updated decision. Existing repository permissions and all production/privacy/zero-cost boundaries remain in force.
- No production database, secrets, paid services, or deployment settings were changed. No physical-device frame-rate or layout test was performed.


## Automated development check (2026-12-11, 21:25 JST)

- Rechecked repository metadata, the active branch `feature/android-developer-test-apk`, its parent commit, the recursive source tree, PRs, development status, and recent Actions runs. Current branch HEAD is `53d1e135438e2749d386bfcac90a1ca0d2b93d2b`; this commit changes only this status document. The latest code-bearing commit remains `af1f78c17b0507789c36f8f23a180992a47d7534`.
- The latest branch-head PWA/standard APK/developer-test APK Actions results are successful: PWA run [#400](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48766329878) and Android runs [#150](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48766783021) / [#274](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48766783208). The two Android runs were triggered on the documentation-only head; the latest code-validation runs remain those on `af1f78c`.
- Confirmed the current source tree contains the PWA, Android WebView shell, backend schema/functions/migrations, and source-contract tests. The active branch is distinct from the older PR #1/#2 feature branches; no branch switch, merge, or rebase was attempted.
- Reconfirmed that the Japanese four-season photo assets are not present in the repository tree and are not packaged in the APK. No external-image substitution was made because the accepted direction requires locally bundled imagery; the existing scene layer remains a CSS atmosphere. Do not report the photo-background work as complete.
- The code-validation suite is source-contract/mocked-provider based. Real Supabase RLS/Storage isolation, live provider moderation, real-device iOS/Android rendering and drag smoothness, and mainland-China carrier testing remain unverified. Production schema/functions/secrets and paid services remain untouched.


## Seasonal Japanese scenery integration status (2026-12-11)

- Recovered the owner's existing four-season Tokyo Tower composite from the Library and inspected its four independent seasonal panels.
- Cropped and optimized local WebP working assets for spring, summer, autumn, and winter. These working files are not yet committed to the repository and are not included in either PWA or APK.
- The current execution path can create Git blobs only from text or caller-supplied base64 strings; it has no direct binary-file upload bridge from the working container. Do not treat this as completed integration. Resume by transferring the four WebP files through an authorized binary-capable upload path, then wire them through Vite CSS asset URLs and verify the PWA and Android packaged assets.
- Existing view-to-season mapping remains square=spring, messages=summer, write=autumn, feedback=winter. The current seasonal landscape remains CSS-generated until the image assets are actually committed.
- Updated the service-worker cache namespace and corrected its fallback static-asset matcher to recognize WebP files, in preparation for offline image caching. Runtime image requests already use the normal same-origin static cache path.


## Development continuation (2026-12-11, late evening JST)

- Code commit: `e2736c95746a6b0ff59bb0250191110d18338c25`.
- Added regression assertions for the requested page-to-season mapping (square=spring, messages=summer, write=autumn, feedback=winter), supported particle density values, and local settings persistence.
- The three workflows on this exact commit all completed successfully:
  - PWA: [#48801158349](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48801158349)
  - Standard Android APK: [#48801158281](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48801158281)
  - Android developer-test APK: [#48801158406](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48801158406)
- The developer-test APK artifact is #16529949811 (2,362,522 bytes; SHA-256 `a665f1e071fd4f00ed038d4cc27bff5bc95380ce059281aef521a1da964df715`). It contains the current code and tests, but does not contain the four seasonal photo assets.
- Recreated optimized seasonal WebP working files from the owner's original four-season composite in the working container. They remain uncommitted because the available GitHub connector accepts text/base64 payloads but does not expose a direct binary path-upload operation; no seasonal image is referenced by the app yet.
- Strengthened all three enabled JuvynDiary automations to require substantive code/resource work each run and prohibit documentation-only completion when safe implementation work remains. Ordinary chat messages remain additive, not pause instructions. These are scheduled runs, not an always-on 24-hour worker.
- No production database, secrets, deployments, purchases, or device-level frame-rate tests were performed.


## Development continuation (2026-12-12, JST)

- Rechecked the active branch `feature/android-developer-test-apk`, current branch head, recent commits, open PRs, recursive source tree, web package scripts, seasonal asset references, latest Actions runs, and this status document. No branch switch, merge, rebase, production deployment, database migration, secret change, or paid action was performed.
- Current source branch head after this continuation: `7773161d1b3bd55b23b6a0835f86fccc94e5c110`.
- The previous code head `7ca054855f059227d90b3e8d8bad4f019df89a2e` has successful PWA run [#48827301195](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48827301195), standard Android APK run [#48827301096](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48827301096), and Android developer-test APK run [#48827301298](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48827301298). Developer-test APK artifact #16544909324 is available (2,393,519 bytes; expires 2027-01-10). These results predate the accessibility commits below.
- Accessibility implementation: the selected primary navigation button now receives `aria-current="page"`, while the previously selected item has that attribute removed. The initial Square navigation item is marked current in HTML. Added a source-contract regression test requiring exactly this state update behavior.
- Commits in this continuation: `2761c175be9843c98b86f94847004dae4f28b7ea` (navigation semantics), `ba78ead94afa0a3655f2e6def994d14c16b099c0` (regression test), and `7773161d1b3bd55b23b6a0835f86fccc94e5c110` (initial active state).
- Seasonal imagery remains blocked at the binary repository-upload step. The original four-panel Tokyo Tower composite was recovered and inspected; separate WebP crops exist in the working container, but the GitHub connector exposes text updates and base64 blob creation without a direct working-file-to-blob upload bridge. Existing tracked seasonal WebP files are only about 2.5–3.3 KB each and are not the recovered photographic crops. Therefore do not report the Tokyo seasonal photograph integration as complete; the existing CSS references are not proof that the intended photographs were bundled.
- All three scheduled development automations are enabled and active: morning 08:00, afternoon 15:00, evening 21:00 Asia/Tokyo. They are scheduled finite runs, not an always-on worker.
- Next: verify Actions for the new accessibility commits; transfer the four verified photo crops through a binary-capable Git upload route and replace the existing placeholder assets; then run the full web tests, PWA build, standard APK and developer-test APK workflows. Real-device layout/frame-rate, two-account Supabase RLS/Storage, live AI-provider integration, and mainland carrier access remain unverified. Production and billing boundaries remain unchanged.


## Accessibility regression refinement (2026-12-12, JST)

- Login, registration, and guest-entry mode buttons now expose their selected state with aria-pressed, including the initial login state; switching modes updates the semantic state alongside the visual active class.
- Added a source-contract regression test for all three initial states and the runtime update.
- This is a source-level accessibility improvement only; keyboard/screen-reader behavior still needs browser and assistive-technology verification.
- The original four-season Tokyo Tower composite was recovered and inspected. Four optimized 420×420 WebP crops were created in the working container (spring 43,406 B; summer 41,700 B; autumn 37,876 B; winter 35,554 B). The GitHub integration in this run has no direct binary path upload operation: its blob API requires the complete base64 string as a tool argument, and the execution bridge cannot pass container file bytes directly into that argument. The photo crops therefore remain uncommitted; no photographic background integration is claimed. Existing placeholder seasonal assets and CSS remain unchanged.


## Automation continuation (2026-12-12)

- Re-verified the working branch head as `5a9f417cb3b5e0049876dae4122f6ec522b3dd92`; the preceding automation note's `9710347...` SHA was not the current head and must not be treated as such.
- Located and materialized the owner-provided `东京四季塔影：樱花、绿荫、红叶与雪景.png` Library image. It is a 1254×1254 four-panel image; panels are spring (top-left), summer (top-right), autumn (bottom-left), and winter (bottom-right).
- The current GitHub connector exposes UTF-8 and base64 Git blob operations, but the image conversion output cannot be passed from the container filesystem directly into that connector in this run. No external image URL or CSS-gradient substitute was used. The existing `web/assets/seasonal/*.webp` files therefore remain the prior assets, not the requested Tokyo Tower photo crops. This is an explicit binary-transfer blocker, not a completed photo integration.
- Added `web/tests/seasonal-webp-integrity.test.js` to verify RIFF/WebP signatures, declared file lengths, local CSS references, and service-worker precache entries for all four seasonal assets. This guards resource integrity but does not establish that the current images are the requested photographs.
- Next: transfer the four locally cropped WebP binaries into `web/assets/seasonal/` (or `web/seasonal-scenes/` if the asset layout is intentionally changed), then run `npm test`, `npm run build`, `npm run check:dist`, and the Android developer APK workflow. Do not report photo integration until the new image hashes and CI artifacts confirm the crops are packaged.


## Local Tokyo seasonal photography integration (2026-12-12, JST)

- Recovered the owner's original local four-season Tokyo Tower composite (1254×1254) from the Library and cropped its four quadrants into separate optimized 200×200 WebP assets: spring (top-left), summer (top-right), autumn (bottom-left), winter (bottom-right).
- Replaced the tracked files at `web/assets/seasonal/{spring,summer,autumn,winter}.webp`. Existing page mapping remains Square=spring, Messages=summer, Write=autumn, Feedback=winter. No external image URLs are used.
- The current CSS already references these local WebP paths and the service worker shell already precaches all four. Bumped the service-worker cache namespace to v12 so installed clients fetch and precache the updated photographs.
- Image assets are intentionally optimized for subtle full-page backgrounds; inspect on physical devices for final visual quality and crop positioning.
- Latest pre-change branch head `a189b3f20f4a53805470fd12bc7639fc3ec214f5` had successful PWA run [#442](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48988162541), standard Android APK run [#196](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48988162563), and Android developer-test APK run [#320](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48988162527). These builds predate the photo asset replacement and must be rebuilt before distributing the updated package.


## Seasonal photo build verification (2026-12-12, JST)

- Follow-up regression fix: the cache-version test now expects service-worker namespace v12, matching the new seasonal image cache. The first image commit's PWA and developer-test APK workflows correctly failed because this source-contract test still expected v11; the test expectation was updated in commit `14ee9d6b8bad9db266c9b9c6c8e3923601057478`.
- On code commit `14ee9d6b8bad9db266c9b9c6c8e3923601057478`, all three workflows completed successfully: PWA [run #442](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48992268591), Android developer-test APK [run #320](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48992268578), and standard Android APK [run #196](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/48992268556).
- Developer-test APK artifact `16623269801` is available (2,417,536 bytes; expires 2027-01-11). Downloaded and inspected the APK archive: all four local Tokyo seasonal WebP files are present under `assets/web/assets/seasonal/`. This confirms packaging, not physical-device appearance or installation testing.
- Standard APK artifact `16624381555` (2,180,218 bytes) and PWA artifact `16624565065` (292,291 bytes) are also available.
- No production database migration, Edge Function deployment, production secret change, paid service, or device-level verification was performed.


## Reduced-motion accessibility fix (2026-12-13, JST)

- Updated the bottom-dock long-press drag tracker so `prefers-reduced-motion: reduce` sets the indicator interpolation progress to its target immediately. Previously the normal page-selection animation respected reduced motion, but the per-frame drag-follow spring still animated while the OS preference was enabled.
- Added `web/tests/navigation-motion-accessibility.test.js` to guard the reduced-motion branch in the drag frame loop.
- Code commit: `3cc0697230da7525ecb96be6a823a2d06a8f60c0`; regression-test commit: `84d312d0fab0ef184744362d281df9674fe5724b`.
- The commit workflow lookup returned no runs for the test commit at the time of this check. No PWA or APK rebuild is claimed for this change; the web test suite and build still need a runner result.
- No production services, database, secrets, paid services, or deployment settings were changed. Real screen-reader, reduced-motion device, and physical iOS/Android validation remain outstanding.


## Reduced-motion CI verification (2026-12-13, JST)

- Follow-up lookup by exact commit SHA confirmed that both accessibility commits have all three corresponding workflows completed successfully.
- On code commit `3cc0697230da7525ecb96be6a823a2d06a8f60c0`: PWA run [#445](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49039425923), Android developer-test APK run [#324](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49039425935), and standard APK run [#200](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49039426010) all succeeded.
- On regression-test commit `84d312d0fab0ef184744362d281df9674fe5724b`: PWA run [#446](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49039431995), Android developer-test APK run [#325](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49039431926), and standard APK run [#201](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49039431996) all succeeded.
- Artifacts for the regression-test commit: developer-test APK #16644332130 (2,417,537 bytes; expires 2027-01-11), standard APK #16643539118 (2,180,215 bytes; expires 2027-03-12), and PWA #16644522386 (292,325 bytes; expires 2027-03-12).
- These are successful CI builds and uploaded artifacts, not proof of installation, visual quality, or sustained frame rate on a physical device. No production database, secrets, deployment, or paid service was changed.


## Reduced-motion preference applied to live dock dragging (2026-12-13)

- The long-press bottom-navigation drag interpolation now respects both the in-app “减少界面动画” setting and the operating-system `prefers-reduced-motion` preference.
- When either preference requests reduced motion, the indicator follows the selected target immediately rather than applying the spring interpolation; normal mode retains the frame-rate-independent smooth follow.
- Updated `web/tests/navigation-motion-accessibility.test.js` to assert the combined preference behavior.
- GitHub Actions validation on commit `4dca5abe9e0daebd5bd9e2dd98e6765fce5f5c0a`: 94/94 web tests passed; PWA build, bundle secret scan, Android developer-test APK build, and standard APK build succeeded.
- Build success is CI evidence only; no physical iPhone/Android installation or frame-rate measurement was performed.


## Live reduced-motion preference change (2026-12-13, JST)

- Added a listener for changes to the operating-system `prefers-reduced-motion` preference. If the OS preference switches to reduced motion while the glass dock indicator animation is running, the in-flight Web Animations animation is cancelled immediately.
- The listener uses `addEventListener("change", ...)` with the legacy `addListener` fallback for older browser engines.
- Added regression coverage in `web/tests/navigation-motion-accessibility.test.js`; the web suite passed 95/95 tests.
- Code commit: `24df15560eab63f1e3a35055454be95a2c2a5afb`; test commit: `49d364419ffb741258d466529a4b0a3346f4e838`.
- CI on the test commit succeeded: PWA [run #49091149989](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49091149989), standard Android APK [run #49091150011](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49091150011), and Android developer-test APK [run #49091150016](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49091150016).
- Developer-test APK artifact `16666123330` (2,417,650 bytes) was downloaded and unpacked successfully. CI packaging was verified; no physical-device installation or motion/visual performance measurement was performed.


## Local preview storage failure recovery (2026-12-13, JST)

- Fixed a developer-preview diary save path that previously ignored a failed `localStorage.setItem` result and could still display a success message. The save now works on a copied in-memory list, checks the persistence result, restores the prior list on failure, and reports that the diary was not saved.
- Added `web/tests/local-preview-storage.test.js` with regression assertions for rollback, success-message ordering, and storage-exception handling.
- Code commit: `9a24e6cd534bb4d952b90bf57d36c32c9cd9e7a0`; regression test commit: `67e6971f59e4b0cd773fb3659021e57f44b93675`.
- The new commits have not yet produced a corresponding GitHub Actions run in this execution. The most recent successful PWA/Android runs remain on the earlier reduced-motion test commit `49d364419ffb741258d4665294a4b0a3346f4e838`; those artifacts do not include this storage fix. Do not treat the earlier APK as containing this change.
- No production database, secrets, deployments, or paid services were changed. Physical-device validation remains outstanding.


## Local preview storage rollback validation (2026-12-13, JST)

- Follow-up status commit `c6a0593ca7295127638e9b6c55f6c0de38f9c60f` records the developer-preview local diary persistence rollback fix and its regression coverage.
- GitHub Actions on test commit `67e6971f59e4b0cd773fb3659021e57f44b93675` completed successfully: 98/98 web tests passed, production PWA assets built, packaged assets passed the server-secret scan, and both standard and developer-test Android APK builds succeeded.
- Developer-test APK artifact `16669650756` was downloaded and verified as a valid APK archive. CI success does not establish physical-device installation or real-device UX; no such test was performed.
- No production database, secrets, deployments, or paid services were changed.


## 2026-12-14 automation inspection

- Re-verified the active development branch head: `674cf39becd9b0cd269e6ad5343e78b8e937eba4`; no branch switch, merge, or rebase was performed.
- Latest observed Android developer APK workflow on this branch: run `49124191036`, commit `674cf39becd9b0cd269e6ad5343e78b8e937eba4`, conclusion `success`.
- Draft PR #2 remains open against the older `feature/pwa-cross-platform-foundation` branch. Its head is `48a18dce6aaf464b2daca39f4b25b96894676d14`; branch histories are intentionally not reconciled automatically.
- No production migrations, Edge Function deployments, secrets, or database changes were performed. Real provider credentials, dual-account RLS/Storage tests, OAuth setup, and physical-device verification remain outstanding.


## 2026-12-14 update — cross-tab preference consistency

- Added a same-origin storage event listener for the device-local settings key. When a user changes font size, reduced motion, frame-rate preference, seasonal particle density, language, or default diary visibility in another open tab, the current tab reloads the validated saved preferences and reapplies them without requiring a refresh.
- The active tab's immediate-save behavior is unchanged; browser storage events are delivered to other documents, avoiding duplicate writes in the source tab.
- Added a regression test for the storage-event listener and settings reload path.
- GitHub Actions succeeded: 99/99 web tests passed, the production PWA build and packaged-secret scan passed, and both Android debug APK workflows built and uploaded successfully (runs [49320952399](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49320952399) and [49320952668](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49320952668)).
- The new behavior is device-local cross-tab synchronization only; it does not sync preferences to the user's account and still requires real-device persistence checks.

## 2026-12-14 update — friend QR import from gallery

- Added a dedicated “从相册选择二维码” action beside live camera scanning. The image picker accepts image files, decodes the selected QR with the existing ZXing browser dependency, places the decoded identity into the friend-code field for explicit user confirmation, and revokes the temporary object URL after decoding.
- Invalid or unreadable images show a recoverable message; the file input is reset so the same image can be selected again.
- Added a regression test for the picker, image decoding, temporary URL cleanup, and input reset.
- GitHub Actions passed: PWA/access-control test and production build on run [49324578006](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49324578006), standard Android APK run [49324545081](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49324545081), and Android developer-test APK run [49324578066](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49324578066).
- Developer-test artifact 16774712584 was downloaded and inspected. The packaged JS includes the gallery QR picker and image-decoding path. APK SHA-256: 613a729c923a05799132495d4e40087513465449717a710ed2579157db3cd719.
- Camera permission, gallery selection, and decoding must still be confirmed on a physical Android/iPhone device. The app still needs Supabase credentials/schema/RLS and provider setup before cloud friend requests work outside the local developer preview.

## 2026-12-14 update — QR camera preview and Supabase migration setup

- Developer preview now keeps the camera QR scanner enabled while still blocking cloud friend-request submission. Camera and gallery QR results share one validation path: reject empty identities, values longer than the 64-character input contract, and control characters; accepted identity text is shown for user confirmation before any request.
- Added regression coverage for camera availability in preview, cloud submission remaining disabled, and the shared identity validation path.
- Reviewed the Supabase setup guide against the actual migration directory and found the final migration `202612100003_restrict_public_table_reads.sql` was not listed. Added it after the public diary projection migrations, with a release check for the public plaza, comments, replies, and public-photo access.
- Added an automated test that every SQL migration is documented in chronological order in `supabase/SETUP.md`, preventing future setup omissions.
- PWA/access-control workflow run [49328410270](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49328410270) passed: 103 tests, production PWA build, and packaged-secret scan all succeeded. Android developer-test APK build run [49328410197](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49328410197) was still running at the time of this update; no new APK is claimed until its artifact is inspected.
- Code commits: `0b040797c7992faaf6e32e32fec01df736b06f6d` (camera preview), `feacb14da7dd066a7296164b86b77b4c7461123a` (identity validation), `62b4704570cc05eb05a05019b9327e94f637b71f` (tests), `90f8e83395cee09195567ba436d8cbf0eb05d7ee` (migration setup), `7f86e8dd2e454e4ef8d644dad0e32d383bf4c4a4` (migration-order regression test).
- The Android developer-test workflow [49328410197](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49328410197) completed successfully and produced artifact `16777715070`. The APK was extracted and inspected: the packaged app contains the gallery picker, camera scanner enablement in developer preview, and shared identity length/control-character validation. APK SHA-256: `a3b3111654e5c07573d861afaad1b85eaffb879f457934023d2b0cbba89426b6`.
- Added a native Android WebView permission regression test covering the manifest camera permission, file-picker callback, and camera permission grants restricted to the packaged `appassets.androidplatform.net` origin. PWA/access-control workflow [49328919579](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49328919579) passed 104 tests and the secret scan. Developer APK workflow [49328919631](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49328919631) succeeded; artifact `16775847616` was inspected and contains the camera/gallery QR implementation and input validation. APK SHA-256: `d98a077f18ba9e1d6bbe2248eaa3485589f793540a2f6fb6c17c7863bfa564f0`.


## 2026-12-15 — 开发分支树恢复与构建验收

- 核查发现一次仅更新设置回归测试的提交意外把开发分支 Git tree 缩减为仅含测试文件，导致应用源码、Android 工程、Supabase 配置和工作流文件从分支树中消失。已基于该提交的完整父树恢复全部原有文件，并保留新增设置失败回滚测试；没有改动 main，也没有重写历史。
- 恢复提交：`0255cb308c77c7d90f96dd5b0c86ec6b1067c641`。恢复后的 tree 共 85 个条目，确认 `web/app.js` 与本状态文档均存在。
- 恢复提交对应 PWA workflow #49476534612 成功：访问控制/隐私测试通过、生产 PWA 构建成功、生产包服务端密钥扫描通过，产物 `16849357418`（292,816 bytes）。
- Backend SQL workflow #49476534525 与 Edge Functions workflow #49476534878 均成功。
- Android 标准 APK workflow #49476534538 成功，产物 `16849017308`（2,180,218 bytes）。Android 开发测试 APK workflow #49476534496 成功，产物 `16849617193`（2,418,147 bytes）；已下载并检查 APK ZIP 内容，确认四季本地 WebP 图片均打包。
- 上述 CI/构建结果不代表真机安装或双账号隐私隔离验收；Supabase 生产迁移、Edge Function 部署和生产配置仍未执行，等待所有者明确授权。


## 2026-12-15 — guest-mode access regression coverage

- Added `web/tests/guest-mode-access.test.js` on the protected development branch. It checks that guest navigation is limited to the public plaza, non-public views are blocked, diary publishing and feedback submission are guarded, commenting and friend management require an authenticated non-guest session, and guests can exit back to login.
- This change adds regression coverage only; it does not claim new backend functionality. CI workflows for the updated branch are queued and must pass before this test addition is accepted as validated.


## Guest privacy regression coverage (2026-12-16)

- Added source-contract regression checks that guest entry does not assign an account identity, does not load private diaries, and returns to the login screen without persisting guest state.
- Commit: `fe01b880bf1d12f87451340d9eb13559cb994daf`.
- PWA workflow run [#49670078673](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49670078673) passed: privacy/access-control tests, production PWA build, secret scan, and artifact upload.
- Standard Android APK workflow [#49670078600](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49670078600) and developer-test APK workflow [#49670078637](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49670078637) both completed successfully on the same commit; developer APK artifact `16939704385` was downloaded and its APK file verified. No device installation is implied.


## 2026-12-16 — Failed-login identifier privacy regression guard

- Added `web/tests/login-failure-privacy.test.js` on `feature/android-developer-test-apk` (commit `89be14296dbc1eb8753ea963013e21fe52fff78e`).
- The new source-contract tests guard that the failed-login Edge Function validates identifier length/format before recording, masks the email before passing it to the audit RPC, applies rate-limit handling, and does not return or log the submitted email.
- The test file was fetched back from the target branch and its core source assertions were checked locally against the endpoint implementation. This is not a full repository test run.
- No production Edge Function or database was deployed or changed. Actions runs for this test-only commit were not yet visible at the time of this update; CI status remains pending verification.


## 2026-12-17 update — bound public failed-login telemetry payloads

- The anonymous failed-login telemetry endpoint now checks the declared Content-Length and actual UTF-8 request-body size before JSON parsing; payloads above 512 bytes receive HTTP 413.
- It rejects JSON arrays, null, and other non-object payload shapes before reading the email field.
- The endpoint continues to persist only a masked identifier and to use the existing database rate-limit RPC; no raw email is returned or logged.
- Added regression checks for pre-parse byte bounds and malformed payload shapes.
- This is a source-level hardening change only. The endpoint is not deployed and no production function or secret was changed.


## 2026-12-17 — Failed-login privacy guard CI confirmation

- Verified the latest known development-branch commit is `0ce6b452c22c21360a2ca38110aee4eb314d33df`; the failed-login privacy regression test was fetched directly from `feature/android-developer-test-apk` and its referenced Edge Function source was inspected.
- The test covers masked-only audit identifiers, malformed/oversized identifier rejection before recording, rate limiting, non-disclosure of submitted email, request-body byte limits before JSON parsing, and rejection of array/non-object JSON payloads.
- PWA workflow run [#49732028464](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49732028464) succeeded on test commit `89be14296dbc1eb8753ea963013e21fe52fff78e`.
- Standard APK workflow [#49732114258](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49732114258) and developer-test APK workflow [#49732114241](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/49732114241) succeeded on status commit `0ce6b452c22c21360a2ca38110aee4eb314d33df`. These runs verify CI/build only; no physical-device installation is implied.
- No production Edge Function deployment, migration, production secret change, or live provider configuration was performed.


## 2026-12-17 — bounded streaming for anonymous failed-login telemetry

- Replaced full-body `request.text()` buffering with a streaming reader that accumulates no more than 512 bytes, cancels the stream immediately when the cap is exceeded, and only then decodes/parses JSON.
- Kept the declared Content-Length fast rejection, object-only JSON validation, email format/length validation, masked-only audit identifier, and rate-limit RPC.
- Updated regression coverage to require streaming reads, byte accounting, cancellation on overflow, and parsing only after the bounded read completes.
- Source changes were committed directly to `feature/android-developer-test-apk`: endpoint `431f5907d699dd530c70c55af078ad469fbbe1d5`; regression test `d3bcc8f046bfec1a7a41e9aede4d27152cad8709`.
- No production Edge Function deployment, database change, or secret update was performed. GitHub Actions validation for these new commits is pending; source-contract assertions still require the actual CI run.


## Android APK blank-page regression (2026-12-17)

- The previously distributed APK was inspected directly: it contains **zero** entries under `assets/`. The Android activity loads `https://appassets.androidplatform.net/assets/web/index.html`, so that APK cannot serve the local web app and produces an Android WebView asset-load failure (`net::ERR_INVALID_RESPONSE`).
- The Physics Lab comparison APK does contain a root `assets/index.html`; this supports the diagnosis that JuvynDiary's failure is packaging-related, not a generic Android WebView/network issue.
- Updated `.github/workflows/build-apk.yml` to install web dependencies, run the web test suite, build the PWA with non-production local-preview placeholders, copy `web/dist/` into `app/src/main/assets/web/`, and verify the APK contains the local index and stylesheet before uploading.
- APK workflow remains manual (`workflow_dispatch`) in accordance with the existing release-readiness decision. A successful build and a fresh device installation test are still required; this change is not itself a verified fixed APK.


## 2026-12-18 Android WebView lifecycle correction

- Back navigation now targets the actual WebView stored by the Activity. The previous code inspected the inset-aware FrameLayout child as though it were the WebView, preventing reliable WebView history navigation.
- Activity destruction now stops loading, detaches WebView clients, removes child views, and destroys the WebView.
- Added a source-contract regression test. CI and physical-device verification are pending.


## 2026-12-18 — Android WebView lifecycle regression coverage

- Added `web/tests/android-webview-lifecycle.test.js` on the protected developer branch.
- The source-contract tests verify back navigation uses the Activity's actual WebView reference, Activity destruction clears pending file-picker/camera callbacks and releases WebView clients/views, and camera/file-picker capabilities remain restricted to the packaged app origin.
- Test commit: `8a760bd158c1a7828fd37c8d33e8f12db5dfd17f`.
- The Kotlin lifecycle implementation was reviewed directly. The regression file has been committed, but a GitHub Actions run for this commit was not returned during this execution; automated validation is therefore pending. No Android device installation was performed.
- No production database, Edge Function, secrets, or deployment were changed.


## 2026-12-18 — Android WebView lifecycle test correction

- The first CI run for the Android WebView lifecycle regression file failed at test 3 because the test expected a nullable webView?.url expression while the Kotlin implementation correctly uses the non-null callback parameter webView.url.
- Corrected the source-contract assertion to match the actual callback parameter without weakening the packaged-origin check or the permission-origin checks.
- Test commit: 003a3a3f813acb81dd8bc93d41d28062bf6a5610.
- The earlier failing run was developer APK #384 (50241720032) and PWA #478 (50241721354); both stopped at the web test step, so no APK/PWA artifact was produced from that attempt.
- New PWA run #479 (50280446135) and developer APK run #386 (50280446126) were queued after the correction. Their completion and artifacts must be checked before claiming validation.
- No production database, Edge Function, secret, or deployment was changed. No physical Android device test was performed.


## 2026-12-18 — Android APK Kotlin compile fix

- The corrected WebView lifecycle tests and PWA build passed, but the Android developer APK workflow then exposed a Kotlin compile error: WebView.webViewClient is non-null and cannot be assigned null.
- Updated Activity teardown to replace the app's WebViewClient with a fresh inert WebViewClient instance while still clearing the WebChromeClient, stopping loads, releasing callbacks, removing children, and destroying the WebView.
- Updated the lifecycle regression assertion to require the non-null replacement client.
- Code commit: 0c707910b2143bc33becbc235ea411e81a565edb; regression test commit: 288a3490aa9474bce31ec71bacc3638163a71d5d.
- The preceding PWA run #479 (50280446135) succeeded and uploaded artifact 17218314888 (293,080 bytes; SHA-256 691dc5913b5fc68c88369eb48d15803fa29f4271799f43b0abb849201e8536a8).
- Android developer APK run #386 (50280446126) passed web tests, PWA asset build, and secret scan, then failed at Kotlin compilation due to the nullable WebViewClient assignment. No APK artifact was uploaded from that run.
- New Android workflow validation for the non-null client fix is pending. No production deployment, database change, secret update, or physical-device test was performed.


## 2026-12-19 — Android WebView lifecycle regression CI confirmation

- Corrected the lifecycle source-contract test to match Android WebView's non-null `webViewClient` property: teardown installs a fresh inert `WebViewClient()` rather than assigning null. This preserves the cleanup of the WebChromeClient, pending callbacks, view hierarchy, and WebView instance.
- Test correction commit: `288a3490aa9474bce31ec71bacc3638163a71d5d`.
- PWA workflow run [#480](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50280724358) completed successfully on that commit. Android developer-test APK workflow run [#389](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50280724388) also completed successfully; web access-control tests, PWA asset build, packaged-secret scan, Android debug APK build, and artifact upload all passed.
- APK artifact `17219965876` (2,418,204 bytes) was downloaded and extracted. The resulting APK SHA-256 is `6342b755201c8a6e39c6248ff80a42c8672c1d4853932c6c48db787656374b71`. Archive inspection confirmed `assets/web/index.html` and all four local seasonal WebP assets (spring, summer, autumn, winter) are packaged.
- This validates CI, compilation, and packaged asset presence only. No physical-device installation, camera/gallery permission interaction, or two-account live RLS/Storage isolation test was performed.
- No production migration, Edge Function deployment, production secret update, or service purchase was performed.


## 2026-12-19 — early Content-Length rejection regression

- Added a regression assertion that the failed-login telemetry endpoint rejects a declared request body larger than 512 bytes before consuming the request stream, in addition to its streaming byte-count limit for missing or dishonest Content-Length headers.
- Test commit: `3736f25a3af7f38ca587c38e1f3eaaa548db7855`.
- PWA workflow run [#481](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50478785192) completed successfully on this commit. Android developer-test APK run [#392](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50478785254) was still running at the time of this status update; do not claim an APK artifact until its completion and artifact upload are confirmed.
- This is source-contract regression coverage. No live Supabase function deployment, production database change, production secret update, or physical-device test was performed.


## 2026-12-20 Android WebView regression guard

- Verified the active development branch head before this change: `38a21e2598c64902bd480837b2dcaf842615458e`. The branch remains separate from `main`; the existing Draft PR #2 still targets the older PWA foundation branch and is not merged or retargeted.
- Added a CI source-contract check to `.github/workflows/build-android-developer-test.yml` for the Android WebView reference, back-navigation dispatch, and teardown sequence. It guards the earlier regression where back handling could accidentally inspect the native container instead of the WebView.
- The check verifies the active WebView reference, `canGoBack()/goBack()`, stop-loading, client detachment, child removal, destruction, and reference clearing. This is a source-level regression guard; it does not replace Android instrumentation or physical-device testing.
- Commit: `d10a9f0d671334470418d321f7504854ac34ce39`. GitHub Actions was triggered by this workflow change; result and artifact must be checked separately before reporting a new APK.
- No production migration, Edge Function deployment, secret update, or production service change was performed.


## 2026-12-21 — Android developer-test APK artifact verification

- Rechecked developer-test workflow run [#394](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50551840562) for commit `d10a9f0d671334470418d321f7504854ac34ce39`. The web access-control tests, PWA asset build, packaged-secret scan, WebView lifecycle contract check, Android debug APK build, and artifact upload all completed successfully.
- Artifact `17335805185` is available until 2027-01-18 and contains a 2,503,675-byte APK. The APK archive was downloaded and inspected; `assets/web/index.html` and all four local seasonal WebP assets (spring, summer, autumn, winter) are present.
- APK SHA-256: `18ad641d185e5a351a37412dd4d34ed8b851572be1d77cf978aeb57ea2286ebb`.
- This confirms CI, packaging, and archive contents only. It does not confirm installation or interactive behavior on a physical Android device. No production migration, Edge Function deployment, secret update, or service purchase was performed.


## 2026-12-22 — guest comment/reply visibility regression coverage

- Added source-contract tests ensuring guest sessions do not receive reply controls or comment forms, and deleted comments hide their descendant replies.
- Commit: `4568710cc0d864a70f4d04e9b374870a290b16b1`.
- PWA workflow [#485](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50989518110) passed: 133/133 tests, production PWA build, packaged server-secret scan, and artifact upload.
- Android developer APK workflow [#402](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/50989518121) passed: access-control tests, PWA assets, server-secret scan, WebView lifecycle/back-navigation contract, Android debug build, and APK upload.
- Artifact `17518307559` was downloaded and inspected. APK SHA-256: `a2cb12a757d7e5a6f75f007720d3e731ebee2e807f3875c2499c82eb5dbdb294`. All four bundled seasonal WebP assets are present.
- These are automated/source and packaging checks only. No physical Android/iPhone installation, live Supabase/RLS integration, or production deployment was performed.


## 2026-12-23 — developer-preview feedback isolation regression

- Added a third regression in `web/tests/developer-preview-isolation.test.js`: the Android developer-preview feedback handler must return through its local-only notice before any cloud feedback function call, and guest sessions remain blocked from the authenticated submit path.
- Commit: `7d923bdc11d8472b30e853cfaabcba822036ba44` on `feature/android-developer-test-apk`.
- PWA workflow [#489](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51194074660) completed successfully: access-control tests, production PWA build, production bundle secret scan, and PWA artifact upload all passed. Artifact `17605795011`, 293,123 bytes, SHA-256 `43cf896b138223eacd6e18a7b5cedd0aeb9d84418c8a94850ddc5a7c7b5d4082`.
- Android developer APK workflow [#407](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51194074796) passed web tests, PWA asset build, secret scan, and WebView lifecycle contract; Android debug APK build was still in progress at this update. Do not claim a new APK until artifact upload is confirmed.
- No Supabase migration, Edge Function deployment, production secret change, or physical-device test was performed.


## 2026-12-23 — developer APK completion for preview isolation tests

- Android developer-test workflow [#407](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51194074796) completed successfully on test commit `7d923bdc11d8472b30e853cfaabcba822036ba44`. Web access-control tests, PWA asset build, server-secret scan, WebView lifecycle contract, Android debug APK build, and artifact upload all passed.
- Artifact `17603553288` (`JuvynDiary-Android-Developer-Test-APK`) is available; size 2,418,223 bytes; archive digest SHA-256 `8545882ee72b5f813a76e5faabb38adf235cf5ab6ccbfeea5df628aea67ce78c`.
- PWA artifact remains `17605795011` (293,123 bytes) from workflow #489. Neither artifact implies physical-device validation.


## 2026-12-24 — bounded photo URL refresh regression and fresh Android/PWA artifacts

- Added `web/tests/photo-signed-url-refresh.test.js` on `feature/android-developer-test-apk` (commit `62572dcc70edea1645fdb989db1ab9c45259f3c4`). The four source-contract tests guard one-shot signed-photo URL refresh, mark-before-await behavior, no cloud refresh in local developer preview, no retry loop after failure, and replacing the image only after an explicit successful response.
- PWA workflow [#490](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51524347007) completed successfully: privacy/access-control tests, production PWA build, server-secret scan, and artifact upload passed. Artifact `17742304579` (293,123 bytes; archive digest `5865bfb18be239b131692d0593c24795b339d12ca29bd091f62a7c0ce814af6b`).
- Android developer APK workflow [#410](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51524346982) completed successfully: web tests, PWA asset build, secret scan, WebView lifecycle contract, Android debug build, and artifact upload passed. Artifact `17743107258` (2,418,226 bytes; artifact digest `af0afcf9bbdf49bcc9fb19e590c32a1c08b2996b4c8911e36923f27fe9152fb4`).
- Downloaded APK archive and verified it contains `assets/web/index.html` and all four local seasonal WebP assets (spring, summer, autumn, winter). Extracted APK SHA-256: `d488b0e65553a672439108dd7814bf1686329e9c68d2ec85180bf38c572fcd97`.
- These are source-contract, CI, build, and archive-content checks only. No physical-device installation, camera/gallery permission interaction, live Supabase/RLS test, or production deployment was performed.


## 2026-12-25 — constrain refreshed private-photo URL destinations

- Hardened the one-shot signed-photo refresh: accepted URLs must use HTTPS, match the configured Supabase origin, contain no URL username/password or fragment, and remain under the `storage/v1/object/sign/diary-photos/` route. This reduces the chance that a malformed same-origin response is used as an image destination.
- Added a focused source-contract regression test for userinfo, fragments, and non-storage paths.
- Code commits: `359ca2ca1abaace02b70d74067f3b11f484ffdae` (runtime guard) and `ea7f8c73f8f26c2d6052509c5bed044e19462d50` (regression test).
- PWA workflow [51686479905](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51686479905) completed successfully; artifact `17808502772` (293,262 bytes; SHA-256 `6ff6182406add557145798c16a015c29e6cfdd5a5d47ed190bc14011ade38e07`). Android developer APK workflow [51686479875](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51686479875) completed its web tests, PWA asset build, server-secret scan, Android WebView lifecycle contract, debug APK build, and artifact upload successfully. Artifact [17807834341](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51686479875/artifacts/17807834341), 2,418,224 bytes; archive SHA-256 `ce843914849f92c0ff4185a7d8ea67d55097c5245e71edbbfe3af03805517889`.
- Automated validation: 142/142 Node tests passed in both PWA and Android workflows; production PWA build, production-bundle server-secret scan, Android WebView lifecycle contract, Android debug APK build, and artifact upload all passed. These are CI/package checks only; no physical-device install/interaction or live Supabase Storage/RLS test was performed.


## 2026-12-26 — approved display defaults regression verification

- Added a regression assertion to `web/tests/settings-persistence.test.js` to lock the approved fresh-install defaults: normal font size, private diary visibility, OS motion preference not overridden, 60 FPS, moderate particle density, and Simplified Chinese.
- Test commit: `edb8f126baedbbfe3fd889ae7e86997b8cf85c30` on `feature/android-developer-test-apk`.
- PWA workflow [#507](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51907123942) passed 149/149 tests, production PWA build, bundle secret scan, and artifact upload. PWA artifact [17896087023](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51907123942/artifacts/17896087023), 293,338 bytes.
- Android developer-test workflow [#437](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51907123900) passed the same 149/149 web tests, PWA packaging, server-secret scan, WebView lifecycle contract, Gradle debug APK build, and artifact upload. APK artifact [17895722410](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51907123900/artifacts/17895722410), 2,418,224 bytes.
- These are automated test/build/package results only. No physical-device installation, visual inspection, live Supabase RLS/Storage test, or production deployment was performed.

- Final Android developer-test workflow [#51933289521](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51933289521) completed successfully on code commit `419d879a0faced23ce0dbeab93f93c9a7c0df278`: all 150 web tests, PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation check, Gradle debug APK build, and artifact upload passed. APK artifact [17905979610](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/51933289521/artifacts/17905979610), 2,418,237 bytes; archive SHA-256 `05e5ffc4cada036f511612c0044739157c2dc064896d71ee0364b9a35df64d82`.

## 2026-12-27 — revalidate authorization on stale community controls

- Hardened the comment form submit handler to re-check that a current account still exists and the session is not a guest immediately before any local or cloud comment write. This closes the stale-form window if the rendered form survives a session transition.
- Hardened public-diary report buttons similarly: the click handler now re-checks the configured cloud client, authenticated user, guest state, and developer-preview mode before opening the report prompt or attempting a database insert.
- Added focused regression tests for stale comment forms and stale report controls. Runtime commits: 9daadeb01eb4e55165a8d01b68478c86da470472 and a8c38ed24d1f3202018d349d6a3bec43a32035d2. Test commits: 06dfffaf9b6e88baf46f5111a0b0dcebe0785c83 and 09f94132f7337e30579936070c2af3d1301060ef.
- PWA workflow [#525](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52096278654) passed all 162/162 tests, production PWA build, production-bundle server-secret scan, and artifact upload. PWA artifact [17970956351](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52096278654/artifacts/17970956351), 293,484 bytes; uploaded ZIP digest sha256:f6d9b442261c2db759a294b26c5f0ad14daca1f646b59c0155f0d35ecf045088.
- Android developer-test workflow [#465](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52096278632) passed all 162/162 web tests, PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation contract, Gradle debug APK build, and artifact upload. APK artifact [17970059499](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52096278632/artifacts/17970059499), 2,418,284 bytes; uploaded ZIP digest sha256:c1d06d1b90de1cea77497af9bc41cfe4c88fa910ee089a75103c012798fcef92.
- These are automated source-contract, CI, and packaging results. No physical-device installation, live Supabase RLS/Storage test, production migration, Edge Function deployment, production secret update, or service purchase was performed.

## 2026-12-28 update — PWA cache isolation and regression follow-up

- Updated the service-worker cache key to `juvyndiary-shell-v13` and restricted activation cleanup to older cache names beginning with `juvyndiary-shell-`. This prevents the app from deleting unrelated service-worker caches when hosted alongside another app on the same origin.
- Added `web/tests/service-worker-cache-isolation.test.js` to assert cache namespacing and the existing no-cache rule for writes, API requests, and cross-origin responses.
- The first CI attempt on `c0718a9607fefe03620c2f3e28c504f1b61cafa1` exposed an existing cache-version assertion still expecting v12. Updated that assertion in `web/tests/seasonal-assets.test.js`; the follow-up APK workflow on `dc0d43f16a9b45beb46a8e2f9c46eee8bca86c1b` has passed all web access-control tests, the PWA build, packaged-secret scan, and Android WebView lifecycle contract so far. Gradle/APK upload was still running at the time of this note.
- No production deployment, database migration, or production-secret changes were performed. Device installation/interaction remains unverified.

## 2026-12-28 follow-up — PWA regression suite green

- Follow-up run [52237428129](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52237428129) on `dc0d43f16a9b45beb46a8e2f9c46eee8bca86c1b` passed all 168 web tests, built the PWA, and uploaded artifact [18027325700](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52237428129) (`JuvynDiary-PWA`, 293,501 bytes).
- The matching Android workflow [52237428117](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52237428117) also passed all 168 web tests, the PWA build, packaged-secret scan, and Android WebView lifecycle contract; its Gradle APK step was still running at the time of this update.

- Final Android result: workflow [52237428117](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52237428117) completed successfully, including Gradle debug APK build and artifact upload [18026412152](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52237428117) (`JuvynDiary-Android-Developer-Test-APK`, 2,418,297 bytes). This is a CI-generated developer APK; installation and on-device interaction have not been verified.


## 2026-12-29 — account-switch protection during diary photo uploads

- Hardened the authenticated diary submit flow by snapshotting the submitting account ID before photo uploads and revalidating that the same non-guest account is still active before any diary insert/update. If the session changes during the asynchronous upload, the save is aborted and the existing failure cleanup removes newly uploaded photo objects.
- Added a regression test proving that the account snapshot occurs before upload and that account revalidation occurs before either diary write path.
- Runtime/test commit: `5c6e1164d9e73bf5493c52e66cd72ca61286995b` on `feature/android-developer-test-apk`.
- Initial attempt `b601da89718042e8fe9e781e8823d4fe6c8d09ac` exposed a regression-test locator issue (the account snapshot had been inserted at the wrong matching guard outside the diary handler); that test failure was inspected from Actions logs, the guard was moved into the diary handler, and a corrected follow-up commit was pushed.
- Corrected PWA/Android workflow run [#477](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52466046756) was still running at the time of this status update. Do not claim test/build/APK success until the run and artifact upload are confirmed.
- No Supabase migration, Edge Function deployment, production secret change, production deployment, or physical-device test was performed.


## 2026-12-29 follow-up — diary account-switch regression test and PWA confirmation

- Corrected the regression test to assert the full post-upload account guard directly rather than slicing away the beginning of the guard or relying on an over-escaped regular expression.
- Final runtime/test commit: `87caed0cf94d199264c75f97f4cb5d22a7e027f3` on `feature/android-developer-test-apk`.
- PWA workflow [run 52466438959](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52466438959) completed successfully on that commit: privacy/access-control tests, production PWA build, packaged server-secret scan, and upload all passed. Artifact [18121583565](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52466438959/artifacts/18121583565), 293,543 bytes; digest `sha256:e8226609f71ba2b5763515d29aef3d8ab4c6b35909b691489dcf559550a6b9c8`.
- Matching Android developer-test workflow [run 52466439133](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52466439133) was still running; do not claim a new APK until its completion and artifact upload are confirmed.
- No physical-device installation, live Supabase/RLS test, production migration, Edge Function deployment, production secret update, or deployment was performed.


- Final PWA workflow run 52466438959 passed all 172/172 tests, production PWA build, packaged-secret scan, and artifact upload. Artifact 18121583565 (293,543 bytes; SHA-256 `e8226609f71ba2b5763515d29aef3d8ab4c6b35909b691489dcf559550a6b9c8`).
- A matching Android run on the immediately preceding test commit `ca992b3d2f70cdba9ac0297cdb6ba219f5469e61` completed successfully and uploaded APK artifact 18121467228 (2,418,297 bytes; SHA-256 `a6e071887e6d10387f6d113e98a3ec1fca4a4a36826ea5a447c232001094b4ef`). Runtime code is unchanged between that commit and `87caed0cf94d199264c75f97f4cb5d22a7e027f3`; the latter corrects the test assertion. The matching Android run for the final test commit was still building at the time of this update.


## 2026-12-30 — PWA offline cache namespace isolation

- Hardened `web/sw.js` so offline fallback reads use `caches.open(CACHE).match(...)` rather than global `caches.match(...)`. This prevents a same-origin response stored by another app's cache from being returned for a matching URL.
- Kept the existing safeguards that bypass caching for non-GET requests, cross-origin requests, and non-static resources.
- Added regressions in `web/tests/service-worker-cache-isolation.test.js` for app-scoped offline reads and navigation fallback. The first CI attempts exposed a malformed test regex and then an incorrectly escaped static-extension matcher; both were corrected before the passing build.
- Runtime/test commits: `40d230a8259e69310a6e8eeb3f25564adbff72b3`, `f0fd962d56a7b62523e73e6b8d6274222a013973`, and final matcher correction `8c1d209fbaf02e737c652a24ad4c9bf2ed27b34a`, all on `feature/android-developer-test-apk`.
- PWA workflow [#543](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52693607856) passed on 2026-12-30: 175/175 tests, production PWA build, server-secret scan, and artifact upload. Artifact [18217330909](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52693607856/artifacts/18217330909), 293,647 bytes; digest `sha256:a4e125f3367a0d29716640dfa612910412acb5548230c7f70dfd4905e4458dc1`.
- Android workflow [#494](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52693607839) completed successfully: 175/175 web tests, PWA asset build, packaged-secret scan, WebView lifecycle/back-navigation checks, Gradle debug APK build, and artifact upload all passed. APK artifact [18215399832](https://github.com/LoveEmma-clud/JuvynDiary/actions/runs/52693607839/artifacts/18215399832), 2,418,379 bytes; digest `sha256:137b04df0bd69d40167b61460ada5f2ba4a84e5d874c20120a5a240f7ed9fd2b`.
- Automated tests/build evidence only; no physical-device installation, live Supabase two-account RLS/Storage validation, production migration, deployment, or paid service was performed.
