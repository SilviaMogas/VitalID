<p align="center">
  <img src="app/opengraph-image.png" alt="Vital ID — Your health. In your hands." width="100%" />
</p>

<h1 align="center">Vital ID</h1>

<p align="center">
  <b>Your health identity — understood at a glance, shared on your terms.</b><br/>
  A bilingual (English / العربية) health-credential web app: connect WHOOP when configured, see what is happening and how it is changing,<br/>
  then share <i>only</i> what you choose, through a temporary, revocable link or QR code.
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black?logo=next.js" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Auth_%2B_Postgres-3ECF8E?logo=supabase&logoColor=white" />
  <img alt="Stripe" src="https://img.shields.io/badge/Stripe-Checkout-635BFF?logo=stripe&logoColor=white" />
  <img alt="WHOOP" src="https://img.shields.io/badge/WHOOP-OAuth_2.0_API_v2-111111" />
  <a href="https://github.com/SilviaMogas/VitalID/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SilviaMogas/VitalID/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-green" />
</p>

<p align="center">
  <a href="https://www.vitalid.site/brand"><b>Brand kit</b></a> ·
  <a href="#-demo-in-60-seconds">Demo in 60 seconds</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-security--privacy-model">Security model</a> ·
  <a href="#-run-it-locally">Run it locally</a>
</p>

---

## Colosseum 2026 extension — isolated research demo

The [Private proof lab](demos/colosseum/README.md) is an isolated synthetic demo
with an executable Solana devnet program and a demonstrated browser BBS flow;
the complete flow was repeated on revision `8f86010`. It does not replace or run
through this main application. See the
[provenance and trust model](docs/COLOSSEUM.md), [English application/demo drafts](docs/COLOSSEUM-SCRIPTS.md),
[revision-scoped verification report](demos/colosseum/TEST-REPORT.md) and
[public devnet evidence](demos/colosseum/evidence/devnet.json) for exact claims.

The main application's recipient links now require an authenticated, explicitly
authorized account ID. A link is not a bearer grant. Existing shares without a
recipient assignment are owner-only. The signup flow auto-confirms email addresses,
so email alone is **not** treated as verified recipient identity.

## Pocket private memory (beta)

The member-only Pocket connector is available in Connectors and Vital ID when configured. It supports user-approved personal summaries, signed update/deletion notifications, and local withdrawal. See [setup, consent and release gates](docs/POCKET.md). This is an independent integration, not an official partnership.

## The problem

Health data is scattered across rings, watches, nutrition apps and medical records. When it matters —
an emergency, a doctor visit, travel, an insurer, a caregiver — people either share **everything**
(a screenshot of a whole app) or **nothing**. There is no simple, trusted way to say
*"show this person these three facts, for the next hour, and then forget them."*

## The solution

**Vital ID** turns raw signals into a portable **health credential**:

| Question | Screen | What it does |
|---|---|---|
| **What is happening?** | Dashboard | Recovery, sleep, HRV, resting HR and activity, each with a status (stable / improving / declining / unusual) and its data source. |
| **How is it changing?** | Trends | 7-day / 30-day charts against a personal baseline. |
| **What does it mean?** | Insights + Coach | Deterministic, explainable insights and goal-based recommendations (no black box). |
| **What do I want to share?** | Vital ID + Share | Field-level selective disclosure → temporary link + QR → read-only recipient view → one-tap revoke. |

Golden path: **Dashboard → Trends → Insight → Vital ID → Share → Link / QR → Recipient view → Revoke**

## Feature highlights

- **Selective sharing, by design** — pick a purpose (Emergency, Doctor, Travel, Caregiver, Custom); fields are pre-selected but editable. Only those fields are copied server-side.
- **Temporary + revocable** — 15 min / 1 h / 24 h expiry; revoke instantly; the recipient page re-polls and flips to *"expired or revoked"* live.
- **Insurer selection metadata** — records the sender's intended insurer selection only. It does not transmit data, deliver a report, grant recipient access, or establish an insurer integration.
- **WHOOP connection** — the only implemented, configurable OAuth 2.0 / API v2 flow, requiring server credentials, the WHOOP migration, an authenticated member and current health-data consent. The other 15 catalogue entries have no OAuth connection: samples are explicitly labelled, selectable cards save interest only, and announced entries remain “Coming soon.” Plan upgrades do not enable an integration.
- **Bilingual, RTL-first** — full English / Arabic UI with right-to-left layout switching.
- **Real accounts** — Supabase Auth (email + password) with httpOnly cookie sessions and silent token refresh in middleware.
- **Membership tiers** — Free / Plus / Pro with feature gating, powered by **Stripe Checkout** (live mode, server-verified, webhook-confirmed).
- **Guided onboarding** — goals, providers, baseline metrics and profile photo; persisted per user.
- **Coach** — goal-based recommendations.
- **Member community** — real per-group member counts, aliases and rules, plain-text posts/comments, own-content deletion, and report-and-hide for the reporter. Health data is never shared automatically.
- **Private wellbeing records** — members can keep their own workout tables and self-reported supplement records; these do not provide dosing or clinical advice.
- **Wellbeing icon set** — heart, nutrition, activity, sleep, meditation and hydration illustrations.
- **Try-it-now demo** — "Login as Fatima" loads a deterministic, fully synthetic demo profile (off by default; enable with `NEXT_PUBLIC_DEMO_LOGIN=1`).

