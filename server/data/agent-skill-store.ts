import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, link, unlink, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { AGENT_STORED_SKILL_LIMITS, type AgentRuntimeSkillPackage, type AgentRuntimeSkillReference } from "@oworker/open-agent-contracts/runtime-config";
import { agentSkillObjectKey, decodeAgentSkillPackage, encodeAgentSkillPackage, type AgentSkillNamespace } from "../../lib/agent-skill-packages.ts";

export interface AgentSkillStore {
  publish(namespace: AgentSkillNamespace, skill: unknown): Promise<AgentRuntimeSkillReference>;
  load(namespace: AgentSkillNamespace, reference: AgentRuntimeSkillReference): Promise<AgentRuntimeSkillPackage>;
}

type Objects = {
  get(key: string): Promise<Uint8Array>;
  put(key: string, bytes: Uint8Array): Promise<void>;
};

/** Immutable objects are retained independently of temporary attachment TTLs. */
export function createAgentSkillStore(objects: Objects): AgentSkillStore {
  // Bound encoded bytes and entry count; text may use more heap than its UTF-8 representation.
  // Do not put package bodies in ctx.memo.
  const cache = new Map<string, { skill: AgentRuntimeSkillPackage; bytes: number }>();
  const loading = new Map<string, Promise<AgentRuntimeSkillPackage>>();
  const maxCacheBytes = 64 * 1024 * 1024;
  let cacheBytes = 0;
  return {
    async publish(namespace, value) {
      const { bytes, sha256 } = encodeAgentSkillPackage(value);
      await objects.put(agentSkillObjectKey(namespace, sha256), bytes);
      return { sha256 };
    },
    async load(namespace, reference) {
      const key = agentSkillObjectKey(namespace, reference.sha256);
      const cached = cache.get(key);
      if (cached) {
        cache.delete(key);
        cache.set(key, cached);
        return cached.skill;
      }
      const pending = loading.get(key);
      if (pending) return pending;
      // Bound concurrent cold reads instead of buffering arbitrary numbers of large packages.
      if (loading.size >= 2) throw new Error("Skill storage is busy; retry the request.");
      const operation = (async () => {
        const bytes = await objects.get(key);
        const skill = decodeAgentSkillPackage(bytes, reference.sha256);
        while ((cacheBytes + bytes.byteLength > maxCacheBytes || cache.size >= 128) && cache.size) {
          const [oldKey, old] = cache.entries().next().value!;
          cache.delete(oldKey);
          cacheBytes -= old.bytes;
        }
        cache.set(key, { skill, bytes: bytes.byteLength });
        cacheBytes += bytes.byteLength;
        return skill;
      })();
      loading.set(key, operation);
      try { return await operation; } finally { loading.delete(key); }
    },
  };
}

export function createFilesystemAgentSkillStore(root: string): AgentSkillStore {
  return createAgentSkillStore({
    async get(key) {
      const path = resolve(root, key);
      if ((await stat(path)).size > AGENT_STORED_SKILL_LIMITS.requestBytes) throw new Error("Stored Skill is too large.");
      return readFile(path);
    },
    async put(key, bytes) {
      const path = resolve(root, key);
      await mkdir(dirname(path), { recursive: true, mode: 0o700 });
      const temporary = `${path}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 });
        try { await link(temporary, path); } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
          const existing = await readFile(path);
          if (!existing.equals(Buffer.from(bytes))) throw new Error("Stored Skill content conflict.");
        }
      } finally { await unlink(temporary).catch(() => undefined); }
    },
  });
}

export function createS3AgentSkillStore(bucket: string, client: Pick<S3Client, "send">): AgentSkillStore {
  return createAgentSkillStore({
    async get(key) {
      const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(60_000) });
      if (Number(result.ContentLength) > AGENT_STORED_SKILL_LIMITS.requestBytes || !result.Body) {
        (result.Body as { destroy?: () => void } | undefined)?.destroy?.();
        throw new Error("Invalid stored Skill size/body.");
      }
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of result.Body as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > AGENT_STORED_SKILL_LIMITS.requestBytes) throw new Error("Stored Skill exceeds the size limit.");
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    },
    async put(key, bytes) {
      try {
        await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: "application/json", IfNoneMatch: "*" }), { abortSignal: AbortSignal.timeout(60_000) });
      } catch (error) {
        if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 412) throw error;
        // An existing key is idempotent only if its content still matches.
        const existing = await this.get(key);
        if (!Buffer.from(existing).equals(Buffer.from(bytes))) throw new Error("Stored Skill content conflict.");
      }
    },
  });
}

let store: AgentSkillStore | undefined;
export function agentSkillStoreFromEnvironment(): AgentSkillStore {
  if (store) return store;
  const env = process.env;
  if (env.AGENT_ASSET_STORAGE_BACKEND === "s3") {
    const required = (name: string, fallback: string) => {
      const value = env[name]?.trim() || env[fallback]?.trim();
      if (!value) throw new Error(`${name} is required for stored Skills.`);
      return value;
    };
    const client = new S3Client({
      region: env.AGENT_ASSET_S3_REGION || env.S3_REGION || "us-east-1",
      endpoint: env.AGENT_ASSET_S3_ENDPOINT || env.S3_ENDPOINT,
      forcePathStyle: env.AGENT_ASSET_S3_FORCE_PATH_STYLE !== "false",
      credentials: {
        accessKeyId: required("AGENT_ASSET_S3_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID"),
        secretAccessKey: required("AGENT_ASSET_S3_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY"),
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
    store = createS3AgentSkillStore(required("AGENT_ASSET_S3_BUCKET", "S3_BUCKET"), client);
  } else {
    if (env.NODE_ENV === "production") throw new Error("Stored Skills require the S3 asset backend in production.");
    store = createFilesystemAgentSkillStore(resolve(env.AGENT_SKILL_STORAGE_PATH || ".eve/skill-store"));
  }
  return store;
}
