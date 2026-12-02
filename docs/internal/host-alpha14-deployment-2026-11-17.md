---
title: 2026-11-17 alpha.14 服务上线记录
description: 宿主知识与嵌入能力的实际部署、验收、交付和回退边界。
---

# alpha.14 服务上线

本次由用户明确授权升级现有服务。`open-agent-preview.service` 已切换到 `/root/projects/open-agent-releases/alpha14-20261117-r2`，版本 `0.1.0-alpha.14`，沿用既有公开入口，同机宿主使用 `http://127.0.0.1:3100`。没有创建 GitHub commit、push、tag、Release，也没有替宿主修改业务源码、SDK 安装或授权开关。

## 构建与运行

从包含合法未提交变更的工作区复制独立源快照。已安装依赖以硬链接复用，workspace 包链接解析到 release 内的包；不能在这些共享依赖上执行原地修改。五包 dist 与已验证归档保持一致。Web 使用单 worker、1024 MiB Node 堆上限完成 Next webpack 构建、类型检查、静态页与 embed CSP 验证；仅 release 配置加 `experimental.cpus=1`。Eve 使用 PostgreSQL World 完整构建并完成沙箱模板准备，没有使用 skip-prewarm 产物上线。

在线验收发现 reset 回执时序缺陷后，新建 r2 release，重新构建 Eve，复用未发生变更的 Web 构建，BUILD_ID 为 `mOGMYKt3W8FzIh8gf5Xi3`。没有在运行目录中修改这项修复。`DEPLOYMENT.json` 记录源码基础 revision、未提交状态、构建来源和最终运行时摘要。

systemd 的 `release.conf` 覆盖旧 WorkingDirectory/ExecStart，读取外部权限 0600 的 `/root/projects/open-agent-deployment/alpha14-runtime.env`。保留原 JWT、publication signing、模型、数据库、存储、embed origin 和 legacy gateway 配置。Eve、Web、mailbox、reconciler、asset/sandbox cleanup 与 collector 由同一监督进程管理；未同时运行两个消费同一 World 的新旧服务。

## 实际验收

| 项目 | 结果 |
| --- | --- |
| 页面与 runtime | 3100/3101 页面、公开入口的 Eve health 均为 200；服务 active、无自动重启 |
| 数据依赖 | 两个 PG 临时表读写/回滚，以及 S3 上传、扫描、读回、删除全部通过 |
| Skill HTTP | 1,680,071 字节支持文件发布、重复发布相同摘要、inspect、无认证拒绝、跨租户 404 通过 |
| 源保真 | 从生产所用 MinIO 读回文件逐字节一致；bucket 无自动过期规则 |
| 原生模型与沙箱 | 真实模型调用 `deployment-knowledge`，再用沙箱 bash/grep 查到仅存在于支持文件中的随机校验值；后续对话通过 |
| 停止与继续 | bash 运行期间调用公开 session cancel，接纳回执本次 45 ms；未等待旧轮次结束即发送新消息，旧轮次 cancelled、新消息正常完成。45 ms 是一次实测的接口回执延迟，不是容量或完整取消时延保证 |
| reset 与新会话 | SDK reset 确认退休，再发创建不同 sessionId；公开 owner DELETE 返回 202，确认 reset/no_active_session；测试源对象删除，未触及业务对象 |
| 代码回归 | 25 项针对性回归、根类型检查；全部单元共 709 项，708 通过、1 既有跳过、0 失败 |

脱敏结果保存在 `/root/projects/open-agent-deployment/smoke-alpha14-result.json`，单元日志在 `.tmp/alpha14-deploy-unit.log`。首轮验收脚本错误使用旧事件名 `tool.completed`；改为 v27 `call.requested/call.settled` 后复验通过，不能把脚本断言失败归因于检索失败。

## reset 修复

Eve 0.85 服务端 `Session.reset()` 创建非跟随流的 receipt，其观察到的 tail 可以早于 reset commit。`Delivery.result()` 因而可能抛出 stream ended 错误，当时立即执行的非跟随历史检查也可能尚未读到结束，导致 HTTP 502，稍后却可看到 `delivery.settled: applied` 和 `session.ended`。

`resetMailboxSession` 现在从尾部跟随有界原生流，读完整提交后确认 `session.ended`；匹配回执的拒绝/失败不会被同一提交中的结束事实盖过。缺失、截断、仅 applied 或无关回执均不冒充成功。原有已结束会话的幂等检查保留。该修复只涉及服务端退休确认，没有改变取消、追加或模型上下文策略。

## 宿主交付

