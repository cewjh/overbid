# Overbid

[![CI](https://github.com/cewjh/overbid/actions/workflows/ci.yml/badge.svg)](https://github.com/cewjh/overbid/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-overbid.cewjh--i.workers.dev-16a34a)](https://overbid.cewjh-i.workers.dev)

**Overbid** is a real-time, 2–6 player visual auction party game where players compete with a shared budget to assemble live 2.5D scenes or themed collections before a streaming AI Roast Judge delivers the verdict and a shareable Canvas result card.

> **Play Live:** [https://overbid.cewjh-i.workers.dev](https://overbid.cewjh-i.workers.dev) — Jump straight into a match with zero account creation: play solo against server-side Utility AI bots or invite friends via room code and regional quick match, with instant `EN` / `TR` localization and `Gallery` / `Salon` visual themes.

<!-- HERO SCREENSHOT: Uncomment once docs/assets/hero-auction.png is added (recommended: 1440x900, EN locale, live 2.5D auction arena)
<p align="center">
  <img src="docs/assets/hero-auction.png" alt="Overbid live 2.5D auction arena" width="100%" />
</p>
-->

---

## The Product

- **High-Tension Turn-Based Auctions:** Players share a `$20–$100` match budget with rotating mandatory opening bids (no item burning), `8–10s` turn clocks, zero-latency `Pre-Pass`, keyboard shortcuts (`1` / `2` / `3` / `P`), deceptive trap items, early bankruptcy, and `scene_slots` replacement dilemmas where upgrading a slot deducts both bids.
- **9 Playable Themes & 286 Custom WebP Assets:**
  - **3 Real-Time 2.5D Live Scene Themes (16 items each):** **Turkish Breakfast Table** (multi-zone PBD tabletop layout), **Lakeside Camp** (multi-zone PBD + Safari-safe procedural water surface/reflections + polygon footprint containment), and **Cigkofte Wrap** (`layered_stack` mode with 20-vertex boundary polygon containment, Bridson Poisson-disk scattering, interleaved Z-order, and Bezier sauce drizzles).
  - **6 Collection Showcase Themes (238 items):** **Dream Loft** (32), **Pirate Ship** (32), **Zombie Crew** (30), **Pizza Craft** (48), **Private Garage** (48), and **Desert Island Survival** (48).
- **Normalized Utility AI Bots:** Three distinct server-side personalities (`shark`, `accountant`, `bluffer`) evaluate fair value, synergy/anti-synergy tags, and trap scores across any budget or slot configuration in `<1 ms`.
- **Streaming AI Roast Judge & Shareable Outputs:** Real-time streamed comedic verdict, optional host-toggled **AI Final Scene** composition (`workers-ai` → `gemini` → `fal` fallback chain), shareable match permalinks (`/api/matches/:id`), and direct HTML5 `<canvas>` PNG podium card exports.

<!-- SCREENSHOT SHOWCASE: Uncomment once screenshots are placed under docs/assets/
<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/home-themes.png" alt="Editorial Auction House theme selector" width="100%" />
      <br /><sub><b>Editorial Auction House</b> — 9-theme selector with Gallery/Salon modes</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/live-scene-25d.png" alt="Real-time 2.5D Canvas scene assembly" width="100%" />
      <br /><sub><b>Live 2.5D Scene Engine</b> — Real-time PBD layout, depth scaling &amp; shadows</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/roast-podium.png" alt="Streaming AI Roast Podium with Live and AI Scene tabs" width="100%" />
      <br /><sub><b>AI Roast Podium</b> — Streamed verdict with Live Scene / Showcase / AI Scene views</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/mobile-view.png" alt="Responsive mobile auction arena and rival peek drawer" width="100%" />
      <br /><sub><b>Mobile-First UX</b> — Compact player strip &amp; instant rival scene peek</sub>
    </td>
  </tr>
</table>
-->

---

## Key Engineering Decisions & Trade-offs

| Decision | Alternative Considered | Rationale & Trade-off |
| :--- | :--- | :--- |
| **Cloudflare Durable Objects (`PartyServer` + WebSocket Hibernation) & SQLite Single-Alarm Scheduler** | Long-lived Node.js servers + Redis pub/sub | Single-writer authoritative room state with zero idle compute billing. Avoiding `setTimeout`/`setInterval` lets sockets hibernate cleanly while idempotent `alarm()` handlers drive turn clocks, bot delays, and `40s` reconnect grace + automatic host migration. |
| **Pure TypeScript Core (`packages/game-core`)** | Backend-coupled game rules | Zero Cloudflare, React, DOM, or network imports. Seeded Fisher-Yates deck shuffling, auction state transitions, Utility AI bots, and 2.5D layout/quality algorithms execute identically on the Edge Worker, client, and millisecond deterministic Vitest runs. |
| **Anonymized, Bias-Mitigated 3-Tier LLM Judge** | Single-provider LLM call with raw player names | Fisher-Yates shuffles contestants into neutral `p1..pN` slots (eliminating host positional bias and prompt injection from nicknames/chat). The Zod schema generates `contestant_roasts` and `overall_commentary` *before* `rankings` and `winner_id`, streaming via Vercel AI SDK + Cloudflare AI Gateway (`Gemini Flash-Lite`) with mid-stream `judge_reset` fallback to Workers AI (`Llama 3.1 8B`) and a deterministic `baseValue` emergency fallback so matches never hang. |
| **Custom 2.5D HTML5 Canvas Engine + 150-Combo Quality Gate** | Static CSS overlays or heavy WebGL/Three.js | Lightweight Canvas 2D compositor using Position-Based Dynamics (PBD) reflow, Bridson Poisson-disk scattering, perspective depth scaling, and Safari-safe `shadowBlur`/water reflections (avoiding broken Safari `ctx.filter`). Enforced by automated 150-combination per-theme occlusion, overlap, and physical-scale regression tests. |
| **Direct HTML5 `<canvas>` Result Card + CORS R2 Assets** | `html2canvas` / DOM-to-image libraries | Composites podium PNGs directly from shared `%` coordinates and `z_index` manifests using `crossOrigin="anonymous"` R2 WebP assets, avoiding fragile DOM cloning and cross-browser tainted-canvas failures. |
| **Zero-Dep Workers OTLP Tracing + Offline DeepEval Suite** | `@opentelemetry/sdk-node` in Workers or unmonitored prompts | Flushes lightweight OTLP JSON spans directly to Langfuse inside fail-open `ctx.waitUntil(...)` with no Node polyfill bloat or hibernation locks, backed by path-filtered GitHub Actions `DeepEval` (`GEval` rubrics for faithfulness, tone/safety, language adherence) and Langfuse dataset experiments. |

All 9 themes and 286 WebP visuals are produced through an offline Python (`uv`) content and asset pipeline ([`tools/pipeline`](tools/pipeline)) using Pydantic v2 single-batch comparative item scoring (preventing value clustering), BiRefNet background removal, `<60 KB` transparent WebP optimization, R2 CORS upload, and idempotent D1 seed SQL generation.

---

## System Architecture

```mermaid
flowchart LR
  Client["React 19 SPA + 2.5D Canvas"]
  Edge["CF Worker (Static Assets + Hono API)"]
  Match["MatchmakerDO (Sharded region:lang)"]
  Room["GameRoomDO (PartyServer + SQLite + Alarm)"]
  D1["Cloudflare D1 (Themes, Items, Matches)"]
  R2["Cloudflare R2 + CDN (CORS WebP)"]
  AIGW["Cloudflare AI Gateway"]
  Models["Gemini / Workers AI / Fal"]
  LF["Langfuse (OTLP via waitUntil)"]

  Client -->|"HTTPS / REST"| Edge
  Client <-->|"WSS (PartySocket)"| Room
  Client -->|"GET WebP (crossOrigin)"| R2
  Edge -->|"Lookup / Queue"| Match
  Edge -->|"Route /parties/*"| Room
  Edge <-->|"Drizzle ORM"| D1
  Match -->|"Bot Backfill"| Room
  Room <-->|"Seed Items / Save Match"| D1
  Room -->|"streamText + Output.object"| AIGW
  AIGW --> Models
  Room -.->|"Async Traces"| LF
```

Clients load static SPA assets and REST endpoints from the Cloudflare Worker, maintain hibernatable WebSockets directly against `GameRoomDO` (coordinated by `MatchmakerDO`), fetch CORS-enabled WebP assets from R2, and receive streamed AI verdicts via Cloudflare AI Gateway while OTLP telemetry flushes out-of-band to Langfuse.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, TypeScript, Tailwind CSS v4, Motion, Zustand, Howler.js, Wouter, HTML5 Canvas 2D |
| **Edge Backend & Realtime** | Cloudflare Workers (`@cloudflare/vite-plugin`), Hono, PartyServer / PartySocket, Durable Objects (Embedded SQLite + WebSocket Hibernation), Drizzle ORM, Cloudflare D1 & R2 |
| **AI & Observability** | Vercel AI SDK (`streamText` + `Output.object`), Zod, Cloudflare AI Gateway, Google Gemini, Cloudflare Workers AI, Fal, Langfuse OTLP |
| **Offline Content & Evals** | Python 3.12–3.13, `uv`, Pydantic v2, `google-genai`, `rembg` (BiRefNet) + Pillow, DeepEval (`GEval`) |
| **Quality & CI/CD** | Biome, Vitest, `@cloudflare/vitest-pool-workers`, pytest, GitHub Actions, Wrangler |

---

## Verification, Testing & Deployment

| Tier | Trigger | Scope |
| :--- | :--- | :--- |
| **Tier 1: Pre-Commit / Local** | Every commit (`.githooks/pre-commit`) | Secret pattern & `.dev.vars`/`.env` guard, Biome lint/format check, and `@overbid/game-core` deterministic Vitest suite (state machine, Utility AI bots, `sceneLayout` + `sceneQuality`, pure-core boundary guard). |
| **Tier 2: PR CI Gate** | Every PR & push (`.github/workflows/ci.yml`) | Workspace `tsc --noEmit`, `@cloudflare/vitest-pool-workers` Durable Object/SQLite scheduler/D1/Judge fallback tests, 150-combo per-theme 2.5D scene quality sweep, Python `pytest`, and production Vite + Worker build. |
| **Tier 3: Prompt & Release Evals** | Judge/eval path changes & releases (`.github/workflows/llm-evals.yml`, `.github/workflows/deploy.yml`) | Live DeepEval `GEval` rubrics + Langfuse dataset experiments; serialized `deploy-production` workflow running database-first remote D1 migrations (`wrangler d1 migrations apply --remote`) before Worker deployment and `/api/health` verification. |

<details>
<summary>Monorepo Structure</summary>

```text
overbid/
├── packages/
│   └── game-core/              # Pure TS auction engine, Zod protocol, Utility AI bots, 2.5D PBD & quality evaluator
├── apps/
│   └── web/
│       ├── drizzle/            # D1 SQL schema migrations & idempotent theme seeds
│       ├── src/
│       │   ├── client/         # React 19 SPA, Zustand store, 2.5D Canvas engine, HTML5 result card exporter
│       │   └── server/         # Hono API, GameRoomDO, MatchmakerDO, single-alarm SQLite scheduler, AI Judge & Langfuse OTLP
│       └── test/               # Cloudflare vitest-pool-workers DO, D1, Judge fallback & 2.5D quality gate tests
├── tools/
│   └── pipeline/               # Python (uv) batch theme generator, BiRefNet/WebP processor, R2 publisher & DeepEval suite
├── docs/                       # System architecture, invariants, milestone state & archived task plans
├── AGENTS.md                   # Budgeted (<150-line) AI agent harness entrypoint
├── .agents/skills/             # 4 on-demand domain skills + offloaded references
├── .github/workflows/          # ci.yml, deploy.yml, llm-evals.yml
└── .githooks/                  # Secret scan, Biome + core test pre-commit & Conventional Commits check
```

</details>

---

## AI Agent Context & Harness Architecture

Rather than bloating context windows with monolithic instruction files, `overbid` uses a budgeted, progressive-disclosure context architecture paired with mechanical guardrails. Human-defined invariants are enforced by hooks, static boundary tests, and automated quality gates instead of relying on prompt memory alone.

| Layer | Artifact | Design & Enforcement |
| :--- | :--- | :--- |
| **Root Entrypoint** | [`AGENTS.md`](AGENTS.md) (`25` lines; `<150`-line cap) | Always-loaded pointer with reading order, workspace commands, 6 core invariants, and on-demand skill triggers. |
| **Living State** | [`docs/NOW.md`](docs/NOW.md) (`27` lines / `~4.1 KB`; `<60`-line, `<5 KB` cap) | Fresh milestone snapshot, live URL, shipped tasks, and next priorities so new sessions orient without chat history. |
| **On-Demand Domain Skills** | [`.agents/skills/`](.agents/skills/) (`4` skills + offloaded `references/`) | Scoped instructions loaded only when touching Durable Objects (`cf-do-rules`), pure engine tests (`game-core-testing`), 2.5D Canvas quality (`scene-25d-quality`), or DSLR/BiRefNet asset production (`theme-asset-production`). |
| **Mechanical Guardrails & Plan Lifecycle** | `.githooks/`, `protocol.test.ts`, `sceneQualityGate.test.ts`, `docs/plans/` | Enforces invariants in code rather than prose: pre-commit secret scan/Biome/core tests, static zero-platform-import boundary check in `packages/game-core`, Red-First 2.5D regression tests, and zero-history executable plans rotated into `docs/plans/archive/` (`10` archived). |

---

## Running Locally

**Prerequisites:** Node.js 22+, `pnpm` 10 (`corepack enable`), and optionally Python 3.12–3.13 + `uv` for the offline content/eval pipeline.

```bash
git clone https://github.com/cewjh/overbid.git
cd overbid
pnpm install
cp apps/web/.dev.vars.example apps/web/.dev.vars
pnpm dev
```

> Local matches run end-to-end even without external API keys in [`apps/web/.dev.vars`](apps/web/.dev.vars.example)—if AI provider keys are omitted, the Judge cleanly exercises its deterministic `baseValue` fallback verdict.

### Verification Commands

```bash
pnpm lint          # Biome lint & format check
pnpm typecheck     # Workspace TypeScript check
pnpm test          # Pure game-core tests + Cloudflare DO/D1/Judge & 2.5D quality gate tests
pnpm build         # Production Vite + Cloudflare Worker bundle
uv --directory tools/pipeline run pytest -m "not live_llm"   # Offline pipeline & deterministic eval tests
```

---

## Roadmap & Current Focus

- **Automated GitHub Actions Production Deploys:** Wire repository `production` environment secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) to activate hands-off D1 migration + Worker deploys on merge to `main`.
- **AI Final Scene Render Tuning:** Monitor multi-provider (`workers-ai` → `gemini` → `fal`) render latency and compositional fidelity across all 9 live themes.
- **New 2.5D Themes & Daily Draft:** Expand real-time 2.5D scene themes and ship a deterministic seeded Daily Draft mode atop `matchSeed`.

---

## Further Documentation

- [System Architecture](docs/ARCHITECTURE.md) — End-to-end topology, auction state machine, Zod protocol, DO/D1/R2 schemas, and CI/CD pipeline.
- [Engineering Invariants](docs/INVARIANTS.md) — Non-negotiable security, Durable Object hibernation, LLM fairness, and Canvas CORS rules.
- [Agent Harness Entrypoint](AGENTS.md) — Root context budget, reading order, and on-demand skill triggers.
