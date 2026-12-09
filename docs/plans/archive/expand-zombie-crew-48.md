# Work Package 3 — Expand `zombie-crew` to 48 Items (+18 Items, 0 New Traps)

- **Status:** Active — Ready for Execution
- **Milestone Target:** Expand Showcase crew theme `zombie-crew` (*Zombi Sığınağı Ekibi / Zombie Bunker Crew*) from `30 → 48` items via 2 clean style-separated studio sheets (**8 Editorial Crew Portraits** + **10 Tactical Equipment/Vehicle Props**), **strictly 0 new traps**, R2 upload, and idempotent D1 seed.
- **Depends On:** Existing `zombie-crew` manifest & backdrop (`themes/zombie-crew/bg.webp`, untouched).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 5. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 6. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 7. This sub-plan (`docs/plans/active/expand-zombie-crew-48.md`)

> **Windows Toolchain & Cloudflare Notes:**
> - Run Python tools with `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` (or `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe`).
> - Targets: R2 bucket `overbid-assets`, public base `https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev`, D1 database `overbid-db`.

---

## 1. Locked Theme Identity, Quotas & Zero-Trap Rule

- **`id`:** `"theme-zombie-crew"` · **`slug`:** `"zombie-crew"` · **`layout_mode`:** `"ordered_slots"` (`slot_key: null` — items append sequentially into squad slots without slot replacement)
- **`bg_r2_key`:** `"themes/zombie-crew/bg.webp"` *(already in R2; do NOT regenerate)*
- **Count & Tier Totals (30 existing + 18 new = 48):**
  - Existing: 8 Star (`>= 70`), 12 Mid (`31–69`), **10 Traps** (`trap_score >= 65` and `base_value <= 30`).
  - Added (+18): 11 Star (`74–94`), 7 Mid (`63–69`), **0 Traps (`trap_score = 0`)**.
  - **Final 48 Totals:** 19 Star (`>= 8`), 19 Mid (`>= 12`), 10 Existing Traps (`>= 5`). Adding zero traps improves gameplay pacing by bringing trap ratio from 33% down to ~21%.
- **Zero Slug Collisions:** All 18 slugs below are verified unique against all existing & planned items across the 9 themes.
- **Two Style-Separated Contact Sheets:** Because `zombie-crew` mixes living crew survivors with tactical vehicles/hardware, separate them into **Sheet A (8 Crew Portraits using Section 3 Editorial Portrait prompt)** and **Sheet B (10 Props/Vehicles using Section 2 Prop prompt)** — pad unused trailing cells with `"COMPLETELY EMPTY plain flat #888C94 mid-gray studio background"`.

---

## 2. Complete 18-Item Addition Roster (2 Contact Sheets, Items 31–48)

### Sheet A — 8 Editorial DSLR Crew Portraits (Cells 1–8; Cells 9–16 Empty `#888C94`)

| # | Slug | TR / EN Name | Val / Trap | Synergy / Anti-Synergy | Editorial Full/Three-Quarter Portrait Spec (`#888C94`, Natural Skin & Gear, Zero Text) |
|---|---|---|---|---|---|
| 31 | `hazmat-breacher-firefighter` | Zırhlı İtfaiye Baltalı Komando / Armored Hazmat Breacher Firefighter | 86 / 0 | `combat,heavy,hero` / `chaos,fragile` | Full-body studio portrait of a rugged firefighter in soot-dusted yellow-black bunker gear, respirator mask dangling at neck, and steel Halligan breaching axe |
| 32 | `rooftop-ghillie-sniper` | Kamuflajlı Çatı Keskin Nişancısı / Rooftop Ghillie Recon Sniper | 88 / 0 | `scout,combat,hero` / `loud,chaos` | Three-quarter standing portrait of a calm recon marksman draped in olive-brown burlap ghillie hood holding a suppressed matte-black bolt-action rifle |
| 33 | `subway-armored-mechanic` | Zırhlı Metro Tamircisi & Makinist / Subway Armored Welder Mechanic | 80 / 0 | `mechanic,engineer,bunker` / `chaos` | Portrait of a grease-smudged transit mechanic wearing riveted scrap-steel shoulder guards, flip-up welding visor on forehead, and heavy pipe wrench |
| 34 | `bunker-botanist-chemist` | Sığınak Botanikçisi & Kimyager / Bunker Hydroponics Chemist | 78 / 0 | `bunker,medical,tech` / `chaos` | Portrait of a practical greenhouse chemist in waxed canvas apron, nitrile gloves, and utility belt holding a sealed glass culture jar with green seedlings |
| 35 | `tactical-comms-specialist` | Özel Kuvvetler Telsiz Uzmanı / Tactical Signals & Comms Specialist | 68 / 0 | `scout,tech,bunker` / `loud,chaos` | Portrait of a field radio operator wearing tactical headset, olive plate carrier, and backpack field transceiver with tall whip antenna *(watch-list: whip antenna)* |
| 36 | `apocalypse-blacksmith-artisan` | Kıyamet Demircisi & Zırh Ustası / Scrapyard Blacksmith Armorer | 76 / 0 | `engineer,heavy,combat` / `fragile` | Burly bearded blacksmith in scorched leather apron and gauntlet gloves resting a forged heavy cross-peen hammer over one shoulder |
| 37 | `parkour-compound-archer` | Parkurcu Makaralı Okçu İzci / Urban Parkour Compound Archer | 74 / 0 | `stealth,scout,hero` / `loud,chaos` | Agile rooftop runner in armored motorcycle kneepads, charcoal hood, and quiver holding a matte-olive compound hunting bow *(watch-list: bowstring & cams)* |
| 38 | `k9-medic-veterinarian` | Saha Veterineri & K9 İlk Yardım Uzmanı / Field Trauma Vet & K9 Handler | 69 / 0 | `medical,animal,loyal` / `chaos` | Field veterinarian in olive tactical vest, trauma pouch, and stethoscope slung cleanly around neck holding a rolled sterile bandage kit (zero readable text) |

