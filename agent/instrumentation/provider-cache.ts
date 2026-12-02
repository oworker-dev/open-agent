import { OTLPHttpJsonTraceExporter, OTLPHttpProtoTraceExporter } from "@vercel/otel";
import { disableInstrumentation } from "eve/instrumentation";
import { otelIntegration } from "eve/instrumentation/otel";

export default process.env.AGENT_PROVIDER_CACHE_DIAGNOSTICS === "1"
  ? cacheDiagnosticsExport()
  : disableInstrumentation();

function cacheDiagnosticsExport() {
  const baseEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  const url = process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim()
    || (baseEndpoint ? new URL("v1/traces", baseEndpoint.replace(/\/?$/, "/")).href : undefined);
  const protocol = process.env.OTEL_EXPORTER_OTLP_TRACES_PROTOCOL?.trim()
    || process.env.OTEL_EXPORTER_OTLP_PROTOCOL?.trim() || "http/protobuf";
  if (!url || (protocol !== "http/json" && protocol !== "http/protobuf")) {
    return disableInstrumentation();
  }

  const Exporter = protocol === "http/json" ? OTLPHttpJsonTraceExporter : OTLPHttpProtoTraceExporter;
  return otelIntegration({
    traceExporter: new Exporter({
      url,
      headers: {
        ...parseHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS),
        ...parseHeaders(process.env.OTEL_EXPORTER_OTLP_TRACES_HEADERS),
      },
    }),
    exportPolicy: {
      span: ({ name }) => ({
        emit: name === "open_agent.provider.cache" || name === "open_agent.provider.cache_usage" || name.startsWith("chat "),
      }),
    },
  });
}

function parseHeaders(value: string | undefined): Record<string, string> {
  return Object.fromEntries((value ?? "").split(",").flatMap((entry) => {
    const separator = entry.indexOf("=");
    if (separator < 1) return [];
    const name = entry.slice(0, separator).trim().toLowerCase();
    if (!name) return [];
    try {
      return [[name, decodeURIComponent(entry.slice(separator + 1).trim())]];
    } catch {
      return [];
    }
  }));
}
