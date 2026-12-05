# Theme Plan — Desert Island Survival (`desert-island`, 48 Items)

- **Status:** Shipped
- **Milestone Target:** 6th Playable Auction Theme (`desert-island`) + 6-Theme UI Fallback & Test Update
- **Depends On:** None

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 4. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 5. This plan (`docs/plans/active/theme-desert-island.md`)

> **Windows Toolchain & Secret Notes:**
> - If `uv` is not on default `PATH`, invoke `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` or call `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe` directly.
> - Local secrets live at `tools/pipeline/.env` (Python pipeline) and `apps/web/.dev.vars` (Wrangler/Worker) — no root `.dev.vars` is used.
> - Cloudflare targets: R2 bucket `overbid-assets`, public base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Locked Theme Identity & Design Decisions

- **`id`:** `"theme-desert-island"`
- **`slug`:** `"desert-island"`
- **`title`:** `{ "tr": "Issız Ada Hayatta Kalma", "en": "Desert Island Survival" }`
- **`desc`:** `{ "tr": "Issız bir tropik adaya düştün: akıllı bir kurtuluş kiti mi, lüks bir kumsal kampı mı, yoksa AI Jüri'yi kahkahaya boğacak bir hayatta kalma faciası mı kuracaksın?", "en": "Stranded on a desert island: build a smart rescue kit, a luxury beach resort, or an absurd survival disaster that cracks up the AI Judge." }`
- **`layout_mode`:** `"scene_slots"`
- **`aspect_ratio`:** `"16:9"`
- **`bg_r2_key`:** `"themes/desert-island/bg.webp"`
- **`slot_key` taxonomy (normalized metadata for `CollectionShowcase`):** `beach_hero`, `camp_zone`, `shore_gear`, `pack_tools`, `absurd_wreck` (keep `scene_x + scene_w <= 100`, `scene_w >= 10`, `z_index` `1–40`).
- **Content Scope:** **Items-only** (zero live animals/humans) so all 3 studio sheets share a cohesive DSLR physical-product photography language.
- **Item Count:** **48** (exact `3 × 16` contact sheets, zero empty trailing cells). `tools/pipeline/src/overbid_pipeline/models.py` already supports `min_length=30, max_length=48`.
- **Tier Breakdown (verified against `models.py` validators):**
  - Star tier (`base_value >= 70`): **14** (`>= 8` required)
  - Mid tier (`31 <= base_value <= 69`): **28** (`>= 12` required)
  - Budget practical basics (`26 <= base_value <= 30`, `trap_score <= 5`): **2**
  - Absurd Island Traps (`trap_score >= 65`, `base_value 14–24`): **4**
  - Combined `cheap_or_trap` (`base_value <= 30 or trap_score >= 65`): **6** (`>= 5` required)
  - Slug collisions against existing 190 items (`dream-room`, `pirate-ship`, `zombie-crew`, `pizza-craft`, `car-garage`): **0** (`punctured-pink-flamingo`, `woven-palm-hammock`, `carbon-speargun-kit`, `motorized-inflatable-boat`, `emergency-ration-buckets`, `portable-solar-station`, `waterproof-trauma-chest` intentionally avoid all existing slugs).
- **Synergy Tag Taxonomy (zero overlap per item):**
  - `escape`, `water`, `power`, `shelter`, `food`, `survival`, `luxury`, `morale`, `chaos`
- **DSLR Studio & Unbranded Standard (`pizza-craft` & `car-garage` lessons):**
  - Flat seamless `#888C94` mid-gray sweep, Canon EOS R5 85mm f/8 flat softbox lighting, ZERO floor shadows, ZERO grid lines, generous margin on all 4 sides of each `1/4` quadrant.
  - **ZERO brand logos, ZERO readable words/text** on bottles, screens, cans, volleyballs, medical cases, or book covers.
  - Thin-wire/mesh/rope/antenna/glass watch-list tracked explicitly for `#141821` dark audit & `rescue_thin_wire_cell` (`alpha_matting=False` + corner-gray color-distance mask).
- **UI Theme Selector Layout (6 Themes — Exact Symmetry):**
  - `apps/web/src/client/pages/HomePage.tsx`: add `desert-island` to `FALLBACK_THEMES`; keep existing `grid-cols-2 sm:grid-cols-3` (renders exact `3×2` on desktop, `2×3` on mobile).
  - `apps/web/src/client/pages/LobbyPage.tsx`: add `desert-island` to `FALLBACK_THEMES`; keep existing `grid-cols-2` in the `lg:col-span-5` sidebar (renders exact `2×3` with readable cards).
  - `apps/web/test/e2e-smoke.test.ts`: seed `createFallbackTheme("desert-island")` and assert all 6 themes in `/api/themes`.
