import { createGoogleGenerativeAI } from "@ai-sdk/google";
import {
  type JudgeVerdict,
  type JudgeVerdictPartial,
  JudgeVerdictSchema,
  type Locale,
  type MatchState,
  type ThemeManifest,
} from "@overbid/game-core";
import { Output, streamText } from "ai";
import { createAiGateway } from "ai-gateway-provider";
import {
  type AnonymizedContestant,
  type BuiltJudgePrompt,
  buildJudgePrompt,
} from "./promptBuilder.js";

export const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const FALLBACK_WORKERS_AI_MODEL =
  "@cf/google/gemma-4-26b-a4b-it" as const;

export function extractWorkersAiChatText(response: unknown): string {
  if (typeof response === "string") return response;
  if (typeof response !== "object" || response === null) return "";

  if ("choices" in response) {
    const choices = (response as { choices?: unknown }).choices;
    if (Array.isArray(choices) && choices.length > 0) {
      const first = choices[0];
      if (typeof first === "object" && first !== null && "message" in first) {
        const message = (first as { message?: unknown }).message;
        if (
          typeof message === "object" &&
          message !== null &&
          "content" in message
        ) {
          const content = (message as { content?: unknown }).content;
          if (typeof content === "string") return content;
          if (Array.isArray(content)) {
            return content
              .map((part) =>
                typeof part === "object" &&
                part !== null &&
                "text" in part &&
                typeof (part as { text?: unknown }).text === "string"
                  ? (part as { text: string }).text
                  : "",
              )
              .join("");
          }
        }
      }
    }
  }

  if (
    "response" in response &&
    typeof (response as { response?: unknown }).response === "string"
  ) {
    return (response as { response: string }).response;
  }

  return "";
}

export interface JudgeExecutionResult {
  verdict: JudgeVerdict;
  slotMapping: Record<string, string>;
  modelUsed: string;
  fallbackTier: "primary" | "workers_ai" | "emergency";
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  anonymizedInput: string;
  errorMessage?: string;
}

export interface StreamJudgeOptions {
  env: Partial<Env>;
  match: MatchState;
  theme: ThemeManifest;
  outputLanguage: Locale;
  shuffleSeed?: string;
  onPartial?: (
    partial: JudgeVerdictPartial,
    slotMapping: Record<string, string>,
  ) => void | Promise<void>;
  onReset?: (reason: string) => void | Promise<void>;
  primaryRunner?: (
    built: BuiltJudgePrompt,
    onPartial?: (partial: JudgeVerdictPartial) => void | Promise<void>,
  ) => Promise<{
    verdict: JudgeVerdict;
    inputTokens?: number;
    outputTokens?: number;
    modelUsed?: string;
  }>;
  fallbackRunner?: (built: BuiltJudgePrompt) => Promise<{
    verdict: JudgeVerdict;
    modelUsed?: string;
  }>;
}

export function computeEmergencyVerdict(
  contestants: readonly AnonymizedContestant[],
  budget: number,
  maxSlots: number,
  outputLanguage: Locale,
): JudgeVerdict {
  const budgetPerSlot = budget / Math.max(1, maxSlots);

  const scored = contestants.map((c) => {
    let raw = 0;
    let bestBuy = outputLanguage === "tr" ? "Yok" : "None";
    let bestDelta = Number.NEGATIVE_INFINITY;
    let worstOverpay = outputLanguage === "tr" ? "Yok" : "None";
    let worstDelta = Number.POSITIVE_INFINITY;

    for (const item of c.items) {
      const fair = (item.baseValue / 50) * budgetPerSlot;
      const trapPenalty = (item.trapScore / 100) * budgetPerSlot * 0.6;
      const delta = fair - trapPenalty - item.paidPrice;
      raw +=
        item.baseValue -
        Math.max(0, item.paidPrice - fair) * 2 -
        item.trapScore * 0.2;
      if (delta > bestDelta) {
        bestDelta = delta;
        bestBuy = item.name;
      }
      if (delta < worstDelta) {
        worstDelta = delta;
        worstOverpay = item.name;
      }
    }

    const score = Math.max(
      5,
      Math.min(
        100,
        Math.round(raw / Math.max(1, maxSlots) + 25 - c.replacedCount * 8),
      ),
    );

    const roast =
      outputLanguage === "tr"
        ? `{{${c.slotId}}} ${c.items.length} parça için $${c.totalSpent} harcadı ve masadan $${c.cashRemaining} ile kalktı.`
        : `{{${c.slotId}}} spent $${c.totalSpent} on ${c.items.length} items and walked out with $${c.cashRemaining} left.`;

    return {
      slotId: c.slotId,
      score,
      roast,
      bestBuy,
      worstOverpay,
    };
  });

  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const top = sorted[0];

  return JudgeVerdictSchema.parse({
    contestant_roasts: scored.map((entry) => ({
      slot_id: entry.slotId,
      roast: entry.roast,
      best_buy: entry.bestBuy,
      worst_overpay: entry.worstOverpay,
    })),
    overall_commentary:
      outputLanguage === "tr"
        ? "Jüri yedek değerlendirme sistemiyle müzayedeyi puanladı."
        : "The auction was scored using the deterministic fallback judge.",
    rankings: sorted.map((entry, idx) => ({
      slot_id: entry.slotId,
      score_0_to_100: entry.score,
      rank: idx + 1,
    })),
    winner_id: top?.slotId ?? "p1",
  });
}

