# Theme Plan — Private Garage (`car-garage`, 48 Vehicles)

- **Status:** Shipped
- **Milestone Target:** 5th Playable Auction Theme (`car-garage`) + 5-Theme UI Grid Update
- **Depends On:** None

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 4. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. This plan (`docs/plans/active/theme-car-garage.md`)

> **Windows Toolchain & Secret Notes:**
> - If `uv` is not on default `PATH`, invoke `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` or call `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe` directly.
> - Local secrets live at `tools/pipeline/.env` (Python pipeline) and `apps/web/.dev.vars` (Wrangler/Worker) — no root `.dev.vars` is used.
> - Cloudflare targets: R2 bucket `overbid-assets`, public base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Locked Theme Identity & Design Decisions

- **`id`:** `"theme-car-garage"`
- **`slug`:** `"car-garage"`
- **`title`:** `{ "tr": "Özel Garaj", "en": "Private Garage" }`
- **`desc`:** `{ "tr": "Boş özel garajını Türkiye yollarının günlük efsaneleri, tanıdık premium araçlar, ikonik süper sporlar ve garajı sabote eden absürt tekerlekli tuzaklarla doldur.", "en": "Fill your empty private garage with everyday street legends, familiar luxury cruisers, iconic supercars, and absurd wheeled party traps." }`
- **`layout_mode`:** `"scene_slots"`
- **`aspect_ratio`:** `"16:9"`
- **`bg_r2_key`:** `"themes/car-garage/bg.webp"`
- **`slot_key` taxonomy (normalized metadata for `CollectionShowcase`):** `bay_hero`, `bay_left`, `bay_center`, `bay_right`, `bay_utility` (keep `scene_x + scene_w <= 100`, `scene_w >= 10`, `z_index` `1–40`).
- **Item Count:** **48** (exact `3 × 16` contact sheets, zero empty trailing cells). `tools/pipeline/src/overbid_pipeline/models.py` already supports `min_length=30, max_length=48`.
- **Tier Breakdown (verified against `models.py` validators):**
  - Star tier (`base_value >= 70`): **14** (`>= 8` required)
  - Mid tier (`31 <= base_value <= 69`): **26** (`>= 12` required)
  - Cheap / Trap tier (`base_value <= 30 or trap_score >= 65`): **8** (`>= 5` required)
  - Slug collisions against existing 142 items (`dream-room`, `pirate-ship`, `zombie-crew`, `pizza-craft`): **0** (`ride-on-lawn-tractor` intentionally avoids `broken-lawnmower`).
- **Studio Angle & Plate Standard (`pizza-craft` lessons):**
  - Every vehicle is photographed at a consistent **front-left 3/4 diagonal DSLR studio angle**, facing front-left, centered cleanly with generous `#888C94` padding on all 4 sides, zero cast floor shadows, and **completely blank unmarked license plates** (zero letters, digits, or hallucinated brand text/decals).
  - High-contrast paint finishes are chosen to separate cleanly from the `#888C94` mid-gray sweep; dark/black cars (`rolls-royce-phantom`, `mercedes-amg-g63`, `vw-passat`, `mercedes-e-class`) and open-frame traps (`rusted-junkyard-chassis`, `village-patpat-cart`, `resort-golf-cart`, `fairground-bumper-car`, `warehouse-forklift`) are explicitly tracked on the `#141821` audit & `alpha_matting=False` rescue watch-list.
- **UI Theme Selector Layout (5 Themes):**
  - `apps/web/src/client/pages/HomePage.tsx`: add `car-garage` to `FALLBACK_THEMES` and update theme grid `grid-cols-1 sm:grid-cols-2` → `grid-cols-2 sm:grid-cols-3` (5 themes fit cleanly in a compact `3 + 2` two-row layout).
  - `apps/web/src/client/pages/LobbyPage.tsx`: add `car-garage` to `FALLBACK_THEMES` and keep `grid-cols-2` for readable card width in the `lg:col-span-5` sidebar.
  - `apps/web/test/e2e-smoke.test.ts`: seed `createFallbackTheme("car-garage")` and assert all 5 themes in `/api/themes`.
- **Server Scope Guard:** `apps/web/src/server/judge/promptBuilder.ts` and `apps/web/src/server/scene/renderer.ts` are dynamic/theme-agnostic and read directly from D1; do **not** modify them unless live testing reveals a real defect.

