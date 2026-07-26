const STAGE_DEFS = [
  { num: 1, name: 'Initial Contact', color: '#2980B9' },
  { num: 2, name: 'Needs Confirmed', color: '#8E44AD' },
  { num: 3, name: 'Proposal / Quote', color: '#F39C12' },
  { num: 4, name: 'Commercial Negotiation', color: '#E74C3C' },
  { num: 5, name: 'Contract Imminent', color: '#009999' },
  { num: 6, name: 'Delivery', color: '#27AE60' },
];

const MANUAL_ACTIVITY_TYPES = new Set(['note', 'next_action', 'blocker', 'review']);

function normalizePipeStage(value, fallback = 1) {
  if (value === null || value === undefined || value === '') return fallback;
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 6) {
    const error = new Error('Opportunity stage must be an integer from 1 to 6');
    error.status = 400;
    throw error;
  }
  return numeric;
}

function normalizeProbability(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(0, Math.min(100, Math.round(numeric)));
}

function normalizeOpportunityName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) {
    const error = new Error('Opportunity name is required');
    error.status = 400;
    throw error;
  }
  return name;
}

function mapOpportunity(row) {
  if (!row) return null;
  return {
    id: row.id,
    customerId: row.customer_id,
    name: row.name,
    stage: row.stage,
    amount: row.amount,
    pipeStage: row.pipe_stage,
    note: row.note,
    lost: !!row.lost,
    lostReason: row.lost_reason || undefined,
    lostAt: row.lost_at || undefined,
    won: !!row.won,
    wonAt: row.won_at || undefined,
    expectedCloseDate: row.expected_close_date || undefined,
    statusDescription: row.status_description || undefined,
    probability: normalizeProbability(row.probability),
    nextAction: row.next_action || '',
    blocker: row.blocker || '',
    isArchived: !!row.is_archived,
    archivedAt: row.archived_at || undefined,
    archiveReason: row.archive_reason || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    customerName: row.customer_name || undefined,
    customerColor: row.customer_color || undefined,
  };
}

function mapActivity(row) {
  if (!row) return null;
  return {
    id: row.id,
    opportunityId: row.opportunity_id,
    customerId: row.customer_id,
    activityType: row.activity_type,
    detail: row.detail || '',
    metadata: safeParseJSON(row.metadata_json) || {},
    createdAt: row.created_at,
  };
}