## Demo in 60 seconds

```bash
npm install
npm run dev            # → http://localhost:3000
```

1. Open `/` → splash → **Login as Fatima** (requires `NEXT_PUBLIC_DEMO_LOGIN=1` in `.env.local`).
2. **Dashboard** — today's signals and insight.  **Trends** — switch 7D / 30D.
3. **Vital ID** — the health credential card.
4. Fátima's ordinary member-sharing route is deliberately disabled. Use the isolated [Colosseum synthetic proof demo](demos/colosseum/README.md) for its separate sharing flow.
5. With a real member account and your own data, **Share** requires the intended recipient's authenticated account ID, an exact data preview and explicit authorization. Ask the recipient to verify that ID through a trusted independent channel; names, emails and professional identities are not verified by this flow. **Revoke** prevents new reads, not retention of downloaded copies.
6. Toggle **العربية** to see the full RTL experience.

> The core demo can run without provider credentials. Real community and wellness routes require authenticated accounts, Supabase configuration and their migrations; they fail closed if the required database RPCs are unavailable and do not fall back to memory.

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (React 19 · Tailwind 4 · EN/AR · RTL)"]
    UI["Dashboard · Trends · Vital ID · Share · Coach · Community · Connectors · Pricing"]
    R["Recipient view /shared/[token]"]
  end

  subgraph Next["Next.js 15 App Router (server)"]
    MW["middleware.ts<br/>silent token refresh"]
    API["Route handlers /api/*<br/>auth · onboarding · share · membership · stripe · connectors"]
    CORE["lib/analytics · lib/vital-id<br/>deterministic trend & insight engine"]
    UD["lib/user-data<br/>per-metric source priority"]
    STORES["Store interfaces<br/>ShareStore · MembershipStore · OnboardingStore"]
  end

  subgraph Ext["External services"]
    SB[("Supabase<br/>Auth + Postgres (RLS)")]
    ST["Stripe Checkout<br/>+ webhook"]
    WH["WHOOP API v2<br/>OAuth 2.0"]
  end

  UI --> MW --> API
  R --> API
  API --> CORE
  API --> UD --> CORE
  API --> STORES
  STORES -->|supabase| SB
  STORES -.->|memory fallback| MEM[("in-memory")]
  API --> ST
  UD --> WH
