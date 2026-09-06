# Phase 5 待办与周报复盘实施计划

> Status: Completed locally for `V26.07.02` on 2026-07-15. The unchecked boxes below preserve the original execution ledger; final evidence is in `docs/harness/03_acceptance-criteria.md` and `docs/harness/04_current-state-audit.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 完成待办三分类、待办记忆日志覆盖、周报四源素材和 AI 反思确认写入。

**Architecture:** 通过版本化迁移增加待办分类和反思草稿表；待办路由继续作为主写入口并统一分类/归属校验与 memoryLogger；周报反思先保存服务端草稿，确认接口执行唯一的长期记忆写入。前端保留基础周报编辑能力，在反思结论区显示候选写入条目和确认按钮。

**Global Constraints:** 不执行生产操作；本地写入使用“验收测试-”或“沙盒-”；不增加提醒/重复任务/复杂优先级；AI 不得绕过确认写入长期记忆；保留现有用户修改和无关删除。

## Task 1: 待办分类与日志

**Files:**
- Create: `server/db/migrations/023_todo_categories.js`
- Modify: `server/routes/todos.js`
- Modify: `server/services/memoryLogger.js`
- Modify: `src/lib/api.ts`
- Modify: `src/features/dashboard/DashboardPage.tsx`
- Test: `server/tests/todos.test.js`

- [ ] 写迁移/分类失败测试，运行 `node --test server/tests/todos.test.js` 确认缺列或非法分类失败。
- [ ] 增加三个枚举、GET 分类筛选、POST/PUT 校验和前端分类选择。
- [ ] 在创建、完成、归档路径调用带 `sourceId` 的 `memoryLogger.todo`。
- [ ] 运行 focused test、build、lint。

## Task 2: 四源周报素材

**Files:**
- Modify: `server/services/ai/weeklyReflectionService.js`
- Test: `server/tests/weekly-reflection.test.js`

- [ ] 写测试准备四类带“验收测试-”标识的来源记录，断言周报上下文包含四类来源。
- [ ] 将客户作战笔记和商机时间线加入上下文，并保留 source kind、source ID、客户/商机名称。
- [ ] 运行 focused test 和全量后端测试。

## Task 3: 反思草稿确认写入

**Files:**
- Create: `server/db/migrations/024_weekly_reflection_drafts.js`
- Modify: `server/routes/ai.js`
- Modify: `src/lib/api.ts`
- Modify: `src/pages/WeeklyPage.tsx`
- Test: `server/tests/weekly-reflection.test.js`

- [ ] 先写测试证明 conclude 不增加 `ai_memories`，确认接口才增加一条。
- [ ] 保存 draft JSON 和状态，conclude 返回 preview/writeSteps，不直接写记忆。
- [ ] 实现 confirm 白名单、类型/域校验、幂等和写入来源证据。
- [ ] 前端显示候选写入明细，提供确认按钮；确认后显示 done，失败保留预览。
- [ ] 运行后端测试、build、lint 和本地 AI disabled 兜底检查。

## Task 4: 阶段验收

**Files:** `docs/harness/02_project-specification.md`, `docs/harness/03_acceptance-criteria.md`, `docs/harness/04_current-state-audit.md`, `docs/harness/06_goal-resume-status.md`

- [ ] 运行全量测试、build、lint、diff check。
- [ ] 本地沙盒 smoke 验证三分类、商机关联、周报基础读写和确认边界。
- [ ] 更新事实审计和 self-improvement 记录，确认下一阶段入口为 AI 中枢/记忆审计。
