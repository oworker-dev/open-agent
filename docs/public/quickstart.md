---
title: 快速上手
description: 用最小配置运行智能体，再验证模型、沙箱与完整部署。
---

# 快速上手

本页面向自部署。已有服务地址和令牌时进入[集成](integrations/index.md)。

## 环境

Node.js 24、npm、Docker daemon，以及支持目标模型的 OpenAI-compatible Responses provider。使用独立目录，不在正在承载服务的目录覆盖构建产物。已有源码时跳过 clone 与 cd：

```bash
git clone https://github.com/oworker-dev/open-agent.git
cd open-agent
npm ci
cp .env.example .env.local
```

编辑 `.env.local`：

```dotenv
OPENAI_API_KEY=replace-with-server-side-provider-key
AGENT_PROVIDER_MODE=live
AGENT_MODEL_ID=gpt-6.1-sol
AGENT_SANDBOX_BACKEND=docker
AGENT_SANDBOX_NETWORK_MODE=isolated
```

自定义渠道设置 `OPENAI_BASE_URL` 为兼容接口根地址。模型必须由上游支持，且属于[部署模型目录](build-agent.md)；密钥只在服务端。

## 运行

```bash
npm run dev
```

打开 `http://127.0.0.1:3000`。开发模式 `withEve()` 挂载 Web 与 Eve；`dev:eve` 仅用于 runtime 调试，不能代替完整 Web。

先发送“不调用工具，只回复 READY”，验证真实生成。再发送“在沙箱创建 hello.txt，写入 hello 并读回”，确认工具结果和最终回复。

默认 isolated 禁网，curl 与依赖安装可能失败；这不代表 bash 损坏。Docker 不可用时不会退化为宿主 shell。见[网络边界](operations/security.md)。

## 开发模式限制

未设 `AGENT_DATABASE_URL` 时独立 UI 可用浏览器本地线程；这不代表 Headless、宿主鉴权、跨设备历史和耐久 mailbox 就绪。filesystem 资产、禁用扫描仅适合开发，不能直接用于生产。

## 接近生产的验证环境

先检查资源，在独立环境串行执行：

```bash
npm run doctor:host
npm run infra:local-production
npm run build:eve
npm run build
npm run start:preview
```

该流程启动 PostgreSQL、MinIO、ClamAV，消耗内存和磁盘。会写 `.output` 和 Next 构建目录，不能覆盖在线实例。参考 preview 外部端口 `3100`、Eve `4275`，supervisor 装配本地配置及后台进程。它不是通用云平台安装器；公网使用[部署指南](operations/deployment.md)。

## 首个验收

1. 真实文本回复成功，而不只看 health/info。
2. 沙箱文件读写成功，联网行为符合策略。
3. 问答支持回应、追加和停止。
4. 耐久消息在页面关闭后重进仍只有一次投递、顺序正确。
5. 上传 → 扫描 → 导入 → 读取，以及交付 → 授权访问成功。

保留 run/session/correlation id、错误编号和时间。不要换幂等键连续重发业务写入；见[排障](operations/troubleshooting.md)。
