# Review Package Task 7

Base: 2422c9a
Head: f8321b0

## Commits

f8321b0 fix: report complete AI feedback quality metrics
199e224 chore: record completed CRM refactor tasks

## Diff Stat

 .superpowers/sdd/progress.md          |  7 +++++
 .superpowers/sdd/task-7-report.md     | 26 ++++++++++++++++
 server/services/ai/memoryAudit.js     | 20 +++++++++---
 server/tests/memory-audit.test.js     | 58 +++++++++++++++++++++++++++++++++++
 src/features/aihub/AIHubPage.test.tsx | 38 +++++++++++++++++++++++
 src/features/aihub/AIHubPage.tsx      | 21 +++++++++++++
 src/lib/api.ts                        | 10 +++++-
 7 files changed, 174 insertions(+), 6 deletions(-)

## Full Diff

diff --git a/.superpowers/sdd/progress.md b/.superpowers/sdd/progress.md
index 19ec4e8..eded8d6 100644
--- a/.superpowers/sdd/progress.md
+++ b/.superpowers/sdd/progress.md
@@ -44,10 +44,17 @@
 
 1. Choose branch integration: local merge, push/PR, or keep the branch.
 2. Production deployment requires explicit user authorization at action time.
 3. After production release, run online read-only smoke and begin the one-week trial defined in `docs/harness/03_acceptance-criteria.md`.
 
 ## Boundaries
 
 - Do not stage or restore user-owned `.cursor/**` deletions or old HTML deletions.
 - Do not deploy, migrate, or write to production without explicit authorization.
 - Do not use real customer or opportunity records for acceptance writes; use isolated databases or clearly marked sandbox data.
