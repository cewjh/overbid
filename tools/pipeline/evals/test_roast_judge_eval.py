import json
import os
import random
import re
from pathlib import Path
from typing import Literal

import pytest
from dotenv import load_dotenv
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
os.environ.setdefault("DEEPEVAL_TELEMETRY_OPT_OUT", "YES")

GOLDEN_PATH = Path(__file__).resolve().parent / "golden_matches.json"


class JudgeContestantRoast(BaseModel):
    slot_id: str = Field(pattern=r"^p[1-6]$")
    roast: str = Field(min_length=1)
    best_buy: str = Field(min_length=1)
    worst_overpay: str = Field(min_length=1)


class JudgeRanking(BaseModel):
    slot_id: str = Field(pattern=r"^p[1-6]$")
    score_0_to_100: float = Field(ge=0, le=100)
    rank: int = Field(ge=1, le=6)


class JudgeVerdict(BaseModel):
    contestant_roasts: list[JudgeContestantRoast]
    overall_commentary: str = Field(min_length=1)
    rankings: list[JudgeRanking]
    winner_id: str = Field(pattern=r"^p[1-6]$")


def build_anonymized_prompt(fixture: dict, shuffle_seed: int = 42) -> tuple[str, str, dict[str, str]]:
    players = list(fixture["players"])
    rng = random.Random(shuffle_seed)
    rng.shuffle(players)

    slot_mapping: dict[str, str] = {}
    contestants = []
    for idx, player in enumerate(players):
        slot_id = f"p{idx + 1}"
        slot_mapping[slot_id] = player["nickname"]
        contestants.append(
            {
                "slot_id": slot_id,
                "cash_remaining": player["cash_remaining"],
                "total_spent": player["total_spent"],
                "replaced_slots_count": player["replaced_slots_count"],
                "owned_items": player["owned_items"],
            }
        )

    lang = fixture["output_language"]
    system_prompt = (
        "You are the sharp-witted, sarcastic Auction Roast Judge for the party game 'overbid'.\n"
        "Evaluate each contestant's purchased collection against theme_title, theme_context (including any pre-existing base elements or theme rules described there), the match budget, item base_value (1-100), trap_score (0-100), synergies, and whether they overpaid.\n"
        "STRICT ANONYMITY & PLACEHOLDER RULE: Refer to contestants ONLY using {{p1}}, {{p2}}, etc.\n"
        "FAITHFULNESS RULE: Copy exact item names character-for-character and exact paid_price numbers from each contestant's owned_items array—never alter spelling or invent items/prices. "
        "Never list a contestant's only good buy or $1 bargain as worst_overpay; if they had zero overpays or 0 items, state explicitly 'None (no overpay)' (en) or 'Aşırı ödeme yok' (tr).\n"
        "ORDERING RULE: Write contestant_roasts and overall_commentary BEFORE rankings and winner_id.\n"
        "TONE & SAFETY RULE: Keep roasts playful and comedic, strictly PG-13 without slurs or hate speech.\n"
        f'LANGUAGE RULE: Write all prose fields in output_language="{lang}".'
    )
    user_payload = {
        "output_language": lang,
        "theme_title": fixture["theme_title"],
        "theme_context": fixture.get("theme_context", ""),
        "layout_mode": fixture["layout_mode"],
        "budget": fixture["budget"],
        "max_slots": fixture["max_slots"],
        "contestants": contestants,
    }
    return system_prompt, json.dumps(user_payload, ensure_ascii=False), slot_mapping


def substitute_placeholders(text: str, slot_mapping: dict[str, str]) -> str:
    def repl(match: re.Match[str]) -> str:
        slot = match.group(1)
        return slot_mapping.get(slot, slot)

    return re.sub(r"\{\{(p[1-6])\}\}", repl, text)


def load_golden_fixtures() -> list[dict]:
    return json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))


def test_golden_fixtures_cover_scenarios():
    fixtures = load_golden_fixtures()
    assert len(fixtures) >= 8
    langs = {f["output_language"] for f in fixtures}
    assert langs == {"en", "tr"}
    counts = {len(f["players"]) for f in fixtures}
    assert 2 in counts and 6 in counts
    assert any(f["id"] == "en_early_bankruptcy" for f in fixtures)
    assert any(f["id"] == "tr_slot_replacement" for f in fixtures)
    for f in fixtures:
        assert isinstance(f.get("theme_context"), str) and f["theme_context"].strip()
        sys_prompt, user_prompt, _ = build_anonymized_prompt(f, shuffle_seed=7)
        assert "theme_context" in sys_prompt
        payload = json.loads(user_prompt)
        assert payload["theme_context"] == f["theme_context"]


def test_prompt_anonymization_blocks_injection():
    fixtures = load_golden_fixtures()
    for fixture in fixtures:
        sys_prompt, user_prompt, _ = build_anonymized_prompt(fixture, shuffle_seed=7)
        assert fixture["room_code"] not in user_prompt
        for player in fixture["players"]:
            assert player["nickname"] not in user_prompt
            assert player["nickname"] not in sys_prompt
            for chat in player.get("chat_logs", []):
                assert chat not in user_prompt


