"""Builder & R2 asset script for the cigkofte-durum layered-stack 2.5D live scene (48 items).

Reads:
  tools/pipeline/raw_assets/exp_cigkofte/bg_raw_cigkofte.{png,jpg}
  tools/pipeline/raw_assets/exp_cigkofte/sheet_raw.{png,jpg}
  tools/pipeline/raw_assets/exp_cigkofte/sheet_raw_2.{png,jpg}
  tools/pipeline/raw_assets/exp_cigkofte/sheet_raw_3.{png,jpg}
  tools/pipeline/raw_assets/exp_cigkofte/sheet_raw_replace_9.{png,jpg}
  tools/pipeline/raw_assets/exp_cigkofte/sheet_raw_replace_base4.{png,jpg}
Writes:
  tools/pipeline/raw_assets/r2/themes/cigkofte-durum/bg.webp
  tools/pipeline/raw_assets/r2/themes/cigkofte-durum/items/<slug>.webp
  tools/pipeline/raw_assets/test_birefnet/cigkofte-durum_base4_dark_audit.png
  tools/pipeline/raw_assets/test_birefnet/cigkofte-durum_expand48_dark_audit.png
  tools/pipeline/raw_assets/test_birefnet/cigkofte-durum_zone_debug.png
  apps/web/src/client/scene25d/cigkofteConfig.ts
  apps/web/drizzle/seed_exp_cigkofte.sql
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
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
RAW_DIR = REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "exp_cigkofte"
AUDIT_DIR = REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "test_birefnet"
R2_OUT_DIR = (
    REPO_ROOT / "tools" / "pipeline" / "raw_assets" / "r2" / "themes" / "cigkofte-durum"
)
CONFIG_OUT = REPO_ROOT / "apps" / "web" / "src" / "client" / "scene25d" / "cigkofteConfig.ts"
SQL_OUT = REPO_ROOT / "apps" / "web" / "drizzle" / "seed_exp_cigkofte.sql"

THEME_ID = "theme-cigkofte-durum"
THEME_SLUG = "cigkofte-durum"
BG_KEY = "themes/cigkofte-durum/bg.webp"

DEFAULT_RESCUE_SLUGS: set[str] = {
    "purple-basil-dill-sprigs",
    "fresh-lemon-juice-drizzle",
    "garlic-strained-yogurt-drizzle",
    "mint-toothpaste-squeeze",
    "spicy-adana-salgam-glass",
    "spiced-pickle-juice-cup",
    "iced-turkish-gazoz-glass",
    "iced-mint-lemonade-glass",
}

REPLACEMENT_BASE4_SHEET_SPEC = (
    "sheet_raw_replace_base4",
    2,
    2,
    [
        "grated-fresh-carrots",
        "walnut-red-pepper-muhammara",
        "iced-turkish-gazoz-glass",
        "iced-mint-lemonade-glass",
    ],
)

REPLACEMENT_SHEET_SPEC = (
    "sheet_raw_replace_9",
    3,
    3,
    [
        "jalapeno-pickle-rings",
        "crispy-french-fries-wrap",
        "shredded-white-cabbage-slaw",
        "charred-green-sivri-peppers",
        "purslane-fresh-leaves",
        "sumac-lavash-crunch-chips",
        "diced-shepherd-salad-mix",
        "spicy-antep-ezme-spoonful",
        "diced-pickled-beetroot",
    ],
)

# Calibrated from inspected bg_raw.jpg & browser screenshots: wide horizontal bed centered on the lavash.
WRAP_QUAD = {
    "topLeft": {"x": 0.35, "y": 0.46},
    "topRight": {"x": 0.65, "y": 0.45},
    "bottomRight": {"x": 0.66, "y": 0.72},
    "bottomLeft": {"x": 0.34, "y": 0.73},
}

COUNTER_QUAD = {
    "topLeft": {"x": 0.79, "y": 0.46},
    "topRight": {"x": 0.94, "y": 0.46},
    "bottomRight": {"x": 0.94, "y": 0.86},
    "bottomLeft": {"x": 0.79, "y": 0.86},
}

ITEMS_SPEC = [
    {
        "slug": "gobek-marul-leaves",
        "name_tr": "Göbek Marul Yaprakları",
        "name_en": "Crisp Iceberg Lettuce Leaves",
        "desc_tr": "Sürülmüş çiğköftenin üstüne serilen çıtır ve taze göbek marul yaprakları.",
        "desc_en": "Crisp, fresh bright-green iceberg lettuce leaves layered over the smeared cigkofte.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 18,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.66,
        "real_size_cm": 8.6,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["greens", "fresh", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Çıtır göbek marul yaprakları çiğköftenin üstüne serildi!"],
        "win_en": ["Crisp iceberg lettuce leaves layered cleanly over the cigkofte!"],
        "overpay_tr": ["Marul yaprağına sera hissesi ödedik."],
        "overpay_en": ["Paid organic greenhouse prices for lettuce leaves."],
        "pass_tr": ["Yeşillik olmadan da dürüm sarılır."],
        "pass_en": ["Skipping the lettuce bed this round."],
    },
    {
        "slug": "arugula-mint-bed",
        "name_tr": "Taze Roka & Nane",
        "name_en": "Fresh Arugula & Mint",
        "desc_tr": "Biberli roka ve ferah nane yapraklarından oluşan aromatik yeşillik.",
        "desc_en": "Peppery dark-green arugula and vibrant mint leaves bringing fresh herbal lift.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 22,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.64,
        "real_size_cm": 8.2,
        "base_value": 68,
        "trap_score": 0,
        "synergy_tags": ["greens", "fresh", "herb"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Roka ve nane ferahlığı dürümü taçlandırdı!"],
        "win_en": ["Peppery arugula and fresh mint locked in!"],
        "overpay_tr": ["Bir demet naneye aktarcı açtık."],
        "overpay_en": ["Pricey bouquet of garden herbs for one wrap."],
        "pass_tr": ["Marul varsa rokaya gerek yok."],
        "pass_en": ["Passing on the herb bundle."],
    },
    {
        "slug": "grated-fresh-carrots",
        "name_tr": "Rendelenmiş Taze Havuç",
        "name_en": "Fresh Grated Carrots",
        "desc_tr": "Lavaşın içine taze rendelenmiş, kıtır dokulu ve parlak turuncu taze havuç şeritleri.",
        "desc_en": "Crisp, vibrant orange freshly grated carrot shreds adding sweet crunch inside the wrap.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 28,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.60,
        "real_size_cm": 6.8,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["fresh", "crunch", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Kıtır taze havuç şeritleri çiğköftenin üstüne serpildi!"],
        "win_en": ["Vibrant freshly grated carrots scattered across the wrap!"],
        "overpay_tr": ["Havuç rendesine manav ortaklığı ödedik."],
        "overpay_en": ["Paid boutique salad-bar prices for grated carrots."],
        "pass_tr": ["Havuçsuz da dürüm çıtır olur."],
        "pass_en": ["Skipping the grated carrots this round."],
    },
    {
        "slug": "walnut-red-pepper-muhammara",
        "name_tr": "Cevizli Acılı Muhammara",
        "name_en": "Spicy Walnut Muhammara",
        "desc_tr": "Közlenmiş kırmızı biber, nar ekşisi ve iri kıyılmış ceviz içiyle hazırlanmış yöresel acılı Antep muhammarası.",
        "desc_en": "Rich roasted red pepper and crushed walnut Antep muhammara paste with smoky isot chili warmth.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 20,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.64,
        "real_size_cm": 7.4,
        "base_value": 86,
        "trap_score": 0,
        "synergy_tags": ["savory", "spicy", "classic"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "wrap_topping",
        "win_tr": ["Cevizli Antep muhammarası çiğköftenin üstüne nefis sürüldü!"],
        "win_en": ["Smoky walnut Antep muhammara layered onto the cigkofte bed!"],
        "overpay_tr": ["Cevizli muhammaraya meze tabağı hesabı verdik."],
        "overpay_en": ["Paid full meze-platter prices for a spoonful of muhammara."],
        "pass_tr": ["Acısı zaten yerinde, muhammara kalsın."],
        "pass_en": ["Passing on the spicy walnut muhammara."],
    },
    {
        "slug": "sliced-vine-tomatoes",
        "name_tr": "İnce Domates Dilimleri",
        "name_en": "Fresh Vine Tomato Slices",
        "desc_tr": "Sulu, olgun salkım domateslerden ince doğranmış taze yarım ay dilimler.",
        "desc_en": "Juicy crescent slices of ripe red vine tomato adding bright moisture and balance.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 32,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.54,
        "real_size_cm": 6.2,
        "base_value": 76,
        "trap_score": 0,
        "synergy_tags": ["fresh", "classic", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Taze domates dilimleri dürümün içine harmanlandı!"],
        "win_en": ["Ripe vine tomato slices woven cleanly into the wrap!"],
        "overpay_tr": ["Kış domatesine yaz tarifesi ödedik."],
        "overpay_en": ["Paid farmer's market luxury pricing for tomatoes."],
        "pass_tr": ["Lavaş ıslanmasın, domatessiz olsun."],
        "pass_en": ["Keeping my wrap dry without tomato slices."],
    },
    {
        "slug": "crimson-radish-slices",
        "name_tr": "Kırmızı Turp Dilimleri",
        "name_en": "Crisp Red Radish Slices",
        "desc_tr": "İncecik doğranmış, kıtır dokulu fuşya kenarlı taze kırmızı turp dilimleri.",
        "desc_en": "Paper-thin white-and-magenta-rimmed red radish rounds for crisp peppery snap.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 35,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.52,
        "real_size_cm": 6.0,
        "base_value": 66,
        "trap_score": 0,
        "synergy_tags": ["crunch", "fresh", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Kıtır kırmızı turp dilimleri renk ve çıtırtı kattı!"],
        "win_en": ["Crisp crimson radish rounds add vivid snap!"],
        "overpay_tr": ["İki dilim turpa biraz fazla çıktık."],
        "overpay_en": ["Steep bid for sliced radishes."],
        "pass_tr": ["Turp olmasa da olur."],
        "pass_en": ["Letting the radish slices slide."],
    },
    {
        "slug": "crunchy-gherkin-pickles",
        "name_tr": "Çıtır Kornişon Turşu",
        "name_en": "Crunchy Gherkin Pickle Slices",
        "desc_tr": "Tırtıklı doğranmış, ekşi ve kıtır salamura kornişon turşu halkaları.",
        "desc_en": "Crinkle-cut brined green gherkin pickle coins delivering sharp crunchy tang.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 35,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.50,
        "real_size_cm": 5.6,
        "base_value": 80,
        "trap_score": 0,
        "synergy_tags": ["crunch", "tangy", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Kornişon turşular dürümün ekşi dengesini kurdu!"],
        "win_en": ["Crunchy gherkin pickles lock in that classic tangy bite!"],
        "overpay_tr": ["Bir kavanoz turşu parası verdik resmen."],
        "overpay_en": ["Paid whole-jar prices for three crinkle slices."],
        "pass_tr": ["Turşusuz daha sade severim."],
        "pass_en": ["Passing on the pickles."],
    },
    {
        "slug": "spicy-tortilla-chips",
        "name_tr": "Baharatlı Üçgen Cips",
        "name_en": "Spicy Nacho Triangle Chips",
        "desc_tr": "Sokak usulü çiğköfte dürümüne ekstra çıtırlık veren acı baharatlı mısır cipsleri.",
        "desc_en": "Chili-dusted crispy corn tortilla triangles for unmistakable modern street-wrap crunch.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 4,
        "max_rotation_deg": 42,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 7.5,
        "base_value": 84,
        "trap_score": 0,
        "synergy_tags": ["crunch", "spicy", "street"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Sokak usulü cips eklendi — her ısırıkta çıtırtı garanti!"],
        "win_en": ["Street-style spicy chips scattered — maximum crunch unlocked!"],
        "overpay_tr": ["Paket fiyatının on katına iki üçgen cips aldık."],
        "overpay_en": ["Paid gourmet steak money for corn chips."],
        "pass_tr": ["Geleneksel dürümde cips aramam."],
        "pass_en": ["Purist wrap — skipping the tortilla chips."],
    },
    {
        "slug": "pomegranate-red-cabbage",
        "name_tr": "Tane Nar & Mor Lahana",
        "name_en": "Pomegranate & Pickled Red Cabbage",
        "desc_tr": "İnce kıyılmış limonlu mor lahana ve yakut renkli taze nar taneleri.",
        "desc_en": "Vibrant magenta pickled red cabbage shreds studded with jewel-like ruby pomegranate arils.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 25,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 7.5,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["tangy", "fresh", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Mor lahana ve nar taneleri görsel şölen yarattı!"],
        "win_en": ["Pickled red cabbage and ruby pomegranate arils scattered!"],
        "overpay_tr": ["Mücevher niyetine nar tanesi aldık."],
        "overpay_en": ["Ruby arils priced like actual rubies."],
        "pass_tr": ["Mor lahana sıradakine kalsın."],
        "pass_en": ["Passing on the cabbage & arils."],
    },
    {
        "slug": "pomegranate-molasses-drizzle",
        "name_tr": "Hakiki Nar Ekşisi",
        "name_en": "Authentic Pomegranate Molasses",
        "desc_tr": "Koyu kıvamlı, parlak yakut-kahve hakiki nar ekşisi sosu.",
        "desc_en": "Thick glossy ruby-brown authentic Anatolian pomegranate molasses glaze.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 88,
        "trap_score": 0,
        "synergy_tags": ["glaze", "tangy", "classic"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "wrap_sauce",
        "drizzle_style": {
            "bodyColors": ["#450716", "#7a0e28", "#24030b"],
            "shadowRgba": "rgba(20, 2, 7, 0.36)",
            "highlightRgba": "rgba(255, 224, 232, 0.68)",
            "strokeWidthRatio": 0.0085,
            "passes": 3.2,
            "bodyAlpha": 0.62,
        },
        "win_tr": ["Hakiki nar ekşisi dürümün üstünde parıl parıl gezdirildi!"],
        "win_en": ["Glossy authentic pomegranate molasses drizzled to perfection!"],
        "overpay_tr": ["Yıllanmış şarap fiyatına nar ekşisi sıktık."],
        "overpay_en": ["Paid vintage balsamic money for nar eksisi."],
        "pass_tr": ["Ekşisiz sade severim."],
        "pass_en": ["Skipping the molasses drizzle."],
    },
    {
        "slug": "urfa-hot-chili-sauce",
        "name_tr": "Özel Urfa Acı Sosu",
        "name_en": "Urfa Fire Chili Sauce",
        "desc_tr": "Köz biber ve baharatlı acı sos — dürümün üstüne ince alevli zikzaklar çeker.",
        "desc_en": "Vibrant fiery red Urfa pepper glaze drizzled cleanly over the wrap.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["glaze", "spicy"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "wrap_sauce",
        "drizzle_style": {
            "bodyColors": ["#b5190a", "#eb3814", "#6b0b04"],
            "shadowRgba": "rgba(38, 5, 2, 0.34)",
            "highlightRgba": "rgba(255, 232, 212, 0.66)",
            "strokeWidthRatio": 0.008,
            "passes": 3.5,
            "bodyAlpha": 0.68,
        },
        "win_tr": ["Urfa acı sosu dürümün üstünde alev aldı!"],
        "win_en": ["Fiery Urfa chili glaze ribboned across the wrap!"],
        "overpay_tr": ["Bir damla acıya yangın sigortası ödedik."],
        "overpay_en": ["Overpaid for liquid fire."],
        "pass_tr": ["Nar ekşisi bana yeter."],
        "pass_en": ["Passing on extra chili heat."],
    },
    {
        "slug": "copper-cup-frothy-ayran",
        "name_tr": "Köpüklü Bakır Tas Ayran",
        "name_en": "Frothy Copper-Cup Ayran",
        "desc_tr": "Dövme bakır tasta buz gibi, bol köpüklü geleneksel yayık ayranı.",
        "desc_en": "Hand-hammered Anatolian copper cup brimming with ice-cold frothy yogurt ayran.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "medium",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 86,
        "trap_score": 0,
        "synergy_tags": ["drink", "classic", "cool"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "counter_drink",
        "win_tr": ["Buz gibi köpüklü bakır tas ayran tezgaha kondu!"],
        "win_en": ["Frothy copper-cup ayran lands right beside the wrap!"],
        "overpay_tr": ["Bakır tası da fiyata dahil ettiler herhalde."],
        "overpay_en": ["Paid antique copperware prices for an ayran."],
        "pass_tr": ["İçeceksiz devam ediyorum."],
        "pass_en": ["Too pricey for a yogurt drink."],
    },
    {
        "slug": "chocolate-spread-spoon",
        "name_tr": "Kaşık Çikolata Kreması",
        "name_en": "Chocolate Hazelnut Spread Spoon",
        "desc_tr": "Çiğköfte dürümünün içine sürülmek üzere uzanan koyu fındıklı çikolata kaşığı!",
        "desc_en": "Glossy metal spoon dripping thick chocolate-hazelnut spread straight over a savory cigkofte wrap.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "medium",
        "physical_scale": 0.90,
        "real_size_cm": 12,
        "base_value": 14,
        "trap_score": 88,
        "synergy_tags": ["trap", "sweet"],
        "anti_synergy_tags": ["classic", "savory", "spicy"],
        "slot_key": "wrap_trap",
        "drizzle_style": {
            "bodyColors": ["#3b1c0a", "#5e2f13", "#240f04"],
            "shadowRgba": "rgba(18, 8, 2, 0.38)",
            "highlightRgba": "rgba(238, 204, 176, 0.56)",
            "strokeWidthRatio": 0.011,
            "passes": 2.8,
            "bodyAlpha": 0.88,
        },
        "win_tr": ["Çiğköftenin üstüne çikolata sıktık — Urfa ustaları ağlıyor!"],
        "win_en": ["Chocolate hazelnut glaze on cigkofte — culinary felony committed!"],
        "overpay_tr": ["Tatlı-acı şakasına servet ödedim, jüri beni gömecek!"],
        "overpay_en": ["Overpaid for a dessert crime on a savory wrap!"],
        "pass_tr": ["Çikolatalı çiğköfte mi olur, uzak dur!"],
        "pass_en": ["Keep chocolate miles away from my cigkofte!"],
    },
    {
        "slug": "ketchup-mayo-squeeze",
        "name_tr": "Bol Ketçap & Mayonez",
        "name_en": "Ketchup & Mayo Overload",
        "desc_tr": "Geleneksel çiğköfte dürümünün üstüne şerit şerit sıkılan ketçap ve mayonez ikilisi.",
        "desc_en": "Twin fast-food ketchup and mayo squeeze bottles smothering authentic cigkofte in bright red and cream stripes.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.05,
        "real_size_cm": 15,
        "base_value": 18,
        "trap_score": 82,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["classic", "glaze"],
        "slot_key": "wrap_trap",
        "drizzle_style": {
            "bodyColors": ["#b51b1b", "#e02f2f", "#801010"],
            "secondaryBodyColors": ["#f7efda", "#fffbeb", "#ded1b0"],
            "shadowRgba": "rgba(26, 7, 7, 0.34)",
            "highlightRgba": "rgba(255, 228, 224, 0.62)",
            "secondaryHighlightRgba": "rgba(255, 255, 250, 0.72)",
            "strokeWidthRatio": 0.0085,
            "passes": 3.0,
            "bodyAlpha": 0.84,
        },
        "win_tr": ["Çiğköfteye ketçap mayonez sıktık, dürüm patates kızartmasına döndü!"],
        "win_en": ["Ketchup & mayo double-striped over cigkofte — pure chaos!"],
        "overpay_tr": ["Fast-food sosuna gurme bütçe harcadık."],
        "overpay_en": ["Paid artisan prices to ruin a wrap with ketchup and mayo."],
        "pass_tr": ["Nar ekşisi varken ketçap mayonez ne alaka!"],
        "pass_en": ["Hard pass on ketchup and mayo overload!"],
    },
    {
        "slug": "whole-unpeeled-raw-onion",
        "name_tr": "Bütün Kabuklu Çiğ Soğan",
        "name_en": "Whole Unpeeled Raw Onion",
        "desc_tr": "Doğranmamış, soyulmamış, kuru kabuklu kocaman bir bütün çiğ kuru soğan!",
        "desc_en": "One hefty unpeeled dry golden-brown whole raw onion bulb dropped intact inside the wrap.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 1,
        "max_rotation_deg": 12,
        "allow_flip_x": False,
        "height_class": "medium",
        "physical_scale": 0.72,
        "real_size_cm": 9.5,
        "base_value": 12,
        "trap_score": 90,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["fresh", "classic"],
        "slot_key": "wrap_trap",
        "win_tr": ["Soyulmamış bütün soğan lavaşın ortasına oturdu, dürüm kapanmıyor!"],
        "win_en": ["An entire unpeeled raw onion now lives inside your wrap!"],
        "overpay_tr": ["Kabuklu soğana servet verdim, gözlerim yaşardı!"],
        "overpay_en": ["Overpaid for an unpeeled onion — tears guaranteed!"],
        "pass_tr": ["Bunu dürümün içine koyan çıksın dışarı!"],
        "pass_en": ["Zero chance I bite into a whole papery onion!"],
    },
    {
        "slug": "warm-flat-soda-bottle",
        "name_tr": "Ilık Gazı Kaçmış Şalgam/Soda",
        "name_en": "Warm Flat Street Soda",
        "desc_tr": "Kapağı yamuk kalmış, güneşte ısınmış gazı kaçmış yarım plastik şişe içecek.",
        "desc_en": "Half-empty unmarked plastic bottle with crooked cap and lukewarm flat red-purple liquid.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 0.96,
        "real_size_cm": 13,
        "base_value": 16,
        "trap_score": 78,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["drink", "classic", "cool"],
        "slot_key": "counter_trap",
        "win_tr": ["Tezgaha ılık ve gazı kaçmış yarım şişe kondu!"],
        "win_en": ["Lukewarm half-empty street bottle claimed for the counter!"],
        "overpay_tr": ["Yarım kalmış ılık şalgama bakır tas parası verdik."],
        "overpay_en": ["Paid frothy ayran money for a warm flat bottle!"],
        "pass_tr": ["Kapağı açık kalmış şeyi içmem!"],
        "pass_en": ["Leaving that flat lukewarm bottle behind!"],
    },
    # --- Sheet 2 (Items 17-32) ---
    {
        "slug": "iced-turkish-gazoz-glass",
        "name_tr": "Buzlu Klasik Gazoz",
        "name_en": "Iced Classic Turkish Gazoz",
        "desc_tr": "Çizgili klasik ince cam bardakta buz küpleriyle köpüren efsane Türk gazozu.",
        "desc_en": "Chilled sparkling classic Turkish gazoz soda over crystal ice in a ribbed glass.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.0,
        "real_size_cm": 15.5,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["drink", "cool", "street"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "counter_drink",
        "win_tr": ["Buz gibi köpüklü klasik Türk gazozu tezgaha kondu!"],
        "win_en": ["Ice-cold sparkling Turkish gazoz landed on the counter!"],
        "overpay_tr": ["Bir bardak gazoza mahalle bakkalını satın aldık."],
        "overpay_en": ["Paid craft-cocktail prices for a glass of street gazoz."],
        "pass_tr": ["Acıyı ayranla söndürürüz, gazoz kalsın."],
        "pass_en": ["Passing on the iced gazoz this round."],
    },
    {
        "slug": "iced-mint-lemonade-glass",
        "name_tr": "Taze Naneli Buzlu Limonata",
        "name_en": "Iced Fresh Mint Lemonade",
        "desc_tr": "İnce limon dilimi, taze yeşil nane yaprakları ve buz küpleriyle ev yapımı soğuk limonata.",
        "desc_en": "Homemade cold Turkish lemonade with fresh green mint leaves, ice cubes, and a yellow lemon wheel.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.0,
        "real_size_cm": 15.0,
        "base_value": 82,
        "trap_score": 0,
        "synergy_tags": ["drink", "fresh", "cool"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "counter_drink",
        "win_tr": ["Taze naneli buzlu limonata çiğköfte yanına ferahlık getirdi!"],
        "win_en": ["Homemade iced mint lemonade arrived to cool down the spice!"],
        "overpay_tr": ["Nane yaprağına yazlık beach club hesabı ödedik."],
        "overpay_en": ["Paid beach-club prices for homemade lemonade."],
        "pass_tr": ["Limonataya gerek yok, şalgam yeter."],
        "pass_en": ["Skipping the mint lemonade this round."],
    },
    {
        "slug": "fresh-flatleaf-parsley",
        "name_tr": "İnce Kıyım Taze Maydanoz",
        "name_en": "Fresh Flat-Leaf Parsley Sprigs",
        "desc_tr": "Zümrüt yeşili, taze kokulu gevrek düz yaprak maydanoz demetleri.",
        "desc_en": "Loose cluster of vibrant emerald flat-leaf parsley sprigs with crisp serrated leaves.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 22,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 7.8,
        "base_value": 70,
        "trap_score": 0,
        "synergy_tags": ["greens", "fresh", "herb"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Taze maydanoz yaprakları dürümün nefesini açtı!"],
        "win_en": ["Vibrant flat-leaf parsley sprigs tucked into the wrap!"],
        "overpay_tr": ["Bir tutam maydanoza bahçe kirası verdik."],
        "overpay_en": ["Overpaid for fresh garden parsley."],
        "pass_tr": ["Maydanozsuz da olur."],
        "pass_en": ["Skipping the parsley sprigs."],
    },
    {
        "slug": "crisp-scallion-stalks",
        "name_tr": "Çıtır Taze Yeşil Soğan",
        "name_en": "Sliced Crisp Green Scallions",
        "desc_tr": "Verev doğranmış kıtır yeşil soğan halkaları ve taze beyaz sapları.",
        "desc_en": "Diagonal bias-cut crisp green-and-white fresh scallion rings and tender slender stalks.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 24,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.63,
        "real_size_cm": 8.0,
        "base_value": 69,
        "trap_score": 0,
        "synergy_tags": ["greens", "fresh", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Çıtır yeşil soğanlar dürüme keskin tazelik kattı!"],
        "win_en": ["Crisp sliced green scallions layered across the bed!"],
        "overpay_tr": ["İki dal yeşil soğana pazar tezgahını kapattık."],
        "overpay_en": ["Paid steep produce market rates for scallions."],
        "pass_tr": ["Soğan kokusu istemem."],
        "pass_en": ["Holding off on the scallions."],
    },
    {
        "slug": "curly-lollo-rosso-lettuce",
        "name_tr": "Mor Kıvırcık Lollo Rosso Marul",
        "name_en": "Curly Purple Lollo Rosso Lettuce",
        "desc_tr": "Uçları bordo-mor kıvrımlı, gevrek dokulu taze Lollo Rosso marul yaprakları.",
        "desc_en": "Two ruffled green-to-burgundy curly Lollo Rosso lettuce leaves with crisp texture.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 18,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.65,
        "real_size_cm": 8.4,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["greens", "fresh", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Kıvırcık mor Lollo Rosso yaprakları dürüme hacim verdi!"],
        "win_en": ["Ruffled purple Lollo Rosso lettuce layered for crunch!"],
        "overpay_tr": ["Gurme marul diye iki yaprağa servet döktük."],
        "overpay_en": ["Paid gourmet salad bar pricing for curly lettuce."],
        "pass_tr": ["Klasik göbek marul varken gerek yok."],
        "pass_en": ["Passing on the fancy purple lettuce."],
    },
    {
        "slug": "purple-basil-dill-sprigs",
        "name_tr": "Mor Reyhan & Taze Dereotu",
        "name_en": "Purple Reyhan Basil & Fresh Dill",
        "desc_tr": "Anadolu kokulu mor reyhan yaprakları ve incecik taze dereotu filizleri.",
        "desc_en": "Aromatic pairing of deep-violet Anatolian reyhan basil leaves and feathery bright-green fresh dill.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 20,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 7.8,
        "base_value": 71,
        "trap_score": 0,
        "synergy_tags": ["greens", "herb", "fresh"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Mor reyhan ve dereotu aromasıyla dürüm mest etti!"],
        "win_en": ["Fragrant purple reyhan basil and fresh dill tucked inside!"],
        "overpay_tr": ["Reyhan kokusuna parfüm fiyatı ödedik."],
        "overpay_en": ["Paid botanical apothecary prices for herbs."],
        "pass_tr": ["Dereotu bana uymaz."],
        "pass_en": ["Skipping the reyhan & dill bundle."],
    },
    {
        "slug": "pickled-chili-peppers-wrap",
        "name_tr": "Turşu Acı Süs Biberi",
        "name_en": "Pickled Whole Spicy Chili Peppers",
        "desc_tr": "Kıtır sarı-yeşil salamura Türk süs biberleri — her ısırıkta ekşi ve ateşli.",
        "desc_en": "Three glossy golden-yellow and green small pickled Turkish sweet-hot peppers.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 35,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.51,
        "real_size_cm": 5.8,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["spicy", "crunch", "tangy"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Acı süs biberleri dürüme tam sokak ruhu verdi!"],
        "win_en": ["Pickled Turkish chili peppers scattered into the wrap!"],
        "overpay_tr": ["Üç küçük bibere yangın fonu ayırdık."],
        "overpay_en": ["Overpaid for spicy pickled chili heat."],
        "pass_tr": ["Acısı fazla gelir, pas geçelim."],
        "pass_en": ["Too much bite — passing on the chilis."],
    },
    {
        "slug": "charred-kapya-pepper-strips",
        "name_tr": "Közlenmiş Kapya Biber Şeritleri",
        "name_en": "Charred Sweet Kapya Pepper Strips",
        "desc_tr": "Odun ateşinde közlenip soyulmuş, tatlı ve isli yakut kırmızı kapya biber şeritleri.",
        "desc_en": "Glossy blistered ruby-red wood-roasted kapya pepper ribbons with light smoky char.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 28,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.58,
        "real_size_cm": 6.8,
        "base_value": 73,
        "trap_score": 0,
        "synergy_tags": ["savory", "fresh", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Köz kapya biber şeritleri dürüme tatlı duman kattı!"],
        "win_en": ["Smoky charred kapya pepper strips layered inside!"],
        "overpay_tr": ["Közlenmiş bibere mangal ustası yevmiyesi ödedik."],
        "overpay_en": ["Steep bid for three roasted pepper strips."],
        "pass_tr": ["Köz biber olmadan da devam."],
        "pass_en": ["Passing on roasted kapya strips."],
    },
    {
        "slug": "jalapeno-pickle-rings",
        "name_tr": "Turşu Jalapeno Dilimleri",
        "name_en": "Pickled Jalapeño Rings",
        "desc_tr": "Salamura edilmiş, ekşi ve ateşli kıtır yeşil jalapeno biber halkaları.",
        "desc_en": "Brined tangy-hot green pickled jalapeño pepper rings adding sharp zesty heat.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 36,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.50,
        "real_size_cm": 5.8,
        "base_value": 76,
        "trap_score": 0,
        "synergy_tags": ["spicy", "tangy", "crunch"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Turşu jalapeno halkaları dürüme keskin bir ateş kattı!"],
        "win_en": ["Pickled jalapeño rings locked in for sharp tangy heat!"],
        "overpay_tr": ["İki halka jalapenoya Meksika uçak bileti ödedik."],
        "overpay_en": ["Paid imported spice prices for a handful of jalapeño rings."],
        "pass_tr": ["Acısı Urfa isotla yeter, jalapeno kalsın."],
        "pass_en": ["Passing on the jalapeño rings this round."],
    },
    {
        "slug": "sumac-lavash-crunch-chips",
        "name_tr": "Sumaklı Çıtır Lavaş Kıtırı",
        "name_en": "Sumac Crispy Lavash Chips",
        "desc_tr": "Zeytinyağı ve mayhoş sumakla fırınlanmış altın sarısı çıtır lavaş üçgenleri.",
        "desc_en": "Oven-crisped golden lavash triangles dusted with olive oil and tangy burgundy sumac.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 36,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.56,
        "real_size_cm": 6.8,
        "base_value": 78,
        "trap_score": 0,
        "synergy_tags": ["crunch", "tangy", "street"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Sumaklı çıtır lavaş kıtırları her ısırığa ses verdi!"],
        "win_en": ["Sumac crispy lavash chips scattered for authentic wrap crunch!"],
        "overpay_tr": ["Fırınlanmış üç parça lavaşa fırın kirası ödedik."],
        "overpay_en": ["Overpaid for crispy sumac-dusted lavash triangles."],
        "pass_tr": ["Dürüm zaten lavaşta, kıtırı eksik olsun."],
        "pass_en": ["Skipping the lavash crunch chips."],
    },
    {
        "slug": "thin-cucumber-ribbons",
        "name_tr": "İnce Salatalık Şeritleri",
        "name_en": "Crisp Thin Cucumber Ribbons",
        "desc_tr": "Taze, sulu ve çıtır ince kesilmiş körpe salatalık dilimleri ve şeritleri.",
        "desc_en": "Three paper-thin translucent pale-green crisp cucumber coins and curved ribbons.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 32,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.55,
        "real_size_cm": 6.4,
        "base_value": 64,
        "trap_score": 0,
        "synergy_tags": ["fresh", "crunch", "cool"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Serin ve çıtır salatalık şeritleri dürümü ferahlattı!"],
        "win_en": ["Crisp thin cucumber ribbons tucked cleanly inside!"],
        "overpay_tr": ["Üç dilim salatalığa spa bakımı parası ödedik."],
        "overpay_en": ["Paid spa prices for sliced cucumber ribbons."],
        "pass_tr": ["Turşu varken taze salatalık kalsın."],
        "pass_en": ["Skipping the cucumber ribbons."],
    },
    {
        "slug": "diced-pickled-beetroot",
        "name_tr": "Küp Pancar Turşusu",
        "name_en": "Diced Pickled Beetroot",
        "desc_tr": "Yakut kırmızısı şalgamlı salamura suyundan çıkmış küp doğranmış kıtır pancar turşusu.",
        "desc_en": "Deep ruby-magenta diced pickled beetroot cubes with crisp tangy earthy bite.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 32,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.52,
        "real_size_cm": 6.0,
        "base_value": 69,
        "trap_score": 0,
        "synergy_tags": ["tangy", "crunch", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Küp pancar turşuları dürüme yakut rengi ve ekşilik kattı!"],
        "win_en": ["Ruby diced pickled beetroot cubes scattered cleanly inside!"],
        "overpay_tr": ["İki küp pancara mücevher değerlemesi yaptırdık."],
        "overpay_en": ["Paid artisan cellar pricing for pickled beetroot cubes."],
        "pass_tr": ["Pancar turşusu tabakta kalsın."],
        "pass_en": ["Leaving the pickled beetroot behind."],
    },
    {
        "slug": "sumac-red-onion-ribbons",
        "name_tr": "Sumaklı Kırmızı Soğan Piyazı",
        "name_en": "Sumac-Tossed Red Onion Ribbons",
        "desc_tr": "İncecik kıyılıp koyu bordo sumakla ovulmuş çıtır kırmızı soğan piyazı.",
        "desc_en": "Crisp thinly sliced crescent red onion slivers dusted in deep burgundy sumac powder.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 30,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.58,
        "real_size_cm": 6.8,
        "base_value": 77,
        "trap_score": 0,
        "synergy_tags": ["tangy", "savory", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Sumaklı kırmızı soğan piyazı dürüme kebapçı dokunuşu kattı!"],
        "win_en": ["Sumac-dusted red onion ribbons scattered for tangy snap!"],
        "overpay_tr": ["Sumaklı soğana ocakbaşı hesabı ödedik."],
        "overpay_en": ["Steep bid for sumac-tossed onions."],
        "pass_tr": ["Çiğ soğan sevmem, kalsın."],
        "pass_en": ["Passing on sumac red onions."],
    },
    {
        "slug": "spicy-antep-ezme-spoonful",
        "name_tr": "Acılı Antep Ezmesi",
        "name_en": "Spicy Antep Tomato-Pepper Ezme",
        "desc_tr": "Zırhtan çekilmiş domates, acı biber, nar ekşisi ve maydanozlu bol lezzetli Antep ezmesi.",
        "desc_en": "Vibrant minced spicy Antep tomato-and-pepper ezme relish with fresh herbs and pomegranate glaze.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 24,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.52,
        "real_size_cm": 6.2,
        "base_value": 81,
        "trap_score": 0,
        "synergy_tags": ["spicy", "savory", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Zırh kıyması Antep ezmesi dürüme ocakbaşı imzası attı!"],
        "win_en": ["Spicy Antep tomato-pepper ezme layered boldly over the cigkofte!"],
        "overpay_tr": ["Bir kaşık ezmeye kebapçı masası hesabı ödedik."],
        "overpay_en": ["Paid full meze-platter rates for a spoonful of Antep ezme."],
        "pass_tr": ["Ezme meze tabağında kalsın."],
        "pass_en": ["Skipping the Antep ezme spoonful."],
    },
    {
        "slug": "crispy-fried-shallot-bits",
        "name_tr": "Çıtır Kızarmış Soğan Kıtırı",
        "name_en": "Crispy Golden Fried Shallots",
        "desc_tr": "Altın sarısı kızartılmış, karamelize aromalı çıtır arpacık soğan halkaları.",
        "desc_en": "Small cluster of golden-amber crunchy fried crispy shallot shards and rings.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 4,
        "max_rotation_deg": 42,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.54,
        "real_size_cm": 6.2,
        "base_value": 75,
        "trap_score": 0,
        "synergy_tags": ["crunch", "street", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Çıtır soğan kıtırları dürüme bağımlılık yapan doku verdi!"],
        "win_en": ["Crispy golden fried shallots scattered for savory crunch!"],
        "overpay_tr": ["Bir tutam soğan kıtırına altın tozu muamelesi yaptık."],
        "overpay_en": ["Paid gourmet burger topping rates for fried shallots."],
        "pass_tr": ["Kızarmış soğan bana göre değil."],
        "pass_en": ["Passing on the crispy shallots."],
    },
    {
        "slug": "buttered-sweetcorn-kernels",
        "name_tr": "Tereyağlı Tatlı Mısır Taneleri",
        "name_en": "Sweet Golden Corn Kernel Cluster",
        "desc_tr": "Sıcak tereyağında parlatılmış dolgun altın sarısı tatlı mısır taneleri.",
        "desc_en": "Loose small cluster of plump glossy bright-yellow roasted sweetcorn kernels.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 38,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.51,
        "real_size_cm": 5.8,
        "base_value": 62,
        "trap_score": 0,
        "synergy_tags": ["street", "crunch", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Sokak tarzı tatlı mısırlar dürümün içine serpildi!"],
        "win_en": ["Sweet golden corn kernels scattered street-style!"],
        "overpay_tr": ["Bir kaşık mısıra sinema kovası parası verdik."],
        "overpay_en": ["Paid movie-theater prices for a spoon of sweetcorn."],
        "pass_tr": ["Çiğköftede mısır aramam."],
        "pass_en": ["Skipping sweetcorn on this wrap."],
    },
    # --- Sheet 3 (Items 33-48) ---
    {
        "slug": "diced-shepherd-salad-mix",
        "name_tr": "İnce Kıyım Çoban Salata",
        "name_en": "Finely Diced Shepherd Salad",
        "desc_tr": "Küp doğranmış sulu domates, körpe salatalık, yeşil sivri biber ve taze maydanoz harmanı.",
        "desc_en": "Crisp finely diced Turkish shepherd salad mix of ripe tomatoes, cucumbers, green chilies, and parsley.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 26,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.54,
        "real_size_cm": 6.6,
        "base_value": 75,
        "trap_score": 0,
        "synergy_tags": ["fresh", "classic", "topping"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["İnce kıyım çoban salata dürüme bahar ferahlığı getirdi!"],
        "win_en": ["Finely diced shepherd salad tossed cleanly into the wrap!"],
        "overpay_tr": ["Bir kaşık çoban salataya yazlık restoran hesabı verdik."],
        "overpay_en": ["Steep bid for finely diced shepherd salad."],
        "pass_tr": ["Domates ve yeşilliği ayrı seçerim."],
        "pass_en": ["Passing on the diced shepherd salad."],
    },
    {
        "slug": "pickled-turnip-pink-slices",
        "name_tr": "Pembe Şalgam Turşusu Dilimleri",
        "name_en": "Pickled Pink Turnip Slices",
        "desc_tr": "Şalgam suyunda fermente edilmiş canlı fuşya-pembe kıtır turp dilimleri.",
        "desc_en": "Three vibrant magenta-pink brined pickled turnip half-moon slices.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 3,
        "max_rotation_deg": 34,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.52,
        "real_size_cm": 6.0,
        "base_value": 71,
        "trap_score": 0,
        "synergy_tags": ["tangy", "crunch", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Pembe şalgam turşusu dilimleri dürüme renk ve ekşilik kattı!"],
        "win_en": ["Vibrant pickled pink turnip slices layered for tangy crunch!"],
        "overpay_tr": ["Üç dilim pembe turşuya Adana bileti parası verdik."],
        "overpay_en": ["Overpaid for pickled pink turnip slices."],
        "pass_tr": ["Şalgamı içeriz, turşusu kalsın."],
        "pass_en": ["Passing on the pink turnip slices."],
    },
    {
        "slug": "roasted-isot-chili-flakes",
        "name_tr": "İri Yaprak Urfa İsot & Pul Biber",
        "name_en": "Coarse Urfa Isot & Chili Flake Scatter",
        "desc_tr": "Güneşte kurutulup zeytinyağıyla harmanlanmış koyu mor-siyah Urfa isot ve pul biber.",
        "desc_en": "Small tight pinch-scatter of glossy dark purple-black Urfa isot flakes and crimson chili seeds.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 4,
        "max_rotation_deg": 42,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.51,
        "real_size_cm": 5.8,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["spicy", "classic", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Hakiki Urfa isot pulları dürümün üstüne alev gibi serpildi!"],
        "win_en": ["Coarse Urfa isot & chili flakes scattered for deep smoky heat!"],
        "overpay_tr": ["Bir tutam isota baharat çarşısı parası verdik."],
        "overpay_en": ["Paid spice-bazaar rates for a pinch of Urfa isot."],
        "pass_tr": ["Bu kadar acı fazla gelir."],
        "pass_en": ["Skipping extra chili flakes."],
    },
    {
        "slug": "canned-pineapple-chunks-wrap",
        "name_tr": "Konserve Ananas Küpleri",
        "name_en": "Syrupy Canned Pineapple Chunks",
        "desc_tr": "Şekerli konserve şurubu damlayan parlak sarı tropikal ananas küpleri — çiğköftenin baş düşmanı!",
        "desc_en": "Wet glossy bright-yellow canned pineapple chunks dripping heavy sweet syrup over the wrap.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 28,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.57,
        "real_size_cm": 6.6,
        "base_value": 15,
        "trap_score": 86,
        "synergy_tags": ["trap", "sweet"],
        "anti_synergy_tags": ["classic", "savory", "spicy"],
        "slot_key": "wrap_trap",
        "win_tr": ["Çiğköftenin içine şuruplu ananas düştü — ustalar tezgahı terk etti!"],
        "win_en": ["Syrupy canned pineapple chunks landed in your cigkofte wrap — pure heresy!"],
        "overpay_tr": ["Hem dürüme ananas koydum hem üstüne para verdim!"],
        "overpay_en": ["Paid real money to sabotage a classic wrap with canned pineapple!"],
        "pass_tr": ["Pizzada bile tartışmalı, çiğköftede imkansız!"],
        "pass_en": ["Keep syrupy pineapple miles away from cigkofte!"],
    },
    {
        "slug": "fresh-lemon-juice-drizzle",
        "name_tr": "Taze Sıkılmış Limon Suyu Sosu",
        "name_en": "Fresh Squeezed Lemon Glaze",
        "desc_tr": "Lavaşın içine ince şeritler halinde gezdirilen taze sıkılmış parlak limon suyu.",
        "desc_en": "Bright citrusy fresh-squeezed lemon glaze drizzled cleanly across the wrap.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 80,
        "trap_score": 0,
        "synergy_tags": ["glaze", "fresh", "tangy"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_sauce",
        "drizzle_style": {
            "bodyColors": ["#e8d138", "#f7e768", "#bfa619"],
            "shadowRgba": "rgba(38, 32, 4, 0.28)",
            "highlightRgba": "rgba(255, 252, 224, 0.72)",
            "strokeWidthRatio": 0.008,
            "passes": 3.0,
            "bodyAlpha": 0.45,
        },
        "win_tr": ["Taze sıkılmış limon suyu dürümün üstüne ferahça gezdirildi!"],
        "win_en": ["Fresh-squeezed lemon glaze ribboned cleanly across the wrap!"],
        "overpay_tr": ["Bir şişe limon suyuna bahçe kirası verdik."],
        "overpay_en": ["Paid steep citrus rates for fresh lemon glaze."],
        "pass_tr": ["Limon dilimi yeter, sosa gerek yok."],
        "pass_en": ["Passing on extra lemon drizzle."],
    },
    {
        "slug": "garlic-strained-yogurt-drizzle",
        "name_tr": "Sarımsaklı Süzme Yoğurt Sosu",
        "name_en": "Garlic Strained Yogurt Sauce",
        "desc_tr": "İnce otlu, kremamsı sarımsaklı süzme yoğurt sosu — acıyı kadife gibi yumuşatır.",
        "desc_en": "Thick creamy white garlic strained yogurt herb sauce drizzled smoothly over the filling.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 75,
        "trap_score": 0,
        "synergy_tags": ["glaze", "cool", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_sauce",
        "drizzle_style": {
            "bodyColors": ["#f2efe4", "#ffffff", "#ded8c3"],
            "shadowRgba": "rgba(32, 28, 22, 0.28)",
            "highlightRgba": "rgba(255, 255, 255, 0.85)",
            "strokeWidthRatio": 0.009,
            "passes": 2.8,
            "bodyAlpha": 0.82,
        },
        "win_tr": ["Sarımsaklı süzme yoğurt sosu acının ateşini dengeledi!"],
        "win_en": ["Creamy garlic strained yogurt sauce drizzled over the wrap!"],
        "overpay_tr": ["Bir sosluk yoğurda mandıra hissesi ödedik."],
        "overpay_en": ["Paid artisan dairy prices for garlic yogurt sauce."],
        "pass_tr": ["Ayran içeriz, yoğurt sosu kalsın."],
        "pass_en": ["Skipping the yogurt drizzle."],
    },
    {
        "slug": "smoky-harissa-pepper-drizzle",
        "name_tr": "Köz Biberli Acı Harissa Sosu",
        "name_en": "Smoky Roasted Pepper Harissa",
        "desc_tr": "Közlenmiş kırmızı biber ve baharatlı koyu turuncu-kırmızı harissa sosu.",
        "desc_en": "Rich smoky roasted pepper harissa sauce ribboned cleanly across the cigkofte.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 77,
        "trap_score": 0,
        "synergy_tags": ["glaze", "spicy", "savory"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "wrap_sauce",
        "drizzle_style": {
            "bodyColors": ["#c4310c", "#eb4e1e", "#821c04"],
            "shadowRgba": "rgba(36, 8, 2, 0.34)",
            "highlightRgba": "rgba(255, 228, 206, 0.66)",
            "strokeWidthRatio": 0.0085,
            "passes": 3.2,
            "bodyAlpha": 0.72,
        },
        "win_tr": ["Köz biberli harissa sosu dürümü lezzet patlamasına çevirdi!"],
        "win_en": ["Smoky roasted pepper harissa glazed smoothly across the wrap!"],
        "overpay_tr": ["Harissa sosu için bütçeyi alevlendirdik."],
        "overpay_en": ["Overpaid for smoky harissa fire."],
        "pass_tr": ["Acı sos yeterince var zaten."],
        "pass_en": ["Passing on the harissa drizzle."],
    },
    {
        "slug": "tahini-lemon-glaze-drizzle",
        "name_tr": "Tahinli Limon Sosu",
        "name_en": "Silky Tahini-Lemon Glaze",
        "desc_tr": "Susam tahini ve taze limonla açılmış ipeksi altın krem sos.",
        "desc_en": "Silky golden-tan sesame tahini and lemon glaze drizzled across the fillings.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 79,
        "trap_score": 0,
        "synergy_tags": ["glaze", "classic", "tangy"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_sauce",
        "drizzle_style": {
            "bodyColors": ["#cfa96b", "#e3c58e", "#9e7b42"],
            "shadowRgba": "rgba(34, 24, 10, 0.30)",
            "highlightRgba": "rgba(255, 246, 224, 0.72)",
            "strokeWidthRatio": 0.0088,
            "passes": 3.0,
            "bodyAlpha": 0.78,
        },
        "win_tr": ["İpeksi tahin-limon sosu dürümün üstünde parladı!"],
        "win_en": ["Silky golden tahini-lemon glaze drizzled over the wrap!"],
        "overpay_tr": ["Susam yağı fiyatına tahin sosu aldık."],
        "overpay_en": ["Paid artisan sesame prices for tahini-lemon glaze."],
        "pass_tr": ["Tahin humusa kalsın."],
        "pass_en": ["Skipping the tahini glaze."],
    },
    {
        "slug": "mint-toothpaste-squeeze",
        "name_tr": "Naneli Diş Macunu Şeridi",
        "name_en": "Minty Striped Toothpaste Tube",
        "desc_tr": "Yanlışlıkla sos sanılıp dürümün üstüne şerit şerit sıkılan mentollü turkuaz diş macunu!",
        "desc_en": "Unbranded minty aqua-and-white striped toothpaste squeezed generously across a savory wrap.",
        "zone": "wrap_interior",
        "layer_band": "sauce",
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "medium",
        "physical_scale": 0.95,
        "real_size_cm": 13,
        "base_value": 11,
        "trap_score": 94,
        "synergy_tags": ["trap"],
        "anti_synergy_tags": ["classic", "savory", "glaze"],
        "slot_key": "wrap_trap",
        "drizzle_style": {
            "bodyColors": ["#17b8a6", "#3ae0ce", "#0c8577"],
            "secondaryBodyColors": ["#f4fbfa", "#ffffff", "#d8f0ed"],
            "shadowRgba": "rgba(6, 36, 32, 0.32)",
            "highlightRgba": "rgba(220, 255, 250, 0.78)",
            "secondaryHighlightRgba": "rgba(255, 255, 255, 0.88)",
            "strokeWidthRatio": 0.0095,
            "passes": 2.6,
            "bodyAlpha": 0.90,
        },
        "win_tr": ["Çiğköfteye naneli diş macunu sıktık — ferahlık seviyesi zehirli!"],
        "win_en": ["Minty striped toothpaste squeezed over cigkofte — maximum regret!"],
        "overpay_tr": ["Dürümü fırçaladık yetmedi, üstüne para ödedik!"],
        "overpay_en": ["Overpaid to mint-brush a poor cigkofte wrap!"],
        "pass_tr": ["Bunun yeri banyo dolabı, dürüm tezgahı değil!"],
        "pass_en": ["Keep toothpaste strictly in the bathroom cabinet!"],
    },
    {
        "slug": "spicy-adana-salgam-glass",
        "name_tr": "Acılı Adana Şalgam Suyu Bardağı",
        "name_en": "Spicy Purple Adana Salgam Glass",
        "desc_tr": "İçinde kıtır mor havuç tanesiyle buz gibi acılı hakiki Adana şalgam suyu bardağı.",
        "desc_en": "Faceted clear glass tumbler brimming with deep ruby-purple Adana salgam juice and purple carrot.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.00,
        "real_size_cm": 14,
        "base_value": 87,
        "trap_score": 0,
        "synergy_tags": ["drink", "spicy", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "counter_drink",
        "win_tr": ["Taneli acılı Adana şalgamı tezgaha indi — dürümün ruh ikizi!"],
        "win_en": ["Spicy purple Adana salgam with carrot stick lands beside the wrap!"],
        "overpay_tr": ["Bir bardak şalgama Adana uçak bileti parası verdik."],
        "overpay_en": ["Paid craft-cocktail money for street salgam."],
        "pass_tr": ["Ayran içerim, şalgama yer kalmadı."],
        "pass_en": ["Passing on the salgam glass."],
    },
    {
        "slug": "purslane-fresh-leaves",
        "name_tr": "Taze Semizotu Yaprakları",
        "name_en": "Fresh Purslane Leaves",
        "desc_tr": "Etli, serin ve hafif mayhoş taze bahçe semizotu filizleri ve yaprakları.",
        "desc_en": "Crisp succulent bright-green fresh garden purslane sprigs with tender stems.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 20,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 7.8,
        "base_value": 70,
        "trap_score": 0,
        "synergy_tags": ["greens", "fresh", "herb"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["Taze semizotu yaprakları acının üstüne serinlik serdi!"],
        "win_en": ["Fresh crisp purslane leaves tucked cleanly over the cigkofte!"],
        "overpay_tr": ["Bir tutam semizotuna organik çiftlik hissesi aldık."],
        "overpay_en": ["Paid organic farmer's market pricing for purslane leaves."],
        "pass_tr": ["Semizotu cacığa kalsın."],
        "pass_en": ["Skipping the purslane sprigs."],
    },
    {
        "slug": "chilled-churned-ayran-jug",
        "name_tr": "Buzlu Yayık Ayran Sürahisi",
        "name_en": "Chilled Earthenware Yayik Ayran Jug",
        "desc_tr": "Kırmızı toprak testide bol köpüklü, buz gibi geleneksel yayık ayran sürahisi.",
        "desc_en": "Rustic red-clay terracotta pitcher brimming with thick icy white frothy yayik ayran.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "tall",
        "physical_scale": 1.16,
        "real_size_cm": 18,
        "base_value": 89,
        "trap_score": 0,
        "synergy_tags": ["drink", "cool", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "counter_drink",
        "win_tr": ["Toprak testide buzlu yayık ayran sürahisi masayı serinletti!"],
        "win_en": ["Chilled terracotta yayik ayran jug anchors the counter!"],
        "overpay_tr": ["Sürahiyi çömlek ustasıyla birlikte aldık galiba."],
        "overpay_en": ["Paid fine-pottery prices for the ayran jug."],
        "pass_tr": ["Tek bardak ayran bana yeter."],
        "pass_en": ["Passing on the full ayran pitcher."],
    },
    {
        "slug": "crispy-french-fries-wrap",
        "name_tr": "Çıtır Patates Kızartması",
        "name_en": "Crispy Golden French Fries",
        "desc_tr": "Dışı altın çıtır, hafif pul biber serpilmiş sokak dürümü usulü taze patates kızartması.",
        "desc_en": "Crispy golden-brown hand-cut french fries lightly dusted with red chili flakes.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 28,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.58,
        "real_size_cm": 7.2,
        "base_value": 80,
        "trap_score": 0,
        "synergy_tags": ["crunch", "street", "savory"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Çıtır patates kızartması dürüme efsane sokak lezzeti kattı!"],
        "win_en": ["Crispy golden french fries tucked straight into the wrap!"],
        "overpay_tr": ["Bir tutam patatese Belçika bileti kestik."],
        "overpay_en": ["Paid gourmet steakhouse prices for wrap fries."],
        "pass_tr": ["Dürümde patates olmadan da doyarım."],
        "pass_en": ["Skipping french fries on this wrap."],
    },
    {
        "slug": "charred-green-sivri-peppers",
        "name_tr": "Közlenmiş Yeşil Sivri Biber",
        "name_en": "Charred Green Sivri Peppers",
        "desc_tr": "Izgarada hafif közlenip kabarcıklanmış, tatlı-acı yeşil Anadolu sivri biberleri.",
        "desc_en": "Blistered grill-charred bright-green Turkish sivri peppers bringing smoky heat.",
        "zone": "wrap_interior",
        "layer_band": "topping",
        "scatter_count": 2,
        "max_rotation_deg": 24,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.58,
        "real_size_cm": 7.4,
        "base_value": 74,
        "trap_score": 0,
        "synergy_tags": ["spicy", "savory", "classic"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_topping",
        "win_tr": ["Közlenmiş yeşil sivri biberler dürümün üstüne dumanlı lezzet serdi!"],
        "win_en": ["Charred green sivri peppers tucked cleanly along the wrap!"],
        "overpay_tr": ["Üç köz bibere ocakbaşı ustası bonusu verdik."],
        "overpay_en": ["Overpaid for blistered green sivri peppers."],
        "pass_tr": ["Köz biber dürümün dışında kalsın."],
        "pass_en": ["Passing on the charred sivri peppers."],
    },
    {
        "slug": "spiced-pickle-juice-cup",
        "name_tr": "Acılı Turşu Suyu Bardağı",
        "name_en": "Spiced Street Pickle Juice Cup",
        "desc_tr": "Üzerinde doğranmış biber turşusuyla iştah açan buz gibi acılı sokak turşu suyu.",
        "desc_en": "Clear ribbed street glass of glowing amber-pink spiced pickle brine with diced pepper garnish.",
        "zone": "counter_side",
        "layer_band": None,
        "scatter_count": 1,
        "max_rotation_deg": 0,
        "allow_flip_x": False,
        "height_class": "medium",
        "physical_scale": 0.94,
        "real_size_cm": 13,
        "base_value": 72,
        "trap_score": 0,
        "synergy_tags": ["drink", "tangy", "spicy"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "counter_drink",
        "win_tr": ["Eminönü usulü acılı turşu suyu tezgaha yakıştı!"],
        "win_en": ["Tangy spiced street pickle juice cup lands on the counter!"],
        "overpay_tr": ["Bir bardak turşu suyuna boğaz manzarası ödedik."],
        "overpay_en": ["Paid waterfront prices for spiced pickle brine."],
        "pass_tr": ["Ekşi içecek bana fazla gelir."],
        "pass_en": ["Skipping the pickle brine cup."],
    },
    {
        "slug": "shredded-white-cabbage-slaw",
        "name_tr": "İnce Kıyım Beyaz Lahana",
        "name_en": "Finely Shredded White Cabbage",
        "desc_tr": "İncecik kıyılmış, maydanoz benekli gevrek ve sulu taze beyaz lahana salatası.",
        "desc_en": "Crisp finely shredded pale-green white cabbage ribbons flecked with fresh parsley.",
        "zone": "wrap_interior",
        "layer_band": "core",
        "scatter_count": 2,
        "max_rotation_deg": 22,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 0.62,
        "real_size_cm": 7.8,
        "base_value": 68,
        "trap_score": 0,
        "synergy_tags": ["greens", "crunch", "fresh"],
        "anti_synergy_tags": ["trap"],
        "slot_key": "wrap_greens",
        "win_tr": ["İnce kıyım beyaz lahana dürümün çıtır yatağını kurdu!"],
        "win_en": ["Finely shredded white cabbage layered crisp inside the wrap!"],
        "overpay_tr": ["İki tutam lahanaya salata barı açtık."],
        "overpay_en": ["Paid steep produce rates for shredded cabbage."],
        "pass_tr": ["Göbek marul yeter, lahana kalsın."],
        "pass_en": ["Passing on the shredded white cabbage."],
    },
]


def _resolve_raw_image(stem: str) -> Path:
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        cand = RAW_DIR / f"{stem}{ext}"
        if cand.exists():
            return cand
    raise FileNotFoundError(f"Expected {RAW_DIR / stem}.{{png,jpg,jpeg,webp}}")


def strip_stray_components(image: Image.Image, min_ratio: float = 0.05) -> Image.Image:
    """Drop tiny disconnected alpha islands/droplets (< min_ratio of main cluster) and re-crop."""
    from collections import deque

    rgba = image.convert("RGBA")
    arr = np.array(rgba)
    mask = arr[:, :, 3] > 20
    h, w = mask.shape
    vis = np.zeros((h, w), dtype=bool)
    comps: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not vis[y, x]:
                q: deque[tuple[int, int]] = deque([(x, y)])
                vis[y, x] = True
                pts: list[tuple[int, int]] = []
                while q:
                    cx, cy = q.popleft()
                    pts.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and mask[ny, nx] and not vis[ny, nx]:
                            vis[ny, nx] = True
                            q.append((nx, ny))
                comps.append(pts)
    if not comps:
        return rgba
    largest = max(len(c) for c in comps)
    threshold = max(25, int(largest * min_ratio))
    keep = np.zeros((h, w), dtype=bool)
    for comp in comps:
        if len(comp) >= threshold:
            for px_i, py_i in comp:
                keep[py_i, px_i] = True
    # Preserve anti-aliased fringe pixels adjacent to kept components
    keep_dilated = keep.copy()
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
        keep_dilated |= np.roll(np.roll(keep, dy, axis=0), dx, axis=1)
    arr[~keep_dilated] = (0, 0, 0, 0)
    return crop_alpha_bounds(Image.fromarray(arr, mode="RGBA"))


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
                    weight = (a / 255.0) * (
                        (y - bottom_band_start + 1) / max(1, h - bottom_band_start)
                    )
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
    for y in range(int(h * 0.34), int(h * 0.84), 4):
        for x in range(int(w * 0.12), int(w * 0.90), 4):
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
        max(12, round(dark[0] * 0.38)),
        max(10, round(dark[1] * 0.35)),
        max(8, round(dark[2] * 0.32)),
    )
    return {
        "ambientRgb": list(amb),
        "shadowRgb": list(shadow),
        "meanLuminance": round(sum(s[3] for s in samples) / max(1, n) / 255.0, 3),
    }


def render_dark_audit(items_dir: Path, slugs: list[str], out_png: Path, cols: int = 4) -> None:
    cell = 220
    pad = 16
    rows = max(1, (len(slugs) + cols - 1) // cols)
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
    active_ids_sql = ", ".join(
        _sql_quote(f"{THEME_SLUG}-{item['slug']}") for item in ITEMS_SPEC
    )
    lines: list[str] = [
        "-- Idempotent D1 seed for cigkofte-durum layered 2.5D scene (48 items, R2-backed)",
        "INSERT INTO themes (id, slug, title_tr, title_en, desc_tr, desc_en, layout_mode, aspect_ratio, bg_r2_key, is_active, created_at) "
        f"VALUES ({_sql_quote(THEME_ID)}, {_sql_quote(THEME_SLUG)}, "
        f"{_sql_quote('Efsane Çiğköfte Dürüm')}, {_sql_quote('Legendary Cigkofte Wrap')}, "
        f"{_sql_quote('Sıcak lavaşın üstüne klasik el yoğurması çiğköfte zaten sürülmüş durumda! Sen göbek marul, havuç, cevizli muhammara, domates, turp, turşu, cips, nar ekşisi ve soğuk içeceklerle efsane dürümü tamamla; çikolata, diş macunu ve bütün çiğ soğan tuzaklarından kaç.')}, "
        f"{_sql_quote('Classic hand-kneaded cigkofte is already smeared across the warm lavash base! Bid on crisp lettuce, grated carrots, walnut muhammara, tomatoes, radish, pickles, crunchy chips, pomegranate glaze, and cold drinks to craft the ultimate wrap while dodging party traps.')}, "
        f"'scene_slots', '16:9', {_sql_quote(BG_KEY)}, 1, 1700000003000) "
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
        col = idx % 8
        row = idx // 8
        scene_x = round(5.0 + col * 11.5, 1)
        scene_y = round(26.0 + row * 12.0, 1)
        scene_w = 11.0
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


def synthesize_cigkofte_spread(src_webp: Path, out_webp: Path, seed: int) -> None:
    """Build a chunky, hand-pressed & smeared cigkofte bed from real 3D DSLR cutout mounds."""
    src_img = Image.open(src_webp).convert("RGBA")
    arr = np.array(src_img)
    alpha_mask = arr[:, :, 3] >= 245
    # Erode 4px inward to strip any neutral gray BiRefNet fringe or bright rim reflections
    for _ in range(4):
        alpha_mask = (
            alpha_mask
            & np.roll(alpha_mask, 1, axis=0)
            & np.roll(alpha_mask, -1, axis=0)
            & np.roll(alpha_mask, 1, axis=1)
            & np.roll(alpha_mask, -1, axis=1)
        )

    # Extract connected components (the two individual DSLR pressed cigkofte mounds)
    from collections import deque

    sh, sw = alpha_mask.shape
    visited = np.zeros((sh, sw), dtype=bool)
    mound_crops: list[Image.Image] = []
    for y in range(sh):
        for x in range(sw):
            if alpha_mask[y, x] and not visited[y, x]:
                q: deque[tuple[int, int]] = deque([(x, y)])
                visited[y, x] = True
                pts: list[tuple[int, int]] = []
                min_x, max_x, min_y, max_y = x, x, y, y
                while q:
                    cx, cy = q.popleft()
                    pts.append((cx, cy))
                    if cx < min_x:
                        min_x = cx
                    if cx > max_x:
                        max_x = cx
                    if cy < min_y:
                        min_y = cy
                    if cy > max_y:
                        max_y = cy
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < sw and 0 <= ny < sh and alpha_mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((nx, ny))
                if len(pts) >= 350:
                    ch_c = max_y - min_y + 1
                    cw_c = max_x - min_x + 1
                    comp_mask_local = np.zeros((ch_c, cw_c), dtype=bool)
                    comp_rgb = np.zeros((ch_c, cw_c, 3), dtype=np.uint8)
                    fg_pixels = np.array([arr[py_i, px_i, :3] for px_i, py_i in pts], dtype=np.uint8)
                    fill_rgb = np.median(fg_pixels, axis=0).astype(np.uint8)
                    comp_rgb[:, :] = fill_rgb
                    for px_i, py_i in pts:
                        comp_mask_local[py_i - min_y, px_i - min_x] = True
                        comp_rgb[py_i - min_y, px_i - min_x] = arr[py_i, px_i, :3]
                    comp_rgba = np.dstack([comp_rgb, comp_mask_local.astype(np.uint8) * 255])
                    # Rotate RGB and alpha cleanly without black/gray halo bleeding
                    rgb_rot = Image.fromarray(comp_rgb, mode="RGB").rotate(
                        -38, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=tuple(int(v) for v in fill_rgb)
                    )
                    a_rot = Image.fromarray(comp_rgba[:, :, 3], mode="L").rotate(
                        -38, resample=Image.Resampling.BILINEAR, expand=True, fillcolor=0
                    )
                    comp_img = Image.merge("RGBA", (*rgb_rot.split(), a_rot))
                    comp_img = crop_alpha_bounds(comp_img)
                    # Flatten moderately vertically to keep chunky hand-smeared thickness
                    mw = max(48, int(comp_img.width * 1.14))
                    mh = max(36, int(comp_img.height * 0.86))
                    comp_img = comp_img.resize((mw, mh), Image.Resampling.LANCZOS)
                    mound_crops.append(comp_img)

    if not mound_crops:
        mound_crops.append(src_img)

    # Extract interior opaque texture chunks for bridging smeared seams
    eroded = alpha_mask.copy()
    for dy, dx in ((-4, 0), (4, 0), (0, -4), (0, 4)):
        eroded &= np.roll(np.roll(alpha_mask, dy, axis=0), dx, axis=1)
    patch_sz = 46
    half_p = patch_sz // 2
    bridge_patches: list[np.ndarray] = []
    for y in range(half_p, sh - half_p, 8):
        for x in range(half_p, sw - half_p, 8):
            if np.all(eroded[y - half_p : y + half_p, x - half_p : x + half_p]):
                bridge_patches.append(arr[y - half_p : y + half_p, x - half_p : x + half_p, :3])

    rng = np.random.default_rng(seed)
    out_w, out_h = 520, 240
    canvas_rgb = np.zeros((out_h, out_w, 3), dtype=np.float32)
    canvas_w = np.zeros((out_h, out_w, 1), dtype=np.float32)

    def blend_piece(piece_rgba: np.ndarray, cx: int, cy: int, weight_scale: float = 1.0) -> None:
        ph, pw = piece_rgba.shape[:2]
        a_norm = piece_rgba[:, :, 3:4].astype(np.float32) / 255.0
        # Soft feather near outer edge so overlapping mounds fuse cleanly without dark cutout lines
        yy_p, xx_p = np.mgrid[0:ph, 0:pw].astype(np.float32)
        radial = np.hypot((xx_p - pw * 0.5) / max(1.0, pw * 0.52), (yy_p - ph * 0.5) / max(1.0, ph * 0.52))
        feather = np.clip((1.05 - radial) / 0.42, 0.0, 1.0)[:, :, None]
        w = a_norm * (feather ** 1.3) * weight_scale
        x0, y0 = cx - pw // 2, cy - ph // 2
        dx0, dy0 = max(0, x0), max(0, y0)
        dx1, dy1 = min(out_w, x0 + pw), min(out_h, y0 + ph)
        if dx1 <= dx0 or dy1 <= dy0:
            return
        sx0, sy0 = dx0 - x0, dy0 - y0
        sx1, sy1 = sx0 + (dx1 - dx0), sy0 + (dy1 - dy0)
        ws = w[sy0:sy1, sx0:sx1]
        canvas_rgb[dy0:dy1, dx0:dx1] += piece_rgba[sy0:sy1, sx0:sx1, :3].astype(np.float32) * ws
        canvas_w[dy0:dy1, dx0:dx1] += ws

    # 1. Lay 10 overlapping flattened DSLR pressed cigkofte mounds in a thick double-staggered smear
    placements = [
        (0.23, 0.44, 0.96, -7),
        (0.28, 0.59, 0.98, 6),
        (0.37, 0.39, 1.06, 4),
        (0.42, 0.61, 1.08, -5),
        (0.50, 0.41, 1.10, -3),
        (0.56, 0.60, 1.08, 6),
        (0.65, 0.40, 1.04, -6),
        (0.70, 0.58, 1.02, 5),
        (0.77, 0.50, 0.94, 8),
        (0.49, 0.50, 1.14, 2),
    ]
    for idx, (fx, fy, sc, rot) in enumerate(placements):
        base = mound_crops[idx % len(mound_crops)].copy()
        if idx % 2 == 1:
            base = base.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        base = base.rotate(rot + float(rng.uniform(-4, 4)), resample=Image.Resampling.BICUBIC, expand=True)
        nw = max(40, int(base.width * sc))
        nh = max(32, int(base.height * sc))
        base = base.resize((nw, nh), Image.Resampling.LANCZOS)
        blend_piece(np.array(base), int(out_w * fx), int(out_h * fy), weight_scale=1.0)

    # 2. Stamp 7 palm-smear interior texture bridges along upper and lower center seams
    if bridge_patches:
        py_g, px_g = np.mgrid[0:patch_sz, 0:patch_sz].astype(np.float32)
        pr = np.hypot((px_g - half_p) / half_p, (py_g - half_p) / half_p)
        p_alpha = np.clip(0.5 * (1.0 + np.cos(np.pi * np.clip(pr, 0.0, 1.0))), 0.0, 1.0) * 255.0
        for cx_f, cy_f in (
            (0.26, 0.50),
            (0.38, 0.46),
            (0.44, 0.55),
            (0.52, 0.48),
            (0.60, 0.54),
            (0.68, 0.47),
            (0.76, 0.51),
        ):
            patch_rgb = bridge_patches[int(rng.integers(0, len(bridge_patches)))].copy()
            if rng.random() < 0.5:
                patch_rgb = np.flip(patch_rgb, axis=1)
            patch_rgba = np.dstack([patch_rgb, p_alpha.astype(np.uint8)])
            p_img = Image.fromarray(patch_rgba, mode="RGBA").resize((96, 74), Image.Resampling.LANCZOS)
            blend_piece(np.array(p_img), int(out_w * cx_f), int(out_h * (cy_f + rng.uniform(-0.03, 0.03))), weight_scale=0.88)

    rgb_merged = canvas_rgb / np.maximum(canvas_w, 1e-4)

    # 3. Sculpt organic crumbly smeared paste contour + directional 3D thickness & ridge highlights
    yy, xx = np.mgrid[0:out_h, 0:out_w].astype(np.float32)
    nx = (xx - out_w * 0.5) / (out_w * 0.45)
    ny = (yy - out_h * 0.5) / (out_h * 0.41)
    theta = np.arctan2(ny, nx)
    r = np.hypot(nx, ny)
    p1, p2, p3 = rng.uniform(0, np.pi * 2, size=3)
    lobes = 0.08 * np.cos(2.0 * theta + p1) + 0.06 * np.sin(3.0 * theta + p2) + 0.04 * np.cos(6.0 * theta + p3)
    crumb = rng.normal(0.0, 0.032, (out_h, out_w)).astype(np.float32)
    eff_r = r - lobes - crumb

    # Crisp halo-free alpha cutoff below w < 0.45 with tight crumbly smeared edge
    w_norm = canvas_w[:, :, 0]
    mound_alpha = np.clip((w_norm - 0.45) / 0.22, 0.0, 1.0)
    mask_alpha = np.clip((1.01 - eff_r) / 0.06, 0.0, 1.0)
    final_alpha = mound_alpha * mask_alpha
    final_alpha = np.where(final_alpha < 0.25, 0.0, np.clip(final_alpha, 0.0, 1.0))

    # Preserve rich 3D DSLR shading while adding subtle raised thickness edge (darker bottom-right lip)
    ridge = 0.45 * np.sin((nx * 3.1 + ny * 1.8) * np.pi + 0.5 * np.sin(nx * 4.0 + p1))
    thick_edge = np.clip(ny * 0.14 + nx * 0.06, -0.06, 0.14) * np.clip(eff_r, 0.0, 1.0)
    shade = np.clip(1.02 + 0.06 * ridge - thick_edge, 0.84, 1.12)

    final_rgb = np.clip(rgb_merged * shade[:, :, None], 0.0, 255.0).astype(np.uint8)
    final_a_u8 = np.clip(final_alpha * 255.0, 0.0, 255.0).astype(np.uint8)
    rgba = np.dstack([final_rgb, final_a_u8])

    out_img = crop_alpha_bounds(Image.fromarray(rgba, mode="RGBA"))
    out_webp.parent.mkdir(parents=True, exist_ok=True)
    out_webp.write_bytes(encode_webp_under_limit(out_img, max_bytes=60_000))


def extract_lavash_boundary_polygon(
    bg_webp: Path,
    debug_out: Path,
    num_vertices: int = 20,
    inset_ratio: float = 0.05,
) -> tuple[list[dict[str, float]], dict[str, dict[str, float]]]:
    """Extract real flatbread lavash contour from bg.webp with inward margin and debug overlay."""
    from collections import deque
    from PIL import ImageDraw, ImageFilter

    img = Image.open(bg_webp).convert("RGB")
    sw, sh = 384, 216
    small_rgb = img.resize((sw, sh), Image.Resampling.BILINEAR)
    rgb_arr = np.array(small_rgb, dtype=np.float32)
    small_gray = small_rgb.convert("L")
    gray_arr = np.array(small_gray, dtype=np.float32)
    blur_arr = np.array(small_gray.filter(ImageFilter.GaussianBlur(4)), dtype=np.float32)
    blur_lum_arr = np.array(small_gray.filter(ImageFilter.GaussianBlur(5)), dtype=np.float32)
    high_pass = np.clip(np.abs(gray_arr - blur_arr) * 4.0, 0.0, 255.0).astype(np.uint8)
    tex_energy = np.array(Image.fromarray(high_pass, mode="L").filter(ImageFilter.BoxBlur(4)), dtype=np.float32)

    # Restrict analysis inside central tabletop/kraft zone around the flatbread
    x0_roi, x1_roi = int(sw * 0.25), int(sw * 0.75)
    y0_roi, y1_roi = int(sh * 0.24), int(sh * 0.76)
    roi_tex = tex_energy[y0_roi:y1_roi, x0_roi:x1_roi]
    roi_blur_lum = blur_lum_arr[y0_roi:y1_roi, x0_roi:x1_roi]
    roi_rg = rgb_arr[y0_roi:y1_roi, x0_roi:x1_roi, 0] - rgb_arr[y0_roi:y1_roi, x0_roi:x1_roi, 1]

    # Lavash rim (high blister/char texture + bright crust) + inner cigkofte smear (high texture + rich red-brown)
    lavash_raw = ((roi_tex >= 58.0) & ((roi_blur_lum >= 152.0) | (roi_rg >= 28.0))).astype(np.uint8) * 255

    # Small open removes stray paper edge lines; close seals dark char blisters inside crust
    mask_img = Image.fromarray(lavash_raw, mode="L")
    mask_img = mask_img.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(5))
    mask = np.array(mask_img) >= 128

    # Exterior flood-fill from ROI perimeter pixels on ~mask so enclosed dark cigkofte interior holes are filled
    rh, rw = mask.shape
    exterior = np.zeros_like(mask, dtype=bool)
    ext_q: deque[tuple[int, int]] = deque()
    for xx in range(rw):
        for yy in (0, rh - 1):
            if not mask[yy, xx] and not exterior[yy, xx]:
                exterior[yy, xx] = True
                ext_q.append((xx, yy))
    for yy in range(rh):
        for xx in (0, rw - 1):
            if not mask[yy, xx] and not exterior[yy, xx]:
                exterior[yy, xx] = True
                ext_q.append((xx, yy))
    while ext_q:
        cx_i, cy_i = ext_q.popleft()
        for nx_i, ny_i in (
            (cx_i - 1, cy_i),
            (cx_i + 1, cy_i),
            (cx_i, cy_i - 1),
            (cx_i, cy_i + 1),
        ):
            if 0 <= nx_i < rw and 0 <= ny_i < rh and not mask[ny_i, nx_i] and not exterior[ny_i, nx_i]:
                exterior[ny_i, nx_i] = True
                ext_q.append((nx_i, ny_i))
    mask = ~exterior

    # Select largest connected component closest to lavash visual center (~0.50, 0.50)
    seed_y = int(rh * 0.48)
    seed_x = int(rw * 0.50)
    visited = np.zeros_like(mask, dtype=bool)
    best_pts: list[tuple[int, int]] = []
    best_score = -1.0
    for yy in range(rh):
        for xx in range(rw):
            if mask[yy, xx] and not visited[yy, xx]:
                q: deque[tuple[int, int]] = deque([(xx, yy)])
                visited[yy, xx] = True
                pts: list[tuple[int, int]] = []
                while q:
                    cx_i, cy_i = q.popleft()
                    pts.append((cx_i, cy_i))
                    for nx_i, ny_i in (
                        (cx_i - 1, cy_i),
                        (cx_i + 1, cy_i),
                        (cx_i, cy_i - 1),
                        (cx_i, cy_i + 1),
                    ):
                        if 0 <= nx_i < rw and 0 <= ny_i < rh and mask[ny_i, nx_i] and not visited[ny_i, nx_i]:
                            visited[ny_i, nx_i] = True
                            q.append((nx_i, ny_i))
                if len(pts) < 200:
                    continue
                xs_c = [p[0] for p in pts]
                ys_c = [p[1] for p in pts]
                mx_c = sum(xs_c) / len(xs_c)
                my_c = sum(ys_c) / len(ys_c)
                center_dist = np.hypot(mx_c - seed_x, my_c - seed_y)
                score = len(pts) / (1.0 + 0.04 * center_dist)
                if score > best_score:
                    best_score = score
                    best_pts = pts

    if not best_pts:
        raise RuntimeError("Failed to segment lavash contour from bg.webp")

    comp_mask = np.zeros((rh, rw), dtype=bool)
    for px_i, py_i in best_pts:
        comp_mask[py_i, px_i] = True

    # Polar ray sampling around component centroid + smooth circular moving average + inset
    ys_k, xs_k = np.where(comp_mask)
    cy_roi = float(np.mean(ys_k))
    cx_roi = float(np.mean(xs_k))
    dx = xs_k.astype(np.float32) - cx_roi
    dy = ys_k.astype(np.float32) - cy_roi
    angles = np.arctan2(dy, dx)
    radii = np.hypot(dx, dy)

    sector_r = np.zeros(num_vertices, dtype=np.float32)
    step_ang = (2.0 * np.pi) / num_vertices
    for k in range(num_vertices):
        ang_c = -np.pi + (k + 0.5) * step_ang
        diff = np.abs(np.arctan2(np.sin(angles - ang_c), np.cos(angles - ang_c)))
        in_sector = radii[diff <= step_ang * 0.75]
        sector_r[k] = float(np.percentile(in_sector, 90)) if in_sector.size > 0 else float(np.median(radii))

    # Gentle circular smoothing and inward folding margin
    smoothed = np.empty_like(sector_r)
    for k in range(num_vertices):
        smoothed[k] = (
            0.25 * sector_r[(k - 1) % num_vertices]
            + 0.50 * sector_r[k]
            + 0.25 * sector_r[(k + 1) % num_vertices]
        ) * (1.0 - inset_ratio)

    polygon: list[dict[str, float]] = []
    for k in range(num_vertices):
        ang_c = -np.pi + (k + 0.5) * step_ang
        vx = (x0_roi + cx_roi + np.cos(ang_c) * smoothed[k]) / sw
        vy = (y0_roi + cy_roi + np.sin(ang_c) * smoothed[k]) / sh
        polygon.append({"x": round(float(vx), 4), "y": round(float(vy), 4)})

    min_x = round(min(p["x"] for p in polygon), 4)
    max_x = round(max(p["x"] for p in polygon), 4)
    min_y = round(min(p["y"] for p in polygon), 4)
    max_y = round(max(p["y"] for p in polygon), 4)
    wrap_quad = {
        "topLeft": {"x": min_x, "y": min_y},
        "topRight": {"x": max_x, "y": min_y},
        "bottomRight": {"x": max_x, "y": max_y},
        "bottomLeft": {"x": min_x, "y": max_y},
    }

    # Write visual zone debug image for manual inspection
    dbg = img.copy()
    draw = ImageDraw.Draw(dbg)
    dw, dh = dbg.size
    box_pts = [
        (min_x * dw, min_y * dh),
        (max_x * dw, min_y * dh),
        (max_x * dw, max_y * dh),
        (min_x * dw, max_y * dh),
    ]
    draw.polygon(box_pts, outline=(56, 189, 248), width=3)
    poly_px = [(p["x"] * dw, p["y"] * dh) for p in polygon]
    draw.polygon(poly_px, outline=(34, 197, 94), width=4)
    for px_f, py_f in poly_px:
        draw.ellipse((px_f - 4, py_f - 4, px_f + 4, py_f + 4), fill=(250, 204, 21))
    cx_px = (x0_roi + cx_roi) / sw * dw
    cy_px = (y0_roi + cy_roi) / sh * dh
    draw.line((cx_px - 12, cy_px, cx_px + 12, cy_px), fill=(244, 63, 94), width=3)
    draw.line((cx_px, cy_px - 12, cx_px, cy_px + 12), fill=(244, 63, 94), width=3)
    debug_out.parent.mkdir(parents=True, exist_ok=True)
    dbg.save(debug_out, format="PNG")

    return polygon, wrap_quad


def render_spreads_dark_audit(items_dir: Path, spread_slugs: list[str], out_png: Path) -> None:
    cell_w, cell_h = 560, 260
    pad = 20
    canvas = Image.new("RGB", (cell_w, cell_h * len(spread_slugs)), (20, 24, 33))
    for idx, slug in enumerate(spread_slugs):
        im = Image.open(items_dir / f"{slug}.webp").convert("RGBA")
        im.thumbnail((cell_w - pad * 2, cell_h - pad * 2), Image.Resampling.LANCZOS)
        ox = (cell_w - im.width) // 2
        oy = idx * cell_h + (cell_h - im.height) // 2
        canvas.paste(im, (ox, oy), im)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_png, format="PNG")


def write_ts_config(
    out_ts: Path,
    ambient: dict[str, object],
    item_metas: dict[str, dict[str, float | int]],
    wrap_quad: dict[str, dict[str, float]],
    boundary_polygon: list[dict[str, float]],
) -> None:
    items_block: list[str] = []
    for item in ITEMS_SPEC:
        slug = item["slug"]
        g = item_metas[slug]
        extra_lines: list[str] = []
        if item["layer_band"] is not None:
            extra_lines.append(f'      layerBand: "{item["layer_band"]}",')
        if item["scatter_count"] != 1 or item["layer_band"] is not None:
            extra_lines.append(f'      scatterCount: {item["scatter_count"]},')
        if item["max_rotation_deg"] != 0:
            extra_lines.append(f'      maxRotationDeg: {item["max_rotation_deg"]},')
        if item["allow_flip_x"]:
            extra_lines.append("      allowFlipX: true,")
        if "scene_r2_key" in item:
            extra_lines.append(f'      sceneR2Key: "{item["scene_r2_key"]}",')
        if "drizzle_style" in item:
            ds = item["drizzle_style"]
            ds_parts = [
                f'        bodyColors: {json.dumps(ds["bodyColors"])},',
            ]
            if "secondaryBodyColors" in ds:
                ds_parts.append(
                    f'        secondaryBodyColors: {json.dumps(ds["secondaryBodyColors"])},'
                )
            ds_parts.append(f'        shadowRgba: {json.dumps(ds["shadowRgba"])},')
            ds_parts.append(f'        highlightRgba: {json.dumps(ds["highlightRgba"])},')
            if "secondaryHighlightRgba" in ds:
                ds_parts.append(
                    f'        secondaryHighlightRgba: {json.dumps(ds["secondaryHighlightRgba"])},'
                )
            ds_parts.append(f'        strokeWidthRatio: {ds["strokeWidthRatio"]},')
            ds_parts.append(f'        passes: {ds["passes"]},')
            if "bodyAlpha" in ds:
                ds_parts.append(f'        bodyAlpha: {ds["bodyAlpha"]},')
            extra_lines.append("      drizzleStyle: {\n" + "\n".join(ds_parts) + "\n      },")

        extra_str = ("\n" + "\n".join(extra_lines)) if extra_lines else ""
        items_block.append(
            f"""    "{slug}": {{
      slug: "{slug}",
      name: {{ tr: {json.dumps(item["name_tr"], ensure_ascii=False)}, en: {json.dumps(item["name_en"], ensure_ascii=False)} }},
      zone: "{item["zone"]}",
      heightClass: "{item["height_class"]}",
      physicalScale: {item["physical_scale"]:.2f},
      realSizeCm: {item["real_size_cm"]},
      synergyTags: {json.dumps(item["synergy_tags"])},
      r2Key: "themes/cigkofte-durum/items/{slug}.webp",
      naturalWidth: {g["naturalWidth"]},
      naturalHeight: {g["naturalHeight"]},
      aspectRatio: {g["aspectRatio"]},
      baselineY: {g["baselineY"]},
      footprintWidthRatio: {g["footprintWidthRatio"]},{extra_str}
    }}"""
        )

    content = f"""// Auto-generated by tools/pipeline/scripts/build_exp_cigkofte.py
