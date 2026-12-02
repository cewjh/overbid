import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { createAiGateway } from "ai-gateway-provider";
import {
  FALLBACK_WORKERS_AI_MODEL,
  PRIMARY_GEMINI_MODEL,
} from "../judge/roastJudge.js";
import type { SceneCompositionRequest } from "./renderer.js";

const DIRECTOR_SYSTEM_PROMPT = [
  "You write concise single-image editing prompts for FLUX.2 Klein 4B.",
  'Given a theme title, theme context, and a list of won items, write ONE single-paragraph visual edit prompt (45-70 words) to edit "image 0" (the base scene photograph).',
  "Strict rules:",
  "1. Start IMMEDIATELY with the main visual action editing image 0 (FLUX.2 prioritizes the opening words).",
  "2. Infer intelligently from the theme how items belong in image 0: if building or topping a central dish, object, vehicle, or character (such as a pizza, burger, cake, car, or outfit), apply EVERY item directly onto that central subject itself (sauces spread across the surface, cheeses melted on top, toppings resting directly on it, parts mounted on it); if furnishing a room, ship deck, bunker, or setting, place every item naturally in logical functional spots with balanced spacing.",
  '3. Strip any packaging, containers, or serving vessels implied by item names (tin, jar, box, bowl, bottle, squeeze bottle, mortar, carton, plate): describe ONLY the actual edible or physical contents integrated into the scene (e.g. "Osetra Caviar Tin" -> "glossy black caviar pearls"; "Chocolate Hazelnut Spread Jar" -> "ribbons of glossy chocolate-hazelnut spread").',
  "4. Include EVERY item from the list so each is clearly visible, true-to-scale, and naturally lit to match image 0.",
  "5. Use strictly positive visual descriptions. Output ONLY the raw prompt paragraph with zero quotes, markdown, labels, or explanations.",
].join("\n");

export interface DirectScenePromptOptions {
  env: Partial<Env>;
  req: SceneCompositionRequest;
  timeoutMs?: number;
  workersAiRunner?: (system: string, user: string) => Promise<string>;
  geminiRunner?: (system: string, user: string) => Promise<string>;
}

export interface DirectedScenePromptResult {
  prompt: string;
  directorModel: string;
}

export function normalizeDirectedPrompt(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 25 || cleaned.length > 900) {
    return null;
  }

  if (!/\bimage\s*0\b/i.test(cleaned)) {
    return `In image 0, ${cleaned}`;
  }

  return cleaned;
}

function buildDirectorUserPrompt(req: SceneCompositionRequest): string {
  const lines = [`Theme: ${req.themeTitleEn}`];
  const ctx = req.themeDescEn?.trim();
  if (ctx) {
    lines.push(`Theme context: ${ctx}`);
  }
  lines.push("Won items to integrate:");
  for (const item of req.items) {
    lines.push(`- ${item.nameEn}`);
  }
  return lines.join("\n");
}

function extractWorkersAiText(response: unknown): string {
  if (typeof response === "string") return response;
  if (
    typeof response === "object" &&
    response !== null &&
    "response" in response &&
    typeof (response as { response?: unknown }).response === "string"
  ) {
    return (response as { response: string }).response;
  }
  return "";
}

export async function directBaseSceneEditPrompt(
  opts: DirectScenePromptOptions,
): Promise<DirectedScenePromptResult | null> {
  const { env, req, timeoutMs = 6_000 } = opts;
  if (req.items.length === 0) {
    return null;
  }

  const userPrompt = buildDirectorUserPrompt(req);

  // Tier 1: Workers AI Llama 3.1 8B (free tier)
  if (opts.workersAiRunner || (env.AI && typeof env.AI.run === "function")) {
    try {
      const raw = opts.workersAiRunner
        ? await opts.workersAiRunner(DIRECTOR_SYSTEM_PROMPT, userPrompt)
        : extractWorkersAiText(
            await env.AI?.run(FALLBACK_WORKERS_AI_MODEL as keyof AiModels, {
              messages: [
                { role: "system", content: DIRECTOR_SYSTEM_PROMPT },
                { role: "user", content: userPrompt },
              ],
              max_tokens: 180,
              temperature: 0.3,
            }),
          );
      const normalized = normalizeDirectedPrompt(raw);
      if (normalized) {
        return {
          prompt: normalized,
          directorModel: FALLBACK_WORKERS_AI_MODEL,
        };
      }
    } catch {
      // Fall through to Gemini Tier 2
    }
  }

  // Tier 2: Google Gemini 3.5 Flash-Lite
  if (opts.geminiRunner || env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    try {
      let raw: string;
      if (opts.geminiRunner) {
        raw = await opts.geminiRunner(DIRECTOR_SYSTEM_PROMPT, userPrompt);
      } else {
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
        const res = await generateText({
          model,
          system: DIRECTOR_SYSTEM_PROMPT,
          prompt: userPrompt,
          temperature: 0.3,
          maxOutputTokens: 180,
          abortSignal: AbortSignal.timeout(timeoutMs),
        });
        raw = res.text;
      }

      const normalized = normalizeDirectedPrompt(raw);
      if (normalized) {
        return {
          prompt: normalized,
          directorModel: PRIMARY_GEMINI_MODEL,
        };
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  return null;
}
