import { useState } from 'react'
import { AlertTriangle, ArrowUpCircle, CheckSquare, Loader2, Megaphone, Network, RefreshCw, Shield, Swords, Target, ThumbsDown, ThumbsUp } from 'lucide-react'
import { generateCoachAdvice, submitCoachFeedback } from '@/lib/api'

type CoachObjectItem = {
  level?: string
  scenario?: string
  competitor?: string
  risk?: string
  text?: string
  action?: string
  reason?: string
  strategy?: string
}

type CoachItem = string | CoachObjectItem
type CoachCategoryData = { title: string; content: CoachItem[]; sources?: string[] }

// ─── 数据源依据标签组件 ──────────────────────────
function SourceBadges({ sources, color }: { sources: string[]; color: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
      <button onClick={() => setOpen(!open)} style={{
        fontSize: 10, color: 'var(--fg-tertiary)', cursor: 'pointer', background: 'none', border: 'none',
        padding: 0, display: 'flex', alignItems: 'center', gap: 4,
      }}>
        <Network size={11} />
        生成依据（{sources.length}项）{open ? ' ▲' : ' ▼'}
      </button>
      {open && (
        <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {sources.map(s => (
            <span key={s} style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 10,
              background: `${color}15`, color: color, border: `1px solid ${color}30`,
            }}>{s}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════ PAGE 6: AI COACH ═════════════════════ */
export function CoachPage() {
  // ─── AI 教练状态 ──────────────────────────
  const [coachData, setCoachData] = useState<Record<string, CoachCategoryData> | null>(() => {
    try {
      const cached = localStorage.getItem('crm-coach-cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [coaching, setCoaching] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coachTime, setCoachTime] = useState<string | null>(() => {
    try {
      return localStorage.getItem('crm-coach-time');
    } catch {
      return null;
    }
  });

  // ─── 反馈状态 ──────────────────────────
  type FeedbackVal = { dir: 'up' | 'down'; note?: string } | 'pending_up' | 'pending_down';
  const [feedbackState, setFeedbackState] = useState<Record<string, FeedbackVal>>(() => {
    try {
      const cached = localStorage.getItem('crm-coach-feedback');
      return cached ? JSON.parse(cached) : {};
    } catch { return {}; }
  });
  const [feedbackText, setFeedbackText] = useState('');

  // 持久化反馈状态（仅保存已提交的，pending不存）
  const persistFeedback = (state: Record<string, FeedbackVal>) => {
    const committed: Record<string, FeedbackVal> = {};
    Object.entries(state).forEach(([k, v]) => {
      if (v && typeof v === 'object') committed[k] = v;
    });
    localStorage.setItem('crm-coach-feedback', JSON.stringify(committed));
  };

  // 快捷标签
  const QUICK_TAGS_UP = ['很实用', '已采纳', '有启发', '精准'];
  const QUICK_TAGS_DOWN = ['不适用', '已做过', '太笼统', '方向错误'];

  // 点击👍👎：展开原因输入，不提交
  const handleFeedbackClick = (catKey: string, idx: number, rating: number) => {
    const key = `${catKey}_${idx}`;
    setFeedbackState(prev => ({ ...prev, [key]: rating >= 4 ? 'pending_up' : 'pending_down' }));
    setFeedbackText('');
  };

  // 提交反馈（含原因）
  const handleFeedbackSubmit = async (catKey: string, idx: number) => {
    const key = `${catKey}_${idx}`;
    const pending = feedbackState[key];
    const rating = pending === 'pending_up' ? 5 : 2;
    const dir = rating >= 4 ? 'up' : 'down';
    const note = feedbackText.trim();
    const newVal: FeedbackVal = { dir, note: note || undefined };
    setFeedbackState(prev => {
      const next = { ...prev, [key]: newVal };
      persistFeedback(next);
      return next;
    });
    setFeedbackText('');
    // 传递原始建议内容，用于去重
    const item = coachData?.[catKey]?.content?.[idx];
    const itemText = item ? (typeof item === 'string' ? item : JSON.stringify(item)) : '';
    try {
      await submitCoachFeedback({
        category: catKey,
        itemIndex: idx,
        rating,
        note: note || undefined,
        coachContext: JSON.stringify({ category: catKey, originalItem: itemText }),
      });
    } catch (e) { console.error('Feedback error:', e); }
  };

  // 跳过原因直接提交
  const handleFeedbackSkip = async (catKey: string, idx: number) => {
    const key = `${catKey}_${idx}`;
    const pending = feedbackState[key];
    const rating = pending === 'pending_up' ? 5 : 2;
    const dir = rating >= 4 ? 'up' : 'down';
    const newVal: FeedbackVal = { dir };
    setFeedbackState(prev => {
      const next = { ...prev, [key]: newVal };
      persistFeedback(next);
      return next;
    });
    setFeedbackText('');
    const item = coachData?.[catKey]?.content?.[idx];
    const itemText = item ? (typeof item === 'string' ? item : JSON.stringify(item)) : '';
    try {
      await submitCoachFeedback({
        category: catKey, itemIndex: idx, rating, note: undefined,
        coachContext: JSON.stringify({ category: catKey, originalItem: itemText }),
      });
    } catch (e) { console.error('Feedback error:', e); }
  };

  const CATEGORIES = [
    { key: 'suggestions', label: '📋 当前建议', icon: <Target size={18} />, color: '#009999' },
    { key: 'scripts', label: '🎯 话术训练', icon: <Megaphone size={18} />, color: '#27AE60' },
    { key: 'objections', label: '🛡️ 拒绝应对', icon: <Shield size={18} />, color: '#E74C3C' },
    { key: 'upward', label: '📈 向上管理', icon: <ArrowUpCircle size={18} />, color: '#2980B9' },
    { key: 'competitor', label: '⚔️ 竞品对抗', icon: <Swords size={18} />, color: '#E67E22' },
    { key: 'risks', label: '⚠️ 风险预警', icon: <AlertTriangle size={18} />, color: '#F39C12' },
    { key: 'checklist', label: '✅ 拜访检查', icon: <CheckSquare size={18} />, color: '#8E44AD' },
  ];

  async function handleGenerate() {
    setCoaching(true);
    setCoachError(null);
    try {
      const res = await generateCoachAdvice();
      setCoachData(res.data);
      localStorage.setItem('crm-coach-cache', JSON.stringify(res.data));
      const now = new Date().toLocaleString('zh-CN');
      localStorage.setItem('crm-coach-time', now);
      setCoachTime(now);
      // 刷新时清空反馈状态（新一轮建议）
      setFeedbackState({});
      localStorage.removeItem('crm-coach-feedback');
    } catch (e: unknown) {
      setCoachError(e instanceof Error ? e.message : '生成失败');
      setCoachData(null);
    } finally {
      setCoaching(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">AI 教练</h1>
            <p className="page-subtitle">基于真实CRM数据的AI销售教练 · 点击刷新获取最新建议</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {coachTime && <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>上次刷新: {coachTime}</span>}
            <button onClick={handleGenerate} disabled={coaching} style={{
            padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
            background: coaching ? 'var(--bg-surface)' : 'linear-gradient(135deg, #009999, #8E44AD)',
            color: coaching ? 'var(--fg-tertiary)' : '#fff', border: 'none',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            {coaching ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            {coaching ? 'AI 分析中...' : '刷新教练建议'}
          </button>
          </div>
        </div>
      </div>

      <div className="page-body">
        {/* ── 卡片网格 ── */}
        {coachData ? (
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16,
          }}>
            {CATEGORIES.map(cat => {
              const data = coachData[cat.key];
              if (!data || !data.content || data.content.length === 0) return null;
              return (
                <div key={cat.key} className="card" style={{ padding: 20, borderColor: `${cat.color}30` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, color: cat.color }}>
                    {cat.icon}
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{data.title}</span>
                  </div>
                  {data.content.map((item, i: number) => (
                    <div key={i} style={{
                      padding: '10px 12px', marginBottom: 8, borderRadius: 8,
                      background: `${cat.color}08`, border: `1px solid ${cat.color}15`,
                      fontSize: 12, lineHeight: 1.7,
                    }}>
                      {/* 不同格式渲染 */}
                      {typeof item !== 'string' && (
                        <>
                          {item.level && (
                            <span style={{
                              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                              marginRight: 6,
                              background: item.level === '轻度' ? '#27ae6020' : item.level === '中度' ? '#f39c1220' : '#e74c3c20',
                              color: item.level === '轻度' ? '#27AE60' : item.level === '中度' ? '#F39C12' : '#E74C3C',
                            }}>{item.level}</span>
                          )}
                          {item.scenario && <div style={{ fontWeight: 600, fontSize: 11, color: 'var(--fg-tertiary)', marginBottom: 3 }}>{item.scenario}</div>}
                          {item.competitor && <div style={{ fontWeight: 600, fontSize: 11, color: cat.color, marginBottom: 3 }}>{item.competitor}</div>}
                          {item.risk && <div style={{ fontWeight: 600, fontSize: 11, color: '#E74C3C', marginBottom: 3 }}>{item.risk}</div>}
                          {item.text && <div>{item.text}</div>}
                          {item.action && !item.text && <div style={{ fontWeight: 600 }}>{item.action}</div>}
                          {item.reason && <div style={{ fontSize: 11, color: 'var(--fg-tertiary)', marginTop: 2 }}>{item.reason}</div>}
                          {item.strategy && <div>{item.strategy}</div>}
                        </>
                      )}
                      {typeof item === 'string' && <div>{item}</div>}
                      {/* ── 反馈区域 ── */}
                      <div style={{ marginTop: 8 }}>
                        {(() => {
                          const fKey = `${cat.key}_${i}`;
                          const st = feedbackState[fKey];
                          // 已提交：显示结果+原因
                          if (st && typeof st === 'object') {
                            return (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end', fontSize: 10 }}>
                                <span style={{ color: st.dir === 'up' ? '#27AE60' : '#E74C3C' }}>
                                  {st.dir === 'up' ? '✓ 已采纳' : '✗ 已标记'}
                                </span>
                                {st.note && (
                                  <span style={{ color: 'var(--fg-tertiary)', fontStyle: 'italic', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    「{st.note}」
                                  </span>
                                )}
                              </div>
                            );
                          }
                          // 待提交：展开原因输入
                          if (st === 'pending_up' || st === 'pending_down') {
                            const isUp = st === 'pending_up';
                            const tags = isUp ? QUICK_TAGS_UP : QUICK_TAGS_DOWN;
                            return (
                              <div style={{ borderTop: `1px solid ${cat.color}15`, paddingTop: 8, marginTop: 6 }}>
                                <div style={{ fontSize: 10, color: 'var(--fg-tertiary)', marginBottom: 4 }}>
                                  {isUp ? '觉得好在哪？（可选）' : '为什么不适用？（可选）'}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                                  {tags.map(tag => (
                                    <button key={tag} onClick={() => setFeedbackText(tag)}
                                      style={{
                                        fontSize: 10, padding: '2px 8px', borderRadius: 10, cursor: 'pointer',
                                        border: `1px solid ${feedbackText === tag ? cat.color : 'var(--border)'}`,
                                        background: feedbackText === tag ? `${cat.color}15` : 'transparent',
                                        color: feedbackText === tag ? cat.color : 'var(--fg-muted)',
                                      }}>{tag}</button>
                                  ))}
                                </div>
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  <input
                                    value={feedbackText}
                                    onChange={e => setFeedbackText(e.target.value)}
                                    placeholder="或输入具体原因..."
                                    onKeyDown={e => { if (e.key === 'Enter') handleFeedbackSubmit(cat.key, i); }}
                                    style={{
                                      flex: 1, fontSize: 11, padding: '4px 8px', borderRadius: 6,
                                      border: '1px solid var(--border)', background: 'var(--bg-base)',
                                      color: 'var(--fg)', outline: 'none', minWidth: 0,
                                    }}
                                  />
                                  <button onClick={() => handleFeedbackSubmit(cat.key, i)}
                                    style={{
                                      fontSize: 10, padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
                                      border: 'none', fontWeight: 600,
                                      background: isUp ? '#27AE60' : '#E74C3C', color: '#fff',
                                    }}>提交</button>
                                  <button onClick={() => handleFeedbackSkip(cat.key, i)}
                                    style={{
                                      fontSize: 10, padding: '4px 8px', borderRadius: 6, cursor: 'pointer',
                                      border: '1px solid var(--border)', background: 'transparent',
                                      color: 'var(--fg-muted)',
                                    }}>跳过</button>
                                </div>
                              </div>
                            );
                          }
                          // 初始：显示👍👎
                          return (
                            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                              <button onClick={() => handleFeedbackClick(cat.key, i, 5)} title="有帮助"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--fg-muted)', opacity: 0.5 }}>
                                <ThumbsUp size={13} />
                              </button>
                              <button onClick={() => handleFeedbackClick(cat.key, i, 2)} title="不适用"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--fg-muted)', opacity: 0.5 }}>
                                <ThumbsDown size={13} />
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  ))}
                  {/* ── 数据源依据折叠区 ── */}
                  {data.sources && data.sources.length > 0 && (
                    <SourceBadges sources={data.sources} color={cat.color} />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--fg-tertiary)' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>🤖</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>AI 教练就绪</div>
            <div style={{ fontSize: 13 }}>点击右上角「刷新教练建议」获取基于当前CRM数据的AI销售建议</div>
            {coachError && <div style={{ marginTop: 12, fontSize: 12, color: '#E74C3C' }}>{coachError}</div>}
          </div>
        )}
      </div>
    </>
  );
}
