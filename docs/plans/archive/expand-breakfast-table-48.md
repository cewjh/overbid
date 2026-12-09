# Work Package 4 — Expand 2.5D `breakfast-table` to 48 Items (+32) & Migrate to R2

- **Status:** Active — Ready for Execution
- **Milestone Target:** Expand Live 2.5D `scatter` theme `breakfast-table` (*Serpme Kahvaltı Sofrası / Turkish Breakfast Feast*) from `16 → 48` items via 2 new `4×4` DSLR sheets (`35°–40°` pitch), calibrate `realSizeCm` / `baselineY` / `aspectRatio` in `breakfastConfig.ts`, migrate all 49 WebPs (`bg.webp` + 48 items) from `apps/web/public/exp-assets/` to Cloudflare R2 (`themes/breakfast-table/...`), and pass the expanded `sceneQualityGate.test.ts` sweep.
- **Depends On:** Existing `breakfast-table` backdrop & 16 items, [`tools/pipeline/scripts/build_exp_breakfast.py`](../../../tools/pipeline/scripts/build_exp_breakfast.py), [`apps/web/src/client/scene25d/breakfastConfig.ts`](../../../apps/web/src/client/scene25d/breakfastConfig.ts).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md) & [`references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. [`.agents/skills/scene-25d-quality/SKILL.md`](../../../.agents/skills/scene-25d-quality/SKILL.md)
> 6. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 7. This sub-plan (`docs/plans/active/expand-breakfast-table-48.md`)

---

## 1. Locked Camera, Physical Scale & Trap Cap

- **`id`:** `"theme-breakfast-table"` · **`slug`:** `"breakfast-table"` · **`layout_mode`:** `"scene_slots"`
- **2.5D Surface:** Single `tabletop` scatter zone (`TABLETOP_SURFACE`, `referenceSizeCm: 22`, `farScale: 0.88`, `nearScale: 1.03`, `baseItemWidthRatio: 0.235`). Keep existing `bg.webp` untouched.
- **Locked Camera Pitch:** Every new item MUST match the existing `35°–40°` elevated front-3/4 DSLR tabletop angle (upper-left soft daylight, ZERO cast floor shadows, seamless `#888C94` backdrop, ZERO text/logos).
- **Count & Trap Totals (16 existing + 32 new = 48):**
  - Existing: 16 items (including 4 traps: `burnt-single-toast`, `lukewarm-paper-cup-tea`, `empty-olive-pit-dish`, `single-plastic-jam-packet`).
  - Added (+32): 30 quality items + **2 Traps** (`stale-rock-hard-bread-heel`, `melted-hotel-butter-foil`).
  - **Final 48 Totals:** 42 quality items + **6 Traps max** (`<= 6` rule satisfied).
- **Zero Slug Collisions:** All 32 new slugs are verified unique across all 9 themes.
- **Scale Calibration Note (`SCALE_INVERSION` rule):** `sceneQuality.ts` checks that within `tabletop`, if `A.realSizeCm >= B.realSizeCm * 1.12`, then `visualMaxDim(A) >= visualMaxDim(B) * 0.96`. Keep `realSizeCm` accurate (`10 cm` butter foil up to `34 cm` antique samovar) and tune `physicalScale` cleanly alongside measured `naturalWidth`/`naturalHeight`.

---

## 2. Complete 32-Item Addition Roster (2× `4×4` Sheets, Items 17–48)

### Sheet 2 — Hot Pans, Skillets & Fresh Pastries (Items 17–32)

| # | Slug | TR / EN Name | Height | Size (cm) | Val / Trap | Synergy / Anti-Synergy | `35°–40°` DSLR Studio Cutout Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|---|---|
| 17 | `copper-pan-kuymak` | Bakır Tavada Trabzon Kuymak / Copper Pan Melted Kuymak | `low` | 24 | 90 / 0 | `hot_pan,dairy,classic` / `trap,cold` | Hammered two-handle copper sahan skillet brimming with bubbling golden-amber cornmeal and stretched melted Trabzon butter cheese |
| 18 | `pastirma-fried-eggs-pan` | Pastırmalı Sahanda Yumurta / Pastirma & Fried Eggs Copper Pan | `low` | 24 | 88 / 0 | `hot_pan,savory,classic` / `trap,sweet` | Sizzling copper pan holding cured spiced crimson pastirma slices curled under two glossy sunny-side-up fried eggs |
| 19 | `crispy-breakfast-fries-bowl` | Çıtır Parmak Patates Kasesi / Crispy Golden Breakfast Fries Bowl | `low` | 20 | 64 / 0 | `hot,street,savory` / `trap` | Rustic glazed ceramic shallow bowl heaped with crispy golden thick-cut breakfast french fries dusted with dried oregano |
| 20 | `grilled-halloumi-skillet` | Izgara Hellim & Çeri Sahanı / Grilled Halloumi & Cherry Tomato Skillet | `low` | 22 | 76 / 0 | `hot_pan,dairy,savory` / `trap` | Small cast-iron skillet holding char-striped golden grilled halloumi slices beside blistered red cherry tomatoes and thyme |
| 21 | `butter-sauteed-mushrooms-pan` | Tereyağlı Mantar Sote Sahanı / Butter-Sauteed Garlic Mushrooms Pan | `low` | 21 | 72 / 0 | `hot_pan,savory,fresh` / `trap` | Dark cast-iron pan filled with glossy browned quartered button mushrooms, parsley flecks, and bubbling herb butter |
| 22 | `spiced-tomato-sausage-pan` | Salçalı Sosis Tava / Spiced Tomato Skillet Sausages | `low` | 22 | 66 / 0 | `hot_pan,savory,street` / `trap` | Small ceramic skillet of scored cocktail beef sausages glazed in rich red tomato-pepper paste sauce |
| 23 | `turkish-cilbir-egg-bowl` | Sarımsaklı Yoğurtlu Çılbır Kasesi / Poached Eggs Cilbir Bowl | `low` | 19 | 82 / 0 | `dairy,hot,classic` / `trap` | Wide stoneware bowl of velvety strained yogurt topped with two poached eggs and drizzled Aleppo pepper brown butter |
| 24 | `charred-pepper-eggplant-plate` | Közlenmiş Kapya & Patlıcan Tabağı / Charred Red Pepper & Eggplant Plate | `low` | 21 | 62 / 0 | `savory,fresh,classic` / `trap` | Oval handmade ceramic side plate arranged with glossy olive-oil roasted red kapya pepper strips and smoky eggplant ribbons |
| 25 | `griddle-cheese-gozleme-plate` | Peynirli Sac Gözlemesi / Griddle-Baked Cheese Gozleme Plate | `low` | 25 | 84 / 0 | `pastry,dairy,classic` / `trap` | Oblong rustic ceramic plate stacked with blistered golden butter-brushed folded cheese & parsley sac gozleme triangles |
| 26 | `crispy-sigara-boregi-plate` | Çıtır Sigara Böreği Tabağı / Crispy Rolled Cheese Borek Plate | `low` | 21 | 78 / 0 | `pastry,savory,tea` / `trap` | Crisp cream stoneware plate piled with golden-brown cigar-shaped fried phyllo feta cheese rolls |
| 27 | `pistachio-warm-katmer-plate` | Fıstıklı Sıcak Katmer / Warm Pistachio Clotted-Cream Katmer | `low` | 24 | 89 / 0 | `pastry,sweet,dairy` / `trap` | Flaky square golden-baked Gaziantep katmer folded pastry dusted generously with vibrant crushed green pistachios on ceramic plate |
| 28 | `warm-acma-croissant-basket` | Sıcak Açma & Kruvasan Sepeti / Warm Acma & Butter Croissant Basket | `medium` | 23 | 70 / 0 | `pastry,sweet,tea` / `trap` | Woven rattan oval bread basket lined with natural linen holding two glossy braided Turkish acma rings and a flaky butter croissant |
| 29 | `maple-berry-pancake-stack` | Akçaağaç Şuruplu Pankek Kulesi / Berry & Maple Pancake Stack | `medium` | 20 | 74 / 0 | `pastry,sweet,modern` / `trap` | Ceramic plate with a tall neat stack of four fluffy golden pancakes topped with melting butter pat, blackberries, and amber syrup |
| 30 | `avocado-sourdough-toast-plate` | Avokadolu Ekşi Maya Tost / Avocado Poached-Egg Sourdough Toast | `low` | 21 | 68 / 0 | `fresh,modern,pastry` / `trap` | Thick toasted artisan sourdough bread slice topped with fanned ripe green avocado slices, chili flakes, and sesame seeds on speckled plate |
| 31 | `izmir-flaky-boyoz-plate` | İzmir Çıtır Boyoz Tabağı / Flaky Izmir Boyoz Pastry Plate | `low` | 19 | 71 / 0 | `pastry,street,tea` / `trap` | Two round golden multi-layered Izmir boyoz pastries alongside a peeled halved soft-boiled egg on a cobalt-rimmed plate |
| 32 | `warm-tahini-pide-slices` | Sıcak Tahinli Pide Dilimleri / Warm Sweet Tahini Pide Plate | `low` | 23 | 75 / 0 | `pastry,sweet,classic` / `trap` | Freshly baked caramelized golden-brown sweet tahini flatbread wedges glistening with sesame swirl on an oval ceramic plate |

### Sheet 3 — Cold Spreads, Fruits, Drinks & 2 Traps (Items 33–48)

| # | Slug | TR / EN Name | Height | Size (cm) | Val / Trap | Synergy / Anti-Synergy | `35°–40°` DSLR Studio Cutout Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|---|---|
| 33 | `walnut-spiced-acuka-bowl` | Cevizli Ev Yapımı Acuka / Walnut Spiced Red Pepper Acuka Bowl | `low` | 16 | 65 / 0 | `savory,classic,pastry` / `trap` | Small terracotta glazed bowl of rich crimson tomato-pepper walnut acuka paste garnished with whole walnut halves and olive oil |
| 34 | `tahini-grape-molasses-bowl` | Tahin & Üzüm Pekmezi Kasesi / Swirled Tahini & Grape Molasses Bowl | `low` | 16 | 73 / 0 | `sweet,classic,pastry` / `trap` | Cream ceramic bowl filled with marbled golden-tan tahini swirled decoratively into glossy dark-mahogany grape pekmez molasses |
| 35 | `garden-tomato-cucumber-platter` | Bahçe Söğüş Tabağı / Fresh Garden Tomato & Cucumber Platter | `low` | 22 | 60 / 0 | `fresh,classic,savory` / `trap` | Long ceramic platter arranged neatly with sliced heirloom tomatoes, crisp Persian cucumbers, green sivri peppers, and parsley |
| 36 | `sour-cherry-fig-jam-jars` | Vişne & İncir Reçeli Kavanozları / Artisanal Sour Cherry & Fig Jam Jars | `medium` | 16 | 67 / 0 | `sweet,dairy,classic` / `trap` | Pair of small unbranded glass apothecary jam jars with open brass lids showing glossy ruby sour cherry and golden fig preserves *(watch-list: clear glass)* |
| 37 | `tulum-cheese-walnut-board` | Erzincan Tulum & Ceviz İçi Tahtası / Erzincan Tulum & Walnut Wood Board | `low` | 22 | 79 / 0 | `dairy,classic,savory` / `trap` | Small live-edge olive wood serving board mounded with crumbly aged white Erzincan tulum cheese and shelled walnut halves |
| 38 | `berry-granola-yogurt-bowl` | Böğürtlenli Granola Yoğurt Kasesi / Strained Yogurt & Berry Granola Bowl | `low` | 17 | 58 / 0 | `dairy,sweet,modern` / `trap` | Speckled ceramic bowl of thick strained yogurt topped with toasted honey oat clusters, fresh blueberries, and raspberries |
| 39 | `hazelnut-cocoa-banana-dish` | Çikolatalı Fındık Ezmesi & Muz Tabağı / Hazelnut Cocoa Spread & Banana Dish | `low` | 18 | 63 / 0 | `sweet,modern,pastry` / `trap` | Small porcelain dish holding a swirl of glossy dark hazelnut-cocoa spread surrounded by ripe banana coins and roasted hazelnuts |
| 40 | `fresh-fig-strawberry-platter` | Taze Çilek & İncir Meyve Tabağı / Fresh Figs & Strawberries Platter | `low` | 22 | 69 / 0 | `fresh,sweet,classic` / `trap` | White stoneware platter arranged with halved ruby-flesh purple Bursa figs and fresh red strawberries with leafy green caps |
| 41 | `cherry-tomato-feta-baked-dish` | Fırında Zeytinyağlı Çeri & Beyaz Peynir / Baked Olive-Oil Feta & Tomatoes Dish | `low` | 20 | 77 / 0 | `dairy,hot_pan,savory` / `trap` | Glazed ceramic baking dish holding a golden-edged slab of baked feta cheese surrounded by roasted red cherry tomatoes and herbs |
| 42 | `antique-copper-samovar` | Antika Bakır Semaver / Hammered Brass & Copper Tea Samovar | `tall` | 34 | 95 / 0 | `tea,classic,hot` / `trap,cold` | Ornate tall hammered copper and brass traditional Turkish tea samovar with porcelain teapot perched on top and small brass spigot |
| 43 | `copper-turkish-coffee-set` | Bakır Cezvede Türk Kahvesi Seti / Copper Cezve Turkish Coffee Tray | `medium` | 20 | 85 / 0 | `drink,hot,classic` / `trap` | Small hammered brass round tray carrying a wooden-handle copper cezve pot, two porcelain demitasse cups with foam, and Turkish delight |
| 44 | `mint-homemade-lemonade-pitcher` | Naneli Ev Yapımı Limonata Sürahisi / Fresh Mint Homemade Lemonade Pitcher | `tall` | 25 | 72 / 0 | `drink,fresh,cold` / `trap` | Clear fluted glass pitcher filled with cloudy bright-yellow homemade lemonade, ice cubes, lemon wheels, and fresh mint sprigs *(watch-list: clear glass)* |
| 45 | `fresh-pomegranate-juice-pitcher` | Taze Sıkılmış Nar Suyu Sürahisi / Fresh Pressed Pomegranate Juice Carafe | `tall` | 25 | 76 / 0 | `drink,fresh,sweet` / `trap` | Clear glass carafe brimming with deep jewel-ruby freshly pressed pomegranate juice and condensation droplets *(watch-list: clear glass)* |
| 46 | `tulip-tea-glasses-tray` | İnce Belli Çay Bardakları Tepsisi / Brass Tray of Tulip Tea Glasses | `medium` | 22 | 81 / 0 | `tea,classic,hot` / `trap` | Engraved round brass tea tray holding three clear Turkish tulip-shaped glasses filled with glowing crimson black tea and tiny spoons *(watch-list: clear glass)* |
| 47 | `stale-rock-hard-bread-heel` | Taşlaşmış Bayat Ekmek Ucu / Rock-Hard Stale Bread Heel | `low` | 14 | 14 / 86 | `trap` / `classic,pastry` | Cracked, shriveled dry end-heel crust of stale crusty bread sitting bleakly on an otherwise empty chipped saucer |
| 48 | `melted-hotel-butter-foil` | Erimiş Tekli Otel Tereyağı Paketi / Melted Single Hotel Butter Foil | `low` | 10 | 12 / 88 | `trap` / `dairy,classic` | Peeled-back crinkled miniature silver-foil hotel butter portion tray with greasy melted yellow puddle inside (ZERO brand text) |

---

## 3. Execution, R2 Migration & Quality Gate Stages

### Stage 1 — Generate 2× `4×4` Studio Contact Sheets (`35°–40°` DSLR Pitch)
1. Generate Sheet 2 (`items 17–32`) and Sheet 3 (`items 33–48`) via `image-generator` matching the exact `35°–40°` elevated angle and warm soft daylight of existing `breakfast-table` assets on seamless `#888C94`.
2. Enforce **ZERO text/logos** on `sour-cherry-fig-jam-jars`, `melted-hotel-butter-foil`, and `antique-copper-samovar`.
3. Inspect both contact sheets via `read_file` before slicing.

### Stage 2 — Upgrade `build_exp_breakfast.py` & Slice/Measure All 48 Items
1. Update `tools/pipeline/scripts/build_exp_breakfast.py`:
   - Add items `17–48` to `ITEMS_SPEC` with bilingual names, descriptions, `bot_lines`, `height_class`, `physical_scale`, `real_size_cm`, `synergy_tags`, `anti_synergy_tags`, `slot_key`.
   - Support slicing `sheet_raw_2` + `sheet_raw_3` while preserving/migrating the existing 16 item WebPs (`exp-assets` → `tools/pipeline/raw_assets/r2/themes/breakfast-table/`).
   - Output `bg.webp` + all `48` item WebPs into gitignored `tools/pipeline/raw_assets/r2/themes/breakfast-table/` (and stop writing into `apps/web/public/exp-assets/themes/breakfast-table/`).
   - Switch `BG_KEY = "themes/breakfast-table/bg.webp"` and `r2Key = "themes/breakfast-table/items/<slug>.webp"` in generated `breakfastConfig.ts` and `seed_exp_breakfast.sql`.
2. Run BiRefNet slicing & thin/glass rescue (`sour-cherry-fig-jam-jars`, `mint-homemade-lemonade-pitcher`, `fresh-pomegranate-juice-pitcher`, `tulip-tea-glasses-tray`, `turkish-cilbir-egg-bowl` white porcelain edge).
3. Render and visually inspect `tools/pipeline/raw_assets/test_birefnet/breakfast-table_expand48_dark_audit.png` on `#141821` via `read_file`. Verify all 48 WebPs (`<= 60 KB`, `>= 40×40`, `>= 8%` alpha).

### Stage 3 — R2 Migration Upload, CORS Check & Idempotent D1 Seed
1. Copy existing `bg.webp` and 16 existing item WebPs into `tools/pipeline/raw_assets/r2/themes/breakfast-table/` so all 49 WebPs upload cleanly to R2 `overbid-assets` (`--content-type image/webp --remote`).
2. Verify CORS + HTTP `200 OK`:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/breakfast-table/bg.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/breakfast-table/items/antique-copper-samovar.webp
   ```
3. Apply `apps/web/drizzle/seed_exp_breakfast.sql` locally and remotely, verifying `breakfast-table = 48`:
   ```powershell
   $env:NO_D1_WARNING="true"
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_exp_breakfast.sql --local
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_exp_breakfast.sql --remote
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --command="SELECT slug, (SELECT COUNT(*) FROM items WHERE theme_id = themes.id) AS item_count FROM themes WHERE slug='breakfast-table';" --remote
   ```
4. Update `breakfast-table` `bgR2Key` in `apps/web/src/client/lib/fallbackThemes.ts` to `"themes/breakfast-table/bg.webp"`.
5. Remove `apps/web/public/exp-assets/themes/breakfast-table/` ONLY after confirming R2 CORS + local browser `<canvas>` export (`canvas.toBlob()`, untainted) pass.

### Stage 4 — 2.5D Quality Gate, Sandbox & Full Verification
1. Update `apps/web/test/sceneQualityGate.test.ts` (`TRIALS_PER_THEME = 250`) so all 48 items are sampled cleanly with `0` `OCCLUDED_ITEM`, `SEVERE_OVERLAP`, `SCALE_INVERSION`, `OUT_OF_ZONE`, `VIEWPORT_CLIP`, or `SPARSE_SCATTER` violations.
2. Add at least one 6-item expanded preset to `apps/web/src/client/pages/ExpSceneSandboxPage.tsx` (e.g., `antique-copper-samovar` + `copper-pan-kuymak` + `pistachio-warm-katmer-plate` + `tulip-tea-glasses-tray` + `tulum-cheese-walnut-board` + `stale-rock-hard-bread-heel`).
3. Run full suite (`biome check`, `typecheck`, `game-core test`, `web test`, `web build`, `pytest -m "not live_llm"`), global slug uniqueness check, and `/exp/scene` browser screenshots (`read_file`) verifying Safari-safe shadows, R2 CORS loading, and PNG export.
4. Stop for user sign-off before `wrangler deploy` or `git push`.

### Stage 5 — Archive & Atomic Commits
Move `docs/plans/active/expand-breakfast-table-48.md` → `docs/plans/archive/expand-breakfast-table-48.md`, update `docs/NOW.md`, and commit atomically.

---

## 4. Pitfalls & Re-plan Triggers
- **Scale inversion between `10 cm` foil and `34 cm` samovar:** Verify `SCALE_INVERSION` in `sceneQualityGate.test.ts`; adjust `physicalScale` (never distort real-world `realSizeCm` unreasonably) if back-row vs front-row perspective causes inversion.
- **White porcelain bowls blending into `#888C94`:** `turkish-cilbir-egg-bowl`, `berry-granola-yogurt-bowl`, and `fresh-fig-strawberry-platter` need warm stoneware contrast or dark rim accents so alpha edges stay sharp.
- **CORS canvas taint during R2 migration:** Always verify `Access-Control-Allow-Origin` on R2 responses and test `canvas.toBlob()` in browser before deleting `public/exp-assets/themes/breakfast-table/`.
