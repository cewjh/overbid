# Master Plan — 48-Item Parity Expansion, 2.5D R2 Migration & Mode Badges

- **Status:** Active — Ready for Execution
- **Milestone Target:** Bring all 9 playable `overbid` themes to **48 items each (432 total items)**, migrate all 3 Live 2.5D themes' assets from `apps/web/public/exp-assets/` to Cloudflare R2 (`themes/<slug>/...`), and ship minimal icon-only 2.5D experimental corner badges with tooltips on the mode selector cards.
- **Depends On:** None (each work package below is self-contained and executable independently in order).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md) & [`references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. [`.agents/skills/scene-25d-quality/SKILL.md`](../../../.agents/skills/scene-25d-quality/SKILL.md) *(for WP-4, WP-5, WP-6)*
> 6. [`.agents/skills/game-core-testing/SKILL.md`](../../../.agents/skills/game-core-testing/SKILL.md) *(whenever touching `@overbid/game-core`)*
> 7. This master plan (`docs/plans/active/48-item-expansion-master.md`) + the target WP sub-plan in `docs/plans/active/`.

> **Windows Toolchain, Secrets & Cloudflare Targets:**
> - **Python / `uv`:** If `uv` is not on default `PATH`, run `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` or call `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe` directly.
> - **Secrets:** Pipeline keys live in `tools/pipeline/.env`; Worker/Wrangler secrets live in `apps/web/.dev.vars`. Never create root `.env`/`.dev.vars` or commit any secret (`AQ\.`, `AIza`, `sk-`, `sk-lf-`).
> - **Cloudflare:** R2 bucket `overbid-assets`, public R2 base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Global Parity Matrix (9 Themes × 48 = 432 Items)

### Already at 48 (Untouched)
- `pizza-craft` — Showcase (`scene_slots`), **48** items, R2 (`themes/pizza-craft/...`)
- `car-garage` — Showcase (`scene_slots`), **48** items, R2 (`themes/car-garage/...`)
- `desert-island` — Showcase (`scene_slots`), **48** items, R2 (`themes/desert-island/...`)

### Expansion Scope (+146 New Items across 6 Themes)

| WP | Slug | Engine / Mode | Current | Added | Target | Total Traps | Asset Target | Sheets / Production |
|---|---|---|---|---|---|---|---|---|
| **WP-0** | UI Selector | Frontend Cards (`HomePage` + `LobbyPage`) | — | — | — | — | — | Shared `ThemeSelectorGrid` + minimal `2.5D` + `FlaskConical` corner pill & tooltip |
| **WP-1** | `dream-room` | Showcase (`scene_slots`) | 32 | **+16** | **48** | 5 + 1 = **6** | R2 (`themes/dream-room/...`) | 1× `4×4` DSLR sheet (`items 33–48`) |
| **WP-2** | `pirate-ship` | Showcase (`scene_slots`) | 32 | **+16** | **48** | 5 + 1 = **6** | R2 (`themes/pirate-ship/...`) | 1× `4×4` DSLR sheet (`items 33–48`) |
| **WP-3** | `zombie-crew` | Showcase (`ordered_slots`) | 30 | **+18** | **48** | 10 + 0 = **10** | R2 (`themes/zombie-crew/...`) | 2 sheets: 8 Editorial Portraits + 10 Props/Vehicles (**0** new traps) |
| **WP-4** | `breakfast-table` | Live 2.5D (`scatter`) | 16 | **+32** | **48** | 4 + 2 = **6** | `exp-assets` → **R2** | 2× `4×4` DSLR sheets (`35°–40°` pitch) + migrate existing 17 WebPs |
| **WP-5** | `lakeside-camp` | Live 2.5D (`2-zone`) | 16 | **+32** | **48** | 3 + 3 = **6** | `exp-assets` → **R2** | 2× `4×4` DSLR sheets (`22 shore + 10 lake`, `35°–40°`) + migrate existing 17 WebPs |
| **WP-6** | `cigkofte-durum` | Live 2.5D (`layered_stack` + `counter_side`) | 16 | **+32** | **48** | 4 + 2 = **6** | `exp-assets` → **R2** | 2× `4×4` DSLR sheets (`50°`) + 2 spread cutouts + 5 `drizzleStyle` + migrate existing 19 WebPs |
| **Total** | **6 Themes + UI** | **Showcase + 2.5D** | **142** | **+146** | **288** *(432 w/ existing 3)* | **Max 6** *(except `zombie-crew`)* | **All 9 on R2** | **10 sheets + 2 spread cutouts** |

---

## 2. Work-Package Index & Execution Order

Execute work packages sequentially so each increment stays verifiable, reviewable, and easy to rollback:

1. **WP-0 — Minimal 2.5D Experimental Mode Badges & Shared Grid:** [`ui-25d-mode-badges.md`](./ui-25d-mode-badges.md)
2. **WP-1 — Showcase Expansion: `dream-room` (32 → 48):** [`expand-dream-room-48.md`](./expand-dream-room-48.md)
3. **WP-2 — Showcase Expansion: `pirate-ship` (32 → 48):** [`expand-pirate-ship-48.md`](./expand-pirate-ship-48.md)
4. **WP-3 — Showcase Expansion: `zombie-crew` (30 → 48, 0 new traps):** [`expand-zombie-crew-48.md`](./expand-zombie-crew-48.md)
5. **WP-4 — 2.5D Expansion + R2 Migration: `breakfast-table` (16 → 48):** [`expand-breakfast-table-48.md`](./expand-breakfast-table-48.md)
6. **WP-5 — 2.5D Expansion + R2 Migration: `lakeside-camp` (16 → 48):** [`expand-lakeside-camp-48.md`](./expand-lakeside-camp-48.md)
7. **WP-6 — 2.5D Expansion + R2 Migration: `cigkofte-durum` (16 → 48):** [`expand-cigkofte-durum-48.md`](./expand-cigkofte-durum-48.md)

---

## 3. Cross-Cutting Architectural Standards

### 3.1 Global Slug Uniqueness Gate (All 432 Items)
No two items anywhere across the 9 themes may share a `slug`. Before seeding or committing any expansion WP, run a global uniqueness check across `tools/pipeline/output/themes.json` and the 3 `apps/web/src/client/scene25d/*Config.ts` modules:

```powershell
node -e "
const fs = require('fs');
const manifest = require('./tools/pipeline/output/themes.json');
const seen = new Map();
const dupes = [];
for (const t of manifest.themes) {
  for (const it of t.items) {
    if (seen.has(it.slug)) dupes.push([it.slug, seen.get(it.slug), t.slug]);
    seen.set(it.slug, t.slug);
  }
}
for (const file of ['breakfastConfig.ts', 'lakesideCampConfig.ts', 'cigkofteConfig.ts']) {
  const src = fs.readFileSync('apps/web/src/client/scene25d/' + file, 'utf8');
  for (const m of src.matchAll(/slug:\s*\"([a-z0-9-]+)\"/g)) {
    const slug = m[1];
    if (seen.has(slug)) dupes.push([slug, seen.get(slug), file]);
    seen.set(slug, file);
  }
}
console.log({ uniqueSlugs: seen.size, dupes });
if (dupes.length) process.exit(1);
"
```

### 3.2 Trap Balance Rule
- Every theme in this expansion (`dream-room`, `pirate-ship`, `breakfast-table`, `lakeside-camp`, `cigkofte-durum`) caps total traps at **at most 6** (`trap_score >= 65`).
- `zombie-crew` already contains 10 traps out of 30 items and adds **strictly 0 new traps** (all 18 additions are capable crew, bunker systems, or vehicles).

### 3.3 2.5D Asset Migration (`apps/web/public/exp-assets/` → Cloudflare R2)
Previously, the 3 Live 2.5D themes lived under `apps/web/public/exp-assets/themes/<slug>/` while experimental. Each 2.5D expansion (WP-4, WP-5, WP-6) migrates its theme atomically onto the unified R2 pipeline (`themes/<slug>/...`):
1. Mirror existing + new processed WebPs into gitignored `tools/pipeline/raw_assets/r2/themes/<slug>/` (`bg.webp`, `items/<slug>.webp`, plus `*-spread.webp` for `cigkofte-durum`).
2. Upload all `.webp` files in parallel (`--content-type image/webp --remote`) to R2 bucket `overbid-assets` at `themes/<slug>/...`.
3. Verify HTTP `200 OK` and `Access-Control-Allow-Origin` CORS headers on `bg.webp` and sample item `.webp`s via `curl.exe -sI -H "Origin: https://example.com" ...`.
4. Update `BG_KEY` / `r2Key` / `sceneR2Key` in `tools/pipeline/scripts/build_exp_*.py`, generated `apps/web/src/client/scene25d/*Config.ts`, `apps/web/drizzle/seed_exp_*.sql`, and `apps/web/src/client/lib/fallbackThemes.ts` from `exp-assets/themes/<slug>/...` to `themes/<slug>/...`.
5. Note `apps/web/src/client/lib/assetUrl.ts` already routes any `themes/...` key to `${ASSETS_BASE}/themes/...` with `crossOrigin="anonymous"`.
6. Delete `apps/web/public/exp-assets/themes/<slug>/` only after remote R2 CORS + local D1 seed + local browser `<canvas>` PNG export (`canvas.toBlob()`, untainted) pass. Once WP-6 finishes, remove `apps/web/public/exp-assets/` completely and verify `assetUrl.ts` only retains clean path routing.

### 3.4 Mandatory Pipeline & 2.5D Quality Gates
- **Visual Production (`.agents/skills/theme-asset-production/SKILL.md`):**
  - Stage 1: Bilingual `tr` / `en` copy, exciting roster (no boring filler), `models.py` validator pass (`overbid-pipeline validate`).
  - Stage 2–3: Canon EOS R5 85mm f/8 flat softbox `#888C94` contact sheets, zero text/logos, zero floor shadows/grid bleed; inspect every sheet via `read_file` before slicing.
  - Stage 4: Memory-safe BiRefNet (`enable_mem_pattern = False`, `enable_cpu_mem_arena = False`) + `rescue_thin_wire_cell` on eroded wires/glass/antennas/frames.
  - Stage 5: `#141821` dark-background composite audit (`tools/pipeline/raw_assets/test_birefnet/<theme>_expand48_dark_audit.png`) inspected via `read_file`, plus completeness/size (`<= 60 KB` item, `<= 280 KB` bg)/alpha (`>= 8%`) scan.
  - Stage 6: Parallel R2 upload + CORS check + idempotent D1 seed (`wrangler d1 execute ... --local` & `--remote`, never `migrations apply`).
- **2.5D Quality Gate (`.agents/skills/scene-25d-quality/SKILL.md`):**
  - Measure real `naturalWidth`, `naturalHeight`, `aspectRatio`, `baselineY` (`0.80–0.99`), `footprintWidthRatio`, and calibrated `realSizeCm` for every item.
  - Keep `waterSurface` props (`lakeside-camp` `lake_water`) level at the waterline with zero dangling oars/ropes below the keel.
  - Keep `layered_stack` bands (`cigkofte-durum`: `base_bed < core < topping < sauce`) strict and Safari-safe (`octx.shadowBlur`, zero `ctx.filter`).
  - Update `apps/web/test/sceneQualityGate.test.ts` to sweep **250 seeded `1..6` combinations per registered 2.5D theme** (ensuring all 48 items per theme receive coverage) with `0` violations.

---

## 4. Approval, Verification & Archive Checklist

### Full Verification Suite (Run After Each WP & Before Final Release)
```powershell
pnpm biome check .
pnpm typecheck
pnpm --filter @overbid/game-core test
pnpm --filter @overbid/web test
pnpm --filter @overbid/web build
& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run pytest -m "not live_llm"
```

### Remote D1 Parity Verification (After All 6 Theme WPs)
```powershell
pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --command="SELECT slug, (SELECT COUNT(*) FROM items WHERE theme_id = themes.id) AS item_count FROM themes ORDER BY slug;" --remote
# Expected:
# breakfast-table = 48
# car-garage      = 48
# cigkofte-durum  = 48
# desert-island   = 48
# dream-room      = 48
# lakeside-camp   = 48
# pirate-ship     = 48
# pizza-craft     = 48
# zombie-crew     = 48
```

### Release & Plan Hygiene
1. Never run `wrangler deploy` or `git push` before presenting test, CORS, D1 row count, and browser screenshot outputs and obtaining explicit user sign-off.
2. Archive each completed sub-plan from `docs/plans/active/` → `docs/plans/archive/` upon completion; archive this master plan once all 7 WPs ship.
3. Update `docs/NOW.md` (`< 60 lines`, `< 5 KB`) after each milestone.
