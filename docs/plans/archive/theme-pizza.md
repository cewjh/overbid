# Theme Plan — Pizza Craft (`pizza-craft`, 48 Items)

- **Status:** Approved Summary — Ready for Fresh Session Execution
- **Milestone Target:** 4th Playable Auction Theme (`pizza-craft`) + 4-Theme UI Grid Update
- **Depends On:** None

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 4. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. This plan (`docs/plans/active/theme-pizza.md`)

> **Windows Toolchain & Secret Notes:**
> - If `uv` is not on default `PATH`, invoke `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` or call `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe` directly.
> - Local secrets live at `tools/pipeline/.env` (Python pipeline) and `apps/web/.dev.vars` (Wrangler/Worker) — no root `.dev.vars` is used.
> - Cloudflare targets: R2 bucket `overbid-assets`, public base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Locked Theme Identity & Design Decisions

- **`id`:** `"theme-pizza-craft"`
- **`slug`:** `"pizza-craft"`
- **`title`:** `{ "tr": "Usta İşi Pizza: Taş Fırın Atölyesi", "en": "Pizza Craft: Stone Oven Atelier" }`
- **`desc`:** `{ "tr": "Taş fırın hamurunun üstüne klasik pizzacı malzemelerini, gurme peynirleri, lüks trüfleri ve parti kaosu çıkaran absürt tuzakları dizin.", "en": "Build your ultimate stone-oven pie from classic pizzeria staples, artisan cheeses, luxury truffles, and chaotic party-ruining traps." }`
- **`layout_mode`:** `"scene_slots"`
- **`aspect_ratio`:** `"16:9"`
- **`bg_r2_key`:** `"themes/pizza-craft/bg.webp"`
- **`slot_key` taxonomy (normalized metadata for `CollectionShowcase`):** `sauce_base`, `cheese_layer`, `topping_center`, `topping_rim`, `garnish_top` (keep `scene_x + scene_w <= 100`, `scene_w >= 10`, `z_index` `1–40`).
- **Item Count:** **48** (exact `3 × 16` contact sheets, zero empty trailing cells).
- **Tier Breakdown (verified against `models.py` validators):**
  - Star tier (`base_value >= 70`): **14** (`>= 8` required)
  - Mid tier (`31 <= base_value <= 69`): **27** (`>= 12` required)
  - Cheap / Trap tier (`base_value <= 30 or trap_score >= 65`): **7** (`>= 5` required)
  - Slug collisions against existing 94 items (`dream-room`, `pirate-ship`, `zombie-crew`): **0**.
- **UI Theme Selector Layout:** **2×2 grid** in both `HomePage.tsx` (`sm:grid-cols-2`) and `LobbyPage.tsx` (`grid-cols-2`), plus 4th entry in `FALLBACK_THEMES`.
- **Server Scope Guard:** `apps/web/src/server/judge/promptBuilder.ts` and `apps/web/src/server/scene/renderer.ts` are dynamic/theme-agnostic and read directly from D1; do **not** modify them unless live testing reveals a real defect.

---

## 2. File Scope

### Pipeline & Skill
- `tools/pipeline/src/overbid_pipeline/models.py` *(line 62: `max_length=35` → `max_length=48`)*
- `tools/pipeline/src/overbid_pipeline/generate_theme.py` *(line 35: `(between 30 and 35)` → `(between 30 and 48)`)*
- `tools/pipeline/tests/test_models.py` *(add 48-item valid case + 49-item `ValidationError` case)*
- `.agents/skills/theme-asset-production/SKILL.md` *(line 15: `30–35` → `30–48`)*

### Manifest & Seed
- `tools/pipeline/output/themes.json` *(append `theme-pizza-craft` with 48 bilingual items)*
- `apps/web/drizzle/seed_mvp_themes.sql` *(regenerated via `overbid-pipeline export-seed`)*

