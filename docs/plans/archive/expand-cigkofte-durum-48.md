# Work Package 6 — Expand 2.5D `cigkofte-durum` to 48 Items (+32) & Complete R2 Migration

- **Status:** Active — Ready for Execution
- **Milestone Target:** Expand hybrid `layered_stack` + `counter_side` 2.5D theme `cigkofte-durum` (*Efsane Çiğköfte Dürüm / Legendary Cigkofte Wrap*) from `16 → 48` items via 2 new `4×4` DSLR sheets (`50°` high-angle pitch), 2 new `base_bed` spread cutouts (`sceneR2Key`), and 5 new Safari-safe procedural `drizzleStyle` sauces; migrate all 53 WebPs (`bg.webp` + 48 card items + 4 spread variants) from `apps/web/public/exp-assets/` to Cloudflare R2 (`themes/cigkofte-durum/...`); remove legacy `apps/web/public/exp-assets/`.
- **Depends On:** Existing `cigkofte-durum` backdrop & 16 items, [`tools/pipeline/scripts/build_exp_cigkofte.py`](../../../tools/pipeline/scripts/build_exp_cigkofte.py), [`apps/web/src/client/scene25d/cigkofteConfig.ts`](../../../apps/web/src/client/scene25d/cigkofteConfig.ts), [`apps/web/src/client/scene25d/drizzle.ts`](../../../apps/web/src/client/scene25d/drizzle.ts).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md) & [`references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. [`.agents/skills/scene-25d-quality/SKILL.md`](../../../.agents/skills/scene-25d-quality/SKILL.md)
> 6. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 7. This sub-plan (`docs/plans/active/expand-cigkofte-durum-48.md`)

---

## 1. Locked Camera, Hybrid Zone Distribution & Trap Cap

- **`id`:** `"theme-cigkofte-durum"` · **`slug`:** `"cigkofte-durum"` · **`layout_mode`:** `"scene_slots"`
- **2.5D Hybrid Surfaces (Preserve existing geometry):**
  - `wrap_interior` (`layoutMode: "layered_stack"`, 20-vertex `boundaryPolygon`, `referenceSizeCm: 14`, bands `base_bed < core < topping < sauce`).
  - `counter_side` (`layoutMode: "scatter"`, `referenceSizeCm: 14`).
  - Keep existing `bg.webp` untouched.
- **Locked Camera Pitch:** Every new item MUST match the `50°` elevated high-angle DSLR editorial photography of existing `cigkofte-durum` assets on `#888C94`, ZERO floor shadows, ZERO brand logos/text.
- **Count, Band Distribution & Trap Totals (16 existing + 32 new = 48):**
  - Existing 16: `2 base_bed`, `2 core`, `6 topping` (1 trap), `4 sauce` (2 traps), `2 counter_side` (1 trap) → **4 existing traps**.
  - Added (+32): `2 base_bed`, `4 core`, `14 topping` (13 quality + **1 Trap**), `5 sauce` (4 quality + **1 Trap**), `7 counter_side` (0 traps) → **30 quality + 2 traps**.
  - **Final 48 Totals:** `4 base_bed`, `6 core`, `20 topping`, `9 sauce`, `9 counter_side` = 48 items, **6 Traps max** (`<= 6` rule satisfied).
- **Zero Slug Collisions:** Zero overlap with `pizza-craft`, `breakfast-table`, or any of the other 7 themes.

---

## 2. Complete 32-Item Addition Roster (2× `4×4` Sheets + 2 Spread Variants, Items 17–48)

### Sheet 2 — `base_bed` (2), `core` Greens (4), & `topping` Ingredients Part 1 (10) [Items 17–32]

| # | Slug | TR / EN Name | Zone / Band | Scat / Rot° | Size (cm) | Val / Trap | Synergy / Anti-Synergy | `50°` DSLR Studio Cutout Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|---|---|---|
| 17 | `walnut-adiyaman-cigkofte` | Cevizli Özel Adıyaman Çiğköftesi / Walnut-Studded Adiyaman Cigkofte | `wrap_interior` / `base_bed` | 1 / 4° | 27 | 92 / 0 | `core,classic,savory` / `trap,sweet` | Pressed deep-mahogany Adiyaman cigkofte mounds studded with crushed walnuts (`card`) + flat smeared bed cutout (`sceneR2Key`: `...-spread.webp`) |
| 18 | `double-lavash-smoky-cigkofte` | Çift Lavaşlı İsli Ekstra Acı Taban / Double-Lavash Smoky Isot Cigkofte | `wrap_interior` / `base_bed` | 1 / 4° | 27 | 91 / 0 | `core,spicy,savory` / `trap,sweet` | Charcoal-kissed smoky dark-red isot cigkofte portions on folded lavash strip (`card`) + wide smeared bed cutout (`sceneR2Key`: `...-spread.webp`) |
| 19 | `fresh-flatleaf-parsley` | İnce Kıyım Taze Maydanoz / Fresh Flat-Leaf Parsley Sprigs | `wrap_interior` / `core` | 2 / 22° | 7.8 | 70 / 0 | `greens,fresh,herb` / `trap` | Loose cluster of vibrant emerald flat-leaf parsley sprigs with crisp serrated leaves |
| 20 | `crisp-scallion-stalks` | Çıtır Taze Yeşil Soğan / Sliced Crisp Green Scallions | `wrap_interior` / `core` | 2 / 24° | 8.0 | 69 / 0 | `greens,fresh,savory` / `trap` | Diagonal bias-cut crisp green-and-white fresh scallion rings and slender tender stalks |
| 21 | `curly-lollo-rosso-lettuce` | Mor Kıvırcık Lollo Rosso Marul / Curly Purple Lollo Rosso Lettuce | `wrap_interior` / `core` | 2 / 18° | 8.4 | 74 / 0 | `greens,fresh,classic` / `trap` | Two ruffled green-to-burgundy curly Lollo Rosso lettuce leaves with crisp texture |
| 22 | `purple-basil-dill-sprigs` | Mor Reyhan & Taze Dereotu / Purple Reyhan Basil & Fresh Dill | `wrap_interior` / `core` | 2 / 20° | 7.8 | 71 / 0 | `greens,herb,fresh` / `trap` | Aromatic pairing of deep-violet Anatolian reyhan basil leaves and feathery bright-green fresh dill sprigs *(watch-list: feathery dill)* |
| 23 | `pickled-chili-peppers-wrap` | Turşu Acı Süs Biberi / Pickled Whole Spicy Chili Peppers | `wrap_interior` / `topping` | 3 / 35° | 5.8 | 78 / 0 | `spicy,crunch,tangy` / `trap` | Three glossy golden-yellow and green small pickled Turkish sweet-hot süs peppers |
| 24 | `charred-kapya-pepper-strips` | Közlenmiş Kapya Biber Şeritleri / Charred Sweet Kapya Pepper Strips | `wrap_interior` / `topping` | 3 / 28° | 6.8 | 73 / 0 | `savory,fresh,topping` / `trap` | Glossy blistered ruby-red wood-roasted kapya pepper ribbons with light smoky char |
| 25 | `juicy-lemon-wedges` | Sıkmalık Taze Limon Dilimleri / Fresh Juicy Lemon Wedges | `wrap_interior` / `topping` | 2 / 30° | 6.0 | 82 / 0 | `fresh,tangy,classic` / `trap` | Two plump bright-yellow freshly cut juicy lemon wedges showing glistening pulp segments |
| 26 | `spiced-crunchy-chickpeas` | Baharatlı Kıtır Nohut / Spiced Crunchy Roasted Chickpeas | `wrap_interior` / `topping` | 4 / 40° | 5.6 | 66 / 0 | `crunch,spicy,street` / `trap` | Small loose scatter of cumin-and-paprika-dusted crispy roasted golden chickpeas |
| 27 | `thin-cucumber-ribbons` | İnce Salatalık Şeritleri / Crisp Thin Cucumber Ribbons | `wrap_interior` / `topping` | 3 / 32° | 6.4 | 64 / 0 | `fresh,crunch,cool` / `trap` | Three paper-thin translucent pale-green crisp cucumber coins and curved ribbons |
| 28 | `toasted-walnut-crumbles` | Kavrulmuş Ceviz İçi Parçaları / Toasted Anatolian Walnut Halves | `wrap_interior` / `topping` | 3 / 36° | 6.0 | 79 / 0 | `crunch,classic,savory` / `trap` | Three golden toasted walnut halves and chunky broken walnut pieces |
| 29 | `sumac-red-onion-ribbons` | Sumaklı Kırmızı Soğan Piyazı / Sumac-Tossed Red Onion Ribbons | `wrap_interior` / `topping` | 3 / 30° | 6.8 | 77 / 0 | `tangy,savory,classic` / `trap` | Crisp thinly sliced crescent red onion slivers dusted in deep burgundy sumac powder |
| 30 | `smoky-roasted-eggplant-bits` | Közlenmiş Patlıcan Parçaları / Smoky Charred Eggplant Slices | `wrap_interior` / `topping` | 3 / 26° | 6.6 | 72 / 0 | `savory,classic,topping` / `trap` | Silky smoky charred Anatolian eggplant chunks brushed lightly with olive oil |
| 31 | `crispy-fried-shallot-bits` | Çıtır Kızarmış Soğan Kıtırı / Crispy Golden Fried Shallots | `wrap_interior` / `topping` | 4 / 42° | 6.2 | 75 / 0 | `crunch,street,savory` / `trap` | Small cluster of golden-amber crunchy fried crispy shallot shards and rings |
| 32 | `buttered-sweetcorn-kernels` | Tereyağlı Tatlı Mısır Taneleri / Sweet Golden Corn Kernel Cluster | `wrap_interior` / `topping` | 3 / 38° | 5.8 | 62 / 5 | `street,crunch,topping` / `trap` | Loose small cluster of plump glossy bright-yellow roasted sweetcorn kernels |

### Sheet 3 — `topping` Part 2 (4), Procedural `sauce` Drizzles (5), & `counter_side` (7) [Items 33–48]

| # | Slug | TR / EN Name | Zone / Band | Scat / Rot° | Size (cm) | Val / Trap | Synergy / Anti-Synergy | `50°` Studio Cutout Spec + `drizzleStyle` (Zero Text) |
|---|---|---|---|---|---|---|---|---|
| 33 | `sliced-ripe-avocado-fan` | Dilimlenmiş Olgun Avokado / Sliced Ripe Avocado Fan | `wrap_interior` / `topping` | 2 / 22° | 7.2 | 76 / 0 | `fresh,cool,topping` / `trap` | Three crescent slices of creamy emerald-green ripe avocado fanned cleanly |
| 34 | `pickled-turnip-pink-slices` | Pembe Şalgam Turşusu Dilimleri / Pickled Pink Turnip Slices | `wrap_interior` / `topping` | 3 / 34° | 6.0 | 71 / 0 | `tangy,crunch,classic` / `trap` | Three vibrant magenta-pink brined pickled turnip half-moon slices |
| 35 | `roasted-isot-chili-flakes` | İri Yaprak Urfa İsot & Pul Biber / Coarse Urfa Isot & Chili Flake Scatter | `wrap_interior` / `topping` | 4 / 42° | 5.8 | 74 / 0 | `spicy,classic,savory` / `trap` | Small tight pinch-scatter of glossy dark purple-black Urfa isot flakes and crimson crushed chili seeds |
| 36 | `canned-pineapple-chunks-wrap` | Konserve Ananas Küpleri / Syrupy Canned Pineapple Chunks | `wrap_interior` / `topping` | 2 / 28° | 6.6 | 15 / 86 | `trap,sweet` / `classic,savory,spicy` | **Trap:** Wet glossy bright-yellow canned pineapple chunks dripping heavy syrup *(no brand can)* |
| 37 | `fresh-lemon-juice-drizzle` | Taze Sıkılmış Limon Suyu Sosu / Fresh Squeezed Lemon Glaze | `wrap_interior` / `sauce` | 1 / 0° | 14 | 80 / 0 | `glaze,fresh,tangy` / `trap` | Unbranded clear glass squeeze cruet of bright lemon juice *(watch-list: clear glass)*. **Drizzle:** `bodyColors: ["#e8d138", "#f7e768", "#bfa619"]`, `bodyAlpha: 0.45`, `passes: 3.0` |
| 38 | `garlic-strained-yogurt-drizzle` | Sarımsaklı Süzme Yoğurt Sosu / Garlic Strained Yogurt Sauce | `wrap_interior` / `sauce` | 1 / 0° | 14 | 75 / 0 | `glaze,cool,savory` / `trap` | Small ceramic pourer pitcher of thick creamy white garlic yogurt herb sauce. **Drizzle:** `bodyColors: ["#f2efe4", "#ffffff", "#ded8c3"]`, `bodyAlpha: 0.82`, `passes: 2.8` |
| 39 | `smoky-harissa-pepper-drizzle` | Köz Biberli Acı Harissa Sosu / Smoky Roasted Pepper Harissa | `wrap_interior` / `sauce` | 1 / 0° | 14 | 77 / 0 | `glaze,spicy,savory` / `trap,sweet` | Small unbranded amber glass condiment bottle of deep orange-red harissa paste. **Drizzle:** `bodyColors: ["#c4310c", "#eb4e1e", "#821c04"]`, `bodyAlpha: 0.72`, `passes: 3.2` |
| 40 | `tahini-lemon-glaze-drizzle` | Tahinli Limon Sosu / Silky Tahini-Lemon Glaze | `wrap_interior` / `sauce` | 1 / 0° | 14 | 79 / 0 | `glaze,classic,tangy` / `trap` | Unbranded stoneware squeeze bottle filled with silky golden-tan sesame tahini sauce. **Drizzle:** `bodyColors: ["#cfa96b", "#e3c58e", "#9e7b42"]`, `bodyAlpha: 0.78`, `passes: 3.0` |
| 41 | `mint-toothpaste-squeeze` | Naneli Diş Macunu Şeridi / Minty Striped Toothpaste Tube | `wrap_interior` / `sauce` | 1 / 0° | 13 | 11 / 94 | `trap` / `classic,savory,glaze` | **Trap:** Unbranded white-and-teal plastic toothpaste tube oozing minty aqua gel *(ZERO brand text)*. **Drizzle:** `bodyColors: ["#17b8a6", "#3ae0ce", "#0c8577"]`, `secondaryBodyColors: ["#f4fbfa", "#ffffff", "#d8f0ed"]`, `bodyAlpha: 0.90`, `passes: 2.6` |
| 42 | `spicy-adana-salgam-glass` | Acılı Adana Şalgam Suyu Bardağı / Spicy Purple Adana Salgam Glass | `counter_side` / — | 1 / 0° | 14 | 87 / 0 | `drink,spicy,classic` / `trap` | Faceted clear glass tumbler brimming with deep ruby-purple Adana salgam turnip juice and a purple carrot stick inside *(watch-list: clear glass)* |
| 43 | `mixed-street-pickle-jar` | Karışık Lahana & Biber Turşusu Kavanozu / Mixed Street Pickle Glass Jar | `counter_side` / — | 1 / 0° | 15 | 74 / 0 | `crunch,tangy,classic` / `trap` | Unbranded clear glass street-cart pickle jar packed with pink cabbage, green chilies, and cucumbers *(watch-list: clear glass)* |
| 44 | `chilled-churned-ayran-jug` | Buzlu Yayık Ayran Sürahisi / Chilled Earthenware Yayik Ayran Jug | `counter_side` / — | 1 / 0° | 18 | 89 / 0 | `drink,cool,classic` / `trap` | Rustic red-clay terracotta pitcher brimming with thick icy white frothy yayik ayran |
| 45 | `pistachio-baklava-side-plate` | Fıstıklı Baklava Tabağı / Crispy Pistachio Baklava Side Plate | `counter_side` / — | 1 / 0° | 16 | 84 / 0 | `sweet,classic,street` / `trap` | Two crisp golden syrup-glazed pistachio baklava diamonds on a small hammered brass-rimmed porcelain saucer |
| 46 | `extra-lemon-chili-bowl` | Ekstra Limon & Acı Biber Kasesi / Extra Lemon Wedges & Chili Bowl | `counter_side` / — | 1 / 0° | 13 | 68 / 0 | `fresh,spicy,classic` / `trap` | Small hammered copper side bowl filled with extra fresh lemon wedges and pickled green chili peppers |
| 47 | `spiced-pickle-juice-cup` | Acılı Turşu Suyu Bardağı / Spiced Street Pickle Juice Cup | `counter_side` / — | 1 / 0° | 13 | 72 / 0 | `drink,tangy,spicy` / `trap` | Clear ribbed street glass of glowing amber-pink spiced pickle brine with diced pickled pepper garnish *(watch-list: clear glass)* |
| 48 | `stuffed-mussels-side-plate` | Limonlu Midye Dolma Tabağı / Lemon Stuffed Mussels Side Plate | `counter_side` / — | 1 / 0° | 17 | 86 / 0 | `street,savory,classic` / `trap` | Small oval ceramic street-food plate stacked with glossy black half-shell spiced rice stuffed mussels and a lemon wedge |

---

## 3. Execution, R2 Migration & Quality Gate Stages

### Stage 1 — Generate 2× `4×4` Sheets + 2 `base_bed` Spread Cutouts (`50°` High-Angle DSLR)
1. Generate Sheet 2 (`items 17–32`) and Sheet 3 (`items 33–48`) via `image-generator` on seamless `#888C94` matching the exact `50°` elevated angle.
2. Generate the 2 new `base_bed` smeared wrap spread cutouts (`walnut-adiyaman-cigkofte-spread` and `double-lavash-smoky-cigkofte-spread`) matching `hand-kneaded-cigkofte-spread.webp` aspect/proportion (`~460×195` wide horizontal smear, `#888C94`, zero shadow).
3. Enforce **ZERO text/logos** on `mint-toothpaste-squeeze`, `smoky-harissa-pepper-drizzle`, `tahini-lemon-glaze-drizzle`, and `mixed-street-pickle-jar`. Visually inspect every generated image via `read_file`.

### Stage 2 — Upgrade `build_exp_cigkofte.py` & Slice/Measure All 48 Items (+4 Spreads)
1. Update `tools/pipeline/scripts/build_exp_cigkofte.py`:
   - Add items `17–48` to `ITEMS_SPEC` with bilingual copy, `zone`, `layer_band`, `scatter_count`, `max_rotation_deg`, `allow_flip_x`, `drizzle_style`, `scene_r2_key` (for items `17` & `18`), `height_class`, `physical_scale`, `real_size_cm`.
   - Slice `sheet_raw_2` + `sheet_raw_3` + the 2 new spread files while preserving/migrating the existing `16` items + `2` spreads + `bg.webp` into gitignored `tools/pipeline/raw_assets/r2/themes/cigkofte-durum/`.
   - Switch `BG_KEY = "themes/cigkofte-durum/bg.webp"`, `r2Key = "themes/cigkofte-durum/items/<slug>.webp"`, and `sceneR2Key = "themes/cigkofte-durum/items/<slug>-spread.webp"` in generated `cigkofteConfig.ts` and `seed_exp_cigkofte.sql`.
2. Run BiRefNet slicing & thin/glass rescue (`purple-basil-dill-sprigs` feathery dill, `fresh-lemon-juice-drizzle`, `spicy-adana-salgam-glass`, `mixed-street-pickle-jar`, `spiced-pickle-juice-cup`, `garlic-strained-yogurt-drizzle` white porcelain).
3. Render and visually inspect `tools/pipeline/raw_assets/test_birefnet/cigkofte-durum_expand48_dark_audit.png` (covering new items + 2 new spreads) on `#141821` via `read_file`. Verify all 52 item/spread WebPs (`<= 60 KB`, `>= 40×40`, `>= 8%` alpha).

### Stage 3 — R2 Migration Upload, CORS Check, D1 Seed & Final `exp-assets` Cleanup
1. Upload all 53 WebPs (`bg.webp` + 48 items + 4 spread variants) in parallel (`--content-type image/webp --remote`) to R2 `overbid-assets` at `themes/cigkofte-durum/...`.
2. Verify CORS + HTTP `200 OK` on `bg.webp`, a spread cutout, a topping, and a counter item:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/cigkofte-durum/bg.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/cigkofte-durum/items/walnut-adiyaman-cigkofte-spread.webp
   ```
3. Apply `apps/web/drizzle/seed_exp_cigkofte.sql` locally and remotely, verifying `cigkofte-durum = 48`.
4. Update `cigkofte-durum` `bgR2Key` in `apps/web/src/client/lib/fallbackThemes.ts` to `"themes/cigkofte-durum/bg.webp"`.
5. Delete `apps/web/public/exp-assets/themes/cigkofte-durum/` (and once WP-4, WP-5, WP-6 are all complete, remove empty `apps/web/public/exp-assets/` completely) ONLY after R2 CORS + untainted browser `<canvas>` PNG export pass.

### Stage 4 — 2.5D Quality Gate, Sandbox & Full Verification
1. Run `apps/web/test/sceneQualityGate.test.ts` (`250` combos/theme) verifying `0` violations (`LAYER_ORDER_VIOLATION`, `EXACT_CENTER_STACK`, 4-corner `boundaryPolygon` `OUT_OF_ZONE`, `SCALE_INVERSION`, `OCCLUDED_ITEM`, `VIEWPORT_CLIP`).
2. Add an expanded preset in `ExpSceneSandboxPage.tsx` testing new spread + greens + toppings + `mint-toothpaste-squeeze` / `tahini-lemon-glaze-drizzle` + `stuffed-mussels-side-plate` + `spicy-adana-salgam-glass`.
3. Run full verification suite + global slug uniqueness check (`432` unique slugs across all 9 themes!) + `/exp/scene` browser screenshots (`read_file`) verifying Safari-safe drizzle sheen, interleaving, R2 CORS loading, and PNG export.
4. Run remote D1 9-theme parity query confirming all 9 themes equal `48`. Stop for user sign-off before `wrangler deploy` or `git push`.

### Stage 5 — Archive & Atomic Commits
Move `docs/plans/active/expand-cigkofte-durum-48.md` (and `48-item-expansion-master.md` once all WPs finish) → `docs/plans/archive/`, update `docs/NOW.md`, and commit atomically.

---

## 4. Pitfalls & Re-plan Triggers
- **New `base_bed` spreads clipping `WRAP_SURFACE.boundaryPolygon`:** Calibrate `physicalScale` and `realSizeCm` (`27 cm`) for `walnut-adiyaman-cigkofte` and `double-lavash-smoky-cigkofte` carefully against `hand-kneaded-cigkofte` so 4-corner polygon containment stays `100%` green even with `±4°` rotation.
- **Toothpaste trap drizzle contrast:** `mint-toothpaste-squeeze` uses turquoise primary + crisp white secondary stripes (`passes: 2.6`, `bodyAlpha: 0.90`); inspect on `/exp/scene` to make sure it looks unmistakably comical without obscuring the wrap beneath.
- **Feathery dill / clear glass erosion:** Inspect `purple-basil-dill-sprigs`, `fresh-lemon-juice-drizzle`, and the 3 `counter_side` glasses on `#141821` and rescue with `rescue_thin_wire_cell` whenever eroded.
