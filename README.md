# JuvynDiary

JuvynDiary is being developed as a cross-platform diary and community app. The web PWA is the shared experience for iPhone and Android; it can be added to the home screen without requiring an App Store download.

## Current implementation branch

See the draft pull request: https://github.com/LoveEmma-clud/JuvynDiary/pull/2

- Responsive PWA shell with five-column navigation: 广场｜消息｜写日记｜意见｜我的.
- Guest mode is read-only and limited to public diary square content; guests do not receive an account, user code, or QR identity.
- Email/password authentication with persistent sessions (requires Supabase configuration).
- Private/public diary creation, editing, deletion, tags, and photo upload foundations.
- Unique user code and QR identity generation in the database.
- Friend requests by user code or QR scan.
- Feedback UI and a fail-closed AI moderation + Resend Edge Function.
- Supabase row-level security policies designed to keep private diaries inaccessible to administrators.

## Build the PWA

```sh
cd web
cp .env.example .env
# Fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY only after creating/configuring Supabase.
npm install
npm test
npm run build
npm run check:dist
```

The production files are generated in `web/dist/`. `npm test` runs the privacy and access-control contract checks before the production build. `npm run check:dist` scans the generated bundle for server-side secret names and Supabase service-role JWTs.

## Backend setup

Follow [Supabase setup](supabase/SETUP.md) and execute [the database schema](supabase/schema.sql) in the intended Supabase project.

## Release status

This is an in-progress foundation, not a public production release. Supabase credentials, OAuth providers, email verification, feedback secrets, hosting, legal review, and two-account privacy tests are not complete. Do not store real private diary content until the RLS isolation tests pass.

No server, domain, CDN, or paid subscription has been purchased. Mainland China direct access must be tested on multiple local carriers; an overseas host cannot guarantee universal mainland availability or speed.