### Gitignored Local Assets (NEVER Commit)
- `tools/pipeline/raw_assets/r2/themes/pizza-craft/bg.webp`
- `tools/pipeline/raw_assets/r2/themes/pizza-craft/items/<slug>.webp` *(48 WebP files)*
- `tools/pipeline/raw_assets/test_birefnet/pizza-craft_dark_audit.png`

### Frontend & Tests
- `apps/web/src/client/pages/HomePage.tsx` *(add `pizza-craft` to `FALLBACK_THEMES` + line 270 `sm:grid-cols-3` → `sm:grid-cols-2`)*
- `apps/web/src/client/pages/LobbyPage.tsx` *(add `pizza-craft` to `FALLBACK_THEMES` + line 186 `grid-cols-3` → `grid-cols-2`)*
- `apps/web/test/e2e-smoke.test.ts` *(seed & assert `pizza-craft` alongside the 3 existing themes)*

### Docs (Final Step)
- Move `docs/plans/active/theme-pizza.md` → `docs/plans/archive/theme-pizza.md`
- Update `docs/NOW.md`

---

## 3. Complete 48-Item Roster & 3-Sheet Batch Plan

### Sheet 1 — Sauces (6) + Cheeses (9) + Pepperoni (1) [Items 1–16]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (DSLR Prop) |
|---|---|---|---|---|---|---|---|---|
| 1 | `san-marzano-tomato-sauce` | San Marzano Domates Sosu | San Marzano Tomato Sauce | `sauce_base` | 62 | 0 | `classic,italian,tomato` / `sweet,chaos` | Small rustic terracotta bowl filled with rich crushed red San Marzano tomato sauce and a wooden ladle resting on rim |
| 2 | `smoky-bbq-sauce` | İsli BBQ Sos | Smoky BBQ Sauce | `sauce_base` | 52 | 5 | `smoky,meat,chicken` / `seafood,italian` | Dark stoneware ramekin filled with glossy mahogany smoky barbecue sauce and a wooden basting brush tip |
| 3 | `garlic-ranch-sauce` | Sarımsaklı Ranch Sos | Garlic Ranch Sauce | `sauce_base` | 46 | 10 | `creamy,chicken,comfort` / `seafood,luxury` | Matte charcoal ceramic dipping bowl filled with thick creamy white garlic ranch dressing flecked with green chives and dill (dark bowl ensures crisp contrast against `#888C94`) |
| 4 | `genovese-basil-pesto` | Cenova Fesleğen Pestosu | Genovese Basil Pesto | `sauce_base` | 66 | 0 | `fresh,italian,herbal` / `sweet,smoky` | Small stone mortar bowl overflowing with vibrant emerald green basil pesto, pine nuts, and olive oil sheen |
| 5 | `black-truffle-cream` | Siyah Trüflü Krema | Black Truffle Cream | `sauce_base` | 80 | 0 | `truffle,luxury,creamy` / `chaos,sweet` | Dark slate ramekin filled with velvety ivory truffle cream sauce speckled with dark black truffle shavings |
| 6 | `calabrian-hot-honey` | Calabria Acı Balı | Calabrian Hot Honey | `sauce_base` | 74 | 5 | `spicy,artisan,meat` / `seafood,chaos` | Clear glass jar of amber glowing honey infused with red Calabrian chili peppers and flakes, wooden honey dipper beside/in jar |
| 7 | `shredded-mozzarella` | Rendelenmiş Mozzarella | Shredded Mozzarella | `cheese_layer` | 55 | 0 | `classic,cheese,comfort` / `chaos` | Dark stoneware bowl mounded high with freshly grated creamy mozzarella cheese shreds |
| 8 | `aged-cheddar-slices` | Olgun Cheddar Peyniri | Aged Cheddar Cheese | `cheese_layer` | 52 | 5 | `cheese,comfort,meat` / `seafood,italian` | Stack of thick vibrant orange-gold aged cheddar cheese slices and small cubes on a tiny dark slate coaster |
| 9 | `kars-aged-kashar` | Kars Eski Kaşarı | Kars Aged Kashar | `cheese_layer` | 64 | 0 | `artisan,cheese,turkish` / `sweet,chaos` | Rustic golden-amber wedge of aged Kars kashar cheese with natural weathered rind and two cut slices |
| 10 | `buffalo-mozzarella` | Manda Mozzarellası | Buffalo Mozzarella | `cheese_layer` | 82 | 0 | `classic,italian,fresh,cheese` / `chaos,sweet` | Glossy plump white buffalo mozzarella balls resting in a dark rustic ceramic dish with a sprig of green basil |
| 11 | `creamy-burrata-ball` | Taze Burrata Topu | Creamy Burrata Ball | `cheese_layer` | 86 | 0 | `luxury,italian,fresh,cheese` / `chaos,sweet` | Plump artisanal burrata ball slightly torn open showing creamy stracciatella inside, resting on dark slate with olive oil drizzle |
| 12 | `gorgonzola-dolce` | Gorgonzola Dolce | Gorgonzola Dolce | `cheese_layer` | 70 | 12 | `artisan,cheese,italian` / `seafood,sweet` | Creamy pale wedge of Gorgonzola Dolce cheese richly marbled with blue-green veins |
| 13 | `parmigiano-reggiano-wedge` | 24 Aylık Parmigiano Parçası | 24-Month Parmigiano Wedge | `cheese_layer` | 76 | 0 | `classic,italian,luxury,cheese` / `chaos,sweet` | Craggy triangular wedge of aged Parmigiano-Reggiano with stamped golden rind and flaky broken chunks |
| 14 | `smoked-scamorza` | Füme Scamorza | Smoked Scamorza | `cheese_layer` | 66 | 0 | `smoky,cheese,italian` / `sweet,seafood` | Pear-shaped caramel-brown smoked scamorza cheese tied with twine and two ivory cut slices beside it |
| 15 | `herb-goat-cheese` | Otlu Keçi Peyniri | Herb-Crusted Goat Cheese | `cheese_layer` | 62 | 5 | `fresh,cheese,herbal` / `chaos,comfort` | Cylinder log of creamy white goat cheese rolled in crushed thyme, rosemary, and cracked peppercorns with two sliced rounds |
| 16 | `spicy-pepperoni-stack` | Acı Pepperoni Dilimleri | Spicy Pepperoni Stack | `topping_center` | 68 | 0 | `classic,spicy,meat` / `seafood,sweet` | Crisp curled red spicy pepperoni slices fanned into a generous appetizing pile with glistening paprika oil |

