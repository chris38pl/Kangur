# Kangur - Architecture

**Companion to:** [prd.md](./prd.md) · [cursor-rules.md](./cursor-rules.md) · [roadmap.md](./roadmap.md) · [deploy.md](./deploy.md) · [security.md](./security.md)  
**Status:** Greenfield MVP architecture  
**Last updated:** 2026-07-26

---

## 1. Overview

Kangur is **mobile-first**, but the backend is a **platform**, not “an API for one app.”

```
Kangur Platform (Next.js REST + OpenAPI)
        │
        ├── Expo mobile (MVP client)
        ├── Web app          (future)
        ├── Admin            (future)
        └── Landing hooks    (future)
```

| Layer | Choice |
|-------|--------|
| Mobile | React Native, Expo, Expo Router, TypeScript, NativeWind |
| Platform API | Next.js App Router - versioned REST `/api/v1/...` + **OpenAPI generated from Zod** (never hand-edited) |
| Forms / validation | React Hook Form, Zod |
| Client data | **TanStack Query** + React local state; optional light Zustand |
| Client data - forbidden | **No Redux, MobX, Saga, Context-everywhere** |
| DB | **Neon** (serverless Postgres) + Prisma - **no Prisma Accelerate** for MVP |
| Auth | Clerk (email/password, Google, Apple) |
| Payments | **Billing Platform**: Google Play / Apple / Stripe providers → workspace entitlement (SoT on backend) |
| AI | OpenAI (official SDK) - vision + structured outputs + Zod |
| Sync (MVP) | Smart polling behind `RealtimeProvider` |
| Sync (later) | Ably / Supabase Realtime / SSE - undecided; cost-driven |
| Storage | UploadThing **only** for In-App Feedback attachments (one image); no other durable product media |
| Observability | PostHog + Sentry from Closed Testing (**M13.11** in [roadmap.md](./roadmap.md)); internal Metrics = M13.5 |

**Docs:** `prd.md`, `architecture.md`, `cursor-rules.md`, `roadmap.md`, `deploy.md`, [security.md](./security.md), [navigation-principles.md](./navigation-principles.md) (mobile Root / Task / Details).

---

## 2. Platform vs client

- Backend exposes a **stable REST API** with Zod-validated contracts.
- **OpenAPI is generated from Zod only** (registry + generate script). Never hand-edit the OpenAPI file; fix Zod if it drifts.
- OpenAPI exists so Cursor/Claude/Copilot and codegen can produce typed clients - not for vanity Swagger UI.
- Expo is the first consumer; web/admin must be able to use the same `/api/v1` without rewriting domain logic.
- Prefer Route Handlers for mobile-facing operations.
- No Expo imports in `backend/`.

---

## 3. Repository structure (no packages monorepo)

```
kangur/
├── mobile/                 # Expo app
├── backend/                # Next.js platform API
├── shared/                 # Domain SSOT (locales, categories, themes)
└── docs/
    ├── prd.md
    ├── architecture.md
    ├── cursor-rules.md
    ├── roadmap.md
    ├── deploy.md
    └── navigation-principles.md   # mobile Root / Task / Details
    └── security.md                # threat model + authZ checklist
    └── releases/                  # per-version ship checklists (e.g. 1.0.1.md)
```

Alternative: `apps/mobile` + `apps/backend` - still **without** `packages/`.

Duplicate Zod lightly if needed; extract shared package later when drift hurts.

### 3.1 Mobile - feature-first

```
mobile/
├── app/                    # Expo Router (tabs + stacks only)
├── features/
│   ├── auth/
│   ├── workspace/
│   ├── shopping-list/      # includes Shopping Mode, Finish summary
│   ├── shopping-item/
│   ├── billing/
│   ├── ai/                 # Import, Processing, AI Review
│   ├── profile/
│   └── settings/
├── components/             # Shared primitives only
├── design-system/          # tokens, theme, mascot usage rules
├── lib/                    # api client (from OpenAPI), query, i18n, RealtimeProvider
└── ...
```

**Prefer `features/*`** over horizontal `hooks/utils/services/repositories` dumps.

### 3.2 Backend - feature-first

```
backend/
├── app/api/v1/             # Route handlers
├── openapi/                # Spec or generation pipeline
├── features/
│   ├── auth/
│   ├── workspace/
│   ├── shopping-list/
│   ├── shopping-item/
│   ├── billing/
│   ├── ai/
│   └── ...
├── lib/                    # prisma, clerk, stripe, openai, aiCredits, authorize
├── prisma/
└── ...
```

---

## 4. Navigation architecture

### Bottom tabs

Primary daily workflows (one-handed shopping loop):

1. **Home** - active lists, create, import CTA  
2. **History** - archived lists (read-only), local search, **Repeat** (primary) / Restore (secondary)
3. **Workspace** - avatar, members, invites, plan, **AI Credits**, settings  
4. **Profile** - account hub, language, sign out  

### App Menu (full-screen)

Application-level destinations opened from the Home hamburger as a **full-width screen** nested in the Home tab stack (`/(tabs)/index/menu`) with the **native push / slide** transition - Bottom Tabs stay visible. Not a left drawer, Modal overlay, or Drawer navigator.

**Why full-screen (not a drawer):** better scalability for growing Platform/ops content; more layout space and a cleaner list; richer future destinations feel like real screens; navigation matches iOS/Android stack patterns used elsewhere (Account, Notifications).

