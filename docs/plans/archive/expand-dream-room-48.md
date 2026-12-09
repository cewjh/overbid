# Work Package 1 — Expand `dream-room` to 48 Items (+16 Items)

- **Status:** Active — Ready for Execution
- **Milestone Target:** Expand Showcase theme `dream-room` (*İkonik Lüks Çatı Katı / Iconic Luxury Dream Loft*) from `32 → 48` items via 1 new `4×4` DSLR studio contact sheet, R2 upload, and idempotent D1 seed.
- **Depends On:** Existing `dream-room` manifest & backdrop (`themes/dream-room/bg.webp`, untouched).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 5. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 6. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 7. This sub-plan (`docs/plans/active/expand-dream-room-48.md`)

> **Windows Toolchain & Cloudflare Notes:**
> - Run Python tools with `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` (or `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe`).
> - Targets: R2 bucket `overbid-assets`, public base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Locked Theme Identity, Quotas & Trap Cap

- **`id`:** `"theme-dream-room"` · **`slug`:** `"dream-room"` · **`layout_mode`:** `"scene_slots"`
- **`bg_r2_key`:** `"themes/dream-room/bg.webp"` *(already in R2; do NOT regenerate)*
- **Existing `slot_key` taxonomy (keep consistent):** `floor_center`, `wall_left`, `wall_right`, `corner_left`, `corner_right`, `ceiling`, `desk_top` (`scene_x + scene_w <= 100`, `scene_w >= 10`, `z_index` `1–40`).
- **Count & Tier Totals (32 existing + 16 new = 48):**
  - Existing: 15 Star (`>= 70`), 12 Mid (`31–69`), 5 Traps (`trap_score >= 65`).
  - Added (+16): 8 Star (`78–92`), 7 Mid (`54–68`), **1 Trap** (`16 / 86`).
  - **Final 48 Totals:** 23 Star (`>= 8`), 19 Mid (`>= 12`), 6 Cheap/Trap (`>= 5`), **6 Traps max** (`<= 6` rule satisfied).
- **Zero Slug Collisions:** All 16 slugs below are verified unique against all 286 existing items and all planned items across the 9 themes.
- **DSLR Studio Standard (`#888C94`):** Canon EOS R5 85mm f/8 flat softbox lighting, ZERO cast floor shadows, ZERO brand logos or readable text on wine labels, sneaker boxes, vinyl sleeves, or treadmill consoles.

---

## 2. Complete 16-Item Addition Roster (Single `4×4` Sheet, Items 33–48)

