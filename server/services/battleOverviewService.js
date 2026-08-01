const db = require('../database');

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_FISCAL_YEAR_TARGET = 15000;

// Read the configurable fiscal year target (unit: K) from app_settings.
function getFiscalYearTarget() {
  try {
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('fiscal_year_target');
    const parsed = Number(row?.value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_FISCAL_YEAR_TARGET;
  } catch {
    return DEFAULT_FISCAL_YEAR_TARGET;
  }
}

function dateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function plusDays(days) {
  return dateKey(new Date(Date.now() + days * DAY_MS));
}

function addQueueItem(items, item) {
  const existingIndex = items.findIndex((entry) => entry.customerId === item.customerId);
  if (existingIndex === -1) {
    items.push(item);
    return;
  }

  const existing = items[existingIndex];
  if (!existing.opportunityId && item.opportunityId) {
    existing.opportunityId = item.opportunityId;
    existing.opportunityName = item.opportunityName;
  }
}

function capActionFallback(items, limit = 12) {
  if (items.length <= limit) return items;

  const protectedItems = ['internal', 'personal_review']
    .map((category) => items.find((item) => item.category === category))
    .filter(Boolean);
  const visible = items.slice(0, limit);
  const visibleIds = new Set(visible.map((item) => item.id));
  let replaceIndex = visible.length - 1;

  for (const protectedItem of protectedItems) {
    if (visibleIds.has(protectedItem.id)) continue;
    while (replaceIndex >= 0 && ['internal', 'personal_review'].includes(visible[replaceIndex].category)) {
      replaceIndex -= 1;
    }
    if (replaceIndex < 0) break;
    visibleIds.delete(visible[replaceIndex].id);
    visible[replaceIndex] = protectedItem;
    visibleIds.add(protectedItem.id);
    replaceIndex -= 1;
  }

  return visible;
}

function getBattleOverview() {
  const today = dateKey();
  const coldBefore = plusDays(-30);
  const opportunityDueBefore = plusDays(14);
  const customers = db.prepare(`
    SELECT id, name, risk, last_visit, sales_cy_ytd
    FROM customers
    WHERE is_archived = 0 AND is_group = 0
    ORDER BY name ASC
  `).all();
  const todos = db.prepare(`
    SELECT t.id, t.text, t.customer_id, t.opportunity_id, t.category, t.deadline,
           t.created_at, c.name AS customer_name
    FROM todos t
    LEFT JOIN customers c ON c.id = t.customer_id AND c.is_archived = 0
    WHERE t.is_archived = 0 AND t.completed = 0
    ORDER BY CASE WHEN t.deadline = '' THEN 1 ELSE 0 END, t.deadline ASC, t.id ASC
  `).all();
  const customerById = new Map(customers.map((customer) => [customer.id, customer]));
  const totalCurrentYearRevenue = customers.reduce((total, customer) => total + Number(customer.sales_cy_ytd || 0), 0);
  const queue = [];

  for (const todo of todos.filter((item) => item.category === 'customer_followup' && item.customer_id && item.deadline && item.deadline < today)) {
    const customer = customerById.get(todo.customer_id);
    if (!customer) continue;
    addQueueItem(queue, {
      customerId: customer.id,
      customerName: customer.name,
      reason: '逾期客户跟进',
      nextAction: todo.text,
      dueAt: todo.deadline,
      signal: 'overdue_todo',
    });
  }

  for (const todo of todos.filter((item) => item.category === 'customer_followup' && item.customer_id && item.deadline === today)) {
    const customer = customerById.get(todo.customer_id);
    if (!customer) continue;
    addQueueItem(queue, {
      customerId: customer.id,
      customerName: customer.name,
      reason: '今日客户跟进',
      nextAction: todo.text,
      dueAt: todo.deadline,
      signal: 'today_todo',
    });
  }

  const latestRiskByCustomer = new Map();
  try {
    const riskNotes = db.prepare(`
      SELECT customer_id, risk_signal
      FROM customer_battle_notes
      WHERE is_archived = 0 AND TRIM(risk_signal) <> ''
      ORDER BY created_at DESC, id DESC
    `).all();
    for (const note of riskNotes) {
      if (!latestRiskByCustomer.has(note.customer_id)) latestRiskByCustomer.set(note.customer_id, note.risk_signal);
    }
  } catch {
    // Battle notes are optional enrichment and never block core queue generation.
  }

  for (const customer of customers) {
    const risk = customer.risk || latestRiskByCustomer.get(customer.id);
    if (!risk) continue;
    addQueueItem(queue, {
      customerId: customer.id,
      customerName: customer.name,
      reason: '风险信号',
      nextAction: risk,
      signal: 'risk',
    });
  }

  for (const customer of customers) {
    if (!customer.last_visit || customer.last_visit >= coldBefore) continue;
    addQueueItem(queue, {
      customerId: customer.id,
      customerName: customer.name,
      reason: '超过30天未拜访',
      nextAction: '安排客户回访',
      dueAt: customer.last_visit,
      signal: 'cold',
    });
  }

  const sourceErrors = [];
  let opportunities = [];
  try {
    opportunities = db.prepare(`
      SELECT o.id, o.customer_id, o.name, o.next_action, o.expected_close_date,
             o.pipe_stage, o.amount, c.name AS customer_name
      FROM opportunities o
      INNER JOIN customers c ON c.id = o.customer_id AND c.is_archived = 0
      WHERE o.is_archived = 0 AND o.lost = 0 AND o.won = 0
      ORDER BY o.expected_close_date ASC, o.id ASC
    `).all();

    for (const opportunity of opportunities) {
      const hasAction = Boolean(opportunity.next_action && opportunity.next_action.trim());
      const closesSoon = Boolean(
        opportunity.expected_close_date
        && opportunity.expected_close_date >= today
        && opportunity.expected_close_date <= opportunityDueBefore,
      );
      if (!hasAction && !closesSoon) continue;
      addQueueItem(queue, {
        customerId: opportunity.customer_id,
        customerName: opportunity.customer_name,
        reason: hasAction ? '商机推进' : '商机临近预计成交',
        nextAction: hasAction ? opportunity.next_action : '确认预计成交计划',
        dueAt: opportunity.expected_close_date || undefined,
        signal: 'opportunity',
        opportunityId: opportunity.id,
        opportunityName: opportunity.name,
      });
    }
  } catch (error) {
    sourceErrors.push(`opportunities: ${error.message}`);
  }

  const customerColumns = new Set(db.prepare('PRAGMA table_info(customers)').all().map((column) => column.name));
  if (customerColumns.has('priority')) {
    const highPriorityCustomers = db.prepare(`
      SELECT id, name
      FROM customers
      WHERE is_archived = 0 AND is_group = 0 AND priority = ?
      ORDER BY name ASC
    `).all('high');
    for (const customer of highPriorityCustomers) {
      addQueueItem(queue, {
        customerId: customer.id,
        customerName: customer.name,
        reason: '高优先级客户',
        nextAction: '确认本周客户推进动作',
        signal: 'priority',
      });
    }
  }

  const fallbackTodos = todos
    .filter((todo) => ['customer_followup', 'internal', 'personal_review'].includes(todo.category))
    .sort((left, right) => {
      const leftIsCustomerFollowup = left.category === 'customer_followup';
      const rightIsCustomerFollowup = right.category === 'customer_followup';
      if (leftIsCustomerFollowup !== rightIsCustomerFollowup) {
        return leftIsCustomerFollowup ? -1 : 1;
      }
      if (leftIsCustomerFollowup && rightIsCustomerFollowup) {
        return String(right.created_at || '').localeCompare(String(left.created_at || ''));
      }
      return 0;
    })
    .map((todo) => ({
      id: todo.id,
      kind: 'todo',
      text: todo.text,
      category: todo.category,
      customerId: todo.customer_id || undefined,
      customerName: todo.customer_name || undefined,
      opportunityId: todo.opportunity_id || undefined,
      dueAt: todo.deadline || undefined,
      overdue: Boolean(todo.deadline && todo.deadline < today),
    }));

  const actionFallback = [...fallbackTodos];

  try {
    const notes = db.prepare(`
      SELECT id, content, created_at
      FROM notes
      WHERE is_archived = 0 AND customer_id IS NULL
      ORDER BY created_at DESC, id DESC
      LIMIT 12
    `).all();
    for (const note of notes) {
      actionFallback.push({ id: `note-${note.id}`, kind: 'note', text: note.content, dueAt: note.created_at });
    }
  } catch (error) {
    sourceErrors.push(`notes: ${error.message}`);
  }

  let analytics = {
    revenueByYear: [],
    opportunityStages: [],
    opportunitiesByStage: {},
    riskCustomers: [],
    coldCustomers: [],
  };
  try {
    analytics = {
      revenueByYear: db.prepare(`
        SELECT name, sales_py_ytd AS py, sales_cy_ytd AS cy
        FROM customers
        WHERE is_archived = 0 AND is_group = 0 AND (sales_py_ytd <> 0 OR sales_cy_ytd <> 0)
        ORDER BY sales_cy_ytd DESC, name ASC
      `).all(),
      opportunityStages: db.prepare(`
        SELECT pipe_stage AS stage, COUNT(*) AS count
        FROM opportunities
        WHERE is_archived = 0 AND lost = 0 AND won = 0
        GROUP BY pipe_stage
        ORDER BY pipe_stage ASC
      `).all(),
      // Merge risk text from both customer profile and battle notes.
      riskCustomers: customers
        .filter((customer) => customer.risk || latestRiskByCustomer.has(customer.id))
        .map((customer) => ({
          id: customer.id,
          name: customer.name,
          risk: customer.risk || latestRiskByCustomer.get(customer.id) || '风险信号',
        })),
      coldCustomers: customers.filter((customer) => customer.last_visit && customer.last_visit < coldBefore),
      // Group active opportunities by stage with detail for drill-down popups.
      opportunitiesByStage: opportunities.reduce((groups, opportunity) => {
        const stage = opportunity.pipe_stage || 1;
        if (!groups[stage]) groups[stage] = [];
        groups[stage].push({
          id: opportunity.id,
          customerId: opportunity.customer_id,
          customerName: opportunity.customer_name,
          name: opportunity.name,
          amount: Number(opportunity.amount) || 0,
          expectedCloseDate: opportunity.expected_close_date || '',
          nextAction: opportunity.next_action || '',
        });
        return groups;
      }, {}),
    };
  } catch (error) {
    sourceErrors.push(`analytics: ${error.message}`);
  }

  const fiscalYearTarget = getFiscalYearTarget();
  return {
    kpis: {
      fiscalYearProgress: Math.min(100, Math.round(totalCurrentYearRevenue / fiscalYearTarget * 100)),
      fiscalYearRevenue: totalCurrentYearRevenue,
      fiscalYearTarget,
      activeCustomers: customers.length,
      activeOpportunities: opportunities.length,
      pendingTodos: todos.length,
      riskSignals: analytics.riskCustomers.length,
    },
    battleQueue: queue.slice(0, 8),
    actionFallback: capActionFallback(actionFallback),
    analytics,
    sourceErrors,
  };
}

module.exports = { getBattleOverview };