Driven by **declarative menu config → visibility predicate → route**.

| Section | Contents |
|---------|----------|
| **Account** | Account details, Subscription, Notifications |
| **Workspace** | Single shortcut to Workspace tab |
| **Application** | Help, Feedback, Privacy, Terms, About |
| **Platform** | Platform Console + Workspace browser — only when `platformRole = ADMIN` |

Tabs stay focused on workflows; the Menu scales for secondary / ops destinations without adding tabs. Do not duplicate tab destinations as menu rows (except the single Workspace shortcut).

### Platform Console

Operational dashboard (`/platform-console`) for product owners / operators (Overview + Realtime KPIs). Workspace browser + Feedback inbox live under the Platform menu for `platformRole === ADMIN`.

### Workspace browser (platform admin)

Admin-only screen (`/workspace-browser`) to list **all** workspaces (search by name / member email, filter Free / Premium), **enter** any space with full product access, or **hard-delete** a space.

- **Enter** does **not** create a `WorkspaceMember` row. `authorize` / `authorizeList` grant platform `ADMIN` a synthetic in-memory `owner` membership for API calls. Mobile keeps an AsyncStorage overlay (`adminBrowsingWorkspaceId`) merged into the workspaces list so `useActiveWorkspace` does not wipe the selection.
- **Delete** is permanent (`DELETE /api/v1/platform/workspaces/:id`, Prisma cascade).

**Phased console tabs (ship when data is valuable - do not build empty shells):**

1. **Overview** (M13.5) - Platform Health + key KPIs  
2. **Realtime** (M13.6) - polling / events / refresh / sync diagnostics (server/proxy metrics for MVP; client ingest = M13.7 post-release)  
3. **Scaling** - after load tests + capacity planning  
4. **Backend** - after richer monitoring (e.g. OTel)  
5. **Business** - after product analytics (DAU/MAU, premium, AI credits, …)

UI currently exposes **Overview** and **Realtime** only. Full IA order for later: Overview → Business → Realtime → Scaling → Backend.

### Stacks

- Shopping List → **Shopping Mode**  
- AI Import chooser → Screenshot | Text | Clipboard → Processing → **AI Review**  
- Finish Shopping → Summary → Archive  
- Invite Members · Workspace Settings · Premium · Manual Add · List Settings · **Menu** (Home stack) · About · Platform Console · Workspace browser  

Screens live in `features/`; `app/` only wires routes.

---

## 5. Design system & branding

### 5.1 Principles

Flat, minimal, premium, friendly; one-handed; large targets; few taps; fast over fancy.

### 5.2 Tokens

- **Spacing:** 8px base - `4, 8, 12, 16, 24, 32, 40, 48`  
- **Radius:** fixed scale (e.g. sm/md/lg/xl) - no random radii  
- **Typography:** `display | title | headline | body | label | caption`  
- **Colors:** semantic tokens (`bg`, `surface`, `text`, `primary`, …); **warm orange** primary  
- **Theme:** light by default; dark or "as in the system" is picked in Profil › Motyw aplikacji (`features/theme`). Colors come from `colors[scheme]`, drawings from `useBrandAssets()`; the dark drawings are built from the light ones by `mobile/scripts/build-dark-brand-assets.mjs`. On Android the strip with the system buttons follows the choice too: `mobile/plugins/with-navigation-bar-theme.js` adds that to `MainActivity` at prebuild  
- **Icons:** one library only  
- **Motion:** 2–3 intentional (enter, status change, toast)  

### 5.3 Shopping Mode tokens

Larger type/spacing scale variant (e.g. density = `shopping`) - huge hit targets, reduced chrome.

### 5.4 Mascot

| Element | Direction |
|---------|-----------|
| Character | Flat kangaroo - friendly, minimal |
| Primary | Warm orange |
| Motifs | Pocket, shopping bag |
| Usage | Empty states, Premium, onboarding - sparingly, not every list row |

### 5.5 Accessibility

Contrast; hit slops; status not by color alone; labels on icon-only actions.

---

## 6. Architecture principles

1. Workspace tenancy - billing + **AI Credits** on workspace.  
2. Current state + activity log - **not** event sourcing.  
3. Structured AI only; closed category enum.  
4. Sync transport-agnostic (`RealtimeProvider`).  
5. Platform API + OpenAPI first.  
6. Feature-first modules.  
7. Boring state: Query + local state (+ light Zustand). **Never** Redux/MobX/Saga/Context soup.  
8. No packages monorepo until pain is real.  

---

## 7. State management

| Use | Tool |
|-----|------|
| Server/async state | TanStack Query |
| Ephemeral UI | React `useState` / component state |
| Cross-screen UI chrome (rare) | Light Zustand **only if needed** |
| Forms | React Hook Form + Zod |
| Auth | Clerk |
| Sync → cache | `DataSyncEngine` + `SyncCacheAdapter` (`reconcileServerSnapshot` / transport results); Realtime only hints via `requestItemsRefresh` |

**Do not add:** Redux, MobX, Redux-Saga, global React Context for server state.

Optimistic updates OK for status toggles. AI ingest is not optimistic - Processing → Review → apply.

Cache keys include: `workspace`, `lists`, `list`, `items`, `aiCredits`, `subscription`.

---

## 8. AI flow

Shared path for all AI list generation (import **and** Generate from History):

