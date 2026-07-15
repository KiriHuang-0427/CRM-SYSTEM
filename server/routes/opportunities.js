const express = require('express');
const router = express.Router();
const db = require('../database');
const validate = require('../middleware/validate');
const ml = require('../services/memoryLogger');
const {
  archiveOpportunity,
  createOpportunity,
  getOpportunityById,
  listLostOpportunities,
  listOpportunityActivities,
  listOpportunitiesByCustomer,
  listPipelineSummary,
  listWonOpportunities,
  markOpportunityLost,
  markOpportunityWon,
  moveOpportunityStage,
  recordOpportunityActivity,
  restoreOpportunity,
  updateOpportunity,
} = require('../services/opportunitiesService');

function sendNotFound(res) {
  return res.status(404).json({ error: 'Opportunity not found' });
}

function sendOpportunity(res, data, status = 200) {
  return res.status(status).json({ data });
}

router.get('/', (req, res) => {
  try {
    const includeLost = req.query.includeLost === 'true';
    res.json({ data: listPipelineSummary(db, { includeLost }) });
  } catch (err) {
    console.error('[opportunities] GET error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/lost', (req, res) => {
  try {
    res.json({ data: listLostOpportunities(db) });
  } catch (err) {
    console.error('[opportunities] GET /lost error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/won', (req, res) => {
  try {
    res.json({ data: listWonOpportunities(db) });
  } catch (err) {
    console.error('[opportunities] GET /won error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/customer/:customerId', (req, res) => {
  try {
    res.json({ data: listOpportunitiesByCustomer(db, req.params.customerId) });
  } catch (err) {
    console.error('[opportunities] GET /customer/:customerId error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const opportunity = getOpportunityById(db, req.params.id);
    if (!opportunity) return sendNotFound(res);
    return sendOpportunity(res, opportunity);
  } catch (err) {
    console.error('[opportunities] GET /:id error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/activities', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id, { includeArchived: true });
    if (!existing) return sendNotFound(res);
    res.json({ data: listOpportunityActivities(db, req.params.id) });
  } catch (err) {
    console.error('[opportunities] GET /:id/activities error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/activities', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) return sendNotFound(res);

    const activity = recordOpportunityActivity(db, req.params.id, req.body || {});
    return sendOpportunity(res, activity, 201);
  } catch (err) {
    if (/manual activity type|detail is required/i.test(err.message)) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[opportunities] POST /:id/activities error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/', validate({ customerId: { required: true }, name: { required: true, maxLength: 200 } }), (req, res) => {
  try {
    const { customerId, name } = req.body;
    if (!customerId || !name) {
      return res.status(400).json({ error: 'customerId and name are required' });
    }

    const created = createOpportunity(db, req.body);
    ml.pipeline('create', created.customerId, created.customerName || '', created.name, '', created.id);
    return sendOpportunity(res, created, 201);
  } catch (err) {
    console.error('[opportunities] POST error:', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const updated = updateOpportunity(db, req.params.id, req.body || {});
    if (!updated) return sendNotFound(res);
    return sendOpportunity(res, updated);
  } catch (err) {
    console.error('[opportunities] PUT error:', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.put('/:id/stage', (req, res) => {
  try {
    const { stage } = req.body || {};
    if (typeof stage !== 'number' || stage < 1 || stage > 6) {
      return res.status(400).json({ error: 'stage must be 1-6' });
    }

    const existing = getOpportunityById(db, req.params.id);
    if (!existing) return sendNotFound(res);

    const updated = moveOpportunityStage(db, req.params.id, stage);
    ml.pipeline('stage', existing.customerId, existing.customerName || '', existing.name, `Moved to stage ${stage}`, existing.id);
    return sendOpportunity(res, updated);
  } catch (err) {
    console.error('[opportunities] PUT /:id/stage error:', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.put('/:id/lost', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) return sendNotFound(res);

    const updated = markOpportunityLost(db, req.params.id, req.body?.reason || '');
    ml.pipeline('lost', existing.customerId, existing.customerName || '', existing.name, req.body?.reason || '', existing.id);
    return sendOpportunity(res, updated);
  } catch (err) {
    console.error('[opportunities] PUT /:id/lost error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/win', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) return sendNotFound(res);

    const updated = markOpportunityWon(db, req.params.id);
    ml.pipeline('win', existing.customerId, existing.customerName || '', existing.name, '', existing.id);
    return sendOpportunity(res, updated);
  } catch (err) {
    console.error('[opportunities] PUT /:id/win error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/restore', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) return sendNotFound(res);

    const updated = restoreOpportunity(db, req.params.id);
    ml.pipeline('restore', existing.customerId, existing.customerName || '', existing.name, '', existing.id);
    return sendOpportunity(res, updated);
  } catch (err) {
    console.error('[opportunities] PUT /:id/restore error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id, { includeArchived: true });
    if (!existing || existing.isArchived) return sendNotFound(res);

    archiveOpportunity(db, req.params.id, 'archived via opportunity delete endpoint');
    ml.pipeline('delete', existing.customerId || '', existing.customerName || '', existing.name || '', '', existing.id);
    res.json({ success: true, archived: true });
  } catch (err) {
    console.error('[opportunities] DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
