import pytest
from pydantic import ValidationError

from overbid_pipeline.generate_theme import build_theme_generation_prompt
from overbid_pipeline.models import BotLines, ItemSpec, LocalizedText, ThemeSpec


def make_item(idx: int, base_value: int, trap_score: int = 10, slot_key: str | None = "floor_center") -> dict:
    return {
        "id": f"dream-room-item-{idx}",
        "slug": f"item-{idx}",
        "name": {"tr": f"Eşya {idx}", "en": f"Item {idx}"},
        "desc": {"tr": f"Açıklama {idx}", "en": f"Description {idx}"},
        "base_value": base_value,
        "slot_key": slot_key,
        "scene_x": 10.0 + (idx % 4) * 18.0,
        "scene_y": 15.0 + (idx % 3) * 20.0,
        "scene_w": 18.0,
        "z_index": idx + 1,
        "synergy_tags": ["neon"] if idx % 2 == 0 else ["cozy"],
        "anti_synergy_tags": ["rust"] if idx % 2 == 0 else [],
        "trap_score": trap_score,
        "bot_lines": {
            "onWin": {"tr": ["Aldım!"], "en": ["Mine!"]},
            "onOverpay": {"tr": ["Biraz pahalı."], "en": ["A bit steep."]},
            "onPass": {"tr": ["Pas."], "en": ["Pass."]},
        },
        "r2_key": f"themes/dream-room/items/item-{idx}.webp",
    }


def make_valid_theme(layout_mode: str = "scene_slots", item_count: int = 32) -> dict:
    items = []
    # At least 6 cheap/trap, at least 12 mid, at least 8 star
    cheap_count = 6
    star_count = 10
    mid_count = item_count - cheap_count - star_count
    for i in range(cheap_count):
        items.append(make_item(i, 18, trap_score=80, slot_key=None if layout_mode == "ordered_slots" else f"slot_{i % 5}"))
    for i in range(cheap_count, cheap_count + mid_count):
        items.append(make_item(i, 50, trap_score=10, slot_key=None if layout_mode == "ordered_slots" else f"slot_{i % 5}"))
    for i in range(cheap_count + mid_count, item_count):
        items.append(make_item(i, 85, trap_score=0, slot_key=None if layout_mode == "ordered_slots" else f"slot_{i % 5}"))

    return {
        "id": "theme-dream-room",
        "slug": "dream-room",
        "title": {"tr": "Hayal Odası", "en": "Dream Room"},
        "desc": {"tr": "Oda müzayedesi", "en": "Room auction"},
        "layout_mode": layout_mode,
        "aspect_ratio": "16:9",
        "bg_r2_key": "themes/dream-room/bg.webp",
        "items": items,
    }


def test_theme_spec_accepts_valid_tier_quotas():
    theme = ThemeSpec.model_validate(make_valid_theme("scene_slots"))
    assert len(theme.items) == 32
    ordered = ThemeSpec.model_validate(make_valid_theme("ordered_slots"))
    assert ordered.layout_mode == "ordered_slots"


def test_theme_spec_item_count_cap_48():
    theme_48 = ThemeSpec.model_validate(make_valid_theme("scene_slots", item_count=48))
    assert len(theme_48.items) == 48
    with pytest.raises(ValidationError):
        ThemeSpec.model_validate(make_valid_theme("scene_slots", item_count=49))


def test_theme_spec_rejects_bad_quotas_and_overflow_coordinates():
    bad = make_valid_theme("scene_slots")
    # Make all items star-tier so cheap/trap and mid quotas fail
    for item in bad["items"]:
        item["base_value"] = 85
        item["trap_score"] = 0
    with pytest.raises(ValidationError):
        ThemeSpec.model_validate(bad)

    overflow = make_item(1, 50)
    overflow["scene_x"] = 95.0
    overflow["scene_w"] = 20.0
    with pytest.raises(ValidationError):
        ItemSpec.model_validate(overflow)


def test_build_theme_generation_prompt_contains_constraints():
    prompt = build_theme_generation_prompt("pirate-ship", "Pirate ship deck", "scene_slots", 32)
    assert "pirate-ship" in prompt
    assert "slot_key" in prompt
    assert "32" in prompt
    assert LocalizedText(tr="Merhaba", en="Hello").en == "Hello"
    assert BotLines(
        onWin={"tr": ["a"], "en": ["b"]},
        onOverpay={"tr": ["a"], "en": ["b"]},
        onPass={"tr": ["a"], "en": ["b"]},
    )