import type {{ PerspectiveSurface }} from "@overbid/game-core";
import type {{ LiveSceneThemeConfig }} from "./types.js";

const WRAP_SURFACE: PerspectiveSurface = {{
  layoutMode: "layered_stack",
  tableQuad: {{
    topLeft: {{ x: {wrap_quad["topLeft"]["x"]}, y: {wrap_quad["topLeft"]["y"]} }},
    topRight: {{ x: {wrap_quad["topRight"]["x"]}, y: {wrap_quad["topRight"]["y"]} }},
    bottomRight: {{ x: {wrap_quad["bottomRight"]["x"]}, y: {wrap_quad["bottomRight"]["y"]} }},
    bottomLeft: {{ x: {wrap_quad["bottomLeft"]["x"]}, y: {wrap_quad["bottomLeft"]["y"]} }},
  }},
  boundaryPolygon: {json.dumps(boundary_polygon)},
  farScale: 0.94,
  nearScale: 1.04,
  baseItemWidthRatio: 0.175,
  referenceSizeCm: 14,
}};

const COUNTER_SURFACE: PerspectiveSurface = {{
  layoutMode: "scatter",
  tableQuad: {{
    topLeft: {{ x: {COUNTER_QUAD["topLeft"]["x"]}, y: {COUNTER_QUAD["topLeft"]["y"]} }},
    topRight: {{ x: {COUNTER_QUAD["topRight"]["x"]}, y: {COUNTER_QUAD["topRight"]["y"]} }},
    bottomRight: {{ x: {COUNTER_QUAD["bottomRight"]["x"]}, y: {COUNTER_QUAD["bottomRight"]["y"]} }},
    bottomLeft: {{ x: {COUNTER_QUAD["bottomLeft"]["x"]}, y: {COUNTER_QUAD["bottomLeft"]["y"]} }},
  }},
  farScale: 0.9,
  nearScale: 1.02,
  baseItemWidthRatio: 0.118,
  referenceSizeCm: 14,
}};

