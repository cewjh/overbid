import type { JudgeVerdict, Locale } from "@overbid/game-core";

export interface LangfuseTracePayload {
  roomCode: string;
  matchId: string;
  themeSlug: string;
  outputLanguage: Locale;
  model: string;
  fallbackTier: "primary" | "workers_ai" | "emergency";
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  anonymizedInput: string;
  verdict: JudgeVerdict;
  errorMessage?: string;
  primaryError?: string;
  fallbackError?: string;
  fallbackRawOutput?: string;
}

function toHexId(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface SceneRenderLangfusePayload {
  roomCode: string;
  matchId: string;
  themeSlug: string;
  themeTitleEn: string;
  playerId: string;
  itemNames: string[];
  directorModel: string;
  directorLatencyMs: number;
  directedPrompt?: string;
  renderModel: string;
  renderLatencyMs: number;
  renderPrompt: string;
  imageR2Key?: string;
  imageUrl?: string;
  contentType?: string;
  imageByteLength?: number;
  errorMessage?: string;
}

interface LangfuseEnvConfig {
  LANGFUSE_BASE_URL?: string;
  LANGFUSE_HOST?: string;
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_SECRET_KEY?: string;
}

async function postOtlpTraces(
  env: LangfuseEnvConfig,
  otlpBody: Record<string, unknown>,
  fetchFn: typeof fetch,
): Promise<boolean> {
  const publicKey = env.LANGFUSE_PUBLIC_KEY;
  const secretKey = env.LANGFUSE_SECRET_KEY;
  const baseUrl = (
    env.LANGFUSE_BASE_URL ??
    env.LANGFUSE_HOST ??
    "https://cloud.langfuse.com"
  ).replace(/\/+$/, "");

  if (!publicKey || !secretKey) {
    return false;
  }

  try {
    const auth = btoa(`${publicKey}:${secretKey}`);
    const response = await fetchFn(`${baseUrl}/api/public/otel/v1/traces`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
        "x-langfuse-ingestion-version": "4",
      },
      body: JSON.stringify(otlpBody),
    });

    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Lightweight zero-dependency Langfuse OTLP HTTP exporter for Cloudflare Workers.
 * Designed strictly for ctx.waitUntil(...) and fails open on any error.
 */
export async function sendJudgeTraceToLangfuse(
  env: LangfuseEnvConfig,
  payload: LangfuseTracePayload,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const endNs = BigInt(Date.now()) * 1_000_000n;
    const durationNs =
      BigInt(Math.max(1, Math.round(payload.latencyMs))) * 1_000_000n;
    const startNs = endNs - durationNs;

    const attributes = [
      { key: "service.name", value: { stringValue: "overbid-edge" } },
      { key: "langfuse.session.id", value: { stringValue: payload.roomCode } },
      { key: "langfuse.trace.name", value: { stringValue: "roast-judge" } },
      {
        key: "langfuse.observation.type",
        value: { stringValue: "generation" },
      },
      { key: "gen_ai.request.model", value: { stringValue: payload.model } },
      {
        key: "gen_ai.usage.input_tokens",
        value: { intValue: String(payload.inputTokens ?? 0) },
      },
      {
        key: "gen_ai.usage.output_tokens",
        value: { intValue: String(payload.outputTokens ?? 0) },
      },
      { key: "overbid.match_id", value: { stringValue: payload.matchId } },
      { key: "overbid.theme_slug", value: { stringValue: payload.themeSlug } },
      {
        key: "overbid.output_language",
        value: { stringValue: payload.outputLanguage },
      },
      {
        key: "overbid.fallback_tier",
        value: { stringValue: payload.fallbackTier },
      },
      {
        key: "langfuse.observation.input",
        value: { stringValue: payload.anonymizedInput },
      },
      {
        key: "langfuse.observation.output",
        value: { stringValue: JSON.stringify(payload.verdict) },
      },
      ...(payload.primaryError
        ? [
            {
              key: "overbid.primary_error",
              value: { stringValue: payload.primaryError.slice(0, 1200) },
            },
          ]
        : []),
      ...(payload.fallbackError
        ? [
            {
              key: "overbid.fallback_error",
              value: { stringValue: payload.fallbackError.slice(0, 1200) },
            },
          ]
        : []),
      ...(payload.fallbackRawOutput
        ? [
            {
              key: "overbid.fallback_raw_output",
              value: { stringValue: payload.fallbackRawOutput.slice(0, 1200) },
            },
          ]
        : []),
    ];

    const otlpBody = {
      resourceSpans: [
        {
          resource: {
            attributes: [
              { key: "service.name", value: { stringValue: "overbid-edge" } },
            ],
          },
          scopeSpans: [
            {
              scope: { name: "overbid.roast_judge", version: "1.0.0" },
              spans: [
                {
                  traceId: toHexId(16),
                  spanId: toHexId(8),
                  name: "overbid.roast_judge.verdict",
                  kind: 3,
                  startTimeUnixNano: startNs.toString(),
                  endTimeUnixNano: endNs.toString(),
                  attributes,
                  status: payload.errorMessage
                    ? { code: 2, message: payload.errorMessage }
                    : { code: 1 },
                },
              ],
            },
          ],
        },
      ],
    };

    return await postOtlpTraces(env, otlpBody, fetchFn);
  } catch {
    return false;
  }
}