```

**Data-source priority** (per metric, per user — `lib/user-data.ts`):
`WHOOP (real API) → provider sample data → manual onboarding baseline → empty state`.
Every number on screen is labelled with where it came from.

**Pluggable persistence** — every store (`ShareStore`, `MembershipStore`, `OnboardingStore`) has a
`memory` and a `supabase` implementation behind one interface, selected by env
(`SHARE_STORE`, `MEMBERSHIP_STORE`; empty = auto). The UI and API never know which one is running.

## Security & privacy model

| Concern | How it is handled |
|---|---|
| Over-sharing | Server copies **only** the selected top-level fields into the share snapshot; history series are stripped. |
| Link leakage | Links carry an opaque random id (`crypto.randomBytes`) — the URL and QR contain **no health data**. |
| Dead links | Missing, expired **and** revoked shares all return `410 unavailable`; payloads are served `Cache-Control: no-store`. |
| Database access | Every `vital_id_*` table has **RLS enabled with no policies** — anon/publishable keys get nothing; only the server-side secret key can read/write. |
| Secrets | Server-only modules are guarded with `import "server-only"`; no secret is ever bundled to the client. |
| Sessions | Supabase access/refresh tokens in **httpOnly**, `SameSite=Lax`, `Secure` (prod) cookies; middleware rolls them over before expiry. |
| Payments | Plans are activated **only** after server-side verification of the Checkout Session (and webhook), with the expected price asserted. |
| Third-party tokens | WHOOP refresh tokens rotate; the new pair is persisted before use; failures surface as "Reconnect". |
| Demo data | All demo data is fictional / synthetic. |

## Tech stack & infrastructure

| Layer | Technology |
|---|---|
| Framework | **Next.js 15** (App Router, Route Handlers, Middleware), **React 19** |
| Language | **TypeScript 5** (strict), shared contracts in `types/` |
| Styling | **Tailwind CSS 4**, custom design system (see `docs/DESIGN_PASS.md`) |
| i18n | Custom `LocaleProvider` + `lib/i18n.ts` — English & Arabic, LTR/RTL |
| Auth | **Supabase Auth** (email + password), httpOnly cookie sessions |
| Database | **Supabase Postgres** with RLS — SQL migrations in `supabase/migrations/` |
| Payments | **Stripe** (Checkout, webhooks, server-side verification) |
| Integrations | **WHOOP** is the only implemented OAuth 2.0 / API v2 connection; the other 15 catalogue entries are not live integrations |
| Sharing | Temporary tokens, QR codes via `qrcode.react` |
| Quality | ESLint 9 + `tsc --noEmit` + production build, run in **GitHub Actions CI** |
| Hosting | Vercel-ready (no custom server) |

### Database schema (`supabase/migrations/`)

| Table | Purpose |
|---|---|
| `vital_id_shares` | Temporary selective shares (token, expiry, revoked, selected fields, snapshot) |
| `vital_id_memberships` | Plan per user and Stripe checkout references |
| `vital_id_user_profiles` / `vital_id_health_profiles` | Account profile (incl. photo) and health profile from onboarding |
| `vital_id_health_goals` / `vital_id_health_baselines` | Onboarding goals and manual baseline metrics |
| `vital_id_user_connectors` | Providers chosen per user and their connection status |
| `vital_id_whoop_connections` / `vital_id_whoop_daily` | WHOOP tokens and daily mapped metrics |
| `vital_id_profiles` / `vital_id_metrics` / `vital_id_events` | Optional extension tables |

### API surface

| Area | Routes |
|---|---|
| Auth | `POST /api/auth/signup` · `POST /api/auth/signin` · `POST /api/auth/signout` · `GET /api/auth/me` |
| Onboarding | `GET / PUT /api/onboarding` |
| Sharing | `POST / GET /api/share` · `GET /api/share/:id` · `POST /api/share/:id/revoke` · `POST /api/share/:id/send` · `POST /api/share/reset` · `GET /api/share/health` |
| Membership | `GET /api/membership` · `POST /api/membership/choose-free` · `POST /api/membership/reset` (non-production) |
| Community | `GET /api/community` · `POST /api/community` |
| Wellness | `GET /api/wellness?kind=workout\|supplement` · `POST /api/wellness` |
| Payments | `POST /api/stripe/checkout` · `POST /api/stripe/webhook` · `POST /api/stripe/portal` |
| WHOOP | `/api/connectors/whoop/{connect, callback, status, sync, disconnect}` |

## Project structure

```
app/
  (core)/            Dashboard, Trends, Vital ID, Coach, Community, Connectors
  api/               Route handlers (auth, onboarding, share, membership, stripe, connectors)
  share/  shared/[token]/   Owner share flow · read-only recipient view
  onboarding/ signin/ signup/ pricing/ checkout/ welcome/
components/          UI by feature (dashboard, trends, vital-id, share, coach, mascot, …)
lib/
  analytics.ts       Deterministic baseline / trend / insight engine (pure functions)
  vital-id.ts        Snapshot builder — single entry point for core contracts
  user-data.ts       Per-user data-source priority
  sharing.ts         Share payloads, purpose presets
  share-storage/  membership/  onboarding/   Store interfaces + memory / Supabase backends
  connectors/whoop/  OAuth, client, sync, mapping
  stripe/  supabase/  auth/
