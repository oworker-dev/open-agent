---
title: 认识 Open Agent
description: 产品组成、支持能力和使用边界。
---

# 认识 Open Agent

Eve 负责模型、工具和持久会话；Open Agent 提供宿主接入、投递存储、Web UI、资产和部署基础设施。宿主继续拥有用户、业务权限、事务与数据。

## 产品组成

| 层 | 内容 |
| --- | --- |
| Runtime | `agent/` 中模型、指令、工具、Skills、hooks、sandbox 与 channel |
| Web | Next.js 鉴权、AgentRun、mailbox、线程、资产和交付接口 |
| Contracts | JSON 安全的版本化协议与类型 |
| Client | AgentRun/会话控制客户端，以及可选 Eve 交互适配器 |
| Host | 宿主能力签名、验证、调用与注册原语 |
| UI | React 工作区、assistant-ui 组件、工具 renderer 和样式 |
| MCP adapter | 经构建审核的连接工厂与私有凭据代理协议 |

## 能力矩阵

| 能力 | 支持情况与条件 |
| --- | --- |
| 多轮与流式输出 | 持久事件、重放和会话恢复 |
| 追加与编辑 | 支持；耐久投递需 mailbox 与 worker |
| 停止 | UI 立即停止展示；取消不能撤销已发生副作用 |
| 人工问答/批准 | ask_question 单选、多选和自由文本 |
| 工具启停 | profile/policy 选择已编译工具 |
| 自定义工具 UI | React renderer；不改变授权 |
| 宿主 Skills | 版本化方法与文件包；不授予执行权限 |
| MCP | 已编译 adapter；元数据不会动态建连接 |
| 沙箱 | Docker / Vercel，需部署资源与凭据 |
| 网络 | 默认 isolated；Docker 没有域名白名单模式 |
| 资料输入 | 分片上传、扫描、import_asset、有界 view_image |
| 结果 | 文件 artifact、静态预览和会话交付列表 |
| 子代理 | 角色 nickname、侧视图和手动关闭 |
| 后台任务 | AgentRun 幂等启动、事件、人工输入和取消 |
| 自动模型发现 | 未提供；手工维护目录 |
| 任意 sandbox 端口代理 | 未提供；静态预览不是长期 dev server |
| 完整第三方 OAuth UI | 未作为通用产品交付；broker adapter 不等于 OAuth 全流程 |

## 适合的使用方式

先完成“纯文本 → 读取受控资料 → 只读业务工具 → 人工确认写入”的递进验收。例如运营宿主可提供方法 Skill、项目上下文和计划保存能力，无需修改消息运行时。

当前是集成预览。包号、Eve 版本、协议与部署构建是不同维度；本地验证不代替生产容量、安全或业务闭环证据。见[版本说明](installation.md)。
