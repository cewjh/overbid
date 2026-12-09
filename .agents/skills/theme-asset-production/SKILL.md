---
name: theme-asset-production
description: Photorealistic DSLR theme scene and studio item cutout pipeline (Google AI / image-generator 4x4 sheets, memory-safe BiRefNet alpha extraction, dark-background quality audit, R2 CORS upload, and idempotent D1 seeding) for overbid modes and themes.
---

# `overbid` Photorealistic Theme & Asset Production Rules

Follow all 6 stages strictly whenever creating a new `overbid` auction theme or mode. Never upload un-audited assets to R2.

> **Environment & Toolchain Note (Windows):**
> - Local secrets live at `tools/pipeline/.env` (Python pipeline) and `apps/web/.dev.vars` (Wrangler/Worker) — no root `.dev.vars` is used.
> - If `uv` is not on default `PATH`, invoke `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` or call `tools/pipeline/.venv/Scripts/overbid-pipeline.exe` / `tools/pipeline/.venv/Scripts/python.exe` directly.

## Stage 1 — Bilingual Theme Manifest & Item Quality Gate
1. Author `30–48` distinct items per theme in `tools/pipeline/output/themes.json` (plus `bg_r2_key: themes/<slug>/bg.webp` and item `r2_key: themes/<slug>/items/<item-slug>.webp`).
2. **Exciting Roster & 2.5D Zone Physical Sanity:** Include bold hero centerpieces (`base_value` `70–95`), memorable mid-tier props (`35–69`), and hilarious party-worthy traps (`trap_score >= 65`). Reject boring small filler (loose boots, generic crackers/clocks, plastic gag toys) and forbid duplicate item slugs/names across existing themes. For live 2.5D themes, every item must physically belong inside its target zone (`wrap_interior` = edible wrap fillings only—no bowls, jugs, or side plates; `counter_side` = drinks; `lake_water` = flat waterline craft; `shore_ground` = ground-standing gear).
3. All text fields (`title`, `desc`, `items[].name`, `items[].desc`, `bot_lines.{onWin,onOverpay,onPass}`) must contain natural `tr` and `en` copy. Note: default gameplay uses `CollectionShowcase`, so `slot_key` / `scene_x` / `scene_y` / `scene_w` / `z_index` only need valid normalized bounds (`>= 1` `scene_w`, `0–100`).
4. Validate & normalize LF formatting before generating images:
   - `uv --directory tools/pipeline run overbid-pipeline validate output/themes.json`
   - `pnpm biome check --write tools/pipeline/output/themes.json`

## Stage 2 — Photorealistic `16:9` Base Scene (`bg.webp`)
1. Generate the `16:9` setting backdrop using real architectural/interior DSLR photography prompts (`references/prompt-templates.md`). For interactive 2.5D live scene themes, lock the camera pitch (`35°–40°`) and perspective consistent with surface zones. Ban 2D vector art, illustrations, 3D CGI toy gloss, and cluttered foreground props.
2. Visually inspect the generated image via `read_file`, then convert with `overbid_pipeline.process_assets.process_background_image(src, dest, max_width=1280)` (`<= 280 KB`) into `tools/pipeline/raw_assets/r2/themes/<slug>/bg.webp`.

## Stage 3 — `4×4` Studio Contact Sheets (`#888C94` Neutral Mid-Gray)
1. Batch items `16` per `1:1` sheet (`ceil(N / 16)` batches). On the final partial sheet, mark unused trailing cells as completely empty flat `#888C94` gray.
2. Use the exact Canon EOS R5 85mm f/8 flat softbox prompt templates in `references/prompt-templates.md` (`Props` sheet vs `Editorial Crew Portrait` sheet):
   - Flat seamless `#888C94` mid-gray background ONLY — zero floor shadows, zero vignettes, zero grid borders, zero text/labels/numbers.
   - Generous padding inside all 4 sides of each `1/4` cell; interior loops/handles/cages/spokes must cleanly reveal `#888C94` gray.
   - For floating/water props (canoes, kayaks, rafts, pool floats), prompt a clean level waterline base with paddles/oars/ropes resting inside or along the hull rather than dangling below the keel, so waterline compositing stays grounded.
   - Visually inspect **every** contact sheet via `read_file` before slicing; regenerate any sheet with CGI shading, clipped edges, or grid bleed.