---

## 2. File Scope

### Manifest & Seed
- `tools/pipeline/output/themes.json` *(append `theme-car-garage` with 48 bilingual items; total becomes 5 themes / 190 items)*
- `apps/web/drizzle/seed_mvp_themes.sql` *(regenerated via `overbid-pipeline export-seed`)*

### Gitignored Local Assets (NEVER Commit)
- `tools/pipeline/raw_assets/r2/themes/car-garage/bg.webp`
- `tools/pipeline/raw_assets/r2/themes/car-garage/items/<slug>.webp` *(48 WebP files)*
- `tools/pipeline/raw_assets/test_birefnet/car-garage_dark_audit.png`

### Frontend & Tests
- `apps/web/src/client/pages/HomePage.tsx` *(add `car-garage` to `FALLBACK_THEMES` + line 278 `grid-cols-1 sm:grid-cols-2` → `grid-cols-2 sm:grid-cols-3`)*
- `apps/web/src/client/pages/LobbyPage.tsx` *(add `car-garage` to `FALLBACK_THEMES`, keep `grid-cols-2`)*
- `apps/web/test/e2e-smoke.test.ts` *(seed & assert `car-garage` alongside the 4 existing themes)*

### Docs (Final Step)
- Move `docs/plans/active/theme-car-garage.md` → `docs/plans/archive/theme-car-garage.md`
- Update `docs/NOW.md` *(5 themes, 190 total items)*

---

## 3. Complete 48-Vehicle Roster & 3-Sheet Batch Plan

