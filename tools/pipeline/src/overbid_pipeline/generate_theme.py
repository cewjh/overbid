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
        f"Generate EXACTLY {item_count} items (between 30 and 48) in one comparative batch so prices and base_value (1-100) are well calibrated across tiers:\n"
        f"- At least 6 cheap or comedic trap items (base_value <= 30 or trap_score >= 65) — invent funny, memorable, theme-authentic cursed/dysfunctional/questionable bargains that fit ONLY this theme (never reuse generic examples across themes).\n"
        f"- At least 14 mid-tier items (base_value 31..69) — visually striking, exciting, photo-worthy mid-tier centerpieces specific to this theme.\n"
        f"- At least 10 star items (base_value >= 70) — iconic, covetable luxury/hero centerpieces players will fiercely outbid each other for.\n"
        f"FORBIDDEN BORING CLUTTER: Do NOT include tiny mundane filler like boots, biscuits, desk clocks, megaphones, old bottles, rubber chickens, first-aid kits, speakers, lamps, or generic small junk. Every single item must be dramatic, visually distinct in a real-life DSLR photograph, and exciting to own.\n"
        f"{slot_guidance}\n"
        f"Scene coordinates: scene_x (0..85), scene_y (0..85), scene_w (10..35) keeping scene_x + scene_w <= 100, z_index (1..40).\n"
        f"Set r2_key to 'themes/{slug}/items/<item-slug>.webp' and id to '{slug}-<item-slug>'.\n"
        f"Ensure synergy_tags and anti_synergy_tags never overlap on the same item, and include witty TR + EN bot_lines (onWin, onOverpay, onPass).\n"
        f"Return a single valid JSON object with exact keys:\n"
        f'{{"id":"theme-{slug}","slug":"{slug}","title":{{"tr":"...","en":"..."}},"desc":{{"tr":"...","en":"..."}},'
        f'"layout_mode":"{layout_mode}","aspect_ratio":"16:9","bg_r2_key":"themes/{slug}/bg.webp",'
        f'"items":[{{"id":"{slug}-<slug>","slug":"<lowercase-kebab-slug>","name":{{"tr":"...","en":"..."}},"desc":{{"tr":"...","en":"..."}},'
        f'"base_value":50,"slot_key":null,"scene_x":20.0,"scene_y":30.0,"scene_w":18.0,"z_index":5,'
        f'"synergy_tags":["tag1"],"anti_synergy_tags":["tag2"],"trap_score":10,'
        f'"bot_lines":{{"onWin":{{"tr":["..."],"en":["..."]}},"onOverpay":{{"tr":["..."],"en":["..."]}},"onPass":{{"tr":["..."],"en":["..."]}}}},'
        f'"r2_key":"themes/{slug}/items/<lowercase-kebab-slug>.webp"}}]}}'
    )


def generate_theme_batch(
    slug: str,
    concept: str,
    layout_mode: Literal["scene_slots", "ordered_slots"] = "scene_slots",
    item_count: int = 32,
    model: str = "gemini-3.8-flash",
    api_key: str | None = None,
) -> ThemeSpec:
    resolved_key = api_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_GENERATIVE_AI_API_KEY")
    if not resolved_key:
        raise RuntimeError("Missing GEMINI_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY")

    client = genai.Client(api_key=resolved_key, http_options={"timeout": 60_000})
    prompt = build_theme_generation_prompt(
        slug=slug,
        concept=concept,
        layout_mode=layout_mode,
        item_count=item_count,
    )
    candidates = [model] + [
        m for m in ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.7-flash") if m != model
    ]
    last_err: Exception | None = None
    for candidate in candidates:
        for attempt in range(2):
            try:
                print(f"[generate_theme] Requesting {slug} from {candidate} (try {attempt + 1})...", flush=True)
                response = client.models.generate_content(
                    model=candidate,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.3,
                        max_output_tokens=16384,
                    ),
                )
                return ThemeSpec.model_validate_json(response.text)
            except Exception as err:
                print(f"[generate_theme] {candidate} failed: {err}", flush=True)
                last_err = err
    raise RuntimeError(f"All Gemini theme generation candidates failed: {last_err}") from last_err
