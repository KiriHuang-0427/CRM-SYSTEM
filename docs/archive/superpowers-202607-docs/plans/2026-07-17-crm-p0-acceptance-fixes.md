# CRM 第一轮验收 P0 修复计划

> 依据：`docs/harness/10_frontend-sop-run-2026-07-16.md`  
> 范围：修复第一轮人工验收确认的 9 类 P0 问题；不进行生产部署，不修改真实线上数据。  
> 执行策略：当前分支分批修改，每批先补回归测试，再实现，再运行对应测试和全量门禁。

## 目标与硬边界

### 目标

1. 所有自动记忆具备合法类型、正确客户归属和可追溯来源。
2. 客户跟进待办在写入后可在仪表盘行动清单中看到，并保持客户/商机双关联。
3. `no_customer` 审核结果不再回到未关联队列。
4. 归档客户及其关联业务对象的派生记忆不再进入默认 AI 上下文。
5. 商机表单不会丢失未保存输入，日期可持久化，空名称和无变化提交被阻止。
6. AI 中枢失败态不显示互相矛盾的零值或未配置状态，桌面/移动端关键内容可达。

### 不做

- 不迁移或删除 `pipeline_stages`，不新增业务表。
- 不改变 `/api/memories` canonical 边界和 legacy 委托关系。
- 不用真实客户、真实周报或真实 AI Key 做测试。
- 不把 P1 可访问性和 P2 图表警告扩大为本轮 P0 重构；只修复会阻断核心链路的布局问题。
- 不更新验收为“通过”，直到失败和阻塞 SOP 重新执行。

## 执行批次

### Batch 0：隔离与基线

1. 核对当前分支、工作树和未提交文件，不覆盖用户已有改动。
2. 创建本批次 SQLite 一致性备份和 manifest，记录 schema、integrity 和核心表活动数。
3. 运行现有后端相关测试，确认基线。
4. 所有新增测试使用 `验收测试-` 或 `SOP-` 前缀、临时 `DB_PATH` 和独立端口。

### Batch 1：记忆来源与审核队列

涉及文件：

- `server/services/memoryLogger.js`
- `server/routes/customers.js`
- `server/services/memoryService.js`
- `server/services/ai/memoryAudit.js`
- `server/services/memoryRouter.js`
- `server/tests/memory-audit.test.js`

实现要求：

1. `memoryLogger.contact` 增加 `contactId` 参数，写入 `source_table=contacts`、`source_id=<contactId>`。
2. 联系人新增/更新调用先读取当前客户名和联系人名，再生成完整可读摘要。
3. `getUnlinkedMemories`、`getMemoryAuditQueue({kind:'unlinked_customer'})` 和 `memoryAudit.audit()` 排除 `review_status=no_customer`。
4. 保留 `no_customer` 记录、审核原因和时间，不物理删除。

测试要求：

- 联系人新增/更新日志包含客户名、联系人名和联系人 ID。
- 已标记 `no_customer` 的记忆不出现在未关联队列，仍能通过审计字段读取。
- 已关联记忆不能被标记为 `no_customer`。

### Batch 2：行动清单和上下文生命周期

涉及文件：

- `server/services/battleOverviewService.js`
- `server/services/contextBuilder.js`
- `server/services/memoryRouter.js`
- `server/tests/battle-overview.test.js`
- `server/tests/customer-context.test.js`

实现要求：

1. 行动 fallback 纳入活动的 `customer_followup` 待办，不要求必须存在截止日期。
2. 保留待办的客户名、商机 ID 和分类；排序和数量上限不能让新写入的客户跟进静默消失。
3. 客户名路由只匹配活动客户，归档客户不再成为上下文目标。
4. 默认上下文过滤活动客户及来源业务对象：客户、联系人、商机、待办、速记、作战笔记；来源对象归档后不返回派生记忆。
5. 继续排除记忆自身 `is_archived`、低可信、`corrected`、`wrong` 和其他既有排除状态。

测试要求：

