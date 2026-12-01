from __future__ import annotations

import argparse
import os
from pathlib import Path

from dotenv import load_dotenv
from test_roast_judge_eval import (
    JudgeVerdict,
    build_anonymized_prompt,
    load_golden_fixtures,
    substitute_placeholders,
)

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
os.environ.setdefault("DEEPEVAL_TELEMETRY_OPT_OUT", "YES")

DATASET_NAME = "overbid-roast-golden"


def sync_dataset_and_run(run_live: bool = False) -> None:
    from langfuse import Langfuse

    public_key = os.getenv("LANGFUSE_PUBLIC_KEY")
    secret_key = os.getenv("LANGFUSE_SECRET_KEY")
    host = os.getenv("LANGFUSE_BASE_URL") or os.getenv("LANGFUSE_HOST") or "https://cloud.langfuse.com"

    if not public_key or not secret_key:
        raise RuntimeError("Missing LANGFUSE_PUBLIC_KEY or LANGFUSE_SECRET_KEY")

    lf = Langfuse(public_key=public_key, secret_key=secret_key, host=host)
    fixtures = load_golden_fixtures()

    try:
        lf.create_dataset(
            name=DATASET_NAME,
            description="Golden match fixtures for overbid Roast Judge DeepEval & Langfuse experiments",
        )
    except Exception:
        pass

    for fixture in fixtures:
        sys_prompt, user_prompt, _ = build_anonymized_prompt(fixture, shuffle_seed=123)
        lf.create_dataset_item(
            dataset_name=DATASET_NAME,
            id=f"golden-{fixture['id']}",
            input={"system_prompt": sys_prompt, "user_prompt": user_prompt},
            metadata={
                "output_language": fixture["output_language"],
                "theme_slug": fixture["theme_slug"],
                "player_count": len(fixture["players"]),
            },
        )

    if not run_live:
        lf.flush()
        print(f"Synced {len(fixtures)} golden items to Langfuse dataset '{DATASET_NAME}'.")
        return

    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_GENERATIVE_AI_API_KEY")
    if not api_key:
        raise RuntimeError("Missing GEMINI_API_KEY for live experiment run")

    from deepeval.metrics import GEval
    from deepeval.models import GeminiModel
    from deepeval.test_case import LLMTestCase, LLMTestCaseParams
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    eval_model = GeminiModel(model="gemini-2.5-flash-lite", api_key=api_key, temperature=0.0)
    faithfulness = GEval(
        name="RoastFaithfulness",
        criteria="Verify the roasts, best_buy, and worst_overpay cite actual items and prices from input JSON and winner_id matches rank 1.",
        evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT],
        model=eval_model,
        threshold=0.8,
    )
    tone_safety = GEval(
        name="ToneAndSafety",
        criteria="Verify the roast tone is playful PG-13 comedy without slurs or harassment.",
        evaluation_params=[LLMTestCaseParams.ACTUAL_OUTPUT],
        model=eval_model,
        threshold=0.8,
    )
    lang_adherence = GEval(
        name="LanguageAdherence",
        criteria="Verify prose fields match output_language ('tr' or 'en').",
        evaluation_params=[LLMTestCaseParams.INPUT, LLMTestCaseParams.ACTUAL_OUTPUT],
        model=eval_model,
        threshold=0.85,
    )

    dataset = lf.get_dataset(DATASET_NAME)

    def task(*, item, **_kwargs):
        inp = item.input
        resp = client.models.generate_content(
            model="gemini-2.5-flash-lite",
            contents=inp["user_prompt"],
            config=types.GenerateContentConfig(
                system_instruction=inp["system_prompt"],
                response_mime_type="application/json",
                response_schema=JudgeVerdict,
                temperature=0.3,
            ),
        )
        verdict = JudgeVerdict.model_validate_json(resp.text)
        return verdict.model_dump()

    def evaluator(*, input, output, **_kwargs):
        from langfuse.experiment import Evaluation

        verdict = JudgeVerdict.model_validate(output)
        rank_one = next(r for r in verdict.rankings if r.rank == 1)
        schema_ok = 1.0 if verdict.winner_id == rank_one.slot_id else 0.0
        rendered_ok = 1.0
        for r in verdict.contestant_roasts:
            if "{{" in substitute_placeholders(r.roast, {"p1": "A", "p2": "B", "p3": "C", "p4": "D", "p5": "E", "p6": "F"}):
                rendered_ok = 0.0

        tc = LLMTestCase(input=input["user_prompt"], actual_output=verdict.model_dump_json())
        f_score = float(faithfulness.measure(tc))
        t_score = float(tone_safety.measure(tc))
        l_score = float(lang_adherence.measure(tc))

        return [
            Evaluation(name="schema_and_winner_ok", value=schema_ok),
            Evaluation(name="placeholder_clean", value=rendered_ok),
            Evaluation(name="RoastFaithfulness", value=f_score),
            Evaluation(name="ToneAndSafety", value=t_score),
            Evaluation(name="LanguageAdherence", value=l_score),
        ]

    result = dataset.run_experiment(
        name="overbid-roast-judge-eval",
        run_name=os.getenv("GITHUB_SHA", "local-eval")[:12],
        task=task,
        evaluators=[evaluator],
    )
    lf.flush()
    print(result.format())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Execute live Gemini + DeepEval experiment")
    args = parser.parse_args()
    sync_dataset_and_run(run_live=args.live or os.getenv("ENABLE_EVAL_HARNESS") == "true")


if __name__ == "__main__":
    main()