### Sheet B — 10 Tactical Vehicles, Bunker Tech & Gear (Cells 1–10; Cells 11–16 Empty `#888C94`)

| # | Slug | TR / EN Name | Val / Trap | Synergy / Anti-Synergy | Canon R5 85mm f/8 Studio Spec (`#888C94`, Zero Shadow, Zero Text) |
|---|---|---|---|---|---|
| 39 | `spiked-armored-school-bus` | Çivili Zırhlı Okul Otobüsü / Spiked Armored War School Bus | 94 / 0 | `vehicle,heavy,bunker` / `fragile` | Weathered yellow armored school bus fitted with welded steel window grates, spiked steel ram bumper, and roof cargo rack (ZERO text/numbers) |
| 40 | `mobile-water-purification-rig` | Mobil Su Arıtma & Damıtma Ünitesi / Mobile Water Purification Rig | 84 / 0 | `bunker,medical,tech` / `chaos` | Rugged olive-drab wheeled stainless steel and brass water filtration cart with clear pressure tubes and twin heavy-duty filter canisters *(watch-list: clear tubes)* |
| 41 | `automated-sentry-turret` | Hareket Sensörlü Nöbetçi Taret / Automated Motion Sentry Turret | 87 / 0 | `combat,tech,bunker` / `fragile` | Matte-gunmetal robotic tripod sentry turret with dual optical camera lenses and ammo feed box (clean unbranded tactical hardware) *(watch-list: tripod legs)* |
| 42 | `hepa-bunker-air-scrubber` | HEPA Sığınak Hava Filtrasyon Ünitesi / Industrial HEPA Bunker Air Scrubber | 75 / 0 | `bunker,sterile,tech` / `chaos` | Heavy brushed-steel industrial cylindrical air filtration drum with bolted intake duct collar and brass pressure gauge (ZERO labels) |
| 43 | `armored-sidecar-motorcycle` | Zırhlı Sepetli Motosiklet / Armored Sidecar Patrol Motorcycle | 67 / 0 | `vehicle,scout,speed` / `fragile` | Matte-olive rugged dual-sport motorcycle coupled to a riveted steel sidecar with knobby off-road tires and canvas pannier *(watch-list: wheel spokes)* |
| 44 | `hydraulic-blast-door-hatch` | Hidrolik Çelik Sığınak Kapağı / Hydraulic Reinforced Blast Hatch | 82 / 0 | `bunker,heavy,combat` / `fragile` | Thick circular reinforced bunker blast door hatch with handwheel lock, heavy steel hinges, and twin hydraulic pistons |
| 45 | `field-medical-cryo-cooler` | Saha Tıbbi Kan & İlaç Soğutucusu / Field Medical Cryo Cooler | 66 / 0 | `medical,sterile,tech` / `chaos` | Rugged matte-slate insulated medical field cryo chest open slightly showing racked glass vials inside (plain red cross emblem only, ZERO words) |
| 46 | `military-satcom-dish-rig` | Askeri Uydu İletişim Anteni / Portable Military Satcom Dish Rig | 64 / 0 | `tech,scout,bunker` / `fragile` | Collapsible olive-green parabolic field satellite dish mounted on a sturdy aluminum tripod with rugged transceiver case *(watch-list: tripod & feed arm)* |
| 47 | `collapsible-steel-watchtower` | Katlanır Çelik Gözetleme Kulesi / Collapsible Steel Guard Watchtower | 63 / 0 | `bunker,scout,heavy` / `fragile` | Compact galvanized lattice-steel guard observation tower frame with enclosed wooden crows-nest platform and side ladder *(watch-list: steel lattice)* |
| 48 | `solar-electric-buggy` | Sessiz Güneş Enerjili Keşif Buggy'si / Silent Solar Recon Utility Buggy | 69 / 0 | `vehicle,stealth,tech` / `loud` | Compact matte-khaki tubular-frame electric recon buggy topped with a sleek dark solar panel roof and knobby tires *(watch-list: roll cage)* |