## Stage 4 — Memory-Safe BiRefNet Slicing, Partial Replacement & Rescue
1. Run `overbid_pipeline.process_assets.slice_grid_sheet(sheet_path, rows=4, cols=4, slugs=batch, output_dir=r2_root / slug / "items", use_rembg=True)`.
2. Verify `process_assets.py` keeps `onnxruntime.SessionOptions()` with `enable_mem_pattern = False` and `enable_cpu_mem_arena = False` (prevents 822 MB BFC arena OOM crashes on CPU ONNXRuntime across consecutive inferences) with `birefnet-general` -> `birefnet-general-lite` fallback. Never allow silent degradation to corner flood-fill on gray backdrops.
3. **Safe Partial Replacement & Rescue Indexing:** When replacing a subset of items, define `REPLACEMENT_SHEET_SPEC` and support `--slice-replacements` / `--rescue-only` so untouched `.webp` cutouts are preserved without re-slicing full sheets. In `rescue_sources`, **never** filter out replaced slugs by shortening the list (which shifts `divmod(idx, cols)` grid coordinates); instead, replace skipped entries with `None` placeholders (`[None if s in repl_slug_set else s for s in batch_slugs]`) so `divmod(idx, cols)` preserves exact cell coordinates.
4. **Thin-Wire / Glass / Neon Rescue:** For fine 2–4px metal wires, cages, fences, shopping carts, or glowing neon tubes eroded by `alpha_matting_erode_size=8`, apply the individual-cell rescue snippet in `references/prompt-templates.md` (`alpha_matting=False` + corner-gray color distance union or luminance/warmth mask + BFS `< 25px` micro-speckle removal).

## Stage 5 — Mandatory Dual Visual Audit & Sparsity Scan
1. **Dual Visual Audit:** Inspect BOTH via `read_file`:
   - The `#141821` dark-background composite grid PNG (`tools/pipeline/raw_assets/test_birefnet/<theme>_dark_audit.png`) sampling at least `12` tricky or replaced items per theme — catches white/gray halos and clipped rims/trays.
   - The individual `.webp` cutout files directly (rendered on a light/checkerboard viewer) — catches baked-in dark neutral cast floor shadows that `#141821` masks.
2. Verify completeness (`all bg_r2_key` and `r2_key` WebPs exist), byte budgets (`<= 60 KB` per item WebP, `<= 280 KB` per `bg.webp`), dimensions (`>= 40x40`), and alpha fill ratio (`>= 8%`, confirming any intentionally slender diagonal props visually). Fix every flawed cell before uploading.

## Stage 6 — R2 Upload/Cleanup, Idempotent D1 Pruning & Atomic Ship
1. Upload all new/updated `.webp` files (`--content-type image/webp --remote`) to bucket `overbid-assets`. When retiring replaced slugs, delete stale `.webp` files both locally (`tools/pipeline/raw_assets/r2/...`) and from R2 (`pnpm --filter @overbid/web exec wrangler r2 object delete overbid-assets/themes/<slug>/items/<old-slug>.webp --remote`).
2. Verify CORS + `200 OK` on `bg.webp` and sample item `.webp`:
   - `curl -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/<slug>/bg.webp`
3. Export & apply idempotent SQL seed (`apps/web/drizzle/seed_mvp_themes.sql` or theme seed SQL):
   - Always emit `DELETE FROM items WHERE theme_id = '<theme-id>' AND id NOT IN (...);` in the seed SQL alongside `ON CONFLICT` upserts (`ON CONFLICT` alone never prunes removed slugs).
   - `uv --directory tools/pipeline run overbid-pipeline export-seed --in-json output/themes.json --out-sql ../../apps/web/drizzle/seed_mvp_themes.sql`
   - Apply `--local` first for isolated verification (`NO_D1_WARNING=true pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --local`).
   - Verify `stale_left = 0` on both `--local` and `--remote` D1 (query `SELECT COUNT(*) AS stale_left FROM items WHERE theme_id = '<theme-id>' AND slug IN (...)` or verify exact `item_count`), and inspect `apps/web/src/client/pages/ExpSceneSandboxPage.tsx` plus test fixtures for any retired slugs.
   - Ship atomically: run `--remote` D1 seed (`NO_D1_WARNING=true pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --remote`) back-to-back with `pnpm --filter @overbid/web exec wrangler deploy`.
4. **UI Theme Grid, 2.5D Gate & Fallback Check:** `/api/themes` loads themes dynamically from D1, while `apps/web/src/client/pages/HomePage.tsx` and `apps/web/src/client/pages/LobbyPage.tsx` keep a static `FALLBACK_THEMES` list for initial/offline render. Add new themes to `FALLBACK_THEMES`, verify responsive theme-card wrapping, and for 2.5D live scene themes measure `realSizeCm`/`baselineY`/`aspectRatio` and pass `.agents/skills/scene-25d-quality/SKILL.md` quality checks before shipping.
5. Keep `tools/pipeline/raw_assets/` gitignored and never commit `.dev.vars`, `.env`, or raw sheets.
