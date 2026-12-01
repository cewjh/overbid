from pathlib import Path

from PIL import Image, ImageDraw

from overbid_pipeline.cli import main as cli_main
from overbid_pipeline.models import ThemeBatchResponse, ThemeSpec
from overbid_pipeline.process_assets import (
    MAX_ITEM_WEBP_BYTES,
    crop_alpha_bounds,
    encode_webp_under_limit,
    process_background_image,
    remove_solid_background_fallback,
    slice_grid_sheet,
)
from overbid_pipeline.publish import export_seed_from_json, upload_directory_to_r2


def _make_sample_theme() -> dict:
    items = []
    for i in range(32):
        base_value = 18 if i < 6 else (50 if i < 22 else 85)
        trap_score = 80 if i < 6 else 10
        items.append(
            {
                "id": f"dream-room-item-{i}",
                "slug": f"item-{i}",
                "name": {"tr": f"Eşya {i}", "en": f"Item {i}"},
                "desc": {"tr": f"Açıklama {i}", "en": f"Description {i}"},
                "base_value": base_value,
                "slot_key": f"slot_{i % 5}",
                "scene_x": 10.0 + (i % 4) * 18.0,
                "scene_y": 15.0 + (i % 3) * 20.0,
                "scene_w": 18.0,
                "z_index": i + 1,
                "synergy_tags": ["neon"] if i % 2 == 0 else ["cozy"],
                "anti_synergy_tags": [],
                "trap_score": trap_score,
                "bot_lines": {
                    "onWin": {"tr": ["Aldım!"], "en": ["Mine!"]},
                    "onOverpay": {"tr": ["Pahalı."], "en": ["Steep."]},
                    "onPass": {"tr": ["Pas."], "en": ["Pass."]},
                },
                "r2_key": f"themes/dream-room/items/item-{i}.webp",
            }
        )
    return {
        "id": "theme-dream-room",
        "slug": "dream-room",
        "title": {"tr": "Hayal Odası", "en": "Dream Room"},
        "desc": {"tr": "Oda müzayedesi", "en": "Room auction"},
        "layout_mode": "scene_slots",
        "aspect_ratio": "16:9",
        "bg_r2_key": "themes/dream-room/bg.webp",
        "items": items,
    }


def test_solid_background_removal_and_webp_size_budget(tmp_path: Path):
    # Create synthetic 400x400 image with white background and centered red circle
    img = Image.new("RGB", (400, 400), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse((120, 120, 280, 280), fill=(220, 40, 40))

    cut = remove_solid_background_fallback(img)
    assert cut.getpixel((0, 0))[3] == 0
    assert cut.getpixel((200, 200))[3] == 255

    cropped = crop_alpha_bounds(cut)
    assert cropped.width < 200 and cropped.height < 200

    webp_bytes = encode_webp_under_limit(cropped)
    assert len(webp_bytes) <= MAX_ITEM_WEBP_BYTES


def test_slice_grid_sheet_and_background_processing(tmp_path: Path):
    sheet = Image.new("RGB", (400, 400), (245, 245, 245))
    draw = ImageDraw.Draw(sheet)
    for r in range(2):
        for c in range(2):
            x0 = c * 200 + 50
            y0 = r * 200 + 50
            draw.rectangle((x0, y0, x0 + 100, y0 + 100), fill=(40 + r * 60, 120, 200))

    sheet_path = tmp_path / "sheet.png"
    sheet.save(sheet_path)

    out_dir = tmp_path / "items"
    written = slice_grid_sheet(
        sheet_path,
        rows=2,
        cols=2,
        slugs=["a", "b", "c", "d"],
        output_dir=out_dir,
        use_rembg=False,
    )
    assert len(written) == 4
    for p in written:
        assert p.exists()
        assert p.stat().st_size <= MAX_ITEM_WEBP_BYTES

    bg_src = tmp_path / "bg.png"
    Image.new("RGB", (1600, 900), (30, 20, 50)).save(bg_src)
    bg_dest = process_background_image(bg_src, tmp_path / "bg.webp")
    assert bg_dest.exists()


def test_export_seed_validate_and_dry_run_r2(tmp_path: Path):
    theme = ThemeSpec.model_validate(_make_sample_theme())
    batch = ThemeBatchResponse(themes=[theme])
    json_path = tmp_path / "themes.json"
    json_path.write_text(batch.model_dump_json(indent=2), encoding="utf-8")

    assert cli_main(["validate", str(json_path)]) == 0

    sql_path = tmp_path / "seed.sql"
    export_seed_from_json(json_path, sql_path)
    sql_text = sql_path.read_text(encoding="utf-8")
    assert "INSERT INTO themes" in sql_text
    assert "ON CONFLICT(id) DO UPDATE" in sql_text
    assert "INSERT INTO items" in sql_text

    # Dry-run R2 upload collects WebP relative keys
    assets_root = tmp_path / "r2"
    (assets_root / "themes" / "dream-room").mkdir(parents=True)
    (assets_root / "themes" / "dream-room" / "bg.webp").write_bytes(b"RIFF")
    uploaded = upload_directory_to_r2(assets_root, dry_run=True)
    assert uploaded[0][1] == "themes/dream-room/bg.webp"
