const express = require('express');
const db = require('../database');
const { getBattleOverview } = require('../services/battleOverviewService');

const router = express.Router();

router.get('/battle-overview', (req, res) => {
  try {
    res.json({ success: true, data: getBattleOverview() });
  } catch (error) {
    console.error('[dashboard] GET /battle-overview error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Read app settings (currently: fiscal_year_target in K).
router.get('/settings', (req, res) => {
  try {
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('fiscal_year_target');
    res.json({ success: true, data: { fiscalYearTarget: Number(row?.value ?? 15000) } });
  } catch (error) {
    console.error('[dashboard] GET /settings error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Update app settings. Body: { fiscalYearTarget: number }
router.put('/settings', (req, res) => {
  try {
    const target = Number(req.body?.fiscalYearTarget);
    if (!Number.isFinite(target) || target <= 0) {
      return res.status(400).json({ error: 'fiscalYearTarget 必须为正数' });
    }
    db.prepare(`
      INSERT INTO app_settings (key, value, updated_at) VALUES ('fiscal_year_target', ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(String(target));
    res.json({ success: true, data: { fiscalYearTarget: target } });
  } catch (error) {
    console.error('[dashboard] PUT /settings error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
