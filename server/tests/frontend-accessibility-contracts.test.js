const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('app shell icon controls expose names and mobile navigation state', () => {
  const source = read('src/layout/AppShell.tsx');
  assert.match(source, /aria-label="打开导航"/);
  assert.match(source, /aria-expanded=\{mobileNavOpen\}/);
  assert.match(source, /aria-controls="app-sidebar"/);
  assert.match(source, /id="app-sidebar"/);
  assert.match(source, /aria-label=\{theme === 'dark' \? '切换到浅色模式' : '切换到深色模式'\}/);
});

test('memory audit modal has dialog semantics, escape handling, and focus restoration', () => {
  const source = read('src/features/aihub/MemoryAuditModal.tsx');
  assert.match(source, /role="dialog"/);
  assert.match(source, /aria-modal="true"/);
  assert.match(source, /aria-labelledby="memory-audit-title"/);
  assert.match(source, /event\.key === 'Escape'/);
  assert.match(source, /previousFocus\.focus\(\)/);
  assert.match(source, /dialogRef/);
});

test('opportunity detail route replaces overlay and restore actions stay within their cards', () => {
  const panel = read('src/features/pipeline/OpportunityDetailPanel.tsx');
  const detailPage = read('src/features/pipeline/OpportunityDetailPage.tsx');
  const page = read('src/features/pipeline/PipelinePage.tsx');
  assert.doesNotMatch(panel, /createPortal/);
  assert.match(detailPage, /useParams/);
  assert.match(detailPage, /返回商机看板/);
  assert.match(detailPage, /商机不存在或已归档/);
  assert.match(page, /navigate\(`\/opportunities\/\$\{id\}`\)/);
  assert.match(page, /source: 'lost' \| 'won'/);
  assert.match(page, /await loadWonItems\(\)/);
  assert.match(page, /event\.stopPropagation\(\)/);
  assert.match(page, /handleRestore\(item\.id!, 'won'\)/);
  assert.match(page, /handleRestore\(item\.id!, 'lost'\)/);
});

test('lost reason updates use the shared opportunity cache invalidation path', () => {
  const source = read('src/features/pipeline/PipelinePage.tsx');
  const handler = source.match(/const handleSaveLostReason[\s\S]*?\n  }/);

  assert.ok(handler, 'handleSaveLostReason must exist');
  assert.match(handler[0], /await api\.updatePipelineItem/);
  assert.match(handler[0], /await pipeData\.reload\(\)/);
});
