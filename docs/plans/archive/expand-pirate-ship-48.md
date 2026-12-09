# Work Package 2 — Expand `pirate-ship` to 48 Items (+16 Items)

- **Status:** Active — Ready for Execution
- **Milestone Target:** Expand Showcase theme `pirate-ship` (*Korsan Kalyonu Güvertesi / Pirate Galleon Deck*) from `32 → 48` items via 1 new `4×4` DSLR studio contact sheet, R2 upload, and idempotent D1 seed.
- **Depends On:** Existing `pirate-ship` manifest & backdrop (`themes/pirate-ship/bg.webp`, untouched).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 5. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 6. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 7. This sub-plan (`docs/plans/active/expand-pirate-ship-48.md`)

> **Windows Toolchain & Cloudflare Notes:**
> - Run Python tools with `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` (or `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe`).
> - Targets: R2 bucket `overbid-assets`, public base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Locked Theme Identity, Quotas & Trap Cap

- **`id`:** `"theme-pirate-ship"` · **`slug`:** `"pirate-ship"` · **`layout_mode`:** `"scene_slots"`
- **`bg_r2_key`:** `"themes/pirate-ship/bg.webp"` *(already in R2; do NOT regenerate)*
- **Existing `slot_key` taxonomy (keep consistent):** `floor_center`, `floor_left`, `floor_right`, `wall_left`, `wall_right`, `corner_right`, `ceiling`, `desk_top` (`scene_x + scene_w <= 100`, `scene_w >= 10`, `z_index` `1–40`).
- **Count & Tier Totals (32 existing + 16 new = 48):**
  - Existing: 11 Star (`>= 70`), 16 Mid (`31–69`), 5 Traps (`trap_score >= 65`).
  - Added (+16): 8 Star (`83–92`), 7 Mid (`52–67`), **1 Trap** (`16 / 84`).
  - **Final 48 Totals:** 19 Star (`>= 8`), 23 Mid (`>= 12`), 6 Cheap/Trap (`>= 5`), **6 Traps max** (`<= 6` rule satisfied).
- **Zero Slug Collisions:** All 16 slugs below are verified unique against all existing & planned items across the 9 themes.
- **DSLR Studio Standard (`#888C94`):** Authentic weathered timber, hammered brass/bronze patina, cut crystal, aged silk/velvet — ZERO CGI gloss, ZERO readable words/labels on banners, kegs, or decanters.

---

## 2. Complete 16-Item Addition Roster (Single `4×4` Sheet, Items 33–48)

