from __future__ import annotations

import os
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from google import genai
from google.genai import types

from .models import ThemeSpec

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


def build_theme_generation_prompt(
    slug: str,
    concept: str,
    layout_mode: Literal["scene_slots", "ordered_slots"],
    item_count: int = 32,
) -> str:
    slot_guidance = (
        "Every item MUST define a meaningful slot_key (e.g. floor_center, wall_left, ceiling, corner_right, desk_top, window) "
        "with multiple items competing for the same slot_key to create slot-replacement tension."
        if layout_mode == "scene_slots"
        else "Set slot_key to null for all items because ordered_slots appends character/unit cards sequentially."
    )
    return (
        f"Generate a complete bilingual (Turkish 'tr' and English 'en') auction party-game theme manifest.\n"
        f"Theme slug: {slug}\n"
        f"Concept: {concept}\n"
        f"Layout mode: {layout_mode}\n"
        f"Aspect ratio: 16:9\n"
        f"bg_r2_key: themes/{slug}/bg.webp\n"
        f"Generate EXACTLY {item_count} items (between 30 and 35) in one comparative batch so prices and base_value (1-100) are well calibrated across tiers:\n"
        f"- At least 6 cheap or comedic trap items (base_value <= 30 or trap_score >= 65)\n"
        f"- At least 14 mid-tier items (base_value 31..69)\n"
        f"- At least 10 star items (base_value >= 70)\n"
        f"{slot_guidance}\n"
        f"Scene coordinates: scene_x (0..85), scene_y (0..85), scene_w (10..35) keeping scene_x + scene_w <= 100, z_index (1..40).\n"
        f"Set r2_key to 'themes/{slug}/items/<item-slug>.webp' and id to '{slug}-<item-slug>'.\n"
        f"Ensure synergy_tags and anti_synergy_tags never overlap on the same item, and include witty TR + EN bot_lines (onWin, onOverpay, onPass)."
    )


def generate_theme_batch(
    slug: str,
    concept: str,
    layout_mode: Literal["scene_slots", "ordered_slots"] = "scene_slots",
    item_count: int = 32,
    model: str = "gemini-2.5-flash",
    api_key: str | None = None,
) -> ThemeSpec:
    resolved_key = api_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_GENERATIVE_AI_API_KEY")
    if not resolved_key:
        raise RuntimeError("Missing GEMINI_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY")

    client = genai.Client(api_key=resolved_key)
    prompt = build_theme_generation_prompt(
        slug=slug,
        concept=concept,
        layout_mode=layout_mode,
        item_count=item_count,
    )
    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ThemeSpec,
            temperature=0.6,
        ),
    )
    return ThemeSpec.model_validate_json(response.text)
