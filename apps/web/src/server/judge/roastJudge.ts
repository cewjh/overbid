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

export const JUDGE_VERDICT_JSON_SCHEMA = {
  type: "object",
  required: [
    "contestant_roasts",
    "overall_commentary",
    "rankings",
    "winner_id",
  ],
  additionalProperties: false,
  properties: {
    contestant_roasts: {
      type: "array",
      minItems: 2,
      maxItems: 6,
      items: {
        type: "object",
        required: ["slot_id", "roast", "best_buy", "worst_overpay"],
        additionalProperties: false,
        properties: {
          slot_id: { type: "string", pattern: "^p[1-6]$" },
          roast: { type: "string", minLength: 1 },
          best_buy: { type: "string", minLength: 1 },
          worst_overpay: { type: "string", minLength: 1 },
        },
      },
    },
    overall_commentary: {
      type: "string",
      minLength: 1,
    },
    rankings: {
      type: "array",
      minItems: 2,
      maxItems: 6,
      items: {
        type: "object",
        required: ["slot_id", "score_0_to_100", "rank"],
        additionalProperties: false,
        properties: {
          slot_id: { type: "string", pattern: "^p[1-6]$" },
          score_0_to_100: { type: "number", minimum: 0, maximum: 100 },
          rank: { type: "integer", minimum: 1, maximum: 6 },
        },
      },
    },
    winner_id: {
      type: "string",
      pattern: "^p[1-6]$",
    },
  },
} satisfies Record<string, unknown>;

const SLOT_ID_PATTERN = /^p[1-6]$/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalizes minor structural drift in Workers AI fallback JSON (e.g. slot-keyed maps
 * instead of arrays, `score` alias, or missing `rank`) without fabricating prose/scores.
 */
export function normalizeWorkersAiVerdict(raw: unknown): unknown {
  if (!isPlainRecord(raw)) return raw;

  const normalized: Record<string, unknown> = { ...raw };

  if (isPlainRecord(raw.contestant_roasts)) {
    const entries = Object.entries(raw.contestant_roasts);
    if (
      entries.every(([k, v]) => SLOT_ID_PATTERN.test(k) && isPlainRecord(v))
    ) {
      normalized.contestant_roasts = entries.map(([slotId, entry]) => ({
        slot_id: slotId,
        ...(entry as Record<string, unknown>),
      }));
    }
  }

  let rankingsRaw = raw.rankings;
  if (isPlainRecord(rankingsRaw)) {
    const entries = Object.entries(rankingsRaw);
    if (
      entries.every(([k, v]) => SLOT_ID_PATTERN.test(k) && isPlainRecord(v))
    ) {
      rankingsRaw = entries.map(([slotId, entry]) => ({
        slot_id: slotId,
        ...(entry as Record<string, unknown>),
      }));
    }
  }

  if (Array.isArray(rankingsRaw)) {
    const mapped = rankingsRaw.map((item) => {
      if (!isPlainRecord(item)) return item;
      const copy: Record<string, unknown> = { ...item };
      if (copy.slot_id === undefined && typeof copy.id === "string") {
        copy.slot_id = copy.id;
      }
      if (
        copy.score_0_to_100 === undefined &&
        typeof copy.score === "number" &&
        Number.isFinite(copy.score)
      ) {
        copy.score_0_to_100 = copy.score;
      }
      return copy;
    });

    const needsRank = mapped.some(
      (item) => isPlainRecord(item) && typeof item.rank !== "number",
    );
    const allHaveScores = mapped.every(
      (item) =>
        isPlainRecord(item) &&
        typeof item.score_0_to_100 === "number" &&
        Number.isFinite(item.score_0_to_100),
    );

    if (needsRank && allHaveScores) {
      const sorted = [...(mapped as Array<Record<string, unknown>>)].sort(
        (a, b) => (b.score_0_to_100 as number) - (a.score_0_to_100 as number),
      );
      normalized.rankings = sorted.map((entry, idx) => ({
        ...entry,
        rank: idx + 1,
      }));
    } else {
      normalized.rankings = mapped;
    }
  }

  return normalized;
}

class WorkersAiFallbackError extends Error {
  readonly rawOutput?: string;

  constructor(message: string, rawOutput?: string) {
    super(message);
    this.name = "WorkersAiFallbackError";
    this.rawOutput = rawOutput;
  }
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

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
  primaryError?: string;
  fallbackError?: string;
  fallbackRawOutput?: string;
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

  const fallbackSchemaInstruction = [
    "Return ONLY valid JSON matching this exact structure (no markdown, no extra keys):",
    '{"contestant_roasts":[{"slot_id":"p1","roast":"...","best_buy":"...","worst_overpay":"..."}],"overall_commentary":"...","rankings":[{"slot_id":"p1","score_0_to_100":85,"rank":1}],"winner_id":"p1"}',
    "CRITICAL: Both contestant_roasts and rankings MUST be JSON arrays (not objects), and every rankings item MUST include slot_id, score_0_to_100 (0-100), and rank (1..N).",
  ].join("\n");

  const aiInput = {
    messages: [
      {
        role: "system" as const,
        content: `${built.systemPrompt}\n${fallbackSchemaInstruction}`,
      },
      { role: "user" as const, content: built.userPrompt },
    ],
    max_tokens: 1400,
    response_format: {
      type: "json_schema" as const,
      json_schema: {
        name: "judge_verdict",
        strict: true,
        schema: JUDGE_VERDICT_JSON_SCHEMA,
      },
    },
    chat_template_kwargs: { enable_thinking: false },
  };

  const response = env.AI_GATEWAY_ID
    ? await env.AI.run(FALLBACK_WORKERS_AI_MODEL, aiInput, {
        gateway: { id: env.AI_GATEWAY_ID },
      })
    : await env.AI.run(FALLBACK_WORKERS_AI_MODEL, aiInput);

  const rawText = extractWorkersAiChatText(response);

  const jsonStart = rawText.indexOf("{");
  const jsonEnd = rawText.lastIndexOf("}");
  if (!rawText || jsonStart === -1 || jsonEnd === -1) {
    throw new WorkersAiFallbackError(
      "Workers AI returned non-JSON verdict",
      rawText.slice(0, 1200),
    );
  }

  try {
    const parsed = JSON.parse(rawText.slice(jsonStart, jsonEnd + 1)) as unknown;
    const normalized = normalizeWorkersAiVerdict(parsed);
    return {
      verdict: JudgeVerdictSchema.parse(normalized),
      modelUsed: FALLBACK_WORKERS_AI_MODEL,
    };
  } catch (err) {
    throw new WorkersAiFallbackError(
      formatErrorMessage(err),
      rawText.slice(0, 1200),
    );
  }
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
    const primaryError = formatErrorMessage(primaryErr);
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
        errorMessage: primaryError,
        primaryError,
      };
    } catch (fallbackErr) {
      const fallbackError = formatErrorMessage(fallbackErr);
      const fallbackRawOutput =
        fallbackErr instanceof WorkersAiFallbackError
          ? fallbackErr.rawOutput
          : undefined;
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
        errorMessage: `primary: ${primaryError} | fallback: ${fallbackError}`,
        primaryError,
        fallbackError,
        fallbackRawOutput,
      };
    }
  }
}