### Sheet 1 — Supercars & Ultra Luxury Stars (14) + Sport Icons (2) [Items 1–16]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (Front-Left 3/4 DSLR, Blank Plate) |
|---|---|---|---|---|---|---|---|---|
| 1 | `ferrari-488-gtb` | Ferrari 488 GTB | Ferrari 488 GTB | `bay_hero` | 94 | 0 | `supercar,italian,sport` / `commercial,chaos,slow` | Glossy bright Rosso Corsa red mid-engine Italian supercar coupe, sculpted side air intakes, dark forged alloy wheels, completely blank unmarked license plate |
| 2 | `lamborghini-huracan` | Lamborghini Huracán | Lamborghini Huracán | `bay_hero` | 95 | 0 | `supercar,italian,sport` / `commercial,chaos,slow` | Vivid bright yellow angular Italian V10 supercar coupe, low wedge nose, hexagonal styling cues, black multi-spoke wheels, completely blank unmarked license plate |
| 3 | `porsche-911-gt3` | Porsche 911 GT3 | Porsche 911 GT3 | `bay_hero` | 90 | 0 | `supercar,german,sport` / `commercial,chaos,slow` | Bright Shark Blue German track-focused sports coupe, classic round headlights, vented hood, swan-neck rear wing, satin black center-lock wheels, blank plate |
| 4 | `rolls-royce-phantom` | Rolls-Royce Phantom | Rolls-Royce Phantom | `bay_hero` | 96 | 0 | `luxury,british` / `commercial,chaos,daily` | Deep gloss obsidian black ultra-luxury British flagship limousine sedan, tall vertical brushed chrome grille, crisp upright silhouette, polished alloy wheels, blank plate *(rescue watch-list)* |
| 5 | `mercedes-amg-g63` | Mercedes-AMG G63 | Mercedes-AMG G63 | `bay_left` | 88 | 5 | `luxury,german,suv` / `chaos,slow` | Deep satin black boxy German luxury performance SUV, round LED headlamps, exposed door hinges, side exhausts, matte dark multi-spoke wheels, blank plate *(rescue watch-list)* |
| 6 | `bentley-continental-gt` | Bentley Continental GT | Bentley Continental GT | `bay_hero` | 86 | 0 | `luxury,british,sport` / `commercial,chaos,slow` | Deep British Racing Green luxury grand tourer coupe, twin crystal-cut round headlights, wide chrome mesh grille, sculpted muscular rear haunches, blank plate |
| 7 | `aston-martin-db11` | Aston Martin DB11 | Aston Martin DB11 | `bay_hero` | 85 | 0 | `luxury,british,sport` / `commercial,chaos,slow` | Metallic sapphire blue British luxury grand tourer coupe, low clamshell hood, swept roofline, bright diamond-turned alloy wheels, blank plate |
| 8 | `mclaren-720s` | McLaren 720S | McLaren 720S | `bay_hero` | 92 | 0 | `supercar,british,sport` / `commercial,chaos,slow` | Vivid Papaya Orange aerodynamic British supercar, deeply sculpted eye-socket headlights, dark glass teardrop canopy, lightweight dark alloys, blank plate |
| 9 | `audi-r8-v10` | Audi R8 V10 | Audi R8 V10 | `bay_center` | 84 | 0 | `supercar,german,sport` / `commercial,chaos,slow` | Pearl glacier white mid-engine German supercar coupe, contrasting black carbon sideblades, sharp angular LED headlamps, dark forged wheels, blank plate |
| 10 | `bmw-m4-competition` | BMW M4 Competition | BMW M4 Competition | `bay_center` | 80 | 0 | `german,sport,luxury` / `commercial,chaos,slow` | Isle of Man emerald green aggressive German sports coupe, sculpted hood, dark carbon roof, bronze-black forged wheels, blank plate |
| 11 | `mercedes-amg-gt` | Mercedes-AMG GT | Mercedes-AMG GT | `bay_center` | 82 | 0 | `supercar,german,sport` / `commercial,chaos,slow` | Bright solar yellow long-hood German V8 sports coupe, wide vertical slatted front grille, rearward cabin stance, black multi-spoke wheels, blank plate |
| 12 | `range-rover-autobiography` | Range Rover Autobiography | Range Rover Autobiography | `bay_left` | 78 | 0 | `luxury,british,suv` / `chaos,slow` | Deep midnight navy blue full-size British luxury SUV, clean minimalist flush bodywork, contrasting gloss black floating roof, satin silver accents, blank plate |
| 13 | `ferrari-f40` | Ferrari F40 | Ferrari F40 | `bay_hero` | 96 | 0 | `supercar,italian,classic,sport` / `commercial,chaos,electric` | Classic bright red 1980s Italian wedge supercar, pop-up headlight covers, NACA hood ducts, tall integrated rear wing, five-spoke star wheels, blank plate |
| 14 | `porsche-taycan-turbo-s` | Porsche Taycan Turbo S | Porsche Taycan Turbo S | `bay_right` | 76 | 0 | `luxury,german,electric,sport` / `chaos,turkish_classic` | Frozen light ice-blue sleek four-door German electric performance sedan, teardrop headlamps, sculpted front air curtains, two-tone aero wheels, blank plate |
| 15 | `nissan-gtr-r35` | Nissan GT-R R35 | Nissan GT-R R35 | `bay_center` | 68 | 0 | `japanese,sport` / `commercial,chaos,slow` | Deep Bayside royal blue Japanese twin-turbo coupe, muscular boxed fenders, aggressive front splitter, integrated rear wing, dark multi-spoke alloys, blank plate |
| 16 | `ford-mustang-gt` | Ford Mustang GT | Ford Mustang GT | `bay_center` | 64 | 5 | `american,sport` / `commercial,chaos,electric` | Bright crimson red American V8 muscle coupe, twin matte black racing stripes over hood and roof, sculpted fastback profile, blank plate |

