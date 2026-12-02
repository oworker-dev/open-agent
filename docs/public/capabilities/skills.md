---
title: Skills 与扩展生命周期
description: 管理指令与支持文件，区分可发现、已启用、被授权和真正可执行。
---

# Skills 与扩展生命周期

Skill 是按需使用的任务方法和支持资料，不是新的权限系统。它可以教模型如何完成工作，但不会注册任意代码、签发凭据或绕过工具限制。

## 部署级 Skill

在 `agent/skills/<name>/SKILL.md` 定义名称、说明和步骤，支持文件放在同目录。按安装 Eve 的 Skills 指南组织文件；在 `lib/agent-extension-catalog.ts` 的 AGENT_EXTENSION_CATALOG 注册 kind=skill、精确 id/version、published 状态与租户默认状态，再由 profile 的 allowedSkills/defaultSkills 和运行 policy 选择。修改部署文件或静态目录后重新构建，不要只改 UI 扩展列表。

```md
---
name: project-review
description: 检查项目计划的目标、证据和风险。
---

先明确目标与约束，再核对依据，最后输出可执行的下一步。
缺少资料时说明缺口；不要把建议写成已经保存的业务事实。
```

## Runtime Config 内联 Skill

宿主可以在无凭据 Runtime Config 中声明受约束的 Skill 内容：

```json
{
  "id": "project-review",
  "version": "1.0.0",
  "kind": "skill",
  "label": "项目审查",
  "description": "核对目标、依据和风险。",
  "skill": {
    "markdown": "先核对目标与证据，再输出建议。"
  }
}
```

放入 `extensions`，并在 profile 的 `allowedSkills` / `defaultSkills` 中引用匹配 id/version。支持文件可用 UTF-8 字符串或 `{ "encoding": "base64", "data": "..." }`。解析器限制体积、数量和路径，禁止路径穿越和用文件列表覆盖 `SKILL.md`。确切类型与限制见 [Runtime Config 类型](../reference/sdk-contracts.md)。

## 四个不同状态

1. **可发现**：存在于部署或合法配置目录。
2. **已启用**：租户级扩展状态允许使用。
3. **已授权**：profile 与本次 policy 允许精确 id/version。
4. **可执行**：所需工具、连接、凭据与网络都可用。

展示“available”并不保证上游服务可达。撤销后的新使用应拒绝；已发生的动作不是通过撤销自动回滚。

## 管理接口

`GET /api/agent/extensions` 列表，`PUT /api/agent/extensions/:id/:version` 启用，`DELETE` 撤销。三个接口都要求 `agent.extensions.manage`，属于宿主授予的管理 scope，项目没有额外的管理员产品或审核后台。

MCP credentialRef 只是服务端凭据引用，不能传真实 token。宿主不能依靠这组接口创建未经编译的 MCP adapter。接入方法见 [MCP](mcp.md)，请求形状见 [HTTP 参考](../reference/http.md)。

## 宿主发布文件包：正文不进入 JWT

较大的知识资料沿用标准 Skill 目录，不需要向量服务或专用检索 API：

```text
operations-knowledge/
  SKILL.md
  references/
    index.md
    methods.md
  scripts/
    search.sh
```

`SKILL.md` 写任务触发条件、目录及检索步骤；模型按需使用 `read_file`、`bash` 和可用的 `rg` 检索支持文件。不要把所有原文放入 Skill 正文。标准 frontmatter 会由 Eve 规范化，运行时广告使用 extension 的 description；执行脚本用 `bash scripts/search.sh`，文件包不保留可执行位。

宿主后端用发布 token 上传一次，服务计算不可变 SHA-256；把小型 `skillRef` 放入 runtime config。发布和检查要求 `agent.extensions.manage` 以及签名属性 `hostId`、`tenantId`。命名空间由已验证的 issuer、hostId、tenantId 决定，不能由请求 body 或引用自行指定。同一命名空间内的会话可使用该资料，**不是逐用户 ACL**；宿主只能向获准用户签发包含该引用的配置。跨宿主、租户和签发者即使知道摘要也无法读取。

<!-- example: publish-skill.ts -->
```ts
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
```
<!-- /example -->

