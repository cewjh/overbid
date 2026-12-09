# Work Package 5 — Expand 2.5D `lakeside-camp` to 48 Items (+32) & Migrate to R2

- **Status:** Active — Ready for Execution
- **Milestone Target:** Expand 2-zone Live 2.5D theme `lakeside-camp` (*Gölde Kamp & Hayatta Kalma / Lakeside Wilderness Camp*) from `16 → 48` items (`34 shore_ground` + `14 lake_water`) via 2 new `4×4` DSLR sheets (`35°–40°` pitch), calibrate `realSizeCm` / `baselineY` / `aspectRatio` / foreshortening in `lakesideCampConfig.ts`, migrate all 49 WebPs (`bg.webp` + 48 items) from `apps/web/public/exp-assets/` to Cloudflare R2 (`themes/lakeside-camp/...`), and pass `sceneQualityGate.test.ts`.
- **Depends On:** Existing `lakeside-camp` backdrop & 16 items, [`tools/pipeline/scripts/build_exp_lakeside_camp.py`](../../../tools/pipeline/scripts/build_exp_lakeside_camp.py), [`apps/web/src/client/scene25d/lakesideCampConfig.ts`](../../../apps/web/src/client/scene25d/lakesideCampConfig.ts).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md) & [`references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. [`.agents/skills/scene-25d-quality/SKILL.md`](../../../.agents/skills/scene-25d-quality/SKILL.md)
> 6. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 7. This sub-plan (`docs/plans/active/expand-lakeside-camp-48.md`)

---

## 1. Locked Camera, 2-Zone Calibration & Trap Cap

- **`id`:** `"theme-lakeside-camp"` · **`slug`:** `"lakeside-camp"` · **`layout_mode`:** `"scene_slots"`
- **2.5D Multi-Zone Surfaces (Preserve existing polygons & water config):**
  - `shore_ground` (`surfaceMaterial: "solid"`, `containFootprint: true`, `SHORE_BOUNDARY_POLYGON`, `referenceSizeCm: 115`)
  - `lake_water` (`surfaceMaterial: "water"`, `containFootprint: true`, `LAKE_BOUNDARY_POLYGON`, `referenceSizeCm: 175`, `waterStyle`)
  - Keep existing `bg.webp` untouched.
- **Locked Camera Pitch & Waterline Rule (`scene-25d-quality/SKILL.md`):**
  - Every new item MUST match the `35°–40°` elevated 3/4 DSLR pitch on `#888C94` with ZERO floor shadows and ZERO text/logos.
  - Every `lake_water` vessel/float MUST be prompted with a **clean level waterline base** and paddles/oars/ropes resting inside or along the hull (never dangling below the keel) so `waterSurface.ts` reflections and meniscus blending remain grounded.
- **Count & Trap Totals (16 existing + 32 new = 48):**
  - Existing: `12 shore_ground` + `4 lake_water` = 16 (3 traps: `deflated-blue-air-mattress`, `soggy-cardboard-box-shelter`, `pink-flamingo-pool-float`).
  - Added (+32): `22 shore_ground` (20 quality + **2 Traps**) + `10 lake_water` (9 quality + **1 Trap**).
  - **Final 48 Totals:** `34 shore_ground` + `14 lake_water` = 48, **6 Traps max** (`<= 6` rule satisfied).
- **Zero Slug Collisions:** Zero overlap with `desert-island` or any of the other 8 themes.

---

## 2. Complete 32-Item Addition Roster (2× `4×4` Sheets, Items 17–48)

### Sheet 2 — `shore_ground` Shelter, Camp Kitchen & Gear (Items 17–32)

| # | Slug | TR / EN Name | Zone | Height | Size (cm) | Val / Trap | Synergy / Anti-Synergy | `35°–40°` DSLR Studio Cutout Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|---|---|---|
| 17 | `geodesic-stargazer-dome-tent` | Şeffaf Kubbeli Yıldız Çadırı / Clear Geodesic Stargazer Tent | `shore_ground` | `tall` | 220 | 94 / 0 | `shelter,comfort,luxury` / `trap` | Clear-paneled geodesic dome glamping tent with matte-charcoal aluminum frame ribs and warm woven floor rug inside *(watch-list: clear panels)* |
| 18 | `freestanding-cedar-camp-hammock` | Ahşap Ayaklı Kamp Hamağı / Freestanding Cedar Camp Hammock | `shore_ground` | `medium` | 165 | 84 / 0 | `shelter,comfort,classic` / `trap` | Curved oiled cedar-wood A-frame hammock stand cradling a forest-green and cream striped woven cotton camp hammock *(watch-list: wood arc)* |
| 19 | `rolltop-pine-camp-table` | Katlanır Çam Piknik Masası / Roll-Top Pine Camp Table | `shore_ground` | `medium` | 115 | 76 / 0 | `cooking,comfort,classic` / `trap` | Compact folding slat-top oiled pinewood camping table with brushed aluminum cross-braced legs *(watch-list: thin legs)* |
| 20 | `stacked-oak-firewood-rack` | Kuru Meşe Odunu Yığını / Stacked Dry Oak Firewood Rack | `shore_ground` | `low` | 95 | 64 / 0 | `fire,heat,classic` / `trap` | Black wrought-iron curved firewood cradle stacked neatly with split seasoned oak logs showing crisp bark and end-grain |
| 21 | `cast-iron-wilderness-grill` | Döküm Ayaklı Kamp Mangalı / Cast-Iron Tripod Wilderness Grill | `shore_ground` | `medium` | 105 | 80 / 0 | `cooking,fire,classic` / `trap` | Matte-black cast-iron kettle fire-bowl grill standing on three sturdy iron legs with wire cooking grate *(watch-list: wire grate)* |
| 22 | `dual-burner-propane-camp-stove` | Çift Ocaklı Kamp Mutfağı / Dual-Burner Folding Camp Kitchen | `shore_ground` | `medium` | 92 | 78 / 0 | `cooking,tech,comfort` / `trap` | Olive-green folding suitcase dual-burner camp stove standing on detachable legs with brass regulator knobs (ZERO labels) |
| 23 | `expedition-canvas-rucksack` | Kanvas Keşif Sırt Çantası & Mat / Waxed Canvas Expedition Rucksack | `shore_ground` | `medium` | 78 | 66 / 0 | `explore,shelter,classic` / `trap` | Heavy olive waxed-canvas and saddle-leather expedition backpack with rolled wool blanket strapped neatly across the bottom |
| 24 | `chopping-stump-splitting-axe` | Odun Yarma Kütüğü & Balta / Oak Chopping Stump & Splitting Axe | `shore_ground` | `medium` | 82 | 70 / 0 | `fire,heat,classic` / `trap` | Thick seasoned bark-on oak chopping block stump with a forged steel hickory-handle splitting axe embedded upright into the top |
| 25 | `down-alpine-sleeping-roll` | Kaz Tüyü Kamp Uyku Tulumu / Down Alpine Sleeping Bag Roll | `shore_ground` | `low` | 95 | 68 / 0 | `shelter,comfort,heat` / `trap` | Plush terracotta-and-charcoal baffled down mummy sleeping bag partially unrolled cleanly over an olive insulated foam pad |
| 26 | `privacy-camp-shower-tent` | Portatif Kamp Duşu Kabini / Tall Portable Camp Shower Cabin | `shore_ground` | `tall` | 185 | 74 / 0 | `comfort,shelter,tech` / `trap` | Tall upright forest-green and slate pop-up camp shower enclosure tent with black zippered doorway and solar water bag on roof |
| 27 | `copper-thermos-enamel-set` | Bakır Termos & Emaye Kupa Seti / Copper Vacuum Thermos & Mug Set | `shore_ground` | `low` | 42 | 56 / 0 | `cooking,classic,comfort` / `trap` | Brushed-copper insulated expedition vacuum flask standing beside two speckled forest-green enamel camp mugs (unbranded) |
| 28 | `canvas-campfire-director-bench` | İki Kişilik Kanvas Kamp Bankı / Two-Seat Wooden Canvas Camp Bench | `shore_ground` | `medium` | 125 | 75 / 0 | `comfort,fire,guitar` / `trap` | Double-wide folding hardwood and khaki heavy-canvas loveseat camp bench with padded armrests |
| 29 | `cast-iron-campfire-waffle-iron` | Döküm Kamp Waffle & Tost Kiti / Cast-Iron Campfire Pie & Waffle Iron | `shore_ground` | `low` | 55 | 62 / 0 | `cooking,fire,classic` / `trap` | Twin long-handled seasoned black cast-iron campfire sandwich & waffle pie irons resting neatly beside a canvas storage pouch |
| 30 | `tripod-stargazing-telescope` | Üç Ayaklı Gökyüzü Teleskobu / Brass Tripod Stargazing Telescope | `shore_ground` | `tall` | 145 | 86 / 0 | `explore,light,classic` / `trap` | Deep-emerald and brass refractor sky telescope mounted on an extended ash-wood tripod with eyepiece *(watch-list: tripod legs)* |
| 31 | `cedar-fly-fishing-rod-rack` | Ahşap Olta & Makara Standı / Cedar Fly-Fishing Rod & Tackle Stand | `shore_ground` | `tall` | 130 | 79 / 0 | `fishing,lake,classic` / `trap` | Compact A-frame cedar wood fishing rack holding two graphite fly rods with brass reels and a woven wicker creel basket *(watch-list: thin rods)* |
| 32 | `solar-campsite-string-post` | Güneş Enerjili Kamp Işık Direği / Solar Campsite Lantern Pole | `shore_ground` | `tall` | 155 | 72 / 0 | `light,tech,comfort` / `trap` | Matte-black weighted tripod campsite pole topped with a mini solar head and three warm Edison-style hanging camp bulbs *(watch-list: thin pole & wire)* |

### Sheet 3 — Remaining `shore_ground` (6) & All New `lake_water` Vessels/Props (10) [Items 33–48]

| # | Slug | TR / EN Name | Zone | Height | Size (cm) | Val / Trap | Synergy / Anti-Synergy | `35°–40°` DSLR Studio Cutout Spec (`#888C94`, Level Waterline for Lake, Zero Text) |
|---|---|---|---|---|---|---|---|---|
| 33 | `loyal-golden-camp-dog` | Sadık Golden Kamp Köpeği / Loyal Golden Retriever on Camp Mat | `shore_ground` | `medium` | 90 | 88 / 0 | `comfort,explore,classic` / `trap` | Editorial DSLR portrait of a friendly golden retriever wearing a red bandana sitting calmly upright on a small folded plaid camp mat |
| 34 | `vintage-wood-field-radio` | Ahşap Gövdeli Retro Kamp Radyosu / Vintage Wood Field Shortwave Radio | `shore_ground` | `low` | 46 | 60 / 0 | `tech,classic,guitar` / `trap` | Portable walnut-cased retro shortwave field radio with brass tuning dials, leather carry strap, and slim silver antenna *(watch-list: antenna)* |
| 35 | `wooden-archery-target-stand` | Ahşap Okçuluk Hedefi & Yay Standı / Straw Archery Target & Recurve Stand | `shore_ground` | `tall` | 140 | 77 / 0 | `explore,classic,fishing` / `trap` | Coiled straw archery target boss on a 3-legged wooden easel with an unbranded laminated wood recurve bow resting beside it *(watch-list: tripod/bow)* |
| 36 | `enameled-wilderness-med-box` | Emaye Kamp İlk Yardım Sandığı / Enameled Steel Wilderness First-Aid Chest | `shore_ground` | `low` | 52 | 71 / 0 | `shelter,comfort,tech` / `trap` | Hinged olive-and-cream enameled steel wilderness medical box with chrome latches and plain red cross emblem only (ZERO words) |
| 37 | `collapsed-broken-pole-tent` | Direği Kırılmış Çökmüş Çadır / Collapsed Broken-Pole Tent Wreck | `shore_ground` | `low` | 135 | 15 / 86 | `trap` / `shelter,comfort` | Sad deflated puddle of torn bright-blue nylon tent fabric with snapped splintered fiberglass poles poking out haphazardly |
| 38 | `broken-desk-lamp-in-woods` | Ormanın Ortasında Kırık Masa Lambası / Corded Broken Office Desk Lamp | `shore_ground` | `medium` | 58 | 14 / 88 | `trap` / `light,tech` | Dented green banker's/office metal desk lamp with cracked glass shade and coiled two-prong electrical wall plug cord |
| 39 | `varnished-pine-rowboat` | Vernikli Çam Ahşap Göl Sandalı / Varnished Pine Lake Rowboat | `lake_water` | `low` | 260 | 92 / 0 | `lake,fishing,classic` / `trap` | Classic clinker-built varnished pine wooden lake rowboat at clean level waterline base with two wooden oars tucked neatly inside gunwales |
| 40 | `bamboo-touring-paddleboard` | Bambu Stand-Up Paddleboard / Bamboo Wood Touring Paddleboard | `lake_water` | `low` | 220 | 78 / 0 | `lake,explore,comfort` / `trap` | Sleek honey-bamboo veneer stand-up paddleboard flat on clean level waterline with black traction pad and paddle laid flat atop deck |
| 41 | `pontoon-angler-float-craft` | Şişme Katamaran Balıkçı Platformu / Inflatable Pontoon Angler Float | `lake_water` | `medium` | 210 | 83 / 0 | `lake,fishing,comfort` / `trap` | Olive-and-charcoal twin-pontoon inflatable angler craft with elevated folding seat, rod holders, and level waterline base |
| 42 | `floating-cedar-picnic-pontoon` | Yüzer Ahşap Piknik Salı / Floating Cedar Lake Picnic Raft | `lake_water` | `low` | 195 | 80 / 0 | `lake,cooking,comfort` / `trap` | Buoyant slatted red-cedar square floating lake raft on dark pontoons with built-in low wooden cooler table and level waterline |
| 43 | `swan-pedal-lake-boat` | Kuğu Şeklinde Pedallı Deniz Bisikleti / Classic White Swan Pedal Boat | `lake_water` | `medium` | 215 | 73 / 5 | `lake,comfort,explore` / `trap` | Charming white molded fiberglass twin-seat swan pedal lake boat with orange beak and clean level waterline base *(watch-list: white silhouette)* |
| 44 | `buoyant-brass-lake-beacon` | Yüzer Pirinç Göl Feneri / Floating Brass Lake Beacon Buoy | `lake_water` | `medium` | 95 | 64 / 0 | `lake,light,classic` / `trap` | Traditional red-and-brass miniature lake marker buoy topped with a warm caged glass lantern sitting level at waterline *(watch-list: glass cage)* |
| 45 | `classic-wooden-sail-dinghy` | Küçük Ahşap Yelkenli Dinghy / Classic Wooden Lake Sail Dinghy | `lake_water` | `tall` | 240 | 90 / 0 | `lake,explore,classic` / `trap` | Handsome varnished mahogany small lake sail dinghy with cream canvas triangular sail raised and clean level waterline hull *(watch-list: rigging)* |
| 46 | `carved-wooden-mallard-decoys` | Oyma Ahşap Yüzer Ördek Ailesi / Carved Wood Floating Mallard Decoys | `lake_water` | `low` | 90 | 54 / 5 | `lake,classic,fishing` / `trap` | Trio of hand-carved painted cedar mallard duck decoys grouped tightly at a clean flat waterline base |
| 47 | `wooden-lakeside-floating-dock-raft` | Ahşap Yüzer Güneşlenme İskelesi / Floating Timber Swim Deck Raft | `lake_water` | `low` | 230 | 85 / 0 | `lake,comfort,shelter` / `trap` | Weathered golden-teak floating lake swim deck platform with corner rope cleats and folded canvas sun mat on top, flat waterline base |
| 48 | `giant-rubber-bath-ducky` | Dev Sarı Plastik Banyo Ördeği / Giant Yellow Inflatable Bath Ducky | `lake_water` | `medium` | 125 | 18 / 80 | `trap,lake` / `classic,fishing` | Ridiculously oversized glossy bright-yellow vinyl bathtub ducky float with wide orange bill sitting level on waterline |

---

## 3. Execution, R2 Migration & Quality Gate Stages

### Stage 1 — Generate 2× `4×4` Studio Contact Sheets (`35°–40°` DSLR Pitch)
1. Generate Sheet 2 (`items 17–32`) and Sheet 3 (`items 33–48`) via `image-generator` on seamless `#888C94`.
2. Explicitly enforce **clean level waterline** with zero dangling oars/ropes below the keel for items `39–48`, and **ZERO text/logos** across all cells.
3. Visually inspect both sheets via `read_file` before slicing.

### Stage 2 — Upgrade `build_exp_lakeside_camp.py` & Slice/Measure All 48 Items
1. Update `tools/pipeline/scripts/build_exp_lakeside_camp.py`:
   - Add items `17–48` to `ITEMS_SPEC` with bilingual copy, `zone` (`shore_ground` / `lake_water`), `height_class`, `physical_scale`, `real_size_cm`, `synergy_tags`, `anti_synergy_tags`, `slot_key`.
   - Slice `sheet_raw_2` + `sheet_raw_3` and preserve/migrate the existing `16` item WebPs + `bg.webp` into gitignored `tools/pipeline/raw_assets/r2/themes/lakeside-camp/`.
   - Switch `BG_KEY = "themes/lakeside-camp/bg.webp"` and `r2Key = "themes/lakeside-camp/items/<slug>.webp"` in generated `lakesideCampConfig.ts` and `seed_exp_lakeside_camp.sql`.
2. Run BiRefNet slicing & rescue (`geodesic-stargazer-dome-tent` clear panes, `tripod-stargazing-telescope`, `cedar-fly-fishing-rod-rack`, `solar-campsite-string-post`, `classic-wooden-sail-dinghy` rigging, `swan-pedal-lake-boat` white contour).
3. Render and visually inspect `tools/pipeline/raw_assets/test_birefnet/lakeside-camp_expand48_dark_audit.png` on `#141821` via `read_file`. Verify all 48 WebPs (`<= 60 KB`, `>= 40×40`, `>= 8%` alpha).

### Stage 3 — R2 Migration Upload, CORS Check & Idempotent D1 Seed
1. Upload all 49 WebPs (`bg.webp` + 48 items) in parallel (`--content-type image/webp --remote`) to R2 `overbid-assets` at `themes/lakeside-camp/...`.
2. Verify CORS + HTTP `200 OK` on `bg.webp`, a shore item, and a water item:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/lakeside-camp/bg.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/lakeside-camp/items/varnished-pine-rowboat.webp
   ```
3. Apply `apps/web/drizzle/seed_exp_lakeside_camp.sql` locally and remotely, verifying `lakeside-camp = 48`.
4. Update `lakeside-camp` `bgR2Key` in `apps/web/src/client/lib/fallbackThemes.ts` to `"themes/lakeside-camp/bg.webp"`.
5. Delete `apps/web/public/exp-assets/themes/lakeside-camp/` ONLY after R2 CORS + untainted browser `<canvas>` PNG export pass.

### Stage 4 — 2.5D Quality Gate, Sandbox & Full Verification
1. Run `apps/web/test/sceneQualityGate.test.ts` (`250` combos/theme) ensuring `0` `OUT_OF_ZONE` (`containFootprint: true` inside `SHORE_BOUNDARY_POLYGON` & `LAKE_BOUNDARY_POLYGON`), `SCALE_INVERSION`, `OCCLUDED_ITEM`, or `VIEWPORT_CLIP` failures.
2. Add an expanded preset in `ExpSceneSandboxPage.tsx` exercising multiple new shore + water props together (`geodesic-stargazer-dome-tent`, `cast-iron-wilderness-grill`, `loyal-golden-camp-dog`, `varnished-pine-rowboat`, `classic-wooden-sail-dinghy`, `giant-rubber-bath-ducky`).
3. Run full verification suite + global slug uniqueness check + `/exp/scene` browser screenshot inspection (verify `waterSurface.ts` wave reflections, cool deep-water shadows, and meniscus blending on new boats).
4. Stop for user sign-off before `wrangler deploy` or `git push`.

### Stage 5 — Archive & Atomic Commits
Move `docs/plans/active/expand-lakeside-camp-48.md` → `docs/plans/archive/expand-lakeside-camp-48.md`, update `docs/NOW.md`, and commit atomically.

---

## 4. Pitfalls & Re-plan Triggers
- **Wide lake vessels escaping `LAKE_BOUNDARY_POLYGON` (`containFootprint: true`):** Boats `195–260 cm` (`varnished-pine-rowboat`, `classic-wooden-sail-dinghy`, `wooden-lakeside-floating-dock-raft`) must calibrate `physicalScale` and `realSizeCm` with horizontal foreshortening so `x ± halfBaseW` stays inside `LAKE_BOUNDARY_POLYGON` even when 4+ lake items appear together.
- **White swan pedal boat & clear geodesic dome:** `swan-pedal-lake-boat` and `geodesic-stargazer-dome-tent` need clean edge contrast against `#888C94` — inspect closely on `#141821` and apply `rescue_thin_wire_cell` if transparent panes or white highlights erode.
- **Re-plan if:** `sceneQualityGate.test.ts` reports persistent `OUT_OF_ZONE` or `OCCLUDED_ITEM` when 6 `lake_water` items are drawn simultaneously (tune `LAKE_SURFACE.baseItemWidthRatio` or `physicalScale` bounds and add a regression test to `sceneQuality.test.ts` red-first).