### Sheet 2 — Premium Daily, Classics & Turkish Daily Legends [Items 17–32]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (Front-Left 3/4 DSLR, Blank Plate) |
|---|---|---|---|---|---|---|---|---|
| 17 | `mercedes-e-class` | Mercedes-Benz E-Serisi | Mercedes-Benz E-Class | `bay_left` | 66 | 0 | `luxury,german,daily` / `chaos,slow` | Deep midnight obsidian navy executive German luxury sedan, crisp chrome grille surround, refined three-box sedan profile, bright multi-spoke alloys, blank plate *(rescue watch-list)* |
| 18 | `bmw-3-series` | BMW 3 Serisi | BMW 3 Series | `bay_center` | 62 | 0 | `german,sport,daily` / `chaos,slow` | Metallic Portimao bright blue sporty German compact executive sedan, sharp twin-style LED headlights, M-sport dark lower intake trim, blank plate |
| 19 | `audi-a6-sedan` | Audi A6 Sedan | Audi A6 Sedan | `bay_left` | 64 | 0 | `luxury,german,daily` / `chaos,slow` | Pearl glacier white refined German executive sedan, wide hexagonal slatted grille, sharp body shoulder crease, polished alloy wheels, blank plate |
| 20 | `volvo-xc90` | Volvo XC90 | Volvo XC90 | `bay_left` | 65 | 0 | `luxury,suv,daily` / `chaos,turkish_classic` | Denim dark blue Scandinavian luxury three-row SUV, crisp upright proportions, horizontal T-shaped headlight signature, chrome grille bars, blank plate |
| 21 | `tesla-model-s` | Tesla Model S | Tesla Model S | `bay_right` | 63 | 5 | `american,electric,luxury` / `chaos,turkish_classic` | Glossy deep cherry-red sleek American electric fastback sedan, smooth grille-less front nose, flush door handles, dark turbine wheels, blank plate |
| 22 | `jeep-wrangler-rubicon` | Jeep Wrangler Rubicon | Jeep Wrangler Rubicon | `bay_left` | 60 | 0 | `american,suv` / `luxury,chaos` | Bright Firecracker red boxy off-road 4x4 SUV, matte black wheel fender flares, round headlamps, upright windshield, chunky knobby all-terrain tires, blank plate |
| 23 | `mini-cooper-s` | Mini Cooper S | Mini Cooper S | `bay_right` | 54 | 0 | `british,sport,daily` / `commercial,chaos` | Chili red compact British 3-door hatchback with crisp white roof, white mirror caps, round chrome-ringed headlights, compact playful stance, blank plate |
| 24 | `vw-golf-gti` | Volkswagen Golf GTI | Volkswagen Golf GTI | `bay_center` | 58 | 0 | `german,sport,daily` / `commercial,chaos` | Pure white iconic German 5-door hot hatchback, thin red accent stripe across front grille, honeycomb lower bumper, red brake calipers behind dark alloys, blank plate |
| 25 | `classic-vw-beetle` | Klasik VW Vosvos | Classic VW Beetle | `bay_right` | 52 | 5 | `german,classic` / `supercar,chaos` | Pastel turquoise-blue vintage rounded 1960s German compact classic car, curved fenders, chrome bumpers, round bug-eye headlights, whitewall tires, blank plate |
| 26 | `togg-t10x` | Togg T10X | Togg T10X | `bay_center` | 56 | 0 | `turkish_classic,electric,suv,daily` / `chaos,slow` | Anadolu metallic crimson-red modern Turkish C-segment electric SUV, vertical sculpted dark front grille, sleek silver roof rails, two-tone diamond-cut alloys, blank plate |
| 27 | `vw-passat` | Volkswagen Passat | Volkswagen Passat | `bay_center` | 50 | 5 | `german,daily,turkish_classic` / `chaos,supercar` | Deep gloss black German D-segment business & family sedan, crisp chrome window trim, wide horizontal slatted front grille, bright silver multi-spoke alloys, blank plate *(rescue watch-list)* |
| 28 | `honda-civic-sedan` | Honda Civic Sedan | Honda Civic Sedan | `bay_right` | 46 | 0 | `japanese,daily,sport` / `chaos,luxury` | Pearl white sporty Japanese compact sedan, sleek fastback C-pillar roofline, sharp modern headlights, dark gunmetal alloy wheels, blank plate |
| 29 | `toyota-corolla-sedan` | Toyota Corolla Sedan | Toyota Corolla Sedan | `bay_right` | 44 | 0 | `japanese,daily` / `chaos,supercar` | Warm bronze-champagne metallic reliable Japanese four-door compact sedan, clean understated grille, crisp silver alloys, blank plate |
| 30 | `fiat-egea-sedan` | Fiat Egea Sedan | Fiat Egea Sedan | `bay_right` | 38 | 10 | `italian,daily,turkish_classic` / `supercar,luxury` | Solid bright white practical Turkish-built compact four-door sedan, simple chrome-flecked grille, clean sensible family proportions, silver alloys, blank plate |
| 31 | `renault-megane-sedan` | Renault Megane Sedan | Renault Megane Sedan | `bay_right` | 42 | 0 | `daily,turkish_classic` / `supercar,chaos` | Deep metallic cosmos blue sleek European compact sedan, distinctive C-shaped daytime running light signature, sculpted hood lines, blank plate |
| 32 | `renault-clio-hatchback` | Renault Clio | Renault Clio | `bay_right` | 36 | 5 | `daily` / `supercar,luxury` | Bright metallic Valencia orange-red agile European 5-door subcompact city hatchback, sculpted side door panels, sporty compact stance, blank plate |