稳定本地交付目录为 `/root/projects/open-agent-deliveries/0.1.0-alpha.14/`，含五个 SDK tarball、已再次验证的 `SHA256SUMS` 和接入说明。宿主仍需安装同批包、重建自己的应用，为新会话签发 `skillRef`；升级服务不会自动更新宿主已有 bundle。GitHub 上 alpha.13 归档未覆盖，本地 alpha.14 不是 GitHub 正式 Release。

探量维护反馈文档已追加本次上线状态。其三份业务原文、来源引用、业务审批/幂等写入与浏览器联调仍由双方按实际集成完成。首次服务切换未包含网关登记；随后已补齐，当前状态见下节。

## 多宿主网关登记

2026-11-17 10:25 UTC（北京时间 18:25）补齐首次上线遗漏的部署配置。在实际环境文件中新增 `AGENT_HOST_GATEWAYS_JSON`，登记 `muses` 与 `tanliang`；其余环境键值逐项比较保持一致。仅重启 Open-Agent，没有重建应用、修改宿主业务代码或打开探量授权开关。

盘点 Muses、探量与售前项目后，确认 Muses 签名 hostId 为 `muses`，注册项严格保留旧 URL、HMAC secret 和 timeout；探量使用独立 HMAC secret 与 `http://127.0.0.1:4730/api/agent-host-tools`。售前当前配置指向独立历史实例 4732，不消费此次 3100 注册表；没有借本次登记迁移它。旧 Muses 网关配置的 4730 端口目前由探量占用，保留映射只保证配置等价，不代表停用中的 Muses 业务网关可达或已验收。

| 验证 | 结果 |
| --- | --- |
| 配置与进程 | 注册表校验通过；监督进程、Web、Eve 及子进程均实际加载两个 hostId，页面和 Eve health 200，服务 active、无自动重启 |
| 路由隔离 | 签名 hostId 精确选择对应配置；未登记或缺少 hostId 不回退 legacy |
| 真实宿主 HTTP | 隔离用户/项目通过正式 HMAC 发现 5 项能力、只读读取当前测试项目；未签名 401、跨租户 403、跨 owner 404 |
| 真实 Open-Agent 会话 | 新建签名 `hostId=tanliang` 会话，真实模型依次调用 `host_capabilities`、`host_invoke`，读取随机命名的测试项目并返回实际名称；发现结果只包含 policy 授权的只读能力，不暴露写入能力 |
| 清理与边界 | 公开 DELETE 确认测试会话 reset，隔离用户/项目删除，无该会话沙箱容器；未执行业务 apply、审批或浏览器业务验收 |

脱敏证据与复验脚本位于 `/root/projects/open-agent-deployment/gateway-preflight-result.json`、`gateway-verify-result.json` 和 `register-host-gateways.mjs`。该脚本仅为本机部署验收，不进入产品或 SDK。实际私有环境与合并片段权限均为 0600，不将密钥复制到文档、日志或提交中。

探量的 `TANLIANG_AGENT_HOST_TOOLS_ENABLED` 仍为 `false`。维护侧登记已经完成；宿主侧应将其设为 `true`，重启自己的 `tanliang-web`、`tanliang-operations-worker`，使用新会话联调。已有 durable 会话固定原策略，不能靠刷新令牌获得新增授权。此项宿主业务启用及审批/幂等写入不计入维护侧只读路由验收。

本次配置备份为 `/root/projects/open-agent-deployment/alpha14-runtime.before-gateways-2026-11-17T10-25-22.947Z.env`。仅回退登记时，先由宿主停止签发新业务能力授权并处理相关会话，再恢复该环境文件、重启 Open-Agent；不涉及数据库恢复。

## 备份、回退与现有限制

上线前两套数据库的 custom-format dump 已保存到 `/root/projects/open-agent-deployment/before-alpha14-20261117/` 并用 `pg_restore -l` 校验。旧 systemd 配置、工作区旧 Web/Eve 产物保留。本轮无新增 SQL migration，沿用启动时既有幂等迁移；没有恢复或清空数据库。

回退前停止签发新能力配置，并处理含 `skillRef` 的新会话。旧 alpha.13 不认识这些引用，不能将它们直接交给旧 runtime 恢复。必要时撤下 `release.conf`、daemon-reload 并重启恢复原服务；数据库恢复是另一项需评估的数据操作，不随代码回退自动执行。源包需持久保留，bucket 无过期规则不代表已经具备外部灾备。

当前沿用原 HTTP 预览入口及 HTTP embed origin，正式 production doctor 的 HTTPS 条件未通过；运行时读写探针通过不等于该安全门禁通过。Next 16.4.3 仍报告已有依赖安全告警，已登记 `assess-existing-dependency-alerts`；本次未借部署之机盲目升级整个框架依赖。
