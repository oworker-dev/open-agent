---
title: 构建与部署
description: 按独立进程、物理隔离数据库、受控沙箱和耐久队列部署服务。
---

# 构建与部署

受支持的自托管 alpha 基线是 Node.js 24、独立 Web + Eve runtime + mailbox worker、PostgreSQL、对象存储与扫描器。单机 Docker 基线适合可信单租户；不互信多租户需要经过审核的微虚机隔离，当前可选实现为 Vercel Sandbox。

## 拓扑与状态

```mermaid
flowchart LR
  H[宿主 / 浏览器] --> G[HTTPS 入口]
  G --> W[Agent Web]
  G --> E[Eve 原生会话]
  W --> E
  M[Mailbox worker] --> W
  W --> P[(Agent 产品数据库)]
  E --> F[(独立 Workflow 数据库)]
  E --> S[Docker / Vercel Sandbox]
  W --> O[对象存储与扫描器]
  E --> B[宿主能力 / MCP broker]
```

- Agent 产品数据库保存 ownership、threads、runs、mailbox、扩展与删除授权，可使用宿主数据实例中的独立 schema。
- Eve Workflow World 必须是**物理不同的数据库**，不能只换 schema/job prefix。宿主自己的 Workflow World 也独立。
- 文件上传字节使用对象存储，默认内置 S3-compatible adapter 的元数据在产品 PG。发布的 artifact/preview 使用各自持久存储。
- sandbox workspace、Workflow 历史和资产有独立生命周期，关闭 idle compute 不等于删除会话。

## 准备基础设施

创建两套数据库/连接串，限制网络与角色权限，建立备份和恢复演练。准备可访问的对象 bucket、配额、CORS 与 ClamAV 或自定义扫描器。由运维生成独立的 JWT、mailbox worker、dispatch、preview signing 等随机秘密，不能都复用同一个 key。

以 `.env.example` 为清单按[配置](configuration.md)填写，公网必须设置 HTTPS public origin 与精确 embed origin。生产明确设置 live provider、沙箱 backend/digest、网络模式、资源上限、Run 全局/租户准入、sandbox admission 与 idle timeout。生产 doctor 还检查 OTLP 导出和编译 World。

没有 Docker/Vercel 时不会退化成宿主 shell。Docker `standard` 不支持域名级网络策略；见[安全](security.md)。

## 在独立发布目录构建

向下列命令注入目标非秘密构建参数和所需凭据环境；不要在在线 current 目录直接重建：

```bash
npm ci
npm run build:eve
npm run build
npm run db:migrate
npm run doctor:production
npm run doctor:runtime
```

db:migrate 按 `server/data/migrations/*.sql` 顺序应用产品 schema；不是 Eve World 的迁移器。迁移前备份，审查 SQL 是否向后兼容，避免与旧实例交错升级。build:sdk 随构建执行，SDK 源码与 dist 必须一致。

`doctor:production` 校验静态配置与编译 manifest，不连接数据库。`doctor:runtime` 先检查主机资源，再对两个数据库做临时表写入/回滚，并执行小型上传/扫描/读回/删除探针；会创建并删除自己的诊断资源，不操作业务资产。它仍不替代一次真实模型与宿主业务验收。

## 运行进程

在同一 release 配置下分别托管：

| 进程 | 命令 | 说明 |
| --- | --- | --- |
| Web | `npm run start -- --port 3100` | Next 产品接口与页面，转发 Eve |
| Eve | `npm run start:eve -- --port 4275` | 与 build 时 EVE_NEXT_PRODUCTION_PORT 匹配 |
| Mailbox | `npm run start:mailbox-worker` | 必需；内部 URL 指向 Web |
| Run reconciler | `npm run start:run-reconciler` | 释放过期 submitting 预留，不重放不确定请求 |
| Asset cleanup | `npm run start:asset-cleanup` | 删除过期资产/中止 multipart |
| Sandbox cleanup | `npm run start:sandbox-cleanup` | 只处理 owner 已授权删除的会话 |
| Workflow archive | `npm run start:workflow-archive` | 配置归档对象存储后按策略归档，独立验收 |

示例 systemd 单元公共部分如下；为 Web/Eve/各 worker 创建不同单元，替换 ExecStart，不把多个后台 shell 合进一个无监督命令：

```ini
[Unit]
Description=Open Agent Web
After=network-online.target

[Service]
Type=simple
User=open-agent
WorkingDirectory=/srv/open-agent/current
EnvironmentFile=/etc/open-agent/runtime.env
ExecStart=/usr/bin/npm run start -- --port 3100
Restart=on-failure
RestartSec=3
TimeoutStopSec=60

[Install]
WantedBy=multi-user.target
```

node/npm 路径按实际安装确认。专用用户、secret 文件权限、日志轮换、CPU/内存限制与健康检查由部署系统负责；Docker daemon 权限属于高权限边界。

## 入口与流

HTTPS 入口转发 Web 和 `/eve/v1`，禁用事件流缓冲与不必要压缩，设置足够流空闲超时，允许 chunk 及时到达。原生流是 NDJSON，不按普通 JSON 一次性缓存。保持 Authorization、trace headers 和 ETag 条件请求。

内部 dispatch/metrics 只允许 worker/运维访问。跨源宿主按需设置 CORS；embed frame 白名单与 CORS 分开配置。生产 `AGENT_PUBLIC_BASE_URL` 使用无 path/query/hash 的 HTTPS origin。

将带脚本的静态网站发布到独立的预览 origin，代理时保留预览响应的 CSP 和路径限定 cookie。需要从另一个入口交付签名文件时可设置 `AGENT_ARTIFACT_PUBLIC_BASE_URL`，并在该入口转发 `/api/artifacts/`。

## 上线验收与回退

1. 验证构建 revision、Runtime Config 和 sandbox digest；health/info 只作为首步。
2. 真实模型回复、沙箱读写、问答/批准、停止后立即再发。
3. 连续追加与编辑后立即停止；关闭页面再进，用户消息只投递一次且顺序一致。
4. 上传/扫描/导入/读取/发布/列表/签名访问完整走通。
5. 两个主体互相不能读取历史、资产、子代理和 Run。
6. 断开流后按 cursor 恢复，确认 mailbox worker 与后台清理受监督。

切换流量前保留旧 release 和数据库备份。出现异常先停止新接纳并保留证据，再按兼容性回退；不能将不兼容 Workflow generation 指向同一数据库尝试“碰运气恢复”。

## 本地生产拓扑

`infra:local-production` 创建 loopback PostgreSQL（56432/56433）、MinIO（59000/59001）与 ClamAV（53310）。`start:preview` 装配本地环境并监督 Web/Eve/worker，入口 3100，内部 Web 3101、Eve 4275。先 build 再启动。stop 保留数据卷，不能当成磁盘清理命令。

这组脚本用于可重复验收，不自动提供公网 TLS、备份或生产安全配置。默认并发值不是机器容量承诺，应从小规模验证逐步测量。
