---
title: 安全与隔离
description: 明确身份、工具、网络、资产、结果链接和部署隔离边界。
---

# 安全与隔离

智能体能执行工具不代表拥有宿主所有权限。将不可信提示、附件和代码放在受控边界内，每层执行自己的验证。

## 主要边界

| 边界 | 必须执行的检查 |
| --- | --- |
| 宿主 → Agent | 登录与租户关系、短期 JWT、scope、资源 ownership |
| 模型 → 工具 | 已编译目录、profile / policy grant、输入与输出约束 |
| Agent → Host | HMAC 原始请求、业务角色与资源权限、幂等与事务 |
| Agent → MCP | 精确 adapter 版本、tenant 连续性、allowlist 与 broker |
| 上传 → sandbox/model | 字节配额、扫描、会话归属、路径、图像限制 |
| sandbox → 网络/宿主 | backend 隔离、egress 模式、私网/metadata 拒绝 |
| 结果 → 浏览器 | 短期签名、媒体/CSP、owner 列表、有效期 |

浏览器隐藏 UI、模型指令和“请不要访问”都不能替代这些检查。

## 网络模式与后端

| 模式 | Docker | Vercel |
| --- | --- | --- |
| isolated（默认） | deny-all | deny-all |
| standard | 不支持，显式选择报错 | 审核域名 allowlist + 私网/loopback/link-local/metadata 子网拒绝 |
| trusted | allow-all，仅可信单租户审慎使用 | allow-all，生产多租户拒绝 |

standard 预设允许常用源码站和包 registry，额外域名通过 AGENT_SANDBOX_NETWORK_ALLOWLIST 审核后加入。Docker 无法因配置域名列表获得细粒度隔离。auto+standard 的降级保护可能选择 isolated，不能据此宣称已经安全联网。

Docker isolated 只有 loopback、curl 外站失败是预期；不能使用宿主可访问 URL 证明沙箱应该可访问。传文件走受控 import_asset，业务调用走 Host/MCP，不随意取消所有网络限制。

## 执行环境

Docker 容器不是面向不互信租户的微虚机安全承诺。生产 doctor 拒绝 multi-tenant + Docker；single-tenant 也需固定镜像 digest、资源限制、daemon 加固和清理。当前实现后端只有 Docker/Vercel，其他隔离后端需实际实现和审核。

普通自定义工具运行在服务端进程；只有使用 sandbox API 的操作才在沙箱执行。不要把不可信脚本直接交给 Node eval/child_process，也不要向 sandbox 注入数据库与宿主签名秘密。

## 人工批准与外部副作用

批准是某次动作的用户决定，不是授予任意未来写入。service 任务可按显式 policy 自动执行，不表示拥有所有用户权限。工具取消信号应尽快传播，但外部服务已经接受的写入无法靠停止流自动撤销。超时要对账，写入要幂等。

## 数据与日志

保留最小必要的上下文与资产；reasoning、工具参数、事件、archive 都可能含业务资料。禁止日志输出密钥、Authorization、带签名的下载 URL 和完整附件。关联排障使用稳定 id 与脱敏错误原因。

保留策略覆盖 PG、Workflow、对象、sandbox workspace、日志和备份。删除会话创建清理授权不等于所有介质即时擦除。签名结果链接在有效期内可被转发，按 bearer link 保护。

## 报告问题

通过部署维护者的私密渠道提交最小复现、时间、revision 和脱敏 id；先联系维护者再公开权限绕过或秘密泄露细节。仓库未承诺统一托管安全响应 SLA，宿主需自己的入口与事件处理责任人。
