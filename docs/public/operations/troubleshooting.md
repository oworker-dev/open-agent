---
title: 排障与常见问题
description: 按身份、队列、流、模型、沙箱和资产定位接入故障。
---

# 排障与常见问题

先记录时间/时区、服务 revision、SDK 版本、sessionId/runId/turnId、operationId、correlationId 与 errorId。区分浏览器 UI、Web 接口、Eve、worker、数据库、provider 和宿主网关，避免只反复刷新或重发。

## 诊断顺序

1. 在目标部署环境运行 doctor:host，确认磁盘、内存与 Docker 压力。
2. doctor:production 核对配置/manifest；doctor:runtime 验证 DB 可写和资产真实链路。
3. 检查 health/info，再做真实文本生成与沙箱读写。
4. 按下表定位失败边界；关联脱敏服务日志，不复制全部用户会话。

doctor:runtime 会使用自己的小探针资源并清理，缺少权限/扫描器同样会失败。health=ready 不代表 DB 写入、队列、模型和业务已通过验收。

## 症状表

| 症状 | 先检查 | 正确处理 |
| --- | --- | --- |
| 401 | JWT exp/issuer/audience、时钟、回调是否新 token | 刷新凭据，保留会话作用域 |
| 403 / 404 | tenant、principal、actorType、scope、资源 owner | 修正宿主授权，不改 URL 猜资源 |
| 400 invalid config | unknown 字段、默认项未在 allowlist、id/version | 先用 Contracts parser 校验 |
| 上传 5xx / errorId | DB、S3、扫描器、配额 | 对照 runtime doctor 与服务端 errorId |
| 大附件进度卡住 | direct URL 可达性、CORS、ETag 暴露、签名过期 | 修对象存储配置或重新签名 |
| 资产 ready 但不可用 | scanStatus、owner、绑定 session | 必须 clean 或明确开发 disabled |
| 沙箱 curl 失败 | isolated 网络、Docker 不支持 standard | 通过资产导入/宿主能力，按需审核网络 |
| 工具不出现 | compiled catalog、policy.tools、扩展启用与凭据 | 区分展示目录和执行授权 |
| MCP 配置有 URL 但没工具 | 是否编译 connection/adapter | Runtime Config 不执行新网络代码 |
| 追加显示接纳但未消费 | mailbox 状态、worker、expectedTurnId、模型边界 | 查 durable item，不重复 send |
| 停止后 UI 还有内容 | 是否继续消费旧流、turnId 是否匹配 | 冻结目标投影并发服务端取消 |
| 429 | Run/tenant/sandbox 限制、provider | 按 Retry-After 退避，不无限并发 |
| 503 submission-ambiguous | 提交是否已被 Eve 接纳 | 用原幂等键/Run 对账，不换键重发 |
| 页面刷新空白/不到底 | hydration、历史请求、storageKey、令牌 | 检查 loading/retry 与权威历史恢复 |
| 右侧交付空白 | sessionId、owner、结果过期、DB 存储 | 核对 deliverables 接口，不只看模型文案 |
| token 刷新丢会话 | React/iframe key、adapter 或 storageKey 变了 | 同身份保持稳定，仅更新凭据回调 |
| Root Client steer 失败 | SDK revision、expectedTurnId、完整 preferences、scope | 使用已修复 SDK 构建；缺目标或配置会返回 400，旧归档可用完整 HTTP payload |

## 流与前端卡顿

网络层要禁用缓冲，客户端要按源位置、callId 合并。检查“服务端已落库时间 → 流接收时间 → React 提交时间”，分别判断 provider 慢、网络积压还是渲染慢。

不要每个字符 JSON.stringify 全部历史、写一次 localStorage 或重新构造整个 runtime。progress 为快照、最终结果覆盖 progress。重连用正确 cursor，不能以数组长度恢复。宿主 onEvent 观察保持轻量。

## 为什么看不到完整思考

只能展示上游实际返回的 reasoning/摘要，隐藏推理不在客户端。没有正文的等待占位不应被解释成模型没有工作，工具也可能在正式回复前执行。思考完成与执行组结束不是同一时点。

## 什么时候由宿主解决

权限、项目上下文、Host 业务写入、token 签发、存储域、MCP 安装授权和自定义 UI 由宿主处理。服务的通用会话顺序、取消、公开契约、内置 UI/资产错误与文档问题由 Open Agent 维护者处理。报告问题时附最小复现与接口响应，而不是提交 provider key。