### Sheet 2 — Meats (11) + Seafood (2) + Classic Veggies (3) [Items 17–32]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (DSLR Prop) |
|---|---|---|---|---|---|---|---|---|
| 17 | `beef-salami-slices` | Dana Salam Dilimleri | Beef Salami Slices | `topping_center` | 44 | 5 | `comfort,meat,turkish` / `luxury,seafood` | Neatly overlapped fan of pink-red cured beef salami rounds with fine fat marbling |
| 18 | `kayseri-beef-sucuk` | Kayseri Dana Sucuğu | Kayseri Beef Sucuk | `topping_center` | 65 | 0 | `spicy,meat,turkish` / `seafood,sweet` | Half-coil of dark-red spiced Kayseri beef sucuk sausage with thick diagonal pan-seared slices fanned in front |
| 19 | `cocktail-sausage-slices` | Sosis Dilimleri | Sliced Frankfurter Sausages | `topping_rim` | 38 | 15 | `comfort,meat` / `luxury,italian` | Pile of glossy diagonal-cut reddish-brown frankfurter sausage coins, slightly charred on the edges |
| 20 | `smoked-turkey-breast` | Hindi Füme Dilimleri | Smoked Turkey Breast | `topping_rim` | 46 | 5 | `smoky,comfort,meat` / `seafood,spicy` | Folded ribbons of golden-brown smoked turkey breast slices stacked neatly |
| 21 | `kayseri-pastirma` | Çemenli Kayseri Pastırması | Spiced Beef Pastirma | `topping_center` | 78 | 0 | `artisan,spicy,meat,turkish` / `seafood,sweet` | Paper-thin ruby-red cured beef pastirma slices edged with terracotta-colored fenugreek çemen paste |
| 22 | `grilled-chicken-strips` | Izgara Tavuk Dilimleri | Grilled Chicken Strips | `topping_center` | 54 | 0 | `chicken,smoky,comfort` / `seafood,italian` | Juicy golden-brown char-marked grilled chicken breast strips stacked in an appetizing mound |
| 23 | `spicy-buffalo-wings` | Acı Tavuk Kanatları | Spicy Buffalo Chicken Wings | `topping_center` | 72 | 18 | `spicy,chicken,comfort` / `italian,seafood` | Pile of glossy bright-red-orange glazed crispy buffalo chicken wings flecked with sesame and chili |
| 24 | `mini-beef-meatballs` | Izgara Köfte Topları | Mini Grilled Meatballs | `topping_center` | 58 | 5 | `comfort,meat,tomato` / `seafood,sweet` | Small pyramid of caramelized browned mini beef meatballs flecked with parsley |
| 25 | `crispy-beef-bacon` | Çıtır Dana Bacon | Crispy Beef Bacon | `topping_rim` | 64 | 0 | `smoky,meat,comfort` / `seafood,fresh` | Crisscrossed stack of wavy sizzling-crisp mahogany-brown beef bacon strips |
| 26 | `smoked-beef-brisket` | Füme Dana Kaburga | Smoked Beef Brisket | `topping_center` | 84 | 0 | `smoky,luxury,meat` / `seafood,sweet` | Tender thick slices of slow-smoked beef brisket with dark peppery bark and glistening smoky pink ring |
| 27 | `parma-prosciutto` | Parma Prosciuttosu | Prosciutto di Parma | `topping_center` | 82 | 0 | `italian,luxury,artisan,meat` / `chaos,sweet` | Delicate loosely draped rosettes of translucent rose-pink Prosciutto di Parma with ivory fat ribbons |
| 28 | `flaked-tuna-chunks` | Ton Balığı Parçaları | Flaked Tuna Chunks | `topping_center` | 48 | 12 | `seafood,fresh` / `meat,chicken,sweet` | Dark ceramic bowl filled with chunky olive-oil packed flaked pink tuna chunks and a lemon wedge on the side |
| 29 | `grilled-tiger-prawns` | Izgara Kaplan Karidesi | Grilled Tiger Prawns | `topping_center` | 80 | 0 | `seafood,luxury,fresh` / `meat,sweet` | Four plump char-grilled coral-orange tiger prawns curled nicely with tail shells intact and garlic herb glaze |
| 30 | `sliced-button-mushrooms` | Dilimlenmiş Kültür Mantarı | Sliced Button Mushrooms | `topping_rim` | 50 | 0 | `classic,truffle,fresh` / `sweet` | Pile of cleanly sliced fresh cremini and white button mushrooms showing dark gills and cream caps |
| 31 | `green-bell-pepper-rings` | Yeşil Biber Halkaları | Green Bell Pepper Rings | `topping_rim` | 42 | 0 | `fresh,comfort,turkish` / `luxury,sweet` | Crisp glossy bright-green sliced bell pepper rings stacked at slight angles |
| 32 | `golden-sweet-corn` | Tatlı Mısır Taneleri | Golden Sweet Corn | `topping_rim` | 40 | 10 | `comfort,turkish,chicken` / `italian,luxury` | Small dark stoneware bowl heaped with glistening bright golden sweet corn kernels |