```
Trigger (screenshot | text | clipboard | Generate from History)
  → AuthZ + Premium entitlement (when required) + AI Credits check
  → Structured OpenAI output (Zod) / AiIngestRun proposal
  → AI Review (client)
  → Apply
  → Debit AI Credits + ShoppingEvents + persist raw JSONB
```

**AI Generate from History (Premium):** not a separate AI stack. Same **proposal → AI Review → Apply** architecture as import. Backend selects up to **5** source lists (`active` + `archived` with items): first the newest lists marked `preferredForAi` (star on History - “Use for AI”, not favorites), then fills with newest unmarked lists. No client list picker at generate time. Requires active Premium entitlement; Free / expired → `403 PREMIUM_REQUIRED`. Still uses the AI Credits meter (unlimited when Premium).

**Proposal philosophy:** generate a **near-complete large weekly grocery list** for fast swipe Review (prefer keep ordinary groceries / once-seen food; hard-drop clear DIY/project one-offs; seasonal/event items cautious but not auto-deleted). Bias: better false positive than false negative. Lists with `preferredForAi=true` are the **primary** source in the prompt; newer non-preferred lists only complement.

```
Import (screenshot | text | clipboard)
  → POST /api/v1/lists/:id/ai/ingest
  → AuthZ + AI Credits check
  → Structured OpenAI output (Zod)
  → Return proposal (items, merges, confidence, ambiguities)
  → AI Review (client)
  → POST apply / confirm   (or apply in one step after Review accept)
  → Debit AI Credits + ShoppingEvents + persist raw JSONB
  → Shopping Mode
```

Prefer **proposal then explicit apply** after Review so Reject/Edit never leave half-applied junk. High-confidence-only shortcuts may auto-skip to compact Review - product rule in PRD open decisions.

### 8.1 AI principles

- Schema-driven; never parse free text  
- Never invent quantities or brands  
- Prefer merge over duplicate; flag ambiguity; return confidence  
- Categories from closed enum only  
- UI translates keys  

### 8.2 AI Credits

Product name: **AI Credits** (not “Credits”).

| Action | AI Credits |
|--------|------------|
| Text / clipboard import | 1 |
| Screenshot import | 2 |
| AI Generate from History (Premium) | TBD (≥1) |
| Suggestions (other post-MVP) | 3 |

Track `aiCreditsUsed` per workspace billing period. Prefer not charging when nothing is applied.

**Premium-only ≠ Unlimited AI Credits.** Generate from History is gated by Premium entitlement; credits are enforced separately (Premium sets the cap to unlimited).

### 8.3 AI Review (client responsibilities)

Render groups: low confidence, merge proposals, unknown/ambiguous, ready items.  
Actions: accept all, edit, reject, confirm/undo merge.  
Only then call apply endpoint (or equivalent transaction).

### 8.4 AI evals (offline harness)

Not a runtime path. Live under `backend/evals/`:

```
Scenario YAML → thin Adapter (prod generator) → Evaluator (timing/seed/repeat) → Judges → Report
```

- History-merge adapter uses deterministic `mergeHistoryLists` (no OpenAI); other suites may still call LLM builders; no credits, no DB persist.
- Pin identity via `proposalVersion`, `promptHash`, `model` / `resolvedModel`, suite/scenario versions.
- Run: `pnpm eval:ai --suite history-suggest` (see `backend/evals/README.md`).

---

## 9. Shopping Mode & Finish (client)

- Entering “shop” sets UI density + optional `keepAwake`.  
- Finish Shopping computes counts from item statuses → Summary → finish queued in `DataSyncEngine` behind the trip's ticks and added items (`ARCHIVE_LIST` → session finish, or `POST /lists/{id}/finish` without a session) → list archived into History. Never `DELETE` (that is the user's "Delete list").  
- **Local-first Shopping Sync** (see §10): during an active shopping session the local cache is authoritative for the UI **unless** a remote change targets an entity with no pending local mutation. Own swipes never wait on the network; polling delivers others’ changes and settled reconcile.

---

## 10. Synchronization (EventPollingProvider)

- Transport-agnostic. MVP transport: **`EventPollingProvider`** (adaptive polling).  
- **Public API:** `start` / `stop` / `pollNow` / `isRunning` / `getCurrentListId` (+ optional `destroy` / `setCadence`).  
- **Lifecycle:** focus→start; blur/unmount→stop; background→pause; foreground→pollNow+resume+`reconcileIfSettled`; offline→pause; online→pollNow+resume; listId change→stop old+start new. (RN Modal sheets do not blur the route.)  
- **Cadence:** default list detail **3s → 5s (30s idle) → 10s (2min idle)**; shopping session **~12s → 15s → 20s** (asymmetric remote edits still discoverable without competing with own flushes). Backoff only on successful empty polls; reset to profile hot on events.  
- Fetch `ShoppingEvent`s after last known event id; **events are a refresh signal only** - never rebuild list state from payloads.  
- **Mutation ownership:**
  - Own events (`actorUserId === me`): advance cursor only — **no** `requestItemsRefresh` / GET.
  - Remote events: `requestItemsRefresh` + soft toast when applicable.
  - Settled reconcile: after outbound queue empties for a list (flush success, leave shopping, foreground) → **one** invalidate/GET — not poll-as-confirmation of own swipes.
