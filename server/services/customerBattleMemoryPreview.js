const crypto = require('crypto');
const { getDomainByType } = require('../config/memoryTypes');

function value(note, snakeCase, camelCase) {
  return note[snakeCase] ?? note[camelCase] ?? '';
}

function createVersion(note) {
  return crypto.createHash('sha256').update(JSON.stringify([
    value(note, 'raw_content', 'rawContent'),
    value(note, 'structured_summary', 'structuredSummary'),
    value(note, 'ai_draft', 'aiDraft'),
    value(note, 'updated_at', 'updatedAt'),
  ])).digest('hex');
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
  return { version: createVersion(note), candidates: buildCandidates(customer, note, includeAiDraft) };
}

module.exports = { buildBattleMemoryPreview };