- 无截止日期的客户跟进待办出现在 `actionFallback`。
- 商机详情生成的客户/商机双关联待办可被战情接口返回。
- 归档客户后，关联商机记忆不出现在 `buildContextQuery` 的 memories、insights 或 strategy。
- 归档客户名称不会把上下文路由到旧客户。

### Batch 3：商机表单与接口契约

涉及文件：

- `server/services/opportunitiesService.js`
- `server/routes/opportunities.js`
- `server/tests/opportunities.test.js`
- `src/features/pipeline/OpportunityDetailPanel.tsx`
- `src/features/pipeline/PipelinePage.tsx`
- `src/lib/api.ts`
- 对应前端测试文件

实现要求：

1. 服务层对名称执行 trim 后非空校验；空名称返回明确 400，不创建无意义活动。
2. 更新接口区分“字段未提供”和“字段明确清空”，日期字段使用稳定的 `expectedCloseDate -> expected_close_date` DTO 映射。
3. 更新无实际变化时不写 `Opportunity updated` 时间线。
4. 阶段 mutation 不得覆盖详情表单的未保存本地字段；在 dirty 状态下提示保存/放弃，或只更新阶段字段并合并服务端响应。
5. 阶段、日期、名称的保存失败必须保留用户输入并显示错误。

测试要求：

- 空名称创建和更新均被拒绝。
- `expectedCloseDate` 保存后数据库和再次读取值一致。
- 无变化更新不增加活动记录。
- 阶段更新后其他未保存字段仍在表单中，或被明确提示处理。

### Batch 4：AI 中枢失败态与核心响应式边界

涉及文件：

- `src/features/aihub/AIHubPage.tsx`
- `src/features/aihub/AIHubPage.test.tsx`
- `src/features/pipeline/PipelinePage.tsx`
- `src/features/dashboard/DashboardPage.tsx`
- 相关 CSS/布局文件

实现要求：

1. AI 中枢统一聚合 query 状态；读取失败时显示错误和重试，不把指标替换为零，不把旧配置误报为“未配置”。
2. 有缓存数据时失败态保留旧数据并标记 stale；无缓存时才显示空态。
3. 移动端指标网格、采纳率和长文本设置 `min-width: 0`、可换行和稳定网格轨道，页面整体 `scrollWidth` 不得超过 viewport。
4. 商机看板横向滚动限制在看板容器内，页面壳不整体溢出。
5. 不在本批次改变业务数据协议。

测试要求：

- AI Hub API 失败时只显示一个明确失败态，指标不伪装为零。
- `390x844` 和 `1440x900` 下计算布局无整体横向溢出。
- 原有 AI Hub 正常态、手动记忆和审核入口测试保持通过。

### Batch 5：验证、人工回归与文档

1. 每批运行对应测试；全部批次完成后运行：
   - `npm.cmd run build`
   - `npm.cmd run lint`
   - `npm.cmd test`
   - `git diff --check`
2. 启动隔离本地服务，运行 `/api/health`，核对版本和 schema。
3. 用新的 `RUN-20260717-002` 沙盒数据重新执行：
   - `DASH-003`
   - `CUST-005`
   - `OPP-005/006`
   - `AIHUB-005`
   - `STATE-001/002`
   - `RESP-001`
   - `FLOW-001/002`
4. 准备专用测试周、测试 AI Key 和可控错误夹具后，再补执行当前阻塞的周报、AI 配置、看板终态和跨页用例。
5. 生成验收后备份，核对所有 `SOP-*` 数据归档、核心活动计数和 `integrity_check`。
6. 更新 `09_frontend-operation-sop.md` 和新增第二轮报告；未通过前保持“禁止上线”。

## 回退边界

- 任何批次测试失败，只回退当前批次文件和隔离数据库，不触碰上一批已验证结果。
- 数据库写测只允许临时 `DB_PATH`；主库修改前后必须有 SQLite backup API 备份和 manifest。
- 前端布局或表单改动出现核心链路退化时，保留后端修复，单独回退前端批次。
- 生产部署、版本号更新、commit、push 和线上 smoke 不在本计划内，需通过发布门禁单独执行。

