# Phase 6 AI 中枢与记忆审计设计

## 目标

把 AI 中枢从配置页升级为销售 AI 控制台，并补齐记忆健康、审计队列、纠错和上下文污染防线。配置能力保留但下沉；本阶段不执行生产操作。

## 当前事实

- `memoryAudit.audit()` 只有总量、四域、近 7 天、反馈和自动/手动统计。
- `memoryService` 已有未关联查询、关联客户、无需关联和归档，但没有修正版链路。
- `contextBuilder` 只过滤 `is_archived=0`。
- `AIHubPage` 已有四域池、手动写入和配置，但没有加载 `/api/ai/audit`、`/api/memories/stats/summary` 或审核队列。

## 后端设计

### 健康指标

`memoryAudit.audit()` 增加：

- `unlinkedCustomerMemories`：客户域类型且 `customer_id IS NULL`。
- `lowConfidence`：活跃且 `confidence < 0.5`。
- `invalidTypes`：活跃且 `memory_type` 不属于 `memoryTypes.js`。
- `pendingReview`：活跃且 `review_status` 为 pending 或空。
- `missingSourceEvidence`：活跃且没有 `source_kind`、`source_table/source_id` 或 `source_file` 证据。
- `corrected`：历史中 `review_status='corrected'` 的数量。

### 审计队列

新增 `GET /api/memories/audit-queue?kind=`，kind 白名单：

- `unlinked_customer`
- `low_confidence`
- `invalid_type`
- `pending_review`
- `missing_source`

所有结果返回统一 Memory 结构、分页和总数。非法 kind 返回 400。

### 纠错链路

新增 `POST /api/memories/:id/correct`：

1. 校验原记忆存在且未归档。
2. 校验修正版 `memoryType` 属于 `memoryTypes.js`。
3. 事务内归档原记忆，设置 `review_status='corrected'`、原因和审核时间。
4. 创建修正版，`source_kind='correction'`、`source_table='ai_memories'`、`source_id=<oldId>`。
5. 在 `ai_memory_links` 记录 `corrects` 和 `corrected_by` 双向关系。
6. 返回原记忆 ID、修正版 Memory 和关联证据。

### 上下文过滤

L2/L3/L4 默认只使用：

- `is_archived=0`
- `review_status` 不属于 `archived/corrected/wrong`
- `confidence >= 0.5`

审计查询仍能看到低可信和历史纠错记录；只限制 AI 默认上下文。

## 前端设计

AIHub 首屏按以下顺序：

1. AI 可用状态与当前模型。
2. 记忆健康指标：总量、未关联客户、低可信、非法类型、待审核、缺来源。
3. 审计队列入口，可打开列表执行关联客户、无需关联、纠错和归档。
4. 四域记忆池。
5. 手动写入记忆。
6. Provider 配置放入折叠的次级区域。

审核列表必须展示类型、客户、可信度、来源和摘要。纠错采用明确表单，不允许直接覆盖原记忆。

## 验收边界

- 低可信、错误、已纠正、归档记忆不进入默认 AI 上下文。
- 纠错后原记录仍可审计，修正版有来源和双向关联。
- 非法类型不能通过纠错接口写入。
- 审计队列非法 kind 返回 400。
- AIHub 不展示完整 API Key，AI 不可用不影响审计和 CRM 主链路。
- 自动测试、build、lint、本地 localhost smoke 和测试数据清理均通过。
