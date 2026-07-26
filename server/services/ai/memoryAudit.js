// server/services/ai/memoryAudit.js
// 四域健康检查 — 定期审计数据增长、覆盖率、反馈质量

const db = require('../../database');
const { MEMORY_DOMAINS, getAllTypeValues } = require('../../config/memoryTypes');

/**
 * 审计四域健康状况
 */
function audit() {
  const totalMemories = db.prepare('SELECT COUNT(*) as c FROM ai_memories WHERE is_archived = 0').get().c;

  const domains = {};
  for (const [key, domain] of Object.entries(MEMORY_DOMAINS)) {
    const types = domain.types.map(t => t.value);
    const placeholders = types.map(() => '?').join(',');
    const row = db.prepare(
      `SELECT COUNT(*) as c FROM ai_memories WHERE is_archived = 0 AND memory_type IN (${placeholders})`
    ).get(...types);
    domains[key] = { label: domain.label, count: row.c, layer: domain.layer };
  }

  // 近期增长（7天）
  const weekGrowth = db.prepare(`
    SELECT memory_type, COUNT(*) as c FROM ai_memories
    WHERE is_archived = 0 AND created_at >= datetime('now', '-7 days')
    GROUP BY memory_type ORDER BY c DESC
  `).all();

  // 反馈采纳率
  const feedback = db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN importance >= 4 THEN 1 ELSE 0 END) as accepted,
      SUM(CASE WHEN importance < 4 THEN 1 ELSE 0 END) as rejected
    FROM ai_memories
    WHERE is_archived = 0
      AND memory_type IN ('coach', 'insight')
      AND source_kind = 'system_feedback'
      AND created_at >= datetime('now', '-7 days')
  `).get();

  const adoptionRate = feedback.total > 0
    ? Math.round(feedback.accepted / feedback.total * 100)
    : null;

  // 自动 vs 手动
  const autoCount = db.prepare("SELECT COUNT(*) as c FROM ai_memories WHERE source_kind = 'auto' AND is_archived = 0").get().c;
  const manualCount = db.prepare("SELECT COUNT(*) as c FROM ai_memories WHERE source_kind IN ('manual','system_feedback') AND is_archived = 0").get().c;

  const customerTypes = MEMORY_DOMAINS.customer.types.map(type => type.value);
  const customerPlaceholders = customerTypes.map(() => '?').join(',');
  const unlinkedCustomerMemories = db.prepare(`
    SELECT COUNT(*) as c FROM ai_memories
    WHERE is_archived = 0 AND customer_id IS NULL
      AND COALESCE(review_status, 'pending') <> 'no_customer'
      AND memory_type IN (${customerPlaceholders})
  `).get(...customerTypes).c;

  const lowConfidence = db.prepare(`
    SELECT COUNT(*) as c FROM ai_memories
    WHERE is_archived = 0 AND COALESCE(confidence, 0) < 0.5
  `).get().c;

  const validTypes = getAllTypeValues();
  const validTypePlaceholders = validTypes.map(() => '?').join(',');
  const invalidTypes = db.prepare(`
    SELECT COUNT(*) as c FROM ai_memories
    WHERE is_archived = 0 AND memory_type NOT IN (${validTypePlaceholders})
  `).get(...validTypes).c;

  const pendingReview = db.prepare(`
    SELECT COUNT(*) as c FROM ai_memories
    WHERE is_archived = 0 AND COALESCE(review_status, 'pending') = 'pending'
  `).get().c;

  const missingSourceEvidence = db.prepare(`
    SELECT COUNT(*) as c FROM ai_memories
    WHERE is_archived = 0
      AND (
        COALESCE(source_kind, '') = ''
        OR (
          COALESCE(source_kind, '') NOT IN ('manual', 'system_feedback')
          AND NOT (COALESCE(source_table, '') <> '' AND COALESCE(source_id, '') <> '')
          AND COALESCE(source_file, '') = ''
        )
      )
  `).get().c;

  const corrected = db.prepare(`
    SELECT COUNT(*) as c FROM ai_memories WHERE review_status = 'corrected'
  `).get().c;

  return {
    totalMemories,
    domains,
    weekGrowth,
    feedback: {
      total: feedback.total,
      accepted: feedback.accepted || 0,
      rejected: feedback.rejected || 0,
      positive: feedback.accepted || 0,
      negative: feedback.rejected || 0,
      adoptionRate,
      windowDays: 7,
    },
    autoVsManual: { auto: autoCount, manual: manualCount },
    unlinkedCustomerMemories,
    lowConfidence,
    invalidTypes,
    pendingReview,
    missingSourceEvidence,
    corrected,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { audit };
