---
title: 维护者手册
description: 从架构、不变量和开发验证到运维发布与文档治理。
---

# 维护者手册

维护目标是一个与宿主业务分离、可部署、可验证的智能体底座。公开能力先看[开发者指南](../public/index.md)，本节解释实现位置、变更约束和维护流程。

## 阅读路径

1. [架构与模块](architecture.md)：状态所有权、依赖方向、关键源码。
2. [开发流程](development.md)：APCC、工作区卫生、SDK 与框架修改。
3. [运行时不变量](runtime-invariants.md)：消息顺序、取消、追加、流与 UI。
4. [测试策略](testing.md)：根据改动选验证，避免把模拟当真实证据。
5. [运维](operations.md)：诊断、迁移、备份、清理与故障处理。
6. [发布](releases.md)：版本、归档、服务部署与回滚。
7. [文档治理](documentation.md)：公开站构建、生成参考与持续检查。
8. [支持边界](support.md)：宿主问题分流与已知契约限制。

[本轮文档交付与验收](docs-overhaul-2026-11-17.md)记录覆盖、实际检查与限制。历史决策和修复证据进入[历史索引](history/index.md)。`.apcc` 是当前结构化计划和任务状态，不把其派生进度复制进文档。

[探量最新集成反馈评估](tanliang-feedback-assessment-2026-11-17.md)记录宿主网关登记、知识文件入口、UI 扩展、正式 SDK 与沙箱运行问题的支持边界。

[宿主知识与嵌入能力交付](host-integration-delivery-2026-11-17.md) 记录本轮实现、权限与验证边界。