async function runDefaultPrimary(
  env: Partial<Env>,
  built: BuiltJudgePrompt,
  onPartial?: (partial: JudgeVerdictPartial) => void | Promise<void>,
): Promise<{
  verdict: JudgeVerdict;
  inputTokens?: number;
  outputTokens?: number;
  modelUsed: string;
}> {
  if (!env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("Missing GOOGLE_GENERATIVE_AI_API_KEY");
  }

  const google = createGoogleGenerativeAI({
    apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
  });

  const baseModel = google(PRIMARY_GEMINI_MODEL);
  const model =
    env.AI && typeof env.AI.gateway === "function" && env.AI_GATEWAY_ID
      ? createAiGateway({
          binding: env.AI.gateway(env.AI_GATEWAY_ID),
        })(baseModel)
      : baseModel;

  const result = streamText({
    model,
    output: Output.object({ schema: JudgeVerdictSchema }),
    system: built.systemPrompt,
    prompt: built.userPrompt,
    temperature: 0.7,
  });

  for await (const partial of result.partialOutputStream) {
    if (onPartial) {
      await onPartial(partial as JudgeVerdictPartial);
    }
  }

  const finalOutput = await result.output;
  const usage = await result.usage;

  return {
    verdict: JudgeVerdictSchema.parse(finalOutput),
    inputTokens: usage?.inputTokens,
    outputTokens: usage?.outputTokens,
    modelUsed: PRIMARY_GEMINI_MODEL,
  };
}

async function runDefaultWorkersAiFallback(
  env: Partial<Env>,
  built: BuiltJudgePrompt,
): Promise<{ verdict: JudgeVerdict; modelUsed: string }> {
  if (!env.AI || typeof env.AI.run !== "function") {
    throw new Error("Workers AI binding unavailable");
  }

  const response = await env.AI.run(FALLBACK_WORKERS_AI_MODEL, {
    messages: [
      {
        role: "system",
        content: `${built.systemPrompt}\nReturn ONLY valid JSON matching keys: contestant_roasts, overall_commentary, rankings, winner_id.`,
      },
      { role: "user", content: built.userPrompt },
    ],
    max_tokens: 900,
    response_format: { type: "json_object" },
    chat_template_kwargs: { enable_thinking: false },
  });

  const rawText = extractWorkersAiChatText(response);

  const jsonStart = rawText.indexOf("{");
  const jsonEnd = rawText.lastIndexOf("}");
  if (!rawText || jsonStart === -1 || jsonEnd === -1) {
    throw new Error("Workers AI returned non-JSON verdict");
  }

  const parsed = JSON.parse(rawText.slice(jsonStart, jsonEnd + 1)) as unknown;
  return {
    verdict: JudgeVerdictSchema.parse(parsed),
    modelUsed: FALLBACK_WORKERS_AI_MODEL,
  };
}

export async function streamRoastVerdict(
  options: StreamJudgeOptions,
): Promise<JudgeExecutionResult> {
  const startedAt = Date.now();
  const built = buildJudgePrompt({
    match: options.match,
    theme: options.theme,
    outputLanguage: options.outputLanguage,
    shuffleSeed: options.shuffleSeed,
  });

  let emittedAnyPartial = false;
  try {
    const primaryRes = options.primaryRunner
      ? await options.primaryRunner(built, async (partial) => {
          emittedAnyPartial = true;
          await options.onPartial?.(partial, built.slotMapping);
        })
      : await runDefaultPrimary(options.env, built, async (partial) => {
          emittedAnyPartial = true;
          await options.onPartial?.(partial, built.slotMapping);
        });

    return {
      verdict: primaryRes.verdict,
      slotMapping: built.slotMapping,
      modelUsed: primaryRes.modelUsed ?? PRIMARY_GEMINI_MODEL,
      fallbackTier: "primary",
      latencyMs: Date.now() - startedAt,
      inputTokens: primaryRes.inputTokens,
      outputTokens: primaryRes.outputTokens,
      anonymizedInput: built.userPrompt,
    };
  } catch (primaryErr) {
    if (emittedAnyPartial) {
      await options.onReset?.("stream_error_fallback");
    }

    try {
      const fallbackRes = options.fallbackRunner
        ? await options.fallbackRunner(built)
        : await runDefaultWorkersAiFallback(options.env, built);

      return {
        verdict: fallbackRes.verdict,
        slotMapping: built.slotMapping,
        modelUsed: fallbackRes.modelUsed ?? FALLBACK_WORKERS_AI_MODEL,
        fallbackTier: "workers_ai",
        latencyMs: Date.now() - startedAt,
        anonymizedInput: built.userPrompt,
        errorMessage:
          primaryErr instanceof Error ? primaryErr.message : String(primaryErr),
      };
    } catch (fallbackErr) {
      const emergency = computeEmergencyVerdict(
        built.contestants,
        options.match.settings.budget,
        options.match.settings.maxSlots,
        options.outputLanguage,
      );

      return {
        verdict: emergency,
        slotMapping: built.slotMapping,
        modelUsed: "deterministic-emergency",
        fallbackTier: "emergency",
        latencyMs: Date.now() - startedAt,
        anonymizedInput: built.userPrompt,
        errorMessage:
          fallbackErr instanceof Error
            ? fallbackErr.message
            : String(fallbackErr),
      };
    }
  }
}