### Sheet 3 — Veggies & Herbs (6) + Luxury Heroes (3) + Party Traps (7) [Items 33–48]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (DSLR Prop) |
|---|---|---|---|---|---|---|---|---|
| 33 | `black-olives-bowl` | Siyah Zeytin Dilimleri | Sliced Black Olives | `topping_rim` | 48 | 0 | `classic,fresh,italian` / `sweet` | Small rustic clay dish overflowing with glossy sliced dark black Kalamata and pitted olives |
| 34 | `roasted-red-peppers` | Közlenmiş Kırmızı Biber | Roasted Red Peppers | `topping_rim` | 54 | 0 | `smoky,fresh,artisan` / `sweet` | Folded glossy strips of fire-roasted crimson red bell pepper with authentic blackened char blisters |
| 35 | `vine-cherry-tomatoes` | Dalında Çeri Domates | Vine Cherry Tomatoes | `topping_rim` | 56 | 0 | `classic,fresh,italian,tomato` / `chaos` | Vibrant cluster of shiny ruby-red cherry tomatoes still attached to a fresh green vine stem |
| 36 | `pickled-jalapeno-slices` | Turşu Jalapeño Dilimleri | Pickled Jalapeño Slices | `topping_rim` | 52 | 5 | `spicy,fresh,chicken` / `sweet` | Heap of bright olive-green pickled jalapeño pepper rings with seeds visible |
| 37 | `marinated-artichoke-hearts` | Marine Enginar Kalbi | Marinated Artichoke Hearts | `topping_rim` | 66 | 0 | `italian,artisan,fresh` / `chaos,comfort` | Quartered tender marinated artichoke hearts glistening with herb-infused olive oil |
| 38 | `fresh-basil-bunch` | Taze Fesleğen Demeti | Fresh Basil Bunch | `garnish_top` | 58 | 0 | `classic,fresh,italian,herbal` / `chaos,sweet` | Lush compact bouquet of fresh glossy green Italian sweet basil leaves tied neatly at the stems |
| 39 | `perigord-black-truffle` | Siyah Périgord Trüfü | Périgord Black Truffle | `garnish_top` | 92 | 0 | `truffle,luxury,artisan` / `chaos,sweet` | Whole gnarled diamond-textured black Périgord truffle beside three paper-thin marbled shaved truffle slices |
| 40 | `osetra-caviar-tin` | Osetra Havyar Kutusu | Osetra Caviar Tin | `garnish_top` | 94 | 5 | `luxury,seafood` / `comfort,chaos,sweet` | Open round blue-and-gold metal caviar tin brimming with glossy dark amber-black Osetra caviar pearls and a small mother-of-pearl spoon |
| 41 | `edible-gold-leaf-sheets` | Yenilebilir 24 Ayar Altın Yaprak | Edible 24K Gold Leaf | `garnish_top` | 88 | 15 | `luxury` / `comfort,classic` | Small dark velvet-lined jeweler's box/booklet open to display shimmering crinkled 24-karat edible gold leaf sheets with brass culinary tweezers |
| 42 | `giant-pineapple-rings` | Dev Ananas Halkaları | Giant Pineapple Rings | `topping_center` | 24 | 72 | `sweet,chaos` / `italian,classic,luxury` | Thick stack of three oversized juicy bright-yellow canned pineapple rings with distinct center holes showing `#888C94` gray through the hole |
| 43 | `gummy-bear-pile` | Jelibon Ayıcık Yığını | Gummy Bear Pile | `garnish_top` | 14 | 92 | `sweet,chaos` / `italian,meat,cheese,seafood` | Comical glistening heap of colorful translucent red, green, yellow, and orange gummy bears |
| 44 | `chocolate-hazelnut-spread` | Çikolatalı Fındık Kreması Kavanozu | Chocolate Hazelnut Spread Jar | `sauce_base` | 22 | 78 | `sweet,chaos` / `tomato,meat,seafood,spicy` | Open unbranded glass jar of thick glossy chocolate hazelnut spread with a metal butter knife scooping a rich swirl (ZERO brand text/logos) |
| 45 | `whole-raw-garlic-bulb` | Bütün Çiğ Sarımsak Başı | Whole Raw Garlic Bulb | `topping_center` | 20 | 75 | `chaos,spicy` / `sweet,luxury` | Large unpeeled papery white-and-purple raw whole garlic bulb with dry root tendrils and one loose unpeeled clove beside it |
| 46 | `anchovy-mountain` | Ançüez Yığını | Mountain of Anchovies | `topping_center` | 26 | 68 | `seafood,chaos` / `sweet,chicken,comfort` | Unhinged glistening mound of oily silver-brown cured anchovy fillets piled tightly on a small dark tin lid |
| 47 | `ketchup-mayo-bottles` | Ketçap ve Mayonez Şişeleri | Ketchup & Mayo Squeeze Bottles | `sauce_base` | 18 | 82 | `chaos,comfort` / `italian,luxury,artisan` | Classic diner pair of unbranded red ketchup and off-white mayonnaise plastic squeeze bottles standing side by side (ZERO text/labels) |
| 48 | `french-fries-mound` | Patates Kızartması Yığını | Mound of French Fries | `topping_rim` | 25 | 70 | `chaos,comfort` / `italian,luxury,seafood` | Overflowing classic red-and-white unbranded paper fry carton packed with crispy golden-salted french fries |

