import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  Users,
  X,
  BarChart3,
  CheckSquare,
  Plus,
  Loader2,
  RefreshCw,
  Edit3,
  Brain,
  Database,
  Zap as ZapIcon,
  Zap,
} from 'lucide-react'
import type { MemoryPoolSummary, MemoryTypeDef, AIConfig, MemoryPoolItem, MemoryAuditHealth, MemoryAuditKind } from '@/lib/api'
import {
  getContextPools,
  getContextTypes,
  getAIConfig,
  saveAIConfig,
  testAIConnection,
  saveAIMemory,
  getMemoryPool,
  deleteMemory,
  batchDeleteMemories,
  getMemoryAudit,
} from '@/lib/api'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/common/AppStates'
import { MemoryAuditModal } from './MemoryAuditModal'

type DomainType = { value: string; label: string }
type DomainInfo = { label: string; layer: string; description?: string; types?: DomainType[] }
type DomainMap = Record<string, DomainInfo>

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function readCachedPools() {
  try {
    const cachedPools = localStorage.getItem('crm-aihub-pools')
    return cachedPools ? JSON.parse(cachedPools) as MemoryPoolSummary : null
  } catch (error) {
    console.warn('Failed to read cached AI hub pools:', error)
    return null
  }
}

function readCachedAudit() {
  try {
    const cachedAudit = localStorage.getItem('crm-aihub-audit')
    return cachedAudit ? JSON.parse(cachedAudit) as MemoryAuditHealth : null
  } catch (error) {
    console.warn('Failed to read cached AI hub audit:', error)
    return null
  }
}

function readCachedContextTypes() {
  try {
    const cachedTypes = localStorage.getItem('crm-aihub-types')
    if (!cachedTypes) return { types: [] as MemoryTypeDef[], domains: {} as DomainMap }

    const parsed = JSON.parse(cachedTypes) as { types?: MemoryTypeDef[]; domains?: DomainMap }
    return {
      types: parsed.types ?? [],
      domains: parsed.domains ?? {},
    }
  } catch (error) {
    console.warn('Failed to read cached AI hub types:', error)
    return { types: [] as MemoryTypeDef[], domains: {} as DomainMap }
  }
}

/* ─────────────────────── AIHubPage (V26.06.10) ────────── */

const DOMAIN_COLORS: Record<string, string> = {
  customer: '#009999',
  sales: '#2980B9',
  growth: '#8E44AD',
  ai: '#E67E22',
};

const DOMAIN_ICONS: Record<string, ReactNode> = {
  customer: <Users size={14} />,
  sales: <BarChart3 size={14} />,
  growth: <ZapIcon size={14} />,
  ai: <Brain size={14} />,
};

// ─── 记忆池域级弹窗组件 ──────────────────────────
const SOURCE_KIND_LABELS: Record<string, string> = {
  manual: '手动', business: '业务操作', system_summary: '自动摘要',
  system_feedback: '反馈', import: '导入', archive: '归档',
};