- **Local authority:** for entities with pending outbound ops, local overlay wins; for all other entities, remote state is accepted. Not “local always wins.”
- **Inbound SSoT:** Realtime (remote only) → `DataSyncEngine.requestItemsRefresh` → (wait while outbound busy) → invalidate → `useShoppingItems` GET → `reconcileServerSnapshot` (merge + **last local operation wins per pending itemId**) → React Query. Realtime **never** calls `queryClient` directly. Soft toast is presentation-only.  
- **Cache keys:** active items live at `["shopping-items", listId, "active"]`; writers (`setQueryData`, SyncCacheAdapter) must use the same key (prefix invalidate is fine).  
- Shopping UI: do not show “Synchronizacja…” solely for own `SET_STATUS` pending/syncing; still show offline / failed / non-status pending.  
- **Outbound replay (offline-safe finish):** ops replay in the order the user made them (`seq`), `ARCHIVE_LIST` last and only once nothing else for that list is queued. After an offline `ADD_ITEM` lands, later ops on its clientId move to the server id. A retryable failure (offline, 5xx, 401) holds the rest of that list for the next flush; a permanent rejection (400/403/404/409/410/422) is dropped so it cannot block the finish. Finishing calls `drain` (probe + flush, bounded) so a trip finished as the signal returns lands right away. GET reconcile keeps queued adds on the list. Tests: `mobile` `pnpm test:offline-finish`.  
- Future: `WebSocketTransport` without changing `useListRealtime()`; server push for **active list only**; ETag / 304 on events.

---

## 10.5 Observability & Scaling (M13.5)

### Principles

1. Fire-and-forget - metrics never block requests or change business logic.  
2. Provider pattern: `Metrics` interface + **Noop** (prod/tests default) + **Console** (DEV / `METRICS_DEBUG=1` only) + **InMemory** (backend process local for Platform Console).  
3. Shared catalogue: `@shared/metrics/names` + low-cardinality tags (`@shared/metrics/tags`).  
4. Prefer **server-authoritative** counters for sessions/AI; client emits realtime/sync health.

### Layout

| Area | Path |
|------|------|
| Names / capacity constant | `shared/metrics/` |
| Mobile facade | `mobile/lib/metrics/` |
| Backend facade + HTTP wrap + memory | `backend/lib/metrics/` |
| Client emit | `EventPollingProvider`, `scheduleItemsRefresh`, `syncTelemetry` |
| Server emit | events route, shopping sessions (`db.query_ms` reserved - Prisma middleware deferred; events path timed separately) |

### Presence (no heartbeat)

Primary KPI = open `ShoppingSession` rows (`finishedAt: null`). Secondary = events QPS / `realtime.active_pollers`. No dedicated heartbeat in M13.5.

### SLOs (MVP)

| Area | Target |
|------|--------|
| Events API P95 | < 250 ms (soft alert 500 ms) |
| Events availability | > 99% non-5xx (24h) |
| Client poll failures | < 0.5% of attempts |

### Capacity / headroom

```
estimated_RPS ≈ active_sessions × (1 / avg_interval_s)
headroom = PROVISIONAL_EVENTS_CAPACITY_RPS / estimated_RPS
```

`PROVISIONAL_EVENTS_CAPACITY_RPS = 2500` with `capacity_source=provisional` until the **Future load-testing playbook** (k6) refreshes the constant from measured SLO breach points - capacity MUST come from load tests, not permanent guesses.

### Cost

Leading indicator: `cost.events.*` and documented `estimated_monthly_polling_cost` formula in ops notes. Future: `estimated_monthly_ws_cost` for ROI crossover.

### Platform Console

- **Overview** - DB sessions + in-memory metrics (RPS, P95, headroom, pollingOk).  
- **Realtime** (`GET /api/v1/platform/realtime`) - events-API proxies (poll RPS, P50/P95, empty-page ratio, failures) + open sessions as active-poller proxy. Client-only KPIs (Hot/Warm/Cold, refresh, sync, drain/pollNow) stay null until **M13.7** client metrics ingest (post-release).  
- Later tabs (Scaling / Backend / Business) wait for load tests, OTel, and product analytics respectively.

### When to leave polling

Several signals over 2+ weeks: empty-poll waste + high RPS, headroom < 5×, latency floor / SLO burn, polling cost vs future WS cost, battery/pollNow storms. Order of levers: verify adaptive Hot/Warm/Cold → ETag/304 → WebSocket active-list-only.

### Future - Client Metrics Ingestion (M13.7, post-release)

MVP Platform Console is intentionally operable on **server/proxy metrics only**. Client emit sites already exist (`EventPollingProvider`, `scheduleItemsRefresh`, `syncTelemetry`); prod sink remains **Noop** until M13.7.

Target pipeline (do not implement before first production release):

```
Mobile Metrics.record → BufferMetrics → batch every ~20s
  → POST /api/v1/platform/client-metrics (requireUser, allowlist realtime.* / sync.*)
  → ClientMetricsAggregator (InMemory counters/hist + GaugeTTL for multi-client gauges)
  → GET /platform/realtime prefers client KPIs when present, else server proxies
  → Platform Console Realtime
```

Design locks (preserved for when M13.7 ships): anonymous `clientInstanceId`; counter deltas + gauge last-value + capped hist samples; GaugeTTL (~90s) for `active_pollers` / sync queue / failed ops; fire-and-forget flush; prefer client over proxy when data exists. Still out of ingest scope: OTel exporters, per-workspace slices, refresh-delay / sync successRate / lastError instrumentation, durable metric storage.

Also future: OTel/Prometheus exporters (same call sites), tracing, ETag `304_ratio`, WS metrics, load-test playbook, `estimated_monthly_ws_cost`.