发布成功为 `201 { ok: true, skillRef: { sha256 }, status: "available" }`。`GET /api/agent/skills/:sha256` 检查源内容可用性，不返回正文。相同内容和文件顺序变化得到相同摘要，可安全重试；正文变化自动生成新摘要。`skill` 和 `skillRef` 二选一，不能同时提供。profile/policy 的精确 id/version 和租户启用规则仍然生效，不因发布而自动授权。

| 边界 | 外部存储包 | JWT 内联包 |
| --- | --- | --- |
| 支持文件总数 | 1024 | 128 |
| 单支持文件 | 16 MiB | 256 KiB |
| 解码后包内容 | 32 MiB | 1 MiB |
| Skill 正文 | 100,000 UTF-8 字节 | 相同 |
| 编码后 JSON 请求 | 48 MiB | 同时受请求头与代理限制 |

外部发布有实际流量计数上限，超限为 413；格式或路径错误为 400；单进程已有发布时为 429，应保留内容稍后重试。禁止绝对路径、穿越、链接、特殊文件、重复大小写路径和文件/目录冲突。读取目录的 SDK 只接受普通文件，上传前宿主应审查整个目录，不要混入凭据、构建缓存或不必要的大文件。此入口供受信任的后端发布代码与知识，不是面向终端用户的附件上传或恶意文件扫描入口。

## 自动准备、复用与更新

- 服务验证来源摘要，解析后直接提供 Eve 原生动态 Skill。支持文件自动准备到会话沙箱；模型无需先调用 `import_asset`。
- `available` 只表示**源对象可读**。沙箱准备由 Eve 在后台执行，首次文件工具访问会等待完成；容量准入、对象缺失、摘要错误或沙箱写入失败不能当作知识已就绪。源缺失会使本轮失败；沙箱错误通过原生工具/运行失败返回，需保留这些错误的可见性。目前不提供单独的沙箱准备进度 API。
- 同一进程缓存最近的已验证源包，编码体积合计最多 64 MiB、最多 128 项，最多两个不同包并发冷读；繁忙时本轮可重试。包正文不进入 JWT、用户消息或 `ctx.memo`，只有 Skill 指引进入模型上下文。会话同时选择的外部包编码体积最多 64 MiB。
- 同会话由 Eve 的内容 revision 与沙箱身份避免重复写入。新会话可复用源缓存，仍写入独立的沙箱目录；不会共享可写目录，也不承诺零复制。沙箱重建时原生机制重新准备文件。
- 发布新资料后只为**新会话**签发新引用；已有 durable 会话继续使用固定快照。切换知识版本需要新建会话。宿主保存发布回执，不要在每次会话或 JWT 刷新时重复上传。
- 服务端源对象不可变，独立于附件 TTL 保留；沙箱副本可被该会话工具修改，**不是 OS 强制只读挂载**，修改不会回写源对象或其他会话。需要严格只读执行边界的部署应另行配置沙箱权限，不能只靠 Skill 文案保证。

## 存储部署与验收

生产复用已配置的 `AGENT_ASSET_STORAGE_BACKEND=s3`、bucket 和凭据，独立对象前缀为 `skill-packages/v1/`。必须对该前缀提供 GetObject/PutObject（含条件写）权限、持久备份及保留策略，不要套用临时附件的 TTL 或 S3 自动过期规则。应用不主动删除旧版本，以免破坏历史会话；租户销毁或清理前应先退休相关会话并做运营方范围确认。该前缀容量由存储后端配额及宿主发布权限管控，不共享附件用户额度。

开发默认写入 `.eve/skill-store`，可用 `AGENT_SKILL_STORAGE_PATH` 改位置；生产不会静默退回本机磁盘。上传代理应仅对发布端点允许最多 48 MiB body 和足够的传输时间；不要放宽 JWT/header 限制或给浏览器发布权限。

验收应覆盖原文逐字节完整性、原生终端检索、同会话复用、冷进程恢复、新引用与旧会话固定、跨命名空间拒绝和损坏源失败。单元测试不替代实际模型读取、宿主业务工具批准与写入验收。
