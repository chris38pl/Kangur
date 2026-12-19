# Kangur - Deployment

**Companion to:** [architecture.md](./architecture.md) · [prd.md](./prd.md) · [roadmap.md](./roadmap.md) · [cursor-rules.md](./cursor-rules.md)  
**Status:** Ops runbook (3 environments)  
**Last updated:** 2026-07-23

Canonical env templates: [backend/.env.example](../backend/.env.example) · [mobile/.env.example](../mobile/.env.example)

---

## 1. Environments

| Env | Purpose | Backend | Neon DB | Clerk | Stripe | Mobile (EAS) |
|-----|---------|---------|---------|-------|--------|--------------|
| **Local** | Daily work | `http://localhost:3000` | `kangur-dev` | Development | Test | `development` |
| **Staging** | Pre-release tests | `https://staging-api.getkangur.com` (branch `staging`) | `kangur-staging` | Development (same project) | Test | `preview` → Kangur TEST, installed from an EAS link ([§6.7](#kangur-test-appkangurtest)) |
| **Production** | Live | `https://api.getkangur.com` (branch `main`) | `kangur-prod` | Production instance | Live | `production` → store |

**Landing:** `https://www.getkangur.com`. The same pages answer on `https://staging.getkangur.com` and on Vercel Preview URLs, where every response carries `X-Robots-Tag: noindex, nofollow` (`backend/next.config.ts`, decided by host).

Sync on MVP is **HTTP polling** (`EventPollingProvider`), not Ably/Pusher. Test “realtime” = shared-list polling behaviour.

---

## 2. Domains (`getkangur.com`)

| Purpose | Host / path |
|---------|-------------|
| Landing + legal | `https://www.getkangur.com` - Polish without a prefix (`/`, `/faq`), other languages under `/{locale}/…` (en, de, ru, uk, fr, es, it, cs, be). `/pl/…` is a 308 to the same page without the prefix. See [Landing URLs](#landing-urls) |
| API Production | `https://api.getkangur.com` → Vercel branch `main` |
| API Staging | `https://staging-api.getkangur.com` → Vercel branch `staging` |
| Landing staging | `https://staging.getkangur.com` (branch `staging`), hidden from search engines |

One Vercel project can serve all of these via domain + env mapping. PR Preview deployments stay on temporary `*.vercel.app` URLs and do **not** replace the stable staging API host.

### Landing URLs

Search engines must see one stable page per address, so:

- A URL without a prefix answers 200 in Polish. It redirects (307) only a human arriving from outside whose own choice (cookie `kangur_lang`, set by the language switcher) or browser asks for another language, and only where the path reads the same in every language. Crawlers and links clicked on the site are never redirected by language, and `/pl/…` always ends in Polish.
- Every page is registered in `backend/lib/marketing/routes.ts`. Navigation, hreflang, sitemap, the proxy and the SEO guard all read it. Titles and descriptions: `page-meta.ts`.
- Pages are prerendered and set no cookie, so the CDN keeps them. Do not read `headers()` or `cookies()` in `app/[locale]`, that would make the whole site dynamic again.
- Copy lives in `backend/lib/marketing/content/`, home page in ten languages, the other pages in the languages they exist in. Polish copy is typeset once by `typography.ts` (no one-letter word at the end of a line). Links inside copy use the marks of `rich-text.tsx`, so a page that disappears breaks the build instead of the site.
- `public/img`, `public/og` and the matching `*.generated.ts` are made from real app screens and approved drawings by scripts in `.marketing/06-seo` (outside git). File names carry a content hash. Do not edit them by hand.
- `/pobierz`, `/get` and `/download` send a phone to its own store and a computer to the buttons on the home page (307, never cached, never indexed). Use them in QR codes.
- `/invite` (`/en/invite`, ...) is where the invitation e-mail leads, see [Resend](#66-resend-optional). It is `noindex` in `routes.ts`, so it has no canonical or hreflang, stays out of the sitemap and needs no links from other pages. `pnpm test:seo` checks all of that.
- Tools (`/narzedzia`, `/lista-zakupow-na-wigilie-i-swieta`, `/lista-zakupow-na-tydzien`, `/lista-zakupow-z-podzialem-na-kategorie`) exist in Polish only. They run in the browser and keep what people type in `localStorage` under `kangur-www:`, nothing is sent. Their data and maths: `lib/marketing/lists` and `lib/marketing/aisles` (the product catalogue of the app plus everyday names), covered by `pnpm test:marketing`. The app's server reads products typed by hand with the same `aisles/recognise.ts` (docs/category-classification-analysis.md). Change the storage key when the shape of a saved value changes.
- Every tool ends in the app, with `ToKangur`: copy the list, tap "Schowek" on the Start screen, invite the others. Text for Kangur comes from `lists/parts.ts`: one list per trip, no headings, up to 8000 characters, and no two products of one name, because the import keeps only the first. A computer shows a QR code with the list inside the address after `#` (`lists/handoff.ts`, `qr/encode.ts`), so it never reaches a server, and the phone that scans it opens the same list. There is no printing on the site, on purpose: `pnpm test:marketing` (the sources) and `pnpm test:seo` (the HTML) fail when it comes back.
- The Christmas calculator is about one year. Every autumn check the trading Sundays and days off, then update `CHRISTMAS`, `WHEN` and the amounts for the days without shops in `lists/christmas.ts`, the dates in `content/topics/christmas-tool.ts`, `content/topics/tools.ts`, `page-meta.ts`, then rebuild the share image. The strip on the home page hides itself after `CHRISTMAS.strip`, the page says the holidays are over after `CHRISTMAS.over`. The address stays the same. `pnpm test:seo` warns from 15 October.
- Browsers: the site targets Safari 15.4 and Chrome 100 (`browserslist` in `backend/package.json`). Nothing in the bundle may need more, class static blocks and regex lookbehind included, or the tools are dead there. `pnpm test:seo` looks for both.
- After a production deploy with new or changed pages: `pnpm seo:indexnow` (dry run), then `pnpm seo:indexnow --send`. Google is told by the sitemap.
- `pnpm test:marketing` covers every redirect. After a build, `pnpm test:seo` reads the HTML and fails on a page that stopped being static, a broken link, a wrong canonical or hreflang, a title Google would cut, an orphan page or a dash the house style forbids. Both run in CI.

### Hard rule - API host isolation

API and technical endpoints (`/api/v1/...`, `/health`, `/metrics`, etc.) are available **only** under `api.*` subdomains (`api.getkangur.com`, `staging-api.getkangur.com`). The apex domain `getkangur.com` **never** serves those paths.

External configs (Google Play, Clerk, Stripe) must use apex URLs (`https://getkangur.com/...`), never `api.*`.

This keeps future surfaces (`app.getkangur.com`, `admin.getkangur.com`) independent while the API contract stays in one place.

---

## 3. Git & release flow

```
feature/*
      │
      ▼
Local merge → staging  (+ push origin staging)
      │
      ▼
Vercel deploy staging (build:vercel + migrate)
      │
      ▼
Smoke tests
      │
      ▼
Google Play Closed Testing
      │
      ▼
Akceptacja
      │
      ▼
Local merge staging → main  (+ push)   [when releasing]
      │
      ▼
Deploy Production
      │
      ▼
Google Play Production
```

Branch model:

```
feature/xxx  →  staging  →  main
```

- **`staging`** - shared pre-production API + Closed Testing builds
- **`main`** - production API + store production
- **Default merge path:** local `git checkout` target → `git pull` → `git merge` source → `git push` (no GitHub PR / `gh` required). GitHub PRs are optional when you want review UI.

### 3.1 Merge feature → staging (agent / ops)

```bash
git fetch origin staging <feature-branch>
git checkout staging
git pull origin staging
git merge <feature-branch>    # fast-forward when possible
git push origin staging
```

Vercel picks up `staging` and runs `pnpm build:vercel` (`prisma migrate deploy` included).

### 3.2 Promote staging → main

```bash
git fetch origin main staging
git checkout main
git pull origin main
git merge staging
git push origin main
```

Only when explicitly releasing to production.
---

## 4. Deployment order

Never guess “migrate or deploy first.” Always:

1. **Merge branch** (`feature/*` → `staging`, later `staging` → `main`)
2. **Deploy Backend** (Vercel) - build runs `pnpm build:vercel` (`prisma migrate deploy` → `prisma generate` → `next build`) via [`backend/vercel.json`](../backend/vercel.json)
3. **Verify API health** - smoke: auth, list CRUD, billing route reachable
4. **Verify Stripe webhook** - Dashboard deliveries + checkout smoke
5. **Build Mobile** - EAS `preview` (staging) or `production` (main)
6. **Closed Testing** - Google Play closed/internal track (staging path)
7. **Production** - store production track (after `main` deploy + acceptance)

Same order for staging and production. Migrations apply **during the Vercel build** (before the new deployment goes live). Failed migrate fails the build — new code without schema does not ship.

Manual escape hatch (local / broken deploy):

```bash
cd backend
pnpm db:migrate:deploy   # against that env’s DIRECT_URL
```

Local Stripe webhooks:

```bash
stripe listen --forward-to localhost:3000/api/v1/billing/webhook
```

---

## 5. Rollback (MVP)

```
Deployment failed
      │
      ▼
Rollback Backend (Vercel previous deployment)
      │
      ▼
Rollback Mobile?
  ├── Yes (build already in store track) → halt / halt rollout
  └── No (not published) → skip
      │
      ▼
Restore DB?
  ├── Migration broke schema/data → Neon branch restore / backup
  └── Code bug only → skip DB restore (prefer forward-fix)
      │
      ▼
Disable feature flag? (kill switch without full rollback)
```

| Layer | MVP action |
|-------|------------|
| Backend | Redeploy previous Vercel deployment |
| Mobile | Only if already in Closed/Production - halt rollout; otherwise don’t publish |
| DB | Restore only when migration damaged schema/data; prefer forward-fix when safe |
| Feature flag | Kill switch: `HISTORY_SUGGESTIONS_ENABLED=false` (backend) and/or mobile `EXPO_PUBLIC_*` |

---

## 6. Services matrix

### 6.1 Vercel (backend)

- **One project**
- `main` → `api.getkangur.com` (Production env vars)
- `staging` → `staging-api.getkangur.com` (Preview / Staging env vars - map branch `staging` to the staging domain)
- Landing `getkangur.com` on production - same Next.js `backend/` deploy (`app/(marketing)/`); set `NEXT_PUBLIC_SITE_URL=https://www.getkangur.com` (Vercel 308-redirects the apex to www; the code also upgrades an apex value to www, see `backend/lib/marketing/site.ts`)
- Root directory: `backend`
- Region: `fra1` (Frankfurt), set in [`backend/vercel.json`](../backend/vercel.json), next to the Neon database (`eu-central-1`). Vercel's default `iad1` (Washington) made every database read cross the Atlantic, about 0.1 s each, and an app request makes 5 or 6 of them
- Build: `pnpm build:vercel` (see [`backend/vercel.json`](../backend/vercel.json) + `backend/package.json`)
  - `prisma migrate deploy` (needs `DIRECT_URL`)
  - `prisma generate && next build`
- CI / local `pnpm build` does **not** migrate (dummy DB in CI) — only Vercel uses `build:vercel`
- Prefer **Neon → Vercel integration** for `DATABASE_URL` / `DIRECT_URL` per environment
- Ensure `DIRECT_URL` is set for **Production** and **Preview** (staging) build env — migrate fails closed without it

### 6.2 Neon (Postgres)

| Env | DB / branch |
|-----|-------------|
| Local | `kangur-dev` |
| Staging | `kangur-staging` |
| Production | `kangur-prod` |

- Runtime: **pooled** URL → `DATABASE_URL`
- Migrations: **direct** URL → `DIRECT_URL`
- Timeouts: none needed in `DATABASE_URL`, the server adds them (`backend/lib/databaseUrl.ts`). A value set in the address wins
- **Never** point staging at production (or vice versa)
- No Prisma Accelerate on MVP

```bash
cd backend
pnpm db:migrate:deploy   # manual / local; Vercel runs this in build:vercel
```

### 6.3 Clerk

| Env | Instance |
|-----|----------|
| Local + Staging | **Development** (one project) |
| Production | **Production** instance |

Mobile `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` must match the backend publishable key for that environment. No Clerk webhooks in MVP - Bearer JWT only.

**Forgot password (mobile):** On each Clerk instance (Development + Production), enable Email/Password and the **reset password email code** strategy (`reset_password_email_code`). Keep the default reset-password email template active. No Resend/SMTP app integration — Clerk sends the code.

### 6.4 Stripe

One Stripe account; modes split by environment:

| Env | Mode | Price IDs |

|-----|------|-----------|
| Local + Staging | **Test** | `price_test_*` (e.g. monthly) |
| Production | **Live** | `price_live_*` |

**Price IDs are never shared** across test and live. Set per env:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET` (one secret **per webhook endpoint URL**)
- `STRIPE_PRICE_PREMIUM_MONTHLY` (and yearly when used)
- `STRIPE_PRODUCT_PREMIUM` (product id for the env)

Webhook endpoints:

| Env | URL |
|-----|-----|
| Local | `stripe listen` → `localhost:3000/api/v1/billing/webhook` |
| Staging | `https://staging-api.getkangur.com/api/v1/billing/webhook` |
| Production | `https://api.getkangur.com/api/v1/billing/webhook` |

Events handled: `checkout.session.completed`, `customer.subscription.created|updated|deleted`.

### 6.4b Google Play Billing (Android Closed Testing)

Architecture: [docs/adr/0001-billing-platform.md](./adr/0001-billing-platform.md). Catalog SKUs live in `shared/billing` `providerConfig.google`.

**Play Console (app `app.kangur`):**

| Catalog id | Product ID | Base plan ID |
|------------|------------|--------------|
| `PREMIUM_MONTHLY` | `premium_monthly` | `monthly` |
| `PREMIUM_YEARLY` | `premium_yearly` | `yearly` |

1. Create subscription products + base plans matching the table (optional free-trial offer in Play, not Stripe).
2. Add **license testers** for Closed Testing.
3. Link a Google Cloud **service account** with Android Publisher access; paste JSON (or base64) into `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`.
4. Set `GOOGLE_PLAY_PACKAGE_NAME=app.kangur` on staging/production API.
5. **RTDN:** Pub/Sub topic → push to `https://staging-api.getkangur.com/api/v1/billing/webhook/google` (prod: `api.getkangur.com`).

**Client:** Android uses Play Billing via `expo-iap` → `POST …/billing/verify` (`provider: google`). Web keeps Stripe Checkout. iOS uses StoreKit via `expo-iap` → `POST …/billing/verify` (`provider: apple`, proof `transactionId`).

**Closed Testing checklist:** no Stripe on Android paywall; purchase→verify→ApplyPurchase→finish; restore after reinstall + Google account change; refund/grace/expiry via RTDN; Billing Debug via `ENABLE_BILLING_DEBUG` / `EXPO_PUBLIC_ENABLE_BILLING_DEBUG`.

### 6.4c App Store Billing (iOS)

Architecture: [docs/adr/0001-billing-platform.md](./adr/0001-billing-platform.md). Catalog SKU: `providerConfig.apple.productId` = `premium_monthly`.

**App Store Connect (already created):**

- Name: Kangur
- Bundle ID: `app.kangur`
- SKU: `kangur-ios-001`
- Apple ID: `6832296080` (`APPLE_APP_APPLE_ID`, EAS `submit.ios.ascAppId`)

**Subscription (create in ASC, attach to the first version):**

| Catalog id | Product ID | Duration | Intro offer |
|------------|------------|----------|-------------|
| `PREMIUM_MONTHLY` | `premium_monthly` | 1 month | Free, 1 month, new subscribers |

Price: nearest Apple price point to the live Play base plan `premium_monthly` / `monthly`. Family Sharing off. Yearly SKU is not in v1.

**Server:** App Store Server API key (Issuer ID, Key ID, .p8) in `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_BUNDLE_ID=app.kangur`. Verify loads subscription status (Production, then Sandbox for TestFlight). `externalId` is `originalTransactionId`.

**ASN V2** (App Information → App Store Server Notifications):

| Environment | URL |
|-------------|-----|
| Production | `https://api.getkangur.com/api/v1/billing/webhook/apple` |
| Sandbox | `https://staging-api.getkangur.com/api/v1/billing/webhook/apple` |

**Client:** iPhone only (`supportsTablet: false`). `ITSAppUsesNonExemptEncryption` is false. Paywall shows price after trial, privacy and terms links, and Restore purchases. Introductory offers are applied by StoreKit (no offer signature). IAP products exist only for `app.kangur`, not `app.kangur.dev`.

**Builds:** `eas build --platform ios --profile preview` (staging API) for internal TestFlight, then `production`. Submit with `ascAppId` `6832296080`. Release the approved version manually. The listing is live in all countries since 2026-11-10; the landing App Store button links to `https://apps.apple.com/app/apple-store/id6832296080` (override with `NEXT_PUBLIC_APP_STORE_URL`) and adds the campaign: `pt=129764493&ct=<utm_source>-<utm_campaign>&mt=8` (`ct=landing` without UTM), see `backend/lib/marketing/store-links.ts`.

**Still done in Apple portals (not in git):** Paid Apps agreement, bank, tax, APNs .p8 into EAS, Sign in with Apple key into Clerk, subscription localization and review screenshot, App Privacy, screenshots, sandbox testers, TestFlight QA, App Review.

**TestFlight checklist:** sandbox purchase → verify → Premium → finishTransaction; trial is `trialing`; cancel sheet does not grant Premium; restore after reinstall; second purchase on the same Apple ID does not get another free month; cancel keeps Premium until `expiresDate`, then ASN removes it; refund/revoke expires immediately; Manage opens App Store subscriptions. In sandbox a 1 month period renews in about 5 minutes.

### 6.5 OpenAI

One OpenAI account, **two projects**:

| Project | Used by |
|---------|---------|
| **Kangur Development** | Local + Staging |
| **Kangur Production** | Production |

Separate API keys, usage, limits, and billing dashboards. Set `OPENAI_API_KEY` per env. Optional: `OPENAI_MODEL_TEXT`, `OPENAI_MODEL_VISION`, `AI_FREE_LIFETIME_CREDITS` (default `10`; legacy `AI_FREE_MONTHLY_CREDITS` still accepted).

### 6.6 Resend (required for invitations)

Invite emails go out only when `RESEND_API_KEY` + `EMAIL_FROM` are set. Without them, invitations are still created, but no e-mail goes out, and a person without an account has no other way in. Keep Resend click tracking off: it would put the invitation link through Resend's own redirect.

Setup, once per Resend account:

1. In Resend, add the domain `getkangur.com` (or a subdomain for sending). Resend lists DNS records: DKIM (`resend._domainkey`), and MX + SPF for the `send` subdomain.
2. Add them in the DNS zone of `getkangur.com`, which is at OVH (nameservers `dns106.ovh.net`, `ns106.ovh.net`), not on Vercel. Leave the existing OVH MX records of the main domain as they are: the mailboxes keep working. Wait until Resend says the domain is verified.
3. Create an API key with sending access.
4. In Vercel, set `RESEND_API_KEY` (sensitive) and `EMAIL_FROM` (for example `Kangur <invites@getkangur.com>`, on the verified domain) for Production and Preview, then redeploy.

The server logs `InviteEmailSkipped` (warning) when a key is missing, and `InviteEmailFailed` (error) with Resend's reason, such as an unverified domain, when Resend refuses. Then `emailDelivered` is false and the app tells the inviter the e-mail did not go out. Neither log line contains the link or the token.

The e-mail links to the invitation page of the site, `/invite` on `NEXT_PUBLIC_SITE_URL` in the e-mail's language, with the token after `#` (`https://www.getkangur.com/invite#t=<token>`). Browsers never send that part, so the token stays out of server logs, the proxy and Referer headers, and the page takes it out of the address before any script starts (`lib/marketing/invite.ts`). The page explains the invitation, shows both stores and has a button with the app link `kangur://invite/<token>`, the link e-mails carried before. The app still opens those, so old invitations keep working. `INVITE_ACCEPT_URL_BASE` is that app link (`kangur://invite`, default), or `kangur-dev://invite` for the development build; it no longer changes the e-mail link.

### 6.7 Expo Push / EAS

| EAS profile | Android / iOS id | App name | Link scheme | API (EAS environment) | Goes to |
|-------------|------------------|----------|-------------|-----------------------|---------|
| `development` | `app.kangur.dev` | Kangur DEV (green badge) | `kangur-dev://` | staging, or `http://<LAN-IP>:3000` locally | dev client |
| `preview` | `app.kangur.test` | Kangur TEST (orange band) | `kangur-test://` | `https://staging.getkangur.com` | install link (EAS internal distribution) |
| `production` | `app.kangur` | Kangur | `kangur://` | `https://www.getkangur.com` | Google Play, App Store |

The three apps sit side by side on one phone: each has its own id, so none replaces another. Only `production` is a store app; Play testing tracks and TestFlight get `production` builds. Names, ids, schemes and icons: `VARIANTS` in [mobile/app.config.ts](../mobile/app.config.ts).

Profiles live in [mobile/eas.json](../mobile/eas.json). They set `EXPO_PUBLIC_APP_ENV`; other `EXPO_PUBLIC_*` via **EAS Secrets** / environment:

- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_APP_ENV` (`development` \| `preview` \| `production`)

Push uses Expo Push API (`exp.host/.../push/send`); keep EAS `projectId` in `app.config.ts` consistent.

**Push delivery vs badge (two systems):**
- Badge / unread dot always comes from `GET /api/v1/notifications` (backend state). App refreshes that data on AppState active, pull-to-refresh, and when a push is received — never treats push delivery as the badge source of truth.
- OS push requires FCM (Android) + APNs (iOS) credentials configured in EAS for this Expo project, a physical device, notification permission granted, and an active `PushDevice` row (`disabledAt` null). Stale Expo tokens are soft-deactivated (`disabledAt`) when Expo returns `DeviceNotRegistered`.
- Android FCM: Firebase project `getkangur`, `mobile/google-services.json` (packages `app.kangur`, `app.kangur.dev`, `app.kangur.test`) wired via `android.googleServicesFile`, FCM V1 service account assigned in EAS credentials to every application ID. Both "Android key (auto created by Firebase)" API keys in Google Cloud must allow each package with the SHA-1 of the key that signs the installed app (for `app.kangur` that is the Play app signing key, not the EAS upload key). A missing SHA-1 fails silently: the app never registers for push. Native change → new EAS Android build required before OS push works.
- Prefs: some types (e.g. list created) default **OFF** — enable in Settings → Notifications for those events to create rows + pushes.
- **Smoke test should verify both notification delivery and badge refresh independently.**

**Sign in with Apple (native):** `app.config.ts` sets `ios.usesAppleSignIn` and the `expo-apple-authentication` plugin. After those native changes, run `expo prebuild` (local iOS) **and** ship a new EAS **Development / Preview iOS** build before device QA. Enable Apple in Clerk Dashboard + Apple Developer (Services ID / key) — credentials are not stored in the repo. OAuth redirects: store `kangur://`, TEST `kangur-test://`, DEV `kangur-dev://`.

#### Dual-install checklist (`app.kangur.dev`)

- [ ] Clerk: allow redirect scheme `kangur-dev://` (and native apps) for Development instance
- [ ] Google Cloud OAuth: Android client for package `app.kangur.dev` + SHA-1 of the **development** keystore (EAS credentials)
- [ ] First `eas build --profile development` — EAS creates a separate Android keystore for the new package
- [ ] Local invites / deep links while on DEV: use `kangur-dev://` (store builds keep `kangur://`)

#### Kangur TEST (`app.kangur.test`)

A release build against staging, installed next to the store app, to check a version on a real phone before the `production` build. Same Clerk instance as the staging site (Development), so the same test accounts. Purchases do not work in TEST: Play and App Store products exist only for `app.kangur`. There is no `expo-updates`, so every change needs a new build. No App Links or Universal Links: `www.getkangur.com` links stay with the store app.

**Android: build and install**

```powershell
cd mobile
npx eas-cli build -p android --profile preview
```

The build ends with a link and a QR code of its page on expo.dev. Open it on the phone, tap Install, let the browser install apps when Android asks. The next TEST build installs over the previous one: EAS keeps the TEST keystore.

**iPhone: register the phone once**

```powershell
cd mobile
npx eas-cli device:create
```

Choose the website method, open the link (or scan the QR code) on the iPhone in Safari and install the profile: Settings → Profile Downloaded → Install. A new phone works only after the next iPhone build.

**iPhone: build and install**

Ad hoc builds need the App Store Connect API key (App Manager role) in the environment: `EXPO_ASC_API_KEY_PATH` (the `.p8` file), `EXPO_ASC_KEY_ID`, `EXPO_ASC_ISSUER_ID`, `EXPO_APPLE_TEAM_ID`, `EXPO_APPLE_TEAM_TYPE=COMPANY_OR_ORGANIZATION`. Then:

```powershell
npx eas-cli build -p ios --profile preview
```

The first build asked twice: reuse the distribution certificate (yes) and which devices go into the profile (all, preselected). The App ID `app.kangur.test`, its ad hoc profile and the push key are on EAS now, so later builds also run with `--non-interactive`. After a new phone is registered, add `--refresh-ad-hoc-provisioning-profile` to put it into the profile. Open the build link on the iPhone and install. iOS 16+ asks once for Developer Mode: Settings → Privacy & Security → Developer Mode → On, restart.

With an API key, eas-cli 21 cannot switch capabilities on a new App ID ("Failed to sync capabilities … Unexpected or invalid value at 'data.relationships.bundleIdCapabilities…'"). Turn on Push Notifications and Sign in with Apple (primary App ID) in the Apple Developer portal, or with `POST /v1/bundleIdCapabilities` of the App Store Connect API, then build again with `EXPO_NO_CAPABILITY_SYNC=1`. For `app.kangur.test` that is done.

**Push in TEST:** Firebase Android app `app.kangur.test` in project `getkangur` (a client in `mobile/google-services.json`), the SHA-1 of the TEST keystore (EAS credentials, `app.kangur.test`) on both Android API keys in Google Cloud, the FCM V1 key and the APNs key assigned to `app.kangur.test` in EAS.

**Icon:** made from the store icons by [mobile/scripts/generate-test-icons.js](../mobile/scripts/generate-test-icons.js).

### 6.8 PostHog + Sentry

Enable from **Closed Testing** onward (**M13.11** — full catalogue, privacy rules, flags, and rollout order in [roadmap.md](./roadmap.md) § M13.11). Tag every event/crash with `environment=development|preview|production` (1:1 with `EXPO_PUBLIC_APP_ENV` / EAS profile; **no** `preview` → `staging` remap). Branch/host names like `staging-api.getkangur.com` stay separate from this property.

**PostHog project:** EU Cloud, organization "Krzysztof Krawiec Software", project **Kangur** (id `373876`), host `https://eu.i.posthog.com`. Since 2026-11-29 the production keys point there: Vercel Production `POSTHOG_KEY` / `POSTHOG_HOST` / `ANALYTICS_ENABLED=1` and EAS production `EXPO_PUBLIC_POSTHOG_KEY`. Before that, both held the token of an empty US project (`523741`) while sending to the EU host, so PostHog dropped every event. Vercel Preview and EAS preview still hold that old token. The app has no EAS Update, so a new key reaches users only with a new store build (first: the build after 1.0.8).

#### PostHog - events (summary)

Props and owners live in `shared/analytics/events.ts` and `ownership.ts` (the build fails when an event has no owner). "Backend" events work from the deploy. "App" events reach PostHog from 1.0.9, the first store build with the EU key. 1.0.9 was built from `main` before PR #46, so the app events and props #46 added come only with the build after 1.0.9: `app_opened`, `auth_screen_viewed`, `sign_up_started` / `sign_up_failed`, `list_created`, `item_added`, `push_permission_result`, `push_registered`, `push_opened`, `target` and `dictated` on `ai_import_*`, `checked_count` and `unavailable_count` on `shopping_finished`. Never list or product text, names, addresses, tokens or AI text: only ids, counts and kinds.

| Area | Event | When | From |
|------|-------|------|------|
| Opening | `app_opened` | Start (`cold_start`) and every return from the background; `first_open`, `updated_from`. Our own event: PostHog's `captureAppLifecycleEvents` stays off, its "Application Opened" carries the opening link (an invitation token) | app |
| | `install_attributed` | Android Play install referrer, once per install | app |
| Sign-up | `auth_screen_viewed` | Welcome, sign-in, sign-up screen (`screen`, `invite`) | app |
| | `sign_up_started` / `sign_up_failed` | Form sent or Google / Apple tapped; failure with `method`, `step`, Clerk `code` or `oauth_no_session`. From 1.0.11 `oauth_no_session` adds `reason` (`browser_cancel`, `browser_dismiss`, `not_ready`, `sign_in_<status>`, `sign_up_<status>`), `browser_error` (iOS window error number), `verification`, `missing` and `elapsed_ms`. Store review devices show up here too: Play pre-launch robots (Android 11, US, random `en-XX` locales) and Apple's (iPhone 16 Pro Max, US) | app |
| | `account_created` | First account upsert | backend |
| | `forgot_password_*` | Password reset steps | app |
| Lists | `list_created` | Every new list, `path`: `empty`, `camera`, `gallery`, `clipboard`, `text`, `recipe`, `history`, `repeat`, `link` (“Otwórz w Kangurze” on a site tool, from 1.0.10) | app |
| | `first_list_created` | First list of the person | app |
| | `item_added` | Product added by hand (`from_catalog`) | app |
| AI import | `ai_import_started` / `_edited` / `_accepted` / `_rejected` / `_failed` | With `source`, `target` (`new` or `existing` list) and `dictated` (text from dictation) | app (`_failed` also backend) |
| | `first_ai_import`, `meal_proposal_*`, `history_merge_*` | First import, from a recipe, from earlier lists | app / backend |
| | `ai_model_completed` | Model call: time, cost in USD, fallback | backend |
| Shopping | `shopping_started` / `shopping_cancelled` / `first_shopping_session` | Shopping Mode entered or left | app |
| | `shopping_finished` | Finish, with `item_count`, `checked_count`, `unavailable_count`, `duration_sec` | app |
| History | `history_opened` / `_search` / `_repeat` / `_repeat_completed` / `_restore` | History screen | app |
| Shared lists | `invitation_sent`, `invite_link_created` | E-mail invitation, one-time link (`channel`) | backend |
| | `invite_link_opened` | Invitation opened: `step` `peek` (before sign-in, distinct id = workspace) or `preview` (join screen, `had_account`, `already_member`); count people by `invitation_id` | backend |
| | `invitation_accepted`, `invite_link_joined`, `invite_joined_other_email` | Joined | backend |
| | `invitation_cancelled` | Pending invitation withdrawn (`kind`) | backend |
| | `workspace_left` / `member_removed` | Someone left or was removed (`role`, `remaining_count`) | backend |
| | `invite_prompt_*`, `name_*` | "Invite" card after shopping, the name step | app |
| Workspaces | `workspace_created` / `workspace_deleted` | Created; deleted by the owner (`member_count`, `list_count`, `had_subscription`) | backend |
| Notifications | `push_permission_result` | Answer to the system dialog (`status`, `place`) | app |
| | `push_registered` | Push registration, once per run and outcome (`ok`, failure `stage` and `code`, never the token) | app |
| | `push_opened` | Push tapped (`kind`) | app |
| | `notification_preferences_changed` | Switches `turned_off` / `turned_on` | backend |
| Premium | `premium_offer_*`, `paywall_viewed` (`source`), `checkout_started`, `billing_purchase_*`, `billing_restore*` | Offer, Premium screen, store purchase in the app | app |
| | `subscription_activated` | Free → Premium (trial or paid), buyer as distinct id | backend |
| | `subscription_cancelled` | Renewal switched off, Premium runs to the period end (`in_trial`) | backend |
| | `subscription_expired` | Premium ended (`was_trial`, `revoked` for refunds) | backend |
| | `subscription_converted` / `subscription_renewed` | Trial became paid; a paid period renewed | backend |
| | `billing_apply_completed` | Every purchase write with `status` (distinct id = workspace) | backend |
| | `billing_portal_opened` | Stripe customer portal (stores manage it themselves) | backend |
| Start guide (1.0.10) | `onboarding_tour_shown` | Start guide opened (`existing_account`, `replay` from Help, `steps`) | app |
| | `onboarding_tour_closed` | Guide closed (`result` completed / skipped, `step` on screen, `existing_account`, `replay`) | app |
| | `onboarding_hint_shown` | One-time list tip (`hint`: `list_first_item`, `list_start_shopping`) | app |
| Lists | `list_closed` | "Zakończ listę": to History without shopping, no push (`place`: list, home, history) | app |
| Other | `review_prompt_requested` | Store review sheet asked for | app |
| | `app_theme_changed` | Profil › Motyw aplikacji picked (`theme`: light, dark, system; light is the default) | app |
| | `feedback_sent` | Feedback from the app (`type`, `has_attachment`, no text) | backend |
| | `account_deleted` | Account deleted (`account_age_days`) | backend |

Subscription changes come from one place, `trackBillingApply` (`backend/lib/billing/billingAnalytics.ts`), after every ApplyPurchase of the verifier, the sync and the Apple, Google and Stripe webhooks. It compares the purchase row before and after the write, so a repeated webhook or a later sync sends nothing twice. Google trials are recognised by `lineItems[0].offerPhase.freeTrial` in the Play response.

Deleting an account does not delete the person in PostHog yet: that needs a PostHog personal API key with `person:write` (a new secret) and a call to the persons API with the user id as distinct id.

No autocapture; no Session Replay in MVP. Every event includes `schemaVersion` + `environment`. Mobile also registers `environment` as a PostHog super-property and attaches it on identify / person `$set`.

Tests: `pnpm test:analytics` in `mobile` and `backend`, `pnpm test:unit` in `backend` (subscription changes, notification switches, invitation props), and `KANGUR_DB_TESTS=1 pnpm test:analytics:db` in `backend` against the Neon `development` branch (every backend event through its feature, caught by `captureEventsForTests`, nothing sent).

#### Sentry - required context

Attach on every event/session:

| Field | Example |
|-------|---------|
| `release` | `1.0.3 (23)` - semver + build number |
| `environment` | `development` \| `preview` \| `production` |
| `userId` | Opaque platform user id |
| `workspaceId` | Active workspace id |
| `domain` / `severity` | Closed enums when set |
| `requestId` | Logical op (e.g. one AI import) |
| device model | e.g. Samsung S25 |
| OS version | e.g. Android 14 |

---

## 7. Environment variables

### 7.1 Backend

Source of truth: [backend/.env.example](../backend/.env.example).

| Variable | Local | Staging | Production | Notes |
|----------|-------|---------|------------|-------|
| `APP_URL` | `http://localhost:3000` | `https://staging-api.getkangur.com` | `https://api.getkangur.com` | No trailing slash; API host (Stripe etc.) |
| `NEXT_PUBLIC_APP_URL` | same | same | same | If needed by Next client |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Preview URL / same as deploy | `https://www.getkangur.com` | Canonical marketing origin; `metadataBase`, canonical, hreflang, sitemap, OG |
| `NEXT_PUBLIC_PLAY_STORE_URL` | Play listing URL | same | same | Home Google Play CTA (default `id=app.kangur`); the page adds `referrer` with the visitor's utm_* |
| `NEXT_PUBLIC_APP_STORE_URL` | optional | optional | optional | Home App Store CTA (default `https://apps.apple.com/app/apple-store/id6832296080`); the page adds `pt`/`ct`/`mt` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | `contact@getkangur.com` | same | same | `/contact` general inbox |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | `support@getkangur.com` | same | same | Support + delete-account |
| `CORS_ALLOWED_ORIGINS` | Expo web origins | as needed | as needed | Comma-separated |
| `DATABASE_URL` | Neon `kangur-dev` pooler | `kangur-staging` pooler | `kangur-prod` pooler | Runtime |
| `DIRECT_URL` | Neon direct | Neon direct | Neon direct | Migrations only |
| `CLERK_SECRET_KEY` | Dev | Dev | Prod | JWT verify |
| `CLERK_PUBLISHABLE_KEY` / `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Dev | Dev | Prod | Match mobile |
| `OPENAI_API_KEY` | Kangur Development | Kangur Development | Kangur Production | Separate projects |
| `AI_FREE_LIFETIME_CREDITS` | `10` | `10` | `10` | Free AI uses (lifetime); legacy `AI_FREE_MONTHLY_CREDITS` still works |
| `HISTORY_SUGGESTIONS_ENABLED` | optional | optional | optional | Kill switch |
| `STRIPE_SECRET_KEY` | Test | Test | Live | Never mix |
| `STRIPE_WEBHOOK_SECRET` | from `stripe listen` | staging endpoint | prod endpoint | Per URL |
| `STRIPE_PRICE_PREMIUM_MONTHLY` | `price_test_*` | `price_test_*` | `price_live_*` | **Never share** test↔live |
| `STRIPE_PRODUCT_PREMIUM` | test product | test product | live product | |
| `STRIPE_PRICE_PREMIUM_YEARLY` | when used | when used | when used | Same split rule |
| `BILLING_RETURN_URL_BASE` | `kangur://premium` | `kangur://premium` | `kangur://premium` | |
| `RESEND_API_KEY` / `EMAIL_FROM` | optional | optional | preferred | Invites |
| `GOOGLE_PLAY_PACKAGE_NAME` | `app.kangur` | same | same | Play package for Publisher API |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | optional local | required for Android IAP | required | Service account JSON or base64 |
| `APPLE_ISSUER_ID` | optional local | required for iOS IAP | required | App Store Connect API issuer |
| `APPLE_KEY_ID` | optional local | required for iOS IAP | required | In-App Purchase key id |
| `APPLE_PRIVATE_KEY` | optional local | required for iOS IAP | required | .p8 PEM or base64 |
| `APPLE_BUNDLE_ID` | `app.kangur` | same | same | Store bundle |
| `APPLE_APP_APPLE_ID` | `6832296080` | same | same | Numeric App Store app id |
| `INVITE_ACCEPT_URL_BASE` | `kangur://invite` (`kangur-dev://invite` with the dev build) | `kangur://invite` | same | App link behind the button of `/invite`; the e-mail always links to that page |
| `PLATFORM_ADMIN_EMAILS` | optional | optional | optional | Bootstrap admins |
| `POSTHOG_KEY` / `POSTHOG_HOST` | optional | Closed Testing+ | required | Product analytics (noop if unset) |
| `POSTHOG_PERSONAL_API_KEY` / `POSTHOG_PROJECT_ID` | optional | optional | for the admin panel | Admin "Technika" reads PostHog: a personal key with Query: Read on project Kangur, and `373876`. Not the app's `POSTHOG_KEY` |
| `ANALYTICS_ENABLED` | `0` | `1` | `1` | Force on in local; kill with `0` |
| `SENTRY_DSN` | optional | Closed Testing+ | required | Crash/API errors |
| `SENTRY_DEV` | `0` | — | — | Force Sentry on in development |

Vercel system vars (`VERCEL`, `VERCEL_ENV`, `VERCEL_URL`, …) are auto-injected - do not paste into local `.env`.

### 7.2 Mobile

Source of truth: [mobile/.env.example](../mobile/.env.example). **No secrets** (no OpenAI, Stripe secret, Clerk secret, DB URLs).

| Variable | Local | Staging / preview | Production |
|----------|-------|-------------------|------------|
| `EXPO_PUBLIC_API_URL` | `http://<LAN-IP>:3000` | `https://staging-api.getkangur.com` | `https://api.getkangur.com` |
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | Dev | Dev | Prod |
| `EXPO_PUBLIC_APP_ENV` | `development` | `preview` | `production` |
| `EXPO_PUBLIC_AI_REVIEW_ENABLED` | as needed | as needed | as needed |
| `EXPO_PUBLIC_HISTORY_SUGGESTIONS_ENABLED` | optional UX hide | optional | optional |
| `EXPO_PUBLIC_POSTHOG_KEY` / `HOST` | optional | Closed Testing+ | required |
| `EXPO_PUBLIC_ANALYTICS_ENABLED` | `0` | — | — | Force on in local Dev Client |
| `EXPO_PUBLIC_SENTRY_DSN` | optional | Closed Testing+ | required |
| `EXPO_PUBLIC_SENTRY_DEV` | `0` | — | — | Force Sentry on in development |

---

## 8. Mobile versioning

Canonical config: [`mobile/app.config.ts`](../mobile/app.config.ts) (not `app.json`).

| Field | When it changes | Example | Source |
|-------|-----------------|---------|--------|
| **Version** (semver) | Milestone / product release only | M13 → `0.9.0`, …, MVP → `1.0.0`, patch → `1.0.1` | `version` in `app.config.ts` |
| **Build** | Every EAS **preview** and **production** APK | `121`, `122`, `123` | Native `versionCode` / `buildNumber` via EAS `autoIncrement` + `appVersionSource: "remote"` |
| **Environment** | Per EAS profile | `development` / `preview` / `production` | `EXPO_PUBLIC_APP_ENV` in [`eas.json`](../mobile/eas.json) → `extra.appEnv` |
| **Commit** | Every EAS build | `95d8561` | `EAS_BUILD_GIT_COMMIT_HASH` → `extra.gitCommit` |
| **API host** | Build-time API URL | `staging.getkangur.com` | `EXPO_PUBLIC_API_URL` (shown on About for misconfig detection) |

**Do not** bump semver on every preview APK. Between milestones testers report e.g. `0.10.0 (Build 122)`.

UI: [`getAppBuildInfo()`](../mobile/lib/app-build-info.ts) powers About + Profile. Dev Client shows **Development Build** (no product semver). About shows Version, Build, Environment badge, Commit (tap to copy), and API.

Sentry / PostHog release label: `{{version}} ({{build}})`.

---

## 9. CI (GitHub Actions)

Target pipeline (no deploy yet - CI ≠ CD):

```
pnpm lint
      │
      ▼
typecheck
      │
      ▼
tests
      │
      ▼
build backend
      │
      ▼
build mobile
```

Current workflow: [.github/workflows/ci.yml](../.github/workflows/ci.yml) - backend lint / typecheck / OpenAPI drift / build; mobile lint / typecheck. Extend toward the full pipeline above; **do not** auto-deploy from CI until CD is intentional.

---

## 10. Checklists

### 10.1 First-time staging / production setup

1. Create Neon DB/branch (`kangur-staging` or `kangur-prod`)
2. Set Vercel env vars for that environment (including Neon `DATABASE_URL` + `DIRECT_URL`)
3. Deploy backend once — `build:vercel` applies pending migrations automatically
4. Configure Clerk keys (Dev for staging, Prod for production)
5. Create Stripe webhook endpoint + Price IDs for that mode; set secrets
6. Set OpenAI key from the correct project (Development vs Production)
7. Configure EAS Secrets for the matching mobile profile
8. Wire PostHog + Sentry (from Closed Testing)
9. Smoke: auth → list → AI import → billing return deep link

### 10.2 Every release

Follow [§4 Deployment order](#4-deployment-order). Bump **semver** only on product milestones; EAS auto-increments **build** on preview/production ([§8](#8-mobile-versioning)).

### 10.3 Safety

- Never put secrets on mobile
- Never mix Live Stripe / Clerk Production / Neon prod with local or staging clients
- Never serve API from `getkangur.com` apex
- Prefer feature-flag kill switches before emergency DB restores

---

## 11. Out of scope (MVP)

- Ably / Redis / object storage / Clerk webhooks
- Automated CD (deploy from CI)
- Prisma Accelerate

Realtime remains smart polling until a later milestone.