### Product analytics & crash reporting (M13.11, pre-release)

**Sentry** (mobile + Next.js) for crashes / API / AI / sync errors with opaque `userId` + `workspaceId`, release = version+build, Release Health on, traces ≈ 0, prod handled sampling ~20%. **PostHog** for business funnel events + feature flags only (no autocapture, **no Session Replay in MVP**). Emit only via typed `Analytics.track` (`shared/analytics/events.ts` + ownership matrix); `schemaVersion` auto-attached; offline = PostHog RN SDK queue. Keep M13.5 `Metrics` façade separate. Flag resolution: DEV override → env hard kill → PostHog → default. Full catalogue and privacy rules: [roadmap.md](./roadmap.md) § M13.11.

---

## 11. Database design

### Entities

`User`, `Workspace`, `WorkspaceMember`, `Invitation`, `WorkspaceSettings`, `Subscription` (workspace entitlement / WorkspaceSubscription), `BillingPurchase`, `BillingEvent`, `AIUsage`, `ShoppingList`, `ShoppingItem`, `ShoppingEvent`, `AiIngestRun`

**Billing Platform:** entitlement lives on `Subscription` (no store-specific columns). Purchases live in `BillingPurchase` (`providerId`, immutable `externalId`, queryable `status`/`expiresAt`, thin JSON `providerMetadata` in `payload`). Flow: `PurchaseSnapshot` / `SubscriptionSnapshot` → **ApplyPurchase** (deterministic, transactional single write) → **UpdateEntitlement**. Provider webhooks (Stripe / Google RTDN / Apple ASN V2) append `BillingEvent` then refresh via `getSubscription` → Apply. Product SKUs via `shared/billing` ProductCatalog + `providerConfig` (`PREMIUM_MONTHLY` / `PREMIUM_YEARLY`, featureSet `PREMIUM_V1`). See [ADR 0001](./adr/0001-billing-platform.md).

### Notable fields

**Workspace:** `name`, **`avatar`** (emoji/short code string), timestamps  

**WorkspaceSettings:** language, notifications, realtimeSound, realtimeVibration, defaultShoppingMode, keepScreenOnInShoppingMode, aiPreferences  

**AIUsage:** `aiCreditsUsed` per period (not mere request count)  

**ShoppingItem.category:** closed enum  

**ShoppingEvent:** activity log for sync cursor + toasts + audit - **not** for rebuilding state  

### Repeat List & History (M11)

- **History** lists archived lists only (`GET …/lists/history`) that have at least one non-removed item. Search is **client-side** after one fetch. Cards show 2–3 preview item names in list order (`sortOrder`, `createdAt`).
- **Soft-remove outcomes:** Finish Shopping → `status: archived` (History). User “Delete list” → `status: deleted` (hidden from Home and History). Both are soft deletes.
- **Free depth:** last **20** archived lists (`updatedAt` desc). Premium: no product limit (safety cap 200). Restore/repeat outside Free depth → **`403`** with code **`HISTORY_LIMIT_EXCEEDED`** (minimal body - no `totalArchived` counts until paywall).
- **Restore:** `archived` → `active` (`POST …/restore`).
- **Repeat:** new active list with **identical title**; copy **all business-relevant item fields** (today: name, category, amount, note, sortOrder, normalizedName, …). Do **not** copy runtime shopping state (`status` always `pending`; future bought/session timestamps). Navigate to the new list after success.
- Archived lists are **not editable** - only Repeat / Restore (and Premium Generate from History entry points). `authorizeList` accepts `allowArchived` for those paths.
- Post-MVP: optional AI cleanup on Repeat (strip one-offs) costing AI Credits - not the same as Generate from History.

### AI Generate from History (M13 Premium entitlement)

- **Product:** generate a shopping list from recent shopping history.
- **Input selection:** server-side only - up to **5** latest archived lists for the workspace (`updatedAt` DESC). **No user list picker.**
- **Gate:** active Premium entitlement. Missing or expired → **`403 PREMIUM_REQUIRED`** (backend is source of truth). Stripe only updates entitlement via webhooks; it is not part of the AI handler.
- **Pipeline:** shared AI architecture - `AiIngestRun` proposal → AI Review → Apply (same as import). Debit AI Credits on the normal meter.
- Analytics: `history_merge_started` / `_reviewed` / `_applied` / `_cancelled`.

### Activity log vs event sourcing

Update rows as source of truth; append events; **never** replay events to rebuild aggregates.

---

## 12. Security, auth, authz

- Secrets only on backend  
- Clerk JWT on protected routes  
- `authorize(workspaceId, userId, capability)` everywhere  
- AI Credits checked server-side  
- Premium entitlements checked server-side for Premium-only AI (`PREMIUM_REQUIRED`)  
- Image size/MIME limits  
- Billing Platform webhook verification (Stripe / Google RTDN / Apple ASN V2 → entitlement only)  

### Auth identity & invitations (design lock)

Workspace membership, invitations, and billing identity **must not** branch on OAuth provider or email domain:

1. **Clerk `userId` / `clerkId`** — user identity for membership and sessions.
2. **Primary email from Clerk** — invitation matching via `normalizeEmail` (strict equality).

Apple Private Relay (`@privaterelay.appleid.com`) is a normal primary email. There are **no** product exceptions for Apple, Google, or relay addresses. Account linking (Profile → login methods) attaches providers to the same Clerk user; it must not create a second DB `User` row.

