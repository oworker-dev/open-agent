---
title: 文件与站点交付
description: 发布真实文件、静态预览和 owner-scoped 交付列表。
---

# 文件与站点交付

发布工具成功后，文件或站点会作为交付卡显示。宿主可以通过已注册能力的成功回执交付自管成品，并从自己的资源端点提供大文件。两类成品都可以出现在对应回复下方。见 [宿主成品接入](./host-capabilities.md#交付宿主成品)。

## 发布文件

`publish_artifact({ path, filename?, alias?, version? })` 读取 `/workspace` 内已生成文件并持久化，返回 artifactId、url、expiresAt、字节数和元数据。单文件最大 25 MiB，空文件拒绝。

先生成、读回验证、再发布；alias 是人类名称，version 是标签，UI 处理已有 v 前缀，不需要人为再拼一个。超大交付应通过经审核的宿主资产流程处理，不能通过自然语言链接绕过大小检查。

## 发布静态站点

`publish_preview({ root?: ".", entrypoint?: "index.html", alias?, version? })` 打包工作目录内静态文件；上限 1000 文件、合计 25 MiB，entrypoint 必须存在。先构建产物目录，再发布。

这是不可变静态快照，不是持续运行的开发服务器、任意端口代理或完整后端部署。使用相对资源路径并在实际预览中验收资源、路由和 CSP；动态服务另行部署。

## 访问与列表

结果链接带短期签名 token，持有者在有效期内可访问，因此按 bearer link 保护。默认 TTL 24 小时，可配置 60 秒–7 天。不要将链接日志公开或用它承载不应传播的凭据。持久产品交付由宿主明确复制/采用并实施自己的保留策略。

`GET /api/deliverables?sessionId=...` 需要 owner 与 asset:read，返回 `{ ok, deliverables }`，包括 artifact、website-preview、asset。UI 右侧工作台默认读取这个目录；没有列表不等于文件没有发布，要核对 session、owner、有效期和存储配置。

`AgentWorkspace.deliverableEndpoint` 可为模板或 resolver，`onOpenDeliverable` 可交给宿主工作台。文件 URL 与站点 URL 由服务生成，不要自行更换 id 访问其他主体资源。