| # | Slug | TR / EN Name | Slot | Val / Trap | Synergy / Anti-Synergy | Canon R5 85mm f/8 Studio Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|---|
| 33 | `white-grand-piano` | Beyaz Kuyruklu Piyano / Glossy White Baby Grand Piano | `floor_center` | 92 / 0 | `luxury,music,art` / `trap` | Glossy pearl-white lacquered baby grand piano with open lid showing brass strings and matching white leather bench |
| 34 | `glass-wine-cellar-cabinet` | Cam Duvarlı Şarap Mahzeni Dolabı / Glass-Front Wine Cellar Cabinet | `wall_right` | 86 / 0 | `luxury,bar,drinks` / `trap` | Brushed dark walnut and tempered glass tall wine refrigerator glowing subtly inside with racked dark unlabeled wine bottles *(watch-list: clear glass)* |
| 35 | `zero-gravity-massage-pod` | Sıfır Yerçekimi Masaj Kapsülü / Zero-Gravity Luxury Massage Pod | `corner_right` | 84 / 0 | `comfort,tech,luxury` / `trap` | Sleek champagne-gold and cream leather futuristic zero-gravity massage capsule recliner at 3/4 angle |
| 36 | `marble-indoor-waterfall-wall` | Mermer İç Mekan Şelale Duvarı / Marble Indoor Waterfall Wall | `wall_left` | 88 / 0 | `water,luxury,chill` / `trap` | Vertical slab of dark veined Nero Marquina marble framed in brushed brass with thin cascading sheet of clear water into a stone basin |
| 37 | `mini-bowling-alley-console` | Mini Bowling Şeridi Konsolu / Private Mini Bowling Lane Console | `floor_center` | 82 / 0 | `game,party,retro` / `trap` | Compact polished maple-wood tabletop mini bowling lane console with ten white pins and two glossy marbled bowling balls |
| 38 | `gilded-renaissance-mural` | Altın Çerçeveli Dev Rönesans Tablosu / Gilded Renaissance Oil Painting | `wall_left` | 78 / 0 | `art,historic,luxury` / `trap` | Ornate hand-carved gold-leaf baroque frame enclosing a rich classical landscape and dramatic cloud oil painting on canvas |
| 39 | `japanese-koi-floor-table` | Japon Koi Balıklı Cam Sehpa / Glass-Top Indoor Koi Coffee Table | `floor_center` | 85 / 0 | `water,exotic,luxury` / `trap` | Low walnut-framed tempered glass coffee table enclosing a clear illuminated mini pond with two bright orange-white koi fish and river pebbles *(watch-list: clear glass)* |
| 40 | `gold-plated-drum-kit` | Altın Kaplama Akustik Bateri Seti / Gold-Plated Acoustic Drum Kit | `floor_center` | 83 / 5 | `music,party,gold` / `trap` | Compact 5-piece metallic champagne-gold acoustic drum kit with brass cymbals on slim chrome stands and black drum throne *(watch-list: cymbal stands)* |
| 41 | `retro-crimson-cocktail-cart` | Retro Kırmızı Kokteyl Servis Arabası / Retro Crimson Bar Cart | `corner_left` | 66 / 0 | `retro,bar,drinks` / `trap` | Mid-century crimson enamel and brushed brass rolling bar cart holding a crystal shaker, ice bucket, and cut-glass tumblers *(watch-list: thin brass rails & wheels)* |
| 42 | `audiophile-vinyl-turntable-tower` | Hi-Fi Pikap & Plak Kulesi / Audiophile Vinyl Turntable Tower | `corner_left` | 68 / 0 | `music,retro,vintage` / `trap` | Walnut-plinth belt-drive vinyl turntable with brass tonearm stacked atop a neat walnut cabinet filled with colorful unbranded vinyl record spines |
| 43 | `faux-polar-bear-loft-rug` | Peluş Dev Kutup Ayısı Postu Halısı / Plush Faux Polar Bear Loft Rug | `floor_center` | 54 / 10 | `comfort,funny,chill` / `trap` | Plush snow-white sculpted faux-fur polar bear silhouette area rug photographed cleanly at 3/4 isometric angle *(watch-list: pale cream edge)* |
| 44 | `illuminated-moss-terrarium-wall` | Işıklı Yosun Teraryum Duvarı / Illuminated Living Moss Terrarium Wall | `wall_right` | 64 / 0 | `plant,modern,art` / `trap` | Brushed bronze hexagonal wall frame filled with lush emerald preserved moss, ferns, and warm recessed perimeter strip light |
| 45 | `brass-observatory-telescope` | Pirinç Gözlem Teleskobu / Brass Tripod Observatory Telescope | `corner_right` | 62 / 0 | `vintage,optic,luxury` / `trap` | Polished antique brass refractor telescope mounted on a tall mahogany tripod with brass leg braces *(watch-list: tripod legs)* |
| 46 | `onyx-marble-chess-table` | Oniks Mermer Satranç Masası / Onyx Marble Chess Table | `desk_top` | 58 / 0 | `game,luxury,vintage` / `trap` | Translucent honey-and-cream onyx marble square pedestal chess table set with carved onyx and obsidian chess pieces |
| 47 | `illuminated-sneaker-vault` | Işıklı Sınırlı Üretim Sneaker Vitrini / Illuminated Collector Sneaker Vault | `wall_right` | 65 / 5 | `modern,luxury,neon` / `trap` | 2×2 stack of clear acrylic LED-lit sneaker display cubes holding four vibrant unbranded high-top leather sneakers *(watch-list: clear acrylic)* |
| 48 | `laundry-piled-broken-treadmill` | Çamaşır Yığılı Bozuk Koşu Bandı / Laundry-Piled Broken Treadmill | `corner_right` | 16 / 86 | `trap,chaos,junk` / `luxury,sport` | Dusty charcoal folding treadmill with a snapped belt, crooked console, and a messy heap of wrinkled socks and clothes draped over both handlebars *(watch-list: handrail loops)* |

---

## 3. Execution Stages (Stages 1–7)

