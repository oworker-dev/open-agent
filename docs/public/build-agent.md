---
title: 构建你的智能体
description: 通过模型目录、配置、指令、工具与 Skills 定义智能体。
---

# 构建你的智能体

明确智能体需要理解什么、读取哪些资料、执行哪些动作，以及哪些结果需要人类采用，分别放入指令、上下文、Skills 与授权工具。

## 配置层

| 方式 | 用途 | 生效 |
| --- | --- | --- |
| 部署源码 agent/ | 工具、hook、adapter、provider | 重新构建 |
| Runtime Config | 模型、profile、指令、已支持工具与 Skills | 新 session 固定版本快照 |

会话固定其快照。更新宿主默认值会影响新会话。宿主可显式让已有会话从下一轮应用指定的注册版本，并保留会话 ID 和历史。

## 完整最小配置

以下字段形状合法，模型名称、窗口和预算仍须根据渠道核实：

```json
{
  "contractVersion": "0.1.0",
  "id": "project-assistant", "version": "1.0.0",
  "defaultModelId": "gpt-6.1-sol",
  "models": [{
    "id": "gpt-6.1-sol", "providerModelId": "gpt-6.1-sol",
    "label": "Project assistant", "contextWindowTokens": 256000,
    "maxOutputTokens": 4096, "reasoningLevels": ["low", "medium", "high"],
    "defaultReasoning": "medium"
  }],
  "profile": {
    "id": "project-assistant", "version": "1.0.0",
    "label": "Project assistant", "outputMode": "text",
    "instructions": "帮助梳理项目。缺少依据时明确说明，不将建议写成已执行操作。",
    "allowedSkills": [], "defaultSkills": [],
    "allowedMcpConnections": [], "defaultMcpConnections": [],
    "allowedTools": ["ask_question", "read_file", "import_asset"],
    "defaultTools": ["ask_question", "read_file", "import_asset"]
  },
  "compaction": { "thresholdPercent": 0.8 },
  "limits": { "maxModelCalls": 20, "maxOutputTokens": 20000 }
}
```

宿主可用 `parseAgentRuntimeConfigSnapshot()` 在提交前校验，再通过注册接口获取短引用，在 JWT 中签发 `agentRuntimeConfigRef`。独立部署可设置 `AGENT_RUNTIME_CONFIG_JSON`。浏览器副本只用于展示目录。 [配置注册与会话切换](reference/http.md#注册宿主配置)

## 模型与预算

`id` 是可选身份，`providerModelId` 是上游名称。`AGENT_MODEL_ID` 只能选目录已有项。`AGENT_MODEL_MAX_OUTPUT_TOKENS` 限制单次生成，`limits.maxOutputTokens` 限制累计预算。目录当前手工维护，没有自动上游发现。

独立版内置 GPT-6.1 Sol 窗口为 256,000 token，Eve 在估算用量接近窗口的 90% 时压缩旧上下文。独立版已有会话的模型 ID 和上游名称仍与部署目录匹配时，窗口跟随部署目录。嵌入会话使用宿主的配置快照。

## 内容放在哪里

- profile.instructions：稳定角色、边界、输出要求。
- Skill：按需加载的方法、检查表和支持文件。
- clientContext：本轮项目状态、选区和只读资料线索，不放密钥。
- 工具：真实动作，负责参数、授权、幂等与结果。

运营宿主可以用 Skill 指导方法、clientContext 提供目标、Host Capability 保存计划。回复“已保存”不构成真实写入。

## 部署级开发

`agent/agent.ts` 定义动态模型、压缩和 Workflow。新增工具位于 `agent/tools/`，静态指令在 `agent/instructions.md`，沙箱在 `agent/sandbox.ts`。先阅读安装包 `node_modules/eve/docs/` 对应版本指南。

新增能力需同步工具目录、授权、测试和文档。运行时元数据不能替代部署代码审核，宿主专用逻辑不进入通用默认提示。

每增加能力，验证可发现、授权执行、越权拒绝、失败可理解以及重连后事实一致。继续阅读[工具策略](capabilities/tools.md)和[鉴权](integrations/authentication.md)。
