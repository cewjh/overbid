# Backlog — Deferred Post-MVP Features

Features intentionally excluded from MVP v1 to keep initial delivery sharp, fast, and focused on the core 2–6 player visual auction + AI roast judge loop.

## v1.1 — Retention & Daily Loop

- **Daily Draft Mode:** Wordle-style daily shared theme and fixed item sequence for all players.
  - _v1 Readiness Hook:_ `packages/game-core` already shuffles decks deterministically from `matchSeed`; setting `matchSeed = "daily-YYYY-MM-DD"` enables Daily Draft with zero core engine changes.

## v1.5 — Social & Discovery Expansion

- **Spectator Mode & Audience Voting:** Non-bidding viewers join a room via invite link, watch live bids/scenes, send emoji reactions, and vote on the winner alongside/independently of the AI judge.
- **Public Lobby Browser & Password-Protected Rooms:** Filterable list of open public rooms (by theme/language) and password-locked rooms.
  - _Architecture Note:_ Serve the public lobby list via a cached HTTP snapshot (5–10s TTL) rather than pushing live WebSocket updates from a single global Durable Object (avoids the ~1,000 req/s single-DO bottleneck).
- **PR Preview Environments (`wrangler preview`):** Per-branch preview URLs with isolated DO namespaces and a separate `overbid-db-preview` D1 database, restricted strictly to same-repo pull requests (`head.repo.full_name == github.repository`).

## v2.0 — Alternative Game Modes & Monetization

- **Blitz Mode (Simultaneous Open-Outcry Bidding):** Optional host rule allowing all players to bid simultaneously against a shared Soft-Close (3–5s popcorn bidding) clock instead of turn-based turns.
- **Monetization (Non-Paywall):**
  - Non-intrusive interstitial/rewarded ads (especially on mobile/web free tier).
  - Cosmetic shop (custom gavels, avatar frames, bid sound packs, table themes).
  - Optional creator/extra theme packs or supporter pass without locking core multiplayer behind an aggressive paywall.
- **Abuse & Rate-Limit Hardening (On-Demand):** Add Cloudflare Turnstile on guest entry and per-IP/session LLM judge rate limits if Cloudflare AI Gateway observability metrics show automated abuse.