### Sheet 3 — Turkish Daily & Folk Legends (8) + Absurd Wheeled Party Traps (8) [Items 33–48]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (Front-Left 3/4 DSLR, Blank Plate) |
|---|---|---|---|---|---|---|---|---|
| 33 | `skoda-octavia` | Skoda Octavia | Skoda Octavia | `bay_left` | 45 | 0 | `daily,german` / `supercar,chaos` | Bright Race Blue European family liftback sedan, crisp crystalline angular headlamps, clean horizontal chrome grille border, blank plate |
| 34 | `hyundai-tucson` | Hyundai Tucson | Hyundai Tucson | `bay_left` | 48 | 0 | `suv,daily` / `chaos,turkish_classic` | Deep forest-teal metallic modern compact crossover SUV, geometric faceted body creases, parametric front grille lights, blank plate |
| 35 | `ford-focus-hatchback` | Ford Focus Hatchback | Ford Focus Hatchback | `bay_right` | 40 | 0 | `daily,american` / `luxury,chaos` | Bright cobalt blue sporty five-door compact hatchback, athletic sweeping front fenders, dark mesh grille, blank plate |
| 36 | `fiat-doblo` | Fiat Doblo | Fiat Doblo | `bay_utility` | 34 | 18 | `commercial,daily,turkish_classic` / `supercar,luxury` | Solid crisp white tall-roof Turkish family & light commercial MPV van, big side windows, sliding side door track, durable matte black bumper accents, blank plate |
| 37 | `ford-transit-van` | Ford Transit Panelvan | Ford Transit Cargo Van | `bay_utility` | 32 | 15 | `commercial,daily` / `supercar,luxury,sport` | Crisp plain white full-size commercial cargo panel van, high roof, windowless steel cargo side panels, rugged matte black front bumper, steel wheels, ZERO side text/decals, blank plate |
| 38 | `tofas-sahin` | Tofaş Şahin | Tofaş Şahin | `bay_center` | 40 | 15 | `turkish_classic,classic,daily` / `luxury,electric` | Classic solid white boxy 1990s Turkish rear-wheel-drive four-door sedan, crisp square corners, rectangular glass headlights, matte black plastic grille and bumpers, simple retro steel hubcaps, blank plate |
| 39 | `tofas-dogan-slx` | Tofaş Doğan SLX | Tofaş Doğan SLX | `bay_center` | 44 | 12 | `turkish_classic,classic,daily` / `luxury,electric` | Deep metallic burgundy-maroon 1990s Turkish boxy four-door sedan, body-colored bumpers with front fog lamps, crisp chrome side strip, vintage 5-spoke retro alloys, blank plate |
| 40 | `renault-12-toros` | Renault 12 Toros | Renault 12 Toros | `bay_utility` | 36 | 14 | `turkish_classic,classic,commercial` / `luxury,electric,supercar` | Cream-white rugged vintage 1990s station wagon estate car, sloping rear roofline, black roof rack rails, high suspension clearance, matte black utilitarian bumpers, blank plate |
| 41 | `pink-kids-power-car` | Pembe Akülü Çocuk Arabası | Pink Kids Battery Car | `bay_utility` | 12 | 92 | `chaos,electric,slow` / `supercar,luxury,sport,german` | Tiny glossy bubblegum-pink molded plastic ride-on toddler electric convertible toy car, miniature steering wheel, tiny clear windscreen, chunky black hollow plastic wheels, ZERO stickers/text |
| 42 | `rusted-junkyard-chassis` | Paslı Hurda Araç Şasisi | Rusted Junkyard Car Shell | `bay_utility` | 10 | 95 | `chaos,slow` / `luxury,supercar,daily,sport` | Heavily oxidized orange-brown rusted empty vintage car body shell missing hood and window glass, peeled faded paint patches, resting unevenly on mismatched flat worn tires, open window frames cleanly showing `#888C94` gray *(rescue watch-list)* |
| 43 | `yellow-tow-truck` | Sarı Oto Çekici Kamyon | Yellow Flatbed Tow Truck | `bay_utility` | 24 | 74 | `commercial,chaos` / `supercar,luxury` | Bright safety-yellow commercial flatbed car-recovery tow truck, amber roof strobe lightbar, tilted heavy-duty galvanized steel winch carrier bed, ZERO side lettering, blank plate |
| 44 | `ride-on-lawn-tractor` | Çim Biçme Traktörü | Ride-On Lawn Tractor | `bay_utility` | 18 | 84 | `chaos,slow` / `supercar,luxury,sport` | Bright garden-green and yellow compact ride-on lawnmower tractor, small front hood, exposed steering wheel, black padded vinyl seat, chunky ribbed turf tires, ZERO logos |
| 45 | `village-patpat-cart` | Üç Tekerlekli Köy Patpatı | Three-Wheel Farm Patpat | `bay_utility` | 16 | 86 | `chaos,turkish_classic,slow,commercial` / `luxury,supercar,electric` | Rustic weathered red-and-blue open-frame rural diesel agricultural tiller cart, wide steering handlebars, exposed cast-iron engine block, wooden plank cargo flatbed, three chunky rubber tires, open gaps showing `#888C94` gray *(rescue watch-list)* |
| 46 | `resort-golf-cart` | Tatil Köyü Golf Arabası | Resort Golf Cart | `bay_utility` | 22 | 76 | `chaos,electric,slow` / `supercar,sport,turkish_classic` | Cream-white open-sided four-wheel electric golf buggy, flat roof canopy on slender black support struts, tan vinyl bench seat, clear folding windshield, open cabin sides cleanly showing `#888C94` gray *(rescue watch-list)* |
| 47 | `fairground-bumper-car` | Lunapark Çarpışan Arabası | Fairground Bumper Car | `bay_utility` | 14 | 90 | `chaos,electric,slow` / `luxury,daily,suv` | Glossy metallic turquoise-and-red retro carnival dodgem bumper car encircled by thick heavy black rubber crash bumper ring, steering wheel, tall thin metal rear power pole *(rescue watch-list)* |
| 48 | `warehouse-forklift` | Sarı Depo Forklifti | Yellow Warehouse Forklift | `bay_utility` | 26 | 70 | `commercial,chaos,slow` / `supercar,luxury,sport` | Compact industrial safety-yellow counterbalance warehouse forklift, open black tubular steel overhead roll cage cleanly showing `#888C94` gray inside, dual vertical steel lifting mast and front forks, solid rubber wheels, ZERO decals *(rescue watch-list)* |

