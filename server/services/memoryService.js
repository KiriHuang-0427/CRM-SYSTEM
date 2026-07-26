// server/services/memoryService.js
// Core service for AI memory CRUD operations

const db = require('../database');
const { getAllTypeValues, MEMORY_DOMAINS } = require('../config/memoryTypes');

function assertValidMemoryType(memoryType) {
  const validTypes = getAllTypeValues();
  if (!validTypes.includes(memoryType)) {
    throw new Error(`Invalid memory_type: ${memoryType}`);
  }
}

/**
 * Query memories with filters
 */
function queryMemories(params = {}) {
  const {
    customerId,
    memoryType,
    domain,
    sourceKind,
    keyword,
    limit = 50,
    offset = 0,
    includeArchived = false,
  } = params;

  let where = [];
  let bindParams = [];

  if (!includeArchived) {
    where.push('m.is_archived = 0');
  }
  if (customerId) {
    where.push('m.customer_id = ?');
    bindParams.push(customerId);
  }
  if (memoryType) {
    where.push('m.memory_type = ?');
    bindParams.push(memoryType);
  }
  if (domain) {
    const domainDefinition = MEMORY_DOMAINS[domain];
    if (!domainDefinition) {
      const error = new Error(`Invalid memory domain: ${domain}`);
      error.status = 400;
      throw error;
    }
    const types = domainDefinition.types.map((type) => typeof type === 'string' ? type : type.value);
    where.push(`m.memory_type IN (${types.map(() => '?').join(', ')})`);
    bindParams.push(...types);
  }
  if (sourceKind) {
    where.push('m.source_kind = ?');
    bindParams.push(sourceKind);
  }
  if (keyword) {
    where.push('(m.title LIKE ? OR m.content LIKE ? OR m.tags LIKE ?)');
    const kw = `%${keyword}%`;
    bindParams.push(kw, kw, kw);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const countRow = db.prepare(`SELECT COUNT(*) as total FROM ai_memories m ${whereClause}`).get(...bindParams);
  const total = countRow.total;

  const rows = db.prepare(`
    SELECT m.*,
           c.name as customer_name
    FROM ai_memories m
    LEFT JOIN customers c ON c.id = m.customer_id
    ${whereClause}
    ORDER BY m.importance DESC, m.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...bindParams, limit, offset);

  return {
    data: rows.map(formatMemory),
    total,
    limit,
    offset,
  };
}

/**
 * Get single memory by ID
 */
function getMemoryById(id) {
  const row = db.prepare(`
    SELECT m.*, c.name as customer_name
    FROM ai_memories m
    LEFT JOIN customers c ON c.id = m.customer_id
    WHERE m.id = ?
  `).get(id);

  if (!row) return null;

  // Also get links
  const links = db.prepare(`
    SELECT entity_type, entity_id, relation_type
    FROM ai_memory_links
    WHERE memory_id = ?
  `).all(id);

  return { ...formatMemory(row), links };
}

/**
 * Create a memory record
 */
function createMemory(data) {
  const normalized = {
    customer_id: data.customer_id ?? data.customerId ?? null,
    memory_type: data.memory_type ?? data.memoryType,
    title: data.title ?? '',
    content: data.content,
    summary: data.summary ?? null,
    importance: data.importance ?? 3,
    confidence: data.confidence ?? 0.8,
    source_kind: data.source_kind ?? data.sourceKind ?? 'manual',
    source_file: data.source_file ?? data.sourceFile ?? null,
    source_path: data.source_path ?? data.sourcePath ?? null,
    source_anchor: data.source_anchor ?? data.sourceAnchor ?? null,
    source_table: data.source_table ?? data.sourceTable ?? null,
    source_id: data.source_id ?? data.sourceId ?? null,
    occurred_at: data.occurred_at ?? data.occurredAt ?? null,
    tags: serializeStructuredValue(data.tags),
    metadata_json: serializeStructuredValue(data.metadata_json ?? data.metadataJson),
    checksum: data.checksum ?? null,
  };
  const {
    customer_id = null,
    memory_type,
    title = '',
    content,
    summary = null,
    importance = 3,
    confidence = 0.8,
    source_kind = 'manual',
    source_file = null,
    source_path = null,
    source_anchor = null,
    source_table = null,
    source_id = null,
    occurred_at = null,
    tags = null,
    metadata_json = null,
    checksum = null,
  } = normalized;

  if (!content) throw new Error('content is required');
  if (!memory_type) throw new Error('memory_type is required');
  assertValidMemoryType(memory_type);

  const result = db.prepare(`
    INSERT INTO ai_memories (
      customer_id, memory_type, title, content, summary,
      importance, confidence, source_kind, source_file, source_path,
      source_anchor, source_table, source_id, occurred_at,
      tags, metadata_json, checksum
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    customer_id, memory_type, title, content, summary,
    importance, confidence, source_kind, source_file, source_path,
    source_anchor, source_table, source_id, occurred_at,
    tags, metadata_json, checksum
  );

  return getMemoryById(result.lastInsertRowid);
}

function serializeStructuredValue(value) {
  if (value === undefined || value === null || value === '') return null;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * Update memory (title, type, importance, tags, summary only)
 */
function updateMemory(id, data) {
  const existing = db.prepare('SELECT id FROM ai_memories WHERE id = ?').get(id);
  if (!existing) return null;

  if (Object.prototype.hasOwnProperty.call(data, 'isArchived') || Object.prototype.hasOwnProperty.call(data, 'is_archived')) {
    const error = new Error('Archive state must be changed through the dedicated archive endpoint');
    error.status = 400;
    throw error;
  }

  const {
    title,
    memory_type = data.memoryType,
    importance,
    tags,
    summary,
  } = data;

  if (memory_type !== undefined) {
    assertValidMemoryType(memory_type);
  }

  db.prepare(`
    UPDATE ai_memories SET
      title = COALESCE(?, title),
      memory_type = COALESCE(?, memory_type),
      importance = COALESCE(?, importance),
      tags = COALESCE(?, tags),
      summary = COALESCE(?, summary),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    title ?? null,
    memory_type ?? null,
    importance ?? null,
    tags ?? null,
    summary ?? null,
    id
  );

  return getMemoryById(id);
}

/**
 * Soft delete — set is_archived = 1
 */
function archiveMemory(id, reason = 'Archived via memories API') {
  const result = db.prepare(`
    UPDATE ai_memories SET
      is_archived = 1,
      review_status = 'archived',
      review_note = ?,
      reviewed_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND is_archived = 0
  `).run(reason, id);
  return result.changes > 0;
}

function archiveMemories(ids, reason = 'Archived via memories API') {
  if (!Array.isArray(ids) || ids.length === 0) {
    const error = new Error('ids must be a non-empty array');
    error.status = 400;
    throw error;
  }

  const normalizedIds = [...new Set(ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
  if (normalizedIds.length === 0) {
    const error = new Error('ids must contain valid positive integers');
    error.status = 400;
    throw error;
  }

  const now = new Date().toISOString();
  const archive = db.prepare(`
    UPDATE ai_memories SET
      is_archived = 1,
      review_status = 'archived',
      review_note = COALESCE(?, review_note),
      reviewed_at = COALESCE(reviewed_at, ?),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND is_archived = 0
  `);
  let archived = 0;
  const transaction = db.transaction(() => {
    for (const id of normalizedIds) {
      archived += archive.run(reason, now, id).changes;
    }
  });
  transaction();

  return {
    success: true,
    archived,
    deleted: 0,
    failed: normalizedIds.length - archived,
  };
}

/**
 * Get memory statistics summary
 */
function getStatsSummary() {
  const totalActive = db.prepare('SELECT COUNT(*) as cnt FROM ai_memories WHERE is_archived = 0').get().cnt;
  const totalArchived = db.prepare('SELECT COUNT(*) as cnt FROM ai_memories WHERE is_archived = 1').get().cnt;

  const byType = db.prepare(`
    SELECT memory_type, COUNT(*) as count
    FROM ai_memories WHERE is_archived = 0
    GROUP BY memory_type ORDER BY count DESC
  `).all();

  const bySource = db.prepare(`
    SELECT source_kind, COUNT(*) as count
    FROM ai_memories WHERE is_archived = 0
    GROUP BY source_kind ORDER BY count DESC
  `).all();

  const linkedCount = db.prepare('SELECT COUNT(*) as cnt FROM ai_memories WHERE is_archived = 0 AND customer_id IS NOT NULL').get().cnt;
  const unlinkedCount = db.prepare('SELECT COUNT(*) as cnt FROM ai_memories WHERE is_archived = 0 AND customer_id IS NULL').get().cnt;

  const sourceFileCount = db.prepare('SELECT COUNT(*) as cnt FROM ai_source_files').get().cnt;
  const importJobCount = db.prepare('SELECT COUNT(*) as cnt FROM ai_import_jobs').get().cnt;

  const highRisk = db.prepare("SELECT COUNT(*) as cnt FROM ai_memories WHERE is_archived = 0 AND memory_type = 'risk'").get().cnt;
  const highImportance = db.prepare('SELECT COUNT(*) as cnt FROM ai_memories WHERE is_archived = 0 AND importance >= 4').get().cnt;

  // Review status breakdown (V26.06.07)
  const byReviewStatus = db.prepare(`
    SELECT review_status, COUNT(*) as count
    FROM ai_memories WHERE is_archived = 0
    GROUP BY review_status ORDER BY count DESC
  `).all();

  return {
    totalActive,
    totalArchived,
    byType,
    bySource,
    linkedCount,
    unlinkedCount,
    sourceFileCount,
    importJobCount,
    highRisk,
    highImportance,
    byReviewStatus,
  };
}

/**
 * Get memories for a specific customer grouped by type
 */
function getCustomerMemories(customerId, limit = 20) {
  const rows = db.prepare(`
    SELECT * FROM ai_memories
    WHERE customer_id = ? AND is_archived = 0
    ORDER BY importance DESC, created_at DESC
    LIMIT ?
  `).all(customerId, limit);

  const grouped = {};
  for (const row of rows) {
    if (!grouped[row.memory_type]) grouped[row.memory_type] = [];
    grouped[row.memory_type].push(formatMemory(row));
  }

  return {
    data: rows.map(formatMemory),
    grouped,
    total: rows.length,
  };
}

function getMemoryAuditQueue(params = {}) {
  const {
    kind,
    keyword,
    limit = 50,
    offset = 0,
  } = params;

  const where = ['m.is_archived = 0'];
  const bindParams = [];
  const validTypes = getAllTypeValues();

  if (kind === 'unlinked_customer') {
    const customerTypes = MEMORY_DOMAINS.customer.types.map(type => type.value);
    where.push(`
      m.customer_id IS NULL
      AND m.memory_type IN (${customerTypes.map(() => '?').join(',')})
      AND COALESCE(m.review_status, 'pending') <> 'no_customer'
    `);
    bindParams.push(...customerTypes);
  } else if (kind === 'low_confidence') {
    where.push('COALESCE(m.confidence, 0) < 0.5');
  } else if (kind === 'invalid_type') {
    where.push(`m.memory_type NOT IN (${validTypes.map(() => '?').join(',')})`);
    bindParams.push(...validTypes);
  } else if (kind === 'pending_review') {
    where.push("COALESCE(m.review_status, 'pending') = 'pending'");
  } else if (kind === 'missing_source') {
    where.push(`
      (
        COALESCE(m.source_kind, '') = ''
        OR (
          COALESCE(m.source_kind, '') NOT IN ('manual', 'system_feedback')
          AND NOT (COALESCE(m.source_table, '') <> '' AND COALESCE(m.source_id, '') <> '')
          AND COALESCE(m.source_file, '') = ''
        )
      )
    `);
  } else {
    const error = new Error(`Invalid memory audit queue kind: ${kind || '(empty)'}`);
    error.status = 400;
    throw error;
  }

  if (keyword) {
    where.push('(m.title LIKE ? OR m.content LIKE ? OR m.tags LIKE ?)');
    const value = `%${keyword}%`;
    bindParams.push(value, value, value);
  }

  const whereClause = `WHERE ${where.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) as total FROM ai_memories m ${whereClause}`).get(...bindParams).total;
  const rows = db.prepare(`
    SELECT m.*, c.name as customer_name
    FROM ai_memories m
    LEFT JOIN customers c ON c.id = m.customer_id
    ${whereClause}
    ORDER BY m.importance DESC, m.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...bindParams, limit, offset);

  return {
    data: rows.map(formatMemory),
    pagination: { kind, limit, offset, total },
  };
}

function correctMemory(id, data = {}) {
  const existing = db.prepare('SELECT * FROM ai_memories WHERE id = ?').get(id);
  if (!existing) return null;
  if (existing.is_archived || existing.review_status === 'corrected') {
    const error = new Error('Memory has already been archived or corrected');
    error.status = 409;
    throw error;
  }

  const memoryType = data.memoryType || existing.memory_type;
  const content = typeof data.content === 'string' ? data.content.trim() : '';
  const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
  if (!content) {
    const error = new Error('corrected content is required');
    error.status = 400;
    throw error;
  }
  if (!reason) {
    const error = new Error('correction reason is required');
    error.status = 400;
    throw error;
  }
  try {
    assertValidMemoryType(memoryType);
  } catch (cause) {
    cause.status = 400;
    throw cause;
  }

  const customerId = data.customerId !== undefined ? data.customerId : existing.customer_id;
  const confidence = data.confidence === undefined
    ? Math.max(Number(existing.confidence) || 0, 0.8)
    : Number(data.confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    const error = new Error('confidence must be between 0 and 1');
    error.status = 400;
    throw error;
  }

  return db.transaction(() => {
    const now = new Date().toISOString();
    const title = typeof data.title === 'string' && data.title.trim()
      ? data.title.trim()
      : existing.title;
    const summary = typeof data.summary === 'string'
      ? data.summary
      : content.slice(0, 100);
    const metadataJson = JSON.stringify({
      correctedFromMemoryId: id,
      correctionReason: reason,
    });
    const inserted = db.prepare(`
      INSERT INTO ai_memories (
        customer_id, memory_type, title, content, summary,
        importance, confidence, source_kind, source_table, source_id,
        occurred_at, tags, metadata_json, review_status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'correction', 'ai_memories', ?, ?, ?, ?, ?, ?)
    `).run(
      customerId,
      memoryType,
      title,
      content,
      summary,
      data.importance ?? existing.importance,
      confidence,
      String(id),
      now,
      existing.tags,
      metadataJson,
      customerId ? 'linked' : 'pending',
      now,
    );

    const correctedId = Number(inserted.lastInsertRowid);
    db.prepare(`
      UPDATE ai_memories SET
        is_archived = 1,
        review_status = 'corrected',
        review_note = ?,
        reviewed_at = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(reason, now, id);
    db.prepare(`
      INSERT INTO ai_memory_links (memory_id, entity_type, entity_id, relation_type)
      VALUES (?, 'memory', ?, 'corrects')
    `).run(correctedId, String(id));
    db.prepare(`
      INSERT INTO ai_memory_links (memory_id, entity_type, entity_id, relation_type)
      VALUES (?, 'memory', ?, 'corrected_by')
    `).run(id, String(correctedId));

    return {
      originalMemoryId: id,
      correctedMemory: getMemoryById(correctedId),
    };
  })();
}

// ─── Helpers ──────────────────────────────────────────────────

function formatMemory(row) {
  return {
    id: row.id,
    customerId: row.customer_id || null,
    customerName: row.customer_name || null,
    memoryType: row.memory_type,
    title: row.title,
    content: row.content,
    summary: row.summary || null,
    importance: row.importance,
    confidence: row.confidence,
    sourceKind: row.source_kind || null,
    sourceFile: row.source_file || null,
    sourcePath: row.source_path || null,
    sourceAnchor: row.source_anchor || null,
    sourceTable: row.source_table || null,
    sourceId: row.source_id || null,
    occurredAt: row.occurred_at || null,
    tags: safeParseJSON(row.tags),
    metadataJson: safeParseJSON(row.metadata_json),
    checksum: row.checksum || null,
    isArchived: !!row.is_archived,
    reviewStatus: row.review_status || 'pending',
    reviewNote: row.review_note || null,
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function safeParseJSON(val) {
  if (!val) return null;
  if (typeof val !== 'string') return val;
  try { return JSON.parse(val); } catch { return val; }
}

module.exports = {
  queryMemories,
  getMemoryById,
  createMemory,
  updateMemory,
  archiveMemory,
  archiveMemories,
  getStatsSummary,
  getCustomerMemories,
  getMemoryAuditQueue,
  correctMemory,
  // V26.06.07 — Review functions
  getUnlinkedMemories,
  linkCustomer,
  markUnlinkedReviewed,
  archiveMemoryWithReason,
  batchOperation,
  assertValidMemoryType,
};

// ─── V26.06.07 Review Functions ─────────────────────────────

/**
 * Get unlinked memories (customer_id IS NULL, not archived)
 */
function getUnlinkedMemories(params = {}) {
  const {
    keyword,
    memoryType,
    sourceFile,
    sourceKind,
    reviewStatus,
    limit = 50,
    offset = 0,
  } = params;

  let where = [
    'm.customer_id IS NULL',
    'm.is_archived = 0',
    "COALESCE(m.review_status, 'pending') <> 'no_customer'",
  ];
  let bindParams = [];

  if (keyword) {
    where.push('(m.title LIKE ? OR m.content LIKE ? OR m.tags LIKE ?)');
    const kw = `%${keyword}%`;
    bindParams.push(kw, kw, kw);
  }
  if (memoryType) {
    where.push('m.memory_type = ?');
    bindParams.push(memoryType);
  }
  if (sourceFile) {
    where.push('m.source_file LIKE ?');
    bindParams.push(`%${sourceFile}%`);
  }
  if (sourceKind) {
    where.push('m.source_kind = ?');
    bindParams.push(sourceKind);
  }
  if (reviewStatus) {
    where.push('m.review_status = ?');
    bindParams.push(reviewStatus);
  }

  const whereClause = 'WHERE ' + where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) as total FROM ai_memories m ${whereClause}`).get(...bindParams).total;

  const rows = db.prepare(`
    SELECT m.*, c.name as customer_name
    FROM ai_memories m
    LEFT JOIN customers c ON c.id = m.customer_id
    ${whereClause}
    ORDER BY m.importance DESC, m.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...bindParams, limit, offset);

  return {
    data: rows.map(formatMemory),
    pagination: { limit, offset, total },
  };
}

/**
 * Link a memory to a customer
 */
function linkCustomer(id, customerId, reason) {
  const existing = db.prepare('SELECT id FROM ai_memories WHERE id = ?').get(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE ai_memories SET
      customer_id = ?,
      review_status = 'linked',
      review_note = COALESCE(?, review_note),
      reviewed_at = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(customerId, reason || null, now, id);

  // Also record in ai_memory_links
  db.prepare(`
    INSERT OR IGNORE INTO ai_memory_links (memory_id, entity_type, entity_id, relation_type)
    VALUES (?, 'customer', ?, 'manual_link')
  `).run(id, customerId);

  return getMemoryById(id);
}

/**
 * Mark memory as reviewed but no customer link needed
 */
function markUnlinkedReviewed(id, reason) {
  const existing = db.prepare('SELECT id, customer_id FROM ai_memories WHERE id = ?').get(id);
  if (!existing) return null;
  if (existing.customer_id) {
    const error = new Error('Memory is already linked to a customer');
    error.statusCode = 409;
    throw error;
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE ai_memories SET
      review_status = 'no_customer',
      review_note = COALESCE(?, review_note),
      reviewed_at = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(reason || null, now, id);

  return getMemoryById(id);
}

/**
 * Archive memory with review reason
 */
function archiveMemoryWithReason(id, reason) {
  const result = archiveMemories([id], reason || 'Archived via memories API');
  return result.archived > 0 ? result : null;
}

/**
 * Batch operation: link_customer / mark_unlinked_reviewed / archive
 */
function batchOperation(ids, action, customerId, reason) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('ids must be a non-empty array');
  }

  const results = { success: 0, failed: 0 };
  const now = new Date().toISOString();

  const transaction = db.transaction(() => {
    for (const id of ids) {
      try {
        if (action === 'link_customer') {
          if (!customerId) throw new Error('customerId required for link_customer');
          db.prepare(`
            UPDATE ai_memories SET
              customer_id = ?, review_status = 'linked',
              review_note = COALESCE(?, review_note), reviewed_at = ?,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(customerId, reason || null, now, id);
          db.prepare(`
            INSERT OR IGNORE INTO ai_memory_links (memory_id, entity_type, entity_id, relation_type)
            VALUES (?, 'customer', ?, 'batch_link')
          `).run(id, customerId);
        } else if (action === 'mark_unlinked_reviewed') {
          const update = db.prepare(`
            UPDATE ai_memories SET
              review_status = 'no_customer',
              review_note = COALESCE(?, review_note), reviewed_at = ?,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND customer_id IS NULL
          `).run(reason || null, now, id);
          if (update.changes === 0) {
            throw new Error('Memory not found or already linked to a customer');
          }
        } else if (action === 'archive') {
          const update = db.prepare(`
            UPDATE ai_memories SET
              is_archived = 1, review_status = 'archived',
              review_note = COALESCE(?, review_note), reviewed_at = ?,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND is_archived = 0
          `).run(reason || null, now, id);
          if (update.changes === 0) {
            throw new Error('Memory not found or already archived');
          }
        } else {
          throw new Error(`Unknown action: ${action}`);
        }
        results.success++;
      } catch (err) {
        console.error(`[batch] id=${id} failed:`, err.message);
        results.failed++;
      }
    }
  });

  transaction();
  return results;
}
