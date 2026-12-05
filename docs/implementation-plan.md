# Linkee.bio — implementation plan

## Observed codebase (2026-11-03)

The `linkee/` working directory was **empty**: no source, git history, database,
migrations, Docker files, CI, screenshots or docs. Neighbouring repositories in the
workspace (`BoMesh`, `engrisk`, `homelab`) contain no Linkee references. There is no
existing auth, billing, customer data, or public URL structure to preserve, so this is a
greenfield build. The canonical public URL shape for a link-in-bio product
(`https://linkee.bio/<slug>`) is adopted so future imports of existing pages keep URLs.

## Reuse

Nothing to reuse in-repo. Reused from the ecosystem instead of hand-rolling:

| Concern | Choice |
| --- | --- |
| App + API | Next.js 16 App Router (route handlers + server actions), TypeScript |
| UI | HeroUI v3 (`@heroui/react`, `@heroui/styles`), Tailwind v4, `@gravity-ui/icons` |
| DB | PostgreSQL 16, Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg`) |
| Auth | Auth.js v5 (`next-auth@5` beta) Credentials provider, JWT session, scrypt hashes |
| Validation | Zod 4 |
| Images | `sharp` (normalize to JPEG, strip EXIF, read dimensions) |
| AI | OpenAI Chat Completions over `fetch` (no SDK); OpenRouter is unreachable from the homelab's ISP |
| Jobs | Postgres `Job` table + in-process worker (`FOR UPDATE SKIP LOCKED`) |

## Key decisions

- **Cache Components disabled.** Every dashboard route is per-user and dynamic; the
  classic dynamic-by-default model is simpler and correct here.
- **Two separate Meta logins, never mixed:**
  - Instagram: *Instagram API with Unified Login* (Facebook Login for Business with the
    `INSTAGRAM_CONFIG_ID` configuration, `graph.facebook.com`), permissions `instagram_basic`,
    `instagram_manage_comments`, `instagram_content_publish`, `instagram_manage_messages`
    (Comment to DM / the DM button in Comments) set on the configuration (the dialog has no `scope`).
    Professional (Business/Creator) accounts only. The code yields a Business Integration System
    User token that never expires (no refresh job); `/me/assigned_instagram_accounts` lists the
    shared Instagram accounts, each stored as its own `SocialAccount` with that token, and every
    call uses the Instagram account ID in the path. Granted permissions/expiry come from
    `debug_token`. *Instagram API with Instagram Login* (`graph.instagram.com`) was used first;
    Meta no longer offers it to new apps.
  - Facebook: *Facebook Login* for Pages (`graph.facebook.com`), scopes
    `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `publish_video`.
    Each selected Page is stored as its own `SocialAccount` with a Page token.
- **Durable background work without new infrastructure:** a `Job` table claimed with
  `SELECT … FOR UPDATE SKIP LOCKED`, started from `instrumentation.ts` inside the Next.js
  Node server (safe with multiple instances). Heartbeat row gates the Auto-reply toggle.
  Used for: publishing targets, Instagram sync and auto-replies, daily maintenance.
- **Webhooks:** signature verified (`X-Hub-Signature-256`), comment upserted by unique
  Instagram comment ID (idempotent), auto-reply job enqueued with a unique `dedupeKey`,
  `200` returned immediately. No AI call in the request.
- **AI cost control:** suggestions only on explicit click, cached per comment +
  settings hash, short prompt (comment + caption excerpt + brand settings), low
  `max_tokens`, reasoning disabled by default, per-minute + daily quotas from plan.
- **Entitlements:** `User.plan` (`FREE`/`PRO`). PRO unlocks AI and publishing. No payment
  gateway (none existed); `scripts/set-plan.ts` flips plans for operators.
- **Media:** S3-compatible object storage (RustFS: the homelab's `stacks/rustfs`, bucket
  `linkee`; a local container in dev) + `MediaAsset` rows. The bucket is private; public
  capability URLs `/media/<random key>` stream from it, so Meta can fetch over HTTPS and
  URLs never expire.

## Files / modules

```
app/                      routes (landing, login/signup, dashboard/*, admin/*, [slug], go/, media/, api/)
app/dashboard/*/actions.ts server actions per section
components/{layout,bio,social,comments,publishing}/
lib/db.ts env.ts auth.ts session.ts password.ts crypto.ts plans.ts jobs.ts worker.ts media.ts
lib/bio.ts                themes, slug rules
lib/social/{meta,instagram,facebook,tokens}.ts
lib/ai/{openai,replies,classify,auto-reply}.ts
prisma/schema.prisma + migrations/
lib/data/settings.ts      runtime settings (Admin › Settings: plan limits, upgrade link, AI switch/model, sign-ups)
lib/data/admin.ts         admin queries/mutations (callers guard with requireAdmin)
scripts/set-plan.ts       operator utility
tests/                    vitest unit + fixture tests
Dockerfile, docker-entrypoint.sh, .github/workflows/release.yml, docker-compose.yml (dev DB), .env.example, README.md
homelab repo: stacks/linkee (app), stacks/postgres (database `linkee` via postgres-init), stacks/rustfs (bucket `linkee`), env.yaml
```

## Phase order

0. Bootstrap: Next + HeroUI + Prisma + Auth.js + env validation + Compose; lint/typecheck/build.
1. Link in Bio: landing, signup/login, dashboard shell, editor + live preview, themes,
   public page, click counter.
2. Instagram connection + Inbox: OAuth, token storage, sync, webhooks, manual reply.
3. AI replies (OpenAI): settings, suggestions, usage + quotas, guarded auto-reply.
4. Post to All: uploads, composer, per-destination validation, worker publishing, retry.
5. Production finish: gating, polish, security review, docs, Docker, smoke tests.

## Deployment

Production runs on the homelab (see its README): image `ghcr.io/nguyenduy1910/linkee`
built by `release.yml` and pinned by hand in the homelab's `stacks/linkee`, Traefik + Cloudflare Tunnel at
`https://linkee.<BASE_DOMAIN>` (public subdomain). Database `linkee` on the shared
`homelab-postgres`; migrations run at container start.