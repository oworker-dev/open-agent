import { createHmac, randomBytes } from "node:crypto";
import { context, trace, TraceFlags, type Context } from "@opentelemetry/api";
import type { LanguageModelMiddleware } from "ai";

const DEFAULT_PROVIDER_HTTP_TIMEOUT_MS = 600_000;
const processFingerprintKey = randomBytes(32);

export function readProviderHttpTimeoutMs(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): number {
  const configured = environment.AGENT_PROVIDER_HTTP_TIMEOUT_MS?.trim();
  if (!configured) return DEFAULT_PROVIDER_HTTP_TIMEOUT_MS;
  const timeout = Number(configured);
  if (!Number.isInteger(timeout) || timeout < 1_000 || timeout > 900_000) {
    throw new Error(
      "AGENT_PROVIDER_HTTP_TIMEOUT_MS must be an integer from 1000 to 900000.",
    );
  }
  return timeout;
}

export function createProviderFetch(
  timeoutMs = readProviderHttpTimeoutMs(),
  fetchImplementation: typeof fetch = globalThis.fetch,
  cacheDiagnostics = process.env.AGENT_PROVIDER_CACHE_DIAGNOSTICS === "1",
): typeof fetch {
  const fingerprintKey = cacheDiagnostics ? readFingerprintKey() : processFingerprintKey;
  return async (input, init) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal
      ? AbortSignal.any([init.signal, timeoutSignal])
      : timeoutSignal;
    const span = cacheDiagnostics && typeof init?.body === "string"
      ? trace.getTracer("open-agent.provider").startSpan("open_agent.provider.cache")
      : undefined;

    try {
      const request = span?.isRecording() ? responsesRequest(init?.body, fingerprintKey) : undefined;
      if (request) span?.setAttributes(request);
      const response = await fetchImplementation(input, { ...init, signal });
      if (request) {
        span?.setAttributes({
          "http.response.status_code": response.status,
          "open_agent.provider.request_id": requestId(response.headers, "x-request-id"),
          "open_agent.provider.upstream_request_id": requestId(response.headers, "x-upstream-request-id"),
        });
      }
      return response;
    } finally {
      span?.end();
    }
  };
}

export const providerCacheUsageMiddleware: LanguageModelMiddleware = {
  specificationVersion: "v4",
  wrapGenerate: async ({ doGenerate }) => {
    const parent = context.active();
    const result = await doGenerate();
    if (sampledModelSpan(parent)) recordCacheUsage(parent, result.usage.raw);
    return result;
  },
  wrapStream: async ({ doStream }) => {
    const parent = context.active();
    const result = await doStream();
    if (!sampledModelSpan(parent)) return result;
    type StreamPart = typeof result.stream extends ReadableStream<infer Part> ? Part : never;
    return {
      ...result,
      stream: result.stream.pipeThrough(new TransformStream<StreamPart, StreamPart>({
        transform(part, controller) {
          if (part.type === "finish") recordCacheUsage(parent, part.usage.raw);
          controller.enqueue(part);
        },
      })),
    };
  },
};

function sampledModelSpan(parent: Context): boolean {
  return Boolean((trace.getSpanContext(parent)?.traceFlags ?? 0) & TraceFlags.SAMPLED);
}

function recordCacheUsage(parent: Context, raw: unknown) {
  const details = readField(raw, "input_tokens_details");
  const cachedTokens = readField(details, "cached_tokens");
  const validCachedTokens = typeof cachedTokens === "number" && Number.isSafeInteger(cachedTokens) && cachedTokens >= 0;
  trace.getTracer("open-agent.provider").startSpan("open_agent.provider.cache_usage", {
    attributes: {
      "open_agent.provider.cached_tokens_reported": validCachedTokens,
      "open_agent.provider.cached_tokens": validCachedTokens ? cachedTokens : undefined,
    },
  }, parent).end();
}

function readField(value: unknown, name: string): unknown {
  return value && typeof value === "object" ? (value as Record<string, unknown>)[name] : undefined;
}

function readFingerprintKey(): Buffer {
  const configured = process.env.AGENT_PROVIDER_CACHE_DIAGNOSTICS_KEY?.trim();
  if (!configured) return processFingerprintKey;
  if (!/^[0-9a-f]{64}$/i.test(configured)) {
    throw new Error("AGENT_PROVIDER_CACHE_DIAGNOSTICS_KEY must be a 32-byte key encoded as hexadecimal.");
  }
  return Buffer.from(configured, "hex");
}

function requestId(headers: Headers, name: string): string | undefined {
  const value = headers.get(name);
  return value && /^[\w.:-]{1,128}$/.test(value) ? value : undefined;
}

function responsesRequest(body: RequestInit["body"], key: Buffer) {
  if (typeof body !== "string") return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== "object") return;
  const { input, prompt_cache_key: cacheKey, ...envelope } = parsed as Record<string, unknown>;
  if (typeof envelope.model !== "string" || !Array.isArray(input)) return;

  let prefix = fingerprint(key, "input", "");
  let nextCheckpoint = 1;
  const checkpoints: string[] = [];
  // Checkpoints at common lengths allow prefix comparison across growing requests.
  for (const [index, item] of input.entries()) {
    const count = index + 1;
    prefix = fingerprint(key, prefix, JSON.stringify(item));
    if (count === nextCheckpoint) nextCheckpoint *= 2;
    else if (count <= input.length - 8) continue;
    checkpoints.push(`${count}:${prefix}`);
  }
  return {
    "gen_ai.request.model": envelope.model,
    "open_agent.provider.fingerprint_scope": fingerprint(key, "scope", ""),
    "open_agent.provider.cache_key_fingerprint": typeof cacheKey === "string"
      ? fingerprint(key, "cache_key", cacheKey)
      : undefined,
    "open_agent.provider.envelope_fingerprint": fingerprint(key, "envelope", JSON.stringify(envelope)),
    "open_agent.provider.input_items": input.length,
    "open_agent.provider.input_prefixes": checkpoints,
  };
}

function fingerprint(key: Buffer, domain: string, value: string): string {
  return createHmac("sha256", key).update(domain).update("\0").update(value)
    .digest("base64url").slice(0, 22);
}