- **Server Scope Guard:** `apps/web/src/server/judge/promptBuilder.ts` and `apps/web/src/server/scene/renderer.ts` are dynamic/theme-agnostic and read directly from D1; do **not** modify them unless live testing reveals a real defect.

---

## 2. File Scope

### Manifest & Seed
- `tools/pipeline/output/themes.json` *(append `theme-desert-island` with 48 bilingual items; total becomes 6 themes / 238 items)*
- `apps/web/drizzle/seed_mvp_themes.sql` *(regenerated via `overbid-pipeline export-seed`)*

### Gitignored Local Assets (NEVER Commit)
- `tools/pipeline/raw_assets/r2/themes/desert-island/bg.webp`
- `tools/pipeline/raw_assets/r2/themes/desert-island/items/<slug>.webp` *(48 WebP files)*
- `tools/pipeline/raw_assets/test_birefnet/desert-island_dark_audit.png`

### Frontend & Tests
- `apps/web/src/client/pages/HomePage.tsx` *(add `desert-island` to `FALLBACK_THEMES`; keep `grid-cols-2 sm:grid-cols-3`)*
- `apps/web/src/client/pages/LobbyPage.tsx` *(add `desert-island` to `FALLBACK_THEMES`; keep `grid-cols-2`)*
- `apps/web/test/e2e-smoke.test.ts` *(seed & assert `desert-island` alongside the 5 existing themes)*

### Docs (Final Step)
- Move `docs/plans/active/theme-desert-island.md` → `docs/plans/archive/theme-desert-island.md`
- Update `docs/NOW.md` *(6 themes, 238 total items)*

---

## 3. Complete 48-Item Roster & 3-Sheet Batch Plan

