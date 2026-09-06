# 商机独立化体验实施计划

> Status: Completed locally for `V26.07.02` on 2026-07-15. The unchecked boxes below preserve the original execution ledger; final evidence is in `docs/harness/03_acceptance-criteria.md` and `docs/harness/04_current-state-audit.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 将商机从阶段看板卡片升级为可独立查看、编辑、记录时间线和复盘的业务对象。

**Architecture:** 保留现有阶段看板作为摘要入口，在 `opportunities` 现有主表上通过独立迁移增加成交概率、下一步和阻碍字段；通过 `opportunity_activities` 追加式时间线记录所有系统和人工动作。前端在现有 `PipelinePage` 内打开独立详情面板，使用 TanStack Query 管理详情和时间线缓存。

**Tech Stack:** Express、better-sqlite3、Node `node:test`、React 19、TypeScript、TanStack Query、现有 UI 组件。

## Global Constraints

- 不读取、分析或迁移 `.cursor`。
- 不把 README 作为事实源。
- 不执行线上部署、真实生产写测或真实生产数据库修改。
- 本地写入测试使用“验收测试-”或“沙盒-”标识。
- 核心历史默认软归档，不删除现有商机字段或历史时间线。
- AI 不得静默修改商机事实或长期记忆。
- 每个任务先写失败测试，再写最小实现。

### Task 1: 商机字段迁移和服务层契约

**Files:**
- Create: `server/db/migrations/021_opportunity_battle_fields.js`
- Modify: `server/services/opportunitiesService.js`
- Test: `server/tests/opportunities.test.js`

**Interfaces:**
- `probability` 映射为 `probability`，始终返回 0-100 的整数或默认 0。
- `next_action` 映射为 `nextAction`。
- `blocker` 映射为 `blocker`。
- `updateOpportunity` 支持三个字段并在 `updated` 活动的 metadata 中记录 before/after。

- [ ] **Step 1: Write the failing tests**

在现有 `opportunity mutations write activity history` 测试中创建带 `probability: 35`、`nextAction: '验收测试-确认预算'`、`blocker: '等待技术参数'` 的商机；断言创建结果和更新结果返回三个字段，并断言最后一个 `updated` 活动的 metadata 包含变化。

- [ ] **Step 2: Run the focused test and verify it fails**

Run: `node --test server/tests/opportunities.test.js`

Expected: failure because the new columns and mapped fields do not exist yet.

- [ ] **Step 3: Implement the migration and service mapping**

迁移使用 `ALTER TABLE ... ADD COLUMN` 前检查 `PRAGMA table_info(opportunities)`，保证重复执行安全；服务层在 `mapOpportunity`、create、update、activity metadata 中接入三个字段，并将概率限制在 0-100。

- [ ] **Step 4: Run the focused test and verify it passes**

Run: `node --test server/tests/opportunities.test.js`

Expected: all opportunity tests pass.

- [ ] **Step 5: Commit the isolated backend field change**

Run: `git add server/db/migrations/021_opportunity_battle_fields.js server/services/opportunitiesService.js server/tests/opportunities.test.js; git commit -m "feat: add opportunity battle fields"`

### Task 2: 商机详情和人工时间线 API

**Files:**
- Modify: `server/routes/opportunities.js`
- Modify: `server/services/opportunitiesService.js`
- Test: `server/tests/opportunities.test.js`

**Interfaces:**
- `GET /api/opportunities/:id` 返回 `{ data: Opportunity }`。
- 已归档对象只允许带 `includeArchived` 的内部查询，公共详情接口返回 404。
- `POST /api/opportunities/:id/activities` 接收 `{ activityType, detail, metadata? }`；允许 `note`、`next_action`、`blocker`、`review`，空 detail 返回 400。
- 新接口创建活动后返回 `{ data: Activity }`，活动按创建时间倒序读取。

- [ ] **Step 1: Write the failing service tests**

增加测试：调用 `recordOpportunityActivity` 写入 `note` 和 `review` 两条活动，断言返回的 `activityType`、`detail`、metadata 和倒序排列；非法活动类型和空内容抛出可判断错误。

- [ ] **Step 2: Run the focused test and verify it fails**

Run: `node --test server/tests/opportunities.test.js`

Expected: failure because the public activity creation helper is absent.

- [ ] **Step 3: Implement service and route behavior**

导出受约束的人工活动函数；路由先读取未归档商机，再校验类型和内容，调用服务层并返回活动；新增 `GET /:id` 必须放在 `/:id/activities` 之前或使用明确路径匹配，避免路由冲突。

- [ ] **Step 4: Run focused tests and syntax checks**

Run: `node --test server/tests/opportunities.test.js`

Expected: all focused tests pass with no unhandled errors.

- [ ] **Step 5: Commit the API change**

Run: `git add server/routes/opportunities.js server/services/opportunitiesService.js server/tests/opportunities.test.js; git commit -m "feat: expose opportunity detail timeline API"`

### Task 3: 前端 API 类型和查询缓存

**Files:**
- Modify: `src/lib/api.ts`
- Modify: `src/hooks/useCrmQueries.ts`

**Interfaces:**
- `PipelineItem` 增加 `probability`、`nextAction`、`blocker`、归档字段。
- 新增 `OpportunityActivity` 类型。
- 新增 `getOpportunity(id)`、`getOpportunityActivities(id)`、`addOpportunityActivity(id, data)`。
- 新增 `useOpportunity(id)`，详情 query key 为 `['opportunity', id]`；时间线 query key 为 `['opportunity', id, 'activities']`。

- [ ] **Step 1: Add type-level usage in the detail component contract**

在详情组件实现前先声明其所需 API 类型和 hook 返回值，运行 `npm.cmd run build`，确认当前实现因缺少 API 函数/字段而失败。

- [ ] **Step 2: Implement the API layer and cache invalidation helpers**

所有写请求继续经过现有 `fetchApi`，新增活动写入后只失效对应商机和时间线 query，不清空其他业务缓存。

- [ ] **Step 3: Run the frontend build**

Run: `npm.cmd run build`

Expected: type check and Vite build pass after the API layer is wired.

### Task 4: 商机详情面板

**Files:**
- Create: `src/features/pipeline/OpportunityDetailPanel.tsx`
- Modify: `src/features/pipeline/PipelinePage.tsx`
- Modify: `src/hooks/useCrmQueries.ts`

**Interfaces:**
- `OpportunityDetailPanel` 接收 `opportunityId` 和 `onClose`。
- 看板活跃、丢失、赢得卡片点击打开详情，不调用 `onCustClick`。
- 下一步动作提供显式按钮调用 `createTodo({ text, customerId })`，成功后只失效 todos query。
- 保存失败时保留表单状态；活动写入失败时保留活动输入。

- [ ] **Step 1: Write the component against the API contract**

详情面板显示概要、作战字段、时间线和状态动作；使用现有 `Button` 和 lucide 图标；面板拥有稳定宽度并在窄屏下使用全宽布局。

- [ ] **Step 2: Wire card selection and refresh behavior**

在 `PipelinePage` 增加 selected opportunity state；卡片名称区域使用按钮语义打开面板；保存、阶段、赢单、丢单、恢复后刷新 summary、detail 和 activities。

- [ ] **Step 3: Run build and lint**

Run: `npm.cmd run build`; `npm.cmd run lint`

Expected: build passes; lint output must be recorded, and any pre-existing failures must be distinguished from this task.

### Task 5: 阶段验收和 Harness 记录

**Files:**
- Modify: `docs/harness/04_current-state-audit.md`
- Modify: `docs/harness/02_project-specification.md`
- Modify: `docs/harness/03_acceptance-criteria.md`
- Modify: `docs/harness/05_codex-skills-migration.md` only if skill boundary changes

- [ ] **Step 1: Run backend and frontend verification**

Run: `node --test server/tests`; `npm.cmd run build`; `npm.cmd run lint`。

- [ ] **Step 2: Run local API smoke with sandbox data**

启动本地后端，使用名称前缀“验收测试-商机独立详情”创建测试商机，读取详情、更新字段、添加时间线、推进阶段，然后归档测试记录；不得调用线上地址。

- [ ] **Step 3: Update current-state and acceptance evidence**

记录 migration 021、详情 API、时间线 API、前端面板的实际状态，并明确剩余的客户待办联动、周报素材汇总和 AI 复盘属于后续阶段。

- [ ] **Step 4: Review the diff and preserve unrelated files**

确认 `.cursor` 删除和旧 HTML 删除没有被本阶段 stage；确认没有明文凭据和生产数据写入。
