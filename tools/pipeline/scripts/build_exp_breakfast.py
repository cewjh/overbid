from __future__ import annotations

import argparse
import json
import math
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
R2_OUT_DIR = (
    REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "r2" / "themes" / "breakfast-table"
)
CONFIG_OUT = REPO_ROOT / "apps" / "web" / "src" / "client" / "scene25d" / "breakfastConfig.ts"
SQL_OUT = REPO_ROOT / "apps" / "web" / "drizzle" / "seed_exp_breakfast.sql"

THEME_ID = "theme-breakfast-table"
THEME_SLUG = "breakfast-table"
BG_KEY = "themes/breakfast-table/bg.webp"

# Inspected from bg_raw.jpg: bare oak tabletop surface in normalized 0..1 coordinates.
TABLE_QUAD = {
    "topLeft": {"x": 0.21, "y": 0.34},
    "topRight": {"x": 0.85, "y": 0.28},
    "bottomRight": {"x": 0.94, "y": 0.89},
    "bottomLeft": {"x": 0.11, "y": 0.74},
}

ITEMS_SPEC = [
    # --- Sheet 1 (Items 1-16, existing) ---
    {
        "slug": "copper-tea-kettle",
        "name_tr": "Bakır Çaydanlık",
        "name_en": "Hammered Copper Double Teapot",
        "desc_tr": "İki katlı el dövmesi bakır çaydanlıkta taze demlenmiş Rize çayı.",
        "desc_en": "Two-tier hand-hammered Anatolian copper teapot brewing fresh black tea.",
        "height_class": "tall",
        "physical_scale": 0.92,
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
        "physical_scale": 0.72,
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
        "slug": "cold-village-milk-carafe",
        "name_tr": "Soğuk Köy Sütü Sürahisi",
        "name_en": "Chilled Village Milk Carafe",
        "desc_tr": "Oluklu cam sürahide buz gibi soğuk tam yağlı taze köy sütü.",
        "desc_en": "Fluted clear glass carafe filled with chilled creamy whole village milk.",
        "height_class": "tall",
        "physical_scale": 0.72,
        "real_size_cm": 24,
        "base_value": 66,
        "trap_score": 0,
        "synergy_tags": ["drink", "cold", "classic", "sweet"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Buz gibi köy sütü sürahisi sofraya indi!"],
        "win_en": ["Chilled village milk carafe claimed for the spread!"],
        "overpay_tr": ["Mandırayı da satın aldım galiba ama sütü mis gibi."],
        "overpay_en": ["Paid boutique dairy prices for that milk carafe."],
        "pass_tr": ["Sabah sabah süt yerine çay kovalarım."],
        "pass_en": ["Saving budget for hot tea instead of milk."],
    },
    {
        "slug": "french-press-coffee",
        "name_tr": "Filtre Kahve French Press",
        "name_en": "Glass French Press Coffee",
        "desc_tr": "Çelik çerçeveli cam French press içinde koyu kavrulmuş sabah kahvesi.",
        "desc_en": "Brushed steel and glass French press full of rich morning roast.",
        "height_class": "tall",
        "physical_scale": 0.78,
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
    # --- Sheet 2 (Items 17-32) ---
    {
        "slug": "copper-pan-kuymak",
        "name_tr": "Bakır Tavada Trabzon Kuymak",
        "name_en": "Copper Pan Melted Kuymak",
        "desc_tr": "Bakır sahanda erimiş Trabzon kolot peyniri ve mısır unuyla uzayan sıcak kuymak.",
        "desc_en": "Hammered two-handle copper sahan brimming with bubbling cornmeal and stretched Trabzon cheese.",
        "height_class": "low",
        "physical_scale": 1.08,
        "real_size_cm": 24,
        "base_value": 90,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "dairy", "classic"],
        "anti_synergy_tags": ["trap", "cold"],
        "slot_key": "table_pan",
        "win_tr": ["Kuymak uzadıkça sofra şenlendi!"],
        "win_en": ["Stretchy copper-pan kuymak just stole the breakfast!"],
        "overpay_tr": ["Karadeniz tereyağına küçük bir servet ödedim."],
        "overpay_en": ["Paid top coin for Black Sea butter and cheese pull."],
        "pass_tr": ["Kuymak için bu kadar çıkmam."],
        "pass_en": ["Letting that bubbling skillet slide."],
    },
    {
        "slug": "pastirma-fried-eggs-pan",
        "name_tr": "Pastırmalı Sahanda Yumurta",
        "name_en": "Pastirma & Fried Eggs Copper Pan",
        "desc_tr": "Çemenli Kayseri pastırması ve iki göz yumurtayla cızırdayan bakır sahan.",
        "desc_en": "Sizzling copper pan holding spiced cured pastirma slices curled under two sunny-side-up eggs.",
        "height_class": "low",
        "physical_scale": 1.08,
        "real_size_cm": 24,
        "base_value": 88,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "savory", "classic"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "table_pan",
        "win_tr": ["Pastırmalı yumurta kokusu bile ihaleyi kazandı!"],
        "win_en": ["Sizzling pastirma and eggs claimed with zero hesitation!"],
        "overpay_tr": ["Pastırma dilimine borsa fiyatından girdim."],
        "overpay_en": ["Paid steakhouse premiums for cured pastirma."],
        "pass_tr": ["Çemen bütçemi aşıyor."],
        "pass_en": ["Too steep for pastirma this morning."],
    },
    {
        "slug": "crispy-breakfast-fries-bowl",
        "name_tr": "Çıtır Parmak Patates Kasesi",
        "name_en": "Crispy Golden Breakfast Fries Bowl",
        "desc_tr": "Kekik serpilmiş çıtır altın sarısı parmak patates dolu rustik kase.",
        "desc_en": "Glazed stoneware bowl heaped with crispy golden thick-cut breakfast fries dusted with oregano.",
        "height_class": "low",
        "physical_scale": 0.92,
        "real_size_cm": 20,
        "base_value": 64,
        "trap_score": 0,
        "synergy_tags": ["hot", "street", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Kahvaltıda sıcak patates kızartması ayrı bir keyif!"],
        "win_en": ["Crispy morning fries landed right on my side!"],
        "overpay_tr": ["Patatese biraz fazla kaptırdım ama çıtır çıtır."],
        "overpay_en": ["Overpaid for fries, still impossible to resist."],
        "pass_tr": ["Patates yerine börek beklerim."],
        "pass_en": ["Saving budget instead of fries."],
    },
    {
        "slug": "grilled-halloumi-skillet",
        "name_tr": "Izgara Hellim & Çeri Sahanı",
        "name_en": "Grilled Halloumi & Cherry Tomato Skillet",
        "desc_tr": "Döküm sahanda ızgara izli hellim dilimleri, köz çeri domates ve taze kekik.",
        "desc_en": "Cast-iron skillet holding char-striped grilled halloumi slices beside blistered cherry tomatoes.",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 22,
        "base_value": 76,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "dairy", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_pan",
        "win_tr": ["Cızırdayan ızgara hellim sofraya indi!"],
        "win_en": ["Charred halloumi skillet secured!"],
        "overpay_tr": ["Kıbrıs hellimine yüksekten uçtum biraz."],
        "overpay_en": ["Bid heavy on seared halloumi, no regrets."],
        "pass_tr": ["Hellimi pas geçiyorum."],
        "pass_en": ["Skipping the halloumi skillet."],
    },
    {
        "slug": "butter-sauteed-mushrooms-pan",
        "name_tr": "Tereyağlı Mantar Sote Sahanı",
        "name_en": "Butter-Sauteed Garlic Mushrooms Pan",
        "desc_tr": "Köy tereyağında sarımsak ve maydanozla kavrulmuş sıcak mantar sote tavası.",
        "desc_en": "Dark cast-iron pan filled with glossy browned mushrooms, parsley flecks, and bubbling herb butter.",
        "height_class": "low",
        "physical_scale": 0.96,
        "real_size_cm": 21,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "savory", "fresh"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_pan",
        "win_tr": ["Sarımsaklı tereyağlı mantar sote tam isabet!"],
        "win_en": ["Garlic butter mushroom pan hits the savory spot!"],
        "overpay_tr": ["Orman mantarı tarifesinden ödedik ama mis gibi."],
        "overpay_en": ["Paid truffle rates for button mushrooms."],
        "pass_tr": ["Mantar yerine yumurta kovalarım."],
        "pass_en": ["Holding off on the mushroom pan."],
    },
    {
        "slug": "spiced-tomato-sausage-pan",
        "name_tr": "Salçalı Sosis Tava",
        "name_en": "Spiced Tomato Skillet Sausages",
        "desc_tr": "Biber salçalı domates sosunda parlayan sıcak çentikli kahvaltılık sosis tava.",
        "desc_en": "Glazed ceramic skillet of scored cocktail sausages simmered in rich tomato-pepper sauce.",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 22,
        "base_value": 66,
        "trap_score": 0,
        "synergy_tags": ["hot_pan", "savory", "street"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_pan",
        "win_tr": ["Salçalı sosis tava nostaljisi sofrada!"],
        "win_en": ["Spiced tomato skillet sausages claimed!"],
        "overpay_tr": ["Sosis tavaya biraz gaza geldim."],
        "overpay_en": ["Got carried away bidding on skillet sausages."],
        "pass_tr": ["Salçalı sosiste yokum."],
        "pass_en": ["Passing on the sausage skillet."],
    },
    {
        "slug": "turkish-cilbir-egg-bowl",
        "name_tr": "Sarımsaklı Yoğurtlu Çılbır Kasesi",
        "name_en": "Poached Eggs Cilbir Bowl",
        "desc_tr": "Süzme sarımsaklı yoğurt üstünde iki poşe yumurta ve pul biberli kızgın tereyağı.",
        "desc_en": "Stoneware bowl of velvety strained yogurt topped with poached eggs and Aleppo pepper butter.",
        "height_class": "low",
        "physical_scale": 0.88,
        "real_size_cm": 19,
        "base_value": 82,
        "trap_score": 0,
        "synergy_tags": ["dairy", "hot", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Pul biberli tereyağlı çılbır benim masada!"],
        "win_en": ["Poached eggs cilbir with spiced butter secured!"],
        "overpay_tr": ["Saray kahvaltısı çılbıra değer bence."],
        "overpay_en": ["Paid royal brunch prices for classic cilbir."],
        "pass_tr": ["Yoğurtlu yumurtayı bırakıyorum."],
        "pass_en": ["Skipping the cilbir bowl."],
    },
    {
        "slug": "charred-pepper-eggplant-plate",
        "name_tr": "Közlenmiş Kapya & Patlıcan Tabağı",
        "name_en": "Charred Red Pepper & Eggplant Plate",
        "desc_tr": "Zeytinyağında dinlendirilmiş köz kırmızı kapya biber ve isli patlıcan söğüş tabağı.",
        "desc_en": "Oval handmade ceramic plate arranged with olive-oil roasted red kapya peppers and smoky eggplant.",
        "height_class": "low",
        "physical_scale": 0.96,
        "real_size_cm": 21,
        "base_value": 62,
        "trap_score": 0,
        "synergy_tags": ["savory", "fresh", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Köz kapya ve patlıcan sofraya renk kattı."],
        "win_en": ["Smoky charred peppers and eggplant added to the spread."],
        "overpay_tr": ["Közlenmiş bibere gurme meze parası ödedim."],
        "overpay_en": ["Paid meze-bar prices for roasted peppers."],
        "pass_tr": ["Köz tabağa yer kalmadı."],
        "pass_en": ["Passing on the roasted pepper plate."],
    },
    {
        "slug": "griddle-cheese-gozleme-plate",
        "name_tr": "Peynirli Sac Gözlemesi",
        "name_en": "Griddle-Baked Cheese Gozleme Plate",
        "desc_tr": "Tereyağı sürülmüş sıcacık el açması maydanozlu peynirli sac gözlemesi.",
        "desc_en": "Rustic ceramic plate stacked with blistered butter-brushed folded cheese and parsley gozleme.",
        "height_class": "low",
        "physical_scale": 1.11,
        "real_size_cm": 25,
        "base_value": 84,
        "trap_score": 0,
        "synergy_tags": ["pastry", "dairy", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Sac gözlemesi sıcak sıcak masaya geldi!"],
        "win_en": ["Blistered cheese gozleme locked in hot off the griddle!"],
        "overpay_tr": ["Yufka açan teyzenin emeğine feda olsun."],
        "overpay_en": ["Steep bid for handmade gozleme, still worth every fold."],
        "pass_tr": ["Hamur işinden şimdilik çekildim."],
        "pass_en": ["Letting the gozleme go."],
    },
    {
        "slug": "crispy-sigara-boregi-plate",
        "name_tr": "Çıtır Sigara Böreği Tabağı",
        "name_en": "Crispy Rolled Cheese Borek Plate",
        "desc_tr": "Altın rengi kızarmış çıtır yufka içinde beyaz peynirli sigara böreği yığını.",
        "desc_en": "Stoneware plate piled with crisp golden cigar-shaped fried phyllo feta cheese rolls.",
        "height_class": "low",
        "physical_scale": 0.96,
        "real_size_cm": 21,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["pastry", "savory", "tea"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Çıtır sigara böreği olmadan çay içilmez!"],
        "win_en": ["Crispy rolled cheese borek secured for tea pairing!"],
        "overpay_tr": ["Çıtırtıya kulak verip bütçeyi aştım."],
        "overpay_en": ["Overpaid chasing that phyllo crunch."],
        "pass_tr": ["Börek tabağını bırakıyorum."],
        "pass_en": ["Passing on the borek plate."],
    },
    {
        "slug": "pistachio-warm-katmer-plate",
        "name_tr": "Fıstıklı Sıcak Katmer",
        "name_en": "Warm Pistachio Clotted-Cream Katmer",
        "desc_tr": "Bol Antep fıstığı ve kaymakla fırınlanmış çıtır sıcak Gaziantep katmeri.",
        "desc_en": "Flaky square golden-baked Gaziantep katmer dusted generously with vibrant crushed green pistachios.",
        "height_class": "low",
        "physical_scale": 1.08,
        "real_size_cm": 24,
        "base_value": 89,
        "trap_score": 0,
        "synergy_tags": ["pastry", "sweet", "dairy"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Antep fıstıklı sıcak katmer finali garantiledi!"],
        "win_en": ["Warm pistachio katmer just crowned my table!"],
        "overpay_tr": ["Yeşil altın Antep fıstığına değer!"],
        "overpay_en": ["Paid emerald-gold rates for Gaziantep pistachios."],
        "pass_tr": ["Katmere bütçe yetmedi."],
        "pass_en": ["Too steep for warm katmer."],
    },
    {
        "slug": "warm-acma-croissant-basket",
        "name_tr": "Sıcak Açma & Kruvasan Sepeti",
        "name_en": "Warm Acma & Butter Croissant Basket",
        "desc_tr": "Keten örtülü hasır sepette pamuk gibi örgülü sıcak açmalar ve tereyağlı kruvasan.",
        "desc_en": "Linen-lined woven rattan basket holding glossy braided Turkish acma rings and a flaky butter croissant.",
        "height_class": "medium",
        "physical_scale": 1.04,
        "real_size_cm": 23,
        "base_value": 70,
        "trap_score": 0,
        "synergy_tags": ["pastry", "sweet", "tea"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_basket",
        "win_tr": ["Pastane kokulu sıcak sepet masada!"],
        "win_en": ["Warm bakery basket of acma and croissant landed!"],
        "overpay_tr": ["Sabah fırınına biraz fazla kaptırdım."],
        "overpay_en": ["Splurged a little on fresh morning pastries."],
        "pass_tr": ["Sepete yer yok."],
        "pass_en": ["Passing on the pastry basket."],
    },
    {
        "slug": "warm-buttered-bazlama-plate",
        "name_tr": "Tereyağlı Sıcak Bazlama Dilimleri",
        "name_en": "Warm Buttered Bazlama Flatbread",
        "desc_tr": "Üstünde köy tereyağı ve kekik erimiş dumanı tüten sıcak taş fırın bazlama dilimleri.",
        "desc_en": "Warm stoneware plate of thick griddled bazlama flatbread wedges glistening with melted herb butter.",
        "height_class": "low",
        "physical_scale": 0.78,
        "real_size_cm": 23,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["pastry", "hot", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Tereyağlı sıcak bazlama dilimleri sofrayı ısıttı!"],
        "win_en": ["Warm buttered bazlama wedges landed hot off the griddle!"],
        "overpay_tr": ["Köy fırını ekmeğine biraz fazla çıktım ama lokum gibi."],
        "overpay_en": ["Overpaid for griddled bazlama, zero regrets on that butter melt."],
        "pass_tr": ["Bazlamayı pas geçip simit beklerim."],
        "pass_en": ["Passing on the bazlama plate."],
    },
    {
        "slug": "hatay-zahter-olive-oil-bowl",
        "name_tr": "Zeytinyağlı Hatay Zahter Kasesi",
        "name_en": "Hatay Zahter & Olive Oil Bowl",
        "desc_tr": "Taş kasede sızma zeytinyağı içinde kavrulmuş susamlı, sumaklı Hatay kahvaltılık zahter.",
        "desc_en": "Speckled ceramic bowl of aromatic Hatay zahter spice blend steeped in golden extra-virgin olive oil.",
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 16,
        "base_value": 64,
        "trap_score": 0,
        "synergy_tags": ["dip", "classic", "savory", "spread"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Ekmek banmalık zeytinyağlı Hatay zahteri benimdir!"],
        "win_en": ["Hatay zahter & olive oil bowl claimed for serious bread dipping!"],
        "overpay_tr": ["Bir kase zahter-zeytinyağına baharat çarşısı parası verdim."],
        "overpay_en": ["Paid spice-bazaar premiums for olive oil & zahter."],
        "pass_tr": ["Zahteri başkası banıp yesin."],
        "pass_en": ["Skipping the zahter dipping bowl."],
    },
    {
        "slug": "izmir-flaky-boyoz-plate",
        "name_tr": "İzmir Çıtır Boyoz Tabağı",
        "name_en": "Flaky Izmir Boyoz Pastry Plate",
        "desc_tr": "İki kat kat çıtır İzmir boyozu ve yanında soyulmuş yarım rafadan yumurta.",
        "desc_en": "Two round golden multi-layered Izmir boyoz pastries alongside a halved soft-boiled egg on cobalt-rimmed plate.",
        "height_class": "low",
        "physical_scale": 0.88,
        "real_size_cm": 19,
        "base_value": 71,
        "trap_score": 0,
        "synergy_tags": ["pastry", "street", "tea"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Kordon sabahı boyoz ve yumurta tabağı geldi!"],
        "win_en": ["Flaky Izmir boyoz and egg combo claimed!"],
        "overpay_tr": ["İzmir hasretinden fiyatı görmedim."],
        "overpay_en": ["Overbid out of pure boyoz nostalgia."],
        "pass_tr": ["Boyozu pas geçtim."],
        "pass_en": ["Letting the boyoz go."],
    },
    {
        "slug": "warm-tahini-pide-slices",
        "name_tr": "Sıcak Tahinli Pide Dilimleri",
        "name_en": "Warm Sweet Tahini Pide Plate",
        "desc_tr": "Fırından taze çıkmış karamelize şekerli tahinli sıcak çörek dilimleri.",
        "desc_en": "Freshly baked caramelized golden-brown sweet tahini flatbread wedges glistening on an oval plate.",
        "height_class": "low",
        "physical_scale": 1.04,
        "real_size_cm": 23,
        "base_value": 75,
        "trap_score": 0,
        "synergy_tags": ["pastry", "sweet", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Sıcak tahinli pide mis gibi kokusuyla geldi!"],
        "win_en": ["Warm caramelized tahini pide landed cleanly!"],
        "overpay_tr": ["Tahinli pideye biraz yüksek çıktım ama değer."],
        "overpay_en": ["Paid steep for warm tahini swirl pastry."],
        "pass_tr": ["Tahinliyi sonraya bıraktım."],
        "pass_en": ["Passing on sweet tahini pide."],
    },
    # --- Sheet 3 (Items 33-48) ---
    {
        "slug": "walnut-spiced-acuka-bowl",
        "name_tr": "Cevizli Ev Yapımı Acuka",
        "name_en": "Walnut Spiced Red Pepper Acuka Bowl",
        "desc_tr": "Toprak kasede ceviz içi ve zeytinyağıyla süslenmiş baharatlı ev yapımı acuka.",
        "desc_en": "Terracotta glazed bowl of rich crimson tomato-pepper walnut acuka garnished with walnut halves.",
        "height_class": "low",
        "physical_scale": 0.76,
        "real_size_cm": 16,
        "base_value": 65,
        "trap_score": 0,
        "synergy_tags": ["savory", "classic", "pastry"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Ekmek üstü cevizli acuka sofrada!"],
        "win_en": ["Homemade walnut acuka secured for bread dipping!"],
        "overpay_tr": ["Acukaya biraz acı bir fiyat ödedim."],
        "overpay_en": ["Paid spicy prices for walnut acuka."],
        "pass_tr": ["Acukayı pas geçiyorum."],
        "pass_en": ["Skipping the acuka bowl."],
    },
    {
        "slug": "tahini-grape-molasses-bowl",
        "name_tr": "Tahin & Üzüm Pekmezi Kasesi",
        "name_en": "Swirled Tahini & Grape Molasses Bowl",
        "desc_tr": "Krem seramik kasede ebruli desenle karıştırılmış çifte kavrulmuş tahin ve üzüm pekmezi.",
        "desc_en": "Ceramic bowl filled with marbled golden tahini swirled into glossy dark-mahogany grape molasses.",
        "height_class": "low",
        "physical_scale": 0.76,
        "real_size_cm": 16,
        "base_value": 73,
        "trap_score": 0,
        "synergy_tags": ["sweet", "classic", "pastry"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Tahin-pekmez enerjisi masaya geldi!"],
        "win_en": ["Swirled tahini & pekmez locked in!"],
        "overpay_tr": ["Kış kahvaltısının şampiyonuna fazla ödedim."],
        "overpay_en": ["Overpaid for liquid sesame-molasses energy."],
        "pass_tr": ["Pekmeze bütçe ayırmadım."],
        "pass_en": ["Passing on tahini & molasses."],
    },
    {
        "slug": "garden-tomato-cucumber-platter",
        "name_tr": "Bahçe Söğüş Tabağı",
        "name_en": "Fresh Garden Tomato & Cucumber Platter",
        "desc_tr": "Tarla domatesi, çıtır salatalık, yeşil sivri biber ve taze maydanoz söğüş kayık tabağı.",
        "desc_en": "Long ceramic platter arranged with sliced heirloom tomatoes, crisp cucumbers, green peppers, and parsley.",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 22,
        "base_value": 60,
        "trap_score": 0,
        "synergy_tags": ["fresh", "classic", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Taptaze bahçe söğüşü masayı ferahlattı!"],
        "win_en": ["Crisp garden tomato & cucumber platter landed!"],
        "overpay_tr": ["Domates-salatalığa manavı satın alır gibi ödedim."],
        "overpay_en": ["Paid farmer's market boutique rates for fresh veggies."],
        "pass_tr": ["Söğüşe yer bırakmadım."],
        "pass_en": ["Skipping the garden platter."],
    },
    {
        "slug": "sour-cherry-fig-jam-jars",
        "name_tr": "Vişne & İncir Reçeli Kavanozları",
        "name_en": "Artisanal Sour Cherry & Fig Jam Jars",
        "desc_tr": "Pirinç kapaklı iki küçük cam kavanozda tane vişne ve altın incir ev reçeli.",
        "desc_en": "Pair of small unbranded glass jam jars with open brass lids showing ruby sour cherry and golden fig preserves.",
        "height_class": "medium",
        "physical_scale": 0.76,
        "real_size_cm": 16,
        "base_value": 67,
        "trap_score": 0,
        "synergy_tags": ["sweet", "dairy", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_bowl",
        "win_tr": ["Ev yapımı vişne ve incir reçelleri masada!"],
        "win_en": ["Artisanal sour cherry & fig jam jars secured!"],
        "overpay_tr": ["İki küçük kavanoza biraz fazla çıktım."],
        "overpay_en": ["Paid steep for artisanal jam jars."],
        "pass_tr": ["Reçeli başkası alsın."],
        "pass_en": ["Passing on the jam jars."],
    },
    {
        "slug": "tulum-cheese-walnut-board",
        "name_tr": "Erzincan Tulum & Ceviz İçi Tahtası",
        "name_en": "Erzincan Tulum & Walnut Wood Board",
        "desc_tr": "Zeytin ağacı sunum tahtasında ufalanmış Erzincan tulum peyniri ve taze ceviz içi.",
        "desc_en": "Live-edge olive wood board mounded with crumbly aged white Erzincan tulum cheese and walnut halves.",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 22,
        "base_value": 79,
        "trap_score": 0,
        "synergy_tags": ["dairy", "classic", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Erzincan tulum ve ceviz ikilisi efsane!"],
        "win_en": ["Aged tulum cheese & walnuts claimed!"],
        "overpay_tr": ["Yayla tulumuna açık artırmada rekor kırdım."],
        "overpay_en": ["Paid mountain-artisan prices for tulum & walnuts."],
        "pass_tr": ["Tulumu pas geçtim."],
        "pass_en": ["Passing on the tulum board."],
    },
    {
        "slug": "braided-cecil-cheese-plate",
        "name_tr": "Çeçil & Örgü Peynir Tabağı",
        "name_en": "Braided & String Cheese Plate",
        "desc_tr": "Seramik tabakta tel tel ayrılmış Erzurum çeçil peyniri ve taze maydanozlu örgü peynir.",
        "desc_en": "Cream stoneware plate holding hand-braided Turkish cheese twists and delicate pulled string cecil cheese.",
        "height_class": "low",
        "physical_scale": 0.74,
        "real_size_cm": 21,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["cheese", "classic", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Tel tel çeçil ve örgü peynir tabağı benimdir!"],
        "win_en": ["Braided & string cheese plate locked in!"],
        "overpay_tr": ["Yayla peynirine biraz yüksek bastım ama tel tel dökülüyor."],
        "overpay_en": ["Paid highland creamery prices for braided & string cheese."],
        "pass_tr": ["Peynir tabağını pas geçiyorum."],
        "pass_en": ["Skipping the string cheese plate."],
    },
    {
        "slug": "hazelnut-cocoa-banana-dish",
        "name_tr": "Çikolatalı Fındık Ezmesi & Muz Tabağı",
        "name_en": "Hazelnut Cocoa Spread & Banana Dish",
        "desc_tr": "Seramik tabakta parlak kakaolu fındık ezmesi, muz dilimleri ve kavrulmuş Karadeniz fındığı.",
        "desc_en": "Porcelain dish holding a swirl of glossy hazelnut-cocoa spread surrounded by banana slices and hazelnuts.",
        "height_class": "low",
        "physical_scale": 0.84,
        "real_size_cm": 18,
        "base_value": 63,
        "trap_score": 0,
        "synergy_tags": ["sweet", "modern", "pastry"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Fındıklı çikolata ve muz tatlı krizi için birebir!"],
        "win_en": ["Hazelnut cocoa & banana dish claimed!"],
        "overpay_tr": ["Çikolata krizine biraz pahalı yakalandım."],
        "overpay_en": ["Overbid chasing chocolate hazelnut comfort."],
        "pass_tr": ["Çikolatayı sonraya bıraktım."],
        "pass_en": ["Passing on the chocolate spread."],
    },
    {
        "slug": "fresh-fig-strawberry-platter",
        "name_tr": "Taze Çilek & İncir Meyve Tabağı",
        "name_en": "Fresh Figs & Strawberries Platter",
        "desc_tr": "Taş kayık tabakta ikiye bölünmüş olgun Bursa siyah inciri ve taze çilekler.",
        "desc_en": "Stoneware platter arranged with halved ruby-flesh purple Bursa figs and fresh leafy strawberries.",
        "height_class": "low",
        "physical_scale": 1.00,
        "real_size_cm": 22,
        "base_value": 69,
        "trap_score": 0,
        "synergy_tags": ["fresh", "sweet", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_plate",
        "win_tr": ["Taze Bursa inciri ve çilekle sofra ışıldadı!"],
        "win_en": ["Fresh figs & strawberries platter brightens the feast!"],
        "overpay_tr": ["Mevsim meyvesine biraz yüksek çıktım."],
        "overpay_en": ["Paid orchard-luxury rates for fresh figs."],
        "pass_tr": ["Meyve tabağını pas geçiyorum."],
        "pass_en": ["Passing on the fruit platter."],
    },
    {
        "slug": "cherry-tomato-feta-baked-dish",
        "name_tr": "Fırında Zeytinyağlı Çeri & Beyaz Peynir",
        "name_en": "Baked Olive-Oil Feta & Tomatoes Dish",
        "desc_tr": "Fırın kabında zeytinyağı, kekik ve közlenmiş çeri domateslerle erimiş kalıp beyaz peynir.",
        "desc_en": "Glazed terracotta baking dish holding golden-edged baked feta surrounded by roasted cherry tomatoes.",
        "height_class": "low",
        "physical_scale": 0.92,
        "real_size_cm": 20,
        "base_value": 77,
        "trap_score": 0,
        "synergy_tags": ["dairy", "hot_pan", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_pan",
        "win_tr": ["Fırından sıcak zeytinyağlı peynir indi!"],
        "win_en": ["Bubbling baked feta & cherry tomatoes claimed!"],
        "overpay_tr": ["Fırın kabına biraz fazla bastım ama efsane."],
        "overpay_en": ["Overpaid for roasted feta, zero regrets."],
        "pass_tr": ["Fırın peynirini bırakıyorum."],
        "pass_en": ["Skipping the baked feta dish."],
    },
    {
        "slug": "copper-pan-kavurma-eggs",
        "name_tr": "Bakır Sahanda Kavurmalı Yumurta",
        "name_en": "Copper Pan Kavurma & Eggs",
        "desc_tr": "Pirinç kulplu bakır sahanda lokum gibi kavurma küpleri ve iki göz yumurta cızırtısı.",
        "desc_en": "Two-handled hammered copper pan sizzling with tender diced braised kavurma beef and two sunny-side-up eggs.",
        "height_class": "low",
        "physical_scale": 0.80,
        "real_size_cm": 24,
        "base_value": 88,
        "trap_score": 0,
        "synergy_tags": ["egg", "hot", "classic", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_hot",
        "win_tr": ["Bakır sahanda kavurmalı yumurta masanın şampiyonu oldu!"],
        "win_en": ["Copper pan kavurma & eggs claimed — heavy-hitter breakfast secured!"],
        "overpay_tr": ["Kavurma sahanına biraz cömert çıktım ama kokusu yeter."],
        "overpay_en": ["Paid steakhouse rates for copper-pan kavurma & eggs."],
        "pass_tr": ["Kavurmalı sahanı şimdilik bırakıyorum."],
        "pass_en": ["Passing on the kavurma & eggs skillet."],
    },
    {
        "slug": "copper-turkish-coffee-set",
        "name_tr": "Bakır Cezvede Türk Kahvesi Seti",
        "name_en": "Copper Cezve Turkish Coffee Tray",
        "desc_tr": "Pirinç tepside bakır cezve, bol köpüklü iki fincan Türk kahvesi ve güllü lokum.",
        "desc_en": "Hammered brass tray carrying a copper cezve pot, two foamy Turkish coffee cups, and Turkish delight.",
        "height_class": "medium",
        "physical_scale": 0.92,
        "real_size_cm": 20,
        "base_value": 85,
        "trap_score": 0,
        "synergy_tags": ["drink", "hot", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Kırk yıl hatırı olan bakır cezve takımı benim!"],
        "win_en": ["Copper cezve Turkish coffee set secured!"],
        "overpay_tr": ["Lokumlu kahve keyfine cömert davrandım."],
        "overpay_en": ["Paid generously for foamy cezve coffee & delight."],
        "pass_tr": ["Kahveyi yemek sonrasına bıraktım."],
        "pass_en": ["Passing on the coffee tray."],
    },
    {
        "slug": "mint-homemade-lemonade-pitcher",
        "name_tr": "Naneli Ev Yapımı Limonata Sürahisi",
        "name_en": "Fresh Mint Homemade Lemonade Pitcher",
        "desc_tr": "Buzlu, limon dilimli ve taze nane yapraklı cam sürahide buz gibi ev limonatası.",
        "desc_en": "Fluted clear glass pitcher filled with cloudy homemade lemonade, ice cubes, lemon wheels, and mint.",
        "height_class": "tall",
        "physical_scale": 1.11,
        "real_size_cm": 25,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["drink", "fresh", "cold"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Naneli buz gibi limonata masayı serinletti!"],
        "win_en": ["Fresh mint homemade lemonade pitcher claimed!"],
        "overpay_tr": ["Limonataya yazlık sahil tarifesinden ödedim."],
        "overpay_en": ["Paid beach-club rates for homemade lemonade."],
        "pass_tr": ["Sabah limonata içmem."],
        "pass_en": ["Passing on cold lemonade."],
    },
    {
        "slug": "fresh-pomegranate-juice-pitcher",
        "name_tr": "Taze Sıkılmış Nar Suyu Sürahisi",
        "name_en": "Fresh Pressed Pomegranate Juice Carafe",
        "desc_tr": "Terlemiş cam karaf içinde yakut kırmızısı taze sıkılmış doğal nar suyu.",
        "desc_en": "Clear glass carafe brimming with deep jewel-ruby freshly pressed pomegranate juice and condensation.",
        "height_class": "tall",
        "physical_scale": 1.11,
        "real_size_cm": 25,
        "base_value": 76,
        "trap_score": 0,
        "synergy_tags": ["drink", "fresh", "sweet"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Yakut gibi taze nar suyu sürahisi geldi!"],
        "win_en": ["Ruby fresh-pressed pomegranate carafe secured!"],
        "overpay_tr": ["Bir sürahi nar suyuna bahçe kirası verdik."],
        "overpay_en": ["Paid premium orchard prices for pressed pomegranate."],
        "pass_tr": ["Nar suyunu bırakıyorum."],
        "pass_en": ["Skipping the pomegranate carafe."],
    },
    {
        "slug": "tulip-tea-glasses-tray",
        "name_tr": "İnce Belli Çay Bardakları Tepsisi",
        "name_en": "Brass Tray of Tulip Tea Glasses",
        "desc_tr": "İşlemeli pirinç tepside tavşan kanı demli üç ince belli cam çay bardağı ve kaşıkları.",
        "desc_en": "Engraved brass tray holding three clear Turkish tulip glasses filled with glowing crimson black tea.",
        "height_class": "medium",
        "physical_scale": 1.00,
        "real_size_cm": 22,
        "base_value": 81,
        "trap_score": 0,
        "synergy_tags": ["tea", "classic", "hot"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "table_tall",
        "win_tr": ["Tavşan kanı ince belli çay tepsisi masada!"],
        "win_en": ["Brass tray of crimson tulip tea glasses claimed!"],
        "overpay_tr": ["Üç bardak çaya biraz fazla çıktım ama sohbet bedava."],
        "overpay_en": ["Paid steep for three tulip glasses of crimson tea."],
        "pass_tr": ["Çay servisini pas geçtim."],
        "pass_en": ["Passing on the tea tray."],
    },
    {
        "slug": "stale-rock-hard-bread-heel",
        "name_tr": "Taşlaşmış Bayat Ekmek Ucu",
        "name_en": "Rock-Hard Stale Bread Heel",
        "desc_tr": "Kırık porselen altlıkta unutulmuş taş gibi kurumuş çatlak bayat ekmek ucu.",
        "desc_en": "Cracked, shriveled dry end-heel crust of stale bread sitting bleakly on a chipped saucer.",
        "height_class": "low",
        "physical_scale": 0.68,
        "real_size_cm": 14,
        "base_value": 14,
        "trap_score": 86,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["classic", "pastry"],
        "slot_key": "table_trap",
        "win_tr": ["Kuşlara ufalamak için aldık herhalde..."],
        "win_en": ["Guess I won a fossilized bread crust..."],
        "overpay_tr": ["Taş gibi bayat ekmeğe para ödedim, diş kırılacak!"],
        "overpay_en": ["Overpaid for a rock-hard stale bread heel — dentist bill incoming!"],
        "pass_tr": ["Bayat ekmek ucuna elimi sürmem!"],
        "pass_en": ["Hard pass on stale fossil bread!"],
    },
    {
        "slug": "melted-hotel-butter-foil",
        "name_tr": "Erimiş Tekli Otel Tereyağı Paketi",
        "name_en": "Melted Single Hotel Butter Foil",
        "desc_tr": "Folyo kapağı sıyrılmış içinde yağı eriyip dağılmış minik açık büfe tereyağı kutusu.",
        "desc_en": "Peeled-back crinkled miniature silver-foil hotel butter portion tray with melted yellow butter inside.",
        "height_class": "low",
        "physical_scale": 0.52,
        "real_size_cm": 10,
        "base_value": 12,
        "trap_score": 88,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["dairy", "classic"],
        "slot_key": "table_trap",
        "win_tr": ["Erimiş tekli otel yağı düştü kısmetimize..."],
        "win_en": ["Won a sad melted hotel butter blister pack..."],
        "overpay_tr": ["Bir kaşık erimiş folyoya servet verdim, rezalet!"],
        "overpay_en": ["Paid artisan dairy prices for melted hotel foil butter!"],
        "pass_tr": ["Bunu masama yaklaştırmam!"],
        "pass_en": ["Keep that greasy hotel foil off my table!"],
    },
]

# Thin/glass/white-porcelain items needing exterior-preserving BiRefNet + gray-corner rescue
DEFAULT_RESCUE_SLUGS = {
    "garden-tomato-cucumber-platter",
    "sour-cherry-fig-jam-jars",
    "tulum-cheese-walnut-board",
    "hazelnut-cocoa-banana-dish",
    "fresh-fig-strawberry-platter",
    "cherry-tomato-feta-baked-dish",
    "mint-homemade-lemonade-pitcher",
    "fresh-pomegranate-juice-pitcher",
    "tulip-tea-glasses-tray",
    "copper-turkish-coffee-set",
    "stale-rock-hard-bread-heel",
}

# Sheet 2 & replacement ceramic plates, bowls & woven basket whose rims blend with #888C94 under BiRefNet
PLATE_RESCUE_SLUGS = {
    "crispy-breakfast-fries-bowl",
    "turkish-cilbir-egg-bowl",
    "charred-pepper-eggplant-plate",
    "griddle-cheese-gozleme-plate",
    "crispy-sigara-boregi-plate",
    "pistachio-warm-katmer-plate",
    "warm-acma-croissant-basket",
    "izmir-flaky-boyoz-plate",
    "warm-tahini-pide-slices",
    "warm-buttered-bazlama-plate",
    "braided-cecil-cheese-plate",
}

REPLACEMENT_SHEET_SPEC = (
    "sheet_raw_replace_5",
    3,
    3,
    [
        "cold-village-milk-carafe",
        "copper-pan-kavurma-eggs",
        "warm-buttered-bazlama-plate",
        "hatay-zahter-olive-oil-bowl",
        "braided-cecil-cheese-plate",
    ],
)


def rescue_plate_cell(
    cell: Image.Image,
    shadow_chroma_tol: int = 9,
    shadow_rb_tol: int = 7,
    fringe_chroma_tol: int = 10,
    fringe_br_min: int = -5,
) -> Image.Image:
    """
    Gradient-aware neutral-backdrop + cast-shadow exterior BFS that preserves ceramic plates,
    stoneware bowls, and woven baskets intact while stripping #888C94 studio gradients and floor shadows.
    """
    from collections import deque

    rgba = cell.convert("RGBA")
    w, h = rgba.size
    src = rgba.load()
    if src is None:
        return rgba

    def is_neutral_bg_or_shadow(x: int, y: int) -> bool:
        r, g, b, _ = src[x, y]
        chroma = max(r, g, b) - min(r, g, b)
        lum = (r + g + b) / 3.0
        # Studio backdrop: cool-neutral gray gradient
        if chroma <= 13 and (b - r) >= 1 and 105 <= lum <= 188:
            return True
        # Cast shadow on gray backdrop: neutral gray down to dark shadow
        if chroma <= shadow_chroma_tol and abs(r - b) <= shadow_rb_tol and 22 <= lum <= 165:
            return True
        return False

    ext = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not ext[idx] and is_neutral_bg_or_shadow(x, y):
                ext[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not ext[idx] and is_neutral_bg_or_shadow(x, y):
                ext[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        cr, cg, cb, _ = src[cx, cy]
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not ext[idx] and is_neutral_bg_or_shadow(nx, ny):
                    nr, ng, nb, _ = src[nx, ny]
                    if abs(nr - cr) + abs(ng - cg) + abs(nb - cb) <= 45:
                        ext[idx] = 1
                        q.append((nx, ny))

    # Remove disconnected small shadow crescents / compression speckles
    seen = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if ext[idx] or seen[idx]:
                continue
            comp: list[tuple[int, int]] = []
            cq: deque[tuple[int, int]] = deque([(x, y)])
            seen[idx] = 1
            while cq:
                px, py = cq.popleft()
                comp.append((px, py))
                for nx, ny in ((px - 1, py), (px + 1, py), (px, py - 1), (px, py + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not ext[nidx] and not seen[nidx]:
                            seen[nidx] = 1
                            cq.append((nx, ny))
            if len(comp) < 400:
                for px, py in comp:
                    ext[py * w + px] = 1

    # 2-pass prune of residual 2px neutral cast-shadow fringe (plus warm-neutral shadow under rattan)
    for _pass in range(2):
        to_remove: list[tuple[int, int]] = []
        for y in range(h):
            for x in range(w):
                if ext[y * w + x]:
                    continue
                r, g, b, _ = src[x, y]
                chroma = max(r, g, b) - min(r, g, b)
                lum = (r + g + b) / 3.0
                if chroma <= fringe_chroma_tol and (b - r) >= fringe_br_min and lum <= 168:
                    if any(
                        0 <= nx < w and 0 <= ny < h and ext[ny * w + nx]
                        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                    ):
                        to_remove.append((x, y))
        for x, y in to_remove:
            ext[y * w + x] = 1

    out = rgba.copy()
    dst = out.load()
    assert dst is not None
    for y in range(h):
        for x in range(w):
            if ext[y * w + x]:
                dst[x, y] = (0, 0, 0, 0)
            else:
                r, g, b, _ = src[x, y]
                touch_ext = any(
                    0 <= nx < w and 0 <= ny < h and ext[ny * w + nx]
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                )
                if (
                    touch_ext
                    and (max(r, g, b) - min(r, g, b)) <= 13
                    and (b - r) >= fringe_br_min
                    and (r + g + b) / 3.0 <= 175
                ):
                    dst[x, y] = (r, g, b, 110)
    return crop_alpha_bounds(out)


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

    # Exterior BFS over gray backdrop so interior shadows on white ceramic bowls & glass stay solid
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
                # Preserve BiRefNet transparency inside enclosed handle/loop holes on neutral studio gray
                if dst[x, y][3] >= 32 or dist > 28 or chroma > 14:
                    dst[x, y] = (r, g, b, 255)
                else:
                    dst[x, y] = (0, 0, 0, 0)
                continue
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


def _sql_quote(value: str | None) -> str:
    if value is None:
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def write_seed_sql(out_sql: Path) -> None:
    created_at_ms = 1700000000000
    active_ids_sql = ", ".join(_sql_quote(f"{THEME_SLUG}-{item['slug']}") for item in ITEMS_SPEC)
    lines = [
        "-- Idempotent D1 seed for breakfast-table live 2.5D scene theme (48 items)",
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
        f"DELETE FROM items WHERE theme_id = {_sql_quote(THEME_ID)} AND id NOT IN ({active_ids_sql});",
    ]
    for idx, item in enumerate(ITEMS_SPEC):
        item_id = f"{THEME_SLUG}-{item['slug']}"
        r2_key = f"themes/{THEME_SLUG}/items/{item['slug']}.webp"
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
        scene_y = round(28.0 + ((idx // 4) % 4) * 14.0, 2)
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
    out_sql.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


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
      heightClass: "{item["height_class"]}",
      physicalScale: {item["physical_scale"]:.2f},
      realSizeCm: {item["real_size_cm"]},
      synergyTags: {json.dumps(item["synergy_tags"])},
      r2Key: "themes/breakfast-table/items/{slug}.webp",
      naturalWidth: {g["naturalWidth"]},
      naturalHeight: {g["naturalHeight"]},
      aspectRatio: {g["aspectRatio"]},
      baselineY: {g["baselineY"]},
      footprintWidthRatio: {g["footprintWidthRatio"]},
    }}"""
        )

    content = f"""// Auto-generated by tools/pipeline/scripts/build_exp_breakfast.py
import type {{ PerspectiveSurface }} from "@overbid/game-core";
import type {{ LiveSceneThemeConfig }} from "./types.js";

const TABLETOP_SURFACE: PerspectiveSurface = {{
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
}};

export const BREAKFAST_TABLE_CONFIG: LiveSceneThemeConfig = {{
  themeSlug: "{THEME_SLUG}",
  bgKey: "{BG_KEY}",
  surface: TABLETOP_SURFACE,
  defaultZone: "tabletop",
  zones: {{
    tabletop: TABLETOP_SURFACE,
  }},
  ambient: {{
    ambientRgb: [{ambient["ambientRgb"][0]}, {ambient["ambientRgb"][1]}, {ambient["ambientRgb"][2]}],
    shadowRgb: [{ambient["shadowRgb"][0]}, {ambient["shadowRgb"][1]}, {ambient["shadowRgb"][2]}],
    meanLuminance: {ambient["meanLuminance"]},
  }},
  defaultStyle: {{
    shadowOpacity: 0.48,
    shadowSkewX: 0.44,
    shadowScaleY: 0.28,
    shadowBlurPx: 7,
    contactAoOpacity: 0.64,
    warmTintAlpha: 0.15,
    brightness: 1.01,
    contrast: 1.03,
    saturate: 1.04,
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
        default=None,
        help="Comma-separated item slugs to re-cut with exterior-preserving thin-object rescue",
    )
    parser.add_argument(
        "--plate-rescue",
        default=None,
        help="Comma-separated item slugs to re-cut with gradient-aware plate/bowl/basket BFS",
    )
    parser.add_argument(
        "--skip-slice",
        action="store_true",
        help="Skip slicing and only regenerate audit/config/sql from existing WebPs",
    )
    parser.add_argument(
        "--slice-replacements",
        action="store_true",
        help="Slice ONLY the 5 replacement items from sheet_raw_replace_5 without touching the 43 existing item WebPs",
    )
    parser.add_argument(
        "--rescue-only",
        action="store_true",
        help="Skip slicing and apply only explicitly requested --rescue / --plate-rescue passes without touching untouched WebPs",
    )
    parser.add_argument(
        "--reslice-sheet1",
        action="store_true",
        help="Re-slice Sheet 1 even if existing 16 WebPs are already present",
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
    repl_stem, repl_rows, repl_cols, repl_slugs = REPLACEMENT_SHEET_SPEC
    repl_slug_set = set(repl_slugs)
    repl_sheet_path = _find_sheet(repl_stem)

    sheet_batches: list[tuple[Path | None, int, int, list[str]]] = [
        (_find_sheet("sheet_raw"), 4, 4, slugs[0:16]),
        (_find_sheet("sheet_raw_2"), 4, 4, slugs[16:32]),
        (_find_sheet("sheet_raw_3"), 4, 4, slugs[32:48]),
    ]

    if args.slice_replacements:
        if repl_sheet_path is None:
            raise FileNotFoundError(f"Missing replacement sheet {repl_stem} in {RAW_DIR}")
        print(
            f"Slicing replacement sheet ({repl_sheet_path.name}, {repl_rows}x{repl_cols}) -> {len(repl_slugs)} items..."
        )
        slice_grid_sheet(
            repl_sheet_path,
            rows=repl_rows,
            cols=repl_cols,
            slugs=repl_slugs,
            output_dir=items_dir,
            use_rembg=True,
        )
    elif not args.skip_slice and not args.rescue_only:
        for idx, (sheet_path, rows, cols, batch_slugs) in enumerate(sheet_batches, start=1):
            if idx == 1 and not args.reslice_sheet1:
                if all((items_dir / f"{s}.webp").exists() for s in batch_slugs):
                    print("Sheet 1 already preserved (16/16 WebPs); skipping slice.")
                    continue
            if sheet_path is None:
                raise FileNotFoundError(f"Missing sheet {idx} in {RAW_DIR}")
            print(f"Slicing Sheet {idx} ({sheet_path.name}) -> {len(batch_slugs)} items...")
            slice_grid_sheet(
                sheet_path,
                rows=rows,
                cols=cols,
                slugs=batch_slugs,
                output_dir=items_dir,
                use_rembg=True,
            )

    if args.rescue is not None:
        rescue_slugs = {s.strip() for s in args.rescue.split(",") if s.strip()}
    elif args.slice_replacements:
        rescue_slugs = DEFAULT_RESCUE_SLUGS & repl_slug_set
    elif args.rescue_only or args.skip_slice:
        rescue_slugs = set()
    else:
        rescue_slugs = set(DEFAULT_RESCUE_SLUGS)

    if args.plate_rescue is not None:
        plate_rescue_slugs = {s.strip() for s in args.plate_rescue.split(",") if s.strip()}
    elif args.slice_replacements:
        plate_rescue_slugs = PLATE_RESCUE_SLUGS & repl_slug_set
    elif args.rescue_only or args.skip_slice:
        plate_rescue_slugs = set()
    else:
        plate_rescue_slugs = set(PLATE_RESCUE_SLUGS)

    # Replacement sheet takes priority for replacement slugs; preserve original grid indices for untouched cells
    rescue_sources: list[tuple[Path | None, int, int, list[str | None]]] = [
        (repl_sheet_path, repl_rows, repl_cols, list(repl_slugs)),
    ]
    if not args.slice_replacements:
        rescue_sources.extend(
            (
                sheet_path,
                rows,
                cols,
                [None if s in repl_slug_set else s for s in batch_slugs],
            )
            for sheet_path, rows, cols, batch_slugs in sheet_batches
        )

    if rescue_slugs:
        for sheet_path, rows, cols, batch_slugs in rescue_sources:
            if sheet_path is None:
                continue
            needed = [s for s in batch_slugs if s is not None and s in rescue_slugs]
            if not needed:
                continue
            sheet = Image.open(sheet_path).convert("RGBA")
            cw, ch = sheet.width // cols, sheet.height // rows
            for idx, slug in enumerate(batch_slugs):
                if slug is None or slug not in rescue_slugs:
                    continue
                r, c = divmod(idx, cols)
                px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                cell = sheet.crop((c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py))
                rescued = rescue_thin_cell(cell)
                (items_dir / f"{slug}.webp").write_bytes(
                    encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                )
                print(f"RESCUED {slug}")

    if plate_rescue_slugs:
        for sheet_path, rows, cols, batch_slugs in rescue_sources:
            if sheet_path is None:
                continue
            needed = [s for s in batch_slugs if s is not None and s in plate_rescue_slugs]
            if not needed:
                continue
            sheet = Image.open(sheet_path).convert("RGBA")
            cw, ch = sheet.width // cols, sheet.height // rows
            for idx, slug in enumerate(batch_slugs):
                if slug is None or slug not in plate_rescue_slugs:
                    continue
                r, c = divmod(idx, cols)
                px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                cell = sheet.crop((c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py))
                if slug == "warm-acma-croissant-basket":
                    rescued = rescue_plate_cell(
                        cell,
                        shadow_chroma_tol=11,
                        shadow_rb_tol=10,
                        fringe_chroma_tol=12,
                        fringe_br_min=-6,
                    )
                else:
                    rescued = rescue_plate_cell(cell)
                (items_dir / f"{slug}.webp").write_bytes(
                    encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                )
                print(f"PLATE_RESCUED {slug}")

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

    audit_png = AUDIT_DIR / "breakfast-table_expand48_dark_audit.png"
    render_dark_audit(items_dir, slugs[16:48], audit_png)
    replace_audit_png = AUDIT_DIR / "breakfast-table_replace_dark_audit.png"
    render_dark_audit(items_dir, repl_slugs, replace_audit_png)
    ambient = analyze_table_ambient(bg_dest)
    write_ts_config(CONFIG_OUT, ambient, item_metas)
    write_seed_sql(SQL_OUT)
    print(f"AUDIT (32 new items): {audit_png}")
    print(f"AUDIT (5 replacement items): {replace_audit_png}")
    print(f"AMBIENT: {ambient}")
    print(f"CONFIG: {CONFIG_OUT}")
    print(f"SQL: {SQL_OUT}")


if __name__ == "__main__":
    main()
