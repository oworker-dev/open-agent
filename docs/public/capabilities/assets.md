---
title: 附件、资产与图像
description: 从分片上传、扫描、会话归属到沙箱导入，理解稳定资产引用。
---

# 附件、资产与图像

资产字节与消息分离：消息保存 assetId 和元数据，上传字节进入 AssetStore。这样刷新与重连不会把大型 base64 重新塞进模型上下文和事件流。

## 生命周期

创建 upload → 上传/确认 parts → complete → 扫描通过 → 引用到消息 → `import_asset` 导入 sandbox → 读取或加工。字节状态 ready 与扫描 clean 是两个不同状态；ready 不意味着文件安全可用。

内置 UI 在添加附件时上传并显示进度。删除未发送附件会尝试清理已完成上传。宿主可通过 `client.assetUpload` 替换 `AgentAssetUploadAdapter`，通过 `client.assetUrl` 解析已持久化资源的授权 URL。

## HTTP 上传

1. `POST /api/assets/uploads`，提供 sessionId、filename、mediaType、sizeBytes，可带 assetId/messageId，返回 201 `{ ok, upload }`。
2. 按 upload.chunkSizeBytes 和 partCount 切片，序号从 1 开始。
3. proxy 模式：`PUT /api/assets/uploads/:uploadId/parts/:partNumber` 发送原始字节。
4. direct 模式：POST 同路径 `{ action: "sign", sizeBytes }`，按返回 target 的 URL/method/headers PUT，再 POST `{ action: "acknowledge", etag, sizeBytes }`。
5. `POST /api/assets/uploads/:uploadId/complete`，可带 parts、checksumSha256，返回 201 `{ ok, asset }`。

`GET /api/assets/uploads/:id` 恢复已确认 parts，`DELETE` 中止未完成上传。完成后的资产走 DELETE asset；不是 abort upload。签名 URL 会过期，应重新签名而不是无限重用。

默认分片 8 MiB，proxy part 请求上限 16 MiB，单附件上限默认 10 GiB；服务端最大值、主体总配额与 sandbox workspace 配额各自独立。10 GiB 上传能力不表示图像工具或模型支持 10 GiB 输入。

direct 模式要求浏览器能够访问对象存储 URL，bucket CORS 允许 PUT 并暴露 ETag。MinIO 内网地址不能直接发给公网浏览器。建议使用内置 adapter，避免遗漏确认、重试和信号取消逻辑。

## 引用与导入

Contracts 的 `serializeAssetPrompt(text, references, clientMessageId?)` 与 `parseAssetPrompt()` 保存稳定引用。不要手工拼接内部 marker 或把永久公共 URL 当权限。

`import_asset({ assetId, destination? })` 将当前身份/会话的已扫描资产复制到 `/workspace`；默认 `.open-agent/assets/`。导入文件作为只读源快照，需要修改时复制到工作文件。支持 `{ url, filename?, mediaTypeHint?, timeout?, destination? }` 远程导入：服务端执行 SSRF 检查、持久化、扫描后再导入，destination false 仅持久化不唤醒沙箱。

Docker isolated 不能 curl 宿主，不妨碍受控服务端导入资产。这是推荐文件传入方式，不能为了传附件给沙箱直接放开全部网络。

`view_image` 在模型边界读取受限图像，不是任意文件下载器。图像内容、像素和输入大小受工具与模型限制；遇到大图先在沙箱缩放，文档/压缩包先解析再选择必要内容。

## 存储与安全

开发可用 filesystem；生产使用内置 PG 元数据 + S3-compatible 字节存储，或经审核自定义 AssetStore。接口本身允许其他后端，但仓库没有自动配置所有云厂商。扫描 required 时缺适配器/扫描失败均拒绝访问。内置 ClamAV 可按环境变量注册。

Bearer 访问要求 asset:read/write；无 Bearer 的 standalone 使用独立 owner cookie，不能代替宿主权限。跨用户/租户访问应拒绝。后台 cleanup 清理过期对象和 multipart，不在用户请求中做大批清理。

详情见 [HTTP](../reference/http.md)、[Asset 类型](../reference/sdk-contracts.md)、[部署](../operations/deployment.md)。
