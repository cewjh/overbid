"""Builder & R2 asset script for the lakeside-camp 2.5D multi-zone live scene (48 items).

Reads:
  tools/pipeline/raw_assets/exp_lakeside_camp/bg_raw.jpg
  tools/pipeline/raw_assets/exp_lakeside_camp/sheet_raw.{jpg,png}
  tools/pipeline/raw_assets/exp_lakeside_camp/sheet_raw_2.{jpg,png}
  tools/pipeline/raw_assets/exp_lakeside_camp/sheet_raw_3.{jpg,png}
Writes:
  tools/pipeline/raw_assets/r2/themes/lakeside-camp/bg.webp
  tools/pipeline/raw_assets/r2/themes/lakeside-camp/items/<slug>.webp
  tools/pipeline/raw_assets/test_birefnet/lakeside-camp_expand48_dark_audit.png
  apps/web/src/client/scene25d/lakesideCampConfig.ts
  apps/web/drizzle/seed_exp_lakeside_camp.sql
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

from overbid_pipeline.process_assets import (
    MAX_BG_WEBP_BYTES,
    MAX_ITEM_WEBP_BYTES,
    crop_alpha_bounds,
    encode_webp_under_limit,
    process_background_image,
    remove_background,
    slice_grid_sheet,
)
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[3]
RAW_DIR = REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "exp_lakeside_camp"
AUDIT_DIR = REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "test_birefnet"
R2_OUT_DIR = (
    REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "r2" / "themes" / "lakeside-camp"
)
CONFIG_OUT = REPO_ROOT / "apps" / "web" / "src" / "client" / "scene25d" / "lakesideCampConfig.ts"
SQL_OUT = REPO_ROOT / "apps" / "web" / "drizzle" / "seed_exp_lakeside_camp.sql"

THEME_ID = "theme-lakeside-camp"
THEME_SLUG = "lakeside-camp"
BG_KEY = "themes/lakeside-camp/bg.webp"

DEFAULT_RESCUE_SLUGS: set[str] = {
    "dual-burner-propane-camp-stove",
    "cedar-fly-fishing-rod-rack",
    "solar-campsite-string-post",
    "loyal-golden-camp-dog",
    "wooden-archery-target-stand",
    "broken-desk-lamp-in-woods",
    "pontoon-angler-float-craft",
    "classic-wooden-sail-dinghy",
    "tandem-touring-kayak",
    "folding-camp-cot-bed",
    "canvas-tarp-shade-canopy",
    "canvas-firewood-tote-rack",
}

REPLACEMENT_SHEET_SPEC: tuple[str, int, int, list[str]] = (
    "sheet_raw_replace_8",
    3,
    3,
    [
        "inflatable-expedition-raft",
        "tandem-touring-kayak",
        "hand-lashed-log-raft",
        "floating-camp-water-lounger",
        "folding-camp-cot-bed",
        "canvas-tarp-shade-canopy",
        "wooden-expedition-camp-trunk",
        "canvas-firewood-tote-rack",
    ],
)

SHORE_BOUNDARY_POLYGON = [
    {"x": 0.06, "y": 0.5},
    {"x": 0.49, "y": 0.49},
    {"x": 0.59, "y": 0.55},
    {"x": 0.68, "y": 0.64},
    {"x": 0.78, "y": 0.75},
    {"x": 0.86, "y": 0.93},
    {"x": 0.06, "y": 0.93},
]

LAKE_BOUNDARY_POLYGON = [
    {"x": 0.53, "y": 0.395},
    {"x": 0.975, "y": 0.39},
    {"x": 0.975, "y": 0.735},
    {"x": 0.92, "y": 0.72},
    {"x": 0.84, "y": 0.655},
    {"x": 0.77, "y": 0.59},
    {"x": 0.705, "y": 0.525},
    {"x": 0.645, "y": 0.47},
    {"x": 0.585, "y": 0.425},
]

SHORE_QUAD = {
    "topLeft": {"x": 0.06, "y": 0.5},
    "topRight": {"x": 0.49, "y": 0.49},
    "bottomRight": {"x": 0.86, "y": 0.93},
    "bottomLeft": {"x": 0.06, "y": 0.93},
}

LAKE_QUAD = {
    "topLeft": {"x": 0.53, "y": 0.395},
    "topRight": {"x": 0.975, "y": 0.39},
    "bottomRight": {"x": 0.975, "y": 0.735},
    "bottomLeft": {"x": 0.72, "y": 0.69},
}

ITEMS_SPEC = [
    # --- Sheet 1 (Items 1-16, existing) ---
    {
        "slug": "canvas-aframe-tent",
        "name_tr": "Kanvas Üçgen Kamp Çadırı",
        "name_en": "Tan Canvas A-Frame Tent",
        "desc_tr": "Kalın mumlu kanvas kumaştan kurulmuş klasik üçgen keşif çadırı.",
        "desc_en": "Classic pitched tan canvas A-frame expedition tent with rolled-open flap.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.35,
        "real_size_cm": 210,
        "base_value": 92,
        "trap_score": 0,
        "synergy_tags": ["shelter", "classic", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_shelter",
        "win_tr": ["Çadır kuruldu, gece soğuğu dert değil!"],
        "win_en": ["Basecamp pitched! Rain or chill can't touch this crew."],
        "overpay_tr": ["Göl manzaralı villa fiyatına çadır aldık."],
        "overpay_en": ["Paid lakefront villa money for canvas walls."],
        "pass_tr": ["Açık havada yıldızlar altında uyurum."],
        "pass_en": ["I'll take my chances sleeping under the pines."],
    },
    {
        "slug": "wood-burning-camp-stove",
        "name_tr": "Döküm Odun Kamp Sobası",
        "name_en": "Cast-Iron Camp Wood Stove",
        "desc_tr": "Kısa bacalı, cam kapaklı köz yanan taşınabilir döküm demir kamp sobası.",
        "desc_en": "Portable cast-iron wood-burning camp stove with short chimney and warm glow.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.02,
        "real_size_cm": 115,
        "base_value": 84,
        "trap_score": 0,
        "synergy_tags": ["fire", "heat", "cooking", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_heat",
        "win_tr": ["Kış gelse de kamp bizim, döküm soba yandı!"],
        "win_en": ["Winter-proof camp unlocked with real cast-iron heat!"],
        "overpay_tr": ["Döküm demir biraz bütçeyi eritti."],
        "overpay_en": ["Heavy iron carried a heavy price tag."],
        "pass_tr": ["Bunu kıyıya kadar kim taşıyacak?"],
        "pass_en": ["Let someone else haul iron through the forest."],
    },
    {
        "slug": "folding-director-chair",
        "name_tr": "Katlanır Kamp Sandalyesi",
        "name_en": "Wooden Folding Camp Chair",
        "desc_tr": "Ahşap iskeletli, haki kanvas kumaşlı konforlu göl kenarı kamp sandalyesi.",
        "desc_en": "Hardwood-frame olive canvas director chair built for golden-hour lakeside lounging.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.90,
        "real_size_cm": 92,
        "base_value": 64,
        "trap_score": 0,
        "synergy_tags": ["comfort", "fire", "guitar", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_seat",
        "win_tr": ["Ateş karşısında en iyi koltuğu kaptım!"],
        "win_en": ["Front-row seat by the lakeside embers secured!"],
        "overpay_tr": ["Bir sandalyeye kamp kirası ödedim."],
        "overpay_en": ["Overpaid for comfort, yet my back thanks me."],
        "pass_tr": ["Kütüğün üstüne otururum daha iyi."],
        "pass_en": ["I can sit on a fallen pine log for free."],
    },
    {
        "slug": "portable-solar-generator",
        "name_tr": "Taşınabilir Güneş Enerjisi İstasyonu",
        "name_en": "Portable Solar Power Station",
        "desc_tr": "Katlanır güneş panelli, ormanda bile kesintisiz güç sağlayan lityum enerji ünitesi.",
        "desc_en": "Rugged portable lithium power bank paired with a fold-out solar panel array.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.85,
        "real_size_cm": 85,
        "base_value": 86,
        "trap_score": 0,
        "synergy_tags": ["tech", "power", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Ormanın ortasında priz artık bende!"],
        "win_en": ["Full grid power right in the middle of pine wilderness!"],
        "overpay_tr": ["Kilowatt başı servet verdik ama şarj %100."],
        "overpay_en": ["Pricey watts, yet everybody will beg to charge their phones."],
        "pass_tr": ["Doğaya kafa dinlemeye geldim, priz aramıyorum."],
        "pass_en": ["Off-grid means off-grid for me."],
    },
    {
        "slug": "stone-ring-campfire",
        "name_tr": "Taş Çemberli Kamp Ateşi",
        "name_en": "Stone-Ring Wood Campfire",
        "desc_tr": "Nehir taşlarıyla çevrili, çıtır çıtır yanan kuru meşe odunlu kamp ateşi.",
        "desc_en": "Crackling split-hardwood campfire ringed cleanly with smooth river stones.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.98,
        "real_size_cm": 110,
        "base_value": 88,
        "trap_score": 0,
        "synergy_tags": ["fire", "heat", "cooking", "classic", "guitar"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_fire",
        "win_tr": ["Kamp ateşi yandı, göl kenarı şenlendi!"],
        "win_en": ["The heart of camp is blazing warm by the shoreline!"],
        "overpay_tr": ["Bir kucak oduna altın fiyatı verdim."],
        "overpay_en": ["Expensive firewood, unforgettable golden-hour vibes."],
        "pass_tr": ["Soba varken ateşe bütçe yakmam."],
        "pass_en": ["Letting those embers pass to someone else."],
    },
    {
        "slug": "iron-tripod-dutch-oven",
        "name_tr": "Üç Ayaklı Döküm Kazan",
        "name_en": "Iron Tripod & Dutch Oven",
        "desc_tr": "Köz üstünde zincirle asılı ağır döküm güveç tenceresi.",
        "desc_en": "Black wrought-iron tripod suspending a heavy cast-iron Dutch oven over embers.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.05,
        "real_size_cm": 125,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["cooking", "fire", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_cook",
        "win_tr": ["Akşam güveci üç ayaklı kazanda fokurduyor!"],
        "win_en": ["Cast-iron lakeside stew is officially simmering!"],
        "overpay_tr": ["Michelin kamp tarifesinden ödedim."],
        "overpay_en": ["Paid fine-dining prices for campfire iron."],
        "pass_tr": ["Konserve açarım daha pratik."],
        "pass_en": ["Too bulky for my pack."],
    },
    {
        "slug": "forest-green-camp-cooler",
        "name_tr": "Retro Çelik Kamp Buzluğu",
        "name_en": "Retro Steel Camp Cooler",
        "desc_tr": "Orman yeşili gövdeli, krom mandallı buzu iki gün tutan retro kamp buzluğu.",
        "desc_en": "Forest-green insulated steel camp ice chest with chrome latches.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.78,
        "real_size_cm": 68,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["cooking", "fishing", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Buz gibi içecekler ve taze balıklar güvende!"],
        "win_en": ["Ice-cold drinks and fresh trout stay chilled all weekend!"],
        "overpay_tr": ["İçindeki buzdan pahalıya geldi."],
        "overpay_en": ["Cost more than the groceries going inside it."],
        "pass_tr": ["Göl suyu zaten soğuk, oraya koyarım."],
        "pass_en": ["The alpine lake is my natural fridge."],
    },
    {
        "slug": "brass-hurricane-lantern",
        "name_tr": "Pirinç Gaz Lambası",
        "name_en": "Vintage Brass Oil Lantern",
        "desc_tr": "Sıcak sarı alevli cam hazneli antik pirinç fırtına feneri.",
        "desc_en": "Aged brass hurricane storm lantern glowing warmly through a glass chimney.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.56,
        "real_size_cm": 40,
        "base_value": 62,
        "trap_score": 0,
        "synergy_tags": ["light", "classic", "comfort", "fire"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_light",
        "win_tr": ["Akşam çökerken kampın en nostaljik ışığı bizim!"],
        "win_en": ["Warm golden lantern glow makes dusk look poetic!"],
        "overpay_tr": ["Antika pirince biraz fazla çıktım."],
        "overpay_en": ["Overpaid slightly for brass nostalgia."],
        "pass_tr": ["Telefon feneri yeter bana."],
        "pass_en": ["Smartphone flashlight works well enough."],
    },
    {
        "slug": "enamel-coffee-kettle",
        "name_tr": "Emaye Kamp Demliği ve Kupa",
        "name_en": "Speckled Enamel Coffee Kettle",
        "desc_tr": "Lacivert benekli emaye kahve ibriği ve uyumlu teneke kamp kupası.",
        "desc_en": "Speckled cobalt enamel pour-over kettle paired with a matching tin camp mug.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.52,
        "real_size_cm": 36,
        "base_value": 60,
        "trap_score": 0,
        "synergy_tags": ["cooking", "fire", "classic", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_cook",
        "win_tr": ["Sabah göl manzarasında emaye kahve keyfi hazır!"],
        "win_en": ["Sunrise lake coffee in speckled enamel — pure bliss!"],
        "overpay_tr": ["İki fincan kahveye kafe açtık resmen."],
        "overpay_en": ["Paid artisan cafe prices for a tin pot."],
        "pass_tr": ["Hazır kahve yeter."],
        "pass_en": ["Skipping kettle duty today."],
    },
    {
        "slug": "campfire-acoustic-guitar",
        "name_tr": "Kamp Ateşi Akustik Gitarı",
        "name_en": "Weathered Acoustic Camp Guitar",
        "desc_tr": "Katlanır standı üzerinde göl kıyısı akşamlarının vazgeçilmezi akustik gitar.",
        "desc_en": "Seasoned spruce acoustic guitar resting on a compact camp stand.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 0.88,
        "real_size_cm": 102,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["guitar", "fire", "comfort", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_vibe",
        "win_tr": ["Ateş başı konserleri artık benden sorulur!"],
        "win_en": ["Lakeside sing-alongs just got a proper soundtrack!"],
        "overpay_tr": ["Akort burgu başına para ödedim."],
        "overpay_en": ["Steep fee for firewood ballads."],
        "pass_tr": ["Yalnızca kurbağa sesi dinleyeceğim."],
        "pass_en": ["Letting someone else hog the campfire songs."],
    },
    {
        "slug": "deflated-blue-air-mattress",
        "name_tr": "Yamalı İnmiş Şişme Yatak",
        "name_en": "Patched Half-Deflated Mattress",
        "desc_tr": "Üstü gri koli bandıyla yamalı, sabaha kadar yere oturan hüzünlü mavi yatak.",
        "desc_en": "Wrinkled half-flat blue vinyl air mattress sporting an emergency silver duct-tape patch.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 1.05,
        "real_size_cm": 130,
        "base_value": 16,
        "trap_score": 82,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["comfort", "shelter"],
        "slot_key": "shore_trap",
        "win_tr": ["Koli bandı tutarsa sabaha kadar idare eder herhalde..."],
        "win_en": ["If that silver tape holds, my spine might survive dawn..."],
        "overpay_tr": ["Delik şilteye süper lüks otel parası ödedim!"],
        "overpay_en": ["Paid five-star resort prices for a hissing air mattress!"],
        "pass_tr": ["Çam iğnesinin üstünde yatmak bundan konforlu!"],
        "pass_en": ["Pine needles offer better lumbar support!"],
    },
    {
        "slug": "soggy-cardboard-box-shelter",
        "name_tr": "Islak Karton Koli Barınağı",
        "name_en": "Soggy Cardboard Box Shelter",
        "desc_tr": "Nemden çökmüş, çamurlu kargo kolisinden uydurulmuş trajikomik gece barınağı.",
        "desc_en": "Damp mud-stained cardboard shipping carton folded into a tragic shelter.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.85,
        "real_size_cm": 95,
        "base_value": 12,
        "trap_score": 90,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["shelter", "classic", "comfort"],
        "slot_key": "shore_trap",
        "win_tr": ["Çadır kaçınca kargo kolisine kaldık!"],
        "win_en": ["Missed the canvas tent, settling into soggy cardboard!"],
        "overpay_tr": ["Bir karton kutuya kamp serveti döktüm, jüri gülecek!"],
        "overpay_en": ["Overpaid for wet cardboard, AI Judge is going to feast!"],
        "pass_tr": ["Buna yağmur yağsa 5 dakikada erir!"],
        "pass_en": ["Hard pass on biodegradable wet paper housing!"],
    },
    {
        "slug": "cedar-wood-canoe",
        "name_tr": "Vernikli Sedir Ahşap Kano",
        "name_en": "Handcrafted Cedar Wood Canoe",
        "desc_tr": "El yapımı cilalı sedir gövdeli, ahşap kürekli klasik göl kanosu.",
        "desc_en": "Varnished golden cedar strip canoe resting cleanly on calm water with wood paddle.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.28,
        "real_size_cm": 285,
        "base_value": 95,
        "trap_score": 0,
        "synergy_tags": ["lake", "fishing", "classic", "explore"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Sedir kano göle indi, tüm koy bizim!"],
        "win_en": ["Handcrafted cedar canoe claimed — calm waters await!"],
        "overpay_tr": ["Yat fiyatına kano aldım ama asaletine değer."],
        "overpay_en": ["Paid yacht money for carved wood, worth every paddle stroke."],
        "pass_tr": ["Kürek çekmeye kolum ağrıyor."],
        "pass_en": ["Too steep — I'll admire the lake from shore."],
    },
    {
        "slug": "inflatable-fishing-kayak",
        "name_tr": "Olta Kamışlı Şişme Balıkçı Kayağı",
        "name_en": "Inflatable Fishing Kayak & Rod",
        "desc_tr": "Haki yeşil gövdeli, dik olta kamışı tutuculu şişme göl balıkçı kayağı.",
        "desc_en": "Olive-green inflatable angler kayak rigged with an upright spinning rod holder.",
        "zone": "lake_water",
        "height_class": "medium",
        "physical_scale": 1.12,
        "real_size_cm": 195,
        "base_value": 82,
        "trap_score": 0,
        "synergy_tags": ["lake", "fishing", "explore", "cooking"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Akşama taze göl alabalığı garanti!"],
        "win_en": ["Dinner trout is guaranteed from this rigged fishing kayak!"],
        "overpay_tr": ["Balık tutmadan kayak parasını çıkarsak bari."],
        "overpay_en": ["Expensive kayak — those trout better bite fast."],
        "pass_tr": ["Kıyıdan olta sallarım daha kolay."],
        "pass_en": ["Passing on the angler rig."],
    },
    {
        "slug": "inflatable-expedition-raft",
        "name_tr": "Çift Kürekli Keşif Şişme Botu",
        "name_en": "Inflatable Expedition Raft",
        "desc_tr": "Ahşap kürekleri yanlarına sabitlenmiş, haki-zeytin yeşili çift kişilik keşif şişme botu.",
        "desc_en": "Rugged olive-green expedition inflatable raft fitted with twin wood oars and cushioned thwarts.",
        "zone": "lake_water",
        "height_class": "medium",
        "physical_scale": 1.16,
        "real_size_cm": 215,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["lake", "explore", "fishing"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Çift kürekli keşif botu göle indi, tüm koyu gezeriz!"],
        "win_en": ["Inflatable expedition raft launched — ready to explore every cove!"],
        "overpay_tr": ["Şişme bota yat kamaralı tekne parası ödedik."],
        "overpay_en": ["Paid yacht rates for rubber pontoons, rides smooth though."],
        "pass_tr": ["Kürek çekmek için fazla yorgunum."],
        "pass_en": ["Too much paddling for a lazy weekend."],
    },
    {
        "slug": "pink-flamingo-pool-float",
        "name_tr": "Dev Pembe Şişme Flamingo Simidi",
        "name_en": "Giant Pink Flamingo Pool Float",
        "desc_tr": "Vahşi doğa ve çam ormanının ortasında parlayan parlak pembe şişme havuz flamingosu.",
        "desc_en": "Absurd glossy neon-pink inflatable flamingo pool float bobbing in alpine wilderness.",
        "zone": "lake_water",
        "height_class": "medium",
        "physical_scale": 0.96,
        "real_size_cm": 115,
        "base_value": 24,
        "trap_score": 76,
        "synergy_tags": ["trap", "lake", "comfort"],
        "anti_synergy_tags": ["classic", "fishing"],
        "slot_key": "lake_trap",
        "win_tr": ["Vahşi gölde pembe flamingo ile sahne şovu başlıyor!"],
        "win_en": ["Wild alpine expedition just got hijacked by a giant pink flamingo!"],
        "overpay_tr": ["Kano yerine pembe plastik kuşa servet ödedim!"],
        "overpay_en": ["Paid cedar canoe money for a pool-party inflatable!"],
        "pass_tr": ["Ayılar beni bunun üstünde görse güler!"],
        "pass_en": ["Keeping zero neon pool toys in my wilderness camp!"],
    },
    # --- Sheet 2 (Items 17-32, new shore_ground) ---
    {
        "slug": "geodesic-stargazer-dome-tent",
        "name_tr": "Şeffaf Kubbeli Yıldız Çadırı",
        "name_en": "Clear Geodesic Stargazer Tent",
        "desc_tr": "Antrasit alüminyum iskeletli, içi sıcak kilimli şeffaf panoramik yıldız gözlem kubbesi.",
        "desc_en": "Clear-paneled geodesic glamping dome tent with charcoal aluminum ribs and woven interior rug.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.38,
        "real_size_cm": 220,
        "base_value": 94,
        "trap_score": 0,
        "synergy_tags": ["shelter", "comfort", "luxury"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_shelter",
        "win_tr": ["Yıldızların altında beş yıldızlı glamping kubbesi kuruldu!"],
        "win_en": ["Clear geodesic stargazer dome pitched — five-star alpine views!"],
        "overpay_tr": ["Şeffaf kubbeye göl kıyısı rezidans kirası ödedik."],
        "overpay_en": ["Paid penthouse glass prices for clear camp panels."],
        "pass_tr": ["Sabah güneşi vurunca içerisi sera olur."],
        "pass_en": ["Too exposed for my taste — passing on the glass bubble."],
    },
    {
        "slug": "freestanding-cedar-camp-hammock",
        "name_tr": "Ahşap Ayaklı Kamp Hamağı",
        "name_en": "Freestanding Cedar Camp Hammock",
        "desc_tr": "Kavisli yağlı sedir ağacı standı üzerinde orman yeşili çizgili dokuma pamuklu hamak.",
        "desc_en": "Curved oiled cedar A-frame hammock stand cradling a green-and-cream striped cotton hammock.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 1.18,
        "real_size_cm": 165,
        "base_value": 84,
        "trap_score": 0,
        "synergy_tags": ["shelter", "comfort", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_seat",
        "win_tr": ["Ağaç aramaya gerek yok, lüks sedir hamak hazır!"],
        "win_en": ["No trees needed — freestanding cedar hammock lounge locked in!"],
        "overpay_tr": ["Öğle uykusuna biraz servet yatırdık ama rüya gibi."],
        "overpay_en": ["Luxury nap budget blown, zero regrets."],
        "pass_tr": ["Hamakta sallanırken başım dönüyor."],
        "pass_en": ["Skipping the hammock — my camp chair is plenty."],
    },
    {
        "slug": "rolltop-pine-camp-table",
        "name_tr": "Katlanır Çam Piknik Masası",
        "name_en": "Roll-Top Pine Camp Table",
        "desc_tr": "Fırçalanmış alüminyum çapraz ayaklı, çıtalı yağlı çam ağacından katlanır kamp masası.",
        "desc_en": "Compact roll-top oiled pine slat camping table with cross-braced aluminum legs.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.96,
        "real_size_cm": 115,
        "base_value": 76,
        "trap_score": 0,
        "synergy_tags": ["cooking", "comfort", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Kahve ve akşam yemeği için sağlam sofra kuruldu!"],
        "win_en": ["Solid pine camp dining table set up off the dirt!"],
        "overpay_tr": ["Katlanır çıtalar bütçeyi biraz zorladı."],
        "overpay_en": ["Pricey pine slats, yet no more eating off my knees."],
        "pass_tr": ["Buzluğun üstü masa niyetine iş görür."],
        "pass_en": ["The camp cooler works fine as a table."],
    },
    {
        "slug": "stacked-oak-firewood-rack",
        "name_tr": "Kuru Meşe Odunu Yığını",
        "name_en": "Stacked Dry Oak Firewood Rack",
        "desc_tr": "Dövme demir kavisli beşik içinde düzenli istiflenmiş kuru yarılmış meşe odunları.",
        "desc_en": "Curved black wrought-iron cradle stacked neatly with seasoned split oak firewood logs.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.88,
        "real_size_cm": 95,
        "base_value": 64,
        "trap_score": 0,
        "synergy_tags": ["fire", "heat", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_fire",
        "win_tr": ["Sabaha kadar çıtır çıtır yanacak kuru meşe stoğu bizde!"],
        "win_en": ["Seasoned dry oak stack secured — embers all night long!"],
        "overpay_tr": ["Kütük başına kereste fabrikası parası ödedik."],
        "overpay_en": ["Paid boutique firewood rates for split oak."],
        "pass_tr": ["Ormandan kuru dal toplarım daha ucuz."],
        "pass_en": ["Plenty of free deadfall in the woods."],
    },
    {
        "slug": "cast-iron-wilderness-grill",
        "name_tr": "Döküm Ayaklı Kamp Mangalı",
        "name_en": "Cast-Iron Tripod Wilderness Grill",
        "desc_tr": "Üç sağlam demir ayak üzerinde yükselen telli ızgaralı mat siyah döküm kamp mangalı.",
        "desc_en": "Matte-black cast-iron kettle fire-bowl grill standing on three iron legs with wire grate.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.94,
        "real_size_cm": 105,
        "base_value": 80,
        "trap_score": 0,
        "synergy_tags": ["cooking", "fire", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_cook",
        "win_tr": ["Taze göl alabalığı ızgarada cızırdayacak!"],
        "win_en": ["Wilderness cast-iron grill fired up for lakeside trout!"],
        "overpay_tr": ["Döküm mangala et fiyatından çok ödedik."],
        "overpay_en": ["Heavy cast-iron price for open-flame dinner."],
        "pass_tr": ["Közde patates gömmek bana yeter."],
        "pass_en": ["Passing on the grill — sticks and embers work."],
    },
    {
        "slug": "dual-burner-propane-camp-stove",
        "name_tr": "Çift Ocaklı Kamp Mutfağı",
        "name_en": "Dual-Burner Folding Camp Kitchen",
        "desc_tr": "Pirinç ayar vanalı, ayakları açılan haki yeşil çanta tipi çift gözlü propan kamp ocağı.",
        "desc_en": "Olive-green folding suitcase dual-burner camp stove on detachable legs with brass regulators.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.88,
        "real_size_cm": 92,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["cooking", "tech", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_cook",
        "win_tr": ["Tek tuşla alev hazır, çay ve yemek aynı anda pişer!"],
        "win_en": ["Instant dual-burner camp kitchen ready for sunrise coffee and stew!"],
        "overpay_tr": ["Kamp ocağına ankastre mutfak parası verdik."],
        "overpay_en": ["Paid indoor kitchen rates for portable propane."],
        "pass_tr": ["Odun ateşi varken tüplü ocağa gerek yok."],
        "pass_en": ["Prefer real wood smoke over propane burners."],
    },
    {
        "slug": "expedition-canvas-rucksack",
        "name_tr": "Kanvas Keşif Sırt Çantası & Mat",
        "name_en": "Waxed Canvas Expedition Rucksack",
        "desc_tr": "Altına yün battaniye bağlanmış, kösele kayışlı ağır haki mumlu kanvas keşif çantası.",
        "desc_en": "Heavy olive waxed-canvas and saddle-leather expedition backpack with strapped wool blanket.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.78,
        "real_size_cm": 78,
        "base_value": 66,
        "trap_score": 0,
        "synergy_tags": ["explore", "shelter", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Tüm keşif ekipmanı ve yün battaniye tek çantada!"],
        "win_en": ["Waxed canvas pack loaded — ready for alpine trail exploration!"],
        "overpay_tr": ["Deri kayışlı nostaljiye bütçe biraz eridi."],
        "overpay_en": ["Heritage leather tax hit hard on this rucksack."],
        "pass_tr": ["Zaten kamp alanına geldik, çanta taşımasam da olur."],
        "pass_en": ["Already at camp — skipping the heavy pack."],
    },
    {
        "slug": "chopping-stump-splitting-axe",
        "name_tr": "Odun Yarma Kütüğü & Balta",
        "name_en": "Oak Chopping Stump & Splitting Axe",
        "desc_tr": "Üstüne dişbudak saplı dövme çelik yarma baltası saplanmış kalın kabuklu meşe kütüğü.",
        "desc_en": "Thick bark-on oak chopping block stump with a forged steel hickory splitting axe embedded.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.82,
        "real_size_cm": 82,
        "base_value": 70,
        "trap_score": 0,
        "synergy_tags": ["fire", "heat", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_fire",
        "win_tr": ["Gerçek ormancı stili odun kütüğü ve çelik balta bizde!"],
        "win_en": ["True lumberjack chopping block & forged axe ready for kindling!"],
        "overpay_tr": ["Bir kütüğe antika mobilya parası ödedim."],
        "overpay_en": ["Expensive stump, crisp blade though."],
        "pass_tr": ["Hazır kırılmış odun varken elimi yormam."],
        "pass_en": ["Not swinging an axe this weekend."],
    },
    {
        "slug": "down-alpine-sleeping-roll",
        "name_tr": "Kaz Tüyü Kamp Uyku Tulumu",
        "name_en": "Down Alpine Sleeping Bag Roll",
        "desc_tr": "Haki izole mat üstüne yarı serilmiş kiremit ve antrasit bölmeli kabarık kaz tüyü uyku tulumu.",
        "desc_en": "Plush terracotta-and-charcoal baffled down mummy sleeping bag unrolled over an insulated pad.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.90,
        "real_size_cm": 95,
        "base_value": 68,
        "trap_score": 0,
        "synergy_tags": ["shelter", "comfort", "heat"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_shelter",
        "win_tr": ["Eksi derecelerde bile sıcacık kaz tüyü uyku garanti!"],
        "win_en": ["Sub-zero alpine down bag & pad secured — warm sleep guaranteed!"],
        "overpay_tr": ["Yastık yorgan dahil otel odası kadar tuttu."],
        "overpay_en": ["Paid luxury hotel linen prices for down feathers."],
        "pass_tr": ["Ateş başında sabahlarım, tuluma gerek yok."],
        "pass_en": ["I'll nap by the campfire embers instead."],
    },
    {
        "slug": "privacy-camp-shower-tent",
        "name_tr": "Portatif Kamp Duşu Kabini",
        "name_en": "Tall Portable Camp Shower Cabin",
        "desc_tr": "Tepesinde güneş ısıtmalı su torbası ve fermuarlı kapısı olan yüksek dikey kamp duş kabini.",
        "desc_en": "Tall upright forest-green pop-up camp shower cabin with zippered door and rooftop solar water bag.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.15,
        "real_size_cm": 185,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["comfort", "shelter", "tech"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_shelter",
        "win_tr": ["Ormanda sıcak duş konforu yalnızca bu kampta!"],
        "win_en": ["Private solar-heated wilderness shower cabin claimed!"],
        "overpay_tr": ["Göl kenarında spa açtık, fatura biraz kabarık."],
        "overpay_en": ["Paid spa retreat rates for a pop-up shower booth."],
        "pass_tr": ["Buz gibi göle atlarım daha ferah!"],
        "pass_en": ["The alpine lake is my shower."],
    },
    {
        "slug": "canvas-firewood-tote-rack",
        "name_tr": "Kanvas Odun Taşıma Sepeti",
        "name_en": "Canvas Firewood Tote Rack",
        "desc_tr": "Kıvrımlı siyah ferforje iskeleti ve kalın haki kanvas askısı içinde kuru huş odunları.",
        "desc_en": "Curved wrought-iron fireside log cradle lined with heavy waxed canvas packed with split birch.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.78,
        "real_size_cm": 76,
        "base_value": 60,
        "trap_score": 0,
        "synergy_tags": ["fire", "heat", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_heat",
        "win_tr": ["Kuru odun taşıma sepeti kamp ateşinin hemen yanında hazır!"],
        "win_en": ["Canvas firewood tote rack stocked — campfire won't go cold tonight!"],
        "overpay_tr": ["Bir sepet kuru çıraya butik şömine parası verdik."],
        "overpay_en": ["Paid designer hearth prices for firewood storage."],
        "pass_tr": ["Odunu kucakta taşırım, sepete gerek yok."],
        "pass_en": ["My arms work fine for hauling logs."],
    },
    {
        "slug": "canvas-campfire-director-bench",
        "name_tr": "İki Kişilik Kanvas Kamp Bankı",
        "name_en": "Two-Seat Wooden Canvas Camp Bench",
        "desc_tr": "Yastıklı kolçaklı, katlanır sert ahşap ve kalın haki kanvas iki kişilik kamp bankı.",
        "desc_en": "Double-wide folding hardwood and heavy khaki-canvas loveseat camp bench with padded armrests.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 1.02,
        "real_size_cm": 125,
        "base_value": 75,
        "trap_score": 0,
        "synergy_tags": ["comfort", "fire", "guitar"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_seat",
        "win_tr": ["Ateş karşısında çift kişilik VIP loca kuruldu!"],
        "win_en": ["Fireside loveseat bench locked in — double the comfort!"],
        "overpay_tr": ["İki kişilik koltuğa VIP bilet parası verdik."],
        "overpay_en": ["Paid double-decker lounge rates for canvas seating."],
        "pass_tr": ["Tek kişilik sandalye bana yeter."],
        "pass_en": ["One seat is plenty for me."],
    },
    {
        "slug": "folding-camp-cot-bed",
        "name_tr": "Katlanır Kamp Yatağı",
        "name_en": "Folding Canvas Camp Cot",
        "desc_tr": "Çapraz ahşap ayaklı, haki kanvas gerili ve köşesinde katlı ekose battaniyeli kamp yatağı.",
        "desc_en": "Cross-braced hardwood folding canvas camp cot topped with a folded plaid wool camp blanket.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 1.06,
        "real_size_cm": 155,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["shelter", "comfort", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_comfort",
        "win_tr": ["Yerden yüksekte, ekose battaniyeli rahat uyku artık garanti!"],
        "win_en": ["Elevated off the damp pine floor — folding canvas cot & blanket locked in!"],
        "overpay_tr": ["Katlanır karyolaya yayla oteli süiti parası verdik."],
        "overpay_en": ["Paid boutique lodge rates for a canvas cot."],
        "pass_tr": ["Mat serip yerde yatarım daha pratik."],
        "pass_en": ["Sleeping pad on flat ground is plenty for me."],
    },
    {
        "slug": "tripod-stargazing-telescope",
        "name_tr": "Üç Ayaklı Gökyüzü Teleskobu",
        "name_en": "Brass Tripod Stargazing Telescope",
        "desc_tr": "Dişbudak ağacı üç ayak üzerinde yükselen zümrüt yeşili ve pirinç mercekli gökyüzü teleskobu.",
        "desc_en": "Deep-emerald and brass refractor sky telescope mounted on an extended ash-wood tripod.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.08,
        "real_size_cm": 145,
        "base_value": 86,
        "trap_score": 0,
        "synergy_tags": ["explore", "light", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_vibe",
        "win_tr": ["Samanyolu ve Satürn halkaları bu gece göl üstünden izlenecek!"],
        "win_en": ["Alpine Milky Way observatory set up — brass optics locked on Saturn!"],
        "overpay_tr": ["Uzay ajansı bütçesiyle teleskop aldık."],
        "overpay_en": ["Paid observatory fees for brass stargazing glass."],
        "pass_tr": ["Çıplak gözle yıldız sayarım daha iyi."],
        "pass_en": ["Stargazing naked-eye is free."],
    },
    {
        "slug": "cedar-fly-fishing-rod-rack",
        "name_tr": "Ahşap Olta & Makara Standı",
        "name_en": "Cedar Fly-Fishing Rod & Tackle Stand",
        "desc_tr": "İki grafit sinek oltası, pirinç makara ve hasır balıkçı sepeti taşıyan sedir ahşap A-stand.",
        "desc_en": "Compact A-frame cedar wood rack holding two graphite fly rods, brass reels, and wicker creel.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.04,
        "real_size_cm": 130,
        "base_value": 79,
        "trap_score": 0,
        "synergy_tags": ["fishing", "lake", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Profesyonel olta takımı ve hasır sepet kıyıya kuruldu!"],
        "win_en": ["Cedar fly-rod stand & wicker creel rigged for morning trout!"],
        "overpay_tr": ["Balıkları tutmadan olta dükkanını satın aldık."],
        "overpay_en": ["Steep tackle bill before catching a single trout."],
        "pass_tr": ["Balık tutacak sabır bende yok."],
        "pass_en": ["Passing on fly-fishing — I'll just eat the catch."],
    },
    {
        "slug": "solar-campsite-string-post",
        "name_tr": "Güneş Enerjili Kamp Işık Direği",
        "name_en": "Solar Campsite Lantern Pole",
        "desc_tr": "Tepesinde mini güneş paneli ve üç sıcak Edison ampul sallanan mat siyah üç ayaklı kamp direği.",
        "desc_en": "Weighted matte-black tripod camp pole with mini solar head and three hanging warm Edison bulbs.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.06,
        "real_size_cm": 155,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["light", "tech", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_light",
        "win_tr": ["Gece olunca tüm kamp meydanı sıcak Edison ışığıyla parlayacak!"],
        "win_en": ["Solar Edison string pole up — warm camp plaza illumination!"],
        "overpay_tr": ["Üç ampule şehir aydınlatma vergisi verdik."],
        "overpay_en": ["Paid streetlight money for three warm bulbs."],
        "pass_tr": ["Kamp ateşinin ışığı yeterince romantik."],
        "pass_en": ["Campfire glow is all the lighting I need."],
    },
    # --- Sheet 3 (Items 33-38 shore_ground, Items 39-48 lake_water) ---
    {
        "slug": "loyal-golden-camp-dog",
        "name_tr": "Sadık Golden Kamp Köpeği",
        "name_en": "Loyal Golden Retriever on Camp Mat",
        "desc_tr": "Boynunda kırmızı fularıyla ekose kamp matı üzerinde uslu oturan sadık golden retriever.",
        "desc_en": "Friendly golden retriever wearing a red bandana sitting calmly on a folded plaid camp mat.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.90,
        "real_size_cm": 90,
        "base_value": 88,
        "trap_score": 0,
        "synergy_tags": ["comfort", "explore", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_vibe",
        "win_tr": ["Kampın en iyi dostu ve gece bekçisi artık yanımızda!"],
        "win_en": ["Every great camp needs a loyal golden retriever — best bid of the night!"],
        "overpay_tr": ["Böyle tatlı kamp dostuna tüm bütçe helal olsun!"],
        "overpay_en": ["Zero ceiling on bids for the goodest camp boy."],
        "pass_tr": ["Köpek maması getirmeyi unuttum."],
        "pass_en": ["Only passing because my pack is out of dog treats."],
    },
    {
        "slug": "canvas-tarp-shade-canopy",
        "name_tr": "Direkli Kanvas Kamp Tentesi",
        "name_en": "Pitched Canvas Shade Canopy",
        "desc_tr": "Altı ahşap direk üstünde gerili, kamp mutfağını ve oturma alanını koruyan geniş bej kanvas tente.",
        "desc_en": "Wide beige waxed-canvas shelter tarp pitched taut on six sturdy timber poles for rain and sun shade.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.32,
        "real_size_cm": 210,
        "base_value": 86,
        "trap_score": 0,
        "synergy_tags": ["shelter", "comfort", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_shelter",
        "win_tr": ["Güneş de yağmur da işlemez, kamp meydanı gölgelendi!"],
        "win_en": ["Pitched canvas canopy up — rain-proof lakeside lounge secured!"],
        "overpay_tr": ["Bir kanvas brandaya açık hava çardağı parası ödedik."],
        "overpay_en": ["Pricey timber poles and canvas, worth it if storms roll in."],
        "pass_tr": ["Çam ağaçlarının gölgesi bana yeter."],
        "pass_en": ["Pine canopy overhead is already free."],
    },
    {
        "slug": "wooden-archery-target-stand",
        "name_tr": "Ahşap Okçuluk Hedefi & Yay Standı",
        "name_en": "Straw Archery Target & Recurve Stand",
        "desc_tr": "Üç ayaklı ahşap şövale üstünde saman hedef tahtası ve yanında lamine ahşap klasik yay.",
        "desc_en": "Coiled straw archery target boss on a wooden 3-leg easel beside a laminated wood recurve bow.",
        "zone": "shore_ground",
        "height_class": "tall",
        "physical_scale": 1.06,
        "real_size_cm": 140,
        "base_value": 77,
        "trap_score": 0,
        "synergy_tags": ["explore", "classic", "fishing"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Kamp okçuluk turnuvası ve klasik yay bizim!"],
        "win_en": ["Straw target & recurve bow set up — camp archery tournament begins!"],
        "overpay_tr": ["Robin Hood özentiliğine biraz fazla ödedik."],
        "overpay_en": ["Steep entry fee for wilderness target practice."],
        "pass_tr": ["Okları çam ağaçlarına saplamayayım şimdi."],
        "pass_en": ["Passing before someone shoots the tent."],
    },
    {
        "slug": "wooden-expedition-camp-trunk",
        "name_tr": "Ahşap Keşif Kamp Sandığı",
        "name_en": "Wooden Expedition Camp Trunk",
        "desc_tr": "Dövme demir köşebentli, pirinç kilitli ve deri taşıma kulplu sağlam meşe kamp sandığı.",
        "desc_en": "Iron-bound seasoned oak expedition footlocker trunk with brass clasp and stitched leather handles.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 0.82,
        "real_size_cm": 88,
        "base_value": 66,
        "trap_score": 0,
        "synergy_tags": ["classic", "explore", "shelter"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "shore_gear",
        "win_tr": ["Tüm erzak ve kamp malzemesi demir köşeli sandıkta güvende!"],
        "win_en": ["Iron-bound expedition trunk secured — rations stay dry and critter-proof!"],
        "overpay_tr": ["Meşe sandığa hazine kasası muamelesi yaptık."],
        "overpay_en": ["Paid treasure-chest money for camp storage."],
        "pass_tr": ["Sırt çantamda her şey sığıyor."],
        "pass_en": ["My rucksack holds everything I need."],
    },
    {
        "slug": "collapsed-broken-pole-tent",
        "name_tr": "Direği Kırılmış Çökmüş Çadır",
        "name_en": "Collapsed Broken-Pole Tent Wreck",
        "desc_tr": "Kırılmış fiberglas direkleri dışarı fırlamış, yırtık parlak mavi naylon çadır enkazı.",
        "desc_en": "Sad deflated puddle of torn bright-blue nylon tent fabric with snapped fiberglass poles poking out.",
        "zone": "shore_ground",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 135,
        "base_value": 15,
        "trap_score": 86,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["shelter", "comfort"],
        "slot_key": "shore_trap",
        "win_tr": ["Direkler kırık ama belki branda olarak örtünürüz..."],
        "win_en": ["Snapped poles and ripped nylon — guess it's a blanket now..."],
        "overpay_tr": ["Çökmüş naylon enkazına şato parası ödedim, jüri acımayacak!"],
        "overpay_en": ["Overpaid for collapsed plastic wreckage — roast incoming!"],
        "pass_tr": ["Buna rüzgar değil sivrisinek konsa çöker!"],
        "pass_en": ["Hard pass on a tent that lost a fight with a breeze!"],
    },
    {
        "slug": "broken-desk-lamp-in-woods",
        "name_tr": "Ormanın Ortasında Kırık Masa Lambası",
        "name_en": "Corded Broken Office Desk Lamp",
        "desc_tr": "Cam başlığı çatlak, prize takılan fişli kablosu yanında duran ezik yeşil ofis lambası.",
        "desc_en": "Dented green banker's office desk lamp with cracked glass shade and coiled two-prong wall cord.",
        "zone": "shore_ground",
        "height_class": "medium",
        "physical_scale": 0.66,
        "real_size_cm": 58,
        "base_value": 14,
        "trap_score": 88,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["light", "tech"],
        "slot_key": "shore_trap",
        "win_tr": ["Çam ağacında 220V priz bulursak hemen yakarız!"],
        "win_en": ["Now we just need a wall outlet growing out of a pine tree!"],
        "overpay_tr": ["Ormanda fişli kırık masa lambasına para bastım!"],
        "overpay_en": ["Paid wilderness gear rates for a corded broken office lamp!"],
        "pass_tr": ["Fişi toprağa mı sokacağız, kesin tuzak!"],
        "pass_en": ["Zero wall outlets in the forest — obvious trap!"],
    },
    {
        "slug": "varnished-pine-rowboat",
        "name_tr": "Vernikli Çam Ahşap Göl Sandalı",
        "name_en": "Varnished Pine Lake Rowboat",
        "desc_tr": "Kürekleri küpeşte içine yerleştirilmiş, klasik bindirme vernikli çam ağacı göl sandalı.",
        "desc_en": "Classic clinker-built varnished pine lake rowboat with two wooden oars tucked inside gunwales.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.18,
        "real_size_cm": 260,
        "base_value": 92,
        "trap_score": 0,
        "synergy_tags": ["lake", "fishing", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Klasik vernikli ahşap sandal gölün kraliçesi gibi süzülüyor!"],
        "win_en": ["Classic varnished pine rowboat launched — smooth waters ahead!"],
        "overpay_tr": ["El işçiliği tekneye biraz kaptırdık ama asaletine değer."],
        "overpay_en": ["Splurged on varnished woodwork, still the finest craft on the lake."],
        "pass_tr": ["Kano varken ağır sandal çekemem."],
        "pass_en": ["Too much hull for my solo trip."],
    },
    {
        "slug": "bamboo-touring-paddleboard",
        "name_tr": "Bambu Stand-Up Paddleboard",
        "name_en": "Bamboo Wood Touring Paddleboard",
        "desc_tr": "Siyah tutuş pedi ve güvertesinde düz duran küreğiyle şık bal rengi bambu kaplama SUP tahtası.",
        "desc_en": "Sleek honey-bamboo veneer touring stand-up paddleboard with traction pad and paddle on deck.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.06,
        "real_size_cm": 220,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["lake", "explore", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Sabah güneşinde gölde bambu paddleboard keyfi başlasın!"],
        "win_en": ["Bamboo touring SUP gliding across the morning mirror lake!"],
        "overpay_tr": ["Bir tahtaya sörf kulübü aidatı ödedik."],
        "overpay_en": ["Paid beach-club prices for alpine bamboo."],
        "pass_tr": ["Dengemi kaybedip buz gibi suya düşmeyeyim."],
        "pass_en": ["I'd tip straight into cold lake water."],
    },
    {
        "slug": "pontoon-angler-float-craft",
        "name_tr": "Şişme Katamaran Balıkçı Platformu",
        "name_en": "Inflatable Pontoon Angler Float",
        "desc_tr": "Yüksek katlanır koltuklu ve olta tutuculu haki-antrasit ikiz pontonlu şişme balıkçı teknesi.",
        "desc_en": "Olive-and-charcoal twin-pontoon inflatable angler craft with elevated seat and rod holders.",
        "zone": "lake_water",
        "height_class": "medium",
        "physical_scale": 1.05,
        "real_size_cm": 210,
        "base_value": 83,
        "trap_score": 0,
        "synergy_tags": ["lake", "fishing", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Koltuklu katamaran balıkçı teknesiyle koyun hakimi benim!"],
        "win_en": ["Twin-pontoon angler rig launched — trophy trout watch out!"],
        "overpay_tr": ["Balıkçı koltuğuna kaptan köşkü parası verdik."],
        "overpay_en": ["Expensive pontoons, built like a floating recliner."],
        "pass_tr": ["Kıyıdan olta atmak daha stressiz."],
        "pass_en": ["Passing on the twin-pontoon rig."],
    },
    {
        "slug": "floating-cedar-picnic-pontoon",
        "name_tr": "Yüzer Ahşap Piknik Salı",
        "name_en": "Floating Cedar Lake Picnic Raft",
        "desc_tr": "Siyah pontonlar üzerinde ortasında soğutucu masası bulunan çıtalı kızıl sedir yüzer piknik salı.",
        "desc_en": "Slatted red-cedar square floating lake picnic raft on pontoons with built-in low cooler table.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.02,
        "real_size_cm": 195,
        "base_value": 80,
        "trap_score": 0,
        "synergy_tags": ["lake", "cooking", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_prop",
        "win_tr": ["Gölün ortasında yüzer piknik terası kuruldu!"],
        "win_en": ["Floating cedar picnic patio moored right in the cove!"],
        "overpay_tr": ["Su üstü restorana biraz fazla hesap ödedik."],
        "overpay_en": ["Waterfront dining surcharge hit hard on this raft."],
        "pass_tr": ["Pikniği kıyıdaki çimde yaparım."],
        "pass_en": ["Solid ground picnics for me, thanks."],
    },
    {
        "slug": "tandem-touring-kayak",
        "name_tr": "Çift Kişilik Tur Kayağı",
        "name_en": "Tandem Touring Kayak",
        "desc_tr": "Zümrüt yeşili gövdeli, maun ahşap güverteli ve çift taraflı ahşap kürekli iki kişilik tur kayağı.",
        "desc_en": "Emerald-green hull tandem touring kayak with varnished wood deck and double-bladed wood paddle.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.32,
        "real_size_cm": 255,
        "base_value": 84,
        "trap_score": 0,
        "synergy_tags": ["lake", "explore", "fishing"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Çift kişilik tur kayağıyla gölün karşı kıyısına süzülüyoruz!"],
        "win_en": ["Tandem wood-deck touring kayak launched — fast glides across the lake!"],
        "overpay_tr": ["Bir kayağa sürat teknesi parası bastık ama akıp gidiyor."],
        "overpay_en": ["Paid speedboat rates for dual-paddle elegance."],
        "pass_tr": ["Tek kişilik kano bana yeter."],
        "pass_en": ["Too long for my solo paddle."],
    },
    {
        "slug": "hand-lashed-log-raft",
        "name_tr": "Halatla Bağlı Kütük Sal",
        "name_en": "Hand-Lashed Timber Log Raft",
        "desc_tr": "Kalın kendir halatlarla sıkıca bağlanmış, ahşap kürekli klasik el yapımı çam kütük sal.",
        "desc_en": "Classic hand-lashed pine timber log raft bound tightly with hemp rope and paired with a wooden paddle.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.05,
        "real_size_cm": 185,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["lake", "classic", "explore"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Gerçek izci usulü halatlı kütük sal göle indirildi!"],
        "win_en": ["Hand-lashed timber log raft moored — true frontier spirit on water!"],
        "overpay_tr": ["Sekiz kütük ve biraz halata yat limanı kirası ödedik."],
        "overpay_en": ["Paid custom shipyard rates for rope-lashed logs."],
        "pass_tr": ["Ayaklarım ıslanmasın, sandal tercih ederim."],
        "pass_en": ["Prefer high gunwales over wet toes."],
    },
    {
        "slug": "classic-wooden-sail-dinghy",
        "name_tr": "Küçük Ahşap Yelkenli Dinghy",
        "name_en": "Classic Wooden Lake Sail Dinghy",
        "desc_tr": "Krem kanvas üçgen yelkeni açık, cilalı maun gövdeli klasik küçük göl yelkenlisi.",
        "desc_en": "Varnished mahogany small lake sail dinghy with raised cream canvas triangular sail.",
        "zone": "lake_water",
        "height_class": "tall",
        "physical_scale": 1.16,
        "real_size_cm": 240,
        "base_value": 90,
        "trap_score": 0,
        "synergy_tags": ["lake", "explore", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Yelkenler fora! Rüzgarla gölü baştan başa geçeceğiz!"],
        "win_en": ["Mahogany sail dinghy rigged and catching the alpine breeze!"],
        "overpay_tr": ["Yat kulübü üyeliği dahilmiş gibi ödedik ama efsane duruyor!"],
        "overpay_en": ["Paid regatta money for a miniature mahogany sailboat!"],
        "pass_tr": ["Rüzgar kesilirse küreksiz kalırız."],
        "pass_en": ["Too pricey if the afternoon breeze dies."],
    },
    {
        "slug": "floating-camp-water-lounger",
        "name_tr": "Yüzer Kamp Gölü Dinlenme Yatağı",
        "name_en": "Floating Camp Water Lounger",
        "desc_tr": "Haki kanvas kenarlı, krem şişme minderli ve entegre baş yastıklı göl içi yüzer şezlong.",
        "desc_en": "Olive-trimmed canvas and cream ribbed floating lake lounger with built-in bolster pillow.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 0.96,
        "real_size_cm": 165,
        "base_value": 62,
        "trap_score": 0,
        "synergy_tags": ["lake", "comfort"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_craft",
        "win_tr": ["Gölün ortasında güneşlenme ve keyif seansı başladı!"],
        "win_en": ["Floating camp lounger deployed — prime lakeside afternoon drifting!"],
        "overpay_tr": ["Su üstü şekerlemeye biraz yüksek fiyat çektik."],
        "overpay_en": ["Pricey pool float, fits the alpine palette though."],
        "pass_tr": ["Kıyıda hamak varken suda uyumam."],
        "pass_en": ["I'd rather nap dry on shore."],
    },
    {
        "slug": "wooden-lakeside-floating-dock-raft",
        "name_tr": "Ahşap Yüzer Güneşlenme İskelesi",
        "name_en": "Floating Timber Swim Deck Raft",
        "desc_tr": "Köşeleri halat koçboynuzlu, üstünde katlı kanvas minder bulunan altın tik yüzer yüzme platformu.",
        "desc_en": "Weathered golden-teak floating swim deck platform with corner cleats and folded sun mat.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 1.12,
        "real_size_cm": 230,
        "base_value": 85,
        "trap_score": 0,
        "synergy_tags": ["lake", "comfort", "shelter"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_prop",
        "win_tr": ["Gölün ortasında özel tik güneşlenme iskelesi açıldı!"],
        "win_en": ["Private golden-teak floating swim deck anchored off shore!"],
        "overpay_tr": ["Kıyı imarı pahalıymış ama manzara 10/10."],
        "overpay_en": ["Paid marina dockage fees for floating teak."],
        "pass_tr": ["Kıyıdaki kayalardan atlarım."],
        "pass_en": ["Jumping straight off the shoreline works."],
    },
    {
        "slug": "giant-rubber-bath-ducky",
        "name_tr": "Dev Sarı Plastik Banyo Ördeği",
        "name_en": "Giant Yellow Inflatable Bath Ducky",
        "desc_tr": "Dağ gölünün ortasında parlayan dev parlak sarı vinil şişme banyo ördeği.",
        "desc_en": "Ridiculously oversized glossy bright-yellow vinyl bathtub ducky float with wide orange bill.",
        "zone": "lake_water",
        "height_class": "medium",
        "physical_scale": 0.88,
        "real_size_cm": 125,
        "base_value": 18,
        "trap_score": 80,
        "synergy_tags": ["trap", "lake"],
        "anti_synergy_tags": ["classic", "fishing"],
        "slot_key": "lake_trap",
        "win_tr": ["Vahşi doğada vak vak! Dev sarı ördek suya indi!"],
        "win_en": ["Squeak-squeak in alpine wilderness — giant bath ducky deployed!"],
        "overpay_tr": ["Ahşap sandal yerine dev küvet ördeğine servet bastım!"],
        "overpay_en": ["Paid wooden boat money for an oversized bathtub toy!"],
        "pass_tr": ["Bütün balıklar bu neon sarıyı görünce kaçar!"],
        "pass_en": ["Hard pass — neon vinyl scares every trout in the lake!"],
    },
]


def rescue_thin_cell(cell: Image.Image) -> Image.Image:
    from collections import deque

    base = remove_background(cell, use_rembg=True, alpha_matting=False)
    rgba = cell.convert("RGBA")
    src = rgba.load()
    dst = base.load()
    if src is None or dst is None:
        return crop_alpha_bounds(base)
    w, h = rgba.size
    corners = [src[2, 2][:3], src[w - 3, 2][:3], src[2, h - 3][:3], src[w - 3, h - 3][:3]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    exterior = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not exterior[idx]:
                exterior[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not exterior[idx]:
                exterior[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        r, g, b, _ = src[cx, cy]
        dist = ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5
        if dist <= 22:
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    n_idx = ny * w + nx
                    if not exterior[n_idx]:
                        exterior[n_idx] = 1
                        q.append((nx, ny))

    for y in range(h):
        for x in range(w):
            r, g, b, _ = src[x, y]
            dist = ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5
            chroma = max(r, g, b) - min(r, g, b)
            if not exterior[y * w + x]:
                # Preserve BiRefNet transparency inside enclosed tripod/frame holes on neutral gray
                if dst[x, y][3] >= 64 or dist > 38 or chroma > 18:
                    dst[x, y] = (r, g, b, 255)
                else:
                    dst[x, y] = (0, 0, 0, 0)
                continue
            if dist > 24:
                wire_a = min(255, int((dist - 16) * 10))
                if wire_a > dst[x, y][3]:
                    dst[x, y] = (r, g, b, wire_a)
    return crop_alpha_bounds(strip_small_alpha_islands(base))


def _peel_kayak_cast_shadow(image: Image.Image) -> Image.Image:
    """Peel neutral-gray cast floor shadow upward from the bottom edge beneath the emerald kayak hull."""
    rgba = image.convert("RGBA")
    px = rgba.load()
    if px is None:
        return rgba
    w, h = rgba.size
    for x in range(w):
        by = -1
        for y in range(h - 1, -1, -1):
            if px[x, y][3] > 20:
                by = y
                break
        if by < 0:
            continue
        peel_ys: list[int] = []
        y = by
        while y >= 0 and len(peel_ys) < 24:
            r, g, b, a = px[x, y]
            if a <= 20:
                break
            chroma = max(r, g, b) - min(r, g, b)
            if chroma <= 8 and (g - r) <= 6:
                peel_ys.append(y)
                y -= 1
            else:
                break
        if peel_ys and y >= 0:
            sr, sg, sb, sa = px[x, y]
            if sa > 20 and (sg - sr) >= 7:
                for py in peel_ys:
                    px[x, py] = (0, 0, 0, 0)
    return crop_alpha_bounds(strip_small_alpha_islands(rgba, min_pixels=36))


def _clean_cot_foot_sliver(image: Image.Image) -> Image.Image:
    """Trim horizontal thin low-chroma cast shadow slivers attached to cot feet in the bottom band."""
    rgba = image.convert("RGBA")
    px = rgba.load()
    if px is None:
        return rgba
    w, h = rgba.size
    y_start = int(h * 0.58)
    candidates: list[tuple[int, int, int]] = []
    for x in range(w):
        segs: list[tuple[int, int]] = []
        in_seg = False
        sy = 0
        for y in range(y_start, h):
            if px[x, y][3] > 20 and not in_seg:
                in_seg = True
                sy = y
            elif px[x, y][3] <= 20 and in_seg:
                in_seg = False
                segs.append((sy, y - 1))
        if in_seg:
            segs.append((sy, h - 1))
        if not segs:
            continue
        y0, y1 = segs[-1]
        if y0 <= y_start or (y1 - y0 + 1) > 5:
            continue
        is_gray_sliver = True
        for yy in range(y0, y1 + 1):
            r, g, b, _ = px[x, yy]
            chroma = max(r, g, b) - min(r, g, b)
            lum = (r + g + b) / 3.0
            if chroma > 7 or lum < 42 or lum > 72:
                is_gray_sliver = False
                break
        if is_gray_sliver:
            candidates.append((x, y0, y1))

    # Only trim contiguous horizontal runs >= 4px wide so 1-2px rounded rubber foot tips stay intact
    runs: list[list[tuple[int, int, int]]] = []
    for cand in candidates:
        if (
            runs
            and cand[0] == runs[-1][-1][0] + 1
            and abs(cand[1] - runs[-1][-1][1]) <= 2
        ):
            runs[-1].append(cand)
        else:
            runs.append([cand])

    for run in runs:
        if len(run) >= 4:
            for cx, y0, y1 in run:
                for cy in range(y0, y1 + 1):
                    px[cx, cy] = (0, 0, 0, 0)

    return crop_alpha_bounds(strip_small_alpha_islands(rgba, min_pixels=24))


def rescue_replacement_cell(cell: Image.Image, slug: str = "") -> Image.Image:
    """Thin-object rescue for studio gray sheets without restoring neutral cast ground shadows."""
    base = remove_background(cell, use_rembg=True, alpha_matting=False)
    rgba = cell.convert("RGBA")
    src = rgba.load()
    dst = base.load()
    if src is None or dst is None:
        return crop_alpha_bounds(strip_small_alpha_islands(base))
    w, h = rgba.size
    corners = [src[2, 2][:3], src[w - 3, 2][:3], src[2, h - 3][:3], src[w - 3, h - 3][:3]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    for y in range(h):
        for x in range(w):
            r, g, b, _ = src[x, y]
            a = dst[x, y][3]
            dist = ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5
            chroma = max(r, g, b) - min(r, g, b)
            lum = (r + g + b) / 3.0
            is_neutral_backdrop_or_shadow = chroma <= 14 and 68 <= lum <= 165 and dist <= 75
            if a >= 96:
                if is_neutral_backdrop_or_shadow and a < 210:
                    dst[x, y] = (0, 0, 0, 0)
                else:
                    dst[x, y] = (r, g, b, a)
            else:
                # Only recover genuinely colored thin structures (brown wood poles/legs) or very dark iron (< 42 lum)
                if not is_neutral_backdrop_or_shadow and (chroma >= 20 or lum < 42):
                    dst[x, y] = (r, g, b, 255)
                else:
                    dst[x, y] = (0, 0, 0, 0)
    out = crop_alpha_bounds(strip_small_alpha_islands(base, min_pixels=48))
    if slug == "tandem-touring-kayak":
        out = _peel_kayak_cast_shadow(out)
    elif slug == "folding-camp-cot-bed":
        out = _clean_cot_foot_sliver(out)
    return out


def strip_small_alpha_islands(image: Image.Image, min_pixels: int = 36) -> Image.Image:
    """Zero out tiny disconnected alpha speckles/fragments (e.g. broken guy-line specks)."""
    from collections import deque

    rgba = image.convert("RGBA")
    px = rgba.load()
    if px is None:
        return rgba
    w, h = rgba.size
    visited = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if visited[idx] or px[x, y][3] <= 20:
                continue
            comp: list[tuple[int, int]] = []
            q: deque[tuple[int, int]] = deque([(x, y)])
            visited[idx] = 1
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        n_idx = ny * w + nx
                        if not visited[n_idx] and px[nx, ny][3] > 20:
                            visited[n_idx] = 1
                            q.append((nx, ny))
            if len(comp) < min_pixels:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)
    return rgba


def rescue_geodesic_dome(cell: Image.Image) -> Image.Image:
    """Make enclosed neutral-gray clear vinyl/glass dome panels translucent while keeping ribs, door, and floor rug solid."""
    base = remove_background(cell, use_rembg=True, alpha_matting=False)
    rgba = cell.convert("RGBA")
    src = rgba.load()
    dst = base.load()
    if src is None or dst is None:
        return crop_alpha_bounds(base)
    w, h = rgba.size
    corners = [src[2, 2][:3], src[w - 3, 2][:3], src[2, h - 3][:3], src[w - 3, h - 3][:3]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    bbox = base.getbbox()
    top_y = bbox[1] if bbox else 0
    bot_y = bbox[3] if bbox else h
    glass_cutoff_y = top_y + int((bot_y - top_y) * 0.72)

    for y in range(h):
        for x in range(w):
            a = dst[x, y][3]
            if a == 0:
                continue
            r, g, b, _ = src[x, y]
            dist = ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5
            chroma = max(r, g, b) - min(r, g, b)
            lum = (r + g + b) / 3.0
            if y < glass_cutoff_y and dist <= 24 and chroma <= 15 and 110 <= lum <= 185:
                # Subtle translucent glass reflection instead of opaque studio gray
                dst[x, y] = (212, 222, 232, 46)
            elif y < glass_cutoff_y and dist <= 32 and chroma <= 16 and 115 <= lum <= 195:
                alpha_glass = min(a, max(54, int((dist - 18) * 10)))
                dst[x, y] = (r, g, b, alpha_glass)
    return crop_alpha_bounds(base)


def analyze_item_geometry(webp_path: Path) -> dict[str, float | int]:
    img = Image.open(webp_path).convert("RGBA")
    w, h = img.size
    px = img.load()
    assert px is not None

    non_zero = 0
    bottom_band_start = max(0, int(h * 0.82))
    weighted_y_sum = 0.0
    weighted_a_sum = 0.0
    foot_xs: list[int] = []

    for y in range(h):
        for x in range(w):
            a = px[x, y][3]
            if a > 20:
                non_zero += 1
                if y >= bottom_band_start:
                    weight = (a / 255.0) * ((y - bottom_band_start + 1) / max(1, h - bottom_band_start))
                    weighted_y_sum += (y / max(1, h - 1)) * weight
                    weighted_a_sum += weight
                    foot_xs.append(x)

    alpha_fill = non_zero / max(1, w * h)
    raw_baseline = (weighted_y_sum / weighted_a_sum) if weighted_a_sum > 0 else 0.94
    baseline_y = round(min(0.98, max(0.86, raw_baseline + 0.03)), 4)

    if foot_xs:
        span = (max(foot_xs) - min(foot_xs) + 1) / max(1, w)
        footprint_w = round(min(0.96, max(0.28, span)), 4)
    else:
        footprint_w = 0.65

    return {
        "naturalWidth": w,
        "naturalHeight": h,
        "aspectRatio": round(w / max(1, h), 4),
        "baselineY": baseline_y,
        "footprintWidthRatio": footprint_w,
        "alphaFillRatio": round(alpha_fill, 4),
    }


def analyze_scene_ambient(bg_webp: Path) -> dict[str, object]:
    img = Image.open(bg_webp).convert("RGB")
    w, h = img.size
    px = img.load()
    assert px is not None

    samples: list[tuple[int, int, int, float]] = []
    for y in range(int(h * 0.42), int(h * 0.92), 4):
        for x in range(int(w * 0.10), int(w * 0.70), 4):
            r, g, b = px[x, y]
            lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
            samples.append((r, g, b, lum))

    samples.sort(key=lambda s: s[3])
    n = len(samples)
    dark_slice = samples[: max(1, n // 6)]
    mid_slice = samples[n // 3 : (2 * n) // 3]

    def avg_rgb(items: list[tuple[int, int, int, float]]) -> tuple[int, int, int]:
        cnt = max(1, len(items))
        return (
            round(sum(i[0] for i in items) / cnt),
            round(sum(i[1] for i in items) / cnt),
            round(sum(i[2] for i in items) / cnt),
        )

    amb = avg_rgb(mid_slice)
    dark = avg_rgb(dark_slice)
    shadow = (
        max(10, round(dark[0] * 0.36)),
        max(12, round(dark[1] * 0.36)),
        max(10, round(dark[2] * 0.34)),
    )
    return {
        "ambientRgb": list(amb),
        "shadowRgb": list(shadow),
        "meanLuminance": round(sum(s[3] for s in samples) / max(1, n) / 255.0, 3),
    }


def render_dark_audit(items_dir: Path, slugs: list[str], out_png: Path) -> None:
    cell = 200
    pad = 14
    cols = 8 if len(slugs) > 16 else 4
    rows = max(1, math.ceil(len(slugs) / cols))
    canvas = Image.new("RGB", (cols * cell, rows * cell), (20, 24, 33))
    for idx, slug in enumerate(slugs):
        p = items_dir / f"{slug}.webp"
        im = Image.open(p).convert("RGBA")
        im.thumbnail((cell - pad * 2, cell - pad * 2), Image.Resampling.LANCZOS)
        r, c = divmod(idx, cols)
        ox = c * cell + (cell - im.width) // 2
        oy = r * cell + (cell - im.height) // 2
        canvas.paste(im, (ox, oy), im)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, format="PNG")


def _sql_quote(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def write_seed_sql(out_sql: Path) -> None:
    active_ids_sql = ", ".join(_sql_quote(f"{THEME_SLUG}-{item['slug']}") for item in ITEMS_SPEC)
    lines: list[str] = [
        "-- Idempotent D1 seed for lakeside-camp live 2.5D scene theme (48 items)",
        "INSERT INTO themes (id, slug, title_tr, title_en, desc_tr, desc_en, layout_mode, aspect_ratio, bg_r2_key, is_active, created_at) "
        f"VALUES ({_sql_quote(THEME_ID)}, {_sql_quote(THEME_SLUG)}, "
        f"{_sql_quote('Gölde Kamp & Hayatta Kalma')}, {_sql_quote('Lakeside Wilderness Camp')}, "
        f"{_sql_quote('Orman kıyısında dev çadırlar, kamp ateşi, döküm güveçler ve gölde süzülen kanolarla açık hava kampını kur!')}, "
        f"{_sql_quote('Build an alpine lakeside basecamp with canvas tents, crackling fire rings, canoes on calm water, and comedic camp traps.')}, "
        f"'scene_slots', '16:9', {_sql_quote(BG_KEY)}, 1, 1700000002000) "
        "ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, title_tr=excluded.title_tr, title_en=excluded.title_en, desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, layout_mode=excluded.layout_mode, aspect_ratio=excluded.aspect_ratio, bg_r2_key=excluded.bg_r2_key, is_active=1;",
        f"DELETE FROM items WHERE theme_id = {_sql_quote(THEME_ID)} AND id NOT IN ({active_ids_sql});",
    ]

    for idx, item in enumerate(ITEMS_SPEC):
        slug = item["slug"]
        item_id = f"{THEME_SLUG}-{slug}"
        r2_key = f"themes/{THEME_SLUG}/items/{slug}.webp"
        bot_lines = json.dumps(
            {
                "onWin": {"tr": item["win_tr"], "en": item["win_en"]},
                "onOverpay": {"tr": item["overpay_tr"], "en": item["overpay_en"]},
                "onPass": {"tr": item["pass_tr"], "en": item["pass_en"]},
            },
            ensure_ascii=False,
        )
        col = idx % 4
        row = (idx // 4) % 4
        scene_x = round(10.0 + col * 21.0, 1)
        scene_y = round(42.0 + row * 12.0, 1)
        scene_w = 18.0
        z_idx = 10 + idx
        lines.append(
            "INSERT INTO items (id, theme_id, slug, name_tr, name_en, desc_tr, desc_en, base_value, slot_key, scene_x, scene_y, scene_w, z_index, synergy_tags_json, anti_synergy_tags_json, trap_score, bot_lines_json, r2_key) "
            f"VALUES ({_sql_quote(item_id)}, {_sql_quote(THEME_ID)}, {_sql_quote(slug)}, "
            f"{_sql_quote(item['name_tr'])}, {_sql_quote(item['name_en'])}, "
            f"{_sql_quote(item['desc_tr'])}, {_sql_quote(item['desc_en'])}, "
            f"{item['base_value']}, {_sql_quote(item['slot_key'])}, {scene_x}, {scene_y}, {scene_w}, {z_idx}, "
            f"{_sql_quote(json.dumps(item['synergy_tags']))}, {_sql_quote(json.dumps(item['anti_synergy_tags']))}, "
            f"{item['trap_score']}, {_sql_quote(bot_lines)}, {_sql_quote(r2_key)}) "
            "ON CONFLICT(id) DO UPDATE SET theme_id=excluded.theme_id, slug=excluded.slug, name_tr=excluded.name_tr, name_en=excluded.name_en, desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, base_value=excluded.base_value, slot_key=excluded.slot_key, scene_x=excluded.scene_x, scene_y=excluded.scene_y, scene_w=excluded.scene_w, z_index=excluded.z_index, synergy_tags_json=excluded.synergy_tags_json, anti_synergy_tags_json=excluded.anti_synergy_tags_json, trap_score=excluded.trap_score, bot_lines_json=excluded.bot_lines_json, r2_key=excluded.r2_key;"
        )

    out_sql.parent.mkdir(parents=True, exist_ok=True)
    out_sql.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


def _format_poly(points: list[dict[str, float]]) -> str:
    return "\n".join(f"  {{ x: {p['x']}, y: {p['y']} }}," for p in points)


def write_ts_config(
    out_ts: Path,
    ambient: dict[str, object],
    item_metas: dict[str, dict[str, float | int]],
) -> None:
    items_block: list[str] = []
    for item in ITEMS_SPEC:
        slug = item["slug"]
        g = item_metas[slug]
        items_block.append(
            f"""    "{slug}": {{
      slug: "{slug}",
      name: {{ tr: {json.dumps(item["name_tr"], ensure_ascii=False)}, en: {json.dumps(item["name_en"], ensure_ascii=False)} }},
      zone: "{item["zone"]}",
      heightClass: "{item["height_class"]}",
      physicalScale: {item["physical_scale"]:.2f},
      realSizeCm: {item["real_size_cm"]},
      synergyTags: {json.dumps(item["synergy_tags"])},
      r2Key: "themes/lakeside-camp/items/{slug}.webp",
      naturalWidth: {g["naturalWidth"]},
      naturalHeight: {g["naturalHeight"]},
      aspectRatio: {g["aspectRatio"]},
      baselineY: {g["baselineY"]},
      footprintWidthRatio: {g["footprintWidthRatio"]},
    }}"""
        )

    content = f"""// Auto-generated by tools/pipeline/scripts/build_exp_lakeside_camp.py