---

## 4. Execution Stages (Stages 0–8)

### Stage 0 — Pipeline Limit & Skill Update
1. Edit `tools/pipeline/src/overbid_pipeline/models.py` (line 62: `max_length=35` → `max_length=48`).
2. Edit `tools/pipeline/src/overbid_pipeline/generate_theme.py` (line 35: `(between 30 and 35)` → `(between 30 and 48)`).
3. Edit `.agents/skills/theme-asset-production/SKILL.md` (line 15: `30–35` → `30–48`).
4. Edit `tools/pipeline/tests/test_models.py` to test that a 48-item theme validates cleanly and a 49-item theme raises `ValidationError`.
5. **Verify:**
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run pytest -m "not live_llm"
   ```

### Stage 1 — Bilingual Manifest (`tools/pipeline/output/themes.json`)
1. Append `theme-pizza-craft` with all 48 items, natural bilingual `desc` and `bot_lines` (`onWin`, `onOverpay`, `onPass` — punchy culinary and party humor in both `tr` and `en`), and valid normalized coordinates (`scene_x`, `scene_y`, `scene_w >= 10`, `scene_x + scene_w <= 100`, `z_index` `1–40`).
2. **Verify:**
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline validate output/themes.json
   # Expected: Validated 4 themes with 142 total items.
   pnpm biome check --write tools/pipeline/output/themes.json
   ```

