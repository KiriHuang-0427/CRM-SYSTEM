const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');

const initCoreTables = require('../db/migrations/001_init_core_tables');
const pipelineLostWon = require('../db/migrations/003_pipeline_lost_won');
const archiveGuards = require('../db/migrations/018_p0_archive_guards');
const migrateOpportunities = require('../db/migrations/020_opportunities_cutover');
const opportunityBattleFields = require('../db/migrations/021_opportunity_battle_fields');
const {
  createOpportunity,
  updateOpportunity,
  moveOpportunityStage,
  markOpportunityLost,
  markOpportunityWon,
  restoreOpportunity,
  archiveOpportunity,
  getOpportunityById,
  listOpportunityActivities,
  recordOpportunityActivity,
} = require('../services/opportunitiesService');

function makeDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-opportunities-'));
  const dbPath = path.join(dir, 'test.db');
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  return { db, dir };
}

function seedCustomer(db, id = 'cust-1') {
  db.prepare(`
    INSERT INTO customers (id, name, color, industry)
    VALUES (?, ?, 'red', 'automation')
  `).run(id, `Customer ${id}`);
  return id;
}

test('migration copies pipeline stages into opportunities and drops source table', () => {
  const { db } = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  seedCustomer(db);

  db.prepare(`
    INSERT INTO pipeline_stages (
      customer_id, name, stage, amount, pipe_stage, note,
      lost, lost_reason, lost_at, won, won_at,
      expected_close_date, status_description,
      is_archived, archived_at, archive_reason, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'cust-1',
    'Warehouse Expansion',
    'proposal',
    '1200',
    3,
    'needs review',
    1,
    'budget freeze',
    '2026-07-10T09:00:00.000Z',
    0,
    '',
    '2026-08-01',
    'sent proposal',
    1,
    '2026-07-12T09:00:00.000Z',
    'legacy archive',
    '2026-07-01T09:00:00.000Z',
    '2026-07-11T09:00:00.000Z'
  );

  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);

  const table = db.prepare(`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_stages'
  `).get();
  assert.equal(table, undefined);

  const row = db.prepare('SELECT * FROM opportunities').get();
  assert.ok(row);
  assert.equal(row.customer_id, 'cust-1');
  assert.equal(row.name, 'Warehouse Expansion');
  assert.equal(row.stage, 'proposal');
  assert.equal(row.pipe_stage, 3);
  assert.equal(row.lost, 1);
  assert.equal(row.lost_reason, 'budget freeze');
  assert.equal(row.expected_close_date, '2026-08-01');
  assert.equal(row.status_description, 'sent proposal');
  assert.equal(row.is_archived, 1);
  assert.equal(row.archive_reason, 'legacy archive');

  const activity = db.prepare(`
    SELECT activity_type, detail, metadata_json
    FROM opportunity_activities
    WHERE opportunity_id = ?
    ORDER BY id ASC
  `).get(row.id);
  assert.equal(activity.activity_type, 'migrated');
  assert.match(activity.detail, /pipeline_stages/);
  assert.match(activity.metadata_json, /budget freeze/);
});

test('opportunity mutations write activity history', () => {
  const { db } = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);
  seedCustomer(db);

  const created = createOpportunity(db, {
    customerId: 'cust-1',
    name: '验收测试-Factory Retrofit',
    stage: 'discovery',
    amount: '500',
    pipeStage: 2,
    note: 'initial scope',
    expectedCloseDate: '2026-08-15',
    statusDescription: 'awaiting site visit',
    probability: 35,
    nextAction: '验收测试-确认预算',
    blocker: '等待技术参数',
  });

  updateOpportunity(db, created.id, {
    amount: '650',
    note: 'expanded scope',
    probability: 55,
    nextAction: '验收测试-安排评审',
    blocker: '等待采购窗口',
  });
  const updatedWithBattleFields = getOpportunityById(db, created.id);
  assert.equal(updatedWithBattleFields.probability, 55);
  assert.equal(updatedWithBattleFields.nextAction, '验收测试-安排评审');
  assert.equal(updatedWithBattleFields.blocker, '等待采购窗口');
  moveOpportunityStage(db, created.id, 4);
  markOpportunityLost(db, created.id, 'lost to incumbent');
  restoreOpportunity(db, created.id);
  markOpportunityWon(db, created.id);
  archiveOpportunity(db, created.id, 'cleanup');

  const row = getOpportunityById(db, created.id, { includeArchived: true });
  assert.equal(row.won, true);
  assert.equal(row.isArchived, true);
  assert.equal(row.archiveReason, 'cleanup');

  const activities = db.prepare(`
    SELECT activity_type, detail, metadata_json
    FROM opportunity_activities
    WHERE opportunity_id = ?
    ORDER BY id ASC
  `).all(created.id);

  assert.deepEqual(
    activities.map((entry) => entry.activity_type),
    ['created', 'updated', 'stage_changed', 'marked_lost', 'restored', 'marked_won', 'archived']
  );
  assert.match(activities[2].detail, /2 -> 4/);
  assert.match(activities[3].detail, /lost to incumbent/);

  const updatedActivity = activities.find((activity) => activity.activity_type === 'updated');
  assert.ok(updatedActivity);
  const updatedMetadata = JSON.parse(updatedActivity.metadata_json);
  assert.equal(updatedMetadata.before.probability, 35);
  assert.equal(updatedMetadata.after.probability, 55);
  assert.equal(updatedMetadata.after.nextAction, '验收测试-安排评审');
  assert.equal(updatedMetadata.after.blocker, '等待采购窗口');
});

test('manual opportunity activities are validated and returned newest first', () => {
  const { db } = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);
  seedCustomer(db);

  const created = createOpportunity(db, {
    customerId: 'cust-1',
    name: '验收测试-Activity Timeline',
  });

  const note = recordOpportunityActivity(db, created.id, {
    activityType: 'note',
    detail: '验收测试-完成客户访谈',
    metadata: { source: 'manual' },
  });
  const review = recordOpportunityActivity(db, created.id, {
    activityType: 'review',
    detail: '验收测试-确认下一步',
  });

  assert.equal(note.activityType, 'note');
  assert.equal(note.metadata.source, 'manual');
  assert.equal(review.activityType, 'review');
  assert.deepEqual(
    listOpportunityActivities(db, created.id).slice(0, 2).map((activity) => activity.activityType),
    ['review', 'note'],
  );
  assert.throws(
    () => recordOpportunityActivity(db, created.id, { activityType: 'created', detail: 'invalid' }),
    /manual activity type/,
  );
  assert.throws(
    () => recordOpportunityActivity(db, created.id, { activityType: 'note', detail: '  ' }),
    /detail is required/,
  );
});

test('opportunity stages reject values outside the six-stage model at service and database boundaries', () => {
  const { db } = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);
  seedCustomer(db);

  assert.throws(
    () => createOpportunity(db, { customerId: 'cust-1', name: 'Invalid create', pipeStage: 99 }),
    /stage must be an integer from 1 to 6/i,
  );

  const created = createOpportunity(db, {
    customerId: 'cust-1',
    name: '验收测试-Stage Guard',
    pipeStage: 2,
  });
  assert.throws(
    () => updateOpportunity(db, created.id, { pipeStage: 0 }),
    /stage must be an integer from 1 to 6/i,
  );
  assert.throws(
    () => moveOpportunityStage(db, created.id, 7),
    /stage must be an integer from 1 to 6/i,
  );

  const opportunityStageGuards = require('../db/migrations/025_opportunity_stage_guards');
  opportunityStageGuards.up(db);
  assert.throws(
    () => db.prepare('UPDATE opportunities SET pipe_stage = 99 WHERE id = ?').run(created.id),
    /pipe_stage must be between 1 and 6/i,
  );
});

test('opportunity names are required and empty updates do not create activity noise', () => {
  const { db } = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);
  seedCustomer(db);

  assert.throws(
    () => createOpportunity(db, { customerId: 'cust-1', name: '   ' }),
    /opportunity name is required/i,
  );

  const created = createOpportunity(db, {
    customerId: 'cust-1',
    name: '验收测试-Update Contract',
    expectedCloseDate: '2026-08-31',
  });
  const activityCount = db.prepare('SELECT COUNT(*) AS count FROM opportunity_activities WHERE opportunity_id = ?').get(created.id).count;

  assert.throws(
    () => updateOpportunity(db, created.id, { name: '   ' }),
    /opportunity name is required/i,
  );
  const same = updateOpportunity(db, created.id, { name: created.name, expectedCloseDate: created.expectedCloseDate });
  assert.equal(same.name, created.name);
  assert.equal(same.expectedCloseDate, '2026-08-31');
  assert.equal(
    db.prepare('SELECT COUNT(*) AS count FROM opportunity_activities WHERE opportunity_id = ?').get(created.id).count,
    activityCount,
  );

  const cleared = updateOpportunity(db, created.id, { expectedCloseDate: '' });
  assert.equal(cleared.expectedCloseDate, undefined);
  assert.equal(db.prepare('SELECT expected_close_date FROM opportunities WHERE id = ?').get(created.id).expected_close_date, '');
});