---

## 4. Execution Stages (Stages 1–8)

> Note: `tools/pipeline/src/overbid_pipeline/models.py` already enforces `min_length=30, max_length=48`, so no Stage 0 schema limit edit is required.

### Stage 1 — Bilingual Manifest (`tools/pipeline/output/themes.json`)
1. Append `theme-car-garage` with all 48 vehicles, natural bilingual `desc` and `bot_lines` (`onWin`, `onOverpay`, `onPass` — car-culture & Turkish daily-driver humor in both `tr` and `en`, e.g., Passat prestige, Doblo family hauling, Şahin rear-wheel spirit, Toros mountain durability, pink battery car roasts), and valid normalized coordinates (`scene_x`, `scene_y`, `scene_w >= 10`, `scene_x + scene_w <= 100`, `z_index` `1–40`).
2. **Verify:**
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline validate output/themes.json
   # Expected: Validated 5 themes with 190 total items.
   pnpm biome check --write tools/pipeline/output/themes.json
   ```

### Stage 2 — `16:9` Empty Private Garage Backdrop (`bg.webp`)
1. Generate via `image-generator` subagent using this architectural DSLR photography prompt:
   ```text
   Generate a 16:9 horizontal real-world architectural photograph shot on a Canon EOS R5 with a 35mm f/4 lens, crisp natural ambient and warm architectural LED lighting, and realistic physical materials.
   Scene: Interior wide-angle view of a COMPLETELY EMPTY luxury modern private collector's garage. Smooth polished charcoal-gray epoxy concrete floor with subtle realistic overhead light reflections, architectural poured-concrete walls accented with warm vertical oak wood slats, recessed ceiling linear LED light strips, and wide frosted-glass sectional garage doors along the back wall. ZERO cars, ZERO motorcycles, ZERO toolboxes, ZERO loose props cluttering the foreground, ZERO people, ZERO text or watermarks.
   Style requirements: 100% authentic DSLR photography only — ZERO CGI, ZERO 3D render plastic gloss, ZERO 2D illustration or cartoon outlines.
   ```
2. Visually inspect via `read_file` (reject and regenerate if any car, toolbox, or clutter appears inside the garage or if CGI-looking).
3. Convert to WebP (`<= 280 KB`):
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run python -c "from pathlib import Path; from overbid_pipeline.process_assets import process_background_image; p = process_background_image(Path('<SRC_PNG>'), Path('raw_assets/r2/themes/car-garage/bg.webp'), max_width=1280); print(p, p.stat().st_size)"
   ```

