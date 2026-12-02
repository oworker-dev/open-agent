import { createAgentSkillClient, readAgentSkillDirectory } from "@oworker/open-agent-host";
import { parseAgentRuntimeConfigSnapshot, type AgentRuntimeConfigSnapshot } from "@oworker/open-agent-contracts/runtime-config";

/** Host backend or deployment job; never send the management token to a browser. */
export async function publishKnowledge(input: {
  serviceUrl: string;
  getPublisherToken: () => Promise<string>;
  directory: string;
  baseConfig: AgentRuntimeConfigSnapshot;
}): Promise<AgentRuntimeConfigSnapshot> {
  const publisher = createAgentSkillClient({ baseUrl: input.serviceUrl, token: input.getPublisherToken });
  const skillRef = await publisher.publish(await readAgentSkillDirectory(input.directory));
  await publisher.inspect(skillRef);
  const extension = {
    id: "operations-knowledge", version: "1.0.0", kind: "skill" as const,
    label: "运营知识", description: "编写运营方案时，先按目录检索相关方法及原文。", skillRef,
  };
  const selected = { id: extension.id, version: extension.version };
  // Persist this small snapshot in the host configuration and sign it into session tokens.
  // Publish once per content change; do not upload again for each session or token refresh.
  return parseAgentRuntimeConfigSnapshot({
    ...input.baseConfig,
    extensions: [...(input.baseConfig.extensions ?? []).filter(item => item.id !== extension.id), extension],
    profile: {
      ...input.baseConfig.profile,
      allowedSkills: [...input.baseConfig.profile.allowedSkills.filter(item => item.id !== selected.id), selected],
      defaultSkills: [...input.baseConfig.profile.defaultSkills.filter(item => item.id !== selected.id), selected],
    },
  });
}