Profile picture (since 2026-12, app 1.0.11): the file stays in Clerk, `User.photoUrl` is only its address and is null when Clerk holds no picture (`hasImage`). Clerk is asked in two places only (`lib/photos/profilePhoto.ts`): `GET /api/v1/me`, after the answer went out and at most every 6 hours per person (`User.photoCheckedAt`), and `POST /api/v1/me/photo/sync`, which the app calls right after a person changed or removed the picture. `GET /api/v1/workspaces/{workspaceId}/members` returns it as `photoUrl` to the people in the space; the invitation preview never does.

Clerk calls on phones (since 2026-12, app 1.0.11): without a network Clerk's library does not throw, it resolves as if all went well. A screen must not take that for success. Account actions go through `requireClerkAnswer` (`mobile/features/auth/clerk-answer.ts`), pictures through `mobile/features/profile/profile-photo.ts`, the list of signed-in devices through `mobile/features/profile/clerk-sessions.ts`. Google and Apple sign-in fail on their own: there is no address to open. `pnpm test:clerk-answer` checks this on the library build that phones load. Do not turn on `rethrowOfflineNetworkErrors` on `ClerkProvider` for it: measured on clerk-js 5.127.1, Clerk then does not load without a network, and `getToken()` with an expired token answers after almost 3 minutes instead of at once, which holds up the offline queue.

Roles: workspace `owner` / `admin` / `member` - invites & billing: owner + admin.

Platform: `User.platformRole` (`USER` | `ADMIN`). Platform Console, Workspace browser, and `/api/v1/platform/*` require `ADMIN` via `requirePlatformAdmin` - hiding menu items is not authorization. Platform admins may also pass `authorize` / `authorizeList` for any workspace via a synthetic owner membership (not stored in `WorkspaceMember`).

Admin panel data (since 2026-12): `User.accountTag` (`regular` | `own` | `test` | `store_review`, with who and when) keeps own, test and store review accounts out of the business numbers. `requireUser` writes `User.lastSeenAt`, `lastSeenPlatform` (from the User-Agent) and `lastSeenAppVersion` (from `X-Kangur-App-Version`) at most every 2 minutes per person, in plain SQL so `updatedAt` stays as it is, plus one `UserActivityDay` row per person and day (Europe/Warsaw). `PremiumGrant` records Premium given by hand (who, when, note, end date, revocation); `Subscription` still decides entitlement, and a manual one has no `activePurchaseId`.

Admin panel page (since 2026-12): `/admin` is a web page with its own root layout (`app/admin`). Only `/admin` paths run Clerk's web session (`clerkMiddleware` in `proxy.ts`): the app API keeps bearer tokens and site pages set no cookie. Pages and server actions check `platformRole` ADMIN in `features/admin/auth.ts`. Numbers come from existing tables in Warsaw days (`features/admin/activity.ts`, `overview.ts`, `presence.ts`; pure rules in `lib/admin`, `pnpm test:admin`) and leave out accounts tagged own, test or store review unless `?testowe=1`.

Admin panel tables (stage 2, since 2026-12): `/admin/ludzie`, `/admin/domy` and `/admin/aktywnosc`. People and households load in one query each (`features/admin/people.ts`, `households.ts`); filters, sorting, search and 50-row pages run in pure functions (`lib/admin/*Rules.ts`, `listParams.ts`), so a table's state lives in its URL and works without JavaScript. The activity feed is a `UNION ALL` over the app's own tables (`features/admin/events.ts`), newest first, paged by a `(time, key)` cursor. A household's plan (`lib/admin/planRules.ts`) follows `lib/premium.ts` and tells manual grants (no store purchase) and Sandbox or license-tester purchases apart from paid ones. `?testowe=1` adds tagged accounts, `?testowe=tylko` shows only them.

Admin panel cards (stage 3, since 2026-12): `/admin/ludzie/[id]` and `/admin/domy/[id]` (`features/admin/person.ts`, `household.ts`; pure rules in `lib/admin/cardRules.ts`) show usage counts, the journey through the app, members and recent events, and link to the activity feed narrowed to one person or household (`?osoba=`, `?dom=`). Manual Premium is granted and revoked on the household card by server actions (`features/admin/premium.ts`, `lib/admin/premiumRules.ts`) under a `FOR UPDATE` lock on the household: a `PremiumGrant` row (who, when, note, end) plus a `Subscription` with no purchase (`lib/billing/manualPremium.ts`), `active` with no end or `cancelled` with `currentPeriodEnd`, so it ends by itself. Revoking marks the grants revoked and deletes a manual `Subscription`; a store-backed one stays. Granting is refused while a store purchase gives Premium. A grant in force that the app no longer sees (a store row ran out with no update) shows the form again with a note; granting ends the old grant and writes a new one. `updateEntitlementInTx` (`lib/billing/applyPurchase.ts`) keeps a grant in force when a store update gives no Premium (expired, refunded, billing retry), so a silent restore of an old purchase cannot end it; a store update that gives Premium wins. The account tag is set on the person card in plain SQL, so `User.updatedAt` (sent in `/me`) stays as it is.