+
+Task 1: complete (commits f92f7fd..6633856, review approved; minor: battle-note risk optional source should append sourceErrors if it fails).
+Task 2: complete (commits 6633856..ab33b60, review approved).
+Task 3: complete (commits ab33b60..d793f05, review approved).
+Task 4: complete (commits d793f05..3ef0f63, review approved).
+Task 5: complete (commits 3ef0f63..06167cb, review approved).
+Task 6: complete (commits 06167cb..2422c9a, review approved).
diff --git a/.superpowers/sdd/task-7-report.md b/.superpowers/sdd/task-7-report.md
new file mode 100644
index 0000000..a2b4a1c
--- /dev/null
+++ b/.superpowers/sdd/task-7-report.md
@@ -0,0 +1,26 @@
+# Task 7 Report
+
+Status: DONE
+
+Implemented accurate seven-day AI feedback quality metrics.
+
+Backend changes:
+
+- `memoryAudit.audit()` now counts active `coach` and `insight` memories with `source_kind='system_feedback'` in the last seven days.
+- Archived, stale, unrelated type, and unrelated source records are excluded.
+- Response now includes `total`, `accepted`, `rejected`, `positive`, `negative`, `adoptionRate`, and `windowDays: 7`.
+- `positive/negative` remain compatibility aliases for `accepted/rejected`.
+- Empty feedback windows return `adoptionRate: null`.
+
+Frontend changes:
+
+- `MemoryAuditHealth.feedback` type now reflects the complete metric contract.
+- AI Hub shows a compact seven-day feedback metric band with total feedback, accepted/rejected counts, adoption rate, and an empty state.
+- The metric band is read-only and does not block or hide memory audit actions.
+
+Validation completed:
+
+- `npm.cmd run test:backend -- server/tests/memory-audit.test.js` (61 passed)
+- `npm.cmd run test:frontend -- src/features/aihub/AIHubPage.test.tsx` (3 passed)
+- `npm.cmd run build` (passed; existing chunk-size warning)
+- `npm.cmd run lint` (passed)
diff --git a/server/services/ai/memoryAudit.js b/server/services/ai/memoryAudit.js
index c0c36f1..b24e0a4 100644
--- a/server/services/ai/memoryAudit.js
+++ b/server/services/ai/memoryAudit.js
@@ -24,29 +24,31 @@ function audit() {
   const weekGrowth = db.prepare(`
     SELECT memory_type, COUNT(*) as c FROM ai_memories
     WHERE is_archived = 0 AND created_at >= datetime('now', '-7 days')
     GROUP BY memory_type ORDER BY c DESC
   `).all();
 
   // 反馈采纳率
   const feedback = db.prepare(`
     SELECT 
       COUNT(*) as total,
-      SUM(CASE WHEN importance >= 4 THEN 1 ELSE 0 END) as positive,
-      SUM(CASE WHEN importance < 4 THEN 1 ELSE 0 END) as negative
+      SUM(CASE WHEN importance >= 4 THEN 1 ELSE 0 END) as accepted,
+      SUM(CASE WHEN importance < 4 THEN 1 ELSE 0 END) as rejected
     FROM ai_memories
-    WHERE memory_type = 'insight' AND source_kind = 'system_feedback'
+    WHERE is_archived = 0
+      AND memory_type IN ('coach', 'insight')
+      AND source_kind = 'system_feedback'
       AND created_at >= datetime('now', '-7 days')
   `).get();
 
   const adoptionRate = feedback.total > 0
-    ? Math.round(feedback.positive / feedback.total * 100)
+    ? Math.round(feedback.accepted / feedback.total * 100)
     : null;
 
   // 自动 vs 手动
   const autoCount = db.prepare("SELECT COUNT(*) as c FROM ai_memories WHERE source_kind = 'auto' AND is_archived = 0").get().c;
   const manualCount = db.prepare("SELECT COUNT(*) as c FROM ai_memories WHERE source_kind IN ('manual','system_feedback') AND is_archived = 0").get().c;
 
   const customerTypes = MEMORY_DOMAINS.customer.types.map(type => type.value);
   const customerPlaceholders = customerTypes.map(() => '?').join(',');
   const unlinkedCustomerMemories = db.prepare(`
     SELECT COUNT(*) as c FROM ai_memories
@@ -85,21 +87,29 @@ function audit() {
   `).get().c;
 
   const corrected = db.prepare(`
     SELECT COUNT(*) as c FROM ai_memories WHERE review_status = 'corrected'
   `).get().c;
 
   return {
     totalMemories,
     domains,
     weekGrowth,
-    feedback: { total: feedback.total, positive: feedback.positive, negative: feedback.negative, adoptionRate },
+    feedback: {
+      total: feedback.total,
+      accepted: feedback.accepted || 0,
+      rejected: feedback.rejected || 0,
+      positive: feedback.accepted || 0,
+      negative: feedback.rejected || 0,
+      adoptionRate,
+      windowDays: 7,
+    },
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
diff --git a/server/tests/memory-audit.test.js b/server/tests/memory-audit.test.js
index 9965cd6..fc38deb 100644
--- a/server/tests/memory-audit.test.js
+++ b/server/tests/memory-audit.test.js
@@ -98,20 +98,78 @@ test('memory audit exposes health deltas and queue kinds with a 400 whitelist bo
     );
     const invalid = await requestJson(`${app.baseUrl}/audit-queue?kind=unsupported`);
     assert.equal(invalid.response.status, 400);
   } finally {
     await app.close();
     db.close();
     process.env.DB_PATH = previousDbPath;
   }
 });
 
