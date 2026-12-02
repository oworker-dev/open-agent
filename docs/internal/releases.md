---
title: 版本、发布与升级
description: 区分源码、SDK 分发、GitHub Release、沙箱镜像与在线服务。
---

# 版本、发布与升级

代码改好、构建通过、推送 GitHub、创建 Release 和部署在线服务是五件事。只执行本次授权的动作，最终报告明确哪些已完成。

## 版本边界

根和五个 SDK 保持同批 alpha 版本，公开 version 常量、示例和归档引用同步。协议 contractVersion 独立。Runtime Config id/version 表示配置身份；源 revision 和镜像 digest 表示具体部署。

工作区当前包号为 `0.1.0-alpha.20`，作为 Eve 0.85.0 升级前的基线。发布新能力应增加 prerelease 版本，不覆盖原 tag/asset。当前没有 npm 发布，`private:true` 不能擅自移除。许可和稳定支持政策需产品负责人明确决定。

## 发布前

1. 归属未提交变更，审查公开契约和迁移，生成 SDK dist 与文档参考。
2. 串行运行 typecheck、单元、协议与生产构建、分发、宿主示例门禁；browser job 另跑。
3. docs:check、docs:build 与 APCC doctor 通过；核对外部产物没有内部/控制面资料。
4. 真实环境按[部署验收](../public/operations/deployment.md)验证，不把 mock 或历史证据写成这次真实通过。
5. 检查 git diff、secret、包内容、版本和迁移说明；dist 必须提交后 source-distribution clean gate 才有意义。

## GitHub 与镜像

CI 位于 [.github/workflows/ci.yml](../../.github/workflows/ci.yml)，Release 位于 [.github/workflows/release.yml](../../.github/workflows/release.yml)。tag `v<version>` 触发五个 SDK tarball、SHA256SUMS、provenance，以及 sandbox 镜像、SBOM 和 digest probe。

需等待主 CI、browser、image probe 和 prerelease 全部成功，再核对归档、摘要与 attestation。workflow 启动或 tag push 不算发布成功。失败 tag 不移动，修正用下一版本。

宿主更新固定 tarball 和匹配服务 revision；服务固定不可变 sandbox digest。不要先让宿主依赖尚不存在的归档。镜像 Actions 权限由 GITHUB_TOKEN 与仓库 package 关联管理，不把个人 owner token 放仓库。

## 在线部署

在独立 release 目录构建和迁移，部署全部必要 worker，切流量前验收。用户说“上线服务”不自动授权 push/tag/release；反之发布 SDK 也不自动部署服务。保留回退 release、数据库备份和明确的新旧会话政策。

## Eve / Next / AI SDK 升级

先对照 lockfile 实际版本到目标版本，阅读官方安装 docs / changelog；比较公开类型、stream schema、hooks、tools、压缩、approval、subagent、sandbox、Workflow target 与 adapter。

逐 hunk 处理 [Eve patch](../../patches)，删除已被上游替代且验证过的逻辑，不能同时保留两套事件累计合并。验证[运行时不变量](runtime-invariants.md)，尤其即时取消、旧轮晚到回执、新消息、问答和频繁增量。

升级报告区分上游原生修复、我方补丁、仍存在的问题和真实 UX 验收。上游 release note 声称修复不等于本项目部署必然修复。更详细历史发布记录保留在[旧 runbook](../releasing.md)，出现冲突以当前源码与本手册为准。