export async function sendSceneRenderTraceToLangfuse(
  env: LangfuseEnvConfig,
  payload: SceneRenderLangfusePayload,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const traceId = toHexId(16);
    const renderEndNs = BigInt(Date.now()) * 1_000_000n;
    const renderDurationNs =
      BigInt(Math.max(1, Math.round(payload.renderLatencyMs))) * 1_000_000n;
    const renderStartNs = renderEndNs - renderDurationNs;

    const directorEndNs = renderStartNs;
    const directorDurationNs =
      BigInt(Math.max(1, Math.round(payload.directorLatencyMs))) * 1_000_000n;
    const directorStartNs = directorEndNs - directorDurationNs;

    const otlpBody = {
      resourceSpans: [
        {
          resource: {
            attributes: [
              { key: "service.name", value: { stringValue: "overbid-edge" } },
            ],
          },
          scopeSpans: [
            {
              scope: { name: "overbid.scene_render", version: "1.0.0" },
              spans: [
                {
                  traceId,
                  spanId: toHexId(8),
                  name: "overbid.scene.prompt_director",
                  kind: 3,
                  startTimeUnixNano: directorStartNs.toString(),
                  endTimeUnixNano: directorEndNs.toString(),
                  attributes: [
                    {
                      key: "service.name",
                      value: { stringValue: "overbid-edge" },
                    },
                    {
                      key: "langfuse.session.id",
                      value: { stringValue: payload.roomCode },
                    },
                    {
                      key: "langfuse.trace.name",
                      value: { stringValue: "scene-render" },
                    },
                    {
                      key: "langfuse.observation.type",
                      value: { stringValue: "generation" },
                    },
                    {
                      key: "gen_ai.request.model",
                      value: { stringValue: payload.directorModel },
                    },
                    {
                      key: "overbid.match_id",
                      value: { stringValue: payload.matchId },
                    },
                    {
                      key: "overbid.theme_slug",
                      value: { stringValue: payload.themeSlug },
                    },
                    {
                      key: "overbid.player_id",
                      value: { stringValue: payload.playerId },
                    },
                    {
                      key: "langfuse.observation.input",
                      value: {
                        stringValue: JSON.stringify({
                          theme: payload.themeTitleEn,
                          items: payload.itemNames,
                        }),
                      },
                    },
                    {
                      key: "langfuse.observation.output",
                      value: {
                        stringValue:
                          payload.directedPrompt ?? "(deterministic-fallback)",
                      },
                    },
                  ],
                  status: { code: 1 },
                },
                {
                  traceId,
                  spanId: toHexId(8),
                  name: "overbid.scene.image_render",
                  kind: 3,
                  startTimeUnixNano: renderStartNs.toString(),
                  endTimeUnixNano: renderEndNs.toString(),
                  attributes: [
                    {
                      key: "service.name",
                      value: { stringValue: "overbid-edge" },
                    },
                    {
                      key: "langfuse.session.id",
                      value: { stringValue: payload.roomCode },
                    },
                    {
                      key: "langfuse.trace.name",
                      value: { stringValue: "scene-render" },
                    },
                    {
                      key: "langfuse.observation.type",
                      value: { stringValue: "generation" },
                    },
                    {
                      key: "gen_ai.request.model",
                      value: { stringValue: payload.renderModel },
                    },
                    {
                      key: "overbid.match_id",
                      value: { stringValue: payload.matchId },
                    },
                    {
                      key: "overbid.theme_slug",
                      value: { stringValue: payload.themeSlug },
                    },
                    {
                      key: "overbid.player_id",
                      value: { stringValue: payload.playerId },
                    },
                    {
                      key: "overbid.image_r2_key",
                      value: { stringValue: payload.imageR2Key ?? "" },
                    },
                    {
                      key: "overbid.content_type",
                      value: { stringValue: payload.contentType ?? "" },
                    },
                    {
                      key: "overbid.image_bytes",
                      value: { intValue: String(payload.imageByteLength ?? 0) },
                    },
                    {
                      key: "langfuse.observation.input",
                      value: { stringValue: payload.renderPrompt },
                    },
                    {
                      key: "langfuse.observation.output",
                      value: {
                        stringValue:
                          payload.imageUrl ?? payload.errorMessage ?? "failed",
                      },
                    },
                  ],
                  status: payload.errorMessage
                    ? { code: 2, message: payload.errorMessage }
                    : { code: 1 },
                },
              ],
            },
          ],
        },
      ],
    };

    return await postOtlpTraces(env, otlpBody, fetchFn);
  } catch {
    return false;
  }
}
