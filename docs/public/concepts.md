---
title: 核心概念
description: 用会话、轮次、投递、事件和执行组理解运行模型。
---

# 核心概念

用户消息成为一份 delivery；一个 turn 可包含多次模型调用、思考、工具和人工输入。思考结束不等于 turn 结束，工具也可在正式文本之前发生。

| 概念 | 含义 | 区别 |
| --- | --- | --- |
| Thread | UI 容器、标题、偏好和历史 | 不等于模型请求 |
| Session | Eve 持久会话，稳定 sessionId | reset 后原 id 不再复用 |
| Turn | 执行轮次，稳定 turnId | 不按每段思考/文本分别计数 |
| Delivery | 已接纳的消息、回答或控制 | 接收不等于业务完成 |
| Model run | 单次模型生成 | 同一 turn 可有多次 |
| Call / interaction | 工具调用/人工交互 | UI 不是权限边界 |
| AgentRun | 后台任务记录 arun_… | 不直接复用 UI thread 状态 |
| 执行组 | UI 对任务过程的计时和折叠 | 不额外创建模型上下文 |

## 追加、停止与结果

运行中追加可在模型步骤安全边界 steering，不必等整个任务结束。目标 turn 已结束时，消息可以成为下一轮。工具、思考和正式回复因此不保证一对一相邻。

停止涉及立即冻结展示、取消目标执行和服务端结算；不能撤销已完成的外部 HTTP 写入或文件动作。工具需实现自己的幂等与事务。

界面历史、持久事件和模型上下文是不同表示：UI 可折叠过程，服务端可压缩模型上下文，日志可保留事件。当前仍有上下文压缩；todo 移除并不意味压缩移除。

## 游标

- Session `streamIndex` 是排他 source-line 游标。一行可含多事件，去重用 `position.line` + `position.index`。
- AgentRun 拉取采用返回的 `nextCursor` 和事件 `sequence`，不能与 Eve 游标互换。
- 不用数组长度、时间戳、UI 当前数量作为服务端顺序。

部署提供可执行能力，Runtime Config 发布可选目录，policy 收窄授权。下拉框、欢迎建议、renderer、clientContext 都不能注册或授权工具。

下一步：[构建智能体](build-agent.md)、[上下文与状态](capabilities/state-and-context.md)。