### Sheet 1 — Survival & Escape Heroes (14) + Top Practical Tools (2) [Items 1–16]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (DSLR Prop, Zero Text/Logos) |
|---|---|---|---|---|---|---|---|---|
| 1 | `solar-water-desalinator` | Güneş Panelli Tatlı Su Arıtıcısı | Solar Water Desalinator | `camp_zone` | 95 | 0 | `water,survival,power` / `chaos` | Compact dark-navy marine solar seawater desalinator unit with tilted dark silicon solar lid, clear collection spout, and coiled clear intake hose *(watch-list: clear tube)* |
| 2 | `rugged-satellite-phone` | Uydu Telefonu | Rugged Satellite Phone | `pack_tools` | 96 | 0 | `escape,survival,power` / `chaos` | Heavy-duty matte black-and-safety-orange armored satellite handset with thick stubby external antenna extended and plain dark unbranded keypad *(watch-list: antenna)* |
| 3 | `motorized-inflatable-boat` | Şişme Motorlu Bot | Motorized Inflatable Boat | `shore_gear` | 94 | 0 | `escape,luxury` / `chaos` | Sturdy bright rescue-orange and charcoal heavy rubber inflatable dinghy with dark wooden slat floor and compact black outboard motor mounted on transom |
| 4 | `bamboo-sail-raft` | Yelkenli Bambu Sal | Bamboo Sail Raft | `shore_gear` | 84 | 0 | `escape,survival` / `chaos,luxury` | Hand-lashed thick golden bamboo log raft bound with dark hemp rope, wooden mast, and unfurled cream woven canvas square sail *(watch-list: rigging lines)* |
| 5 | `portable-solar-station` | Taşınabilir Solar Jeneratör | Portable Solar Power Station | `camp_zone` | 88 | 0 | `power,survival,luxury` / `chaos` | Rugged matte-slate and warm-amber portable lithium power station box with sturdy top carry handle, dark AC/USB ports, and folded dark solar panel leaning behind it |
| 6 | `luxury-glamping-tent` | Lüks Safari Kamp Çadırı | Luxury Glamping Canvas Tent | `beach_hero` | 86 | 0 | `shelter,luxury,morale` / `chaos` | Structured cream-and-terracotta heavy cotton bell glamping tent with wooden center pole, rolled-back doorway showing warm woven rug inside, zero ground shadow |
| 7 | `carbon-speargun-kit` | Profesyonel Zıpkın & Dalma Seti | Pro Speargun & Diving Kit | `shore_gear` | 82 | 0 | `food,survival` / `chaos` | Matte carbon-fiber underwater speargun with stainless steel spear shaft resting diagonally beside a dark rubber diving weight belt *(watch-list: thin spear shaft)* |
| 8 | `waterproof-trauma-chest` | Tıbbi Müdahale Sandığı | Waterproof Medical Trauma Chest | `pack_tools` | 85 | 0 | `survival` / `chaos` | Rugged hard-shell crimson red waterproof medical pelicase with black locking latches and a clean plain white cross emblem only (ZERO words or text) |
| 9 | `epirb-flare-rescue-kit` | İşaret Fişeği & EPIRB Kurtarma Kiti | Marine Flare & EPIRB Rescue Kit | `pack_tools` | 90 | 0 | `escape,survival` / `chaos` | Open dark waterproof rescue box displaying three bright safety-orange marine hand flares, a compact yellow-and-black EPIRB beacon with antenna, and a brass whistle *(watch-list: antenna)* |
| 10 | `rainwater-purifier-tower` | Yağmur Suyu Toplama & Filtre Kulesi | Rainwater Collector & Filter Tower | `camp_zone` | 78 | 0 | `water,shelter,survival` / `chaos` | Olive-drab heavy collapsible canvas rainwater funnel frame draining into a brushed stainless-steel gravity filter canister with small brass spigot |
| 11 | `emergency-ration-buckets` | 30 Günlük Acil Erzak Varili | 30-Day Emergency Ration Barrel | `camp_zone` | 76 | 0 | `food,survival` / `chaos,luxury` | Sealed military-olive heavy-duty waterproof food barrel with black clamp lid and two unbranded foil ration pouches stacked neatly in front (ZERO text/labels) |
| 12 | `expedition-sea-kayak` | Keşif Deniz Kayağı | Expedition Sea Kayak | `shore_gear` | 80 | 0 | `escape,morale` / `chaos` | Sleek sunlit-yellow touring sea kayak photographed at 3/4 diagonal angle with black cockpit coaming, dark deck bungee cords, and carbon double-blade paddle resting across it |
| 13 | `bamboo-shelter-kit` | Bambu Barınak Kurulum Kiti | Bamboo Shelter Builder Kit | `beach_hero` | 74 | 0 | `shelter,survival` / `chaos` | Neatly strapped bundle of cut golden bamboo poles, woven palm-thatch roofing panels, and dark sisal lashing twine ready for shelter assembly |
| 14 | `heavy-duty-fishing-crate` | Profesyonel Balıkçılık Sandığı | Pro Deep-Sea Fishing Tackle Box | `shore_gear` | 72 | 0 | `food,survival` / `chaos` | Open deep-teal waterproof tackle box revealing colorful metallic fishing lures, heavy braided line spools, and a compact carbon spinning reel beside it |
| 15 | `machete-flint-set` | Pala ve Çakmaktaşı Seti | Forged Machete & Ferro Rod Set | `pack_tools` | 68 | 0 | `survival,food,shelter` / `chaos` | Hand-forged dark-steel bushcraft machete with riveted walnut handle resting beside a thick black ferrocerium firestarter rod and orange paracord lanyard |
| 16 | `marine-binoculars-compass` | Deniz Dürbünü ve Pirinç Pusula | Marine Binoculars & Brass Compass | `pack_tools` | 64 | 0 | `escape,survival` / `chaos` | Rugged rubber-armored navy marine binoculars with green coated glass lenses paired beside an open antique polished brass sighting compass (unmarked dial) |

