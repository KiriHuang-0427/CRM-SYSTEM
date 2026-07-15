# Phase 6 AI 中枢与记忆审计实施计划

> Status: Completed locally for `V26.07.02` on 2026-07-15. The unchecked boxes below preserve the original execution ledger; final evidence is in `docs/harness/03_acceptance-criteria.md` and `docs/harness/04_current-state-audit.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 完成记忆健康、审计队列、纠错链路、上下文过滤和 AIHub 销售控制台。

**Architecture:** 后端以 `memoryTypes.js` 为类型事实源，`memoryService` 负责审计队列和事务纠错，`contextBuilder` 统一执行默认污染过滤；AIHub 通过现有 API 层加载健康数据和审核队列，配置下沉但保留。

**Global Constraints:** 不执行生产操作；本地写入使用“验收测试-”前缀；纠错不得物理删除原记忆；AI Key 只脱敏显示；任何 P0 失败先修复再继续。

## Task 1: 健康指标与审计队列

**Files:** `server/services/ai/memoryAudit.js`, `server/services/memoryService.js`, `server/routes/memories.js`, `server/tests/memory-audit.test.js`

- [ ] 先写失败测试覆盖五类健康指标、审计队列 kind 白名单和非法 kind 400。
- [ ] 实现健康统计和统一审计队列。
- [ ] 运行 focused test 和全量后端测试。

## Task 2: 纠错链路与上下文过滤

**Files:** `server/services/memoryService.js`, `server/routes/memories.js`, `server/services/contextBuilder.js`, `server/tests/memory-audit.test.js`, `server/tests/customer-context.test.js`

- [ ] 先写失败测试证明低可信/错误/已纠正记忆不进入上下文。
- [ ] 写失败测试证明纠错归档旧记录、创建修正版、保留来源和双向关联，重复或非法纠错被拒绝。
- [ ] 实现事务纠错和统一上下文过滤。
- [ ] 运行 focused test 和全量后端测试。

## Task 3: AIHub 销售控制台

**Files:** `src/lib/api.ts`, `src/features/aihub/AIHubPage.tsx`

- [ ] 接入 AI audit、memory stats、审计队列和纠错 API 类型。
- [ ] 重排首屏为 AI 状态、记忆健康、审核入口、四域池；配置折叠下沉。
- [ ] 审核列表支持关联客户、无需关联、纠错和归档。
- [ ] 运行 build 和 lint，检查窄屏文本与控制不重叠。

## Task 4: 阶段验收

**Files:** `server/scripts/acceptance-phase6-memory-smoke.ps1`, `docs/harness/02_project-specification.md`, `docs/harness/03_acceptance-criteria.md`, `docs/harness/04_current-state-audit.md`, `docs/harness/06_goal-resume-status.md`

- [ ] 运行全量测试、build、lint、diff check。
- [ ] localhost smoke 验证审计、纠错、上下文过滤和清理边界。
- [ ] 更新 Harness、回退记录和 self-improvement，确认下一入口为最终全 Goal 验收。
