import { parseAgentHostDeliverables } from "@oworker/open-agent-contracts/host-capability";
export function hostDeliverablesForMessage(message) {
    const items = new Map();
    for (const part of message.parts) {
        if (part.type !== "tool" || part.name !== "host_invoke" || part.state !== "completed" || !isRecord(part.output))
            continue;
        for (const item of parseAgentHostDeliverables(part.output.deliverables) ?? []) {
            const key = JSON.stringify([item.id, item.version]);
            if (!items.has(key))
                items.set(key, { kind: "host", ...item });
        }
    }
    return [...items.values()];
}
export function publicationVersionLabel(version) {
    const label = version?.trim();
    if (!label)
        return undefined;
    return /^\d/u.test(label) ? `v${label}` : label;
}
export function deliverableExpired(deliverable) {
    return Boolean(deliverable.expiresAt && Date.parse(deliverable.expiresAt) <= Date.now());
}
export function sessionPublicationsFromEvents(events) {
    const kinds = new Map();
    const publications = new Map();
    for (const event of events) {
        if (event.type === "call.requested") {
            const name = event.data.capability.name.toLowerCase().replaceAll("-", "_");
            if (["publish_artifact", "artifact_publish"].includes(name))
                kinds.set(event.data.callId, "artifact");
            if (["publish_preview", "website_preview"].includes(name))
                kinds.set(event.data.callId, "website-preview");
        }
        if (event.type !== "call.settled" || event.data.outcome !== "completed" || !isRecord(event.data.output))
            continue;
        const output = event.data.output;
        const kind = kinds.get(event.data.callId) ?? (output.kind === "artifact" || output.kind === "website-preview" ? output.kind : undefined);
        if (!kind)
            continue;
        const parsed = parseSessionDeliverables([{
                ...output,
                createdAt: output.createdAt ?? event.meta.at,
                id: kind === "artifact" ? output.artifactId : output.previewId,
                kind,
                sizeBytes: output.bytes ?? output.sizeBytes,
                title: kind === "artifact" ? output.filename : output.title ?? output.entrypoint ?? "Website preview",
            }])[0];
        if (parsed)
            publications.set(`${parsed.kind}:${parsed.id}`, parsed);
    }
    return [...publications.values()];
}
export async function loadSessionDeliverables({ client, endpoint = "/api/deliverables", fetcher = fetch, sessionId, signal, }) {
    const configuredHeaders = typeof client?.headers === "function" ? await client.headers() : client?.headers;
    const headers = new Headers(configuredHeaders);
    if (client?.auth && "bearer" in client.auth) {
        const bearer = typeof client.auth.bearer === "function" ? await client.auth.bearer() : client.auth.bearer;
        headers.set("authorization", `Bearer ${bearer}`);
    }
    const base = client?.host || (typeof window !== "undefined" ? window.location.origin : "http://localhost");
    const endpointUrl = new URL(resolveSessionDeliverableEndpoint(endpoint, sessionId), base);
    if (endpointUrl.protocol !== "http:" && endpointUrl.protocol !== "https:") {
        throw new Error("The deliverable endpoint must use HTTP(S).");
    }
    const response = await fetcher(endpointUrl, {
        credentials: "include",
        headers,
        signal,
    });
    if (!response.ok)
        throw new Error(`Deliverable list failed (${response.status}).`);
    return parseSessionDeliverables(await response.json());
}
export function resolveSessionDeliverableEndpoint(endpoint, sessionId) {
    if (typeof endpoint === "function")
        return endpoint(sessionId);
    const encoded = encodeURIComponent(sessionId);
    if (endpoint.includes("{sessionId}"))
        return endpoint.replaceAll("{sessionId}", encoded);
    if (endpoint.includes(":sessionId"))
        return endpoint.replaceAll(":sessionId", encoded);
    return `${endpoint}${endpoint.includes("?") ? "&" : "?"}sessionId=${encoded}`;
}
export function parseSessionDeliverables(payload) {
    const values = Array.isArray(payload)
        ? payload
        : isRecord(payload) && Array.isArray(payload.deliverables)
            ? payload.deliverables
            : [];
    const deliverables = [];
    for (const value of values.slice(0, 400)) {
        if (!isRecord(value))
            continue;
        const id = boundedText(value.id, 512);
        const alias = boundedText(value.alias, 160);
        const kind = value.kind;
        const title = boundedText(value.title, 255);
        const createdAt = boundedText(value.createdAt, 64);
        const url = safeResourceUrl(value.url);
        const sizeBytes = nonNegativeInteger(value.sizeBytes);
        if (!id || !title || !createdAt || !url || !isDeliverableKind(kind))
            continue;
        const expiresAt = boundedText(value.expiresAt, 64);
        const fileCount = typeof value.fileCount === "number" && Number.isSafeInteger(value.fileCount) && value.fileCount >= 0
            ? value.fileCount
            : undefined;
        const mediaType = boundedText(value.mediaType, 200);
        const version = boundedText(value.version, 80);
        deliverables.push({
            ...(alias ? { alias } : {}),
            createdAt,
            ...(expiresAt ? { expiresAt } : {}),
            ...(fileCount !== undefined ? { fileCount } : {}),
            id,
            kind,
            ...(mediaType ? { mediaType } : {}),
            ...(sizeBytes !== undefined ? { sizeBytes } : {}),
            title,
            url,
            ...(version ? { version } : {}),
        });
    }
    return deliverables;
}
export function mergeSessionDeliverables(deliverables, assets) {
    const merged = new Map();
    for (const deliverable of deliverables ?? []) {
        merged.set(`${deliverable.kind}:${deliverable.id}`, deliverable);
    }
    for (const asset of assets) {
        const deliverable = assetToDeliverable(asset);
        const key = `${deliverable.kind}:${deliverable.id}`;
        if (!merged.has(key))
            merged.set(key, deliverable);
    }
    return [...merged.values()];
}
export function splitSessionDeliverables(deliverables) {
    return {
        assets: deliverables.filter((deliverable) => deliverable.kind === "asset"),
        publications: deliverables.filter((deliverable) => deliverable.kind !== "asset"),
    };
}
function assetToDeliverable(asset) {
    return {
        createdAt: asset.createdAt ?? new Date(0).toISOString(),
        id: asset.assetId,
        kind: "asset",
        mediaType: asset.mediaType,
        sizeBytes: asset.sizeBytes,
        title: asset.filename,
        url: asset.previewUrl ?? asset.url ?? asset.downloadUrl ?? `/api/assets/${encodeURIComponent(asset.assetId)}`,
    };
}
function isDeliverableKind(value) {
    return value === "artifact" || value === "asset" || value === "website-preview";
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function boundedText(value, maxLength) {
    return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength ? value.trim() : undefined;
}
function nonNegativeInteger(value) {
    const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : Number.NaN;
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined;
}
function safeResourceUrl(value) {
    if (typeof value !== "string" || value.length === 0 || value.length > 4_096)
        return undefined;
    if (value.startsWith("/") && !value.startsWith("//"))
        return value;
    try {
        const parsed = new URL(value, typeof window !== "undefined" ? window.location.origin : "http://localhost");
        return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : undefined;
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=session-deliverables.js.map