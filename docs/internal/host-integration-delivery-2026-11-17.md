---
title: 2026-11-17 宿主知识与嵌入能力交付
description: 外部标准 Skill、UI 配置、容量回收、验证证据和宿主迁移边界。
---

# 宿主知识与嵌入能力交付

承接[反馈评估](tanliang-feedback-assessment-2026-11-17.md)，本轮实现宿主可复用的知识入口及嵌入配置，不将具体宿主业务搬进底座。主路径继续采用 Eve 0.85 原生动态 Skill 和沙箱文件准备。

## 架构决策

源包按规范 JSON 的 SHA-256 寻址，键由 issuer、hostId、tenantId 的哈希及内容摘要生成。发布者需要管理 scope；读源只在运行时或带管理 scope 的可用性检查中发生，不提供任意 URL 或文件路径来源。轻量引用进入 durable runtime config，正文留在独立保留的对象存储中。无需新增数据库表、向量服务、目录挂载产品或管理后台。

生产复用资产 S3 配置及 bucket，源包使用独立前缀，避开临时附件 TTL 和 owner-session 约束。开发用不可变文件对象；生产配置不足直接失败。新引用只用于新会话，旧版本保留以供 durable 恢复。宿主负责整理、审查和发布，管理 token 不能发给浏览器；普通业务能力依然通过原有 gateway 授权。

支持文件上限 32 MiB 总量/16 MiB 单文件/1024 文件，JSON 上传 48 MiB，Skill 正文仍为 100,000 UTF-8 字节。读取与写入按 package 有界，不是无限流式对象文件 API。单进程发布最多一个、不同包冷读最多两个、源缓存编码大小最多 64 MiB/128 项；超出时明确拒绝重试。源不变不等于沙箱副本 OS 只读；独立会话副本可写且不会回写源。严格只读挂载不在本轮承诺中。

`available` 检查源对象，不伪装成沙箱 ready。Eve 后台准备，文件工具等待并显示原生错误；本轮没有再造第二套准备状态机或专用进度 API。Eve 按 revision/沙箱身份复用同会话文件，跨会话只缓存源内容，不共用可写目录。

## UI 与容量

公开 `composerPlaceholder`、`approvalRenderer`、header start slot、`layout` 与 React ref 会话命令。默认独立工作区保持原有视口/侧栏行为；宿主可移除局部样式与修改 initialThreadId 进行每次选会话的做法。审批展示不掌握批准提交回执，错误边界保留默认说明与原生操作。

容量池仍按后端确认的 stop/destroy 释放计数。新增排队压力触发的空闲回收，不等待 warm retention；只有连接引用为零的空闲实例可被回收，生命周期仍按 session 串行。停止失败保留名额，避免超过真实资源上限。此修复可以解决“空闲占满且 admission timeout 小于 idle timeout”的机制问题，不等于证明所有历史超时均由此引起。

## 验证和交付边界

针对性单元测试和隔离浏览器验证结果见下方最终记录。历史探量超时/reset/业务写入证据保留原判定；不能用本地 mock、单元测试或健康检查覆盖真实集成未通过的事实。

共享网关仍需运营方盘点所有已存在消费者后登记，禁止只加一个 hostId 造成其他宿主失去 legacy fallback。正式服务重启、GitHub tag/release、对探量业务应用的改造均需按单独交付动作执行。本轮已生成独立新版本 SDK 候选归档与摘要，不覆盖 alpha.13 的正式归档。

## 最终验证记录

本节记录本轮实际执行结果，不将历史或部署后待验收项计为通过。重型验证串行执行；无共享服务重启或部署切换。

