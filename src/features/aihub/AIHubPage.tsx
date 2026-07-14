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
  Link2,
  Layers,
  Network,
  Zap as ZapIcon,
  Zap,
} from 'lucide-react'
import type { MemoryPoolSummary, MemoryTypeDef, AIConfig, MemoryPoolItem } from '@/lib/api'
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
} from '@/lib/api'
import { Button } from '@/components/ui/button'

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
                  }}>{m.memory_type}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, flex: 1 }}>{m.title || '(无标题)'}</span>
                  <span style={{ fontSize: 10, color: 'var(--fg-tertiary)' }}>{m.customerName || '—'}</span>
                  <span style={{ fontSize: 10, color: 'var(--fg-tertiary)' }}>{SOURCE_KIND_LABELS[m.source_kind] || m.source_kind}</span>
                  <button onClick={() => handleDelete(m.id)} style={{
                    fontSize: 10, padding: '2px 8px', borderRadius: 4, cursor: 'pointer',
                    border: '1px solid #E74C3C30', background: 'transparent', color: '#E74C3C',
                  }}>删除</button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg-secondary)', lineHeight: 1.6, paddingLeft: 24 }}>
                  {m.summary || m.content?.slice(0, 150) || '(无内容)'}
                </div>
                {m.occurred_at && (
                  <div style={{ fontSize: 9, color: 'var(--fg-tertiary)', paddingLeft: 24, marginTop: 2 }}>
                    {new Date(m.occurred_at).toLocaleString('zh-CN')}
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
  const [pools, setPools] = useState<MemoryPoolSummary | null>(() => readCachedPools());
  const [domains, setDomains] = useState<DomainMap>(() => readCachedContextTypes().domains);
  const [loading, setLoading] = useState(true);

  // ─── AI 配置状态 ──────────────────────────
  const [aiConfig, setAiConfig] = useState<AIConfig | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://api.deepseek.com/v1');
  const [model, setModel] = useState('deepseek-chat');
  const [providerLabel, setProviderLabel] = useState('DeepSeek');
  const [testResult, setTestResult] = useState<{ success: boolean; latency?: number; model?: string; response?: string; error?: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [domainModal, setDomainModal] = useState<{ key: string; label: string; color: string } | null>(null);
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
      const res = await getContextPools();
      setPools(res.data);
      localStorage.setItem('crm-aihub-pools', JSON.stringify(res.data));
    } catch (e) { console.error(e); }
    finally { setMemorySaving(false); }
  }

  const PRESETS = [
    { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o' },
    { label: '自定义', baseUrl: '', model: '' },
  ];

  const OPENAI_MODELS = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'];

  useEffect(() => {
    async function load() {
      try {
        const [poolsRes, typesRes, configRes] = await Promise.all([
          getContextPools(),
          getContextTypes(),
          getAIConfig().catch(() => null),
        ]);
        setPools(poolsRes.data);
        setDomains(typesRes.data.domains);
        localStorage.setItem('crm-aihub-pools', JSON.stringify(poolsRes.data));
        localStorage.setItem('crm-aihub-types', JSON.stringify(typesRes.data));
        if (configRes) {
          setAiConfig(configRes.data);
          setBaseUrl(configRes.data.baseUrl);
          setModel(configRes.data.model);
          setProviderLabel(configRes.data.provider || 'DeepSeek');
        }
      } catch (e) {
        console.error('AIHub load error:', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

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

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 80, color: 'var(--fg-tertiary)' }}>
      <Loader2 size={20} className="animate-spin" />
    </div>
  );

  const domainList = Object.entries(domains);

  return (
    <div style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Brain size={24} style={{ color: 'var(--accent)' }} />
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>AI 中枢</h1>
      </div>
      <p style={{ fontSize: 13, color: 'var(--fg-tertiary)', marginTop: 4 }}>
        四层记忆架构 · 七阶段演进路线 · AI 接入统一入口
      </p>

      {/* ── 写入域（决策日志入口） ── */}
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
      <div style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <ZapIcon size={16} style={{ color: 'var(--status-warning)' }} />
          AI 接入配置
        </h2>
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
            <Button variant="default" size="sm" onClick={handleSaveConfig} disabled={saving || !apiKey.trim()}>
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
      </div>

      {/* ── 演进路线 ── */}
      <div style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Layers size={16} style={{ color: 'var(--accent)' }} />
          七阶段演进路线
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
          {[
            { phase: 'Phase 1', label: 'Memory Router', status: '✅ 完成', desc: '智能关键词路由' },
            { phase: 'Phase 2', label: 'Insight Layer', status: '✅ 完成', desc: 'L3+L4 分层框架' },
            { phase: 'Phase 3', label: 'Customer Coach', status: '✅ 完成', desc: 'AI 销售教练' },
            { phase: 'Phase 4', label: 'Weekly AI', status: '🔧 框架预留', desc: '周报智能总结' },
            { phase: 'Phase 5', label: 'Strategy Center', status: '🔧 框架预留', desc: '战略规划中心' },
            { phase: 'Phase 6', label: 'AI Provider', status: '🔧 框架预留', desc: '统一 AI 接入' },
            { phase: 'Phase 7', label: 'Multi-Agent', status: '🔧 框架预留', desc: '多 Agent 协同' },
          ].map((p, i) => (
            <div key={i} style={{
              padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-secondary)' }}>{p.phase}</span>
                <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>{p.status}</span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{p.label}</div>
              <div style={{ fontSize: 11, color: 'var(--fg-tertiary)', marginTop: 2 }}>{p.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── 四域记忆池 ── */}
      <div style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Database size={16} style={{ color: 'var(--accent)' }} />
          四域记忆池
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
          {domainList.map(([key, domain]) => {
            const poolInfo = pools?.[key];
            return (
              <div key={key} onClick={() => setDomainModal({ key, label: domain.label, color: DOMAIN_COLORS[key] || '#666' })} style={{
                padding: 16, borderRadius: 'var(--radius-md)', cursor: 'pointer',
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

      {/* ── 四层架构图 ── */}
      <div style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Network size={16} style={{ color: 'var(--accent)' }} />
          四层记忆架构
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[
            { layer: 'L4', name: '战略层', desc: '战略规划、销售哲学（strategy_plan）', color: '#8E44AD', icon: '🏛️' },
            { layer: 'L3', name: '洞察层', desc: 'AI 推断认知：insight · coach · learning · market', color: '#E67E22', icon: '💡' },
            { layer: 'L2', name: '记忆层', desc: '客户域6类 + 销售域5类 = 长期结构化记忆', color: '#2980B9', icon: '🧠' },
            { layer: 'L1', name: '事实层', desc: '业务表原始数据（不可修改 · 系统事实）', color: '#009999', icon: '📊' },
          ].map((l) => (
            <div key={l.layer} style={{
              display: 'flex', alignItems: 'center', gap: 16,
              padding: 16, borderRadius: 'var(--radius-md)',
              background: `linear-gradient(135deg, ${l.color}10, var(--bg-elevated))`,
              border: `1px solid ${l.color}25`,
            }}>
              <div style={{ fontSize: 28 }}>{l.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 10,
                    background: l.color + '20', color: l.color, fontWeight: 600,
                  }}>{l.layer}</span>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>{l.name}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-tertiary)' }}>{l.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── 统一入口 ── */}
      <div style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Link2 size={16} style={{ color: 'var(--accent)' }} />
          AI 统一入口
        </h2>
        <div style={{
          padding: 16, borderRadius: 'var(--radius-md)',
          background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
          fontFamily: 'monospace', fontSize: 12, lineHeight: 1.8,
        }}>
          <div style={{ color: 'var(--fg-tertiary)', marginBottom: 6 }}># 未来所有AI能力统一走此接口</div>
          <div><span style={{ color: '#27AE60' }}>GET</span> /api/context/query?q=&lt;query&gt;&amp;customerId=&lt;id&gt;&amp;tags=&lt;tags&gt;</div>
          <div style={{ color: 'var(--fg-tertiary)', marginTop: 4 }}># 返回</div>
          <div>{'{'}</div>
          <div style={{ paddingLeft: 20 }}>
            <span style={{ color: '#E67E22' }}>facts</span>: L1 业务事实,</div>
          <div style={{ paddingLeft: 20 }}>
            <span style={{ color: '#2980B9' }}>memories</span>: L2 记忆 (Router → TopK),</div>
          <div style={{ paddingLeft: 20 }}>
            <span style={{ color: '#8E44AD' }}>insights</span>: L3 洞察,</div>
          <div style={{ paddingLeft: 20 }}>
            <span style={{ color: '#E74C3C' }}>strategy</span>: L4 战略</div>
          <div>{'}'}</div>
        </div>
      </div>

      {/* ── 设计原则 ── */}
      <div style={{ marginTop: 24, padding: 16, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>🚫 核心禁令</div>
        <div style={{ fontSize: 12, color: 'var(--fg-secondary)', lineHeight: 1.8 }}>
          · AI 不直接读取数据库 &nbsp;|&nbsp; · AI 不读取全部 Memory (prompt 爆炸)<br/>
          · 统一走 Context Layer &nbsp;|&nbsp; · Memory Router 命中池 TopK 检索<br/>
          · 向量数据库待 100+客户/5000+记忆后接入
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
    </div>
  );
}