| # | Slug | TR / EN Name | Slot | Val / Trap | Synergy / Anti-Synergy | Canon R5 85mm f/8 Studio Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|---|
| 33 | `ornate-pipe-organ-console` | Altın İşlemeli Kaptan Borulu Orgu / Gilded Captain's Pipe Organ | `wall_left` | 91 / 0 | `music,luxury,gold` / `trap` | Ornate carved dark mahogany and gilded brass nautical pipe organ with tarnished organ pipes and ivory-style keys |
| 34 | `swordfish-bone-ship-chandelier` | Kılıçbalığı İskeleti Avize / Swordfish-Bone Ship Chandelier | `ceiling` | 84 / 5 | `bone,light,monster` / `trap` | Dramatic ceiling chandelier crafted from curved bleached swordfish bills, brass rings, and six warm wax taper candles suspended by iron chains *(watch-list: thin chains)* |
| 35 | `ruby-eyed-golden-skull-idol` | Yakut Gözlü Altın Kuru Kafa İdolü / Ruby-Eyed Golden Skull Idol | `desk_top` | 89 / 5 | `gold,treasure,cursed` / `trap` | Heavy hammered ancient gold Aztec-style skull idol inset with two glowing deep-crimson faceted ruby eyes resting on a carved stone plinth |
| 36 | `spanish-silver-bullion-chest` | İspanyol Gümüş Külçe Sandığı / Spanish Silver Bullion Chest | `floor_center` | 92 / 0 | `treasure,heavy,luxury` / `trap` | Iron-banded weathered oak chest open wide revealing stacked tarnished silver bullion bars and stamped pieces-of-eight coins |
| 37 | `vintage-brass-diving-suit` | Antika Bakır Dalgıç Zırhı Standı / Vintage Copper Deep-Sea Diving Suit | `corner_right` | 86 / 0 | `brass,heavy,deepsea` / `trap` | Full standing 19th-century riveted copper-and-brass Mark-V diving helmet with barred glass faceplate, canvas suit, and lead boots on a wooden stand *(watch-list: helmet bars)* |
| 38 | `dragon-mouth-bronze-mortar` | Ejderha Ağızlı Bronz Havan Topu / Dragon-Mouth Bronze Deck Mortar | `floor_right` | 88 / 5 | `weapon,bronze,heavy` / `trap` | Short heavy cast-bronze swivel deck mortar sculpted with a roaring dragon-mouth muzzle mounted on a bolted oak carriage |
| 39 | `celestial-brass-orrery` | Pirinç Gök Küresi / Gezegen Modeli / Brass Celestial Navigation Orrery | `desk_top` | 83 / 0 | `brass,navigation,precision` / `trap` | Intricate geared brass mechanical solar system orrery with concentric orbital rings and tiny painted ivory/jade spheres on a turned walnut base *(watch-list: thin rings)* |
| 40 | `coral-encrusted-trident` | Mercan İşlemeli Altın Üç Dişli Mızrak / Coral-Encrusted Golden Trident | `wall_right` | 85 / 0 | `weapon,gold,monster` / `trap` | Tall antique gilded sea-king's three-pronged trident wrapped organically in red sea coral and barnacles *(watch-list: thin prongs)* |
| 41 | `crystal-rum-decanter-set` | Kristal Rom Karafı & Kadeh Seti / Cut-Crystal Rum Decanter Set | `desk_top` | 64 / 0 | `drink,luxury,glass` / `trap` | Heavy square cut-crystal ship's decanter filled with amber rum beside two matching crystal tumblers on an octagonal brass tray *(watch-list: clear crystal)* |
| 42 | `giant-brass-ship-hourglass` | Dev Pirinç Gemi Kum Saati / Giant Brass Marine Hourglass | `desk_top` | 60 / 0 | `brass,navigation,classic` / `trap` | Tall turned-brass ship's hourglass framed by four twisted brass pillars enclosing clear glass bulbs and fine golden sand *(watch-list: glass & pillars)* |
| 43 | `embroidered-jolly-roger-banner` | Siyah İpek İşlemeli Jolly Roger Sancağı / Embroidered Silk Jolly Roger Banner | `wall_left` | 58 / 0 | `fabric,classic,art` / `trap` | Weathered black raw-silk pirate wall pennant embroidered in silver thread with a skull-and-cutlasses emblem hung from a wooden crossbar (ZERO text) |
| 44 | `galleon-in-glass-bottle` | Cam Şişe İçinde Altın Kalyon / Golden Galleon in Glass Bottle | `desk_top` | 66 / 0 | `art,glass,classic` / `trap` | Cork-stoppered clear hand-blown glass bottle resting horizontally on a miniature walnut cradle containing a rigged wooden-and-gold model galleon *(watch-list: clear glass)* |
| 45 | `chained-iron-stern-lantern` | Demir Zincirli Kıç Feneri / Chained Wrought-Iron Stern Lantern | `ceiling` | 62 / 0 | `light,iron,classic` / `trap` | Hexagonal wrought-iron ship's stern lantern with beveled glass panes hanging cleanly from a short forged iron chain *(watch-list: chain & glass)* |
| 46 | `admiral-velvet-coat-stand` | Kadife Amiral Paltosu & Şapka Standı / Velvet Admiral Coat & Tricorn Stand | `floor_left` | 67 / 0 | `luxury,classic,fabric` / `trap` | Turned mahogany coat stand displaying a deep-crimson velvet captain's frock coat trimmed in gold braid topped with a feathered black tricorn hat |
| 47 | `weathered-sailor-accordion` | Denizci Akordeonu / Weathered Brass-Trim Sailor Accordion | `floor_left` | 52 / 5 | `music,wood,party` / `trap` | Compact salt-weathered walnut-and-brass sailor concertina accordion with aged ivory buttons and dark pleated bellows *(watch-list: strap loops)* |
| 48 | `bone-dry-empty-rum-keg` | Tek Damla Kalmamış Boş Rom Fıçısı / Bone-Dry Cracked Empty Rum Keg | `floor_right` | 16 / 84 | `trap,useless,wooden` / `drink,party` | Split open bone-dry oak rum barrel with popped rusted iron hoops, missing staves, dusty cobwebs, and an upside-down dry tin mug inside (ZERO words) |

