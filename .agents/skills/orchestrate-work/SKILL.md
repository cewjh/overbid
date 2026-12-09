---
name: orchestrate-work
description: Principle-based orchestration and subagent routing for overbid — when to stay direct vs. isolate research, dev, blind review, fix/re-review, final audit, and live E2E into clean subagent contexts.
---

# `overbid` Principle-Based Orchestration & Subagent Routing

Route work using these **three decision principles** rather than a rigid whitelist so small edits stay fast, heavy stages stay clean, and any novel stage self-routes correctly without manual per-plan chat hops.

## 1. Core Decision Principles (Applies to Any Stage)
1. **Noise Isolation (Context Hygiene):** Whenever a stage involves broad multi-file scanning, heavy code/asset production, verbose test/build logs, or specialized external tools, delegate it to an **isolated subagent** so raw intermediate noise is discarded on exit and the Orchestrator stays sharp.
2. **Producer ≠ Reviewer (Zero Bias):** Every non-trivial implementation **and every remediation fix pass** (even 1–2 files triggered by a review finding) must be audited by an independent, read-only Blind Reviewer (`checkpoint-reviewer`, `EnableWriteTools: false`). On `VERDICT: BLOCKED (FAIL)`, run **`Fix (Implementer subagent) → Re-Review (Blind Reviewer)`** until `VERDICT: PASS`.
3. **Coordination & Cost Balance:** Planning, architectural judgment, Work Package decomposition, synthesis, Full Verify/Ship orchestration (`run_command`, offloading noisy runs if needed), and user alignment remain with the **Orchestrator**. Standalone tiny, unambiguous `1–2` file edits or quick targeted lookups execute directly in the Orchestrator without `4×–15×` subagent token overhead.

## 2. Representative Lifecycle (Illustrative, Not Exhaustive)
Any stage not listed below (e.g., security, performance, or migration audits) routes by the same 3 principles above.

- **Research:** `1–2` targeted lookups → Orchestrator | broad codebase, documentation, or web exploration → `read-only` `research` subagent.
- **Planning & User Alignment:** Orchestrator synthesizes research summaries into plans and aligns with the user directly in the coordinator session (no manual per-plan chat-opener hops; reserve `handoff` strictly for milestone close, context rot, or quota blocks).
- **Development (Dev):** Partition into Work Packages (parallelize disjoint WPs; sequence dependent WPs or any sharing `--local` D1, CPU ONNX BiRefNet memory, or overlapping files) → delegate each WP to a scoped `self` Implementer with strict file ownership and explicit return contract; track multi-WP state in a durable `review_log.md` artifact.
- **Blind Review:** Immediately after each WP → independent read-only `checkpoint-reviewer` inspecting files, diffs, configs, SQL, and visuals (`read_file`), returning `VERDICT: PASS` or `VERDICT: BLOCKED (FAIL)` with `BLOCKER / MAJOR / MINOR`.
- **Fix → Re-Review Loop:** Route findings (immediately for blockers plus same-WP minors when convenient, or batched in a Consolidated Fix Pass for deferred non-blockers) to a Fix Implementer (`self`) subagent, then **always re-verify** via `checkpoint-reviewer` until `VERDICT: PASS`.
- **Full Verify & Final Release Audit:** Run full workspace verification (`pnpm biome check .`, `pnpm typecheck`, `pnpm --filter @overbid/game-core test`, `pnpm --filter @overbid/web test`, `pnpm --filter @overbid/web build`, and `uv --directory tools/pipeline run pytest -m "not live_llm"`), then pass a Final Release Audit (`checkpoint-reviewer` `VERDICT: PASS`).
- **Atomic Ship & Specialized Stages:** Verify `--local` D1 separately first, commit and push `main`, run `--remote` D1 migrations/seed back-to-back with `pnpm --filter @overbid/web exec wrangler deploy`, then verify live production (`https://overbid.cewjh-i.workers.dev`) via specialized `browser` (`Model: "flash"`, confirming `BROWSER_HOST_FACTS` origin + live screenshot) and other specialized subagents (`image-generator`) under the same 3 principles.
