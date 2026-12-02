---
title: 2026-11-17 探量最新集成反馈评估
description: 核对宿主网关登记、知识文件路径、公开 UI 扩展、运行资源和正式交付的支持边界。
---

# 探量最新集成反馈评估

> 本文保留实施前的评估证据。后续实现、验证和仍待部署的边界见[宿主能力交付](host-integration-delivery-2026-11-17.md)。

评估依据为 `/root/projects/tanliang/integration/` 当前四份说明，重点是 `open-agent-requirements.md` 顶部 2026-11-17 最新结论与 `tanliang-host-registration.md`。历史章节含已撤回的要求，以顶部修订为准。另只读核对宿主实现、正式 alpha.13 归档类型及四份脱敏运行证据。

本轮完成评估及既有测试验证，没有修改宿主代码、登记网关、读取凭据、重启服务或发布 SDK。待实施方向属于建议，不表示已经交付。

## 逐项判断

| 反馈 | 当前事实 | 维护范围及结论 |
| --- | --- | --- |
| 类型化业务工具尚不可用 | Host Capability、HMAC、授权发现、调用、原生写入审批及多宿主路由已有；探量已撤回新增通用适配器的要求 | 不需要重复开发执行框架。Open Agent 运营方登记网关，探量负责业务授权、参数、事务与幂等；真实闭环仍需双方验证 |
| 多宿主部署登记 | `resolveHostGateway()` 在存在注册表时只按签名身份的 hostId 查表，不对未匹配身份回退 legacy URL | 登记交接中的提醒正确。启用前盘点已有消费者，不能仅填探量一项就假设旧调用不受影响；本轮未读取实际密钥或声称登记已生效 |
| Skill 文件与知识原文进入沙箱 | 标准 Skill 文件格式及 Eve 自动准备已存在；我方公开格式仅提供内联内容，没有包对象引用、宿主文件登记/授权准备或知识准备状态接口 | 部分能力已有，端到端宿主入口确有缺口，属于通用底座支持范围。无需宿主另建通用挂载系统 |
| 审批区域自定义 | `toolRenderers` 用于消息工具卡，`ApprovalComposerTakeover` 独立绘制标题、prompt、原始参数与操作按钮 | 缺口成立。提供只替换展示内容的扩展点，仍由原生组件掌握真实批准/拒绝、提交、停止、错误与恢复 |
| 输入框 placeholder | `AgentWorkspace` 没有公开 composer 文案配置，输入取自固定本地化 messages；welcome 只控制空态 | 缺口成立。增加原生输入的轻量配置即可；问答和审批状态仍须保留各自准确语义，不应增加固定提示条 |
| 头部左侧插槽 | 仅有 `threadHeaderEnd`，原生 header 左侧没有宿主插槽 | 缺口成立。优先补左侧插槽并处理长标题及移动端，比立即开放整块 header 替换更容易维持原生功能 |
| 嵌入布局、导航和会话控制 | 根容器为 `h-dvh`；侧栏与工作台模式由组件内部维护。没有宿主布局模式、侧栏显隐配置或完整公开会话控制器 | 缺口成立。宿主局部 CSS 属版本相关适配。已有 `initialThreadId`、存储和变化回调，不应说完全不能选会话；但缺明确的原地新建/切换控制契约 |
| welcome 与 reset 正式版本 | 当前源码及 dist 已实现；探量消费的正式 alpha.13 归档没有这些新增能力 | 属发布交付缺口。升级应使用新版本归档与摘要；只部署服务或刷新页面不能更新宿主安装包 |
| 沙箱容量与回收 | 运行证据明确包含 30 秒 `SandboxAdmissionError`，还有 180 秒未完成及 reset 失败记录 | 历史故障成立，属于运行服务及沙箱生命周期维护。不能仅凭 completed、cancel accepted 或当前容器停止状态宣布解决 |

## 文件与 Skill 的准确边界

[Runtime Config](../../packages/agent-contracts/src/runtime-config.ts) 接受 `extensions[].skill.files`，每包最多 1 MiB、128 个支持文件、单文件 256 KiB。探量所述 109,955 字节原文低于包总量上限；这些解析上限没有保证 JWT、Node HTTP 服务和前置代理具有相同承载能力。

[宿主配置解析](../../lib/agent-runtime-config.ts) 会从认证属性中的 agentRuntimeConfig 取得完整快照；探量实际签发代码确实把配置 JSON 序列化为该 claim。将这批原文内联后，JWT 还会增加编码和 JSON 开销，并随认证请求重复传输。请求头风险成立，但未对部署链路做极限实测，不能登记为已复现的 header 超限故障。提高 1 MiB 限制不能解决传输设计问题。

[动态 Skill](../../agent/skills/published.ts) 将获准的包交给 [definePublishedSkill](../../agent/lib/published-skill.ts)，后者完整保留支持文件并转换为 Eve 原生格式。安装版本的 `eve/docs/skills.mdx` 与 `guides/dynamic-capabilities.md` 明确：

- 支持文件放在 `$HOME/.agents/skills/<skill>/`，无 HOME 时以工作区下 `skills/<skill>/` 为后备。
- 带文件的动态 Skill 会触发准备，沙箱工具等待写入完成；不要求模型先调用 import_asset。纯指引 Skill 无须启动沙箱。
- 包按内容 revision 与沙箱身份跟踪安装，变更可替换先前文件。不能将这种机制等同于公开的跨会话缓存、状态查询或只读知识挂载契约。

当前原生文件准备不是完全缺失。需要补的是正文不进 JWT 的受控来源，让宿主能够稳定引用、授权和观察准备结果，以及确定更新、只读和复用语义。[公开 Skill 说明](../public/capabilities/skills.md) 对这些边界还应补充，并给出与传输方式匹配的实际示例。