### Stage 3 — Three `4×4` Studio Contact Sheets (`#888C94`)
1. Generate Sheet 1 (items `1–16`), Sheet 2 (items `17–32`), and Sheet 3 (items `33–48`) via `image-generator` using the Canon EOS R5 85mm f/8 flat softbox `#888C94` prompt template from `references/prompt-templates.md`, explicitly enforcing:
   - **Consistent Camera Angle:** Every single vehicle photographed from the same **front-left 3/4 diagonal studio angle**, facing toward the bottom-left of its cell.
   - **Blank Plates & Zero Text:** **Completely blank, unmarked license plates** (no letters, digits, or country tags) and **ZERO side decals, logos, or stickers** (especially on `ford-transit-van`, `yellow-tow-truck`, `pink-kids-power-car`, `ride-on-lawn-tractor`, `warehouse-forklift`).
   - **Flat `#888C94` Sweep:** ZERO cast floor shadows, ZERO ground reflections, ZERO vignettes, ZERO grid lines, and generous `#888C94` margin around all 4 sides of every `1/4` quadrant.
   - **Open Cavities:** Open roll cages, golf-cart cab openings, rusted window frames, and farm cart struts must cleanly reveal `#888C94` gray inside openings.
2. **Visual Gate:** Inspect **all 3 contact sheets** via `read_file` before slicing. Regenerate any sheet with readable plate text, floor shadows, inconsistent angles, clipped bumpers/wings, or CGI shading.

### Stage 4 — Memory-Safe BiRefNet Slicing & Dark-Car/Open-Frame Rescue
1. Slice all 3 sheets with `overbid_pipeline.process_assets.slice_grid_sheet(..., rows=4, cols=4, use_rembg=True)` into `tools/pipeline/raw_assets/r2/themes/car-garage/items/`.
2. Verify `process_assets.py` retains `enable_mem_pattern = False` and `enable_cpu_mem_arena = False`.
3. **Rescue Watch-List:** Inspect and apply `rescue_thin_wire_cell` (`alpha_matting=False` + corner-gray color-distance mask from `references/prompt-templates.md`) on any cell where `alpha_matting_erode_size=8` erodes dark paint, tire/underbody edges, or thin struts, or leaves `#888C94` inside open frames:
   - Dark/black paint vehicles: `rolls-royce-phantom`, `mercedes-amg-g63`, `vw-passat`, `mercedes-e-class`, `range-rover-autobiography`
   - Open-frame / thin-pole vehicles: `rusted-junkyard-chassis`, `village-patpat-cart`, `resort-golf-cart`, `fairground-bumper-car`, `warehouse-forklift`

### Stage 5 — Mandatory `#141821` Dark-Background Audit & Sparsity Scan
1. Render a `#141821` dark-background composite grid PNG at `tools/pipeline/raw_assets/test_birefnet/car-garage_dark_audit.png` sampling at least 16 tricky vehicles (all dark/black cars, white Turkish daily cars, open-frame traps, bumper-car pole, forklift cage, rusted chassis) and visually inspect via `read_file`.
2. Run completeness, byte-budget, dimension, and alpha-coverage scan across `tools/pipeline/raw_assets/r2/themes/car-garage/`:
   - `bg.webp`: exists, `<= 280 KB`, `1280×720` (or `<= 1280` wide)
   - All `48` item WebPs exist matching `themes.json`, each `<= 60 KB`, dimensions `>= 40×40`, alpha fill ratio `>= 8%`.
   - Fix every flawed cell before uploading.

