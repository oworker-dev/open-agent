import { defineDynamic, defineSkill, type DynamicContext } from "eve/skills";
import {
  agentExtensionCatalogForConfig,
  resolveAgentRunPolicy,
  runtimeExtensionForRef,
} from "../../lib/agent-extension-catalog.ts";
import { readAgentRunPolicy, registeredRunPolicy } from "../lib/run-policy.ts";
import { createPostgresAgentExtensionStoreFromEnvironment } from "../../server/data/agent-extension-store.ts";
import { readAgentRuntimeConfig } from "../lib/runtime-config.ts";
import { agentSkillStoreFromEnvironment } from "../../server/data/agent-skill-store.ts";
import { agentSkillNamespace } from "../../lib/agent-skill-packages.ts";
import { definePublishedSkill } from "../lib/published-skill.ts";

const SOFTWARE_TASK = {
  id: "software-task",
  version: "1.0.0",
} as const;
const extensionStore = createPostgresAgentExtensionStoreFromEnvironment();

async function resolvePublishedSkills(ctx: DynamicContext) {
  const attributes = ctx.session.auth.current?.attributes;
  const config = readAgentRuntimeConfig(ctx);
  const policy = resolveAgentRunPolicy(
    {
      profileId: config.profile.id,
      version: config.profile.version,
    },
    registeredRunPolicy.get() ?? readAgentRunPolicy(ctx),
    undefined,
    config,
  );
  const tenantId = attributes?.tenantId;
  if (extensionStore && typeof tenantId === "string" && tenantId.trim()) {
    await ctx.memo(["policy", ctx.turn?.id ?? null, tenantId, policy], async () => {
      await extensionStore.assertPolicyAllowed(tenantId, policy, agentExtensionCatalogForConfig(config));
      return true;
    });
  }
  const entries = [];
  let storedBytes = 0;
  for (const skill of policy.skills ?? []) {
    const runtimeExtension = runtimeExtensionForRef(config, "skill", skill);
    if (runtimeExtension?.skillRef) {
      const namespace = agentSkillNamespace(ctx.session.auth.initiator ?? ctx.session.auth.current);
      const content = await agentSkillStoreFromEnvironment().load(namespace, runtimeExtension.skillRef);
      storedBytes += Buffer.byteLength(JSON.stringify(content));
      if (storedBytes > 64 * 1024 * 1024) throw new Error("Selected Skill packages exceed the session size limit.");
      entries.push([skill.id, definePublishedSkill({ ...runtimeExtension, skill: content })]);
    } else if (runtimeExtension?.skill) {
      entries.push([skill.id, definePublishedSkill(runtimeExtension)]);
    } else if (skill.id === SOFTWARE_TASK.id && skill.version === SOFTWARE_TASK.version) {
      entries.push(["software-task", defineSkill({
        description: "Use when implementing, debugging, reviewing, or validating a software change in the workspace.",
        content: "Inspect the repository instructions and current state before editing. Preserve unrelated changes. Prefer existing project patterns and small, coherent tests and run the narrowest useful validation first, then the broader project checks required by the risk. Report what changed, what was verified, and any remaining uncertainty.",
      })]);
    }
  }
  const resolved = Object.fromEntries(entries);
  return Object.keys(resolved).length ? resolved : null;
}

export default defineDynamic(resolvePublishedSkills);