| 验证 | 结果及边界 |
| --- | --- |
| SDK 编译 | 五包 `build:sdk` 通过；Host 目录读取补充 BOM 原文保留后单包重建通过 |
| 单元回归 | `node --test --test-concurrency=1 tests/unit/*.test.ts`：705 项，704 通过、1 跳过、0 失败；覆盖本轮源存储、权限、摘要、路径、文件保真及容量压力回收 |
| 根 TypeScript | `tsc --noEmit -p tsconfig.json` 在 768 MiB 堆上限下通过 |
| 浏览器 | `host-workspace-contract.spec.ts` 两项通过，覆盖桌面/窄屏容器高度、侧栏移除、头部插槽、输入可访问名称、显式会话切换及审批按钮/展示失败回退；故意抛错的 renderer 日志为回退测试证据 |
| 真实 S3 | 大于 1 MiB 源发布、条件重复发布、冷 store 读取及跨租户拒绝通过；临时对象清理，不读取或修改宿主业务数据 |
| 真实沙箱 | Eve 原生 normalize/HOME/文件准备路径写入大于 1 MiB 原文，逐字节一致，终端检索找到第 50001 行标记；Docker 限 256 MiB、0.5 CPU、禁网，测试容器清理 |
| 独立归档消费 | 最终版本五包 tarball 的 npm、npm-headless 和 pnpm 独立安装/入口导出检查通过，包含新的 Skill client、目录读取和 contracts 导出 |
| 后端编译 | 独立临时源码目录的 Eve PostgreSQL World 构建通过；使用 `--skip-sandbox-prewarm`，只作为编译验证，不作为可直接部署产物 |
| Web 生产构建 | 同一隔离目录的 Next `--webpack` 构建、类型检查和页面生成通过，单 worker；768 MiB 首次类型阶段触顶，调整为 1024 MiB 后通过，没有修改仓库 Next 配置或跳过类型检查 |
| 嵌入 CSP | 隔离构建的 `verify-embed-build` 通过，frame-ancestors 与测试 origin 精确匹配 |
| 文档 | 公开示例、声明、路由、环境与命令索引重新生成；75 份文档/README、316 本地链接、61 导航、12 JSON 示例及 TypeScript 示例检查通过；36 页公开静态站构建通过且不含内部/控制面文件 |

本地日志位于 `.tmp/host-integration-*.log`。Next 构建仍给出现有依赖安全提醒；已有独立 APCC 待办 `assess-existing-dependency-alerts` 跟进，不能把本轮宿主功能验证当成依赖风险审计已完成。未执行要求 dist 已提交的 `verify:sdk-source-distribution` 洁净门禁；工作区改动仍未提交，正式发布前必须完成该门禁和完整 CI。

## 候选归档与宿主交接

本地候选目录为 `.tmp/host-integration-alpha14/`，含五包 `0.1.0-alpha.14` tarball、`SHA256SUMS` 与 `CANDIDATE.md`。校验文件全部通过。该目录不是公开下载地址或正式 Release；归档代表当前工作区内容，不覆盖 alpha.13，也未改变探量 vendor 包。最终安装检查读取相同源码生成的归档，不依赖 monorepo 软链接消费。

公开接入入口：[Skill 发布和授权](../public/capabilities/skills.md)、[React 配置和会话命令](../public/integrations/react.md)、[HTTP 协议](../public/reference/http.md)。探量侧反馈与迁移步骤已写入 `/root/projects/tanliang/integration/open-agent-maintainer-response-2026-11-17.md`，其 integration README 增加入口；未改业务源码、凭据或授权开关。

正式上线顺序应为：确认 S3 源前缀保留/备份与代理限额，在独立 release 目录构建并完成完整 CI，升级服务与必要 worker，再发布/消费同批 SDK，最后为新会话签发 skillRef。尚在旧服务时不要提前签发带新字段的配置。没有新增数据库迁移；回退前停止签发新能力配置，保留旧源，明确含新引用的会话不能交给不认识该字段的旧版本恢复。

后续真实联调仍须验证探量三份原文、准确来源引用、同会话复用与新版本会话、网关按宿主路由、业务批准/拒绝和幂等写入、停止后再发、刷新及 reset 完成事件。源 available、上传回执或健康检查均不能代替这些结果。

## 后续服务上线

用户随后授权部署。alpha.14 服务已上线，真实模型检索大于 1 MiB 的源文件、停止后立即再发、reset 与新会话验证通过，并修复服务端 reset 回执误判；完整证据、交付目录、现有限制与回退方式见[上线记录](host-alpha14-deployment-2026-11-17.md)。上文未上线的表述保留为实施阶段记录，不代表当前服务状态。

多宿主登记也已随后完成：实际运行环境加载 `muses`、`tanliang` 映射，保留旧宿主配置，真实 Open-Agent 模型会话成功调用探量只读能力并验证权限过滤。宿主侧能力开关保持关闭，仍需由探量启用后通过新会话完成业务审批与写入联调。首次交付时的“登记待完成”表述是历史阶段记录，当前证据见同一上线记录的“多宿主网关登记”。