### Stage 2 — `16:9` Empty Stone-Oven Pizza Dough Backdrop (`bg.webp`)
1. Generate via `image-generator` subagent using this DSLR food-photography prompt:
   ```text
   Generate a 16:9 horizontal real-world culinary photograph shot on a Canon EOS R5 with a 50mm f/2.8 lens, warm artisan pizzeria kitchen lighting, shallow depth of field, and crisp physical food textures.
   Scene: 3/4 high-angle shot centered on a hand-stretched raw Neapolitan pizza dough round with an airy raised cornicione rim resting on a flour-dusted wooden pizza peel over a worn white-veined marble prep counter. The dough base is COMPLETELY EMPTY and bare (ZERO tomato sauce, ZERO cheese, ZERO toppings, ZERO herbs). In the softly blurred background, a glowing brick wood-fired dome oven radiates warm orange embers. ZERO loose props cluttering the foreground, ZERO people, ZERO text or watermarks.
   Style requirements: 100% authentic DSLR photography only — ZERO CGI, ZERO 3D render plastic gloss, ZERO 2D illustration or cartoon outlines.
   ```
2. Inspect via `read_file` (reject and regenerate if sauce/toppings appear on the dough or if CGI-looking).
3. Convert to WebP (`<= 280 KB`):
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run python -c "from pathlib import Path; from overbid_pipeline.process_assets import process_background_image; p = process_background_image(Path('<SRC_PNG>'), Path('raw_assets/r2/themes/pizza-craft/bg.webp'), max_width=1280); print(p, p.stat().st_size)"
   ```

### Stage 3 — Three `4×4` Studio Contact Sheets (`#888C94`)
1. Generate Sheet 1 (items `1–16`), Sheet 2 (items `17–32`), and Sheet 3 (items `33–48`) via `image-generator` using the Canon EOS R5 85mm f/8 flat softbox `#888C94` prompt template from `references/prompt-templates.md`, explicitly enforcing:
   - Food photography realism (natural gloss, condensation, crust/crumb/meat grain, NO plastic CGI).
   - **ZERO brand labels or text** (especially `chocolate-hazelnut-spread`, `ketchup-mayo-bottles`, `osetra-caviar-tin`, `french-fries-mound`).
   - Dark ceramic/stoneware ramekins for pale white sauces/cheeses (items `3`, `5`, `7`, `10`) so BiRefNet separates them crisply from `#888C94`.
   - Generous `#888C94` margin on all 4 sides of each `1/4` cell; pineapple ring center holes and open handles cleanly show `#888C94`.