部署级 Skill 或部署配置也能避免把正文放进 JWT，但它们由运营方统一配置及构建，不能替代共享实例中按宿主、租户发布资料的通用接口。不得将探量资料直接放进所有宿主共用镜像或全局默认目录。

建议沿用标准 SKILL.md/references 结构，以服务端保存的不可变内容和程序生成的摘要为引用，不另建知识库产品或人工审核后台。缓存可复用不可变源内容，每个会话仍应有受授权的视图和独立可写工作区；不能为了复用共享可写目录。普通知识目录可沿用相同文件准备基础设施，是否公开为独立入口在设计时确定。

验收应覆盖三份原文的逐字节完整性、原生 read_file/bash/rg、同会话复用、新会话缓存、资料更新及旧会话固定快照、其他 host/tenant 拒绝访问、准备失败可诊断，以及明确的文件只读边界。模型未实际读取时不能把目录可见当作已阅读内容。

## UI 配置的准确边界

[组件公开属性](../../packages/agent-ui/src/agent-workspace/agent-workspace.tsx) 和 [公共配置类型](../../packages/agent-ui/src/agent-workspace/contracts.ts) 均缺少前述输入、审批、左侧头部及嵌入布局配置。不是只有旧归档遗漏；当前源码也尚未提供。welcome 已完成，不能把它当成 composer placeholder 的替代品。

[审批接管组件](../../packages/agent-ui/src/agent-workspace/assistant-thread-surface.tsx) 直接输出工具名、prompt 及参数，未消费宿主 toolRenderers。按工具和 host_invoke 的 capability 自定义可读标题、解释与预览是合理需求；业务中文方案卡由探量实现，底座仅提供展示扩展契约。避免让 renderer 自己维护第二套批准状态或绕过原生批准。

探量当前作用域 CSS 确实只调整高度、隐藏原生侧栏和将右侧插槽里的导航按钮定位到左侧，没有据此发现其修改 SDK。该做法依赖内部布局选择器，正式能力发布后应移除对应兼容样式。`initialThreadId` 的变化会重新触发存储加载，因此不能把它宣称为完善的即时会话命令 API。

## 故障证据与剩余不确定性

读取了探量 `delivery/evidence/` 下的以下记录，仅提取状态、会话和错误，不转录凭据或签名 URL：

- `knowledge-live-check-2026-11-17.json`：passed=false，模型回合超过 180 秒。
- `proposal-browser-runtime-2026-11-17.json`：工具错误为 Sandbox capacity was not available within 30000ms.；取消 accepted，reset Internal Server Error。
- `session-cleanup-onboarding-2026-11-17.json`：取消 accepted，reset 报 accepted delivery 未结算，不能推定 session.ended。
- `host-gateway-deployed.json`：探量独立网关检查 passed=true，但不证明共享实例已配置路由和真实模型审批写入已通过。

[容量池](../../lib/sandbox-compute-pool.ts) 在 step 连接关闭后保留会话 compute，直到 idle timeout 或显式 stop/destroy 才释放；默认 idle timeout 为 30 分钟，默认 admission timeout 为 30 秒，生产要求显式配置。这种保留和等待的组合可以造成新会话等待超时，即使前面的模型已停止输出。它是可解释机制，不能据此断言就是历史故障的最终根因。

评估时只读 Docker 标签统计为 57 个 exited 会话容器、没有运行中的此类容器。这不是进程内容量池统计，也没有覆盖错误发生时刻。尚需按当时 session 对齐容量计数、连接关闭、idle stop、取消和 session.ended、回收 hook/worker 记录，区分合理排队、配置不匹配与真实资源泄漏。reset 的旧 SDK 回执错误和上游 HTTP 500 要分别验证，前者的修复不能承诺解决后者。reset 确认退休也不等于独立验证了物理容器已删除。

历史 PostgreSQL/MinIO 磁盘问题已有恢复探针，探量最新也记录文本回复和刷新恢复通过。不能继续用历史“所有运行都失败”概括现状，也不能用这些局部成功替代运营业务闭环。

## 建议后续顺序

1. 先处理运行交付：盘点现有宿主后合并网关登记；核查沙箱准入与回收；发布含已完成 welcome、reset、steer 修复的正式 SDK，并做实际宿主复测。
2. 设计标准 Skill/文件外部引用入口，复用现有 Eve 文件准备链路；完成三份原文、隔离、更新、缓存与失败状态验收前保留探量现有 search/read 工具。
3. 将 UI 请求收敛成一批通用配置：输入 placeholder、审批展示扩展、头部左侧插槽、容器/导航/侧栏配置与明确会话控制。保持默认独立应用行为，覆盖移动端、审批问答、刷新恢复与子会话。
4. 同步公开 API、类型、部署说明和宿主迁移示例。所有新能力均以正式归档与真实集成验收关闭，不以源码已存在或健康检查成功关闭。

各项可独立推进。知识文件入口是主要新增运行时能力；UI 小项不必等待其全部完成，正式 SDK 交付也不应长期捆绑未实现的新功能。

## 本轮验证

串行运行 runtime-config、host-capabilities、sandbox-compute-pool 既有测试，33 项通过。覆盖包格式与危险路径、原生 Skill 转换、网关 hostId 路由、能力授权、调用身份及幂等关联、容量队列及生命周期竞争。

没有进行新的真实模型、浏览器、知识文件入沙箱或业务写入验收，也没有核实共享进程的私有配置。上述测试不改变历史故障证据与未验收状态。