function DomainMemoryModal({ domainKey, domainLabel, color, onClose }: {
  domainKey: string; domainLabel: string; color: string; onClose: () => void;
}) {
  const [items, setItems] = useState<MemoryPoolItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const loadPool = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMemoryPool(20, domainKey);
      setItems(res.data);
      setTotal(res.total);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [domainKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialPool() {
      try {
        const res = await getMemoryPool(20, domainKey);
        if (cancelled) return;
        setItems(res.data);
        setTotal(res.total);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadInitialPool();

    return () => {
      cancelled = true;
    };
  }, [domainKey]);

  const handleDelete = async (id: number) => {
    if (!confirm('确认删除该条记忆？')) return;
    try {
      await deleteMemory(id);
      setItems(prev => prev.filter(m => m.id !== id));
      setTotal(prev => prev - 1);
    } catch (e) { alert('删除失败: ' + getErrorMessage(e)); }
  };

  const handleBatchDelete = async () => {
    if (selected.size === 0) return;
    if (!confirm(`确认删除选中的 ${selected.size} 条记忆？`)) return;
    try {
      const res = await batchDeleteMemories([...selected]);
      setItems(prev => prev.filter(m => !selected.has(m.id)));
      setTotal(prev => Math.max(0, prev - (res.archived || res.deleted || selected.size)));
      setSelected(new Set());
    } catch (e) { alert('批量删除失败: ' + getErrorMessage(e)); }
  };

  const toggleSelect = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }} onClick={onClose}>
      <div style={{
        width: '90%', maxWidth: 720, maxHeight: '80vh', borderRadius: 16,
        background: 'var(--bg-surface)', border: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }} onClick={e => e.stopPropagation()}>
        {/* 头部 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px', borderBottom: '1px solid var(--border)',
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
            {domainLabel} · 记忆池
            <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--fg-tertiary)' }}>共 {total} 条</span>
          </h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {selected.size > 0 && (
              <button onClick={handleBatchDelete} style={{
                fontSize: 11, padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
                border: '1px solid #E74C3C40', background: '#E74C3C15', color: '#E74C3C',
              }}>删除选中({selected.size})</button>
            )}
            <button onClick={loadPool} disabled={loading} style={{
              fontSize: 11, padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
              border: '1px solid var(--border)', background: 'var(--bg-elevated)', color: 'var(--fg-secondary)',
            }}>{loading ? '刷新中...' : '刷新'}</button>
            <button onClick={onClose} style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--fg-muted)',
            }}><X size={18} /></button>
          </div>
        </div>

        {/* 列表 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px' }}>
          {loading && items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--fg-tertiary)' }}>加载中...</div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--fg-tertiary)' }}>暂无记忆数据</div>
          ) : (
            items.map(m => (
              <div key={m.id} style={{
                padding: '12px 0', borderBottom: '1px solid var(--border-subtle)',
                background: selected.has(m.id) ? 'var(--accent-subtle)' : 'transparent',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggleSelect(m.id)} />
                  <span style={{
                    fontSize: 10, padding: '1px 8px', borderRadius: 8,
                    background: `${color}20`, color: color, fontWeight: 600,
                  }}>{m.memoryType}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, flex: 1 }}>{m.title || '(无标题)'}</span>
                  <span style={{ fontSize: 10, color: 'var(--fg-tertiary)' }}>{m.customerName || '—'}</span>
                  <span style={{ fontSize: 10, color: 'var(--fg-tertiary)' }}>{SOURCE_KIND_LABELS[m.sourceKind || ''] || m.sourceKind}</span>
                  <button onClick={() => handleDelete(m.id)} style={{
                    fontSize: 10, padding: '2px 8px', borderRadius: 4, cursor: 'pointer',
                    border: '1px solid #E74C3C30', background: 'transparent', color: '#E74C3C',
                  }}>删除</button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg-secondary)', lineHeight: 1.6, paddingLeft: 24 }}>
                  {m.summary || m.content?.slice(0, 150) || '(无内容)'}
                </div>
                {m.occurredAt && (
                  <div style={{ fontSize: 9, color: 'var(--fg-tertiary)', paddingLeft: 24, marginTop: 2 }}>
                    {new Date(m.occurredAt).toLocaleString('zh-CN')}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* 底部 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 20px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--fg-tertiary)',
        }}>
          <span>显示最新 {items.length} 条 / 总计 {total} 条</span>
          {items.length > 0 && (
            <button onClick={() => selected.size === items.length ? setSelected(new Set()) : setSelected(new Set(items.map(m => m.id)))} style={{
              fontSize: 10, padding: '3px 10px', borderRadius: 4, cursor: 'pointer',
              border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg-muted)',
            }}>{selected.size === items.length ? '取消全选' : '全选'}</button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AIHubPage() {
  const cachedTypes = readCachedContextTypes();
  const [pools, setPools] = useState<MemoryPoolSummary | null>(() => readCachedPools());
  const [domains, setDomains] = useState<DomainMap>(() => cachedTypes.domains);
  const [memoryTypes, setMemoryTypes] = useState<MemoryTypeDef[]>(() => cachedTypes.types);
  const [audit, setAudit] = useState<MemoryAuditHealth | null>(() => readCachedAudit());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [dataStale, setDataStale] = useState(false);

  // ─── AI 配置状态 ──────────────────────────
  const [aiConfig, setAiConfig] = useState<AIConfig | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://api.deepseek.com/v1');
  const [model, setModel] = useState('deepseek-chat');
  const [providerLabel, setProviderLabel] = useState('DeepSeek');
  const [testResult, setTestResult] = useState<{ success: boolean; latency?: number; model?: string; response?: string; error?: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [domainModal, setDomainModal] = useState<{ key: string; label: string; color: string } | null>(null);
  const [auditModal, setAuditModal] = useState<MemoryAuditKind | null>(null);
  const [saving, setSaving] = useState(false);

  // ─── 写入域状态 ──────────────────────────
  const [memoryText, setMemoryText] = useState('');
  const [memoryType, setMemoryType] = useState('learning');
  const [memorySaving, setMemorySaving] = useState(false);
  const [memorySaved, setMemorySaved] = useState(false);

  const MEMORY_WRITE_TYPES = [
    { value: 'learning', label: '经验学习', domain: '成长域', desc: '失败教训/成功经验' },
    { value: 'insight', label: '洞察', domain: '成长域', desc: 'AI总结的认知推断' },
    { value: 'decision', label: '决策记录', domain: '销售域', desc: '关键决策/报价/方案选择' },
    { value: 'strategy', label: '销售策略', domain: '销售域', desc: '推进计划/谈判思路' },
    { value: 'system_memory', label: '系统记忆', domain: 'AI域', desc: 'AI行为准则/改进点' },
  ];

  async function handleWriteMemory() {
    if (!memoryText.trim()) return;
    setMemorySaving(true);
    try {
      await saveAIMemory({ memoryType, content: memoryText.trim() });
      setMemoryText('');
      setMemorySaved(true);
      setTimeout(() => setMemorySaved(false), 2000);
      // 刷新池数据
      await refreshOperationalData();
    } catch (e) { console.error(e); }
    finally { setMemorySaving(false); }
  }

  const PRESETS = [
    { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o' },
    { label: '自定义', baseUrl: '', model: '' },
  ];

  const OPENAI_MODELS = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'];

  const refreshOperationalData = useCallback(async () => {
    setLoadError(null);
    setDataStale(false);
    const [poolsResult, auditResult] = await Promise.allSettled([getContextPools(), getMemoryAudit()]);
    const errors: string[] = [];

    if (poolsResult.status === 'fulfilled') {
      setPools(poolsResult.value.data);
      localStorage.setItem('crm-aihub-pools', JSON.stringify(poolsResult.value.data));
    } else {
      errors.push(getErrorMessage(poolsResult.reason));
    }

    if (auditResult.status === 'fulfilled') {
      setAudit(auditResult.value.data);
      localStorage.setItem('crm-aihub-audit', JSON.stringify(auditResult.value.data));
    } else {
      errors.push(getErrorMessage(auditResult.reason));
    }

    if (errors.length > 0) {
      setLoadError(errors.join('；'));
      setDataStale(Boolean(pools || audit));
      throw new Error(errors.join('; '));
    }
  }, [audit, pools]);

  const loadHubData = useCallback(async () => {
    setLoadError(null);
    setConfigError(null);
    setDataStale(false);
    const [poolsResult, typesResult, configResult, auditResult] = await Promise.allSettled([
      getContextPools(),
      getContextTypes(),
      getAIConfig(),
      getMemoryAudit(),
    ]);
    const errors: string[] = [];

    if (poolsResult.status === 'fulfilled') {
      setPools(poolsResult.value.data);
      localStorage.setItem('crm-aihub-pools', JSON.stringify(poolsResult.value.data));
    } else {
      errors.push(getErrorMessage(poolsResult.reason));
    }

    if (typesResult.status === 'fulfilled') {
      setDomains(typesResult.value.data.domains);
      setMemoryTypes(typesResult.value.data.types);
      localStorage.setItem('crm-aihub-types', JSON.stringify(typesResult.value.data));
    } else {
      errors.push(getErrorMessage(typesResult.reason));
    }

    if (configResult.status === 'fulfilled') {
      setAiConfig(configResult.value.data);
      setBaseUrl(configResult.value.data.baseUrl);
      setModel(configResult.value.data.model);
      setProviderLabel(configResult.value.data.provider || 'DeepSeek');
    } else {
      setConfigError(getErrorMessage(configResult.reason));
    }

    if (auditResult.status === 'fulfilled') {
      setAudit(auditResult.value.data);
      localStorage.setItem('crm-aihub-audit', JSON.stringify(auditResult.value.data));
    } else {
      errors.push(getErrorMessage(auditResult.reason));
    }

    if (errors.length > 0) {
      const errorMessage = errors.join('；');
      console.error('AIHub load error:', errorMessage);
      setLoadError(errorMessage);
      setDataStale(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadHubData();
    });
    return () => { active = false; };
  }, [loadHubData]);

  async function handleSaveConfig() {
    // 已存 Key 时允许只更新模型
    if (!apiKey.trim() && !aiConfig?.hasApiKey) return;
    setSaving(true);
    try {
      await saveAIConfig({ provider: providerLabel, apiKey: apiKey.trim(), baseUrl, model });
      const configRes = await getAIConfig();
      setAiConfig(configRes.data);
      setApiKey(''); // 清空输入框
    } catch (e: unknown) {
      alert('保存失败: ' + getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testAIConnection();
      setTestResult(result);
    } catch (e: unknown) {
      setTestResult({ success: false, error: getErrorMessage(e) });
    } finally {
      setTesting(false);
    }
  }

  function handlePreset(p: typeof PRESETS[number]) {
    setProviderLabel(p.label);
    setBaseUrl(p.baseUrl);
    setModel(p.model);
  }

  if (loading && !pools && Object.keys(domains).length === 0) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 80, color: 'var(--fg-tertiary)' }}>
      <Loader2 size={20} className="animate-spin" />
    </div>
  );

  const domainList = Object.entries(domains);
  const auditMetrics: { label: string; value: number | string; kind?: MemoryAuditKind; tone: string }[] = [
    { label: '活跃记忆', value: audit ? audit.totalMemories : '—', tone: 'var(--accent)' },
    { label: '未关联客户', value: audit ? audit.unlinkedCustomerMemories : '—', kind: 'unlinked_customer', tone: '#d35400' },
    { label: '低可信', value: audit ? audit.lowConfidence : '—', kind: 'low_confidence', tone: '#c0392b' },
    { label: '非法类型', value: audit ? audit.invalidTypes : '—', kind: 'invalid_type', tone: '#8e44ad' },
    { label: '待审核', value: audit ? audit.pendingReview : '—', kind: 'pending_review', tone: '#2980b9' },
    { label: '缺来源', value: audit ? audit.missingSourceEvidence : '—', kind: 'missing_source', tone: '#7f8c8d' },
  ];

  const aiStatusUnavailable = Boolean(loadError);
  const aiConfigUnavailable = Boolean(configError);
  const aiStatusLabel = aiStatusUnavailable
    ? 'AI 状态不可用'
    : aiConfigUnavailable
      ? 'AI 配置不可用'
      : aiConfig?.hasApiKey ? 'AI 可用' : 'AI 未配置';
  const aiModelLabel = aiConfigUnavailable ? '配置读取失败' : aiConfig?.model || '未选择模型';
  const visibleError = loadError || (configError ? `AI 配置读取失败: ${configError}` : null);

  return (
    <div style={{ width: '100%', maxWidth: 960, minWidth: 0, boxSizing: 'border-box', padding: 24, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Brain size={24} style={{ color: 'var(--accent)' }} />
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>AI 中枢</h1>
      </div>
      <p style={{ fontSize: 13, color: 'var(--fg-tertiary)', marginTop: 4 }}>
        销售 AI 控制台
      </p>
      <LoadError
        error={visibleError}
        onRetry={() => {
          setLoading(true);
          setLoadError(null);
          void loadHubData();
        }}
        compact={!!pools || domainList.length > 0}
      />

      <div style={{ marginTop: 18, minWidth: 0, padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ width: 9, height: 9, borderRadius: '50%', flexShrink: 0, background: aiStatusUnavailable || aiConfigUnavailable ? 'var(--status-danger)' : aiConfig?.hasApiKey ? 'var(--status-success)' : 'var(--status-warning)' }} />
        <strong style={{ fontSize: 13 }}>{aiStatusLabel}</strong>
        <span style={{ fontSize: 12, color: 'var(--fg-muted)', minWidth: 0, overflowWrap: 'anywhere' }}>{aiModelLabel}</span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--fg-muted)' }}>{dataStale ? '数据可能已过期 · ' : ''}已纠正 {audit ? audit.corrected : '—'} 条</span>
        <Button variant="ghost" size="sm" onClick={() => { void refreshOperationalData().catch(() => undefined) }} title="刷新控制台"><RefreshCw size={14} /></Button>
      </div>

      <div style={{ marginTop: 12, minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(132px, 100%), 1fr))', gap: 8 }}>
        {auditMetrics.map(metric => (
          <button
            key={metric.label}
            type="button"
            disabled={!metric.kind}
            onClick={() => metric.kind && setAuditModal(metric.kind)}
            style={{
               minHeight: 72,
               minWidth: 0,
              padding: '10px 12px',
              textAlign: 'left',
              border: '1px solid var(--border)',
              borderRadius: 6,
              background: 'var(--bg-elevated)',
              cursor: metric.kind ? 'pointer' : 'default',
              color: 'var(--fg)',
            }}
          >
            <div style={{ fontSize: 22, fontWeight: 700, color: metric.tone }}>{metric.value}</div>
            <div style={{ marginTop: 2, fontSize: 11, color: 'var(--fg-muted)' }}>{metric.label}</div>
          </button>
        ))}
      </div>

      {/* ── 写入域（决策日志入口） ── */}
      <div style={{ marginTop: 12, minWidth: 0, padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--bg-elevated)', display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) repeat(3, minmax(0, 1fr))', gap: 10, alignItems: 'center' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--fg)' }}>近 {audit?.feedback?.windowDays || 7} 天反馈</div>
          <div style={{ marginTop: 2, fontSize: 11, color: 'var(--fg-muted)' }}>AI 建议质量</div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#2563eb' }}>{audit ? audit.feedback.total : '—'}</div>
          <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>总反馈</div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#15803d' }}>采纳 {audit ? (audit.feedback.accepted ?? audit.feedback.positive) : '—'}</div>
          <div style={{ marginTop: 4, fontSize: 12, fontWeight: 700, color: '#b91c1c' }}>拒绝 {audit ? (audit.feedback.rejected ?? audit.feedback.negative) : '—'}</div>
        </div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, color: audit?.feedback?.adoptionRate == null ? 'var(--fg-muted)' : '#7c3aed' }}>
          {audit == null ? '—' : audit.feedback.adoptionRate == null ? '暂无数据' : `${audit.feedback.adoptionRate}%`}
          </div>
          <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>采纳率</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20, minWidth: 0, padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Edit3 size={16} style={{ color: 'var(--accent)' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>写入记忆域</span>
          <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>感悟 → 成长域 · 决策 → 销售域 · AI准则 → AI域</span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <select value={memoryType} onChange={e => setMemoryType(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--fg-primary)', minWidth: 120 }}>
            {MEMORY_WRITE_TYPES.map(t => <option key={t.value} value={t.value}>[{t.domain}] {t.label} — {t.desc}</option>)}
          </select>
          <input
            value={memoryText}
            onChange={e => setMemoryText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleWriteMemory(); } }}
            placeholder="写下你的经验感悟、决策思考、或者告诉AI下次怎么改进..."
            className="search-input" style={{ flex: 1, minWidth: 200, boxSizing: 'border-box' }}
          />
          <Button variant="default" size="sm" onClick={handleWriteMemory} disabled={memorySaving || !memoryText.trim()}>
            {memorySaving ? <Loader2 size={14} className="animate-spin" /> : memorySaved ? <CheckSquare size={14} /> : <Plus size={14} />}
            {memorySaving ? '保存中' : memorySaved ? '已保存' : '写入'}
          </Button>
        </div>
      </div>

      {/* ── AI 接入设置 ── */}
      <details style={{ marginTop: 24 }}>
        <summary style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: 'var(--fg-secondary)' }}>
          <ZapIcon size={16} style={{ color: 'var(--status-warning)' }} />
          AI 接入配置
        </summary>
        <div className="card" style={{ padding: 20 }}>
          {/* 预设选择 */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 6 }}>API 提供商</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {PRESETS.map((p) => (
                <button key={p.label} onClick={() => handlePreset(p)} style={{
                  padding: '6px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                  border: `1px solid ${providerLabel === p.label ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  background: providerLabel === p.label ? 'var(--alpha-teal-06)' : 'var(--bg-surface)',
                  color: providerLabel === p.label ? 'var(--accent)' : 'var(--fg-secondary)',
                }}>{p.label}</button>
              ))}
            </div>
          </div>

          {/* 模型选择 — DeepSeek 预置 */}
          {providerLabel === 'DeepSeek' && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }}>模型</label>
              <select value={model} onChange={(e) => setModel(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--fg-primary)', boxSizing: 'border-box' }}>
                <option value="deepseek-chat">deepseek-chat (最新通用对话)</option>
                <option value="deepseek-reasoner">deepseek-reasoner (R1 深度推理)</option>
              </select>
            </div>
          )}

          {/* 模型选择 — OpenAI 预置 */}
          {providerLabel === 'OpenAI' && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }}>模型</label>
              <select value={model} onChange={(e) => setModel(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--fg-primary)', boxSizing: 'border-box' }}>
                {OPENAI_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          )}

          {/* Base URL + Model — 自定义 */}
          {providerLabel === '自定义' && (
            <>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }}>Base URL</label>
                <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.xxx.com/v1"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--fg-primary)', boxSizing: 'border-box' }} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }}>Model</label>
                <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, fontSize: 13, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', color: 'var(--fg-primary)', boxSizing: 'border-box' }} />
              </div>
            </>
          )}

          {/* API Key */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }}>
              API Key {aiConfig?.hasApiKey && <span style={{ color: 'var(--status-success)' }}>(已保存: {aiConfig.apiKeyMasked})</span>}
            </label>
            <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
              placeholder={aiConfig?.hasApiKey ? '留空则使用已保存的 Key' : '请输入 API Key'}
              className="search-input" style={{ width: '100%', boxSizing: 'border-box' }} />
          </div>

          {/* 当前运行状态 */}
          {aiConfig?.hasApiKey && (
            <div style={{
              marginBottom: 14, padding: '10px 14px', borderRadius: 8,
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              display: 'flex', flexWrap: 'wrap', gap: 20, fontSize: 12,
            }}>
              <div>
                <span style={{ color: 'var(--fg-tertiary)' }}>当前模型：</span>
                <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{aiConfig.model}</span>
              </div>
              <div>
                <span style={{ color: 'var(--fg-tertiary)' }}>调用次数：</span>
                <span style={{ fontWeight: 600 }}>{aiConfig.usage?.calls || 0}</span>
              </div>
              <div>
                <span style={{ color: 'var(--fg-tertiary)' }}>Token 用量：</span>
                <span style={{ fontWeight: 600 }}>{((aiConfig.usage?.totalTokens || 0) / 1000).toFixed(1)}K</span>
              </div>
            </div>
          )}

          {/* 按钮行 */}
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="default" size="sm" onClick={handleSaveConfig} disabled={saving || (!apiKey.trim() && !aiConfig?.hasApiKey)}>
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
              {saving ? '保存中...' : '保存配置'}
            </Button>
            <Button variant="outline" size="sm" onClick={handleTestConnection} disabled={testing || !aiConfig?.hasApiKey && !apiKey.trim()}>
              {testing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              {testing ? '测试中...' : '测试连接'}
            </Button>
          </div>

          {/* 测试结果 */}
          {testResult && (
            <div style={{
              marginTop: 12, padding: 12, borderRadius: 8,
              background: testResult.success ? '#27ae6010' : '#e74c3c10',
              border: `1px solid ${testResult.success ? '#27ae6040' : '#e74c3c40'}`,
            }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: testResult.success ? '#27AE60' : '#E74C3C' }}>
                {testResult.success ? '✅ 连接成功' : '❌ 连接失败'}
              </div>
              {testResult.success ? (
                <>
                  <div style={{ fontSize: 12, color: 'var(--fg-secondary)', marginTop: 4 }}>模型: {testResult.model}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-secondary)' }}>延迟: {testResult.latency}ms</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 4, fontStyle: 'italic' }}>
                    "{testResult.response}"
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--fg-secondary)', marginTop: 4 }}>{testResult.error}</div>
              )}
            </div>
          )}
        </div>
      </details>

      {/* ── 四域记忆池 ── */}
      <div style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Database size={16} style={{ color: 'var(--accent)' }} />
          四域记忆池
        </h2>
        <div style={{ minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(200px, 100%), 1fr))', gap: 10 }}>
          {domainList.map(([key, domain]) => {
            const poolInfo = pools?.[key];
            return (
              <div key={key} onClick={() => setDomainModal({ key, label: domain.label, color: DOMAIN_COLORS[key] || '#666' })} style={{
                minWidth: 0, padding: 16, borderRadius: 'var(--radius-md)', cursor: 'pointer',
                background: `linear-gradient(135deg, ${DOMAIN_COLORS[key] || '#666'}15, var(--bg-elevated))`,
                border: `1px solid ${DOMAIN_COLORS[key] || '#666'}30`,
                transition: 'transform 0.15s, box-shadow 0.15s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.transform = ''; (e.currentTarget as HTMLDivElement).style.boxShadow = ''; }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ color: DOMAIN_COLORS[key] || '#666' }}>{DOMAIN_ICONS[key]}</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{domain.label}</span>
                  <span style={{
                    fontSize: 10, padding: '1px 6px', borderRadius: 10,
                    background: 'var(--bg-surface)', color: 'var(--fg-tertiary)',
                  }}>{domain.layer}</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg-tertiary)', marginBottom: 10 }}>
                  {domain.description || ''}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ fontSize: 28, fontWeight: 700, color: DOMAIN_COLORS[key] || '#666' }}>
                    {poolInfo?.count ?? '-'}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--fg-tertiary)' }}>条记忆</span>
                  <span style={{ fontSize: 10, color: DOMAIN_COLORS[key] || '#666', marginLeft: 'auto' }}>点击查看 ›</span>
                </div>
                <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {(domain.types || []).map((t) => (
                    <span key={t.value} style={{
                      fontSize: 10, padding: '2px 8px', borderRadius: 10,
                      background: 'var(--bg-surface)', color: 'var(--fg-secondary)',
                    }}>{t.label}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 域记忆池弹窗 ── */}
      {domainModal && (
        <DomainMemoryModal
          domainKey={domainModal.key}
          domainLabel={domainModal.label}
          color={domainModal.color}
          onClose={() => setDomainModal(null)}
        />
      )}
      {auditModal && (
        <MemoryAuditModal
          kind={auditModal}
          memoryTypes={memoryTypes}
          onClose={() => setAuditModal(null)}
          onChanged={refreshOperationalData}
        />
      )}
    </div>
  );
}

