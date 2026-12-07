# JuvynDiary backend setup (free-tier-first)

This folder contains the database security foundation. It is not active until a project is configured.

## Why a backend is required
The browser-only diary stores data on one device. It cannot safely provide accounts, cross-device sync, friends, public posts, or per-user isolation by itself.

## Supabase setup
1. Create a Supabase project and choose the free plan. Do not add a paid plan or billing upgrade.
2. Open SQL Editor and run `schema.sql`.
3. In Project Settings → API, copy the Project URL and the **anon/public** key only.
4. Never put the service_role/secret key in website code, GitHub, or chat.
5. Configure Auth → URL Configuration with the eventual HTTPS site URL and redirect URL.
6. Configure email/password sign-in. Provider login for WeChat/QQ is not enabled in this first free baseline; it requires provider credentials and must be reviewed separately.
7. Create a private Storage bucket named `diary-photos`. Add policies so authenticated users can only upload/read/update/delete files under a folder named with their own auth user UUID. Do not make private diary photos public.
8. Test two separate accounts: each must be unable to read or modify the other's private entries or files.

## User identity
The database trigger creates a user code from UTC registration date + four random digits. It retries collisions and uses an eight-digit random suffix after repeated collisions. A separate random UUID is used for QR identity; QR content must never expose email or password.

## Administrator limitation
The application can enforce owner-only administrator actions on the backend, for the configured owner email. This cannot prevent someone from copying this public repository and modifying their own copy. Protecting the official source repository requires GitHub account security, branch protection, and review controls; an email prompt inside the app cannot protect GitHub source code.

## Cost and privacy
Free-tier limits and terms can change. Keep the project on free tier and do not enter billing details. If a required capability cannot remain free, leave it disabled rather than silently upgrading. Do not upload real private diary content until storage policies and account isolation have been tested.

## Publish the first web preview
The web files are in `docs/`. The repository owner must enable GitHub Pages once:
1. Open repository Settings → Pages.
2. Under Build and deployment, choose **GitHub Actions** as the source.
3. Merge the reviewed PWA pull request into `main`.
4. The Pages workflow will deploy the site at `https://loveemma-clud.github.io/JuvynDiary/` after the owner enables Pages.
5. On iPhone, open that HTTPS address in Safari → Share → Add to Home Screen. On Android, open it in Chrome → menu → Add to Home screen / Install app.

This workflow has been committed but cannot deploy until Pages is enabled and the pull request is merged. A PWA shortcut is not the same as an App Store app.