### Stage 1 — Append 16 Items to Manifest (`tools/pipeline/output/themes.json`)
1. Append items `33–48` to `dream-room` with natural bilingual `desc` and `bot_lines` (`onWin`, `onOverpay`, `onPass`) and `r2_key: "themes/dream-room/items/<slug>.webp"`.
2. Validate & format:
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline validate output/themes.json
   pnpm biome check --write tools/pipeline/output/themes.json
   ```

### Stage 2 — Single `4×4` Studio Contact Sheet (`#888C94`)
1. Generate the 16-item `4×4` sheet via `image-generator` using the `#888C94` prompt template in `.agents/skills/theme-asset-production/references/prompt-templates.md`.
2. Enforce **ZERO readable text/logos** on wine bottles, vinyl sleeves, sneaker heels, and treadmill console; **ZERO cast floor shadows**; clean `#888C94` interior openings inside `gold-plated-drum-kit` stands, `retro-crimson-cocktail-cart` rails, `brass-observatory-telescope` tripod, and `laundry-piled-broken-treadmill` rails.
3. Inspect the generated contact sheet via `read_file` before slicing; regenerate if any cell clips, contains text, or shows CGI gloss.

### Stage 3 — Memory-Safe BiRefNet Slicing & Thin-Object Rescue
1. Slice into `tools/pipeline/raw_assets/r2/themes/dream-room/items/` via `overbid_pipeline.process_assets.slice_grid_sheet(..., rows=4, cols=4, use_rembg=True)`.
2. Inspect and run `rescue_thin_wire_cell` on eroded thin structures / clear glass: `glass-wine-cellar-cabinet`, `japanese-koi-floor-table`, `gold-plated-drum-kit`, `retro-crimson-cocktail-cart`, `brass-observatory-telescope`, `illuminated-sneaker-vault`, `laundry-piled-broken-treadmill`.

### Stage 4 — Mandatory `#141821` Dark-Background Audit & Sparsity Scan
1. Render `tools/pipeline/raw_assets/test_birefnet/dream-room_expand48_dark_audit.png` compositing all 16 new items onto `#141821` and inspect via `read_file` (verify white piano & polar bear rug edges, clear glass cabinets/table, thin stands/rails).
2. Verify all 16 WebPs exist, `<= 60 KB` each, `>= 40×40` dimensions, and `>= 8%` alpha fill ratio.

### Stage 5 — Parallel R2 Upload, CORS Check & Idempotent D1 Seed
1. Upload the 16 new WebPs in parallel (`--content-type image/webp --remote`) to `overbid-assets` at `themes/dream-room/items/<slug>.webp`.
2. Verify CORS + HTTP 200 on sample items:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/dream-room/items/white-grand-piano.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/dream-room/items/laundry-piled-broken-treadmill.webp
   ```
3. Export & apply `apps/web/drizzle/seed_mvp_themes.sql` locally and remotely:
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline export-seed --in-json output/themes.json --out-sql ../../apps/web/drizzle/seed_mvp_themes.sql
   $env:NO_D1_WARNING="true"
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --local
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --remote
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --command="SELECT slug, (SELECT COUNT(*) FROM items WHERE theme_id = themes.id) AS item_count FROM themes WHERE slug='dream-room';" --remote
   # Expected: dream-room = 48
   ```

### Stage 6 — Verification & Approval Gate
```powershell
pnpm biome check .
pnpm typecheck
pnpm --filter @overbid/game-core test
pnpm --filter @overbid/web test
pnpm --filter @overbid/web build
& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run pytest -m "not live_llm"
```
Verify global slug uniqueness across all themes, visually spot-check `dream-room` showcase/auction card in local browser (`canvas.toBlob()` untainted), then stop for explicit user sign-off before `wrangler deploy` or `git push`.

### Stage 7 — Archive & Atomic Commits
1. Move `docs/plans/active/expand-dream-room-48.md` → `docs/plans/archive/expand-dream-room-48.md` and update `docs/NOW.md`.
2. Commit `themes.json` + `seed_mvp_themes.sql` + archived doc cleanly (zero `raw_assets/` or secrets).

---

## 4. Pitfalls & Re-plan Triggers
- **Pale white subjects blending into `#888C94`:** `white-grand-piano` and `faux-polar-bear-loft-rug` need warm studio contrast/rim separation so BiRefNet preserves crisp silhouettes without haloing.
- **Clear glass transparency:** `glass-wine-cellar-cabinet`, `japanese-koi-floor-table`, and `illuminated-sneaker-vault` can lose translucent panes if over-eroded — rescue with `alpha_matting=False` if glass disappears.
- **Re-plan if:** Any item duplicates an existing slug or `themes.json` fails `models.py` tier quotas.