### Sheet 2 — Practical Survival, Camp, Cooking & Utility Gear (16) [Items 17–32]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (DSLR Prop, Zero Text/Logos) |
|---|---|---|---|---|---|---|---|---|
| 17 | `cast-iron-dutch-oven` | Döküm Kamp Tenceresi | Cast-Iron Camp Dutch Oven | `camp_zone` | 62 | 0 | `food,survival` / `chaos` | Heavy matte-black seasoned cast-iron camping Dutch oven with three short legs, flanged lid, and curved steel wire bail handle *(watch-list: dark matte + wire bail)* |
| 18 | `woven-palm-hammock` | Örgü Kumsal Hamağı | Woven Cotton Beach Hammock | `beach_hero` | 58 | 0 | `shelter,morale,luxury` / `chaos` | Warm terracotta-and-sand striped thick woven cotton beach hammock slung gently between dark teak spreader bars with braided end loops *(watch-list: rope loops)* |
| 19 | `waterproof-lantern-pair` | Su Geçirmez Kamp Feneri Seti | Waterproof Solar Lantern Pair | `camp_zone` | 56 | 0 | `power,shelter,survival` / `chaos` | Pair of olive-green and copper rugged camping lanterns with clear protective glass globes, warm unlit LED filaments, and dark metal carry handles *(watch-list: clear glass & handles)* |
| 20 | `forged-camp-hatchet` | Dövme Kamp Baltası | Forged Bushcraft Camp Hatchet | `pack_tools` | 60 | 0 | `shelter,survival` / `chaos` | Hand-forged dark carbon-steel bushcraft hatchet with curved oiled hickory wood handle and stitched brown leather blade sheath resting beside head |
| 21 | `hand-cast-fishing-net` | El Örgüsü Balıkçı Ağı | Hand-Cast Weighted Fishing Net | `shore_gear` | 63 | 0 | `food,survival` / `chaos` | Draped thick tan-and-navy knotted nylon cast fishing net gathered cleanly into a compact teardrop silhouette with dark lead rim weights *(watch-list: mesh edges)* |
| 22 | `gravity-water-filter` | Yerçekimli Su Filtresi Torbası | Gravity Micro-Filter Water Bag | `camp_zone` | 66 | 0 | `water,survival` / `chaos` | Translucent smoked-blue heavy TPU hanging water reservoir bag connected via dark silicone hose to a matte-black inline hollow-fiber filter cartridge *(watch-list: hose)* |
| 23 | `insulated-cooler-chest` | İzolasyonlu Soğutucu Sandık | Heavy-Duty Insulated Cooler Chest | `camp_zone` | 54 | 5 | `food,luxury` / `chaos` | Thick-walled seafoam-green and charcoal rotomolded hard cooler box with black rubber T-latches and rope side handles (ZERO brand embossing) |
| 24 | `all-weather-sleeping-bag` | Dört Mevsim Uyku Tulumu | All-Weather Ripstop Sleeping Bag | `beach_hero` | 55 | 0 | `shelter,survival` / `chaos` | Plush rust-orange and dark-charcoal baffled mummy sleeping bag half-unrolled to show dark olive thermal lining, crisp fabric creases |
| 25 | `mosquito-canopy-net` | Cibinlik & Böcek Koruma Tülü | Tropical Mosquito Canopy Net | `beach_hero` | 52 | 0 | `shelter,survival` / `chaos` | Olive-trimmed fine dark-charcoal tropical mosquito canopy net suspended neatly from a bent bamboo hoop ring with folded olive storage pouch beside it *(watch-list: fine mesh)* |
| 26 | `folding-camp-grill` | Katlanabilir Kamp Izgarası | Folding Steel Campfire Grill | `camp_zone` | 50 | 0 | `food,morale` / `chaos` | Sturdy blackened-steel folding campfire cooking grate standing on four angled metal legs, crisp metallic patina *(watch-list: thin grate bars)* |
| 27 | `stainless-steel-canteen` | Paslanmaz Çelik Su Matarası | Brushed Steel Expedition Canteen | `pack_tools` | 48 | 0 | `water,survival` / `chaos` | Wide-mouth brushed stainless-steel single-wall expedition canteen nested in a dark olive canvas belt pouch with wooden screw cap and leather strap (unbranded) |
| 28 | `hand-crank-weather-radio` | Kurmalı Acil Durum Radyosu | Hand-Crank Emergency Radio | `pack_tools` | 65 | 0 | `escape,power,survival` / `chaos` | Compact safety-red and matte-black rugged emergency crank radio with top mini solar strip, folded silver hand-crank arm, and telescopic antenna *(watch-list: antenna)* |
| 29 | `waterproof-canvas-tarp` | Su Geçirmez Branda & Kazık Seti | Heavy Waterproof Tarp & Stakes | `beach_hero` | 57 | 0 | `shelter,water,survival` / `chaos` | Neatly folded heavy waxed forest-green waterproof shelter tarp with brass corner grommets alongside four anodized red aluminum tent stakes and dark guyline cord |
| 30 | `folding-solar-panel` | Katlanabilir Güneş Paneli | Foldable Monocrystalline Solar Panel | `camp_zone` | 67 | 0 | `power,escape,survival` / `chaos` | Three-panel hinged dark-blue monocrystalline folding solar charger propped open in a crisp accordion V-shape with rugged black canvas trim |
| 31 | `survival-multi-tool` | Çok Amaçlı Hayatta Kalma Pensesi | Stainless Survival Multi-Tool | `pack_tools` | 59 | 0 | `survival` / `chaos` | Heavy brushed stainless-steel folding survival multi-tool opened half-way showing needle-nose pliers, serrated saw blade, and wood-inlay grips |
| 32 | `tropics-seed-pouch` | Tropik Sebze & Tohum Sandığı | Heirloom Island Seed Tin | `camp_zone` | 46 | 5 | `food,survival` / `escape,chaos` | Open dark-green hinged metal tin containing colorful unbranded kraft seed packets, small packets of dried beans/squash seeds, and a wooden hand trowel (ZERO words/text) |