import type {{ PerspectiveSurface, QuadPoint }} from "@overbid/game-core";
import type {{ LiveSceneThemeConfig }} from "./types.js";

const SHORE_BOUNDARY_POLYGON: readonly QuadPoint[] = [
{_format_poly(SHORE_BOUNDARY_POLYGON)}
];

const LAKE_BOUNDARY_POLYGON: readonly QuadPoint[] = [
{_format_poly(LAKE_BOUNDARY_POLYGON)}
];

const SHORE_SURFACE: PerspectiveSurface = {{
  tableQuad: {{
    topLeft: {{ x: {SHORE_QUAD["topLeft"]["x"]}, y: {SHORE_QUAD["topLeft"]["y"]} }},
    topRight: {{ x: {SHORE_QUAD["topRight"]["x"]}, y: {SHORE_QUAD["topRight"]["y"]} }},
    bottomRight: {{ x: {SHORE_QUAD["bottomRight"]["x"]}, y: {SHORE_QUAD["bottomRight"]["y"]} }},
    bottomLeft: {{ x: {SHORE_QUAD["bottomLeft"]["x"]}, y: {SHORE_QUAD["bottomLeft"]["y"]} }},
  }},
  boundaryPolygon: SHORE_BOUNDARY_POLYGON,
  surfaceMaterial: "solid",
  containFootprint: true,
  farScale: 0.88,
  nearScale: 1.02,
  baseItemWidthRatio: 0.175,
  referenceSizeCm: 115,
}};

