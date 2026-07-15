const crypto = require('crypto');
const { getDomainByType } = require('../config/memoryTypes');

function value(note, snakeCase, camelCase) {
  return note[snakeCase] ?? note[camelCase] ?? '';
}

function buildVersionPayload(note, candidates) {
  return {
    note: {
      rawContent: value(note, 'raw_content', 'rawContent'),
      structuredSummary: value(note, 'structured_summary', 'structuredSummary'),
      aiDraft: value(note, 'ai_draft', 'aiDraft'),
      updatedAt: value(note, 'updated_at', 'updatedAt'),
    },
    candidates,
  };
}

function createVersion(note, candidates) {
  return crypto.createHash('sha256').update(JSON.stringify(buildVersionPayload(note, candidates))).digest('hex');
}

function candidate(memoryType, title, content, customerId, sourceId) {
  const domain = getDomainByType(memoryType);
  return {
    domain: domain.key,
    layer: domain.layer,
    memoryType,
    title,
    content,
    customerId,
    sourceKind: 'battle_note_confirmed',
    sourceTable: 'customer_battle_notes',
    sourceId: String(sourceId),
  };
}

function buildCandidates(customer, note, includeAiDraft) {
  const candidates = [candidate(
    'meeting',
    `${customer.name}｜作战记录`,
    value(note, 'raw_content', 'rawContent'),
    customer.id,
    note.id,
  )];
  const aiDraft = value(note, 'ai_draft', 'aiDraft');
  if (includeAiDraft && aiDraft) {
    candidates.push(candidate(
      'strategy',
      `${customer.name}｜AI 策略建议`,
      aiDraft,
      customer.id,
      note.id,
    ));
  }
  return candidates;
}

function buildBattleMemoryPreview(customer, note, { includeAiDraft = true } = {}) {
  const candidates = buildCandidates(customer, note, includeAiDraft);
  return { version: createVersion(note, candidates), candidates };
}

module.exports = { buildBattleMemoryPreview };