### Sheet 3 — Morale & Resort Gear (10) + Budget Basics (2) + Absurd Island Traps (4) [Items 33–48]

| # | Slug | TR Name | EN Name | Slot | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (DSLR Prop, Zero Text/Logos) |
|---|---|---|---|---|---|---|---|---|
| 33 | `classic-wooden-surfboard` | El Yapımı Sörf Tahtası | Handcrafted Wooden Surfboard | `shore_gear` | 52 | 5 | `morale,luxury` / `chaos` | Glossy handcrafted honey-cedar and walnut striped classic longboard surfboard angled cleanly at 3/4 with wooden center fin visible, zero logos |
| 34 | `mahogany-acoustic-guitar` | Maun Akustik Gitar | Mahogany Acoustic Guitar | `camp_zone` | 49 | 5 | `morale,luxury` / `chaos` | Warm satin-finish mahogany wood acoustic travel guitar angled cleanly showing sound hole, tortoiseshell pickguard, and brass tuning pegs, unbranded headstock *(watch-list: thin neck)* |
| 35 | `stovetop-moka-coffee-pot` | Kamp Kahve Demliği & Çekirdek | Stovetop Moka Pot & Coffee Tin | `camp_zone` | 51 | 0 | `morale,luxury,food` / `chaos` | Iconic octagonal brushed-copper and black-handle stovetop moka espresso pot resting beside an open dark stoneware tin brimming with roasted dark coffee beans (unbranded) |
| 36 | `sunscreen-straw-hat-set` | Güneş Kremi & Hasır Şapka Seti | Sunblock & Woven Straw Hat Set | `pack_tools` | 44 | 0 | `survival,luxury,morale` / `chaos` | Wide-brim handwoven golden-straw sun hat with navy ribbon paired beside a matte coral-orange unbranded squeeze bottle and tortoise-shell polarized sunglasses (ZERO text) |
| 37 | `snorkel-fins-mask-set` | Şnorkel, Maske & Palet Takımı | Reef Snorkel, Mask & Fins Set | `shore_gear` | 53 | 0 | `food,morale` / `chaos` | Cobalt-blue and black silicone diving mask with clear tempered glass lens, matching dry-top snorkel tube, and pair of sleek dark swim fins neatly grouped *(watch-list: glass lens)* |
| 38 | `teak-beach-lounger` | Tik Ağacı Katlanır Şezlong | Folding Teak Beach Lounger | `beach_hero` | 45 | 8 | `luxury,morale` / `escape,chaos` | Classic oiled-teak wood folding resort deck chair fitted with crisp navy-and-cream wide-striped woven canvas sling, 3/4 side view |
| 39 | `ceramic-spice-salt-kit` | Kamp Baharat & Deniz Tuzu Seti | Expedition Spice & Sea Salt Kit | `pack_tools` | 38 | 0 | `food,morale` / `chaos` | Compact rolled waxed-canvas culinary pouch open to display six cork-stoppered clear glass spice vials filled with paprika, turmeric, peppercorns, and flaky sea salt (ZERO labels) |
| 40 | `woven-fruit-basket` | Tropik Meyve Toplama Sepeti | Woven Tropical Foraging Basket | `camp_zone` | 40 | 0 | `food,survival` / `chaos` | Sturdy handwoven rattan foraging basket with arched handle filled halfway with fresh green coconuts, ripe mangoes, and golden bananas *(watch-list: open handle)* |
| 41 | `polaroid-film-camera` | Analog Şipşak Fotoğraf Makinesi | Retro Instant Film Camera | `pack_tools` | 36 | 12 | `morale,luxury` / `survival,chaos` | Vintage-inspired matte-forest-green and silver folding instant film camera with black lens ring and two blank unprinted white-bordered photo cards beside it (ZERO brand text) |
| 42 | `leather-island-journal` | Deri Ada Günlüğü & Pirinç Kalem | Leather Castaway Journal & Brass Pen | `pack_tools` | 35 | 10 | `morale` / `chaos` | Thick distressed saddle-brown leather-bound field journal tied with rawhide cord alongside a solid machined brass fountain pen (ZERO cover text) |
| 43 | `braided-nylon-rope-coil` | Çok Amaçlı Halat Yumağı | Heavy Braided Utility Rope Coil | `pack_tools` | 30 | 0 | `survival,shelter,escape` / `chaos` | Thick neatly coiled spool of bright burnt-orange and charcoal braided marine nylon utility rope showing clear open `#888C94` center loop *(watch-list: center hole)* |
| 44 | `waterproof-match-candle-tin` | Su Geçirmez Kibrit & Mum Kutusu | Waterproof Matches & Wax Candle Tin | `pack_tools` | 28 | 0 | `survival,shelter` / `chaos` | Open brushed-brass survival tin filled with red-dipped stormproof wooden matches, striker strip, and two chunky golden beeswax pillar candles (ZERO text) |
| 45 | `punctured-pink-flamingo` | Delik Pembe Şişme Flamingo | Punctured Pink Pool Flamingo | `absurd_wreck` | 18 | 82 | `chaos,luxury` / `survival,escape` | Hilariously half-deflated glossy bubblegum-pink inflatable pool flamingo float with a droopy crumpled neck and two crisscross silver duct-tape patches stuck over a leak |
| 46 | `plug-in-microwave-oven` | Prizli Mikrodalga Fırın | Plug-In Countertop Microwave | `absurd_wreck` | 16 | 88 | `chaos` / `survival,escape,power` | Retro cream-and-chrome countertop kitchen microwave oven with dark tinted glass door, simple rotary dials, and a clearly visible coiled black two-prong electrical wall plug cord dangling in front (ZERO text/digits) *(watch-list: power cord)* |
| 47 | `painted-face-volleyball` | Yüz Çizilmiş Voleybol Topu | Painted-Face Castaway Volleyball | `absurd_wreck` | 24 | 72 | `chaos,morale` / `escape` | Weathered sun-tanned off-white stitched leather beach volleyball with a dramatic dark terracotta-red painted handprint face with two eyes and wild dry twigs poked into the top seam like hair (100% unbranded, ZERO logos or letters) |
| 48 | `dead-battery-smartphone` | %1 Şarjlı Çekmeyen Akıllı Telefon | 1%-Battery No-Signal Smartphone | `absurd_wreck` | 14 | 92 | `chaos` / `survival,escape,power` | Sleek dark-titanium modern smartphone angled slightly in a protective black bumper case, its glowing dark screen showing ONLY a giant red empty 1% battery icon and a red crossed-out signal bars icon (ZERO words, ZERO clock text, ZERO logos) |