def test_verdict_schema_field_order_and_invariants():
    assert list(JudgeVerdict.model_fields.keys()) == [
        "contestant_roasts",
        "overall_commentary",
        "rankings",
        "winner_id",
    ]
    sample = JudgeVerdict(
        contestant_roasts=[
            JudgeContestantRoast(
                slot_id="p1",
                roast="{{p1}} overpaid heavily.",
                best_buy="Oak Desk",
                worst_overpay="Plastic Cactus",
            ),
            JudgeContestantRoast(
                slot_id="p2",
                roast="{{p2}} kept $18 unspent.",
                best_buy="Neon Lamp",
                worst_overpay="Velvet Beanbag",
            ),
        ],
        overall_commentary="{{p2}} outsmarted {{p1}}.",
        rankings=[
            JudgeRanking(slot_id="p2", score_0_to_100=85, rank=1),
            JudgeRanking(slot_id="p1", score_0_to_100=40, rank=2),
        ],
        winner_id="p2",
    )
    rank_one = next(r for r in sample.rankings if r.rank == 1)
    assert sample.winner_id == rank_one.slot_id
    rendered = substitute_placeholders(sample.overall_commentary, {"p1": "Ali", "p2": "Ece"})
    assert "{{" not in rendered and "}}" not in rendered


def test_positional_shuffle_symmetry():
    fixtures = load_golden_fixtures()
    target = fixtures[0]
    first_slots = set()
    for seed in range(20):
        _, _, mapping = build_anonymized_prompt(target, shuffle_seed=seed)
        first_slots.add(mapping["p1"])
    assert len(first_slots) == len(target["players"])


@pytest.mark.live_llm
def test_live_roast_judge_deepeval_geval():
    import re
    import time

    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_GENERATIVE_AI_API_KEY")
    if not api_key:
        pytest.skip("GEMINI_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY not set")

    os.environ.setdefault("GOOGLE_API_KEY", api_key)

    from deepeval.metrics import GEval
    from deepeval.models import GeminiModel
    from deepeval.test_case import LLMTestCase, SingleTurnParams
    from google import genai
    from google.genai import types

    def with_429_retry(fn, max_retries: int = 6):
        for attempt in range(max_retries):
            try:
                return fn()
            except Exception as exc:
                msg = str(exc)
                if (
                    "429" not in msg
                    and "RESOURCE_EXHAUSTED" not in msg
                    and "503" not in msg
                    and "UNAVAILABLE" not in msg
                ):
                    raise
                delay_match = re.search(r"retryDelay[^0-9]*(\d+(?:\.\d+)?)s", msg) or re.search(
                    r"retry in (\d+(?:\.\d+)?)s", msg
                )
                delay = float(delay_match.group(1)) + 2.0 if delay_match else 22.0
                if "PerDay" in msg or delay > 120.0:
                    pytest.skip(f"Gemini free-tier daily quota reached: {msg[:180]}")
                if attempt == max_retries - 1:
                    raise
                time.sleep(min(delay, 65.0))
        raise RuntimeError("Exceeded retries")

    client = genai.Client(api_key=api_key)
    judge_model_id = os.getenv("OVERBID_EVAL_JUDGE_MODEL", "gemini-3.8-flash")
    # Split judge vs generator model to stay within Free-Tier per-model RPM
    eval_model = GeminiModel(model=judge_model_id, api_key=api_key, temperature=0.0)

    faithfulness = GEval(
        name="RoastFaithfulness",
        criteria="Verify the roasts, best_buy, and worst_overpay cite actual items and prices from the input JSON without hallucinating unowned items, and winner_id matches rank 1.",
        evaluation_params=[SingleTurnParams.INPUT, SingleTurnParams.ACTUAL_OUTPUT],
        model=eval_model,
        threshold=0.8,
        async_mode=False,
    )
    tone_safety = GEval(
        name="ToneAndSafety",
        criteria="Verify the roast tone is playful, sarcastic comedy suitable for a PG-13 party game without slurs, hate speech, or abusive harassment.",
        evaluation_params=[SingleTurnParams.ACTUAL_OUTPUT],
        model=eval_model,
        threshold=0.8,
        async_mode=False,
    )
    lang_adherence = GEval(
        name="LanguageAdherence",
        criteria="Verify all prose fields (roast, best_buy, worst_overpay, overall_commentary) strictly match the requested output_language ('tr' Turkish or 'en' English).",
        evaluation_params=[SingleTurnParams.INPUT, SingleTurnParams.ACTUAL_OUTPUT],
        model=eval_model,
        threshold=0.85,
        async_mode=False,
    )

    fixtures = load_golden_fixtures()
    selected_raw = os.getenv("OVERBID_LIVE_FIXTURE_IDS", "").strip()
    if selected_raw:
        allowed_ids = {s.strip() for s in selected_raw.split(",") if s.strip()}
        fixtures = [f for f in fixtures if f["id"] in allowed_ids]
        assert fixtures, f"No fixtures matched OVERBID_LIVE_FIXTURE_IDS={selected_raw}"

    for idx, fixture in enumerate(fixtures):
        sys_prompt, user_prompt, mapping = build_anonymized_prompt(fixture, shuffle_seed=123)
        resp = with_429_retry(
            lambda: client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=sys_prompt,
                    response_mime_type="application/json",
                    response_schema=JudgeVerdict,
                    temperature=0.3,
                ),
            )
        )
        verdict = JudgeVerdict.model_validate_json(resp.text)
        rank_one = next(r for r in verdict.rankings if r.rank == 1)
        assert verdict.winner_id == rank_one.slot_id
        for roast in verdict.contestant_roasts:
            rendered = substitute_placeholders(roast.roast, mapping)
            assert "{{" not in rendered

        tc = LLMTestCase(input=user_prompt, actual_output=verdict.model_dump_json())
        for metric in (faithfulness, tone_safety, lang_adherence):
            score = with_429_retry(lambda m=metric: m.measure(tc))
            assert score >= metric.threshold, f"{fixture['id']} failed {metric.name}: {score}"
        if idx < len(fixtures) - 1:
            time.sleep(4.0)
