---
name: crm-release
description: CRM系统版本发布全流程。版本号递增→构建→部署→冒烟测试→Git→KB同步→决策日志。当用户提到部署、deploy、发版、version release、版本发布、推到服务器时使用。
---

# CRM 版本发布全流程

从代码变更到生产上线的完整流程。日常说"部署"也走此流程（含版本号递增）。

## 版本号规则

- 格式：`V{年}.{月}.{序号}`
- 月份必须为实际日历月，序号递增不跳号

## 执行步骤概览

按顺序执行，详细操作见 [release-procedure.md](references/release-procedure.md)：

1. 确定版本号（VERSION.md 递增）
2. 更新 VERSION.md
3. 更新 server/index.js 版本号（2 处）
4. 更新 ARCHITECTURE.md（如有架构变更）
5. `npm run build` 构建前端
6. `py deploy_server.py` 部署
7. 冒烟测试 — 详见 [smoke-and-rollback.md](references/smoke-and-rollback.md)
8. Git commit + tag
9. KB 同步（VERSION.md / ARCHITECTURE.md → D:\知识库创建\08_CRM系统\）
10. 更新决策日志（Node.js 脚本写入，严禁 PowerShell）
11. Git push + push tags

## 完成后输出

向用户报告：
- 版本号
- 部署状态（health 响应）
- 数据完整性（记忆数量）
- Git commit hash + tag
- KB 同步状态
- 远程推送状态
