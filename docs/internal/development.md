---
title: 开发与变更流程
description: 用 APCC 维护当前工作，保持变更范围、源码分发和验证可追溯。
---

# 开发与变更流程

## 开始工作

阅读根 [AGENTS.md](../../AGENTS.md)。冷启动先确认 APCC 可用，阅读 workflow guide，启动站点并看 status；上下文仍热时不要反复初始化或重启。

```bash
apcc site start
apcc status
apcc task list --all
git status --short
```

新任务/计划边界先更新 `.apcc` 再实现。任务状态、owner 和范围使用 CLI 修改；批量结构变更后 `apcc doctor check`。`docs/` 解释设计与操作，`.apcc/` 记录当前结构化工作，不在 YAML 中堆长篇设计。

已有未提交改动可能属于其他授权任务。先归属再编辑，不盲目 reset、clean、checkout 或覆盖构建产物。线上目录、秘密文件、用户数据库不作为实验沙盒。

## 本地开发

Node 24，使用 `npm ci` 保持 lockfile。开发主入口 `npm run dev`；仅调试 runtime 才独立运行 dev:eve。Host 流程还需产品数据库、正确令牌与 mailbox worker，不能以 localStorage 纯 UI 测试替代。

SDK 源码在 packages，dist 也随仓库提交。源码变更后 `npm run build:sdk`，核对声明与输出差异。宿主示例使用公开入口，不引用私有 src。不要在一次纯界面修改中顺便升级所有依赖或改共享 CSS 规则。

## 按改动选择入口

| 改动 | 同步内容 |
| --- | --- |
| 新增工具 | agent/tools、compiled catalog、policy/hook、参数与取消、测试、工具指南 |
| Runtime Config 字段 | Contracts parser、默认目录、agent resolver、UI catalog、类型/示例 |
| HTTP 字段 | route 输入验证、service、Contracts/Client、错误码、API 参考 |
| UI 投影 | adapter、conversation / presentation、重连/窗口/取消测试 |
| 存储结构 | migrations、store、owner/index/事务、恢复与回滚说明 |
| provider | 超时、重试唯一责任方、流中断和写入副作用防重放 |
| 文档 | authored guide、生成参考、示例编译、链接与站点构建 |

## 修改框架相关代码

Eve 和 Next 指南以安装版本为准。先检查 package 实际解析位置，读对应 docs；只有包文档缺失才用官方站点。升级先列破坏性变化、补丁处理和验收矩阵，经授权再改版本。不能把 Eve 官方能力与底座额外产品能力混为一谈。

## 审查要求

提交说明讲清问题、最终行为、为何放在此层、验证及剩余限制。状态机修改附权威事件/回执路径与失败恢复依据；不要靠新增很多布尔标记或按时间戳排序来修错序。

数据写入不能把“异常捕获”当成功，查询不可用不能返回假零。错误脱敏并保留稳定 id。界面观察事件不应复制业务 reducer。优先复用现有 grant、receipt、cursor 和 adapter。

实现完成后执行[测试矩阵](testing.md)和[文档检查](documentation.md)。GitHub 发布、推送与部署是独立动作，只有用户明确授权时执行，不能把“部署线上”解释成“创建 GitHub Release”。