+test('memory audit reports seven-day AI feedback adoption metrics', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-feedback-audit-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const { db, memoryAudit } = loadMemoryModules(dbPath);
+
+  try {
+    const insert = db.prepare(`
+      INSERT INTO ai_memories (
+        memory_type, title, content, importance, source_kind, created_at, is_archived
+      ) VALUES (?, ?, ?, ?, ?, datetime('now', ?), ?)
+    `);
+    insert.run('coach', '验收测试-feedback-accepted-coach', '验收测试-feedback-accepted-coach-content', 5, 'system_feedback', '-1 day', 0);
+    insert.run('insight', '验收测试-feedback-accepted-insight', '验收测试-feedback-accepted-insight-content', 4, 'system_feedback', '-2 days', 0);
+    insert.run('coach', '验收测试-feedback-rejected-coach', '验收测试-feedback-rejected-coach-content', 2, 'system_feedback', '-3 days', 0);
+    insert.run('coach', '验收测试-feedback-archived', '验收测试-feedback-archived-content', 5, 'system_feedback', '-1 day', 1);
+    insert.run('coach', '验收测试-feedback-stale', '验收测试-feedback-stale-content', 5, 'system_feedback', '-8 days', 0);
+    insert.run('learning', '验收测试-feedback-unrelated-type', '验收测试-feedback-unrelated-type-content', 5, 'system_feedback', '-1 day', 0);
+    insert.run('coach', '验收测试-feedback-unrelated-source', '验收测试-feedback-unrelated-source-content', 5, 'manual', '-1 day', 0);
+
+    assert.deepEqual(memoryAudit.audit().feedback, {
+      total: 3,
+      accepted: 2,
+      rejected: 1,
+      positive: 2,
+      negative: 1,
+      adoptionRate: 67,
+      windowDays: 7,
+    });
+  } finally {
+    db.close();
+    process.env.DB_PATH = previousDbPath;
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
+test('memory audit returns null adoption rate when there is no recent AI feedback', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-feedback-empty-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const { db, memoryAudit } = loadMemoryModules(dbPath);
+
+  try {
+    db.prepare(`
+      INSERT INTO ai_memories (
+        memory_type, title, content, importance, source_kind, created_at, is_archived
+      ) VALUES ('coach', '验收测试-feedback-old', '验收测试-feedback-old-content', 5, 'system_feedback', datetime('now', '-8 days'), 0)
+    `).run();
+
+    assert.equal(memoryAudit.audit().feedback.total, 0);
+    assert.equal(memoryAudit.audit().feedback.adoptionRate, null);
+  } finally {
+    db.close();
+    process.env.DB_PATH = previousDbPath;
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
 test('memory correction archives the original and creates an auditable linked replacement', async () => {
   const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-correct-'));
   const dbPath = path.join(dir, 'test.db');
   const previousDbPath = process.env.DB_PATH;
   const { db, memoryService, router } = loadMemoryModules(dbPath);
   const app = await startMemoryApp(router);
 
   try {
     const original = memoryService.createMemory({
       memory_type: 'insight',
diff --git a/src/features/aihub/AIHubPage.test.tsx b/src/features/aihub/AIHubPage.test.tsx
index d2069a3..df800f6 100644
--- a/src/features/aihub/AIHubPage.test.tsx
+++ b/src/features/aihub/AIHubPage.test.tsx
@@ -9,34 +9,72 @@ vi.mock('@/lib/api', async importOriginal => {
     ...actual,
     getContextPools: vi.fn(),
     getContextTypes: vi.fn(),
     getAIConfig: vi.fn(),
     getMemoryAudit: vi.fn(),
   }
 })
 
 describe('AIHubPage load errors', () => {
   beforeEach(() => {
+    vi.mocked(api.getContextPools).mockResolvedValue({ data: [] } as never)
     vi.mocked(api.getContextTypes).mockResolvedValue({ data: { domains: {}, types: [] } })
     vi.mocked(api.getAIConfig).mockRejectedValue(new Error('not configured'))
     vi.mocked(api.getMemoryAudit).mockResolvedValue({
       data: {
         totalMemories: 0,
+        domains: {},
+        weekGrowth: [],
+        feedback: { total: 0, accepted: 0, rejected: 0, positive: 0, negative: 0, adoptionRate: null, windowDays: 7 },
+        autoVsManual: { auto: 0, manual: 0 },
         unlinkedCustomerMemories: 0,
         lowConfidence: 0,
         invalidTypes: 0,
         pendingReview: 0,
         missingSourceEvidence: 0,
         corrected: 0,
       },
     } as never)
   })
 
   it('shows a retryable error when operational data cannot load', async () => {
     vi.mocked(api.getContextPools).mockRejectedValue(new Error('hub unavailable'))
     render(<AIHubPage />)
 
     expect(await screen.findByText(/hub unavailable/)).toBeInTheDocument()
     fireEvent.click(screen.getByRole('button', { name: /retry/i }))
     expect(api.getContextPools).toHaveBeenCalledTimes(2)
   })
+
+  it('shows seven-day AI feedback quality metrics', async () => {
+    vi.mocked(api.getMemoryAudit).mockResolvedValue({
+      data: {
+        totalMemories: 0,
+        domains: {},
+        weekGrowth: [],
+        feedback: { total: 3, accepted: 2, rejected: 1, positive: 2, negative: 1, adoptionRate: 67, windowDays: 7 },
+        autoVsManual: { auto: 0, manual: 0 },
+        unlinkedCustomerMemories: 0,
+        lowConfidence: 0,
+        invalidTypes: 0,
+        pendingReview: 0,
+        missingSourceEvidence: 0,
+        corrected: 0,
+      },
+    } as never)
+
+    render(<AIHubPage />)
+
+    expect(await screen.findByText('近 7 天反馈')).toBeInTheDocument()
+    expect(screen.getByText('3')).toBeInTheDocument()
+    expect(screen.getByText('采纳 2')).toBeInTheDocument()
+    expect(screen.getByText('拒绝 1')).toBeInTheDocument()
+    expect(screen.getByText('67%')).toBeInTheDocument()
+  })
+
+  it('shows an empty feedback metric state when adoption rate is unavailable', async () => {
+    render(<AIHubPage />)
+
+    expect(await screen.findByText('近 7 天反馈')).toBeInTheDocument()
+    expect(screen.getByText('暂无数据')).toBeInTheDocument()
+  })
 })
diff --git a/src/features/aihub/AIHubPage.tsx b/src/features/aihub/AIHubPage.tsx
index b5c9bce..5d6fc82 100644
--- a/src/features/aihub/AIHubPage.tsx
+++ b/src/features/aihub/AIHubPage.tsx
@@ -455,20 +455,41 @@ export function AIHubPage() {
               color: 'var(--fg)',
             }}
           >
             <div style={{ fontSize: 22, fontWeight: 700, color: metric.tone }}>{metric.value}</div>
             <div style={{ marginTop: 2, fontSize: 11, color: 'var(--fg-muted)' }}>{metric.label}</div>
           </button>
         ))}
       </div>
 
       {/* ── 写入域（决策日志入口） ── */}
+      <div style={{ marginTop: 12, padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--bg-elevated)', display: 'grid', gridTemplateColumns: 'minmax(150px, 1.2fr) repeat(3, minmax(88px, 1fr))', gap: 10, alignItems: 'center' }}>
+        <div>
+          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--fg)' }}>近 {audit?.feedback?.windowDays || 7} 天反馈</div>
+          <div style={{ marginTop: 2, fontSize: 11, color: 'var(--fg-muted)' }}>AI 建议质量</div>
+        </div>
+        <div>
+          <div style={{ fontSize: 20, fontWeight: 700, color: '#2563eb' }}>{audit?.feedback?.total || 0}</div>
+          <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>总反馈</div>
+        </div>
+        <div>
+          <div style={{ fontSize: 12, fontWeight: 700, color: '#15803d' }}>采纳 {audit?.feedback?.accepted ?? audit?.feedback?.positive ?? 0}</div>
+          <div style={{ marginTop: 4, fontSize: 12, fontWeight: 700, color: '#b91c1c' }}>拒绝 {audit?.feedback?.rejected ?? audit?.feedback?.negative ?? 0}</div>
+        </div>
+        <div>
+          <div style={{ fontSize: 20, fontWeight: 700, color: audit?.feedback?.adoptionRate == null ? 'var(--fg-muted)' : '#7c3aed' }}>
+            {audit?.feedback?.adoptionRate == null ? '暂无数据' : `${audit.feedback.adoptionRate}%`}
+          </div>
+          <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>采纳率</div>
+        </div>
+      </div>
+
       <div className="card" style={{ marginTop: 20, padding: 18 }}>
         <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
           <Edit3 size={16} style={{ color: 'var(--accent)' }} />
           <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>写入记忆域</span>
           <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>感悟 → 成长域 · 决策 → 销售域 · AI准则 → AI域</span>
         </div>
         <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
           <select value={memoryType} onChange={e => setMemoryType(e.target.value)}
             style={{ padding: '7px 10px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--fg-primary)', minWidth: 120 }}>
             {MEMORY_WRITE_TYPES.map(t => <option key={t.value} value={t.value}>[{t.domain}] {t.label} — {t.desc}</option>)}
diff --git a/src/lib/api.ts b/src/lib/api.ts
index 711066f..4de4e83 100644
--- a/src/lib/api.ts
+++ b/src/lib/api.ts
@@ -799,21 +799,29 @@ export type MemoryAuditKind =
   | 'unlinked_customer'
   | 'low_confidence'
   | 'invalid_type'
   | 'pending_review'
   | 'missing_source';
 
 export interface MemoryAuditHealth {
   totalMemories: number;
   domains: Record<string, { label: string; count: number; layer: string }>;
   weekGrowth: { memory_type: string; c: number }[];
-  feedback: { total: number; positive: number; negative: number; adoptionRate: number | null };
+  feedback: {
+    total: number;
+    accepted: number;
+    rejected: number;
+    positive: number;
+    negative: number;
+    adoptionRate: number | null;
+    windowDays: number;
+  };
   autoVsManual: { auto: number; manual: number };
   unlinkedCustomerMemories: number;
   lowConfidence: number;
   invalidTypes: number;
   pendingReview: number;
   missingSourceEvidence: number;
   corrected: number;
   generatedAt: string;
 }
 
