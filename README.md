# Linkee

## Run it locally

```bash
npm ci
cp .env.example .env               # fill AUTH_SECRET + TOKEN_ENCRYPTION_KEY (openssl rand -base64 32)
docker compose up -d              # Postgres on POSTGRES_PORT (5432) + RustFS (S3) on S3_PORT (9002)
npm run db:migrate                 # prisma migrate deploy
npm run dev                        # http://localhost:3000 (also starts the job worker)
```

- Sign up with email works with only the core variables. **Continue with Google** needs
  `GOOGLE_CLIENT_ID/SECRET`; **Continue with Instagram**, Comments, Automations and New post need the
  Meta app below; AI drafts and Auto-reply need `OPENAI_API_KEY`. Buttons for providers that
  aren't configured are hidden.
- Plans: everyone starts on Free. Admins switch plans in **Admin › Users** (`/admin`); outside the app,
  `npm run plan:set -- <email or username> PRO` does the same.
- Admin (`/admin`: Overview, Users, Jobs, Prompts, Settings) opens only for users with `isAdmin`; other people get 404.
  Grant the first admin in SQL (`UPDATE "User" SET "isAdmin" = true WHERE id = '…'`), then grant others
  in Admin › Users. Admin › Settings changes plan limits, the upgrade link, the AI switch and model, and
  whether new sign-ups are open, without a deploy. Admin › Prompts edits the AI instructions per provider
  (public reply, DM, comment category); the app always adds the Reply style, the thread and the output format.
- Admin › Users › **New page** makes a page for a client (no login yet) and opens its editor
  (`/admin/users/<id>/page`). **Give access** hands it over: an email is claimed with Continue with
  Google (email + password sign-up can't claim it, since emails aren't verified), an @instagram handle
  with Continue with Instagram.
- Meta must reach the app over public HTTPS for webhooks and media publishing: use a tunnel
  (e.g. `cloudflared tunnel --url http://localhost:3000`) and set `APP_URL` to it.
- Code map: the UI only talks to `lib/data/*` (domain types in `lib/data/types.ts`) and Server
  Functions in `app/actions/*`. `lib/data/*` is the backend facade over Prisma (`lib/db.ts`), Meta
  (`lib/social/*`), OpenAI (`lib/ai/*`), uploads in S3-compatible storage (`lib/media.ts`,
  `lib/storage.ts`; RustFS) and the Postgres job
  queue (`lib/jobs.ts`, `lib/worker.ts`, started from `instrumentation.ts`).
- The approved UX spec is `ux_preview/` (open `ux_preview/ux-preview.html`).

## Setup Instagram + Facebook

Links:

- Meta apps: <https://developers.facebook.com/apps>
- Instagram API with Unified Login: <https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication>
- Instagram webhooks: <https://developers.facebook.com/docs/instagram-platform/webhooks>
- Facebook Login for Business: <https://developers.facebook.com/docs/facebook-login/facebook-login-for-business>
- App Review: <https://developers.facebook.com/docs/app-review>
- Business verification: <https://developers.facebook.com/docs/development/release/business-verification>
- Switch to an Instagram professional account: <https://help.instagram.com/502981923235522>

Flow:

1. Create a **Business** app in Meta apps. In *App settings → Basic*, fill in the App domain,
   Privacy Policy URL and Data deletion URL, then copy the App ID/secret into
   `META_APP_ID` / `META_APP_SECRET`.
2. Add **Instagram → API setup with Unified Login** and create a **Facebook Login for Business
   configuration**: token type *Business Integration System User access token* with expiration
   *Never*, assets *Instagram accounts*, permissions `instagram_basic`, `instagram_manage_comments`,
   `instagram_content_publish`, `instagram_manage_messages`. Copy its Configuration ID into
   `INSTAGRAM_CONFIG_ID` (Unified Login uses `META_APP_ID` / `META_APP_SECRET`). In *Facebook Login for
   Business → Settings*, add the Valid OAuth Redirect URI `${APP_URL}/api/social/instagram/callback`
   (used for both **Continue with Instagram** and **Connect Instagram**).
3. Set up **Webhooks** for the *Instagram* object with callback `${APP_URL}/api/webhooks/instagram`,
   verify token = `META_WEBHOOK_VERIFY_TOKEN`, and subscribe the `comments` and `messages` fields
   (comments feed Comments / Automations / Auto-reply; messages show replies to your DMs). Linkee
   subscribes each connected account (`/<IG_ID>/subscribed_apps`); payloads are signed with
   `META_APP_SECRET`.
4. Add the Valid OAuth Redirect URI `${APP_URL}/api/social/facebook/callback` too (Facebook Pages).
5. Set `APP_URL` to the public HTTPS domain and deploy. Meta must be able to reach
   `/api/webhooks/instagram` and `/media/*` without a login.
6. Test in Development mode: add the Instagram/Facebook test accounts under *App roles*, then in
   Linkee use *Settings → Connect Instagram / Connect Facebook Page*; existing comments arrive in
   *Comments* within a minute (or press *Check for new comments*). One Unified Login can share several
   Instagram accounts; each becomes its own connection (within the plan's limit).
7. Go live: complete Business verification, request **Advanced Access** in App Review for
   `instagram_basic`, `instagram_manage_comments`, `instagram_content_publish`,
   `instagram_manage_messages`, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` and
   `publish_video`, then switch the app to **Live**.

## Setup Google sign-in

1. Google Cloud console → *APIs & Services → Credentials → Create OAuth client ID* (Web application).
2. Authorized redirect URI: `${APP_URL}/api/auth/google/callback`.
3. Copy the client ID/secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
