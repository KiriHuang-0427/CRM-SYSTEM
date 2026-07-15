import { useState, useEffect, useCallback, useRef, type CSSProperties } from 'react'
import {
  ChevronDown, ChevronRight, Brain, Plus, Trash2, Loader2,
} from 'lucide-react'
import * as api from '@/lib/api'
import {
  saveAIMemory, createCustomer,
  generateWeeklyReflection, concludeWeeklyReflection, confirmWeeklyReflection, getConfirmedWeeklyReflection, extractWeeklySuggestions,
} from '@/lib/api'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/common/AppStates'

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError'
}

// ─── 标准页面接口（预留 AI 角色调度） ───────────────────────
interface PageProps {
  onAgentInvoke?: (agent: string, context: unknown) => Promise<unknown>;
}

type WeeklyPageProps = PageProps & {
  className?: string;
  style?: CSSProperties;
  'data-qoder-id'?: string;
  'data-qoder-source'?: string;
}

export function WeeklyPage(qoderProps: WeeklyPageProps) {
  const [openWeek, setOpenWeek] = useState<string>('')
  const [reports, setReports] = useState<api.WeeklyReport[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [newActionText, setNewActionText] = useState('')
  const [newActionWeek, setNewActionWeek] = useState('')
  const [newFocusText, setNewFocusText] = useState('')
  const [newFocusWeek, setNewFocusWeek] = useState('')
  const [dailyNotes, setDailyNotes] = useState<Record<string, string>>({})

  // ─── AI 总结状态 ──────────────────────────
  const [aiSummary, setAiSummary] = useState<{ highlights: string[]; completion: string; suggestions: string[] } | null>(null);
  const [summaryWeek, setSummaryWeek] = useState<string | null>(null);

  // ─── AI 反思对话状态 ──────────────────────────
  const [reflectionMessages, setReflectionMessages] = useState<{ role: 'ai' | 'user'; content: string }[]>([]);
  const [reflectionLoading, setReflectionLoading] = useState(false);
  const [reflectionInput, setReflectionInput] = useState('');
  const [reflectionActive, setReflectionActive] = useState(false);
  const [reflectionConclusion, setReflectionConclusion] = useState<api.WeeklyReflectionResult | null>(null);
  const [reflectionPhase, setReflectionPhase] = useState<api.ReflectionPhase>('divergent_scan');
  const [reflectionConfirming, setReflectionConfirming] = useState(false);

  // ─── 新客户创建状态 ──────────────────────────
  const [createdCustomers, setCreatedCustomers] = useState<Set<string>>(new Set());
  const [creatingCustomer, setCreatingCustomer] = useState<string | null>(null);

  // ─── 反思对话 localStorage 持久化 ──────────────────────
  const reflectionWeekIdRef = useRef<string | null>(null);
  const saveReflectionToLS = useCallback((weekId: string | null, msgs: typeof reflectionMessages, conc: typeof reflectionConclusion, created: Set<string>) => {
    if (!weekId) return;
    localStorage.setItem(`crm-reflect-${weekId}`, JSON.stringify({ messages: msgs, conclusion: conc, createdCustomers: [...created], savedAt: Date.now() }));
  }, []);
  const loadReflectionFromLS = useCallback((weekId: string) => {
    try {
      const raw = localStorage.getItem(`crm-reflect-${weekId}`);
      if (raw) return JSON.parse(raw) as { messages: typeof reflectionMessages; conclusion: typeof reflectionConclusion; createdCustomers?: string[]; savedAt: number };
    } catch (error) { console.warn('Weekly cache read failed:', error) }
    return null;
  }, []);
  // 自动保存到 localStorage
  useEffect(() => {
    const weekId = reflectionWeekIdRef.current;
    if (weekId && reflectionMessages.length > 0) {
      saveReflectionToLS(weekId, reflectionMessages, reflectionConclusion, createdCustomers);
    }
  }, [reflectionMessages, reflectionConclusion, createdCustomers, saveReflectionToLS]);

  // ─── 未完成行动自动滚动 ──────────────────────────
  const [carryOverItems, setCarryOverItems] = useState<{ id: number; text: string; selected: boolean }[]>([]);
  const [carryOverDismissed, setCarryOverDismissed] = useState(false);
  const [carryOverSelectMode, setCarryOverSelectMode] = useState(false);
  const [carryOverLoading, setCarryOverLoading] = useState(false);

  // ─── 每日记录智能提取 ──────────────────────────
  const [extractedSuggestions, setExtractedSuggestions] = useState<Record<string, { focuses: string[]; actions: string[] }>>({});
  const [extractLoading, setExtractLoading] = useState<Record<string, boolean>>({});
  const noteTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const extractTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const noteControllersRef = useRef<Record<string, AbortController>>({});
  const extractControllersRef = useRef<Record<string, AbortController>>({});
  const noteRequestsRef = useRef<Record<string, Promise<void>>>({});
  const noteVersionsRef = useRef<Record<string, number>>({});
  const extractVersionsRef = useRef<Record<string, number>>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      Object.values(noteTimersRef.current).forEach(clearTimeout);
      Object.values(extractTimersRef.current).forEach(clearTimeout);
      Object.values(noteControllersRef.current).forEach(controller => controller.abort());
      Object.values(extractControllersRef.current).forEach(controller => controller.abort());
      noteTimersRef.current = {};
      extractTimersRef.current = {};
      noteControllersRef.current = {};
      extractControllersRef.current = {};
      noteRequestsRef.current = {};
    };
  }, []);

  // ─── 反馈闭环状态 ──────────────────────────
  const [feedbackStepIdx, setFeedbackStepIdx] = useState<number | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSaving, setFeedbackSaving] = useState(false);

  const handleSubmitFeedback = async (step: { domain: string; target: string; type: string; title: string; content: string }) => {
    if (!feedbackText.trim()) return;
    setFeedbackSaving(true);
    try {
      const feedbackContent = `用户对AI写入的反馈：\n原始写入：[${step.domain === 'sales' ? '销售域' : '成长域'}] ${step.target} - ${step.title}\n用户纠正：${feedbackText.trim()}`;
      await saveAIMemory({
        memoryType: 'insight',
        title: `域写入反馈 - ${step.target}`,
        content: feedbackContent,
        importance: 5,
      });
      setFeedbackStepIdx(null);
      setFeedbackText('');
    } catch (err) {
      console.error('Failed to save feedback:', err);
    } finally {
      setFeedbackSaving(false);
    }
  };

  const DAYS = [
    { key: 'mon', label: '周一' },
    { key: 'tue', label: '周二' },
    { key: 'wed', label: '周三' },
    { key: 'thu', label: '周四' },
    { key: 'fri', label: '周五' },
  ]

  const loadReports = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await api.getWeeklyReports()
      setReports(res.data)
      const current = res.data.find(report => report.isCurrent) || res.data[0];
      if (current) {
        try {
          const confirmed = await getConfirmedWeeklyReflection(current.weekId);
          if (confirmed.data) {
            reflectionWeekIdRef.current = current.weekId;
            setReflectionConclusion(confirmed.data);
            setReflectionActive(true);
          }
        } catch (error) { console.warn('Confirmed weekly reflection readback failed:', error) }
      }
      const notes: Record<string, string> = {}
      res.data.forEach(r => {
        r.dailyNotes.forEach(n => { notes[`${r.weekId}_${n.dayKey}`] = n.content })
      })
      setDailyNotes(notes)
    } catch (err) {
      console.error('Failed to load weekly reports:', err)
      setLoadError(getErrorMessage(err))
    } finally { setLoading(false) }
  }

  useEffect(() => { loadReports() }, [])

  // Auto-expand current week
  useEffect(() => {
    if (reports.length > 0 && !openWeek) {
      const current = reports.find(r => r.isCurrent)
      setOpenWeek(current?.weekId || reports[0]?.weekId || '')
    }
  }, [reports, openWeek])

  useEffect(() => {
    if (!openWeek) return
    let cancelled = false
    reflectionWeekIdRef.current = null
    setReflectionActive(false)
    setReflectionMessages([])
    setReflectionConclusion(null)
    setReflectionInput('')
    setReflectionPhase('divergent_scan')
    setCreatedCustomers(new Set())
    getConfirmedWeeklyReflection(openWeek)
      .then(confirmed => {
        if (cancelled || !confirmed.data) return
        reflectionWeekIdRef.current = openWeek
        setReflectionConclusion(confirmed.data)
        setReflectionActive(true)
      })
      .catch(error => { console.warn('Confirmed weekly reflection readback failed:', error) })
    return () => { cancelled = true }
  }, [openWeek])

  // 检测上周未完成行动项
  useEffect(() => {
    if (reports.length < 2 || carryOverDismissed) return;
    const current = reports.find(r => r.isCurrent) || reports[0];
    const prev = reports.find(r => r !== current) || reports[1];
    if (!current || !prev) return;
    const uncompleted = prev.actions.filter(a => !a.completed);
    if (uncompleted.length > 0) {
      setCarryOverItems(uncompleted.map(a => ({ id: a.id, text: a.text, selected: true })));
    }
  }, [reports, carryOverDismissed]);

  // 全部带入本周
  const handleCarryOverAll = async () => {
    const current = reports.find(r => r.isCurrent) || reports[0];
    if (!current) return;
    setCarryOverLoading(true);
    try {
      for (const item of carryOverItems.filter(i => i.selected)) {
        await api.addWeeklyAction(current.weekId, item.text);
      }
      setCarryOverDismissed(true);
      setCarryOverItems([]);
      await loadReports();
    } catch (err) {
      console.error('Failed to carry over actions:', err);
    } finally {
      setCarryOverLoading(false);
    }
  };

  // 选择性带入
  const handleCarryOverSelected = async () => {
    const current = reports.find(r => r.isCurrent) || reports[0];
    if (!current) return;
    const selected = carryOverItems.filter(i => i.selected);
    if (selected.length === 0) return;
    setCarryOverLoading(true);
    try {
      for (const item of selected) {
        await api.addWeeklyAction(current.weekId, item.text);
      }
      setCarryOverDismissed(true);
      setCarryOverItems([]);
      await loadReports();
    } catch (err) {
      console.error('Failed to carry over actions:', err);
    } finally {
      setCarryOverLoading(false);
    }
  };

  // Add action to a week
  const handleAddAction = async (weekId: string) => {
    const text = newActionText.trim()
    if (!text) return
    setNewActionText('')
    try {
      await api.addWeeklyAction(weekId, text)
      await loadReports()
    } catch (err) {
      console.error('Failed to add action:', err)
    }
  }

  // Toggle focus completed (checkbox)
  const handleToggleFocus = async (weekId: string, focusId: number, currentCompleted: boolean) => {
    try {
      await api.updateWeeklyFocus(weekId, focusId, { completed: !currentCompleted })
      await loadReports()
    } catch (err) {
      console.error('Failed to toggle focus:', err)
    }
  }

  // Add focus to a week
  const handleAddFocus = async (weekId: string) => {
    const text = newFocusText.trim()
    if (!text) return
    const report = reports.find(r => r.weekId === weekId)
    if (!report) return
    setNewFocusText('')
    try {
      const focuses = [...report.focuses.map(f => f.text), text]
      await api.updateWeeklyFocuses(weekId, focuses)
      await loadReports()
    } catch (err) {
      console.error('Failed to add focus:', err)
    }
  }

  // Delete action
  const handleDeleteAction = async (weekId: string, actionId: number) => {
    try {
      await api.deleteWeeklyAction(weekId, actionId)
      await loadReports()
    } catch (err) {
      console.error('Failed to delete action:', err)
    }
  }

  // ─── AI 周报总结 ──────────────────────────
  // 加载缓存
  useEffect(() => {
    try {
      const cached = localStorage.getItem('crm-weekly-summary');
      if (cached) {
        const parsed = JSON.parse(cached);
        setAiSummary(parsed.data);
        setSummaryWeek(parsed.weekId);
      }
    } catch (error) { console.warn('Weekly cache read failed:', error) }
  }, []);

  // ─── AI 反思对话处理 ──────────────────────────
  const handleStartReflection = async () => {
    const current = reports.find(r => r.weekId === openWeek) || reports.find(r => r.isCurrent) || reports[0];
    if (!current) return;
    const cached = loadReflectionFromLS(current.weekId);
    if (cached && cached.messages.length > 0) {
      reflectionWeekIdRef.current = current.weekId;
      setReflectionMessages(cached.messages);
      setReflectionConclusion(cached.conclusion || null);
      if (cached.createdCustomers) setCreatedCustomers(new Set(cached.createdCustomers));
      setReflectionActive(true);
      return;
    }
    reflectionWeekIdRef.current = current.weekId;
    setReflectionActive(true);
    setReflectionMessages([]);
    setReflectionConclusion(null);
    setReflectionPhase('divergent_scan');
    setReflectionLoading(true);
    try {
      const res = await generateWeeklyReflection(current.weekId, []);
      setReflectionMessages([{ role: 'ai', content: res.data.question }]);
      setReflectionPhase(res.data.phase);
    } catch (e: unknown) {
      setReflectionMessages([{ role: 'ai', content: getErrorMessage(e) || '反思服务暂时不可用' }]);
    } finally {
      setReflectionLoading(false);
    }
  };

  const handleSendReflection = async () => {
    const text = reflectionInput.trim();
    if (!text || reflectionLoading) return;
    const current = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.weekId === openWeek) || reports.find(r => r.isCurrent) || reports[0];
    if (!current) return;
    const newMessages = [...reflectionMessages, { role: 'user' as const, content: text }];
    setReflectionMessages(newMessages);
    setReflectionLoading(true);
    try {
      const conversation = newMessages.map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
      const res = await generateWeeklyReflection(current.weekId, conversation);
      setReflectionMessages([...newMessages, { role: 'ai', content: res.data.question }]);
      setReflectionPhase(res.data.phase);
      setReflectionInput('');
    } catch (e: unknown) {
      setReflectionMessages([...newMessages, { role: 'ai', content: getErrorMessage(e) || '服务暂时不可用' }]);
    } finally {
      setReflectionLoading(false);
    }
  };

  const handleConcludeReflection = async () => {
    const current = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.weekId === openWeek) || reports.find(r => r.isCurrent) || reports[0];
    if (!current) return;
    setReflectionLoading(true);
    try {
      const conversation = reflectionMessages.map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
      const res = await concludeWeeklyReflection(current.weekId, conversation);
      setReflectionConclusion(res.data);
    } catch (e: unknown) {
      setReflectionMessages(prev => [...prev, { role: 'ai', content: getErrorMessage(e) || '保存失败' }]);
    } finally {
      setReflectionLoading(false);
    }
  };

  const handleConfirmReflection = async () => {
    if (!reflectionConclusion?.draftId || reflectionConclusion.status === 'confirmed' || reflectionConfirming) return;
    setReflectionConfirming(true);
    try {
      const res = await confirmWeeklyReflection(reflectionConclusion.draftId);
      setReflectionConclusion(res.data);
    } catch (e: unknown) {
      setReflectionMessages(prev => [...prev, { role: 'ai', content: getErrorMessage(e) || '确认写入失败，预览已保留' }]);
    } finally {
      setReflectionConfirming(false);
    }
  };

  const handleCreateCustomer = async (c: { name: string; industry: string; revenue: string; comp: string; risk: string; context: string }) => {
    setCreatingCustomer(c.name);
    try {
      await createCustomer({
        name: c.name,
        industry: c.industry || '',
        revenue: c.revenue || '0',
        comp: c.comp || '',
        risk: c.risk || '',
      });
      setCreatedCustomers(prev => new Set([...prev, c.name]));
    } catch (e: unknown) {
      alert('创建失败: ' + (getErrorMessage(e) || '未知错误'));
    } finally {
      setCreatingCustomer(null);
    }
  };

  // Daily note change (debounced save)
  const handleDailyNoteChange = (weekId: string, dayKey: string, value: string) => {
    setDailyNotes(prev => ({ ...prev, [`${weekId}_${dayKey}`]: value }))
    const timerKey = `${weekId}_${dayKey}`
    const noteVersion = (noteVersionsRef.current[timerKey] ?? 0) + 1
    const extractVersion = (extractVersionsRef.current[timerKey] ?? 0) + 1
    noteVersionsRef.current[timerKey] = noteVersion
    extractVersionsRef.current[timerKey] = extractVersion

    clearTimeout(noteTimersRef.current[timerKey])
    clearTimeout(extractTimersRef.current[timerKey])
    extractControllersRef.current[timerKey]?.abort()

    noteTimersRef.current[timerKey] = setTimeout(() => {
      delete noteTimersRef.current[timerKey]
      const previousRequest = noteRequestsRef.current[timerKey] ?? Promise.resolve()
      const request = previousRequest.then(async () => {
        if (!mountedRef.current || noteVersionsRef.current[timerKey] !== noteVersion) return
        const controller = new AbortController()
        noteControllersRef.current[timerKey] = controller
        try {
          await api.updateWeeklyDailyNote(weekId, dayKey, value, controller.signal)
        } catch (err) {
          if (!isAbortError(err) && noteVersionsRef.current[timerKey] === noteVersion) {
            console.error('Failed to save daily note:', err)
          }
        } finally {
          if (noteControllersRef.current[timerKey] === controller) {
            delete noteControllersRef.current[timerKey]
          }
        }
      })
      noteRequestsRef.current[timerKey] = request
      void request.finally(() => {
        if (noteRequestsRef.current[timerKey] === request) {
          delete noteRequestsRef.current[timerKey]
        }
      })
    }, 800)
    // 智能提取：在保存后 2.5 秒触发 AI 提取
    setExtractedSuggestions(prev => {
      if (!(timerKey in prev)) return prev
      const next = { ...prev }
      delete next[timerKey]
      return next
    })
    if (value.trim().length >= 5) {
      extractTimersRef.current[timerKey] = setTimeout(async () => {
        delete extractTimersRef.current[timerKey]
        const controller = new AbortController()
        extractControllersRef.current[timerKey] = controller
        setExtractLoading(prev => ({ ...prev, [timerKey]: true }));
        try {
          const res = await extractWeeklySuggestions(weekId, dayKey, value, controller.signal);
          const isCurrent = mountedRef.current
            && extractVersionsRef.current[timerKey] === extractVersion
            && !controller.signal.aborted
          if (isCurrent && res.data && (res.data.focuses.length > 0 || res.data.actions.length > 0)) {
            setExtractedSuggestions(prev => ({ ...prev, [timerKey]: res.data }));
          }
        } catch (err) {
          if (!isAbortError(err) && extractVersionsRef.current[timerKey] === extractVersion) {
            console.warn('Failed to extract weekly suggestions:', err)
          }
        } finally {
          if (mountedRef.current && extractVersionsRef.current[timerKey] === extractVersion) {
            setExtractLoading(prev => ({ ...prev, [timerKey]: false }));
            delete extractControllersRef.current[timerKey]
          }
        }
      }, 2500);
    } else {
      setExtractLoading(prev => ({ ...prev, [timerKey]: false }));
    }
  }

  // 从智能提取添加重点
  const handleAddExtractedFocus = async (weekId: string, dayKey: string, text: string) => {
    const report = reports.find(r => r.weekId === weekId);
    if (!report) return;
    try {
      const focuses = [...report.focuses.map(f => f.text), text];
      await api.updateWeeklyFocuses(weekId, focuses);
      const key = `${weekId}_${dayKey}`;
      setExtractedSuggestions(prev => ({
        ...prev,
        [key]: { ...prev[key], focuses: prev[key].focuses.filter(f => f !== text) }
      }));
      await loadReports();
    } catch (err) {
      console.error('Failed to add focus:', err);
    }
  };

  // 从智能提取添加行动项
  const handleAddExtractedAction = async (weekId: string, dayKey: string, text: string) => {
    try {
      await api.addWeeklyAction(weekId, text);
      const key = `${weekId}_${dayKey}`;
      setExtractedSuggestions(prev => ({
        ...prev,
        [key]: { ...prev[key], actions: prev[key].actions.filter(a => a !== text) }
      }));
      await loadReports();
    } catch (err) {
      console.error('Failed to add action:', err);
    }
  };

  if (loading && reports.length === 0) {
    return (
      <div style={{ ...({ display: 'flex', justifyContent: 'center', padding: 60 }), ...qoderProps.style }} className={qoderProps.className} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
        <Loader2 size={24} className="animate-spin" style={{ color: 'var(--fg-muted)' }} />
      </div>
    )
  }

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">周报</h1>
            <p className="page-subtitle">工作记录与回顾</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleStartReflection} disabled={reflectionLoading || reports.length === 0}>
            {reflectionLoading ? <Loader2 size={14} className="animate-spin" /> : <Brain size={14} />}
            {reflectionLoading ? 'AI 思考中...' : 'AI 反思对话'}
          </Button>
        </div>
      </div>
      <div className="page-body">
        <LoadError error={loadError} onRetry={() => { void loadReports() }} compact={reports.length > 0} />
        {/* ── AI 反思对话面板 ── */}
        {reflectionActive && (
          <>
          <div className="card" style={{ marginBottom: 16, padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Brain size={16} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>AI 反思对话</span>
              <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>
                {(() => { const c = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.isCurrent) || reports[0]; return c?.label; })()}
              </span>
              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>
                {{ divergent_scan: '发散扫描', focused_deepening: '重点深挖', convergent_action: '收敛行动' }[reflectionPhase]}
              </span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
                {reflectionMessages.length >= 2 && !reflectionConclusion && (
                  <button onClick={handleConcludeReflection} disabled={reflectionLoading} style={{ padding: '3px 10px', fontSize: 11, cursor: 'pointer', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)' }}>
                    {reflectionLoading ? '生成中...' : '结束反思'}
                  </button>
                )}
                {reflectionMessages.length > 0 && (
                  <button onClick={() => {
                    if (!confirm('确认清除本次反思对话？')) return;
                    const weekId = reflectionWeekIdRef.current;
                    if (weekId) localStorage.removeItem(`crm-reflect-${weekId}`);
                    reflectionWeekIdRef.current = null;
                    setReflectionMessages([]);
                    setReflectionConclusion(null);
                    setReflectionActive(false);
                  }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-muted)', fontSize: 11 }}>清除对话</button>
                )}
                <button onClick={() => setReflectionActive(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-muted)', fontSize: 11 }}>关闭</button>
              </div>
            </div>
            {/* 对话消息列表 */}
            <div style={{ maxHeight: 320, overflowY: 'auto', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {reflectionMessages.map((msg, i) => (
                <div key={i} style={{
                  display: 'flex',
                  gap: 8,
                  flexDirection: msg.role === 'ai' ? 'row' : 'row-reverse',
                  alignItems: 'flex-start',
                }}>
                  {msg.role === 'ai' && (
                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,153,153,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Brain size={12} style={{ color: 'var(--accent)' }} />
                    </div>
                  )}
                  <div style={{
                    maxWidth: '80%',
                    padding: '8px 12px',
                    fontSize: 13,
                    lineHeight: 1.6,
                    borderRadius: msg.role === 'ai' ? '2px 12px 12px 12px' : '12px 2px 12px 12px',
                    background: msg.role === 'ai' ? 'var(--bg-surface-secondary, rgba(0,153,153,0.05))' : 'var(--accent)',
                    color: msg.role === 'ai' ? 'var(--fg)' : '#fff',
                    border: msg.role === 'ai' ? '1px solid var(--border)' : 'none',
                  }}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {reflectionLoading && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,153,153,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Brain size={12} style={{ color: 'var(--accent)' }} />
                  </div>
                  <div style={{ padding: '8px 12px', fontSize: 13, color: 'var(--fg-muted)', background: 'var(--bg-surface-secondary, rgba(0,153,153,0.05))', borderRadius: '2px 12px 12px 12px', border: '1px solid var(--border)' }}>
                    <Loader2 size={12} className="animate-spin" /> 思考中...
                  </div>
                </div>
              )}
            </div>
            {/* 输入框 - 始终可用 */}
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                value={reflectionInput}
                onChange={e => setReflectionInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendReflection(); } }}
                placeholder={reflectionConclusion ? '继续追问...' : '写下你的思考...'}
                disabled={reflectionLoading}
                style={{ flex: 1, padding: '8px 12px', fontSize: 13, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', outline: 'none' }}
              />
              <button
                onClick={handleSendReflection}
                disabled={reflectionLoading || !reflectionInput.trim()}
                style={{ padding: '6px 14px', fontSize: 12, cursor: 'pointer', background: reflectionInput.trim() ? 'var(--accent)' : 'var(--bg-surface)', color: reflectionInput.trim() ? '#fff' : 'var(--fg-muted)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}
              >
                发送
              </button>
            </div>
          </div>
          {/* 反思交付报告 */}
          {reflectionConclusion && (
            <div style={{ marginTop: 16, padding: 18, background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Brain size={15} /> 反思交付报告
              </div>

              {reflectionConclusion.fullReportText && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', marginBottom: 4 }}>完整周报</div>
                  <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'var(--fg-secondary)', lineHeight: 1.6 }}>{reflectionConclusion.fullReportText}</div>
                </div>
              )}

              {/* 本周总结 */}
              {reflectionConclusion.summary && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', marginBottom: 4 }}>本周总结</div>
                  <div style={{ fontSize: 13, color: 'var(--fg-secondary)', lineHeight: 1.6 }}>{reflectionConclusion.summary}</div>
                </div>
              )}

              {/* 下周建议 */}
              {reflectionConclusion.nextWeekSuggestions.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', marginBottom: 4 }}>下周建议</div>
                  {reflectionConclusion.nextWeekSuggestions.map((s, i) => (
                    <div key={i} style={{ fontSize: 13, color: 'var(--fg-secondary)', paddingLeft: 12, position: 'relative', lineHeight: 1.6 }}>
                      <span style={{ position: 'absolute', left: 0, color: 'var(--accent)' }}>▸</span>{s}
                    </div>
                  ))}
                </div>
              )}

              {/* 新客户识别 */}
              {reflectionConclusion.newCustomers && reflectionConclusion.newCustomers.length > 0 && (
                <div style={{ marginBottom: 14, padding: 10, background: 'rgba(39,174,96,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(39,174,96,0.2)' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#27ae60', marginBottom: 8 }}>新客户识别（{reflectionConclusion.newCustomers.length} 家）</div>
                  {reflectionConclusion.newCustomers.map((c, i) => {
                    const isCreated = createdCustomers.has(c.name);
                    const isCreating = creatingCustomer === c.name;
                    return (
                      <div key={i} style={{ marginBottom: i < reflectionConclusion.newCustomers!.length - 1 ? 8 : 0, padding: 8, background: 'var(--bg-card)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg)', marginBottom: 4 }}>{c.name}</div>
                            {c.context && <div style={{ fontSize: 12, color: 'var(--fg-secondary)', marginBottom: 4 }}>{c.context}</div>}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                              {c.industry && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: 'rgba(0,120,200,0.1)', color: '#0078c8' }}>{c.industry}</span>}
                              {c.revenue && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: 'rgba(243,156,18,0.1)', color: '#f39c12' }}>{c.revenue}</span>}
                              {c.comp && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: 'rgba(231,76,60,0.1)', color: '#e74c3c' }}>竞品: {c.comp}</span>}
                              {c.risk && <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: 'rgba(153,0,153,0.1)', color: '#990099' }}>{c.risk}</span>}
                            </div>
                          </div>
                          <button
                            onClick={() => !isCreated && !isCreating && handleCreateCustomer(c)}
                            disabled={isCreated || isCreating}
                            style={{
                              padding: '4px 10px', fontSize: 11, cursor: isCreated || isCreating ? 'default' : 'pointer',
                              background: isCreated ? '#27ae60' : isCreating ? '#95a5a6' : 'var(--accent)',
                              color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)', whiteSpace: 'nowrap', flexShrink: 0,
                            }}
                          >
                            {isCreated ? '✓ 已创建' : isCreating ? '创建中...' : '确认创建'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {reflectionConclusion.status === 'pending' && reflectionConclusion.writeSteps.length > 0 && (
                <div style={{ marginBottom: 14, padding: 10, background: 'rgba(243,156,18,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(243,156,18,0.25)', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#b36b00' }}>候选长期记忆尚未写入</div>
                    <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 2 }}>确认后写入销售域和成长域；预览失败或取消不会污染长期记忆。</div>
                  </div>
                  <Button size="sm" onClick={handleConfirmReflection} disabled={reflectionConfirming}>
                    {reflectionConfirming ? <Loader2 size={13} className="animate-spin" /> : <Brain size={13} />}
                    {reflectionConfirming ? '写入中...' : '确认写入长期记忆'}
                  </Button>
                </div>
              )}

              {reflectionConclusion.status === 'confirmed' && (
                <div style={{ marginBottom: 14, fontSize: 11, color: '#27ae60' }}>长期记忆写入已确认</div>
              )}

              {/* 写入销售域 */}
              {reflectionConclusion.salesWritten.length > 0 && (
                <div style={{ marginBottom: 14, padding: 10, background: 'rgba(0,120,200,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(0,120,200,0.15)' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#0078c8', marginBottom: 6 }}>写入销售域（{reflectionConclusion.salesWritten.length} 条）</div>
                  {reflectionConclusion.salesWritten.map((s, i) => (
                    <div key={i} style={{ fontSize: 12, color: 'var(--fg-secondary)', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, color: 'var(--fg)' }}>{s.customerName}</span>
                      <span style={{ color: 'var(--fg-muted)', margin: '0 4px' }}>→</span>
                      {s.content}
                    </div>
                  ))}
                </div>
              )}

              {/* 写入成长域 */}
              {reflectionConclusion.growthWritten.length > 0 && (
                <div style={{ padding: 10, background: 'rgba(153,0,153,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(153,0,153,0.15)' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#990099', marginBottom: 6 }}>写入成长域</div>
                  {reflectionConclusion.insights.map((ins, i) => (
                    <div key={i} style={{ fontSize: 12, color: 'var(--fg-secondary)', marginBottom: 2 }}>
                      <span style={{ color: '#990099', marginRight: 4 }}>●</span>{ins}
                    </div>
                  ))}
                  {reflectionConclusion.feeling && (
                    <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginTop: 4, fontStyle: 'italic' }}>
                      核心感受：{reflectionConclusion.feeling}
                    </div>
                  )}
                </div>
              )}

              {/* 写入步骤明细 */}
              {reflectionConclusion.writeSteps.length > 0 && (
                <div style={{ marginTop: 14, padding: 10, background: 'var(--bg-surface-secondary, rgba(0,0,0,0.02))', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--fg-secondary)', marginBottom: 8 }}>{reflectionConclusion.status === 'pending' ? '候选写入明细' : '写入明细'}（{reflectionConclusion.writeSteps.length} 条）</div>
                  {reflectionConclusion.writeSteps.map((step, i) => (
                    <div key={i} style={{ marginBottom: 6, padding: '4px 0', borderBottom: i < reflectionConclusion.writeSteps.length - 1 ? '1px solid var(--border-subtle, rgba(0,0,0,0.06))' : 'none' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--fg-secondary)' }}>
                        <span style={{ color: step.status === 'done' ? '#27ae60' : step.status === 'needs_customer' ? '#e67e22' : 'var(--fg-muted)', fontSize: 12, lineHeight: 1 }}>
                          {step.status === 'done' ? '✓' : step.status === 'needs_customer' ? '!' : '○'}
                        </span>
                        <span style={{
                          fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 8,
                          background: step.domain === 'sales' ? 'rgba(0,120,200,0.1)' : 'rgba(153,0,153,0.1)',
                          color: step.domain === 'sales' ? '#0078c8' : '#990099',
                        }}>
                          {step.domain === 'sales' ? '销售域' : '成长域'}
                        </span>
                        <span style={{ color: 'var(--fg-muted)', fontSize: 11 }}>{step.type}</span>
                        <span style={{ flex: 1, color: 'var(--fg)' }}>{step.target}：{step.title}</span>
                        {step.status === 'done' && (
                          <button
                            onClick={() => { setFeedbackStepIdx(feedbackStepIdx === i ? null : i); setFeedbackText(''); }}
                            style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '2px 6px', fontSize: 10, cursor: 'pointer', color: 'var(--fg-muted)' }}
                          >
                            反馈
                          </button>
                        )}
                      </div>
                      {feedbackStepIdx === i && (
                        <div style={{ marginTop: 6, marginLeft: 24, display: 'flex', gap: 6 }}>
                          <input
                            type="text"
                            value={feedbackText}
                            onChange={e => setFeedbackText(e.target.value)}
                            placeholder="如：应属成长域 / 客户不对..."
                            disabled={feedbackSaving}
                            style={{ flex: 1, padding: '4px 8px', fontSize: 11, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', outline: 'none' }}
                          />
                          <button
                            onClick={() => handleSubmitFeedback(step)}
                            disabled={feedbackSaving || !feedbackText.trim()}
                            style={{ padding: '4px 8px', fontSize: 10, cursor: 'pointer', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)' }}
                          >
                            {feedbackSaving ? '...' : '提交'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </>
        )}
        {/* 保留旧版 AI 总结卡片（仅当有缓存时显示） */}
        {aiSummary && !reflectionActive && (
          <div className="card" style={{ marginBottom: 16, padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Brain size={16} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>AI 周报智能总结</span>
              {summaryWeek && <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>{reports.find(r => r.weekId === summaryWeek)?.label}</span>}
            </div>
            {aiSummary.highlights?.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-secondary)', marginBottom: 6 }}>✨ 本周亮点</div>
                {aiSummary.highlights.map((h, i) => (
                  <div key={i} style={{ fontSize: 13, lineHeight: 1.6, paddingLeft: 12, borderLeft: '2px solid var(--accent)', marginBottom: 4, color: 'var(--fg-secondary)' }}>{h}</div>
                ))}
              </div>
            )}
            {aiSummary.completion && !aiSummary.highlights?.length && (
              <div style={{ fontSize: 13, color: '#E74C3C' }}>{aiSummary.completion}</div>
            )}
            {aiSummary.suggestions?.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-secondary)', marginBottom: 4 }}>💡 下周建议</div>
                {aiSummary.suggestions.map((s, i) => (
                  <div key={i} style={{ fontSize: 12, color: 'var(--fg-secondary)', lineHeight: 1.6, paddingLeft: 12 }}>{i + 1}. {s}</div>
                ))}
              </div>
            )}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {reports.map(r => {
            const isOpen = openWeek === r.weekId
            return (
              <div key={r.weekId} className="week-panel">
                <div className="week-panel-header" onClick={() => setOpenWeek(isOpen ? '' : r.weekId)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {isOpen ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{r.label}</span>
                    {!!r.isCurrent && <span className="badge badge-teal">本周</span>}
                  </div>
                </div>
                {isOpen && (
                  <div className="week-panel-body">
                    {/* 未完成行动自动滚动提示 */}
                    {!!r.isCurrent && carryOverItems.length > 0 && !carryOverDismissed && (
                      <div style={{ marginBottom: 16, padding: '12px 16px', background: 'var(--bg-surface-secondary, rgba(0,153,153,0.06))', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--accent)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: carryOverSelectMode ? 8 : 0 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-secondary)' }}>
                            上周有 {carryOverItems.length} 项计划可带入本周
                          </span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {!carryOverSelectMode ? (
                              <>
                                <button onClick={handleCarryOverAll} disabled={carryOverLoading} style={{ padding: '4px 10px', fontSize: 11, cursor: 'pointer', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)' }}>
                                  {carryOverLoading ? '处理中...' : '全部带入本周'}
                                </button>
                                <button onClick={() => setCarryOverSelectMode(true)} style={{ padding: '4px 10px', fontSize: 11, cursor: 'pointer', background: 'var(--bg-surface)', color: 'var(--fg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>选择性带入</button>
                                <button onClick={() => setCarryOverDismissed(true)} style={{ padding: '4px 10px', fontSize: 11, cursor: 'pointer', background: 'none', color: 'var(--fg-muted)', border: 'none' }}>忽略</button>
                              </>
                            ) : (
                              <>
                                <button onClick={handleCarryOverSelected} disabled={carryOverLoading || carryOverItems.filter(i => i.selected).length === 0} style={{ padding: '4px 10px', fontSize: 11, cursor: 'pointer', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)' }}>
                                  {carryOverLoading ? '处理中...' : `带入 ${carryOverItems.filter(i => i.selected).length} 项`}
                                </button>
                                <button onClick={() => setCarryOverSelectMode(false)} style={{ padding: '4px 10px', fontSize: 11, cursor: 'pointer', background: 'none', color: 'var(--fg-muted)', border: 'none' }}>取消</button>
                              </>
                            )}
                          </div>
                        </div>
                        {carryOverSelectMode && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {carryOverItems.map((item, idx) => (
                              <label key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--fg-secondary)', cursor: 'pointer' }}>
                                <input type="checkbox" checked={item.selected} onChange={() => {
                                  setCarryOverItems(prev => prev.map((ci, i) => i === idx ? { ...ci, selected: !ci.selected } : ci));
                                }} style={{ accentColor: 'var(--accent)' }} />
                                {item.text}
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {/* Focus Items */}
                    <div style={{ marginBottom: 20 }}>
                      <div className="detail-section-title">本周重点</div>
                      {r.focuses.map((f, i) => (
                        <div key={f.id || i} className="action-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input
                            type="checkbox"
                            checked={!!f.completed}
                            onChange={() => handleToggleFocus(r.weekId, f.id, !!f.completed)}
                            style={{ accentColor: 'var(--accent)', cursor: 'pointer', width: 16, height: 16 }}
                          />
                          <span className="action-row-label" style={{ flex: 1, textDecoration: f.completed ? 'line-through' : 'none', color: f.completed ? 'var(--fg-muted)' : 'var(--fg)' }}>{f.text}</span>
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <input
                          type="text"
                          placeholder="添加重点..."
                          value={newFocusWeek === r.weekId ? newFocusText : ''}
                          onFocus={() => setNewFocusWeek(r.weekId)}
                          onChange={e => { setNewFocusWeek(r.weekId); setNewFocusText(e.target.value) }}
                          onKeyDown={e => { if (e.key === 'Enter') handleAddFocus(r.weekId) }}
                          style={{ flex: 1, padding: '6px 10px', fontSize: 13, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', outline: 'none' }}
                        />
                        <button onClick={() => handleAddFocus(r.weekId)} style={{ padding: '4px 10px', fontSize: 12, cursor: 'pointer', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', color: 'var(--fg-secondary)' }}>
                          <Plus size={14}/>
                        </button>
                      </div>
                    </div>
                    {/* Action Items */}
                    <div style={{ marginBottom: 20 }}>
                      <div className="detail-section-title">下周计划</div>
                      {r.actions.map(a => {
                        return (
                          <div key={a.id} className="action-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--fg-muted)', flexShrink: 0 }} />
                            <span className="action-row-label" style={{ flex: 1, color: 'var(--fg)' }}>{a.text}</span>
                            <button onClick={() => handleDeleteAction(r.weekId, a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--fg-muted)', opacity: 0.5 }} title="删除">
                              <Trash2 size={12}/>
                            </button>
                          </div>
                        )
                      })}
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <input
                          type="text"
                          placeholder="添加下周计划..."
                          value={newActionWeek === r.weekId ? newActionText : ''}
                          onFocus={() => setNewActionWeek(r.weekId)}
                          onChange={e => { setNewActionWeek(r.weekId); setNewActionText(e.target.value) }}
                          onKeyDown={e => { if (e.key === 'Enter') handleAddAction(r.weekId) }}
                          style={{ flex: 1, padding: '6px 10px', fontSize: 13, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', outline: 'none' }}
                        />
                        <button onClick={() => handleAddAction(r.weekId)} style={{ padding: '4px 10px', fontSize: 12, cursor: 'pointer', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', color: 'var(--fg-secondary)' }}>
                          <Plus size={14}/>
                        </button>
                      </div>
                    </div>
                    {/* Daily Notes */}
                    <div>
                      <div className="detail-section-title">每日记录</div>
                      {DAYS.map(d => (
                        <div key={d.key} style={{ marginBottom: 12 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-secondary)', marginBottom: 6 }}>{d.label}</div>
                          <textarea
                            style={{ width: '100%', minHeight: 60, padding: '10px 14px', fontSize: 13, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', resize: 'vertical', outline: 'none' }}
                            placeholder={`${d.label}的工作记录...`}
                            value={dailyNotes[`${r.weekId}_${d.key}`] || ''}
                            onChange={e => handleDailyNoteChange(r.weekId, d.key, e.target.value)}
                          />
                          {/* 智能提取建议 */}
                          {(() => {
                            const key = `${r.weekId}_${d.key}`;
                            const sug = extractedSuggestions[key];
                            const isLoading = extractLoading[key];
                            if (isLoading) return <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}><Loader2 size={10} className="animate-spin" /> 智能分析中...</div>;
                            if (!sug || (sug.focuses.length === 0 && sug.actions.length === 0)) return null;
                            return (
                              <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {sug.focuses.map((f, i) => (
                                  <span key={`f-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', fontSize: 11, background: 'rgba(142,68,173,0.08)', color: '#8E44AD', borderRadius: 12, border: '1px solid rgba(142,68,173,0.15)' }}>
                                    <span style={{ fontSize: 9, fontWeight: 600, opacity: 0.7 }}>重点</span>{f}
                                    <button onClick={() => handleAddExtractedFocus(r.weekId, d.key, f)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#8E44AD', fontSize: 14, lineHeight: 1 }} title="添加到本周重点"><Plus size={10} /></button>
                                  </span>
                                ))}
                                {sug.actions.map((a, i) => (
                                  <span key={`a-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', fontSize: 11, background: 'rgba(0,153,153,0.06)', color: 'var(--accent)', borderRadius: 12, border: '1px solid rgba(0,153,153,0.15)' }}>
                                    <span style={{ fontSize: 9, fontWeight: 600, opacity: 0.7 }}>计划</span>{a}
                                    <button onClick={() => handleAddExtractedAction(r.weekId, d.key, a)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--accent)', fontSize: 14, lineHeight: 1 }} title="添加到下周计划"><Plus size={10} /></button>
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
