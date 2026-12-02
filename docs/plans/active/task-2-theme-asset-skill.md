# Task 2 — Reusable Theme & Photorealistic Asset Production Skill

- **Status:** Draft — awaiting user approval
- **Milestone Target:** Project Automation & Content Authoring Skill (Phase B)
- **Depends On:** None (can execute independently right before or alongside Task 1 / Task 3)

---

## 1. Goal & Background

During `overbid` MVP development, we established and empirically validated a complete workflow for generating copyright-free, authentic 85mm DSLR photorealistic theme scenes and razor-clean transparent cutouts (`97/97` WebPs across `dream-room`, `pirate-ship`, and `zombie-crew` under strict size budgets, zero halos, and clean hollow loops/wireframes). Because new game modes and seasonal themes will be added over time, this task codifies the entire production workflow, edge-case fixes (ONNX BFC arena OOM guard, non-erosion wire/neon rescue), and mandatory dark-background quality gates into a permanent workspace skill.

---

## 2. File Scope

- `.agents/skills/theme-asset-production/SKILL.md` *(new — main agent skill instructions)*
- `.agents/skills/theme-asset-production/references/prompt-templates.md` *(new — reusable `16:9` room/deck/location prompt, `4×4` DSLR prop contact sheet prompt, `4×4` DSLR character portrait prompt, and thin-wire/neon extraction snippet)*
- `AGENTS.md` *(update On-Demand Skills rule #6 to reference `.agents/skills/theme-asset-production/SKILL.md` for content/asset/theme creation)*

---

## 3. Detailed Skill Structure (`SKILL.md` + `references/prompt-templates.md`)

The skill follows the repository's concise, imperative skill format (matching `.agents/skills/cf-do-rules/SKILL.md` and `.agents/skills/game-core-testing/SKILL.md`) and enforces 6 non-negotiable stages:

### Stage 1 — Bilingual Theme Manifest & Item Roster Design
- Require `30–35` distinct items per theme with high visual appeal and clear value spread:
  - Bold hero centerpieces (`base_value` `70–95`), varied mid-tier curiosities (`35–69`), and hilarious party-worthy traps (`trap_score >= 65`).
  - **Ban boring small filler** (no loose boots, crackers, generic clocks, squeaky rubber toys) and enforce zero duplicate slugs/names across existing themes in `tools/pipeline/output/themes.json`.
  - Bilingual (`tr` and `en`) natural copy + `bot_lines` (`onWin`, `onOverpay`, `onPass`) + clean `synergy_tags` / `anti_synergy_tags`.
- Mandatory check: `uv --directory tools/pipeline run overbid-pipeline validate output/themes.json` + `pnpm biome check --write tools/pipeline/output/themes.json`.

### Stage 2 — Photorealistic `16:9` Base Scene (`bg.webp`)
- Generate via `image-generator` subagent (16:9 architectural DSLR real-world photography, Canon EOS R5 / 35mm f/4, natural lighting and materials; explicitly ban 2D vector art, 3D CGI toy gloss, cartoons, or populated props that clutter the foreground).
- Inspect via `read_file`, then process with `process_background_image(..., max_width=1280)` ensuring `<= 280 KB` WebP saved to `tools/pipeline/raw_assets/r2/themes/<slug>/bg.webp`.

### Stage 3 — Photorealistic `4×4` Studio Contact Sheets (`#888C94` Seamless Mid-Gray)
- Batch `16` items per `1:1` sheet (`ceil(N / 16)` batches; pad remaining tail cells of the final sheet as completely empty `#888C94` gray).
- Prompt mandates (documented verbatim in `references/prompt-templates.md`):
  - **Canon EOS R5 85mm f/8 DSLR studio photography** in flat even softbox lighting on a **completely flat, seamless `#888C94` mid-gray studio backdrop**.
  - **Zero** floor cast shadows, vignettes, borders, grid divider lines, text, or numbering.
  - Generous padding around all 4 sides of each `1/4` cell; interior holes/frames/cages/spokes cleanly show `#888C94` through openings.
  - Dedicated **Editorial Portrait** variation when a theme includes human/animal crew roles (real skin pores, worn fabric texture, full-body or 3/4 framing, zero 3D game-character renders).
- Mandatory visual gate via `read_file` on every generated contact sheet before slicing; regenerate any sheet with grid bleed, clipped silhouettes, or CGI look.

### Stage 4 — Memory-Safe BiRefNet Slicing & Thin-Object Rescue
- Slice via `slice_grid_sheet(..., rows=4, cols=4, use_rembg=True)` (`process_assets.py`), which enforces:
  - `onnxruntime.SessionOptions()` with `enable_mem_pattern = False` and `enable_cpu_mem_arena = False` (prevents 822 MB BFC arena allocation crashes on Windows CPU across consecutive inferences).
  - `birefnet-general` with automatic `birefnet-general-lite` fallback before corner-BFS fallback; `post_process_mask=True`, `alpha_matting=True`, plus `_defringe_semi_transparent_edges`.
- **Thin-Wire / Glass / Neon Rescue Protocol:**
  - When an item contains fine 2–4px wires, cages, shopping carts, fences, or luminous glass tubes that `alpha_matting_erode_size=8` erodes away:
    - Re-extract that individual cell with `alpha_matting=False` + corner-gray color-distance union (`dist > 26`) for wire/mesh structures, or luminance + warmth masking + BFS small-component removal (`< 25px` stray reflections) for glowing neon glass.

### Stage 5 — Mandatory Dark-Background Audit & Sparsity Scan
- Never upload assets un-audited. Run two mandatory checks before R2:
  1. **Dark-BG Composite Audit:** Paste at least `12` tricky items (white/cream objects, glass, wire frames, hollow loops, human portraits) onto `#141821` dark PNG (`raw_assets/test_birefnet/<theme>_dark_audit.png`) and inspect visually via `read_file`.
  2. **Completeness, Byte-Budget & Sparsity Scan:** Verify all expected `r2_key` WebPs exist on disk, `<= 60 KB` per item (`<= 280 KB` per `bg.webp`), dimensions `>= 40x40`, and non-zero alpha coverage (`>= 8%`, manually confirming legitimate slender diagonal items like spears).

### Stage 6 — Parallel R2 Upload, CORS Verification & Idempotent D1 Seed
- Upload WebPs in parallel (`ThreadPoolExecutor`) with `wrangler r2 object put overbid-assets/<key> --file ... --content-type image/webp --remote`.
- Verify live R2 headers: `curl -sI -H "Origin: https://example.com"` on `bg.webp` + sample item `.webp` returns `HTTP 200` and `Access-Control-Allow-Origin`.
- Export D1 seed (`uv --directory tools/pipeline run overbid-pipeline export-seed --in-json output/themes.json --out-sql ../../apps/web/drizzle/seed_mvp_themes.sql`), apply locally & remotely (`NO_D1_WARNING=true`), and verify remote D1 row counts via `wrangler d1 execute`.
- Align with Task 1 updates: note cleanly that new themes default to `CollectionShowcase` and no longer depend on per-item pixel placement accuracy (`scene_x/y/w` optional metadata only).

---

## 4. Atomic Commit Breakdown

1. **Commit B1:** `docs(skills): add reusable theme-asset-production skill for photorealistic DSLR and BiRefNet pipeline`
   - Author `.agents/skills/theme-asset-production/SKILL.md`, `.agents/skills/theme-asset-production/references/prompt-templates.md`, and update `AGENTS.md` rule #6.
   - **Proof:** Inspect YAML frontmatter and skill instructions against verified `tools/pipeline` helper signatures (`process_assets.py`, `publish.py`, `cli.py`), verify zero absolute user-specific secret leakage, run `pnpm biome check .`.
