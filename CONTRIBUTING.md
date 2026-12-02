# 参与维护

先阅读 [AGENTS.md](AGENTS.md) 和[维护者手册](docs/internal/index.md)。本项目使用 APCC 管理目标、计划与任务，使用 docs 解释稳定设计。

1. 查看 `git status` 与 `apcc status`，识别已有改动和当前范围。
2. 新任务先更新 APCC，再实现；Eve/Next 代码先读安装版本指南。
3. 保持宿主业务与通用底座分离，使用公开契约、工具策略与适配器。
4. 新 API/能力同步类型、parser、测试、使用示例与文档。
5. 修改 SDK 后构建并审查提交的 dist；运行针对性测试与 docs:check。
6. 记录实际验证、限制与未执行项，发布和部署按单独授权进行。

```bash
npm ci
npm run build:sdk
npm run docs:generate
npm run docs:check
apcc doctor check
```

状态机变更必须遵守[运行时不变量](docs/internal/runtime-invariants.md)，验证参照[测试策略](docs/internal/testing.md)。文档预览、公开站构建和内容边界见[文档工程](docs/internal/documentation.md)。

不要提交密钥、用户资产、数据库、运行日志或未脱敏证据；不要覆盖其他已授权工作，或为适配单个宿主改写底座默认行为。安全问题私下联系部署维护者并提供最小复现。