Admin panel AI and feedback (stage 5a, since 2026-12): `/admin/ai` counts `AiProposalRun` rows for yesterday, 7 or 28 days (today left out) by source and Warsaw day, with people, households, the share added to a list and an estimated cost (`features/admin/ai.ts`; pure rules in `lib/admin/aiRules.ts`). The cost comes from the tokens in `rawResponse.usage` (Responses or Chat Completions names, plus `kangur_meal_step.usage`), priced by `lib/analytics/aiCost.ts`; no prompt or proposal content is read. Free households with 2 or fewer lifetime AI uses left (`AIUsage` at the lifetime period start, limit from `getFreeLifetimeLimit()`) are listed as Premium candidates. `/admin/zgloszenia` lists app feedback with state and kind filters (`features/admin/feedback.ts`, `lib/admin/feedbackRules.ts`). A server action changes only the state and the admin note, like `features/feedback/updateFeedback.ts`, and the screenshot link is shown only for https UploadThing hosts. Przegląd has "AI wczoraj" and "Zgłoszenia" cards, and the menu counts new feedback from regular accounts.

Admin panel Technika (stage 5b, since 2026-12): `/admin/technika` lists what failed in the last 24 hours, 7 or 28 days (the periods end now) from PostHog events: sign-in failures (from 1.0.11 with the `reason` next to the code) and password reset failures, push registration failures, AI model failures and fallbacks (the server's `ai_model_completed`), AI imports and meal proposals that failed in the app, and purchase and restore failures (`features/admin/technika.ts`; pure rules in `lib/admin/techRules.ts`). One HogQL query per period goes to PostHog's query API (`lib/admin/posthogQuery.ts`, EU host, values as placeholders), limited to the server's own `environment` and cached per server instance for 10 minutes (1 minute after a failure). Reading needs a personal API key with Query: Read (`POSTHOG_PERSONAL_API_KEY`) and `POSTHOG_PROJECT_ID`; without them, or when PostHog fails, the page says so and still shows the database part. "Do sprawdzenia" counts failures that do not depend on the person: model failures, push registration failures, purchase and restore failures, and Google or Apple sign-in windows that closed in under 1.5 s outside the USA (the owner's PostHog alert of 2026-12-07); attempts from the USA are store reviewers and Google Play test robots. The page also shows the steps before an account (PostHog people) and the phones with notifications on, and those Expo turned off (`PushDevice`). The menu's Technika entry gets a warning mark and Przegląd a "Technika" card for the last 24 hours; both stream in behind Suspense, so a slow PostHog never holds a page.

Admin panel on a phone (stage 6, since 2026-12): below 900 px the shell (`components/admin/AdminShell.tsx`) shows a search button instead of the search field, opens the menu as a drawer over the page (the scrim, Escape or a link closes it, and the rest of the page is `inert` meanwhile) and adds a Material 3 bottom bar with Przegląd, Aktywność, Ludzie and Domy. Tables marked `adm-fold` keep their main column and one short column at the end; the other columns are `adm-wide-only`, and what they say moves into a line under the name (`FoldLine` in `components/admin/TableParts.tsx`). Przegląd's numbers scroll sideways in one strip, and segmented buttons take the full width. Wide screens are unchanged.

### Platform Admin Bootstrap

`platformRole` defaults to `USER`. This is **environment configuration**, not app seed data.

On user upsert the backend checks `PLATFORM_ADMIN_EMAILS` (comma-separated, normalized via `isPlatformAdminEmail`). If the authenticated email is on the allowlist and the current role is not already `ADMIN`, the user is **promoted** to `ADMIN`.

The backend **never** automatically demotes `ADMIN` → `USER` when an email is removed from the env list (typo / Preview misconfig must not lock operators out). Demotion is an explicit administrative operation (future: e.g. `pnpm platform:sync-admins`).

Purpose: bootstrap Platform Console access on new environments without manual SQL or database seeds.

---

## 13. Deployment & database (Neon)

**Ops runbook:** [deploy.md](./deploy.md) - environments, domains, release order, rollback, env matrices, CI, monitoring.

| Piece | Target |
|-------|--------|
| Backend | **Vercel** - `api.getkangur.com` (`main`), `staging-api.getkangur.com` (`staging`) |
| Landing | **getkangur.com** - marketing / privacy / terms / contact / delete-account (no API or `/health` on apex) |
| Database | **Neon** (serverless Postgres) - `kangur-dev` / `kangur-staging` / `kangur-prod` |
| Mobile | EAS Build / Submit (`development` / `preview` / `production`). One library is patched: `mobile/patches/expo-image-picker@57.0.22.patch` (a picture that cannot be opened closed the app on Android). It works only because Android builds that library from source (`expo.autolinking` in `mobile/package.json`). Remove both with Expo SDK 58 |
| Vendors | Clerk, Billing Platform (Stripe + Google Play + Apple), OpenAI, Resend (optional), Expo Push, PostHog, Sentry |

### Why Neon

- Known stack from prior projects (Esteo): Prisma migrations, pooling, envs, Vercel integration - near-zero learning cost.
- Fits **Vercel → Next.js → Prisma → Neon** serverless path.
- **Branching:** Production / Staging / Local DB branches for safer schema work.
- MVP cost: effectively free for a long time at household scale.

### Prisma Accelerate

**Do not use for MVP.** Direct Neon connection (+ pooled URL when needed for serverless). Revisit Accelerate only if connection limits become a measured problem.

### Neon branching (recommended workflow)

```
kangur-prod
  → kangur-staging
  → kangur-dev (local)
```

Use Neon pooler connection string for serverless runtimes (`DATABASE_URL` with pooler host). Keep a direct URL for migrations (`DIRECT_URL` for Prisma migrate deploy).