---

## 4. Execution Stages (Stages 1–8)

### Stage 1 — Bilingual Manifest (`tools/pipeline/output/themes.json`)
1. Append `theme-desert-island` with all 48 items, natural bilingual `desc` and `bot_lines` (`onWin`, `onOverpay`, `onPass` — desert-island survival humor, luxury-camp snark, and absurd-trap roasts in both `tr` and `en`), and valid normalized coordinates (`scene_x`, `scene_y`, `scene_w >= 10`, `scene_x + scene_w <= 100`, `z_index` `1–40`).
2. **Verify:**
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline validate output/themes.json
   # Expected: Validated 6 themes with 238 total items.
   pnpm biome check --write tools/pipeline/output/themes.json
   ```

### Stage 2 — `16:9` Empty Desert Island Beach Backdrop (`bg.webp`)
1. Generate via `image-generator` subagent using this DSLR landscape photography prompt:
   ```text
   Generate a 16:9 horizontal real-world nature photograph shot on a Canon EOS R5 with a 35mm f/4 lens, natural golden-afternoon tropical sunlight, crystal-clear atmospheric depth, and crisp physical textures.
   Scene: Wide-angle shoreline view of a COMPLETELY EMPTY untouched tropical desert island beach. Pristine powdery white-cream coral sand curving along calm crystal-clear turquoise shallow lagoon water, leaning weathered coconut palm trees framing the left and right edges, gentle ocean waves breaking over a distant reef, and an open clear sky with soft trade-wind clouds on the horizon. ZERO gear, ZERO boats, ZERO tents, ZERO footprints or trash cluttering the foreground sand, ZERO people, ZERO animals, ZERO text or watermarks.
   Style requirements: 100% authentic DSLR landscape photography only — ZERO CGI, ZERO 3D render plastic gloss, ZERO 2D illustration or cartoon outlines.
   ```
2. Visually inspect via `read_file` (reject and regenerate if any boat, tent, person, trash, or CGI sheen appears).
3. Convert to WebP (`<= 280 KB`):
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run python -c "from pathlib import Path; from overbid_pipeline.process_assets import process_background_image; p = process_background_image(Path('<SRC_PNG>'), Path('raw_assets/r2/themes/desert-island/bg.webp'), max_width=1280); print(p, p.stat().st_size)"
   ```