### Stage 6 — Parallel R2 Upload, CORS Check & Idempotent D1 Seed
1. Upload all 49 WebPs under `tools/pipeline/raw_assets/r2/themes/car-garage/` to `overbid-assets` (`--content-type image/webp --remote`) in parallel (`ThreadPoolExecutor(max_workers=6)` with `cwd="apps/web"`).
2. Verify CORS + HTTP 200:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/car-garage/bg.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/car-garage/items/ferrari-488-gtb.webp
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
   # Expected: car-garage=48, dream-room=32, pirate-ship=32, pizza-craft=48, zombie-crew=30
   ```

### Stage 7 — UI 5-Theme Grid Update, Smoke Test & Full Verification
1. Edit `apps/web/src/client/pages/HomePage.tsx`: add `car-garage` (`Özel Garaj` / `Private Garage`) to `FALLBACK_THEMES`, change line 278 `grid-cols-1 sm:grid-cols-2` → `grid-cols-2 sm:grid-cols-3`.
2. Edit `apps/web/src/client/pages/LobbyPage.tsx`: add `car-garage` (`Özel Garaj` / `Private Garage`) to `FALLBACK_THEMES`, keep `grid-cols-2` for compact sidebar readability.
3. Edit `apps/web/test/e2e-smoke.test.ts`: seed `createFallbackTheme("car-garage")` and assert `"car-garage"` alongside the 4 existing themes in `/api/themes`.
4. Run full verification suite:
   ```powershell
   pnpm biome check .
   pnpm typecheck
   pnpm --filter @overbid/game-core test
   pnpm --filter @overbid/web test
   pnpm --filter @overbid/web build
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run pytest -m "not live_llm"
   ```
5. **Approval Gate:** Stop and report all test, typecheck, build, CORS, and D1 row count outputs to the user and ask for explicit approval before running `wrangler deploy` or `git commit / push`.

### Stage 8 — Cleanup, Docs & Git Hygiene (After Approval)
1. Verify `git status` shows zero raw assets (`tools/pipeline/raw_assets/` is gitignored) and zero secrets.
2. Archive `docs/plans/active/theme-car-garage.md` → `docs/plans/archive/theme-car-garage.md`.
3. Update `docs/NOW.md` with the shipped `car-garage` theme summary (`5` themes, `190` items total).
4. Run `pnpm --filter @overbid/web exec wrangler deploy` and commit atomically.

---

## 5. Atomic Commit Plan

1. `feat(pipeline): add car-garage 48-vehicle bilingual manifest`
2. `feat(web): seed car-garage theme and update 5-theme selector UI`
3. `docs: archive car-garage theme plan and update NOW.md`

---

## 6. Pitfalls & Re-plan Triggers

- **Hallucinated license plates or decals:** Any readable letters/digits on license plates or side logos on `ford-transit-van`, `yellow-tow-truck`, `warehouse-forklift`, `pink-kids-power-car`, or `ride-on-lawn-tractor` → reject and regenerate sheet.
- **Dark paint / tire underbody erosion:** `slice_grid_sheet` uses `alpha_matting=True` (`erode_size=8`), which can nibble dark tires or black/navy cars (`rolls-royce-phantom`, `mercedes-amg-g63`, `vw-passat`, `mercedes-e-class`) → inspect on `#141821` and rescue with `alpha_matting=False` + corner-gray color-distance mask.
- **Open-frame cavities retaining `#888C94` gray:** `warehouse-forklift` roll cage, `resort-golf-cart` open cabin, `village-patpat-cart` frame, `rusted-junkyard-chassis` empty windows, and `fairground-bumper-car` rear pole must cleanly reveal `#141821` through openings on dark audit.
- **Inconsistent camera angle:** All 48 vehicles must face the same **front-left 3/4 diagonal angle** so the `CollectionShowcase` grid looks cohesive.
- **Windows `uv` PATH & D1 Seed rule:** Always use `& "$env:USERPROFILE\.local\bin\uv.exe"` (or `tools/pipeline/.venv/Scripts/*.exe`) and `wrangler d1 execute --file=drizzle/seed_mvp_themes.sql` (never `migrations apply`).