The server functions run in Vercel's `fra1` (Frankfurt), the same city as the Neon database (`eu-central-1`); `backend/vercel.json` sets it.

Neon puts the database to sleep after about 5 minutes without traffic. The server waits up to 20 s for it to wake up: `backend/lib/databaseUrl.ts` adds `connect_timeout` and `pool_timeout` to the address. Without them Prisma gives up after 5 s with `P1001: Can't reach database server`.

Environments: local, staging, production - separate Clerk/Stripe/OpenAI keys; Neon DBs mapped accordingly. See [deploy.md](./deploy.md) for deployment order (deploy backend → migrate → health → webhook → mobile).

---

## 14. Environment variables

**From day one:** complete `.env.example` files so a fresh clone is minutes of setup, not archaeology. Copy → fill → run.

Canonical templates (keep in sync with these docs):

- [backend/.env.example](../backend/.env.example) - Neon, Vercel notes, Clerk, OpenAI, Stripe, AI Credits, Resend
- [mobile/.env.example](../mobile/.env.example) - `EXPO_PUBLIC_*` only
- Per-environment matrices: [deploy.md §7](./deploy.md#7-environment-variables)

On Vercel: set secrets in Project → Environment Variables (Production / Preview / Development). Prefer **Neon Vercel integration** for `DATABASE_URL` / `DIRECT_URL`. System vars (`VERCEL_URL`, `VERCEL_ENV`, …) are auto-injected - do not paste them into `.env` locally unless a script needs them.

`DIRECT_URL` is for Prisma migrate against Neon’s non-pooled host. **No Prisma Accelerate** on MVP.

No OpenAI, Stripe secrets, Clerk secret, or database URLs on mobile. API hosts only: `api.getkangur.com` / `staging-api.getkangur.com` - never `getkangur.com` apex.

---

## 15. Development workflow

1. Bootstrap mobile + backend + Prisma + **Neon** + OpenAPI skeleton (complete `.env.example` first)
2. Vertical feature slices
3. AI: schema → ingest proposal → Review UI → apply → AI Credits
4. Shopping Mode + Finish summary
5. Polling sync
6. Stripe locally via CLI
7. Update docs when decisions change (`prd`, `architecture`, `cursor-rules`, `roadmap` only)

Typed API client: generate from OpenAPI where practical.

---

## 16. Coding conventions

- TypeScript strict; Zod at HTTP + AI boundaries; keep OpenAPI in sync  
- Feature-first; design-system tokens only (warm orange, mascot sparingly)  
- i18n keys; category keys never localized in DB  
- Product copy: **AI Credits**, never bare “Credits” for metering  
- Named use-cases: `ingestScreenshot`, `applyAiReview`, `markItemBought`, `debitAiCredits`, `finishShopping`, `repeatList`  
- No Redux/MobX/Saga/Context-everywhere  

### 16.1 How to add a language

Locales are a pure domain layer in `shared/locales.ts` (`SUPPORTED_LOCALES`, `LOCALE_META`, `resolvePreferredLocale`). UI shows `emoji` + `nativeName`. AI uses a separate type + total `mapToAiLanguage`.

**Checklist:**

1. Add an entry in `shared/locales.ts` (id, nativeName, englishName, emoji, bcp47, defaultHomeName) - `LOCALE_META` updates automatically  
2. `mobile/lib/i18n/{id}.json` + entry in `mobile/lib/i18n/resources/index.ts`  
3. `backend/locales/{id}.json` (same keys as `DEFAULT_LOCALE`)  
4. `AI_LOCALE_BY_APP` + `AI_PROMPTS` in `backend/features/ai/outputLanguage.ts`  
5. `pnpm openapi:generate` in `backend/`  
6. `pnpm test:locales` in `backend/` (files + key parity + AI map)

**Architecture rule:** Adding a language must **not** require editing existing business logic or UI screens. If you need to change handlers, pickers, or add `if (locale === …)`, extend SSOT / catalogs / total maps first instead of scattering locale branches.

---

## 17. Scalability

Household scale first. Later: archive old events, tighten AI cost, swap `RealtimeProvider`. No microservices for MVP.

Neon pooler handles serverless connections. **Do not add Prisma Accelerate** until connection limits are a measured problem.

---

## 18. Risks

| Risk | Mitigation |
|------|------------|
| Vision / OCR errors | AI Review mandatory path for flags |
| Bad merges | Explicit merge confirm in Review |
| Polling lag / battery | 3s only when visible; stop aggressively |
| AI Credits confusion | Clear costs + balance; naming |
| Scope creep | Product principles + non-goals |

---

## 19. Implementation order

Source of truth: [roadmap.md](./roadmap.md).

```
M01 Bootstrap → M02 Auth → M03 Workspace → M04 Lists → M05 Items/events
→ M06 AI (Import→Processing→Review→Apply) → M07 AI Credits
→ M08 Shopping Mode (back confirm, FAB, Finish) → M09 Invites → M10 Polling
→ M11 History/Repeat → M12 Settings → M13 Stripe Premium (+ AI Generate from History) → M14 Polish
```

Database: **Neon** (no Prisma Accelerate). Complete `.env.example` from M01.  
Auth providers: email/password, Google, Apple.  
AI Review: accept/reject all **and** per-item.  
Shopping Mode: confirm exit + floating add.  
AI Credits: screenshot 2, text/clipboard 1, free 30/month.
