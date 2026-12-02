---
title: 安装与版本
description: 获取源码或 SDK、固定版本并区分源码与发布能力。
---

# 安装与版本

## 选安装对象

- 自部署：完整仓库，以及 provider、数据库、资产和沙箱。
- 接入现有服务：只安装所需 Contracts/Client/UI/Host 包，不必再运行一个 Eve。
- 扩展执行能力：服务维护者审核工具或 adapter 后构建部署。

## 当前发行方式

本工作区五个 SDK 同为 `0.1.0-alpha.20`，且带 `private: true`，**没有发布到 npm**。发行工作流生成 tarball 和 `SHA256SUMS`。从[官方 GitHub Releases](https://github.com/oworker-dev/open-agent/releases) 获取实际存在的归档、验证摘要后安装。将以下 `VERSION` 替换为下载版本：

```bash
npm install ./oworker-open-agent-contracts-VERSION.tgz \
  ./oworker-open-agent-client-VERSION.tgz
```

React 宿主再安装同批 UI 与其 peerDependencies；使用 Client `/eve-session` 子路径时安装与服务匹配的 Eve：

```bash
npm install eve@0.85.0
```

Headless 根入口不加载 Eve。各包路径见[参考](reference/index.md)。

## 源码构建

使用 Node.js 24 和仓库 lockfile：

```bash
git clone https://github.com/oworker-dev/open-agent.git
cd open-agent
npm ci
npm run build:sdk
```

`postinstall` 应用固定 Eve 版本的补丁。跳过安装脚本、删除补丁或擅自升级 Eve 会改变工具授权、取消等行为。

SDK 的 `dist/` 随仓库提交；修改源码必须重建。宿主使用公开包入口，不依赖 `packages/.../src` 等私有路径。

## 版本层次

| 维度 | 当前值/含义 |
| --- | --- |
| 包版本 | `0.1.0-alpha.20`，五包同批 |
| Eve | `0.85.0`，含仓库补丁 |
| Run / Session / Host Capability 契约 | `0.1.0-draft` |
| Runtime Config / iframe 契约 | `0.1.0` |
| 部署 revision | commit、构建目录与 sandbox image digest |

本批新增外部 Skill 包与版本化运行配置、宿主输入框插槽和交付卡、长会话历史投影及按需加载工具结果、审批恢复和聊天区上下文压缩提示。请从同一 GitHub Release 获取所需 SDK，并使用匹配的服务构建。

## 升级

记录服务、宿主包和镜像版本，在独立环境验证问答/批准、取消、追加、重连、上传和结果链接。服务与宿主采用匹配构建。备份数据库；跨 Workflow 代际明确旧会话处理政策并隔离数据库。

安装成功不代表真实运行成功。下一步：[快速上手](quickstart.md)或[集成路径](integrations/index.md)。

## 许可状态

当前仓库尚未包含 LICENSE，SDK 保持 private；开源许可和 npm 发布政策尚待项目负责人确定。文档描述已有能力，不代表已改变这些分发政策。