function safeParseJSON(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function getOpportunityRow(db, id, { includeArchived = false } = {}) {
  const archivedFilter = includeArchived ? '' : 'AND o.is_archived = 0';
  return db.prepare(`
    SELECT o.*, c.name AS customer_name, c.color AS customer_color
    FROM opportunities o
    LEFT JOIN customers c ON c.id = o.customer_id
    WHERE o.id = ? ${archivedFilter}
    LIMIT 1
  `).get(id);
}

function getOpportunityById(db, id, options) {
  return mapOpportunity(getOpportunityRow(db, id, options));
}

function recordActivity(db, opportunityId, customerId, activityType, detail = '', metadata = {}, createdAt = null) {
  db.prepare(`
    INSERT INTO opportunity_activities (
      opportunity_id, customer_id, activity_type, detail, metadata_json, created_at
    )
    VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
  `).run(
    opportunityId,
    customerId,
    activityType,
    detail || '',
    JSON.stringify(metadata || {}),
    createdAt
  );
}

function recordOpportunityActivity(db, opportunityId, { activityType, detail, metadata = {} }) {
  if (!MANUAL_ACTIVITY_TYPES.has(activityType)) {
    throw new Error(`Invalid manual activity type: ${activityType}`);
  }
  if (typeof detail !== 'string' || !detail.trim()) {
    throw new Error('Activity detail is required');
  }

  const opportunity = getOpportunityRow(db, opportunityId, { includeArchived: false });
  if (!opportunity) return null;

  const result = db.prepare(`
    INSERT INTO opportunity_activities (
      opportunity_id, customer_id, activity_type, detail, metadata_json
    )
    VALUES (?, ?, ?, ?, ?)
  `).run(
    opportunity.id,
    opportunity.customer_id,
    activityType,
    detail.trim(),
    JSON.stringify(metadata && typeof metadata === 'object' ? metadata : {}),
  );

  return mapActivity(db.prepare('SELECT * FROM opportunity_activities WHERE id = ?').get(result.lastInsertRowid));
}

function createOpportunity(db, input) {
  const name = normalizeOpportunityName(input.name);
  const pipeStage = normalizePipeStage(input.pipeStage, 1);
  const result = db.transaction(() => {
    const insert = db.prepare(`
      INSERT INTO opportunities (
        customer_id, name, stage, amount, pipe_stage, note, expected_close_date, status_description,
        probability, next_action, blocker
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      input.customerId,
      name,
      input.stage || '',
      input.amount || '',
      pipeStage,
      input.note || '',
      input.expectedCloseDate || '',
      input.statusDescription || '',
      normalizeProbability(input.probability),
      input.nextAction || '',
      input.blocker || '',
    );

    const row = getOpportunityRow(db, insert.lastInsertRowid, { includeArchived: true });
    recordActivity(db, row.id, row.customer_id, 'created', 'Opportunity created', {
      pipeStage: row.pipe_stage,
      stage: row.stage || '',
      amount: row.amount || '',
    }, row.created_at || null);

    return row;
  })();

  return mapOpportunity(result);
}

function updateOpportunity(db, id, changes) {
  const result = db.transaction(() => {
    const existing = getOpportunityRow(db, id, { includeArchived: false });
    if (!existing) return null;

    const fieldValues = [];
    const addField = (column, key, value = changes[key]) => {
      if (Object.prototype.hasOwnProperty.call(changes, key)) {
        fieldValues.push({ column, value });
      }
    };

    if (Object.prototype.hasOwnProperty.call(changes, 'name')) {
      fieldValues.push({ column: 'name', value: normalizeOpportunityName(changes.name) });
    }
    addField('stage', 'stage');
    addField('amount', 'amount');
    addField('pipe_stage', 'pipeStage', normalizePipeStage(changes.pipeStage));
    addField('note', 'note');
    addField('expected_close_date', 'expectedCloseDate');
    addField('status_description', 'statusDescription');
    addField(
      'probability',
      'probability',
      normalizeProbability(changes.probability),
    );
    addField('next_action', 'nextAction');
    addField('blocker', 'blocker');
    addField('lost_reason', 'lostReason');

    const changedFields = fieldValues.filter(({ column, value }) => existing[column] !== value);
    if (changedFields.length === 0) return existing;

    const assignments = changedFields.map(({ column }) => `${column} = ?`);
    db.prepare(`
      UPDATE opportunities SET ${assignments.join(', ')}, updated_at = datetime('now')
      WHERE id = ?
    `).run(...changedFields.map(({ value }) => value), id);

    const updated = getOpportunityRow(db, id, { includeArchived: false });
    recordActivity(db, updated.id, updated.customer_id, 'updated', 'Opportunity updated', {
      before: {
        name: existing.name,
        stage: existing.stage,
        amount: existing.amount,
        pipeStage: existing.pipe_stage,
        note: existing.note,
        probability: normalizeProbability(existing.probability),
        nextAction: existing.next_action || '',
        blocker: existing.blocker || '',
        expectedCloseDate: existing.expected_close_date || '',
        statusDescription: existing.status_description || '',
        lostReason: existing.lost_reason || '',
      },
      after: {
        name: updated.name,
        stage: updated.stage,
        amount: updated.amount,
        pipeStage: updated.pipe_stage,
        note: updated.note,
        probability: normalizeProbability(updated.probability),
        nextAction: updated.next_action || '',
        blocker: updated.blocker || '',
        expectedCloseDate: updated.expected_close_date || '',
        statusDescription: updated.status_description || '',
        lostReason: updated.lost_reason || '',
      },
    });

    return updated;
  })();

  return mapOpportunity(result);
}

function moveOpportunityStage(db, id, pipeStage) {
  const normalizedStage = normalizePipeStage(pipeStage);
  const result = db.transaction(() => {
    const existing = getOpportunityRow(db, id, { includeArchived: false });
    if (!existing) return null;

    db.prepare(`
      UPDATE opportunities
      SET pipe_stage = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(normalizedStage, id);

    const updated = getOpportunityRow(db, id, { includeArchived: false });
    recordActivity(
      db,
      updated.id,
      updated.customer_id,
      'stage_changed',
      `Pipeline stage changed: ${existing.pipe_stage} -> ${updated.pipe_stage}`,
      { from: existing.pipe_stage, to: updated.pipe_stage }
    );

    return updated;
  })();

  return mapOpportunity(result);
}

function markOpportunityLost(db, id, reason = '') {
  const result = db.transaction(() => {
    const existing = getOpportunityRow(db, id, { includeArchived: false });
    if (!existing) return null;

    db.prepare(`
      UPDATE opportunities
      SET lost = 1,
          lost_reason = ?,
          lost_at = datetime('now'),
          won = 0,
          won_at = '',
          updated_at = datetime('now')
      WHERE id = ?
    `).run(reason || '', id);

    const updated = getOpportunityRow(db, id, { includeArchived: false });
    recordActivity(db, updated.id, updated.customer_id, 'marked_lost', `Opportunity marked lost${reason ? `: ${reason}` : ''}`, {
      reason: reason || '',
    });

    return updated;
  })();

  return mapOpportunity(result);
}

function markOpportunityWon(db, id) {
  const result = db.transaction(() => {
    const existing = getOpportunityRow(db, id, { includeArchived: false });
    if (!existing) return null;

    db.prepare(`
      UPDATE opportunities
      SET won = 1,
          won_at = datetime('now'),
          lost = 0,
          lost_reason = '',
          lost_at = '',
          updated_at = datetime('now')
      WHERE id = ?
    `).run(id);

    const updated = getOpportunityRow(db, id, { includeArchived: false });
    recordActivity(db, updated.id, updated.customer_id, 'marked_won', 'Opportunity marked won', {});

    return updated;
  })();

  return mapOpportunity(result);
}

function restoreOpportunity(db, id) {
  const result = db.transaction(() => {
    const existing = getOpportunityRow(db, id, { includeArchived: false });
    if (!existing) return null;

    db.prepare(`
      UPDATE opportunities
      SET lost = 0,
          lost_reason = '',
          lost_at = '',
          won = 0,
          won_at = '',
          updated_at = datetime('now')
      WHERE id = ?
    `).run(id);

    const updated = getOpportunityRow(db, id, { includeArchived: false });
    recordActivity(db, updated.id, updated.customer_id, 'restored', 'Opportunity restored to active pipeline', {
      previousLost: !!existing.lost,
      previousWon: !!existing.won,
    });

    return updated;
  })();

  return mapOpportunity(result);
}

function archiveOpportunity(db, id, reason = 'archived via opportunity delete endpoint') {
  const result = db.transaction(() => {
    const existing = getOpportunityRow(db, id, { includeArchived: false });
    if (!existing) return null;

    db.prepare(`
      UPDATE opportunities
      SET is_archived = 1,
          archived_at = datetime('now'),
          archive_reason = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(reason, id);

    const updated = getOpportunityRow(db, id, { includeArchived: true });
    recordActivity(db, updated.id, updated.customer_id, 'archived', `Opportunity archived${reason ? `: ${reason}` : ''}`, {
      reason,
    });

    return updated;
  })();

  return mapOpportunity(result);
}

function listOpportunitiesByCustomer(db, customerId, { includeArchived = false } = {}) {
  const archivedFilter = includeArchived ? '' : 'AND o.is_archived = 0';
  return db.prepare(`
    SELECT o.*, c.name AS customer_name, c.color AS customer_color
    FROM opportunities o
    LEFT JOIN customers c ON c.id = o.customer_id
    WHERE o.customer_id = ? ${archivedFilter}
    ORDER BY o.lost ASC, o.won ASC, o.pipe_stage ASC, o.created_at DESC
  `).all(customerId).map(mapOpportunity);
}

function listLostOpportunities(db) {
  return db.prepare(`
    SELECT o.*, c.name AS customer_name, c.color AS customer_color
    FROM opportunities o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.lost = 1 AND o.is_archived = 0 AND c.is_archived = 0
    ORDER BY o.lost_at DESC, o.updated_at DESC
  `).all().map(mapOpportunity);
}

function listWonOpportunities(db) {
  return db.prepare(`
    SELECT o.*, c.name AS customer_name, c.color AS customer_color
    FROM opportunities o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.won = 1 AND o.is_archived = 0 AND c.is_archived = 0
    ORDER BY o.won_at DESC, o.updated_at DESC
  `).all().map(mapOpportunity);
}

function listPipelineSummary(db, { includeLost = false } = {}) {
  const lostFilter = includeLost ? '' : 'AND o.lost = 0 AND o.won = 0';
  const stages = db.prepare(`
    SELECT
      o.pipe_stage,
      COUNT(*) AS count
    FROM opportunities o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.is_archived = 0 AND c.is_archived = 0 ${lostFilter}
    GROUP BY o.pipe_stage
    ORDER BY o.pipe_stage ASC
  `).all();

  const allItems = db.prepare(`
    SELECT o.*, c.name AS customer_name, c.color AS customer_color
    FROM opportunities o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.is_archived = 0 AND c.is_archived = 0 ${lostFilter}
    ORDER BY o.pipe_stage ASC, o.created_at DESC
  `).all();

  return STAGE_DEFS.map((def) => ({
    ...def,
    count: stages.find((stage) => stage.pipe_stage === def.num)?.count || 0,
    items: allItems
      .filter((item) => item.pipe_stage === def.num)
      .map(mapOpportunity),
  }));
}

function listOpportunityActivities(db, opportunityId) {
  return db.prepare(`
    SELECT *
    FROM opportunity_activities
    WHERE opportunity_id = ?
    ORDER BY created_at DESC, id DESC
  `).all(opportunityId).map(mapActivity);
}

module.exports = {
  STAGE_DEFS,
  archiveOpportunity,
  createOpportunity,
  getOpportunityById,
  listLostOpportunities,
  listOpportunityActivities,
  listOpportunitiesByCustomer,
  listPipelineSummary,
  listWonOpportunities,
  mapOpportunity,
  recordOpportunityActivity,
  markOpportunityLost,
  markOpportunityWon,
  moveOpportunityStage,
  restoreOpportunity,
  updateOpportunity,
};