supabase/migrations/ SQL schema with RLS
scripts/             Smoke tests, Stripe setup, WHOOP mock server
docs/                Build plan, coordination, sharing, billing, connectors, Supabase, design, deck
```

## Run it locally

Requirements: **Node.js 20+** and npm.

```bash
git clone https://github.com/SilviaMogas/VitalID.git
cd VitalID
npm install
cp .env.example .env.local   # optional for the core demo; community/wellness require configured Supabase + migrations
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build && npm start` | Production build & server |
| `npm run lint` | ESLint |
| `npx tsc --noEmit -p .` | Type check |
| `node scripts/supabase-smoke.mjs` | Share-store smoke test against Supabase |
| `node scripts/membership-smoke.mjs` | Membership-store smoke test |
| `node scripts/whoop-mock-server.mjs` | Local WHOOP OAuth/API mock for end-to-end tests |
| `node scripts/stripe-setup.mjs` | Creates the Stripe products / recurring prices |

### Optional integrations (`.env.local`)

| Variables | Enables | Docs |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Real accounts + persistent storage, including community and wellness after their migrations | [`docs/SUPABASE.md`](docs/SUPABASE.md) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_{PLUS,PRO}_{MONTHLY,ANNUAL}` | Paid plans | [`docs/BILLING.md`](docs/BILLING.md) |
| `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` | Live WHOOP connection | [`docs/CONNECTORS.md`](docs/CONNECTORS.md) |

## Deploy to Cloudflare Workers

Use Node.js 22.12 or newer and run these commands from the repo root:

```sh
npm ci --ignore-scripts
npm run cf:build
npm run cf:preview   # optional: verify the built app locally in workerd
npm run cf:deploy   # publish to the existing vitalid Worker
```

In Workers Builds, use `npm run cf:build` as the build command and
`npm run cf:deploy` as the deploy command. Set runtime secrets under
**Settings → Variables and Secrets**; do not commit them to Wrangler config.
Keep the existing Supabase credentials and any configured `SOL_WALLET_SECRET`
when migrating: wallet accounts rely on the same signing secret. Set any
needed `NEXT_PUBLIC_*` variables in the build environment.

The config serves `www.vitalid.site` and keeps the `workers.dev` URL enabled.
Deploy only to the production `vitalid` Worker; deployment applies the custom
domain. On the canonical host, confirm that an unauthenticated request to
`/api/mobile/v1/account` returns `401` JSON and that a POST to
`/api/mobile/v1/auth/sol/message` with a valid public key returns a challenge.
The `401` alone does not prove that the authentication backend is configured. See the
[Seeker release checklist](mobile/README.md#seeker--solana-dapp-store) for
wallet verification and the Android signing certificate.

## How it was built

Vital ID was built during a hackathon by **Silvia Mogas** orchestrating several autonomous
**Devin** AI engineers working in parallel on separate branches, coordinated through written
contracts:

- **Chat A — Core experience:** app foundation, EN/AR + RTL, dashboard, trends, analytics, Vital ID card.
- **Chat B — Secure sharing:** selective disclosure, tokens, expiry, QR, recipient view, revoke.
- **Chat C — Backend:** Supabase schema, RLS, pluggable stores.
- Follow-ups: Supabase Auth, onboarding, Stripe membership, WHOOP OAuth, Coach, Community, design pass.

Shared TypeScript contracts (`types/`, `lib/vital-id.ts`) let agents integrate without stepping on each other.
Everything landed through reviewed pull requests with lint + type-check + build gates.

| Document | Content |
|---|---|
| [`docs/BUILD_PLAN.md`](docs/BUILD_PLAN.md) | MVP scope, golden path, work split |
| [`docs/CODESTORM-SERVERPOD-2026-12.md`](docs/CODESTORM-SERVERPOD-2026-12.md) | Isolated CodeStorm reuse plan, Serverpod boundary and acceptance criteria |
| [`docs/COORDINATION.md`](docs/COORDINATION.md) | Multi-agent coordination contract |
| [`docs/SHARING.md`](docs/SHARING.md) | Sharing security model & API |
| [`docs/SUPABASE.md`](docs/SUPABASE.md) | Database, RLS, store switching |
| [`docs/BILLING.md`](docs/BILLING.md) | Stripe membership flow |
| [`docs/CONNECTORS.md`](docs/CONNECTORS.md) | WHOOP integration & data mapping |
| [`docs/COMMUNITY-WELLNESS.md`](docs/COMMUNITY-WELLNESS.md) | Community and private workout/supplement use, setup and privacy boundaries |
| [`docs/DESIGN_PASS.md`](docs/DESIGN_PASS.md) | Visual system, mascot, splash |
| [`docs/DEVICE_PARTNERSHIPS.md`](docs/DEVICE_PARTNERSHIPS.md) | Device-maker partnerships: free hardware, affiliate links, paid placement |
| [`docs/BRAND.md`](docs/BRAND.md) | Brand guidelines: logo, colour, type, mascot crew, voice; assets in `public/brand/`, live at [/brand](https://www.vitalid.site/brand) |

## License

[MIT](LICENSE) © Silvia Mogas