const LAKE_SURFACE: PerspectiveSurface = {{
  tableQuad: {{
    topLeft: {{ x: {LAKE_QUAD["topLeft"]["x"]}, y: {LAKE_QUAD["topLeft"]["y"]} }},
    topRight: {{ x: {LAKE_QUAD["topRight"]["x"]}, y: {LAKE_QUAD["topRight"]["y"]} }},
    bottomRight: {{ x: {LAKE_QUAD["bottomRight"]["x"]}, y: {LAKE_QUAD["bottomRight"]["y"]} }},
    bottomLeft: {{ x: {LAKE_QUAD["bottomLeft"]["x"]}, y: {LAKE_QUAD["bottomLeft"]["y"]} }},
  }},
  boundaryPolygon: LAKE_BOUNDARY_POLYGON,
  surfaceMaterial: "water",
  containFootprint: true,
  waterStyle: {{
    shadowRgb: [18, 46, 52],
    rippleRgb: [206, 228, 224],
    reflectionAlpha: 0.34,
    rippleAlpha: 0.42,
    warmTintScale: 0.3,
  }},
  farScale: 0.86,
  nearScale: 1.0,
  baseItemWidthRatio: 0.125,
  referenceSizeCm: 175,
}};

export const LAKESIDE_CAMP_CONFIG: LiveSceneThemeConfig = {{
  themeSlug: "{THEME_SLUG}",
  bgKey: "{BG_KEY}",
  surface: SHORE_SURFACE,
  defaultZone: "shore_ground",
  zones: {{
    shore_ground: SHORE_SURFACE,
    lake_water: LAKE_SURFACE,
  }},
  ambient: {{
    ambientRgb: [{ambient["ambientRgb"][0]}, {ambient["ambientRgb"][1]}, {ambient["ambientRgb"][2]}],
    shadowRgb: [{ambient["shadowRgb"][0]}, {ambient["shadowRgb"][1]}, {ambient["shadowRgb"][2]}],
    meanLuminance: {ambient["meanLuminance"]},
  }},
  defaultStyle: {{
    shadowOpacity: 0.54,
    shadowSkewX: 0.52,
    shadowScaleY: 0.24,
    shadowBlurPx: 5,
    contactAoOpacity: 0.72,
    warmTintAlpha: 0.12,
    brightness: 1.0,
    contrast: 1.02,
    saturate: 1.03,
  }},
  items: {{
{",\n".join(items_block)},
  }},
}};
"""
    out_ts.parent.mkdir(parents=True, exist_ok=True)
    out_ts.write_text(content, encoding="utf-8", newline="\n")


def _find_sheet(stem: str) -> Path | None:
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        p = RAW_DIR / f"{stem}{ext}"
        if p.exists():
            return p
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--rescue",
        default=",".join(sorted(DEFAULT_RESCUE_SLUGS)),
        help="Comma-separated item slugs to re-cut with thin-object rescue",
    )
    parser.add_argument(
        "--skip-slice",
        action="store_true",
        help="Skip slicing and only regenerate audit/config/sql from existing WebPs",
    )
    parser.add_argument(
        "--reslice-sheet1",
        action="store_true",
        help="Re-slice Sheet 1 even if existing 16 WebPs are already present",
    )
    parser.add_argument(
        "--slice-replacements",
        action="store_true",
        help="Slice only the 8 replacement items from sheet_raw_replace_8 without overwriting the 40 untouched WebPs",
    )
    parser.add_argument(
        "--rescue-only",
        action="store_true",
        help="Re-cut only the slugs listed in --rescue (works with --slice-replacements for sheet_raw_replace_8)",
    )
    args = parser.parse_args()

    bg_dest = R2_OUT_DIR / "bg.webp"
    items_dir = R2_OUT_DIR / "items"
    items_dir.mkdir(parents=True, exist_ok=True)

    if not bg_dest.exists():
        bg_raw = RAW_DIR / "bg_raw.jpg"
        if bg_raw.exists():
            process_background_image(bg_raw, bg_dest, max_width=1280)
        else:
            raise FileNotFoundError(f"Expected {bg_dest} or {bg_raw}")

    slugs = [item["slug"] for item in ITEMS_SPEC]
    sheet_batches = [
        (_find_sheet("sheet_raw"), slugs[0:16]),
        (_find_sheet("sheet_raw_2"), slugs[16:32]),
        (_find_sheet("sheet_raw_3"), slugs[32:48]),
    ]
    rescue_slugs = {s.strip() for s in args.rescue.split(",") if s.strip()}

    rep_stem, rep_rows, rep_cols, rep_slugs = REPLACEMENT_SHEET_SPEC
    rep_sheet_path = _find_sheet(rep_stem)

    if args.slice_replacements:
        if rep_sheet_path is None:
            raise FileNotFoundError(f"Missing replacement sheet {rep_stem} in {RAW_DIR}")
        if not args.rescue_only:
            print(
                f"Slicing replacement sheet ({rep_sheet_path.name}, {rep_rows}x{rep_cols}) -> {len(rep_slugs)} items..."
            )
            slice_grid_sheet(
                rep_sheet_path,
                rows=rep_rows,
                cols=rep_cols,
                slugs=rep_slugs,
                output_dir=items_dir,
                use_rembg=True,
            )
        needed_rep = [s for s in rep_slugs if s in rescue_slugs]
        if needed_rep:
            rep_sheet = Image.open(rep_sheet_path).convert("RGBA")
            cw, ch = rep_sheet.width // rep_cols, rep_sheet.height // rep_rows
            for idx, slug in enumerate(rep_slugs):
                if slug not in needed_rep:
                    continue
                r, c = divmod(idx, rep_cols)
                px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                cell = rep_sheet.crop(
                    (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
                )
                rescued = rescue_replacement_cell(cell, slug=slug)
                (items_dir / f"{slug}.webp").write_bytes(
                    encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                )
                print(f"RESCUED (replacement) {slug}")
    elif args.rescue_only:
        if rescue_slugs and not args.skip_slice:
            needed_rep = [s for s in rep_slugs if s in rescue_slugs]
            if needed_rep:
                if rep_sheet_path is None:
                    raise FileNotFoundError(f"Missing replacement sheet {rep_stem} in {RAW_DIR}")
                rep_sheet = Image.open(rep_sheet_path).convert("RGBA")
                cw, ch = rep_sheet.width // rep_cols, rep_sheet.height // rep_rows
                for idx, slug in enumerate(rep_slugs):
                    if slug not in needed_rep:
                        continue
                    r, c = divmod(idx, rep_cols)
                    px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                    cell = rep_sheet.crop(
                        (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
                    )
                    rescued = rescue_replacement_cell(cell, slug=slug)
                    (items_dir / f"{slug}.webp").write_bytes(
                        encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                    )
                    print(f"RESCUED (replacement) {slug}")

            remaining_rescue = rescue_slugs - set(rep_slugs)
            if remaining_rescue:
                for sheet_path, batch_slugs in sheet_batches:
                    if sheet_path is None:
                        continue
                    needed = [s for s in batch_slugs if s in remaining_rescue]
                    if not needed:
                        continue
                    sheet = Image.open(sheet_path).convert("RGBA")
                    cw, ch = sheet.width // 4, sheet.height // 4
                    for idx, slug in enumerate(batch_slugs):
                        if slug not in needed:
                            continue
                        r, c = divmod(idx, 4)
                        px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                        cell = sheet.crop(
                            (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
                        )
                        if slug == "geodesic-stargazer-dome-tent":
                            rescued = rescue_geodesic_dome(cell)
                        else:
                            rescued = rescue_thin_cell(cell)
                        (items_dir / f"{slug}.webp").write_bytes(
                            encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                        )
                        print(f"RESCUED {slug}")
    else:
        if not args.skip_slice:
            for idx, (sheet_path, batch_slugs) in enumerate(sheet_batches, start=1):
                if idx == 1 and not args.reslice_sheet1:
                    if all((items_dir / f"{s}.webp").exists() for s in batch_slugs):
                        print("Sheet 1 already preserved (16/16 WebPs); skipping slice.")
                        continue
                if sheet_path is None:
                    raise FileNotFoundError(f"Missing sheet {idx} in {RAW_DIR}")
                print(f"Slicing Sheet {idx} ({sheet_path.name}) -> {len(batch_slugs)} items...")
                slice_grid_sheet(
                    sheet_path,
                    rows=4,
                    cols=4,
                    slugs=batch_slugs,
                    output_dir=items_dir,
                    use_rembg=True,
                )

        if rescue_slugs and not args.skip_slice:
            for sheet_path, batch_slugs in sheet_batches:
                if sheet_path is None:
                    continue
                needed = [
                    s for s in batch_slugs
                    if s in rescue_slugs or s == "geodesic-stargazer-dome-tent"
                ]
                if not needed:
                    continue
                sheet = Image.open(sheet_path).convert("RGBA")
                cw, ch = sheet.width // 4, sheet.height // 4
                for idx, slug in enumerate(batch_slugs):
                    if slug not in needed:
                        continue
                    r, c = divmod(idx, 4)
                    px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                    cell = sheet.crop((c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py))
                    if slug == "geodesic-stargazer-dome-tent":
                        rescued = rescue_geodesic_dome(cell)
                    else:
                        rescued = rescue_thin_cell(cell)
                    (items_dir / f"{slug}.webp").write_bytes(
                        encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                    )
                    print(f"RESCUED {slug}")

    bg_size = bg_dest.stat().st_size
    assert bg_size <= MAX_BG_WEBP_BYTES, f"bg.webp too big: {bg_size}"
    print(f"BG: {bg_dest} ({bg_size} bytes)")

    item_metas: dict[str, dict[str, float | int]] = {}
    for slug in slugs:
        p = items_dir / f"{slug}.webp"
        assert p.exists(), f"Missing item WebP: {p}"
        sz = p.stat().st_size
        meta = analyze_item_geometry(p)
        item_metas[slug] = meta
        assert sz <= MAX_ITEM_WEBP_BYTES, f"{slug}.webp exceeds 60KB: {sz}"
        assert meta["naturalWidth"] >= 40 and meta["naturalHeight"] >= 40
        assert meta["alphaFillRatio"] >= 0.08, f"{slug}.webp alpha fill too low: {meta}"
        print(
            f"  {slug:<34} {meta['naturalWidth']}x{meta['naturalHeight']} "
            f"{sz:5d}B fill={meta['alphaFillRatio']:.2f} baseY={meta['baselineY']:.3f} footW={meta['footprintWidthRatio']:.3f}"
        )

    audit_png = AUDIT_DIR / "lakeside-camp_expand48_dark_audit.png"
    render_dark_audit(items_dir, slugs[16:48], audit_png)
    replace_audit_png = AUDIT_DIR / "lakeside-camp_replace_dark_audit.png"
    render_dark_audit(items_dir, REPLACEMENT_SHEET_SPEC[3], replace_audit_png)
    ambient = analyze_scene_ambient(bg_dest)
    write_ts_config(CONFIG_OUT, ambient, item_metas)
    write_seed_sql(SQL_OUT)
    print(f"AUDIT (32 items): {audit_png}")
    print(f"AUDIT (8 replacements): {replace_audit_png}")
    print(f"AMBIENT: {ambient}")
    print(f"CONFIG: {CONFIG_OUT}")
    print(f"SQL: {SQL_OUT}")


if __name__ == "__main__":
    main()