2. **Visual Gate:** Inspect **all 3 contact sheets** via `read_file` before slicing. Regenerate any sheet with grid lines/bleed, text, clipped silhouettes, or CGI shading.

### Stage 4 — Memory-Safe BiRefNet Slicing & Targeted Rescue
1. Slice all 3 sheets with `overbid_pipeline.process_assets.slice_grid_sheet(..., rows=4, cols=4, use_rembg=True)` into `tools/pipeline/raw_assets/r2/themes/pizza-craft/items/`.
2. Verify `process_assets.py` retains `enable_mem_pattern = False` and `enable_cpu_mem_arena = False`.
3. **Rescue Watch-List:** Inspect and apply `rescue_thin_wire_cell` (or `alpha_matting=False` individual re-slice) if `alpha_matting_erode_size=8` erodes or leaves gray fill inside:
   - `calabrian-hot-honey` (clear glass jar)
   - `chocolate-hazelnut-spread` (glass jar + knife)
   - `edible-gold-leaf-sheets` (thin brass tweezers + gold foil)
   - `whole-raw-garlic-bulb` (pale papery white skin + root whiskers)
   - `fresh-basil-bunch` (fine leaf edges)
   - `giant-pineapple-rings` & `green-bell-pepper-rings` (center holes must be transparent, not `#888C94`).

### Stage 5 — Mandatory `#141821` Dark-Background Audit & Sparsity Scan
1. Render a `#141821` dark-background composite grid PNG at `tools/pipeline/raw_assets/test_birefnet/pizza-craft_dark_audit.png` sampling at least 16 tricky items (all pale cheeses/sauces, glass jars, garlic bulb, gold leaf, basil, pineapple rings, gummy bears, ketchup/mayo bottles, fries) and visually inspect via `read_file`.
2. Run completeness, byte-budget, dimension, and alpha-coverage scan across `tools/pipeline/raw_assets/r2/themes/pizza-craft/`:
   - `bg.webp`: exists, `<= 280 KB`, `1280×720` (or `<= 1280` wide)
   - All `48` item WebPs exist matching `themes.json`, each `<= 60 KB`, dimensions `>= 40×40`, alpha fill ratio `>= 8%`.
   - Fix every flawed cell before uploading.

### Stage 6 — Parallel R2 Upload, CORS Check & Idempotent D1 Seed
1. Upload all 49 WebPs under `tools/pipeline/raw_assets/r2/themes/pizza-craft/` to `overbid-assets` (`--content-type image/webp --remote`) in parallel (`ThreadPoolExecutor(max_workers=6)` with `cwd="apps/web"`).
2. Verify CORS + HTTP 200:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/pizza-craft/bg.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/pizza-craft/items/perigord-black-truffle.webp
   ```
3. Export idempotent D1 seed SQL:
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline export-seed --in-json output/themes.json --out-sql ../../apps/web/drizzle/seed_mvp_themes.sql
   ```
