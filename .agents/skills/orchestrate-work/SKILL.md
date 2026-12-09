---
name: orchestrate-work
description: Orchestrated execution routing for overbid — direct tiny fixes vs. Work Package subagent delegation, independent read-only checkpoint-reviewer audits, consolidated verification, and atomic Cloudflare D1/Workers shipping.
---

# `overbid` Execution Routing & Orchestration Rules

Follow this routing discipline so small edits stay fast and multi-package plans ship without manual chat hops, drift, or broken production state.

## 1. Execution Routing
- **Tiny Fixes (`1–2` files, clear scope):** Execute directly in the current session without subagent overhead, then run the relevant targeted checks.
- **All Detailed Planned Tasks:** Orchestrate end-to-end in the current coordinator session without manual per-plan chat-opener hops. Reserve `handoff` strictly for milestone close, context rot, or quota blocks.

## 2. Orchestrated Multi-WP Workflow
1. **Partition into Work Packages (WPs):**
   - Split work into clear WPs with explicit file ownership and verification contracts.
   - **Parallelize** independent WPs that touch disjoint files.
   - **Sequence** dependent WPs or any WPs sharing local D1 state, CPU ONNX BiRefNet memory (avoid parallel `rembg` sessions), or overlapping files.
2. **Delegate Each WP to a Scoped `self` Implementer:**
   - Invoke `self` subagents with exact file scope, constraints, and verification commands.
   - Maintain a durable review log artifact (`review_log.md` in `<Artifact Directory Path>`) for multi-WP efforts to track WP status, review verdicts, and fix follow-ups.
3. **Immediate Blind Review (`checkpoint-reviewer`):**
   - Immediately after each WP completes, define (if needed) and invoke an independent read-only `checkpoint-reviewer` subagent (`EnableWriteTools: false`).
   - Inspect diffs, configs, SQL seeds/migrations, and generated visuals/screenshots (`read_file`), returning a strict `VERDICT: PASS` or `VERDICT: BLOCKED (FAIL)` with concrete file/line findings.
4. **Consolidated Fix Pass & Full Verification:**
   - Resolve blocking findings immediately (or batch non-blocking polish into a **Consolidated Fix Pass** before release).
   - Run full workspace verification after the final code/seed edit:
     - `pnpm biome check .`
     - `pnpm typecheck`
     - `pnpm --filter @overbid/game-core test`
     - `pnpm --filter @overbid/web test`
     - `pnpm --filter @overbid/web build`
     - `uv --directory tools/pipeline run pytest -m "not live_llm"`
   - Pass a **Final Release Audit** via `checkpoint-reviewer` (`VERDICT: PASS`) across the full diff and verification outputs.
5. **Atomic Ship & Live Verification:**
   - Test `--local` D1 seeding separately first; never mix `--local` and `--remote` checks in the same step.
   - Commit and push `main`.
   - Ship atomically: run `--remote` D1 migrations/seed (`NO_D1_WARNING=true pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=... --remote`) immediately back-to-back with `pnpm --filter @overbid/web exec wrangler deploy` so schema/data and Worker code never drift.
   - Verify live production (`https://overbid.cewjh-i.workers.dev`) using the `browser` subagent (`Model: "flash"`) and confirm `BROWSER_HOST_FACTS` origin + live screenshot check.
