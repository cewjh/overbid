"""Local-only experimental builder for the cigkofte-durum layered-stack 2.5D live scene.

Reads:
  tools/pipeline/raw_assets/exp_cigkofte/bg_raw.{png,jpg}
  tools/pipeline/raw_assets/exp_cigkofte/sheet_raw.{png,jpg}
Writes (all local experimental, zero remote R2/D1 side effects):
  apps/web/public/exp-assets/themes/cigkofte-durum/bg.webp
  apps/web/public/exp-assets/themes/cigkofte-durum/items/<slug>.webp
  tools/pipeline/raw_assets/test_birefnet/cigkofte-durum_dark_audit.png
  apps/web/src/client/scene25d/cigkofteConfig.ts
  apps/web/drizzle/seed_exp_cigkofte.sql
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from overbid_pipeline.process_assets import (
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
PUBLIC_EXP_DIR = (
    REPO_ROOT / "apps" / "web" / "public" / "exp-assets" / "themes" / "cigkofte-durum"
)
CONFIG_OUT = REPO_ROOT / "apps" / "web" / "src" / "client" / "scene25d" / "cigkofteConfig.ts"
SQL_OUT = REPO_ROOT / "apps" / "web" / "drizzle" / "seed_exp_cigkofte.sql"

THEME_ID = "theme-cigkofte-durum"
THEME_SLUG = "cigkofte-durum"
BG_KEY = "exp-assets/themes/cigkofte-durum/bg.webp"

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
        "slug": "hand-kneaded-cigkofte",
        "name_tr": "El Yoğurması Çiğköfte",
        "name_en": "Hand-Kneaded Cigkofte",
        "desc_tr": "Lavaşın ortasına bastırılarak sürülmüş, ince bulgurlu ve cevizli gerçek el yoğurması çiğköfte.",
        "desc_en": "Thick hand-pressed and smeared burgundy-spiced Anatolian cigkofte bed across the lavash.",
        "zone": "wrap_interior",
        "layer_band": "base_bed",
        "scatter_count": 1,
        "max_rotation_deg": 4,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 1.75,
        "real_size_cm": 27,
        "scene_r2_key": "exp-assets/themes/cigkofte-durum/items/hand-kneaded-cigkofte-spread.webp",
        "base_value": 94,
        "trap_score": 0,
        "synergy_tags": ["core", "classic", "savory"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "wrap_bed",
        "win_tr": ["Gerçek el yoğurması çiğköfte lavaşa bastırılarak sürüldü!"],
        "win_en": ["Authentic hand-kneaded cigkofte pressed and smeared across the lavash!"],
        "overpay_tr": ["Ustasının bileğine altın tarttık ama değdi!"],
        "overpay_en": ["Paid artisanal gold for hand-kneaded perfection."],
        "pass_tr": ["Bu fiyata kendim yoğururum."],
        "pass_en": ["Too steep — waiting for the spicy batch."],
    },
    {
        "slug": "extra-spicy-isot-cigkofte",
        "name_tr": "Bol İsotlu Acı Çiğköfte",
        "name_en": "Extra Spicy Urfa Isot Cigkofte",
        "desc_tr": "Koyu Urfa isotu ve kırmızı biber pullarıyla lavaşa bastırılarak sürülmüş alevli çiğköfte.",
        "desc_en": "Deep dark-crimson Urfa isot-crusted cigkofte bed smeared generously across the lavash.",
        "zone": "wrap_interior",
        "layer_band": "base_bed",
        "scatter_count": 1,
        "max_rotation_deg": 4,
        "allow_flip_x": True,
        "height_class": "low",
        "physical_scale": 1.75,
        "real_size_cm": 27,
        "scene_r2_key": "exp-assets/themes/cigkofte-durum/items/extra-spicy-isot-cigkofte-spread.webp",
        "base_value": 90,
        "trap_score": 0,
        "synergy_tags": ["core", "spicy", "savory"],
        "anti_synergy_tags": ["trap", "sweet"],
        "slot_key": "wrap_bed",
        "win_tr": ["Urfa isotlu acı çiğköfte lavaşa sürüldü, dürüm alevlendi!"],
        "win_en": ["Urfa isot cigkofte spread smoothly for authentic Anatolian fire!"],
        "overpay_tr": ["Acı severiz dedik, bütçeyi yaktık."],
        "overpay_en": ["Burned through the budget for Urfa heat."],
        "pass_tr": ["Midemi yakmaya niyetim yok."],
        "pass_en": ["Too spicy for my wallet."],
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
]


def _resolve_raw_image(stem: str) -> Path:
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        cand = RAW_DIR / f"{stem}{ext}"
        if cand.exists():
            return cand
    raise FileNotFoundError(f"Expected {RAW_DIR / stem}.{{png,jpg,jpeg,webp}}")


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
        "-- LOCAL-ONLY experimental D1 seed for cigkofte-durum layered POC (NEVER apply --remote)",
        "INSERT INTO themes (id, slug, title_tr, title_en, desc_tr, desc_en, layout_mode, aspect_ratio, bg_r2_key, is_active, created_at) "
        f"VALUES ({_sql_quote(THEME_ID)}, {_sql_quote(THEME_SLUG)}, "
        f"{_sql_quote('Efsane Çiğköfte Dürüm')}, {_sql_quote('Legendary Cigkofte Wrap')}, "
        f"{_sql_quote('Taze lavaşının içini göbek marul, el yoğurması çiğköfte, harmanlanan domates-turp-turşu-cips ve parlak nar ekşisiyle donat; çikolata ve bütün çiğ soğan tuzaklarından kaç.')}, "
        f"{_sql_quote('Build the ultimate lavash cigkofte wrap with crisp lettuce, hand-kneaded patties, woven tomatoes, radish, pickles, crunchy chips, and glossy pomegranate glaze while dodging party traps.')}, "
        f"'scene_slots', '16:9', {_sql_quote(BG_KEY)}, 1, 1700000003000) "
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
    small_gray = small_rgb.convert("L")
    gray_arr = np.array(small_gray, dtype=np.float32)
    blur_arr = np.array(small_gray.filter(ImageFilter.GaussianBlur(4)), dtype=np.float32)
    blur_lum_arr = np.array(small_gray.filter(ImageFilter.GaussianBlur(5)), dtype=np.float32)
    high_pass = np.clip(np.abs(gray_arr - blur_arr) * 4.0, 0.0, 255.0).astype(np.uint8)
    tex_energy = np.array(Image.fromarray(high_pass, mode="L").filter(ImageFilter.BoxBlur(4)), dtype=np.float32)

    # Restrict analysis inside central tabletop/kraft zone around the flatbread
    x0_roi, x1_roi = int(sw * 0.26), int(sw * 0.74)
    y0_roi, y1_roi = int(sh * 0.24), int(sh * 0.76)
    roi_tex = tex_energy[y0_roi:y1_roi, x0_roi:x1_roi]
    roi_blur_lum = blur_lum_arr[y0_roi:y1_roi, x0_roi:x1_roi]

    # Lavash has high blister/char texture energy AND creamy-bright mean local luminance
    lavash_raw = ((roi_tex >= 64.0) & (roi_blur_lum >= 145.0)).astype(np.uint8) * 255

    # Small open removes stray paper edge lines; close seals dark char blisters inside crust
    mask_img = Image.fromarray(lavash_raw, mode="L")
    mask_img = mask_img.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    mask = np.array(mask_img) >= 128

    # Select largest connected component closest to lavash visual center (~0.50, 0.50)
    rh, rw = mask.shape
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
      r2Key: "exp-assets/themes/cigkofte-durum/items/{slug}.webp",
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

    bg_raw = _resolve_raw_image("bg_raw")
    sheet_raw = _resolve_raw_image("sheet_raw")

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
            cell = sheet.crop(
                (c * cw + px, r * ch + py, (c + 1) * cw - px, (r + 1) * ch - py)
            )
            rescued = rescue_thin_cell(cell)
            (items_dir / f"{slug}.webp").write_bytes(
                encode_webp_under_limit(rescued, max_bytes=60_000)
            )
            print(f"RESCUED {slug}")

    # Synthesize realistic hand-smeared cigkofte core beds from real DSLR cutouts
    spread_specs = [
        ("hand-kneaded-cigkofte", "hand-kneaded-cigkofte-spread", 101),
        ("extra-spicy-isot-cigkofte", "extra-spicy-isot-cigkofte-spread", 202),
    ]
    spread_slugs: list[str] = []
    for src_slug, spread_slug, seed in spread_specs:
        synthesize_cigkofte_spread(
            items_dir / f"{src_slug}.webp",
            items_dir / f"{spread_slug}.webp",
            seed=seed,
        )
        spread_slugs.append(spread_slug)

    bg_size = bg_dest.stat().st_size
    assert bg_size <= 280_000, f"bg.webp too big: {bg_size}"
    print(f"BG: {bg_dest} ({bg_size} bytes)")

    item_metas: dict[str, dict[str, float | int]] = {}
    for item in ITEMS_SPEC:
        slug = item["slug"]
        card_p = items_dir / f"{slug}.webp"
        scene_key = item.get("scene_r2_key")
        geom_p = (
            REPO_ROOT / "apps" / "web" / "public" / scene_key
            if scene_key
            else card_p
        )
        sz = geom_p.stat().st_size
        meta = analyze_item_geometry(geom_p)
        item_metas[slug] = meta
        assert card_p.stat().st_size <= 60_000, f"{slug}.webp exceeds 60KB"
        assert sz <= 60_000, f"{geom_p.name} exceeds 60KB: {sz}"
        assert meta["naturalWidth"] >= 40 and meta["naturalHeight"] >= 40
        assert meta["alphaFillRatio"] >= 0.08, f"{geom_p.name} alpha fill too low: {meta}"
        print(
            f"  {slug:<30} {meta['naturalWidth']}x{meta['naturalHeight']} "
            f"{sz:5d}B fill={meta['alphaFillRatio']:.2f} baseY={meta['baselineY']:.3f} footW={meta['footprintWidthRatio']:.3f}"
        )

    audit_png = AUDIT_DIR / "cigkofte-durum_dark_audit.png"
    render_dark_audit(items_dir, slugs, audit_png)
    spreads_audit_png = AUDIT_DIR / "cigkofte-durum_spreads_dark_audit.png"
    render_spreads_dark_audit(items_dir, spread_slugs, spreads_audit_png)
    zone_debug_png = AUDIT_DIR / "cigkofte-durum_zone_debug.png"
    boundary_polygon, wrap_quad = extract_lavash_boundary_polygon(bg_dest, zone_debug_png)
    ambient = analyze_scene_ambient(bg_dest)
    write_ts_config(CONFIG_OUT, ambient, item_metas, wrap_quad, boundary_polygon)
    write_local_seed_sql(SQL_OUT)
    print(f"AUDIT: {audit_png}")
    print(f"SPREADS_AUDIT: {spreads_audit_png}")
    print(f"ZONE_DEBUG: {zone_debug_png}")
    print(f"AMBIENT: {ambient}")
    print(f"CONFIG: {CONFIG_OUT}")
    print(f"SQL: {SQL_OUT}")


if __name__ == "__main__":
    main()
