"""Local-only experimental builder for the lakeside-camp 2.5D multi-zone live scene POC.

Reads:
  tools/pipeline/raw_assets/exp_lakeside_camp/bg_raw.jpg
  tools/pipeline/raw_assets/exp_lakeside_camp/sheet_raw.jpg
Writes (all local experimental, zero remote R2/D1 side effects):
  apps/web/public/exp-assets/themes/lakeside-camp/bg.webp
  apps/web/public/exp-assets/themes/lakeside-camp/items/<slug>.webp
  tools/pipeline/raw_assets/test_birefnet/lakeside-camp_dark_audit.png
  apps/web/src/client/scene25d/lakesideCampConfig.ts
  apps/web/drizzle/seed_exp_lakeside_camp.sql
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from overbid_pipeline.process_assets import (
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
PUBLIC_EXP_DIR = (
    REPO_ROOT / "apps" / "web" / "public" / "exp-assets" / "themes" / "lakeside-camp"
)
CONFIG_OUT = REPO_ROOT / "apps" / "web" / "src" / "client" / "scene25d" / "lakesideCampConfig.ts"
SQL_OUT = REPO_ROOT / "apps" / "web" / "drizzle" / "seed_exp_lakeside_camp.sql"

THEME_ID = "theme-lakeside-camp"
THEME_SLUG = "lakeside-camp"
BG_KEY = "exp-assets/themes/lakeside-camp/bg.webp"

# Inspected from bg_raw.jpg: empty flat clearing on left/center + calm emerald lake right/mid-right.
SHORE_QUAD = {
    "topLeft": {"x": 0.08, "y": 0.50},
    "topRight": {"x": 0.47, "y": 0.49},
    "bottomRight": {"x": 0.72, "y": 0.93},
    "bottomLeft": {"x": 0.07, "y": 0.93},
}

LAKE_QUAD = {
    "topLeft": {"x": 0.62, "y": 0.47},
    "topRight": {"x": 0.95, "y": 0.46},
    "bottomRight": {"x": 0.95, "y": 0.74},
    "bottomLeft": {"x": 0.75, "y": 0.68},
}

ITEMS_SPEC = [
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
        "real_size_cm": 185,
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
        "real_size_cm": 240,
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
        "slug": "wooden-fish-trap-crate",
        "name_tr": "Şamandıralı Ahşap Balık Sepeti",
        "name_en": "Floating Wood Livewell Crate",
        "desc_tr": "Kırmızı-beyaz şamandıralarla bağlı, taze avı suda canlı tutan ahşap liva sandığı.",
        "desc_en": "Weathered slatted lakeside fish livewell crate moored by twin red-white bobbers.",
        "zone": "lake_water",
        "height_class": "low",
        "physical_scale": 0.72,
        "real_size_cm": 92,
        "base_value": 56,
        "trap_score": 0,
        "synergy_tags": ["fishing", "lake", "cooking"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "lake_prop",
        "win_tr": ["Göl içi canlı balık liva sandığı yerini aldı!"],
        "win_en": ["Floating livewell crate moored cleanly off the bank!"],
        "overpay_tr": ["İki şamandıralı kasaya biraz fazla verdik."],
        "overpay_en": ["Pricey wooden slats for holding future trout."],
        "pass_tr": ["Balık yakalayamazsak kasa boş kalır."],
        "pass_en": ["No point owning a fish box before catching fish."],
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
        "real_size_cm": 150,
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
            if not exterior[y * w + x]:
                dst[x, y] = (r, g, b, 255)
                continue
            dist = ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5
            if dist > 25:
                wire_a = min(255, int((dist - 16) * 10))
                if wire_a > dst[x, y][3]:
                    dst[x, y] = (r, g, b, wire_a)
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
    cell = 220
    pad = 16
    cols = 4
    rows = 4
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


def write_local_seed_sql(out_sql: Path) -> None:
    lines: list[str] = [
        "-- LOCAL-ONLY experimental D1 seed for lakeside-camp POC (NEVER apply --remote)",
        "INSERT INTO themes (id, slug, title_tr, title_en, desc_tr, desc_en, layout_mode, aspect_ratio, bg_r2_key, is_active, created_at) "
        f"VALUES ({_sql_quote(THEME_ID)}, {_sql_quote(THEME_SLUG)}, "
        f"{_sql_quote('Gölde Kamp & Hayatta Kalma')}, {_sql_quote('Lakeside Wilderness Camp')}, "
        f"{_sql_quote('Orman kıyısında dev çadırlar, kamp ateşi, döküm güveçler ve gölde süzülen kanolarla açık hava kampını kur!')}, "
        f"{_sql_quote('Build an alpine lakeside basecamp with canvas tents, crackling fire rings, canoes on calm water, and comedic camp traps.')}, "
        f"'scene_slots', '16:9', {_sql_quote(BG_KEY)}, 1, 1700000002000) "
        "ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, title_tr=excluded.title_tr, title_en=excluded.title_en, desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, layout_mode=excluded.layout_mode, aspect_ratio=excluded.aspect_ratio, bg_r2_key=excluded.bg_r2_key, is_active=1;",
    ]

    for idx, item in enumerate(ITEMS_SPEC):
        slug = item["slug"]
        item_id = f"{THEME_SLUG}-{slug}"
        r2_key = f"exp-assets/themes/{THEME_SLUG}/items/{slug}.webp"
        bot_lines = json.dumps(
            {
                "onWin": {"tr": item["win_tr"], "en": item["win_en"]},
                "onOverpay": {"tr": item["overpay_tr"], "en": item["overpay_en"]},
                "onPass": {"tr": item["pass_tr"], "en": item["pass_en"]},
            },
            ensure_ascii=False,
        )
        col = idx % 4
        row = idx // 4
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
    out_sql.write_text("\n".join(lines) + "\n", encoding="utf-8")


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
      r2Key: "exp-assets/themes/lakeside-camp/items/{slug}.webp",
      naturalWidth: {g["naturalWidth"]},
      naturalHeight: {g["naturalHeight"]},
      aspectRatio: {g["aspectRatio"]},
      baselineY: {g["baselineY"]},
      footprintWidthRatio: {g["footprintWidthRatio"]},
    }}"""
        )

    content = f"""// Auto-generated by tools/pipeline/scripts/build_exp_lakeside_camp.py
import type {{ PerspectiveSurface }} from "@overbid/game-core";
import type {{ LiveSceneThemeConfig }} from "./types.js";

const SHORE_SURFACE: PerspectiveSurface = {{
  tableQuad: {{
    topLeft: {{ x: {SHORE_QUAD["topLeft"]["x"]}, y: {SHORE_QUAD["topLeft"]["y"]} }},
    topRight: {{ x: {SHORE_QUAD["topRight"]["x"]}, y: {SHORE_QUAD["topRight"]["y"]} }},
    bottomRight: {{ x: {SHORE_QUAD["bottomRight"]["x"]}, y: {SHORE_QUAD["bottomRight"]["y"]} }},
    bottomLeft: {{ x: {SHORE_QUAD["bottomLeft"]["x"]}, y: {SHORE_QUAD["bottomLeft"]["y"]} }},
  }},
  farScale: 0.68,
  nearScale: 1.06,
  baseItemWidthRatio: 0.185,
  referenceSizeCm: 115,
}};

const LAKE_SURFACE: PerspectiveSurface = {{
  tableQuad: {{
    topLeft: {{ x: {LAKE_QUAD["topLeft"]["x"]}, y: {LAKE_QUAD["topLeft"]["y"]} }},
    topRight: {{ x: {LAKE_QUAD["topRight"]["x"]}, y: {LAKE_QUAD["topRight"]["y"]} }},
    bottomRight: {{ x: {LAKE_QUAD["bottomRight"]["x"]}, y: {LAKE_QUAD["bottomRight"]["y"]} }},
    bottomLeft: {{ x: {LAKE_QUAD["bottomLeft"]["x"]}, y: {LAKE_QUAD["bottomLeft"]["y"]} }},
  }},
  farScale: 0.72,
  nearScale: 1.02,
  baseItemWidthRatio: 0.155,
  referenceSizeCm: 170,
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
    out_ts.write_text(content, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--rescue",
        default="",
        help="Comma-separated item slugs to re-cut with thin-object rescue",
    )
    parser.add_argument(
        "--skip-slice",
        action="store_true",
        help="Skip slicing and only regenerate audit/config/sql from existing WebPs",
    )
    args = parser.parse_args()

    bg_raw = RAW_DIR / "bg_raw.jpg"
    sheet_raw = RAW_DIR / "sheet_raw.jpg"
    if not bg_raw.exists() or not sheet_raw.exists():
        raise FileNotFoundError(f"Expected {bg_raw} and {sheet_raw}")

    bg_dest = PUBLIC_EXP_DIR / "bg.webp"
    items_dir = PUBLIC_EXP_DIR / "items"
    slugs = [item["slug"] for item in ITEMS_SPEC]

    if not args.skip_slice:
        process_background_image(bg_raw, bg_dest, max_width=1280)
        slice_grid_sheet(
            sheet_raw,
            rows=4,
            cols=4,
            slugs=slugs,
            output_dir=items_dir,
            use_rembg=True,
        )

    rescue_slugs = {s.strip() for s in args.rescue.split(",") if s.strip()}
    if rescue_slugs:
        sheet = Image.open(sheet_raw).convert("RGBA")
        cw, ch = sheet.width // 4, sheet.height // 4
        for idx, slug in enumerate(slugs):
            if slug not in rescue_slugs:
                continue
            r, c = divmod(idx, 4)
            px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
            cell = sheet.crop((c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py))
            rescued = rescue_thin_cell(cell)
            (items_dir / f"{slug}.webp").write_bytes(
                encode_webp_under_limit(rescued, max_bytes=60_000)
            )
            print(f"RESCUED {slug}")

    bg_size = bg_dest.stat().st_size
    assert bg_size <= 280_000, f"bg.webp too big: {bg_size}"
    print(f"BG: {bg_dest} ({bg_size} bytes)")

    item_metas: dict[str, dict[str, float | int]] = {}
    for slug in slugs:
        p = items_dir / f"{slug}.webp"
        sz = p.stat().st_size
        meta = analyze_item_geometry(p)
        item_metas[slug] = meta
        assert sz <= 60_000, f"{slug}.webp exceeds 60KB: {sz}"
        assert meta["naturalWidth"] >= 40 and meta["naturalHeight"] >= 40
        assert meta["alphaFillRatio"] >= 0.08, f"{slug}.webp alpha fill too low: {meta}"
        print(
            f"  {slug:<30} {meta['naturalWidth']}x{meta['naturalHeight']} "
            f"{sz:5d}B fill={meta['alphaFillRatio']:.2f} baseY={meta['baselineY']:.3f} footW={meta['footprintWidthRatio']:.3f}"
        )

    audit_png = AUDIT_DIR / "lakeside-camp_dark_audit.png"
    render_dark_audit(items_dir, slugs, audit_png)
    ambient = analyze_scene_ambient(bg_dest)
    write_ts_config(CONFIG_OUT, ambient, item_metas)
    write_local_seed_sql(SQL_OUT)
    print(f"AUDIT: {audit_png}")
    print(f"AMBIENT: {ambient}")
    print(f"CONFIG: {CONFIG_OUT}")
    print(f"SQL: {SQL_OUT}")


if __name__ == "__main__":
    main()
