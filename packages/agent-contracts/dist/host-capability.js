export const AGENT_HOST_CAPABILITY_CONTRACT_VERSION = "0.1.0-draft";
export function parseAgentHostDeliverables(value) {
    if (!Array.isArray(value) || !value.length || value.length > 24)
        return undefined;
    const items = [];
    for (const item of value) {
        if (!item || typeof item !== "object" || Array.isArray(item))
            return undefined;
        const id = boundedText(item.id, 240);
        const title = boundedText(item.title, 255);
        const mediaType = boundedText(item.mediaType, 127);
        const url = resourceUrl(item.url);
        const version = boundedText(item.version, 120);
        const description = boundedText(item.description, 500);
        const thumbnailUrl = resourceUrl(item.thumbnailUrl);
        const downloadUrl = resourceUrl(item.downloadUrl);
        if (!id || !title || !mediaType || !/^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/u.test(mediaType) || !url ||
            (item.version !== undefined && !version) || (item.description !== undefined && !description) ||
            (item.thumbnailUrl !== undefined && !thumbnailUrl) || (item.downloadUrl !== undefined && !downloadUrl)) {
            return undefined;
        }
        items.push({
            id, title, mediaType, url,
            ...(version ? { version } : {}),
            ...(description ? { description } : {}),
            ...(thumbnailUrl ? { thumbnailUrl } : {}),
            ...(downloadUrl ? { downloadUrl } : {}),
        });
    }
    return items;
}
function boundedText(value, maximum) {
    return typeof value === "string" && value.length <= maximum && value.trim() ? value.trim() : undefined;
}
function resourceUrl(value) {
    const url = boundedText(value, 1024);
    if (!url || /[\\\s\u0000-\u001f\u007f]/u.test(url))
        return undefined;
    if (url.startsWith("/") && !url.startsWith("//"))
        return url;
    try {
        const parsed = new URL(url);
        if (parsed.protocol === "https:" && !parsed.username && !parsed.password)
            return url;
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=host-capability.js.map