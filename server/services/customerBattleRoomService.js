const db = require('../database');

const SOURCE_LIMIT = 20;
const TIMELINE_LIMIT = 30;

function toIsoTimestamp(value) {
  if (!value) return '';
  const text = String(value);
  const date = new Date(/[zZ]$|[+-]\d\d:\d\d$/.test(text) ? text : `${text.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? text : date.toISOString();
}

function getOptionalSource(sourceErrors, source, query) {
  try {
    return query();
  } catch (error) {
    sourceErrors.push({ source, message: error.message });
    return [];
  }
}

function mapTodo(row) {
  return {
    id: row.id,
    text: row.text,
    customerId: row.customer_id,
    opportunityId: row.opportunity_id || undefined,
    opportunityName: row.opportunity_name || undefined,
    category: row.category,
    deadline: row.deadline || undefined,
    completed: !!row.completed,
    completedAt: toIsoTimestamp(row.completed_at),
    createdAt: toIsoTimestamp(row.created_at),
  };
}

function getCustomerBattleRoom(customerId) {
  const customer = db.prepare(`
    SELECT id, name
    FROM customers
    WHERE id = ? AND is_archived = 0
  `).get(customerId);
  if (!customer) return null;

  const sourceErrors = [];
  const contacts = getOptionalSource(sourceErrors, 'contacts', () => db.prepare(`
    SELECT id, name, role, tag, stars
    FROM contacts
    WHERE customer_id = ? AND is_archived = 0
    ORDER BY stars DESC, id DESC
    LIMIT ?
  `).all(customer.id, SOURCE_LIMIT));
  const opportunities = getOptionalSource(sourceErrors, 'opportunities', () => db.prepare(`
    SELECT id, name, amount, stage, pipe_stage, probability, next_action, blocker, expected_close_date
    FROM opportunities
    WHERE customer_id = ? AND is_archived = 0 AND lost = 0 AND won = 0
    ORDER BY CAST(amount AS REAL) DESC, updated_at DESC, id DESC
    LIMIT ?
  `).all(customer.id, SOURCE_LIMIT));
  const battleNotes = getOptionalSource(sourceErrors, 'battleNotes', () => db.prepare(`
    SELECT id, battle_status, raw_content, structured_summary, risk_signal, next_action, created_at
    FROM customer_battle_notes
    WHERE customer_id = ? AND is_archived = 0
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `).all(customer.id, SOURCE_LIMIT));
  const todos = getOptionalSource(sourceErrors, 'todos', () => db.prepare(`
    SELECT t.id, t.text, t.customer_id, t.opportunity_id, t.category, t.deadline,
           t.completed, t.completed_at, t.created_at, o.name AS opportunity_name
    FROM todos t
    LEFT JOIN opportunities o ON o.id = t.opportunity_id AND o.is_archived = 0
    WHERE t.customer_id = ? AND t.is_archived = 0
    ORDER BY t.completed ASC,
             CASE WHEN t.completed = 0 THEN t.deadline ELSE t.completed_at END DESC,
             t.id DESC
    LIMIT ?
  `).all(customer.id, SOURCE_LIMIT * 2));
  const notes = getOptionalSource(sourceErrors, 'notes', () => db.prepare(`
    SELECT id, content, created_at
    FROM notes
    WHERE customer_id = ? AND is_archived = 0
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `).all(customer.id, SOURCE_LIMIT));
  const opportunityActivities = getOptionalSource(sourceErrors, 'opportunityActivities', () => db.prepare(`
    SELECT a.id, a.opportunity_id, a.detail, a.created_at, o.name AS opportunity_name
    FROM opportunity_activities a
    INNER JOIN opportunities o ON o.id = a.opportunity_id
      AND o.customer_id = ? AND o.is_archived = 0
    WHERE a.customer_id = ?
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT ?
  `).all(customer.id, customer.id, SOURCE_LIMIT));

  const recentActivities = [
    ...battleNotes.map((note) => ({
      sourceKind: 'battle_note', sourceId: note.id, occurredAt: toIsoTimestamp(note.created_at),
      summary: note.structured_summary || note.raw_content,
    })),
    ...notes.map((note) => ({
      sourceKind: 'note', sourceId: note.id, occurredAt: toIsoTimestamp(note.created_at), summary: note.content,
    })),
    ...opportunityActivities.map((activity) => ({
      sourceKind: 'opportunity_activity', sourceId: activity.id, occurredAt: toIsoTimestamp(activity.created_at),
      summary: activity.detail, opportunityId: activity.opportunity_id, opportunityName: activity.opportunity_name,
    })),
  ].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)).slice(0, TIMELINE_LIMIT);

  const latestRisk = battleNotes.find((note) => note.risk_signal?.trim());
  const latestNextAction = battleNotes.find((note) => note.next_action?.trim());
  const latestStatus = battleNotes.find((note) => note.battle_status?.trim());

  return {
    summary: {
      status: latestStatus?.battle_status || '',
      largestOpportunity: opportunities[0] ? {
        id: opportunities[0].id, name: opportunities[0].name, amount: opportunities[0].amount,
        stage: opportunities[0].stage, pipeStage: opportunities[0].pipe_stage,
        probability: opportunities[0].probability, nextAction: opportunities[0].next_action,
        blocker: opportunities[0].blocker, expectedCloseDate: opportunities[0].expected_close_date,
      } : null,
      risk: latestRisk?.risk_signal || '',
      keyContact: contacts[0] ? {
        id: contacts[0].id, name: contacts[0].name, role: contacts[0].role,
        tag: contacts[0].tag, stars: contacts[0].stars,
      } : null,
      nextAction: latestNextAction?.next_action || '',
      recentAction: recentActivities[0]?.summary || '',
    },
    todos: {
      pending: todos.filter((todo) => !todo.completed).map(mapTodo),
      completedRecent: todos.filter((todo) => todo.completed).slice(0, SOURCE_LIMIT).map(mapTodo),
    },
    recentActivities,
    sourceErrors,
  };
}

module.exports = { getCustomerBattleRoom };
