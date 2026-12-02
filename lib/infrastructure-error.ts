/** Safe classifications for dependency errors; messages may contain signed URLs or credentials. */
export function infrastructureErrorDetails(error: unknown): {
  readonly name: string;
  readonly code?: string;
  readonly status?: number;
  readonly cause?: ReturnType<typeof infrastructureErrorDetails>;
  readonly errors?: readonly ReturnType<typeof infrastructureErrorDetails>[];
} {
  return classify(error, 0);
}

function classify(error: unknown, depth: number): ReturnType<typeof infrastructureErrorDetails> {
  const value = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const metadata = value.$metadata as Record<string, unknown> | undefined;
  const status = metadata?.httpStatusCode;
  return {
    name: safeToken(value.name) ?? "Error",
    ...(safeToken(value.code) ? { code: safeToken(value.code) } : {}),
    ...(typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599 ? { status } : {}),
    ...(value.cause && depth < 3 ? { cause: classify(value.cause, depth + 1) } : {}),
    ...(Array.isArray(value.errors) && depth < 3 ? { errors: value.errors.slice(0, 3).map((entry) => classify(entry, depth + 1)) } : {}),
  };
}

function safeToken(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-zA-Z0-9_.:-]{1,80}$/u.test(value) ? value : undefined;
}
