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
  listOpportunitiesByCustomer,
  listPipelineSummary,
  listWonOpportunities,
  markOpportunityLost,
  markOpportunityWon,
  moveOpportunityStage,
  restoreOpportunity,
  updateOpportunity,
} = require('../services/opportunitiesService');

function toLegacyShape(opportunity) {
  if (!opportunity) return null;
  return {
    id: opportunity.id,
    name: opportunity.name,
    stage: opportunity.stage,
    amount: opportunity.amount,
    pipeStage: opportunity.pipeStage,
    note: opportunity.note,
    lost: opportunity.lost,
    lostReason: opportunity.lostReason,
    lostAt: opportunity.lostAt,
    won: opportunity.won,
    wonAt: opportunity.wonAt,
    expectedCloseDate: opportunity.expectedCloseDate,
    statusDescription: opportunity.statusDescription,
    customerName: opportunity.customerName,
    customerColor: opportunity.customerColor,
    customerId: opportunity.customerId,
  };
}

router.get('/', (req, res) => {
  try {
    const includeLost = req.query.includeLost === 'true';
    const summary = listPipelineSummary(db, { includeLost }).map((stage) => ({
      ...stage,
      items: stage.items.map(toLegacyShape),
    }));
    res.json({ data: summary });
  } catch (err) {
    console.error('[pipeline] GET error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/lost', (req, res) => {
  try {
    res.json({ data: listLostOpportunities(db).map(toLegacyShape) });
  } catch (err) {
    console.error('[pipeline] GET /lost error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/won', (req, res) => {
  try {
    res.json({ data: listWonOpportunities(db).map(toLegacyShape) });
  } catch (err) {
    console.error('[pipeline] GET /won error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:customerId', (req, res) => {
  try {
    res.json({ data: listOpportunitiesByCustomer(db, req.params.customerId).map(toLegacyShape) });
  } catch (err) {
    console.error('[pipeline] GET :customerId error:', err.message);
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
    res.status(201).json({ data: toLegacyShape(created) });
  } catch (err) {
    console.error('[pipeline] POST error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const updated = updateOpportunity(db, req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Pipeline item not found' });
    res.json({ data: toLegacyShape(updated) });
  } catch (err) {
    console.error('[pipeline] PUT error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/stage', (req, res) => {
  try {
    const { stage } = req.body || {};
    if (typeof stage !== 'number' || stage < 1 || stage > 6) {
      return res.status(400).json({ error: 'stage must be 1-6' });
    }

    const existing = getOpportunityById(db, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Pipeline item not found' });
    }

    const updated = moveOpportunityStage(db, req.params.id, stage);
    ml.pipeline('stage', existing.customerId, existing.customerName || '', existing.name, `Moved to stage ${stage}`, existing.id);
    res.json({ data: toLegacyShape(updated) });
  } catch (err) {
    console.error('[pipeline] PUT stage error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/lost', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Pipeline item not found' });
    }

    const updated = markOpportunityLost(db, req.params.id, req.body?.reason || '');
    ml.pipeline('lost', existing.customerId, existing.customerName || '', existing.name, req.body?.reason || '', existing.id);
    res.json({
      data: {
        id: updated.id,
        name: updated.name,
        lost: updated.lost,
        lostReason: updated.lostReason,
        lostAt: updated.lostAt,
      },
    });
  } catch (err) {
    console.error('[pipeline] PUT lost error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/win', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Pipeline item not found' });
    }

    const updated = markOpportunityWon(db, req.params.id);
    ml.pipeline('win', existing.customerId, existing.customerName || '', existing.name, '', existing.id);
    res.json({
      data: {
        id: updated.id,
        name: updated.name,
        won: updated.won,
        wonAt: updated.wonAt,
      },
    });
  } catch (err) {
    console.error('[pipeline] PUT win error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/restore', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Pipeline item not found' });
    }

    const updated = restoreOpportunity(db, req.params.id);
    ml.pipeline('restore', existing.customerId, existing.customerName || '', existing.name, '', existing.id);
    res.json({
      data: {
        id: updated.id,
        name: updated.name,
        lost: updated.lost,
        pipeStage: updated.pipeStage,
      },
    });
  } catch (err) {
    console.error('[pipeline] PUT restore error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const existing = getOpportunityById(db, req.params.id, { includeArchived: true });
    if (!existing || existing.isArchived) {
      return res.status(404).json({ error: 'Pipeline item not found' });
    }

    archiveOpportunity(db, req.params.id, 'archived via pipeline delete endpoint');
    ml.pipeline('delete', existing.customerId || '', existing.customerName || '', existing.name || '', '', existing.id);
    res.json({ success: true, archived: true });
  } catch (err) {
    console.error('[pipeline] DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
