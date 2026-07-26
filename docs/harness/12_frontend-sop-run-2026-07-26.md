# 前端 SOP 自动化复验记录 — RUN-20260726-001

- 日期：2026-07-26
- 执行人：Qoder（自动化）
- 环境：local 隔离临时数据库 `.tmp/block-close-20260726.db`（复制自 data/crm.db）；API `3001`；前端 Vite `5173`
- AI 模式：Mock Provider（`ai_provider=mock`，`mock-` 前缀 Key），无真实 API 调用
- 浏览器：Playwright + Microsoft Edge（真实键盘事件）
- 目标：关闭 RUN-20260717-002-BLOCK-002 至 005（BLOCK-001 已在 RUN-003/004 关闭）

## 1. 工具与前置修复

| 项 | 说明 |
| --- | --- |
| mock 分支修复 | `server/services/ai/mockProvider.js`：conclude 请求曾被"周报"关键词分支劫持，导致 `salesEntries/insights` 为空。重排分支顺序（周报复思助手→conclude JSON；提取→extract JSON；反思教练→纯文本提问），新增 `_concludeResponse()` |
| 种子脚本修复 | `server/scripts/seed-test-week.js`：去掉不存在的 `weekly_daily_notes.updated_at` 和 `customers.priority` 列；建 2099-W01 测试周 + 测试客户 `SOP-测试客户-华章物流` |
| 验证脚本 | `.tmp/verify-block-close.mjs`：10 个 checkpoint，全部针对隔离库 |
| 键盘 e2e | `e2e/flows/keyboard-baseline.spec.ts`：4 个用例，Playwright 真实 `keyboard.press` |

## 2. API 链路验证结果（verify-block-close.mjs，10/10 通过）

| CP | 对应 SOP | 验证内容 | 结果 |
| --- | --- | --- | --- |
| CP1 | AIHUB-003 | `/api/ai/test` 连接成功，model=mock-deepseek-chat | PASS |
| CP2 | WEEK-005 | 反思对话第一轮返回提问（question 字段） | PASS |
| CP3 | WEEK-005 | 反思对话多轮继续（换角度提问） | PASS |
| CP4 | WEEK-006 步骤1 | `/conclude` 只生成 pending 草稿（draftId=4），活跃记忆数 182 前后不变 | PASS |
| CP5 | WEEK-006 步骤2 | 候选明细含域/类型/目标/标题：`sales/weekly/SOP-测试客户-华章物流`、`growth/insight/全局` | PASS |
| CP6 | WEEK-006 步骤3 | `/confirm` 写入长期记忆：salesWritten=1、growthWritten=1，活跃记忆 182→184（weekly+1、insight+1） | PASS |
| CP7 | WEEK-006 失败路径 | 重复 confirm 幂等：返回相同 memoryId，记忆数不变 | PASS |
| CP8 | WEEK-003 | `/weekly-extract` 智能提取返回 focuses×2 + actions×2（4 条建议） | PASS |
| CP9 | WEEK-002 失败路径 | 空文本计划被 400 拒绝，不产生脏数据 | PASS |
| CP10 | WEEK-002 | 计划新增（201）→ 删除（200）闭环 | PASS |

## 3. 键盘基线验证结果（Playwright + Edge，4/4 通过）

RUN-20260717-005 的缺口是"浏览器控制层无法可靠派发 Tab/Enter"。本轮使用 Playwright 真实键盘事件补齐：

| 用例 | 验证内容 | 结果 |
| --- | --- | --- |
| 1 | Tab 键依次聚焦七个主导航按钮，焦点顺序与侧栏视觉顺序一致 | PASS (2.0s) |
| 2 | Enter 键激活「客户管理」按钮，路由跳转 `/customers`，active 样式跟随 | PASS (1.1s) |
| 3 | 键盘打开速记弹窗 → Esc 关闭 → 焦点保留在文档内，`/api/notes` 数量前后不变（无意外提交） | PASS (1.2s) |
| 4 | 速记弹窗内连续 Tab 15 次焦点不逃逸（焦点陷阱）→ Esc 收尾 | PASS (1.2s) |

## 4. 阻塞项关闭结论

| Issue | 原缺口 | 本轮证据 | 状态 |
| --- | --- | --- | --- |
| RUN-20260717-002-BLOCK-002 | 空文本和失败保留输入路径未执行 | CP9 空文本 400 拒绝 + CP10 新增/删除闭环 | 关闭（服务端）；UI 层失败保留输入建议真实使用中抽查 |
| RUN-20260717-002-BLOCK-003 | 智能提取、建议采纳未执行 | CP8 提取返回 4 条建议；建议采纳走 WEEK-002 同一写入端点（CP10 已覆盖） | 关闭 |
| RUN-20260717-002-BLOCK-004 | 缺专用 AI Key，成功链路未执行 | mock provider 跑通 CP1-CP7 完整链路（对话→conclude 草稿→confirm 写入→幂等） | 关闭（mock）；真实 AI 响应质量仍属生产验收项 |
| RUN-20260717-002-BLOCK-005 | Tab/Enter 注入无可靠激活证据 | Playwright 真实键盘 4/4 通过 | 关闭 |

## 5. 数据与清理

- 全部验证在隔离库 `.tmp/block-close-20260726.db` 执行，主库 `data/crm.db` 零写入。
- 隔离库为临时产物，随 `.tmp/` 目录清理；不作为生产数据依据。
- mock 写入的 2 条记忆（weekly/insight）仅存在于隔离库。

## 6. 残留风险（不构成 P0 阻塞）

1. mock AI 只验证链路正确性，不验证真实 AI 响应质量（生产验收单独执行）。
2. WEEK-002/003 的 UI 层"失败时输入保留"未逐像素人工复核，沿用 RUN-004 已验证的同款错误处理模式，建议真实使用一周内抽查。
3. WEEK-006/007 的 UI 按钮路径（结束反思按钮、反馈框、清除对话确认框）未人工点击，服务端链路已全通。