---

## 3. Execution Stages (Stages 1–7)

### Stage 1 — Append 16 Items to Manifest (`tools/pipeline/output/themes.json`)
1. Append items `33–48` to `pirate-ship` with natural bilingual `desc` and `bot_lines` and `r2_key: "themes/pirate-ship/items/<slug>.webp"`.
2. Validate & format:
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline validate output/themes.json
   pnpm biome check --write tools/pipeline/output/themes.json
   ```

### Stage 2 — Single `4×4` Studio Contact Sheet (`#888C94`)
1. Generate the 16-item `4×4` sheet via `image-generator` using the `#888C94` template (`references/prompt-templates.md`).
2. Enforce **ZERO text/letters** on `embroidered-jolly-roger-banner`, `bone-dry-empty-rum-keg`, and `crystal-rum-decanter-set`; **ZERO floor shadows**; clean `#888C94` visibility inside `celestial-brass-orrery` rings, `swordfish-bone-ship-chandelier` chains, `giant-brass-ship-hourglass` pillars, and `vintage-brass-diving-suit` helmet bars.
3. Visually inspect the sheet via `read_file` before slicing.

### Stage 3 — Memory-Safe BiRefNet Slicing & Thin-Object Rescue
1. Slice into `tools/pipeline/raw_assets/r2/themes/pirate-ship/items/` via `slice_grid_sheet(..., rows=4, cols=4, use_rembg=True)`.
2. Inspect and run `rescue_thin_wire_cell` on thin/glass cells: `swordfish-bone-ship-chandelier`, `vintage-brass-diving-suit`, `celestial-brass-orrery`, `coral-encrusted-trident`, `crystal-rum-decanter-set`, `giant-brass-ship-hourglass`, `galleon-in-glass-bottle`, `chained-iron-stern-lantern`.

### Stage 4 — Mandatory `#141821` Dark-Background Audit & Sparsity Scan
1. Render `tools/pipeline/raw_assets/test_birefnet/pirate-ship_expand48_dark_audit.png` across all 16 new items and inspect via `read_file`.
2. Verify all 16 WebPs exist, `<= 60 KB` each, `>= 40×40` dimensions, and `>= 8%` alpha fill ratio.

### Stage 5 — Parallel R2 Upload, CORS Check & Idempotent D1 Seed
1. Upload all 16 new WebPs (`--content-type image/webp --remote`) to `overbid-assets` at `themes/pirate-ship/items/<slug>.webp`.
2. Verify CORS + HTTP 200 on sample items:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/pirate-ship/items/spanish-silver-bullion-chest.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/pirate-ship/items/celestial-brass-orrery.webp
   ```
3. Export & apply `apps/web/drizzle/seed_mvp_themes.sql` locally and remotely, then verify `pirate-ship = 48`:
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline export-seed --in-json output/themes.json --out-sql ../../apps/web/drizzle/seed_mvp_themes.sql
   $env:NO_D1_WARNING="true"
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --local
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --remote
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --command="SELECT slug, (SELECT COUNT(*) FROM items WHERE theme_id = themes.id) AS item_count FROM themes WHERE slug='pirate-ship';" --remote
   ```

### Stage 6 — Verification & Approval Gate
Run full suite (`biome check`, `typecheck`, `game-core test`, `web test`, `web build`, `pytest -m "not live_llm"`), global slug uniqueness check, and local browser visual spot-check (`canvas.toBlob()` untainted). Stop for user sign-off before `wrangler deploy` or `git push`.

### Stage 7 — Archive & Atomic Commits
Move `docs/plans/active/expand-pirate-ship-48.md` → `docs/plans/archive/expand-pirate-ship-48.md`, update `docs/NOW.md`, and commit atomically.

---

## 4. Pitfalls & Re-plan Triggers
- **Clear glass & thin brass erosion:** `crystal-rum-decanter-set`, `galleon-in-glass-bottle`, `giant-brass-ship-hourglass`, and `celestial-brass-orrery` have delicate glass reflections and thin brass rings — inspect closely on `#141821` and apply `rescue_thin_wire_cell` whenever `alpha_matting` clips glass edges or orbital rings.
- **Re-plan if:** Any item duplicates an existing slug or `themes.json` fails validation.
