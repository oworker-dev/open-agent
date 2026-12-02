---
title: 支持边界与已知限制
description: 区分底座缺陷、宿主适配、环境问题和未提供能力。
---

# 支持边界与已知限制

## 问题分流

| 问题 | 主要责任 | 底座应提供 |
| --- | --- | --- |
| 通用消息顺序、编辑、取消、追加、恢复 | Open Agent | 最小复现、权威事实、回归与修复 |
| 公共 SDK/HTTP 类型不一致 | Open Agent | 明确契约、失败提示与文档 |
| 内置 UI、附件、交付与子代理缺陷 | Open Agent | 可重现行为、通用配置点 |
| 用户/成员/项目权限、登录、计费 | 宿主 | JWT/owner/Host API 契约 |
| 自定义工具卡片、品牌与业务工作台 | 宿主 | renderer/slots/callback 扩展点 |
| provider 鉴权、模型下架、限速 | 部署者/渠道 | 超时/错误/预算/诊断，不暗中换模型 |
| S3 CORS、scanner、DB 或资源不足 | 部署者 | 配置校验、真实探针、脱敏关联错误 |
| 某个应用特有数据模型 | 宿主 | Host Capability / MCP / clientContext，不进核心 |

没有管理员产品、上游模型自动发现、任意 metadata 动态联网或通用业务流程编排器。未提供能力不能靠文案承诺。

## 本次文档盘点确认的限制

### Session steer helper 的协议修复

[session-control-client.ts](../../packages/agent-client/src/session-control-client.ts) 已补齐 operationKind，Contract 已将 expectedTurnId 与完整 preferences（executionMode/modelId/reasoning）设为必填；[mailbox parser](../../server/agent-mailbox/http.ts) 保持原有校验。helper 从嵌套 item 读取并验证回执的业务 id，返回公开的扁平 operation receipt；submission-ambiguous 映射为 ambiguous。

[契约回归](../../tests/unit/agent-session-control-client.test.ts) 穿透真实 HTTP parser 与 enqueue service，覆盖首次入队、幂等重放、内容冲突、缺目标/配置、未发布模型、耐久状态映射及无效回执。默认 React/iframe 的 UI mailbox 路径未修改。本修复在文档盘点之后单独完成，APCC `align-session-steer-wire` 跟踪；当前仅工作区源码与 SDK dist 更新，发布新归档前不能假定旧 alpha.13 已包含修复。

### 认证算法与生产门禁

Host JWT 认证实现支持 HS256/384/512，但 production doctor 只接受 HS256。受支持生产配置使用 HS256；若未来扩展，需同步验证器、环境说明和测试。

### 源码与已发包能力

工作区及已上线服务为 alpha.14，GitHub 既有归档仍为 alpha.13；宿主应使用已校验的同批 alpha.14 本地交付包，新源码能力不能推定已存在于旧归档。见[上线记录](host-alpha14-deployment-2026-11-17.md)。包入口类型中 AgentWorkspaceConfig 与组件 inline Props 有历史差异，文档建议 Parameters<typeof AgentWorkspace>[0]，后续类型收敛应保留组件真实能力。

### 隔离与扩展

Docker 不支持 standard 细粒度网络，multi-tenant 生产拒绝 Docker。MCP 要审核编译并实现 broker；第三方 OAuth 供应商端完整流程需独立验收。子代理 HTTP spawn 需要适配器，不能因为路由存在就宣称默认可用。

### 既有依赖审计

文档建设期间的 npm audit 对既有运行时依赖报告告警，已登记 APCC 的 `assess-existing-dependency-alerts`。需要核实实际可达路径、补丁版本和 Eve/Next 升级回归；审计级别不能直接证明可利用性。新增文档工具链已单独调整补丁版本与验证，不在文档任务中盲目修改整个运行时依赖树。

## 反馈最小信息

版本/revision、UTC 或明确时区时间、接入路径、最小操作序列、期望与实际、脱敏 response/errorId、session/run/turn/operation id，以及浏览器/服务日志边界。截图用于说明 UX，原始事实仍从权威流与持久记录判断。

宿主配置问题写回宿主反馈材料，明确需要改哪项配置和验收方式；通用缺陷进入底座计划。禁止其他项目 agent 未授权修改底座来适配自己的应用，先通过正式扩展点和可审查变更合作。