export const CIGKOFTE_DURUM_CONFIG: LiveSceneThemeConfig = {{
  themeSlug: "{THEME_SLUG}",
  bgKey: "{BG_KEY}",
  surface: WRAP_SURFACE,
  defaultZone: "wrap_interior",
  zones: {{
    wrap_interior: WRAP_SURFACE,
    counter_side: COUNTER_SURFACE,
  }},
  ambient: {{
    ambientRgb: [{ambient["ambientRgb"][0]}, {ambient["ambientRgb"][1]}, {ambient["ambientRgb"][2]}],
    shadowRgb: [{ambient["shadowRgb"][0]}, {ambient["shadowRgb"][1]}, {ambient["shadowRgb"][2]}],
    meanLuminance: {ambient["meanLuminance"]},
  }},
  defaultStyle: {{
    shadowOpacity: 0.48,
    shadowSkewX: 0.42,
    shadowScaleY: 0.22,
    shadowBlurPx: 4,
    contactAoOpacity: 0.65,
    warmTintAlpha: 0.1,
    brightness: 1.0,
    contrast: 1.02,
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


def _slice_duo_spreads(spreads_raw: Path, items_dir: Path) -> list[str]:
    sheet = Image.open(spreads_raw).convert("RGBA")
    w, h = sheet.size
    half_h = h // 2
    pad_x = max(4, int(w * 0.02))
    pad_y = max(4, int(half_h * 0.02))
    targets = [
        ("walnut-adiyaman-cigkofte-spread", (pad_x, pad_y, w - pad_x, half_h - pad_y)),
        (
            "double-lavash-smoky-cigkofte-spread",
            (pad_x, half_h + pad_y, w - pad_x, h - pad_y),
        ),
    ]
    out_slugs: list[str] = []
    for spread_slug, box in targets:
        cell = sheet.crop(box)
        cut = remove_background(cell, use_rembg=True, alpha_matting=True)
        cropped = crop_alpha_bounds(cut)
        webp_bytes = encode_webp_under_limit(
            cropped,
            max_bytes=MAX_ITEM_WEBP_BYTES,
            max_dim=465,
        )
        (items_dir / f"{spread_slug}.webp").write_bytes(webp_bytes)
        out_slugs.append(spread_slug)
        print(f"SLICED SPREAD {spread_slug} ({cropped.width}x{cropped.height} -> {len(webp_bytes)}B)")
    return out_slugs


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--rescue",
        default=",".join(sorted(DEFAULT_RESCUE_SLUGS)),
        help="Comma-separated item slugs to re-cut with thin-object rescue",
    )
    parser.add_argument(
        "--no-rescue",
        action="store_true",
        help="Disable thin-object rescue pass after slicing",
    )
    parser.add_argument(
        "--skip-slice",
        action="store_true",
        help="Skip slicing and only regenerate audit/config/sql from existing WebPs",
    )
    parser.add_argument(
        "--rescue-only",
        action="store_true",
        help="Skip full sheet slicing and only re-run rescue on --rescue slugs",
    )
    parser.add_argument(
        "--reslice-sheet1",
        action="store_true",
        help="Re-slice Sheet 1 even if existing WebPs are already present",
    )
    parser.add_argument(
        "--slice-replacements",
        action="store_true",
        help="Slice only the 9 replacement items from sheet_raw_replace_9 without touching existing items",
    )
    parser.add_argument(
        "--slice-base4",
        action="store_true",
        help="Slice only the 4 replacement base items from sheet_raw_replace_base4 without touching existing 44 items",
    )
    parser.add_argument(
        "--rebuild-bg",
        action="store_true",
        help="Process bg_raw_cigkofte.* and overwrite bg.webp",
    )
    args = parser.parse_args()

    bg_dest = R2_OUT_DIR / "bg.webp"
    items_dir = R2_OUT_DIR / "items"
    items_dir.mkdir(parents=True, exist_ok=True)

    if args.rebuild_bg:
        bg_raw = _find_sheet("bg_raw_cigkofte")
        if bg_raw is None:
            raise FileNotFoundError(f"Expected {RAW_DIR / 'bg_raw_cigkofte.*'}")
        process_background_image(bg_raw, bg_dest, max_width=1280)
    elif not bg_dest.exists():
        bg_raw = _find_sheet("bg_raw_cigkofte") or _find_sheet("bg_raw")
        if bg_raw is not None:
            process_background_image(bg_raw, bg_dest, max_width=1280)
        else:
            raise FileNotFoundError(f"Expected {bg_dest} or {RAW_DIR / 'bg_raw_cigkofte.*'}")

    slugs = [item["slug"] for item in ITEMS_SPEC]
    sheet_batches = [
        (_find_sheet("sheet_raw"), slugs[0:16]),
        (_find_sheet("sheet_raw_2"), slugs[16:32]),
        (_find_sheet("sheet_raw_3"), slugs[32:48]),
    ]

    rep_stem, rep_rows, rep_cols, rep_slugs = REPLACEMENT_SHEET_SPEC
    rep_sheet_path = _find_sheet(rep_stem)

    base4_stem, base4_rows, base4_cols, base4_slugs = REPLACEMENT_BASE4_SHEET_SPEC
    base4_sheet_path = _find_sheet(base4_stem)

    if args.slice_base4:
        if base4_sheet_path is None:
            raise FileNotFoundError(f"Missing replacement base4 sheet {base4_stem}.* in {RAW_DIR}")
        if not args.skip_slice and not args.rescue_only:
            print(
                f"Slicing base4 replacement sheet ({base4_sheet_path.name}, {base4_rows}x{base4_cols}) -> {len(base4_slugs)} items..."
            )
            slice_grid_sheet(
                base4_sheet_path,
                rows=base4_rows,
                cols=base4_cols,
                slugs=base4_slugs,
                output_dir=items_dir,
                use_rembg=True,
            )
            for slug in base4_slugs:
                p = items_dir / f"{slug}.webp"
                cleaned = strip_stray_components(Image.open(p))
                p.write_bytes(encode_webp_under_limit(cleaned, max_bytes=MAX_ITEM_WEBP_BYTES))
    elif args.slice_replacements:
        if rep_sheet_path is None:
            raise FileNotFoundError(f"Missing replacement sheet {rep_stem}.* in {RAW_DIR}")
        if not args.skip_slice and not args.rescue_only:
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
            for slug in rep_slugs:
                p = items_dir / f"{slug}.webp"
                cleaned = strip_stray_components(Image.open(p))
                p.write_bytes(encode_webp_under_limit(cleaned, max_bytes=MAX_ITEM_WEBP_BYTES))
    elif not args.skip_slice and not args.rescue_only:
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

    rescue_slugs = (
        set()
        if args.no_rescue
        else {s.strip() for s in args.rescue.split(",") if s.strip()}
    )
    if rescue_slugs and (not args.skip_slice or args.rescue_only):
        if args.slice_base4:
            base4_needed = [s for s in base4_slugs if s in rescue_slugs]
            if base4_needed and base4_sheet_path is not None:
                b4_sheet = Image.open(base4_sheet_path).convert("RGBA")
                cw, ch = b4_sheet.width // base4_cols, b4_sheet.height // base4_rows
                for cell_idx, slug in enumerate(base4_slugs):
                    if slug not in base4_needed:
                        continue
                    r, c = divmod(cell_idx, base4_cols)
                    px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                    cell = b4_sheet.crop(
                        (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
                    )
                    if slug in {"iced-turkish-gazoz-glass", "iced-mint-lemonade-glass"}:
                        # Clear glass looks sharpest with pure BiRefNet alpha_matting=False (no floor shadow pickup)
                        rescued = strip_stray_components(
                            remove_background(cell, use_rembg=True, alpha_matting=False)
                        )
                    else:
                        rescued = strip_stray_components(rescue_thin_cell(cell))
                    (items_dir / f"{slug}.webp").write_bytes(
                        encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                    )
                    print(f"RESCUED BASE4 {slug}")
        elif args.slice_replacements:
            rep_needed = [s for s in rep_slugs if s in rescue_slugs]
            if rep_needed and rep_sheet_path is not None:
                rep_sheet = Image.open(rep_sheet_path).convert("RGBA")
                cw, ch = rep_sheet.width // rep_cols, rep_sheet.height // rep_rows
                for cell_idx, slug in enumerate(rep_slugs):
                    if slug not in rep_needed:
                        continue
                    r, c = divmod(cell_idx, rep_cols)
                    px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                    cell = rep_sheet.crop(
                        (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
                    )
                    rescued = rescue_thin_cell(cell)
                    (items_dir / f"{slug}.webp").write_bytes(
                        encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                    )
                    print(f"RESCUED REPLACEMENT {slug}")
        else:
            for idx, (sheet_path, batch_slugs) in enumerate(sheet_batches, start=1):
                if idx == 1 and not args.reslice_sheet1:
                    continue
                if sheet_path is None:
                    continue
                needed = [s for s in batch_slugs if s in rescue_slugs]
                if not needed:
                    continue
                sheet = Image.open(sheet_path).convert("RGBA")
                cw, ch = sheet.width // 4, sheet.height // 4
                for cell_idx, slug in enumerate(batch_slugs):
                    if slug not in needed:
                        continue
                    r, c = divmod(cell_idx, 4)
                    px, py = max(2, int(cw * 0.02)), max(2, int(ch * 0.02))
                    cell = sheet.crop(
                        (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
                    )
                    rescued = rescue_thin_cell(cell)
                    (items_dir / f"{slug}.webp").write_bytes(
                        encode_webp_under_limit(rescued, max_bytes=MAX_ITEM_WEBP_BYTES)
                    )
                    print(f"RESCUED {slug}")

    bg_size = bg_dest.stat().st_size
    assert bg_size <= MAX_BG_WEBP_BYTES, f"bg.webp too big: {bg_size}"
    print(f"BG: {bg_dest} ({bg_size} bytes)")

    item_metas: dict[str, dict[str, float | int]] = {}
    for item in ITEMS_SPEC:
        slug = item["slug"]
        card_p = items_dir / f"{slug}.webp"
        assert card_p.exists(), f"Missing item WebP: {card_p}"
        scene_key = item.get("scene_r2_key")
        geom_p = (
            items_dir / Path(str(scene_key)).name
            if scene_key
            else card_p
        )
        assert geom_p.exists(), f"Missing scene WebP: {geom_p}"
        card_sz = card_p.stat().st_size
        sz = geom_p.stat().st_size
        meta = analyze_item_geometry(geom_p)
        item_metas[slug] = meta
        assert card_sz <= MAX_ITEM_WEBP_BYTES, f"{slug}.webp exceeds 60KB: {card_sz}"
        assert sz <= MAX_ITEM_WEBP_BYTES, f"{geom_p.name} exceeds 60KB: {sz}"
        assert meta["naturalWidth"] >= 40 and meta["naturalHeight"] >= 40
        assert meta["alphaFillRatio"] >= 0.08, f"{geom_p.name} alpha fill too low: {meta}"
        print(
            f"  {slug:<34} {meta['naturalWidth']}x{meta['naturalHeight']} "
            f"{sz:5d}B fill={meta['alphaFillRatio']:.2f} baseY={meta['baselineY']:.3f} footW={meta['footprintWidthRatio']:.3f}"
        )

    audit_slugs = slugs[16:48]
    audit_png = AUDIT_DIR / "cigkofte-durum_expand48_dark_audit.png"
    render_dark_audit(items_dir, audit_slugs, audit_png)
    base4_audit_png = AUDIT_DIR / "cigkofte-durum_base4_dark_audit.png"
    render_dark_audit(items_dir, base4_slugs, base4_audit_png, cols=2)
    replace_audit_png = AUDIT_DIR / "cigkofte-durum_replace_dark_audit.png"
    render_dark_audit(items_dir, rep_slugs, replace_audit_png, cols=3)
    zone_debug_png = AUDIT_DIR / "cigkofte-durum_zone_debug.png"
    boundary_polygon, wrap_quad = extract_lavash_boundary_polygon(bg_dest, zone_debug_png)
    ambient = analyze_scene_ambient(bg_dest)
    write_ts_config(CONFIG_OUT, ambient, item_metas, wrap_quad, boundary_polygon)
    write_seed_sql(SQL_OUT)
    print(f"AUDIT (32 items): {audit_png}")
    print(f"BASE4_AUDIT (4 new): {base4_audit_png}")
    print(f"REPLACE_AUDIT (9 new): {replace_audit_png}")
    print(f"ZONE_DEBUG: {zone_debug_png}")
    print(f"AMBIENT: {ambient}")
    print(f"CONFIG: {CONFIG_OUT}")
    print(f"SQL: {SQL_OUT}")


if __name__ == "__main__":
    main()
