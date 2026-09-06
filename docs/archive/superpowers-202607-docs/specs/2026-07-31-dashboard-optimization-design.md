# 仪表盘界面优化设计

日期：2026-07-31

## 背景

当前仪表盘存在信息冗余和数据不透明问题：年度进度只有百分比没有数值、风险信号只有数字无法查看明细、风险/冷淡客户卡片与作战队列重复、客户收入图隐藏客户名且不可滚动、商机阶段只有数量没有行动价值。

## 改动点

### 1. 年度进度 KPI 卡：显示数值 + 目标可修改

- 新建 `app_settings` 表（key-value），迁移 029 初始化 `fiscal_year_target = 15000`（单位 K）
- `GET /api/dashboard/settings` 读取设置；`PUT /api/dashboard/settings` 更新目标值
- KPI 返回新增 `fiscalYearRevenue`（今年累计）和 `fiscalYearTarget`（目标值）
- 前端卡片：大字百分比 + 小字 `12,345K / 15,000K`；铅笔图标点击后可编辑目标值，回车保存

### 2. 风险信号 KPI 卡：点击弹窗看明细

- 点击卡片弹出弹窗（复用 `.modal-overlay` / `.modal-panel`）
- 弹窗列出风险客户：客户名 + 风险描述（合并 customers.risk 字段 + customer_battle_notes.risk_signal 两个来源）
- 点击客户名跳转客户详情
- 后端 `analytics.riskCustomers` 补充合并后的 risk 文本

### 3. 删除冗余卡片

- 移除详细统计区域的「风险客户」和「冷淡客户」两张卡片
- 风险信息由风险信号弹窗承接；冷淡客户由作战队列承接

### 4. 客户收入对比：替换年度收入柱状图

- 每行：客户名（左）+ 今年横向条（主题色）+ 去年横向条（蓝色）+ 条尾数值（K）
- 按今年收入降序排列
- 容器限高 + overflow-y 滚动，显示全部客户
- 纯 CSS div 实现，不用 recharts

### 5. 商机阶段：可点击看明细

- 每行：阶段名（PIPE_STAGES 定义）+ 数量 + 总金额（K）
- 点击阶段弹出弹窗，列出该阶段商机：客户名、商机名、金额、预计成交日、下一步动作
- 后端 analytics 新增 `opportunitiesByStage`：按阶段分组的商机明细

## 涉及文件

| 文件 | 改动 |
|---|---|
| `server/db/migrations/029_app_settings.js` | 新增 app_settings 表 + 初始目标值 |
| `server/routes/dashboard.js` | settings GET/PUT 端点 |
| `server/services/battleOverviewService.js` | KPI 补数值、风险明细合并、商机阶段明细 |
| `src/features/dashboard/DashboardPage.tsx` | KPI 卡改造、2 个弹窗、客户收入横向条、删 2 张卡片 |
| `src/lib/api.ts` | 新增 settings API 类型和调用函数 |

## 不做的事

- 不改作战队列逻辑
- 不改其他页面
- 不引入新依赖