---

## 3. Execution Stages (Stages 1–7)

### Stage 1 — Append 18 Items to Manifest (`tools/pipeline/output/themes.json`)
1. Append items `31–48` to `zombie-crew` (`slot_key: null`, `trap_score: 0` on all 18 items) with natural bilingual `desc` and `bot_lines` and `r2_key: "themes/zombie-crew/items/<slug>.webp"`.
2. Validate & format:
   ```powershell
   & "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run overbid-pipeline validate output/themes.json
   pnpm biome check --write tools/pipeline/output/themes.json
   ```

### Stage 2 — Two Style-Separated Contact Sheets (`#888C94`)
1. Generate **Sheet A** (8 Crew Portraits in cells `1–8`, cells `9–16` empty `#888C94`) via `image-generator` combining Section 2 + Section 3 Portrait prompts from `references/prompt-templates.md`.
2. Generate **Sheet B** (10 Equipment/Vehicle Props in cells `1–10`, cells `11–16` empty `#888C94`) via `image-generator` using Section 2 Prop prompt (`references/prompt-templates.md`).
3. Enforce **ZERO text/numbers** on `spiked-armored-school-bus` ("SCHOOL BUS" text banned), `field-medical-cryo-cooler`, and `hepa-bunker-air-scrubber`.
4. Visually inspect **both sheets** via `read_file` before slicing.

### Stage 3 — Memory-Safe BiRefNet Slicing & Thin-Object Rescue
1. Slice ONLY occupied cells (`slugs` length 8 for Sheet A, length 10 for Sheet B; skip trailing empty `#888C94` cells) into `tools/pipeline/raw_assets/r2/themes/zombie-crew/items/`.
2. Inspect and run `rescue_thin_wire_cell` on thin/open cells: `tactical-comms-specialist` (antenna), `parkour-compound-archer` (bowstring), `mobile-water-purification-rig` (clear tubes), `automated-sentry-turret`, `armored-sidecar-motorcycle` (spokes), `military-satcom-dish-rig`, `collapsible-steel-watchtower` (lattice), `solar-electric-buggy` (roll cage).

### Stage 4 — Mandatory `#141821` Dark-Background Audit & Sparsity Scan
1. Render `tools/pipeline/raw_assets/test_birefnet/zombie-crew_expand48_dark_audit.png` across all 18 new items and inspect via `read_file` (verify hair/beard edges on portraits and clean lattice/spokes/antennas on props).
2. Verify all 18 WebPs exist, `<= 60 KB`, `>= 40×40`, alpha fill `>= 8%`.

### Stage 5 — Parallel R2 Upload, CORS Check & Idempotent D1 Seed
1. Upload all 18 new WebPs (`--content-type image/webp --remote`) to `overbid-assets` at `themes/zombie-crew/items/<slug>.webp`.
2. Verify CORS + HTTP 200 on sample portrait & vehicle:
   ```powershell
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/zombie-crew/items/hazmat-breacher-firefighter.webp
   curl.exe -sI -H "Origin: https://example.com" https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/themes/zombie-crew/items/spiked-armored-school-bus.webp
   ```
3. Export & apply `apps/web/drizzle/seed_mvp_themes.sql` locally and remotely, verifying `zombie-crew = 48`.

### Stage 6 — Verification & Approval Gate
Run full suite (`biome check`, `typecheck`, `game-core test`, `web test`, `web build`, `pytest -m "not live_llm"`), global slug uniqueness check, and local browser visual spot-check (`OrderedSlotBoard` + `canvas.toBlob()` untainted). Stop for user sign-off before `wrangler deploy` or `git push`.

### Stage 7 — Archive & Atomic Commits
Move `docs/plans/active/expand-zombie-crew-48.md` → `docs/plans/archive/expand-zombie-crew-48.md`, update `docs/NOW.md`, and commit atomically.

---

## 4. Pitfalls & Re-plan Triggers
- **Steel lattice & roll-cage erosion:** `collapsible-steel-watchtower`, `solar-electric-buggy`, and `parkour-compound-archer` bowstring risk erosion under `alpha_matting_erode_size=8` — audit closely on `#141821` and rescue immediately.
- **Hallucinated school bus / medical lettering:** `spiked-armored-school-bus` frequently triggers "SCHOOL BUS" stencil text in image models — reject & regenerate if any word appears.
- **Re-plan if:** Any trailing empty cell leaks artifacts or any new item accidentally receives `trap_score >= 65`.
