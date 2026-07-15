const express = require('express');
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

module.exports = router;
