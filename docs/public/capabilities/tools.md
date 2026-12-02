---
title: 工具与人工交互
description: 统一控制默认工具、实现新工具、保留问答批准与流式工具界面。
---

# 工具与人工交互

工具让模型执行真实动作。指令只能影响选择，服务端策略才决定能否执行。渲染一个工具卡片不会注册工具，也不会授予权限。

## 当前可选工具

| 工具 | 用途 |
| --- | --- |
| `bash`、`read_file`、`write_file`、`apply_patch`、`glob`、`grep` | 沙箱内命令、读写与检索 |
| `view_image`、`import_asset` | 图像查看与资产导入 |
| `web_search`、`web_fetch` | Web 检索与获取，依赖部署侧渠道配置 |
| `agent` | 委派子代理 |
| `ask_question` | 向用户提问，支持单选、多选和自由文本 |
| `host_capabilities`、`host_invoke` | 发现与调用宿主已授权能力 |
| `publish_artifact`、`publish_preview` | 发布文件或静态站点 |
| `record_checkpoint` | 记录执行检查点 |

没有 `todo` 工具。框架的取消、等待、最终输出等运行控制不是这份可选工具目录。MCP 工具按连接单独授权。

## 统一策略

在 Runtime Config 的 profile 中设 `allowedTools`（上限）和 `defaultTools`（默认），在本次执行的 `policy.tools` 中进一步缩小。它适用于所有已编译的可选工具，不只适用于 `ask_question`。

```json
{
  "allowedTools": ["ask_question", "read_file", "import_asset"],
  "defaultTools": ["ask_question", "read_file", "import_asset"]
}
```

这是 profile 的局部字段，完整配置见[构建智能体](../build-agent.md)。省略 tools 使用部署默认值；显式空数组表示不授予可选工具。默认集合必须属于允许集合。未知工具名、未编译代码和越权工具不能通过字符串配置变成可执行能力。

工具必须同时满足目录、运行授权和资源权限。Skills 和 MCP 的选择不隐式放开所有工具。子代理与恢复路径也必须保留授权；不能通过间接调用绕过。Host Capability 还需要网关和 capability allowlist。

## ask_question

输入：`question` 为 1–2000 字符；`options` 可省略，提供时为 2–3 项，每项有唯一 `label`（1–80 字符）和 `description`（1–200 字符）。`multiple` 默认 false，true 时必须提供 options。自由文本始终可用，不要再添加“其他”占位选项。

```json
{
  "question": "本次交付包含哪些材料？",
  "options": [
    { "label": "技术方案", "description": "给出实现路径与约束。" },
    { "label": "操作指南", "description": "给出使用者可执行的步骤。" }
  ],
  "multiple": true
}
```

单选通过 `optionId` 回答，多选通过 Contracts 根入口的 `encodeMultiSelectAnswer()` 编码到标准 text 答案中，`parseMultiSelectAnswer()` 可恢复。交互会话回答使用 `interactionId`；Headless respond 使用投影的 `requestId`，不要混用。

追加普通消息可能中断未完成问题，工具返回 interrupted；没有交互渠道时可能返回 unavailable。模型应根据新消息继续，不能假定问题一直阻塞。宿主替换 UI 时必须保留回答、关闭、只读和已结算状态，见 [React 接入](../integrations/react.md)。

## 新增部署工具

先阅读安装 Eve 的 `docs/tools/` 或其实际工具指南。在 `agent/tools/` 添加经过审核的模块，例如：

<!-- example: tool.ts -->
```ts
import { defineTool } from "eve/tools";
import { z } from "zod";

// 部署源码 agent/tools/convert_temperature.ts，不是浏览器动态注册。
export default defineTool({
  description: "把摄氏温度转换为华氏温度。",
  inputSchema: z.object({ celsius: z.number() }),
  async execute({ celsius }) {
    return { fahrenheit: celsius * 9 / 5 + 32 };
  },
});
```
<!-- /example -->

保存为 `agent/tools/convert_temperature.ts`，文件名就是工具名。随后完成以下装配：

1. 在 `lib/agent-extension-catalog.ts` 的 `COMPILED_AGENT_TOOL_NAMES` 添加 `convert_temperature`。该目录校验 profile/policy 的显式选择，仅创建工具文件不足以让宿主授予它。
2. 在受信 Runtime Config 的 profile.allowedTools 中允许它，并按需加入 defaultTools；宿主本轮 policy.tools 若显式提供，也必须包含它。保持已有其他需要的工具，不要为了新增一个工具清空整个授权集合。
3. 测试输入拒绝、输出边界、取消和 grant 拒绝，运行 SDK/类型及相关 policy 测试；重新执行 `npm run build:eve` 与 Web 构建，在独立发布目录部署并新建会话。
4. 用“将 20 摄氏度换算为华氏度，请使用 convert_temperature”验证实际工具调用与结果，再用不包含该工具的 policy 验证拒绝。

默认 profile 没有显式工具集合时，部署新增工具可能随框架目录可见；生产部署应使用明确的 allowedTools/defaultTools，以免代码新增无意扩大能力。业务数据操作优先走 [Host Capability](host-capabilities.md)，避免把每个宿主的逻辑写进底座。

普通自定义工具的 execute 在服务进程运行，**不会自动进入沙箱**。需要文件隔离时使用框架 sandbox API；不可信代码不能直接在 Node 进程运行。外部写入应使用宿主幂等键或业务唯一约束，模型重试不等于事务回滚。

## 工具显示与增量

服务事件保留 callId、参数增量、progress 和最终结果；UI 按同一调用合并参数，progress 快照替换旧进度，最终输出替换 progress。它们不是多条独立工具消息。不要在宿主 onEvent 回调中再拼一套独立消息状态，或为每个字符执行昂贵业务渲染。

工具卡片表示运行事实；停止请求后本地立即冻结输出，但外部系统已提交的动作不能撤销。见[会话模型](../concepts.md)和[安全](../operations/security.md)。
