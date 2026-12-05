from __future__ import annotations

import argparse
import json
from pathlib import Path
from PIL import Image

from overbid_pipeline.process_assets import (
    MAX_BG_WEBP_BYTES,
    MAX_ITEM_WEBP_BYTES,
    crop_alpha_bounds,
    encode_webp_under_limit,
    process_background_image,
    remove_background,
    slice_grid_sheet,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
RAW_DIR = REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "exp_breakfast"
AUDIT_DIR = REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "test_birefnet"
PUBLIC_EXP_DIR = (
    REPO_ROOT / "apps" / "web" / "public" / "exp-assets" / "themes" / "breakfast-table"
)
CONFIG_OUT = REPO_ROOT / "apps" / "web" / "src" / "client" / "scene25d" / "breakfastConfig.ts"
SQL_OUT = REPO_ROOT / "apps" / "web" / "drizzle" / "seed_exp_breakfast.sql"

THEME_ID = "theme-breakfast-table"
THEME_SLUG = "breakfast-table"
BG_KEY = "exp-assets/themes/breakfast-table/bg.webp"

# Inspected from bg_raw.jpg: bare oak tabletop surface in normalized 0..1 coordinates.
TABLE_QUAD = {
    "topLeft": {"x": 0.21, "y": 0.34},
    "topRight": {"x": 0.85, "y": 0.28},
    "bottomRight": {"x": 0.94, "y": 0.89},
    "bottomLeft": {"x": 0.11, "y": 0.74},
}

ITEMS_SPEC = [
    {
        "slug": "copper-tea-kettle",
        "name_tr": "Bakır Çaydanlık",
        "name_en": "Hammered Copper Double Teapot",
        "desc_tr": "İki katlı el dövmesi bakır çaydanlıkta taze demlenmiş Rize çayı.",
        "desc_en": "Two-tier hand-hammered Anatolian copper teapot brewing fresh black tea.",
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 30,
        "base_value": 92,
        "trap_score": 0,
        "synergy_tags": ["tea", "classic", "hot"],
        "anti_synergy_tags": ["trap", "cold"],
        "slot_key": "table_tall",
        "win_tr": ["Çaydanlık gelmeden sofra kurulmaz!"],
        "win_en": ["No breakfast table is complete without the copper kettle!"],
        "overpay_tr": ["Bakır biraz tuzluya geldi ama dem sağlam."],
        "overpay_en": ["Paid steep for hammered copper, still worth the brew."],
        "pass_tr": ["Çayı başkası demlesin."],
        "pass_en": ["Someone else can brew the tea."],
    },
    {
        "slug": "fresh-orange-juice-carafe",
        "name_tr": "Portakal Suyu Sürahisi",
        "name_en": "Fresh Orange Juice Carafe",
        "desc_tr": "Yeni sıkılmış soğuk Finike portakalı dolu oluklu cam sürahi.",
        "desc_en": "Fluted glass carafe brimming with fresh-squeezed morning orange juice.",
        "height_class": "tall",
        "physical_scale": 0.90,
        "real_size_cm": 25,
        "base_value": 68,
        "trap_score": 0,
        "synergy_tags": ["drink", "fresh", "sweet"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Taze sıkılmış C vitamini kaptım!"],
        "win_en": ["Fresh-squeezed morning vitamin boost secured!"],
        "overpay_tr": ["Portakal bahçesini de satın aldım galiba."],
        "overpay_en": ["Think I bought the whole citrus grove at that price."],
        "pass_tr": ["Sürahi bana fazla geldi."],
        "pass_en": ["Too steep for a carafe of juice."],
    },
    {
        "slug": "glass-cola-bottle",
        "name_tr": "Cam Şişe Kola",
        "name_en": "Cold Glass Cola Bottle",
        "desc_tr": "Buz gibi terlemiş klasik cam şişe kola — simitin asi eşlikçisi.",
        "desc_en": "Chilled condensation-beaded glass cola bottle — rebellious simit pairing.",
        "height_class": "tall",
        "physical_scale": 0.78,
        "real_size_cm": 23,
        "base_value": 54,
        "trap_score": 15,
        "synergy_tags": ["drink", "cold", "street"],
        "anti_synergy_tags": ["classic", "tea"],
        "slot_key": "table_tall",
        "win_tr": ["Kahvaltıda soğuk kola lüksünü kimse sorgulamasın!"],
        "win_en": ["Nobody judge my ice-cold breakfast cola!"],
        "overpay_tr": ["Bir şişe kolaya servet ödedim."],
        "overpay_en": ["Paid gourmet prices for a cold cola."],
        "pass_tr": ["Sabah sabah kola çekmedi."],
        "pass_en": ["Not feeling fizzy soda this early."],
    },
    {
        "slug": "french-press-coffee",
        "name_tr": "Filtre Kahve French Press",
        "name_en": "Glass French Press Coffee",
        "desc_tr": "Çelik çerçeveli cam French press içinde koyu kavrulmuş sabah kahvesi.",
        "desc_en": "Brushed steel and glass French press full of rich morning roast.",
        "height_class": "tall",
        "physical_scale": 0.86,
        "real_size_cm": 24,
        "base_value": 76,
        "trap_score": 0,
        "synergy_tags": ["drink", "hot", "modern"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Kafein takviyesi tam zamanında geldi."],
        "win_en": ["Morning caffeine upgrade landed cleanly."],
        "overpay_tr": ["Üçüncü dalga kahveci tarifesinden ödedim."],
        "overpay_en": ["Paid third-wave specialty café prices for that press."],
        "pass_tr": ["Çay varken kahveye bütçe yakmam."],
        "pass_en": ["Saving budget when tea is on the table."],
    },
    {
        "slug": "sesame-simit-plate",
        "name_tr": "Çıtır Simit Tabağı",
        "name_en": "Crispy Sesame Simit Plate",
        "desc_tr": "Fırından yeni çıkmış bol susamlı çıtır İstanbul simidi.",
        "desc_en": "Freshly baked golden sesame-crusted simit on a handmade ceramic plate.",
        "height_class": "low",
        "physical_scale": 0.95,
        "real_size_cm": 21,
        "base_value": 84,
        "trap_score": 0,
        "synergy_tags": ["pastry", "tea", "street", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Çıtır susamlı simit sofranın baş tacı!"],
        "win_en": ["Warm sesame simit is the crown jewel of the spread!"],
        "overpay_tr": ["Fırını da devraldım sanki ama çıtırlık efsane."],
        "overpay_en": ["Overpaid for pastry, zero regrets on that crunch."],
        "pass_tr": ["Susam kavgasına girmem."],
        "pass_en": ["Too rich for a sesame ring."],
    },
    {
        "slug": "copper-pan-menemen",
        "name_tr": "Bakır Sahanda Menemen",
        "name_en": "Copper Pan Menemen",
        "desc_tr": "Taze domates, yeşil biber ve baharatlı bakır sahanda sıcak menemen.",
        "desc_en": "Sizzling copper pan menemen cooked with ripe tomatoes, peppers, and herbs.",
        "height_class": "low",
        "physical_scale": 1.05,
        "real_size_cm": 24,
        "base_value": 90,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "classic", "savory"],
        "anti_synergy_tags": ["trap", "cold"],
        "slot_key": "table_pan",
        "win_tr": ["Ekmek banmalık bakır sahanda menemen benimdir!"],
        "win_en": ["Copper pan menemen claimed for serious bread dipping!"],
        "overpay_tr": ["Soğanlı mı soğansız mı tartışmasından pahalıya patladı."],
        "overpay_en": ["Costlier than the onion debate, still delicious."],
        "pass_tr": ["Sahan bana pahalı geldi."],
        "pass_en": ["Letting that skillet go."],
    },
    {
        "slug": "sizzling-sucuk-eggs",
        "name_tr": "Sahanda Sucuklu Yumurta",
        "name_en": "Sizzling Sucuk & Eggs Pan",
        "desc_tr": "Kızarmış kasap sucuğu ve iki göz sarısıyla cızırdayan bakır sahan.",
        "desc_en": "Two sunny-side-up eggs sizzling with seared spiced beef sucuk slices.",
        "height_class": "low",
        "physical_scale": 1.02,
        "real_size_cm": 24,
        "base_value": 88,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "savory", "classic"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "table_pan",
        "win_tr": ["Sucuk cızırtısı tüm odayı susturdu!"],
        "win_en": ["That sizzling sucuk pan just won the table!"],
        "overpay_tr": ["Kasap sucuğuna altın fiyatı verdim."],
        "overpay_en": ["Paid gold bullion rates for spiced sausage."],
        "pass_tr": ["Kolesterol bütçemi aşıyor."],
        "pass_en": ["Way past my skillet budget."],
    },
    {
        "slug": "artisan-cheese-platter",
        "name_tr": "Ezine & Kaşar Peynir Tabağı",
        "name_en": "Artisan Cheese Platter",
        "desc_tr": "Tam yağlı Ezine beyaz peynir, eski kaşar ve örgü peynir üçlüsü.",
        "desc_en": "Porcelain platter of creamy Ezine feta, aged kaşar, and braided cheese.",
        "height_class": "low",
        "physical_scale": 1.08,
        "real_size_cm": 26,
        "base_value": 80,
        "trap_score": 0,
        "synergy_tags": ["dairy", "classic", "savory", "pastry"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Ezine olmadan kahvaltı eksik kalırdı."],
        "win_en": ["Artisan cheese trio locks down the savory foundation."],
        "overpay_tr": ["Peynir tabağı biraz ağır bastı ama şarttı."],
        "overpay_en": ["Pricy platter, essential pairing."],
        "pass_tr": ["Başka tabağa saklıyorum."],
        "pass_en": ["Passing on the cheese board."],
    },
    {
        "slug": "honey-kaymak-plate",
        "name_tr": "Bal & Manda Kaymağı",
        "name_en": "Honeycomb & Clotted Cream Plate",
        "desc_tr": "Süzme çiçek peteğiyle buluşan ipeksi taze manda kaymağı.",
        "desc_en": "Rolled buffalo kaymak clotted cream beside dripping natural honeycomb.",
        "height_class": "low",
        "physical_scale": 0.88,
        "real_size_cm": 17,
        "base_value": 86,
        "trap_score": 0,
        "synergy_tags": ["sweet", "dairy", "pastry", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Bal-kaymak ikilisi masanın yıldızı oldu!"],
        "win_en": ["Honeycomb & kaymak steals the sweet spotlight!"],
        "overpay_tr": ["Altın petek aldık resmen."],
        "overpay_en": ["Paid liquid-gold prices for that honeycomb."],
        "pass_tr": ["Tatlıyı sonraya bıraktım."],
        "pass_en": ["Skipping sweets this round."],
    },
    {
        "slug": "aegean-olive-bowl",
        "name_tr": "Ege Zeytin Kasesi",
        "name_en": "Aegean Mixed Olive Bowl",
        "desc_tr": "Kekikli siyah Gemlik ve kırma yeşil zeytin dolu taş kase.",
        "desc_en": "Stoneware bowl of glossy black Gemlik and cracked green oregano olives.",
        "height_class": "low",
        "physical_scale": 0.80,
        "real_size_cm": 16,
        "base_value": 62,
        "trap_score": 0,
        "synergy_tags": ["savory", "classic", "fresh"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Sofranın olmazsa olmaz zeytin kasesi tamam!"],
        "win_en": ["Aegean olive bowl rounds out the spread nicely."],
        "overpay_tr": ["Zeytin tanesini tek tek sayarak ödedim."],
        "overpay_en": ["Paid per olive on that bid."],
        "pass_tr": ["Zeytine bu kadar çıkmam."],
        "pass_en": ["Too steep for a bowl of olives."],
    },
    {
        "slug": "golden-pisi-basket",
        "name_tr": "Sıcak Pişi Sepeti",
        "name_en": "Golden Fried Pisi Basket",
        "desc_tr": "Keten bezli hasır sepette puf puf kabarmış sıcak pişi lokmaları.",
        "desc_en": "Linen-lined woven basket overflowing with puffed golden fried pişi.",
        "height_class": "medium",
        "physical_scale": 0.92,
        "real_size_cm": 22,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["pastry", "hot", "sweet", "dairy"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_basket",
        "win_tr": ["Puf pişi sepeti masaya sıcak indi!"],
        "win_en": ["Hot puffed pişi basket just landed on the table!"],
        "overpay_tr": ["Hamur işine bütçe eridi ama mis gibi kokuyor."],
        "overpay_en": ["Melted the budget on fried dough, worth every bite."],
        "pass_tr": ["Pişiye yer kalmadı."],
        "pass_en": ["Saving space for later plates."],
    },
    {
        "slug": "crispy-su-boregi",
        "name_tr": "Tepsi Su Böreği",
        "name_en": "Flaky Cheese Su Boregi Plate",
        "desc_tr": "Üstü çıtır içi tereyağlı peynirli el açması su böreği dilimleri.",
        "desc_en": "Two golden squares of layered buttered cheese su böreği.",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 21,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["pastry", "savory", "tea", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["El açması su böreğiyle masa seviye atladı."],
        "win_en": ["Handmade su böreği elevates the entire feast."],
        "overpay_tr": ["İki dilim böreğe tepsi parası verdik."],
        "overpay_en": ["Paid full-tray money for two flaky squares."],
        "pass_tr": ["Böreği başkası alsın."],
        "pass_en": ["Passing on the pastry tray."],
    },
    {
        "slug": "burnt-single-toast",
        "name_tr": "Yanık Tek Dilim Bayat Tost",
        "name_en": "Burnt Single Slice Toast",
        "desc_tr": "Kömüre dönmüş kenarlarıyla kırık tabakta yalnız bekleyen yanık ekmek.",
        "desc_en": "Solitary over-charred toast slice sitting crooked on a chipped saucer.",
        "height_class": "low",
        "physical_scale": 0.76,
        "real_size_cm": 18,
        "base_value": 16,
        "trap_score": 82,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["classic", "hot_pan", "sweet"],
        "slot_key": "table_trap",
        "win_tr": ["Kömür ekmek de sofranın bir gerçeği..."],
        "win_en": ["Well, charred toast adds smoky character..."],
        "overpay_tr": ["Yanık ekmeğe para ödemek büyük trajedi!"],
        "overpay_en": ["Paying extra for burnt toast is pure pain!"],
        "pass_tr": ["Kömürü tabağıma sokmam!"],
        "pass_en": ["Hard pass on charcoal bread!"],
    },
    {
        "slug": "lukewarm-paper-cup-tea",
        "name_tr": "Karton Bardakta Ilık Çay",
        "name_en": "Lukewarm Paper Cup Tea",
        "desc_tr": "Buruşuk karton bardakta ipi sarkmış sallama ılık çay faciası.",
        "desc_en": "Crushed disposable paper cup with a limp tea bag string over the rim.",
        "height_class": "medium",
        "physical_scale": 0.62,
        "real_size_cm": 12,
        "base_value": 18,
        "trap_score": 78,
        "synergy_tags": ["trap", "street"],
        "anti_synergy_tags": ["classic", "tea"],
        "slot_key": "table_trap",
        "win_tr": ["En azından sıcak... galiba ılık."],
        "win_en": ["At least it's wet... mostly lukewarm."],
        "overpay_tr": ["Sallama çaya servet döktüm, jüri beni mahvedecek!"],
        "overpay_en": ["Overpaid for a crushed paper tea cup, roast incoming!"],
        "pass_tr": ["Bakır çaydanlık varken buna elimi sürmem."],
        "pass_en": ["Not touching soggy paper-cup tea."],
    },
    {
        "slug": "empty-olive-pit-dish",
        "name_tr": "Boş Zeytin Çekirdeği Tabağı",
        "name_en": "Empty Olive Pit Dish",
        "desc_tr": "Herkes yedikten sonra geriye kalan zeytin çekirdeği ve peçete yığını.",
        "desc_en": "Leftover side dish piled high with discarded olive pits and crumpled napkin.",
        "height_class": "low",
        "physical_scale": 0.72,
        "real_size_cm": 15,
        "base_value": 10,
        "trap_score": 90,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["classic", "savory", "fresh"],
        "slot_key": "table_trap",
        "win_tr": ["Çöp tabağı masaya geldi, sabır testi başlıyor."],
        "win_en": ["Congrats on winning literal leftover olive pits."],
        "overpay_tr": ["Zeytin yok sadece çekirdek aldım, inanılır gibi değil!"],
        "overpay_en": ["Zero olives, 100% pits, max regret!"],
        "pass_tr": ["Çekirdek tabağı benden uzak dursun!"],
        "pass_en": ["Keep the scrap dish off my table!"],
    },
    {
        "slug": "single-plastic-jam-packet",
        "name_tr": "Tek Kullanımlık Plastik Reçel",
        "name_en": "Single Foil Jam Packet",
        "desc_tr": "Açık büfe otel sabahından kalma minik tek kullanımlık plastik reçel.",
        "desc_en": "Tiny single-serve hotel plastic strawberry jam blister with foil lid.",
        "height_class": "low",
        "physical_scale": 0.55,
        "real_size_cm": 8,
        "base_value": 20,
        "trap_score": 75,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["sweet", "classic", "dairy"],
        "slot_key": "table_trap",
        "win_tr": ["Bal-kaymak yerine otel piknik reçeli düştü payımıza."],
        "win_en": ["Settling for a tiny hotel blister jam packet."],
        "overpay_tr": ["Bir kaşık reçele gurme fiyatı verdim."],
        "overpay_en": ["Paid artisan rates for a plastic blister pack."],
        "pass_tr": ["Petek bal varken buna geçerim."],
        "pass_en": ["Passing on packet jam."],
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

    # Exterior BFS over gray backdrop so interior shadows on white ceramic plates stay solid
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
            if dist > 24:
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


def analyze_table_ambient(bg_webp: Path) -> dict[str, object]:
    img = Image.open(bg_webp).convert("RGB")
    w, h = img.size
    px = img.load()
    assert px is not None

    samples: list[tuple[int, int, int, float]] = []
    for y in range(int(h * 0.34), int(h * 0.84), 4):
        for x in range(int(w * 0.18), int(w * 0.84), 4):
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
        max(12, round(dark[0] * 0.34)),
        max(10, round(dark[1] * 0.28)),
        max(8, round(dark[2] * 0.24)),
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


def _sql_quote(value: str | None) -> str:
    if value is None:
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def write_local_seed_sql(out_sql: Path) -> None:
    created_at_ms = 1700000000000
    lines = [
        "-- LOCAL-ONLY experimental D1 seed for breakfast-table POC (NEVER apply --remote)",
        (
            "INSERT INTO themes (id, slug, title_tr, title_en, desc_tr, desc_en, layout_mode, aspect_ratio, bg_r2_key, is_active, created_at) "
            f"VALUES ({_sql_quote(THEME_ID)}, {_sql_quote(THEME_SLUG)}, "
            f"{_sql_quote('Serpme Kahvaltı Sofrası')}, {_sql_quote('Turkish Breakfast Feast')}, "
            f"{_sql_quote('Geniş ahşap kahvaltı sofranı bakır sahanda lezzetler, çıtır simit, bal-kaymak ve sofrayı sabote eden komik tuzaklarla gerçek zamanlı donat.')}, "
            f"{_sql_quote('Fill your wide wooden breakfast table in real time with sizzling copper pans, crispy simit, clotted cream & honey, and absurd party traps.')}, "
            f"'scene_slots', '16:9', {_sql_quote(BG_KEY)}, 1, {created_at_ms}) "
            "ON CONFLICT(id) DO UPDATE SET "
            "slug=excluded.slug, title_tr=excluded.title_tr, title_en=excluded.title_en, "
            "desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, layout_mode=excluded.layout_mode, "
            "aspect_ratio=excluded.aspect_ratio, bg_r2_key=excluded.bg_r2_key, is_active=1;"
        ),
    ]
    for idx, item in enumerate(ITEMS_SPEC):
        item_id = f"{THEME_SLUG}-{item['slug']}"
        r2_key = f"exp-assets/themes/{THEME_SLUG}/items/{item['slug']}.webp"
        bot_json = json.dumps(
            {
                "onWin": {"tr": item["win_tr"], "en": item["win_en"]},
                "onOverpay": {"tr": item["overpay_tr"], "en": item["overpay_en"]},
                "onPass": {"tr": item["pass_tr"], "en": item["pass_en"]},
            },
            ensure_ascii=False,
        )
        syn_json = json.dumps(item["synergy_tags"], ensure_ascii=False)
        anti_json = json.dumps(item["anti_synergy_tags"], ensure_ascii=False)
        scene_x = round(10.0 + (idx % 4) * 20.0, 2)
        scene_y = round(28.0 + (idx // 4) * 14.0, 2)
        lines.append(
            "INSERT INTO items (id, theme_id, slug, name_tr, name_en, desc_tr, desc_en, base_value, slot_key, scene_x, scene_y, scene_w, z_index, synergy_tags_json, anti_synergy_tags_json, trap_score, bot_lines_json, r2_key) "
            f"VALUES ({_sql_quote(item_id)}, {_sql_quote(THEME_ID)}, {_sql_quote(item['slug'])}, "
            f"{_sql_quote(item['name_tr'])}, {_sql_quote(item['name_en'])}, {_sql_quote(item['desc_tr'])}, {_sql_quote(item['desc_en'])}, "
            f"{item['base_value']}, {_sql_quote(item['slot_key'])}, {scene_x}, {scene_y}, 16.0, {10 + idx}, "
            f"{_sql_quote(syn_json)}, {_sql_quote(anti_json)}, {item['trap_score']}, {_sql_quote(bot_json)}, {_sql_quote(r2_key)}) "
            "ON CONFLICT(id) DO UPDATE SET "
            "theme_id=excluded.theme_id, slug=excluded.slug, name_tr=excluded.name_tr, name_en=excluded.name_en, "
            "desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, base_value=excluded.base_value, slot_key=excluded.slot_key, "
            "scene_x=excluded.scene_x, scene_y=excluded.scene_y, scene_w=excluded.scene_w, z_index=excluded.z_index, "
            "synergy_tags_json=excluded.synergy_tags_json, anti_synergy_tags_json=excluded.anti_synergy_tags_json, "
            "trap_score=excluded.trap_score, bot_lines_json=excluded.bot_lines_json, r2_key=excluded.r2_key;"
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
            f"""  "{slug}": {{
    slug: "{slug}",
    name: {{ tr: {json.dumps(item["name_tr"], ensure_ascii=False)}, en: {json.dumps(item["name_en"], ensure_ascii=False)} }},
    heightClass: "{item["height_class"]}",
    physicalScale: {item["physical_scale"]:.2f},
    realSizeCm: {item["real_size_cm"]},
    synergyTags: {json.dumps(item["synergy_tags"])},
    r2Key: "exp-assets/themes/breakfast-table/items/{slug}.webp",
    naturalWidth: {g["naturalWidth"]},
    naturalHeight: {g["naturalHeight"]},
    aspectRatio: {g["aspectRatio"]},
    baselineY: {g["baselineY"]},
    footprintWidthRatio: {g["footprintWidthRatio"]},
  }}"""
        )

    content = f"""// Auto-generated by tools/pipeline/scripts/build_exp_breakfast.py
import type {{ LiveSceneThemeConfig }} from "./types.js";

export const BREAKFAST_TABLE_CONFIG: LiveSceneThemeConfig = {{
  themeSlug: "{THEME_SLUG}",
  bgKey: "{BG_KEY}",
  surface: {{
    tableQuad: {{
      topLeft: {{ x: {TABLE_QUAD["topLeft"]["x"]}, y: {TABLE_QUAD["topLeft"]["y"]} }},
      topRight: {{ x: {TABLE_QUAD["topRight"]["x"]}, y: {TABLE_QUAD["topRight"]["y"]} }},
      bottomRight: {{ x: {TABLE_QUAD["bottomRight"]["x"]}, y: {TABLE_QUAD["bottomRight"]["y"]} }},
      bottomLeft: {{ x: {TABLE_QUAD["bottomLeft"]["x"]}, y: {TABLE_QUAD["bottomLeft"]["y"]} }},
    }},
    farScale: 0.88,
    nearScale: 1.03,
    baseItemWidthRatio: 0.235,
    referenceSizeCm: 22,
  }},
  ambient: {{
    ambientRgb: [{ambient["ambientRgb"][0]}, {ambient["ambientRgb"][1]}, {ambient["ambientRgb"][2]}],
    shadowRgb: [{ambient["shadowRgb"][0]}, {ambient["shadowRgb"][1]}, {ambient["shadowRgb"][2]}],
    meanLuminance: {ambient["meanLuminance"]},
  }},
  defaultStyle: {{
    shadowOpacity: 0.42,
    shadowSkewX: 0.44,
    shadowScaleY: 0.28,
    shadowBlurPx: 8,
    contactAoOpacity: 0.56,
    warmTintAlpha: 0.14,
    brightness: 1.01,
    contrast: 1.02,
    saturate: 1.04,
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
        help="Comma-separated item slugs to re-cut with alpha_matting=False thin-object rescue",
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
                encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
            )
            print(f"RESCUED {slug}")

    bg_size = bg_dest.stat().st_size
    assert bg_size <= MAX_BG_WEBP_BYTES, f"bg.webp too big: {bg_size}"
    print(f"BG: {bg_dest} ({bg_size} bytes)")

    item_metas: dict[str, dict[str, float | int]] = {}
    for slug in slugs:
        p = items_dir / f"{slug}.webp"
        sz = p.stat().st_size
        meta = analyze_item_geometry(p)
        item_metas[slug] = meta
        assert sz <= MAX_ITEM_WEBP_BYTES, f"{slug}.webp exceeds 60KB: {sz}"
        assert meta["naturalWidth"] >= 40 and meta["naturalHeight"] >= 40
        assert meta["alphaFillRatio"] >= 0.08, f"{slug}.webp alpha fill too low: {meta}"
        print(
            f"  {slug:<28} {meta['naturalWidth']}x{meta['naturalHeight']} "
            f"{sz:5d}B fill={meta['alphaFillRatio']:.2f} baseY={meta['baselineY']:.3f} footW={meta['footprintWidthRatio']:.3f}"
        )

    audit_png = AUDIT_DIR / "breakfast-table_dark_audit.png"
    render_dark_audit(items_dir, slugs, audit_png)
    ambient = analyze_table_ambient(bg_dest)
    write_ts_config(CONFIG_OUT, ambient, item_metas)
    write_local_seed_sql(SQL_OUT)
    print(f"AUDIT: {audit_png}")
    print(f"AMBIENT: {ambient}")
    print(f"CONFIG: {CONFIG_OUT}")
    print(f"SQL: {SQL_OUT}")


if __name__ == "__main__":
    main()