### Stage 3 — Three `4×4` Studio Contact Sheets (`#888C94`)
1. Generate Sheet 1 (items `1–16`), Sheet 2 (items `17–32`), and Sheet 3 (items `33–48`) via `image-generator` using the Canon EOS R5 85mm f/8 flat softbox `#888C94` prompt template from `references/prompt-templates.md`, explicitly enforcing:
   - **100% Real-World DSLR Product Photography:** Natural metal patina, weathered wood/bamboo grain, woven fabric/rope fibers, real glass reflections. ZERO CGI, ZERO plastic toy look.
   - **ZERO Brand Logos or Readable Text:** Explicitly enforce zero text/logos on `waterproof-trauma-chest`, `emergency-ration-buckets`, `insulated-cooler-chest`, `tropics-seed-pouch`, `sunscreen-straw-hat-set`, `ceramic-spice-salt-kit`, `polaroid-film-camera`, `leather-island-journal`, `plug-in-microwave-oven`, `painted-face-volleyball`, and `dead-battery-smartphone`.
   - **Flat `#888C94` Sweep:** ZERO cast floor shadows, ZERO vignettes, ZERO grid borders, generous `#888C94` padding on all 4 sides of each `1/4` quadrant.
   - **Open Loops & Handles:** Center of `braided-nylon-rope-coil`, handle of `woven-fruit-basket`, `cast-iron-dutch-oven` bail, and `bamboo-sail-raft` rigging cleanly reveal `#888C94`.
2. **Visual Gate:** Inspect **all 3 contact sheets** via `read_file` before slicing. Regenerate any sheet with readable text/logos, grid bleed, floor shadows, clipped edges, or CGI shading.

### Stage 4 — Memory-Safe BiRefNet Slicing & Thin-Object Rescue
1. Slice all 3 sheets with `overbid_pipeline.process_assets.slice_grid_sheet(..., rows=4, cols=4, use_rembg=True)` into `tools/pipeline/raw_assets/r2/themes/desert-island/items/`.
2. Verify `process_assets.py` retains `enable_mem_pattern = False` and `enable_cpu_mem_arena = False`.
3. **Rescue Watch-List:** Inspect and apply `rescue_thin_wire_cell` (`alpha_matting=False` + corner-gray color-distance mask from `references/prompt-templates.md`) on any cell where `alpha_matting_erode_size=8` erodes thin structures or leaves `#888C94` trapped inside openings:
   - Antennas, shafts, cords, grates: `rugged-satellite-phone`, `epirb-flare-rescue-kit`, `hand-crank-weather-radio`, `carbon-speargun-kit`, `folding-camp-grill`, `plug-in-microwave-oven`, `mahogany-acoustic-guitar`
   - Nets, ropes, rigging, open loops: `bamboo-sail-raft`, `woven-palm-hammock`, `hand-cast-fishing-net`, `mosquito-canopy-net`, `braided-nylon-rope-coil`, `woven-fruit-basket`, `cast-iron-dutch-oven`
   - Glass / translucent / pale props: `solar-water-desalinator`, `waterproof-lantern-pair`, `gravity-water-filter`, `snorkel-fins-mask-set`, `painted-face-volleyball`

### Stage 5 — Mandatory `#141821` Dark-Background Audit & Sparsity Scan
1. Render a `#141821` dark-background composite grid PNG at `tools/pipeline/raw_assets/test_birefnet/desert-island_dark_audit.png` sampling at least 16 tricky items (all watch-list antennas/nets/hammock/grill/glass/rope/volleyball/microwave/smartphone/flamingo) and visually inspect via `read_file`.
2. Run completeness, byte-budget, dimension, and alpha-coverage scan across `tools/pipeline/raw_assets/r2/themes/desert-island/`:
   - `bg.webp`: exists, `<= 280 KB`, `1280×720` (or `<= 1280` wide)
   - All `48` item WebPs exist matching `themes.json`, each `<= 60 KB`, dimensions `>= 40×40`, alpha fill ratio `>= 8%`.
   - Fix every flawed cell before uploading.