4. Apply seed locally and remotely (using `wrangler d1 execute`, **not** `migrations apply`):
   ```powershell
   $env:NO_D1_WARNING="true"
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --local
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_mvp_themes.sql --remote
   ```
5. Verify remote D1 row counts:
   ```powershell
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --command="SELECT slug, (SELECT COUNT(*) FROM items WHERE theme_id = themes.id) AS item_count FROM themes ORDER BY slug;" --remote
   # Expected: dream-room=32, pirate-ship=32, pizza-craft=48, zombie-crew=30
   ```

### Stage 7 — UI 4-Theme Grid Update, Smoke Test & Full Verification
1. Edit `apps/web/src/client/pages/HomePage.tsx`: add `pizza-craft` to `FALLBACK_THEMES`, change line 270 `sm:grid-cols-3` → `sm:grid-cols-2`.
2. Edit `apps/web/src/client/pages/LobbyPage.tsx`: add `pizza-craft` to `FALLBACK_THEMES`, change line 186 `grid-cols-3` → `grid-cols-2`.
3. Edit `apps/web/test/e2e-smoke.test.ts`: seed `createFallbackTheme("pizza-craft")` and assert `"pizza-craft"` in `/api/themes`.
4. Run full verification suite:
   ```powershell
   pnpm biome check .
   pnpm typecheck
   pnpm --filter @overbid/game-core test
   pnpm --filter @overbid/web test
   pnpm --filter @overbid/web build
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run pytest -m "not live_llm"
   ```
5. **Deploy Note:** D1 remote seed immediately exposes `pizza-craft` via `/api/themes`, while updating the `2×2` UI grid and `FALLBACK_THEMES` on `https://overbid.cewjh-i.workers.dev` requires `pnpm --filter @overbid/web exec wrangler deploy` (run only if the user requests/approves deployment).

### Stage 8 — Cleanup, Docs & Git Hygiene
1. Verify `git status` shows zero raw assets (`tools/pipeline/raw_assets/` is gitignored) and zero secrets.
2. Archive `docs/plans/active/theme-pizza.md` → `docs/plans/archive/theme-pizza.md`.
3. Update `docs/NOW.md` with the shipped `pizza-craft` theme summary (`4` themes, `142` items total).

---

## 5. Atomic Commit Plan

1. `feat(pipeline): raise theme item cap to 48 and add pizza-craft manifest`
2. `feat(web): seed pizza-craft theme and update 4-theme 2x2 selector UI`
3. `docs: archive pizza-craft theme plan and update NOW.md`

---

## 6. Pitfalls & Re-plan Triggers

- **Pale foods blending into `#888C94`:** `garlic-ranch-sauce`, `shredded-mozzarella`, `buffalo-mozzarella`, and `whole-raw-garlic-bulb` risk soft/eroded edges → keep dark ceramic ramekins/slate props in the sheet prompts and inspect all of them on `#141821` before uploading.
- **Hallucinated brand logos/text:** `chocolate-hazelnut-spread`, `ketchup-mayo-bottles`, `osetra-caviar-tin`, and `french-fries-mound` must stay completely unbranded → reject and regenerate any sheet containing readable logos/labels.
- **Interior ring holes:** `giant-pineapple-rings` and `green-bell-pepper-rings` must show transparency inside their center holes on `#141821`.
- **Windows `uv` PATH:** Always use `& "$env:USERPROFILE\.local\bin\uv.exe"` or `tools/pipeline/.venv/Scripts/*.exe`.
- **D1 Seed command:** Always use `wrangler d1 execute --file=drizzle/seed_mvp_themes.sql` (never `migrations apply`).
