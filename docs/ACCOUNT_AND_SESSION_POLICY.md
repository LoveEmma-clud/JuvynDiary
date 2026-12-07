# JuvynDiary account and session policy

## Sign in once per installation

- After a successful sign-in, keep the authenticated session in persistent device storage.
- Restore the session automatically when the app opens again. A returning signed-in user should go directly to the main app, not see the welcome/sign-in screen.
- Refresh expiring access tokens through the authentication provider. Do not ask the user to sign in again on every launch while the session remains valid.
- Explicit sign-out clears the local session and returns to the welcome screen.
- Uninstalling the app normally removes its local app data/session. After reinstall, the user signs in again to access the same cloud account and cloud diaries.
- Clearing browser/site data, using a different browser profile, or revoking the session can also require signing in again.
- Guest mode is a temporary local-only experience, not a registered account or persistent user identity.
- Do not create or retain a guest account profile on the server. Do not generate a public user code, QR identity token, friend identity, or account security-event history for a guest.
- Do not request or retain guest email, password, or registration details. A guest may use local diary features without creating an account.
- Guest diary entries may remain stored locally on that device so the user can continue using the diary on that installation; this is local diary content, not a saved guest account/profile. It is not uploaded, synchronized, or merged into a registered account automatically.
- If the user uninstalls the app or clears its site/app data, guest-only local diaries may be lost. Registered-account cloud diaries remain associated with the registered account.
- Guest data must not be silently merged into a registered account.

## Account lifetime and credential handling

- A registered account is intended to remain available long-term, across devices and app reinstalls, until the account is explicitly deleted or the authentication service/account is otherwise unavailable.
- The account's email, public user code, profile, and diary records are server-side account data. Reinstalling the app must not delete them.
- Passwords must never be stored as readable text by JuvynDiary, in local storage, diary tables, analytics, or administrator screens. The authentication provider stores and verifies password credentials using its password-hashing system.
- The app stores only the provider-managed session needed to keep the current device signed in. Session tokens are credentials: never log, display, export, or send them to administrators.
- Successful-login security events may record the account reference, event type, and timestamp only. They must not contain passwords, access tokens, refresh tokens, diary content, or other secrets.

## Implementation notes and limits

The web client explicitly enables persistent sessions and automatic token refresh. Android WebView uses its persistent web storage for the same app origin; the iPhone home-screen web app uses the browser-managed site storage.

Persistent web storage is not equivalent to hardware-backed encrypted storage. Protect the device with its screen lock, do not share an unlocked device, and sign out on a device you no longer control. Account/session persistence still depends on the authentication provider, device storage, network availability, and the provider's current service limits. The zero-fee project policy means availability and retention must not be described as an unconditional lifetime guarantee.
