---
title: 测试与证据
description: 用分层验证覆盖契约、运行状态、浏览器与真实基础设施。
---

# 测试与证据

选择与变更相关的最小有效验证，再在发布候选上跑完整门禁。资源紧张时串行执行，先 doctor:host，不同时跑多个 build、浏览器和负载矩阵。

## 门禁层次

| 层 | 命令 | 能证明什么 |
| --- | --- | --- |
| 文档 | docs:check | 生成漂移、链接、导航、JSON/config、公开示例类型 |
| 类型 | typecheck | SDK 构建和根 TypeScript |
| 单元 | test:unit | reducer、policy、parser、队列/存储/隔离分支 |
| 浏览器 | test:e2e | 确定性 UI 状态、操作与滚动恢复 |
| 框架边界 | verify:provider-failures / verify:mcp-conformance | retry/取消/失败与真实 MCP 协议边界 |
| 编译 | build:eve / build | Workflow 目标与生产 Web/embed 产物 |
| 分发 | verify:sdk-source-distribution / verify:sdk-packages / verify:custom-host-example | 提交的 dist、可安装归档和宿主示例 |
| 运行 | doctor:runtime、verify:agent-run-api、verify:cancellation | 真实 DB/资产与服务接口的相应路径 |
| 真实模型 | verify:live-autonomy | 受控环境中真实 provider 自主工具链路 |
| 容量 | verify:load / verify:stream-load / verify:mixed-capacity / verify:capacity | 指定拓扑与负载下的测量，不是普遍容量承诺 |

全部实际 npm 命令见[命令参考](../public/reference/commands.md)。`verify:ci` 还不等于整个 staging 业务验收，浏览器 CI 是独立 job。

## 目标测试

构建 SDK 后，可直接执行相关 Node 测试减少重复开销，例如：

```bash
node --test tests/unit/agent-session-client.test.ts tests/unit/mailbox-boundary.test.ts
node --test tests/unit/conversation-messages.test.ts tests/unit/eve-v27-projection.test.ts
```

模型/沙箱/网络类测试应使用明确 fixture，不在单测里意外消耗真实 API。真实验收则不能以 mock READY 冒充渠道成功。

## 浏览器 Fixture

按 [.github/workflows/ci.yml](../../.github/workflows/ci.yml) 的 browser job 环境启动。fixture AGENT_DATABASE_URL 用来选择 HTTP storage/mailbox，Playwright 拦截该路径，不连接真实 PG。缺少该值会走 localStorage，从而绕过待测耐久路径。

保持 Strict Mode。测试同 scope 续期不增加重建与加载，切账号清理旧 scope；刷新现有会话 loading→历史→底部、子代理右栏、关闭只读、附件缩略图/进度、空输入发送禁用。

## 状态机回归矩阵

| 操作 | 期望 |
| --- | --- |
| 编辑最后用户消息，立即停止，刷新 | 无重复；旧分支不复活 |
| 工具执行时连续追加 | 各自稳定 id，按 consumed 边界归组，无两个 turn 混组 |
| ask 打开时追加，停止后立即发送 | 旧问题结算，新消息可发送，不死锁 |
| 丢失接纳 HTTP 回执 | ambiguous 不自动重发，消费事实可结算 |
| 旧轮 cancel 回执晚到 | 不停止新轮，不清除新 pending |
| 大量参数/文件编辑 delta | 输入、滚动可响应，最终内容完整 |
| 历史窗口 prepend 与实时流交错 | 源位置去重，无缺行/重排 |
| 两窗口 revision 冲突 | 409 后读取合并，不全量覆盖 |
| 子代理 terminal/close | 真正停止/关闭，右栏保留历史并禁输入 |

## 证据要求

记录 revision、环境类别、开始时间、命令、退出码、统计、截图或脱敏 JSON 路径。区分已执行/未执行、pass/skip、模拟/真实、已构建/已上线。旧容量报告只说明当时拓扑，不复制到当前版本当验收结果。

负载前检查磁盘余量与数据库增长，限制 concurrency、总量和 deadline；不做无界 stress。清理只删除自己的 fixture，禁止清理整库或停止无关服务。
