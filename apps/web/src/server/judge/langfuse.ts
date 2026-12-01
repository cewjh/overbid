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
}

function toHexId(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Lightweight zero-dependency Langfuse OTLP HTTP exporter for Cloudflare Workers.
 * Designed strictly for ctx.waitUntil(...) and fails open on any error.
 */
export async function sendJudgeTraceToLangfuse(
  env: {
    LANGFUSE_BASE_URL?: string;
    LANGFUSE_HOST?: string;
    LANGFUSE_PUBLIC_KEY?: string;
    LANGFUSE_SECRET_KEY?: string;
  },
  payload: LangfuseTracePayload,
  fetchFn: typeof fetch = fetch,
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