### Stage 6 — Parallel R2 Upload, CORS Check & Idempotent D1 Seed
1. Upload all 49 WebPs under `tools/pipeline/raw_assets/r2/themes/desert-island/` to `overbid-assets` (`--content-type image/webp --remote`) in parallel (`ThreadPoolExecutor(max_workers=6)` with `cwd="apps/web"`).
2. Verify CORS + HTTP 200:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/desert-island/bg.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/desert-island/items/rugged-satellite-phone.webp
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
   # Expected: car-garage=48, desert-island=48, dream-room=32, pirate-ship=32, pizza-craft=48, zombie-crew=30
   ```

### Stage 7 — UI 6-Theme Fallback Update, Smoke Test & Full Verification
1. Edit `apps/web/src/client/pages/HomePage.tsx`: add `desert-island` (`Issız Ada Hayatta Kalma` / `Desert Island Survival`) to `FALLBACK_THEMES`; keep `grid-cols-2 sm:grid-cols-3` (exact `3×2` on desktop, `2×3` on mobile).
2. Edit `apps/web/src/client/pages/LobbyPage.tsx`: add `desert-island` (`Issız Ada Hayatta Kalma` / `Desert Island Survival`) to `FALLBACK_THEMES`; keep `grid-cols-2` (exact `2×3` in sidebar).
3. Edit `apps/web/test/e2e-smoke.test.ts`: seed `createFallbackTheme("desert-island")` and assert `"desert-island"` alongside the 5 existing themes in `/api/themes`.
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
2. Archive `docs/plans/active/theme-desert-island.md` → `docs/plans/archive/theme-desert-island.md`.
3. Update `docs/NOW.md` with the shipped `desert-island` theme summary (`6` themes, `238` items total).
4. Run `pnpm --filter @overbid/web exec wrangler deploy` and commit atomically per Section 5.

---

## 5. Atomic Commit Plan

1. `feat(pipeline): add desert-island 48-item bilingual manifest`
   - `tools/pipeline/output/themes.json`
2. `feat(web): seed desert-island theme and update 6-theme selector UI`
   - `apps/web/drizzle/seed_mvp_themes.sql`
   - `apps/web/src/client/pages/HomePage.tsx`
   - `apps/web/src/client/pages/LobbyPage.tsx`
   - `apps/web/test/e2e-smoke.test.ts`
3. `docs: archive desert-island theme plan and update NOW.md`
   - `docs/plans/active/theme-desert-island.md` → `docs/plans/archive/theme-desert-island.md`
   - `docs/NOW.md`

---

## 6. Pitfalls & Re-plan Triggers

- **Hallucinated logos/text on props:** `painted-face-volleyball` (Wilson-style branding), `dead-battery-smartphone` (clock/carrier words), `sunscreen-straw-hat-set` (SPF text), `waterproof-trauma-chest` ("FIRST AID" text), `plug-in-microwave-oven` (digital timer digits/brand), and `emergency-ration-buckets` (label text) → reject and regenerate any sheet containing readable text or brand marks.
- **Thin wire / net / antenna erosion:** `rugged-satellite-phone`, `hand-crank-weather-radio`, `epirb-flare-rescue-kit`, `woven-palm-hammock`, `hand-cast-fishing-net`, `mosquito-canopy-net`, `folding-camp-grill`, and `plug-in-microwave-oven` cord risk erosion under `alpha_matting_erode_size=8` → verify all on `#141821` and apply `rescue_thin_wire_cell` (`alpha_matting=False` + corner-gray mask) wherever eroded.
- **Trapped `#888C94` gray inside loops/holes:** `braided-nylon-rope-coil` center hole, `woven-fruit-basket` handle opening, `cast-iron-dutch-oven` bail, and `bamboo-sail-raft` rigging must show clean `#141821` dark transparency through openings on audit.
- **Pale off-white blending:** `painted-face-volleyball` and `luxury-glamping-tent` must have warm tanned/cream contrast and crisp edges against `#888C94`.
- **Windows `uv` PATH & D1 Seed rule:** Always use `& "$env:USERPROFILE\.local\bin\uv.exe"` (or `tools/pipeline/.venv/Scripts/*.exe`) and `wrangler d1 execute --file=drizzle/seed_mvp_themes.sql` (never `migrations apply`).
