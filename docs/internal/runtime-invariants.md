---
title: 运行时不变量
description: 消息、追加、问答、取消、游标与前端性能变更必须维持的约束。
---

# 运行时不变量

先找执行事实与归属，再调整投影。消息顺序问题不应通过临时交换数组元素解决，取消问题不应只隐藏 spinner。

## 身份与游标

| 身份 | 不变量 |
| --- | --- |
| sessionId | 单个耐久会话，owner 校验跨所有控制与读取路径 |
| turnId | 目标轮边界，取消旧轮不得停止新轮 |
| clientMessageId / operationId | 用户逻辑提交的稳定身份，重试不能新生成 |
| deliveryId | Eve 接纳与结算身份，不等同于 turn |
| callId / partId | 工具调用与内容片段稳定身份 |
| position.line/index | v27 权威顺序，同源行内多个 facts |
| streamIndex | 下一未读完整源行，不是扁平 event count |
| Run sequence / UI window index | 各自领域游标，不能代替 streamIndex |

cursor 与持久投影应一致保存；不能消费同一行第一条 fact 就永久跳过其余 facts。refresh/reconnect 合并按源位置去重，不按客户端接收时间重排。

## 接纳、消费和 FIFO

queued → delivering → accepted → committed 含义不同。网络响应丢失只能标记 ambiguous，不能直接再次投递。普通消息由 `delivery.consumed` hook 结算；该事实也能将 admission-ambiguous 项推进 committed 并释放 FIFO 阻塞。结构化 HITL respond 在独立 admission 成功边界提交，不等待不存在的普通 consumed。

同一逻辑用户消息最多一份耐久消费记录和一个可见用户气泡。optimistic/pending 与回放到的事实按 clientMessageId 合并，编辑后立即停止也不能留一份重复临时消息。

lease 只允许一个调度者持有；失去 lease 不代表没有副作用。worker 重启、多个 Web 副本与浏览器关闭不得破坏服务端 FIFO。每次边界处理只改变自己的 item/turn。

## 追加与问答

已接纳 steer 在安全模型边界介入，expectedTurnId 过期不能误投到另一个正在执行的轮。思考完成不等于整个任务结束，工具可在 reasoning 阶段运行；前一段推理/工具仍是真实上下文。

问答可能被新消息中断，必须及时关闭旧 interaction 并让新消息继续。respond 不得等待当前 turn idle 造成死锁。被结算的问题不能重复回答；多选答案仍走标准文本编码，不额外造一个问答流。

edit 只使用真实 checkpoint / beforeTurnId。被 steer 消费且无独立 checkpoint 的消息应拒绝编辑，不能猜测截断位置。编辑事务失败后保留可诊断状态，不把旧 pending 复活。

## 停止与退休

用户停止后 UI 立即冻结目标输出，后台向目标 turn 传播取消并结算；不是等待所有 provider 断开才让界面反馈。清理旧流、旧回调和旧 pending 只影响旧提交，不能污染立即发送的新消息。

本地 AbortSignal 仅取消请求/消费，不自动取消服务端任务。外部写入已发生不能撤销。Headless 独占 Run 可以按 grace 策略退休其专属 session；不能把同样做法无条件用于共享交互 session。

reset 以目标 reset receipt 或 session terminal 确认退休，不等待 model turn result；失败保留句柄。delete 记录 owner 授权 tombstone，后台只清理被授权对象，终态 Run 本身不是删除整段会话权限。

## 投影与性能

- Eve 合并同一 callId 的相邻参数增量，等待上限 32 ms，达到队列或体积上限、接到后续事实或关闭时立即排出。progress 快照替换，最终结果覆盖进度。
- 历史窗口在 PostgreSQL 验证源行顺序后省略已有权威值的中间增量，保留首次增量的顺序和时间。分页使用原始事件下标，恢复流使用最后完整 Eve 源行的下一位置。源记录缺失时进入修复流程。
- 工具和 reasoning 按源事件因果顺序展示，不将工具统一搬到思考前面。
- reasoning 结束即停其计时，执行组计时可继续。无 reasoning 正文的占位在真实工具/内容接管后退出。
- interrupted 工具的图标与标题必须进入终态，不能留下运行视觉。
- 高速事件进行有界批处理，避免逐字符重建全量 transcript、同步持久化或昂贵 Markdown 重算。
- 首次任务执行组只触发一次上推；普通聊天保持底部跟随，阅读历史时尊重用户滚动。
- 首次 refresh hydration 显示 loading，权威历史完成后定位底部；不闪空白引导页。

## 所在模块与回归

流和窗口：[stream-range.ts](../../packages/agent-ui/src/agent-workspace/stream-range.ts)、[eve-message-adapter.ts](../../packages/agent-ui/src/agent-workspace/eve-message-adapter.ts)。对话归组：[conversation-messages.ts](../../packages/agent-ui/src/agent-workspace/conversation-messages.ts)、[turn-presentation.ts](../../packages/agent-ui/src/agent-workspace/turn-presentation.ts)。投递：[mailbox service](../../server/agent-mailbox/service.ts)、[consumption](../../agent/lib/mailbox-consumption.ts)。

测试至少包括快速多次追加、edit→stop、ask→append、stop→send、丢失 admission 回执、同一源行多 facts、窗口补页与实时流交错。更完整门禁见[测试](testing.md)。
