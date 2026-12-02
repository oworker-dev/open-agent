---
title: 子代理
description: 委派任务、指定角色名、观察子会话并安全控制生命周期。
---

# 子代理

`agent` 工具把任务交给子会话。子会话拥有自己的 sessionId、stream cursor 和执行状态；它与主会话有关联，但不是将主会话复制到另一个消息数组。

## 角色名

当前部署扩展官方工具输入，可在创建时指定 `nickname`（去除首尾空白后 1–80 字符，禁止控制字符），例如“代码审查”。工具其余参数仍沿用安装 Eve 的 agent 工具描述；不要凭空构造不存在的参数。续用已有子会话保留其名称。

工具标题显示 nickname，主工作区右侧打开子会话，保留主视图。已关闭/终态子会话隐藏输入；子代理列表可提供手动关闭。宿主可替换 loadSubagents / controlSubagent，但应使用耐久记录而非只从当前可见事件猜测子代理。

## 控制

读取：`GET /api/agent/sessions/:sessionId/subagents`。控制：`POST /api/agent/subagents/:childSessionId`，action 可为 send、resume、wait、interrupt、close。send/resume 有 message，可带 operationId；wait 可带 timeoutMs。

interrupt 停止当前执行，close 结束生命周期，不应仅隐藏 UI。服务会检查主子关系和 owner；知道 childSessionId 不构成授权。读取子流也不能复用主流 cursor。

## 预算与边界

委派仍应继承运行授权与预算约束，不能因子代理绕过被禁用工具。并行子任务增加模型、沙箱、连接和事件量，按部署容量选择数量；不要把工具支持委派理解为无限并发。

任务边界清楚时委派最有价值；需要共享业务状态时通过宿主受控接口写入并对账。父代理收到自然语言成功回复不等于外部业务已落库。
