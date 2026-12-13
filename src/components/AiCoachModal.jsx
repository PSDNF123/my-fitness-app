import {
  Sparkles,
  X,
  Send,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  KeyRound,
  Dumbbell,
  UtensilsCrossed,
  Layers,
  RotateCcw,
  MessageSquare,
  ClipboardList,
  ShieldAlert,
  Trash2,
  Check,
  Brain,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCoachContext,
  loadCoachHistory,
  requestAiCoach,
  requestAiCoachChat,
  saveCoachHistory,
} from '../utils/deepseek';
import { loadBodyProfile } from '../utils/dietStore';

function formatTargetSetsPreview(targetSets) {
  if (!Array.isArray(targetSets) || targetSets.length === 0) return '';
  const fmt = (s) => {
    const w = s.weight === '0' ? '自重' : `${s.weight}kg`;
    return `${w}×${s.reps}`;
  };
  const labels = targetSets.map(fmt);
  const allSame = labels.every((l) => l === labels[0]);
  if (allSame) return `预填：${labels[0]} × ${labels.length}组`;
  return `预填：${labels.join(' / ')}`;
}

function computePlanDiff(proposedPlan, currentPlan) {
  if (!proposedPlan || !currentPlan) {
    return { items: [], removed: [] };
  }

  const currentExs = currentPlan.exercises || [];
  const usedCurrentIdx = new Set();

  const items = (proposedPlan.exercises || []).map((ex) => {
    const matchIdx = currentExs.findIndex((cur, idx) => {
      if (usedCurrentIdx.has(idx)) return false;
      if (ex.exerciseId && cur.exerciseId && ex.exerciseId === cur.exerciseId) return true;
      return String(cur.name || '').trim() === String(ex.name || '').trim();
    });

    if (matchIdx === -1) {
      return { ...ex, diffStatus: 'added', prevSets: null };
    }

    usedCurrentIdx.add(matchIdx);
    const prevSets = Number(currentExs[matchIdx].defaultSets) || 4;
    if (prevSets !== ex.defaultSets) {
      return { ...ex, diffStatus: 'sets_changed', prevSets };
    }
    return { ...ex, diffStatus: 'kept', prevSets };
  });

  const removed = currentExs.filter((_, idx) => !usedCurrentIdx.has(idx));
  return { items, removed };
}

export default function AiCoachModal({
  isOpen,
  apiKey = '',
  workoutPlans = [],
  activePlan = null,
  workoutHistory = {},
  dietHistory = {},
  dietTargets = { calories: 2000, protein: 130 },
  allExercises = [],
  todayDate,
  onReplaceAllPlans,
  onCreatePlans,
  onApplyToCurrentPlan,
  onGoConfigureKey,
  onClose,
}) {
  // 'chat'（纯咨询问答，绝不弹修改计划） | 'plan'（制定 / 调整训练计划）
  const [coachMode, setCoachMode] = useState('chat');

  // 持久化的历史对话记忆（跨抽屉、跨重启保留）
  const initialHistory = useMemo(() => loadCoachHistory(), []);
  const [chatTurns, setChatTurns] = useState(initialHistory.chatTurns);
  const [planTurns, setPlanTurns] = useState(initialHistory.planTurns);

  // === 咨询问答模式状态 ===
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatPendingQ, setChatPendingQ] = useState('');
  const [chatError, setChatError] = useState('');
  const [chatErrorCode, setChatErrorCode] = useState('');

  // === 制定/调整计划模式状态 ===
  const [planInput, setPlanInput] = useState('');
  const [lastPlanPrompt, setLastPlanPrompt] = useState('');
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');
  const [planErrorCode, setPlanErrorCode] = useState('');
  const [planResult, setPlanResult] = useState(null);
  const [appliedLabel, setAppliedLabel] = useState('');

  // 私教问诊选项作答状态（{ [questionId]: string }）
  const [intakeSelections, setIntakeSelections] = useState({});
  const [intakeExtraText, setIntakeExtraText] = useState('');

  const scrollAreaRef = useRef(null);
  const hasApiKey = Boolean(String(apiKey || '').trim());

  // 同步持久化对话历史
  useEffect(() => {
    saveCoachHistory({ chatTurns, planTurns });
  }, [chatTurns, planTurns]);

  const contextBundle = useMemo(
    () =>
      buildCoachContext({
        workoutPlans,
        activePlan,
        workoutHistory,
        dietHistory,
        dietTargets,
        allExercises,
        todayDate,
      }),
    [workoutPlans, activePlan, workoutHistory, dietHistory, dietTargets, allExercises, todayDate]
  );

  const chatQuickChips = useMemo(
    () => [
      {
        label: '平板卧推怎么发力不伤肩？',
        prompt: '请告诉我平板杠铃卧推的标准动作规范、沉肩收肩胛要点，以及怎么避免肩前束代偿？',
      },
      {
        label: '深蹲/硬拉核心怎么绷紧？',
        prompt: '深蹲和罗马尼亚硬拉时怎么正确瓦式呼吸绷紧核心，防止下背酸痛？',
      },
      {
        label: '分析近期瓶颈与加片建议',
        prompt:
          '请分析我近 14~30 天的训练记录，指出哪些动作该尝试加片或调次数，只给分析建议，不用改计划。',
      },
      {
        label: '训练与饮食恢复点评',
        prompt:
          '结合我近 7 天的热量、蛋白质摄入和近期训练频率，评估目前恢复与营养是否匹配？',
      },
    ],
    []
  );

  const planQuickChips = useMemo(
    () => [
      {
        label: '帮我量身定制一套新计划',
        prompt: '我想重新定制一套适合我的系统训练计划，请先结合我的历史和对话确认还缺少的关键信息再排课。',
      },
      {
        label: `优化当前「${activePlan?.name || '当前'}」`,
        prompt: `请评估并优化我当前的「${activePlan?.name || '当前'}」训练计划（动作组合、顺序、组数与每组建议重量/次数）。`,
      },
      {
        label: '一周 4 练上下肢分化',
        prompt: '帮我制定一套一周 4 练上下肢分化计划，结合我以往对话和训练水平安排，如有缺失的关键要求请先问我。',
      },
      {
        label: '三分化推拉腿计划',
        prompt: '帮我制定一套三分化推/拉/腿训练计划，结合我以往对话和训练水平安排，如有缺失的关键要求请先问我。',
      },
    ],
    [activePlan?.name]
  );

  useEffect(() => {
    if (isOpen) {
      setChatError('');
      setChatErrorCode('');
      setPlanError('');
      setPlanErrorCode('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // === 执行纯咨询问答请求（绝不返回计划修改卡片） ===
  const runChatRequest = async (text) => {
    const cleaned = String(text || '').trim();
    if (!cleaned || chatLoading) return;

    if (!hasApiKey) {
      setChatError('请先在「我的」页面填入 API Key。');
      setChatErrorCode('MISSING_KEY');
      return;
    }

    setChatPendingQ(cleaned);
    setChatInput('');
    setChatLoading(true);
    setChatError('');
    setChatErrorCode('');

    setTimeout(() => {
      scrollAreaRef.current?.scrollTo({
        top: scrollAreaRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }, 50);

    try {
      const answer = await requestAiCoachChat({
        apiKey,
        userPrompt: cleaned,
        historyTurns: chatTurns,
        contextPayload: contextBundle.payload,
      });
      setChatTurns((prev) => [
        ...prev,
        {
          id: `turn-${Date.now()}`,
          question: cleaned,
          answer,
        },
      ]);
      setChatPendingQ('');
      setTimeout(() => {
        scrollAreaRef.current?.scrollTo({
          top: scrollAreaRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }, 60);
    } catch (err) {
      setChatError(err?.message || 'AI 问答请求失败，请稍后重试。');
      setChatErrorCode(err?.code || '');
    } finally {
      setChatLoading(false);
    }
  };

  // === 执行制定 / 调整计划请求（带过往对话记忆 + 当前多轮问诊） ===
  const runPlanRequest = async (text, { forceGenerate = false } = {}) => {
    const cleaned = String(text || '').trim();
    if (!cleaned || planLoading) return;

    if (!hasApiKey) {
      setPlanError('请先在「我的」页面填入 API Key。');
      setPlanErrorCode('MISSING_KEY');
      return;
    }

    setLastPlanPrompt(cleaned);
    setPlanLoading(true);
    setPlanError('');
    setPlanErrorCode('');
    setAppliedLabel('');

    const bodyProfile = loadBodyProfile();
    const nextTurnsBeforeCall = [
      ...planTurns,
      { role: 'user', text: cleaned },
    ].slice(-8);

    try {
      const response = await requestAiCoach({
        apiKey,
        userPrompt: cleaned,
        contextPayload: contextBundle.payload,
        allExercises,
        bodyProfile,
        chatTurns,
        planTurns,
        forceGenerate,
      });

      const coachNoteText =
        response.status === 'need_info'
          ? `${response.summary} ${response.questions.map((q) => q.question).join('；')}`
          : response.summary;

      setPlanTurns([
        ...nextTurnsBeforeCall,
        { role: 'coach', text: coachNoteText },
      ].slice(-8));
      setPlanResult(response);
      setPlanInput('');
      setIntakeSelections({});
      setIntakeExtraText('');

      setTimeout(() => {
        scrollAreaRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
    } catch (err) {
      setPlanError(err?.message || 'AI 教练请求失败，请稍后重试。');
      setPlanErrorCode(err?.code || '');
    } finally {
      setPlanLoading(false);
    }
  };

  // 提交问诊选项回答，直接生成最终专属计划
  const handleSubmitIntakeAnswers = () => {
    const questions = planResult?.questions || [];
    const lines = [];
    questions.forEach((q) => {
      const picked = intakeSelections[q.id];
      if (picked) {
        lines.push(`${q.question}：${picked}`);
      }
    });
    const extra = intakeExtraText.trim();
    if (extra) {
      lines.push(`补充说明：${extra}`);
    }

    const answerPrompt =
      lines.length > 0
        ? `我的补充信息如下：\n${lines.join('\n')}\n请结合以上要求以及我之前的聊天和训练数据，直接生成最终训练计划（含每组建议重量与次数）。`
        : '按我现有训练数据、身体档案与之前对话，直接帮我生成最合适的训练计划。';

    runPlanRequest(answerPrompt, { forceGenerate: true });
  };

  const handleResetPlanSession = () => {
    setPlanTurns([]);
    setPlanResult(null);
    setPlanError('');
    setIntakeSelections({});
    setIntakeExtraText('');
    setAppliedLabel('');
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    if (coachMode === 'chat') {
      runChatRequest(chatInput);
    } else {
      // 如果当前正处于 AI 问诊状态，用户直接在底部回复也视作补充回答并直接进入方案生成
      const answeringIntake = planResult?.status === 'need_info';
      runPlanRequest(planInput, { forceGenerate: answeringIntake });
    }
  };

  const handleClickReplaceAllPlans = () => {
    const plans = planResult?.planAction?.plans || [];
    if (plans.length === 0) return;
    onReplaceAllPlans?.(plans);
    setAppliedLabel(`已替换旧计划，写入 ${plans.length} 套新计划`);
    onClose?.();
  };

  const handleClickAppendPlans = () => {
    const plans = planResult?.planAction?.plans || [];
    if (plans.length === 0) return;
    onCreatePlans?.(plans);
    setAppliedLabel(plans.length > 1 ? `已追加新建 ${plans.length} 套计划` : `已新建「${plans[0].name}」`);
    onClose?.();
  };

  const handleClickApplyCurrent = () => {
    const firstPlan = planResult?.planAction?.plans?.[0];
    if (!firstPlan || !activePlan) return;
    onApplyToCurrentPlan?.(firstPlan);
    setAppliedLabel(`已更新「${activePlan.name}」`);
    onClose?.();
  };

  const planAction = planResult?.planAction || null;
  const proposedPlans = planAction?.plans || [];
  const isSinglePlanProposal = proposedPlans.length === 1;
  const singleDiff = isSinglePlanProposal
    ? computePlanDiff(proposedPlans[0], activePlan)
    : null;
  const isNeedInfo = planResult?.status === 'need_info' && (planResult?.questions?.length || 0) > 0;

  const isCurrentLoading = coachMode === 'chat' ? chatLoading : planLoading;
  const currentInputVal = coachMode === 'chat' ? chatInput : planInput;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭 AI 教练抽屉"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 训练教练"
        className="animate-slide-up relative z-10 flex h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.9)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* 抽屉头部 */}
        <div className="flex items-center justify-between gap-2 px-4 pt-1 pb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#C8FF00]" />
              <h2 className="text-base font-black text-white">AI 训练教练</h2>
              <span className="rounded bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                DeepSeek
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {coachMode === 'chat'
                ? '纯答疑聊天：问动作规范/加片思路，绝不弹改计划窗'
                : '先结合记忆专业问诊再排课 · 生成新计划自动替换旧计划'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭抽屉"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 顶部双模式切换：咨询问答 | 制定/调整计划 */}
        <div className="border-b border-white/[0.08] px-4 pb-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.08] bg-[#141923] p-1">
            <button
              type="button"
              onClick={() => setCoachMode('chat')}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                coachMode === 'chat'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>咨询问答</span>
            </button>
            <button
              type="button"
              onClick={() => setCoachMode('plan')}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                coachMode === 'plan'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>制定 / 调整计划</span>
            </button>
          </div>
        </div>

        {/* 上下文记忆与数据摘要条 */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-white/[0.06] bg-[#0B0E14]/80 px-4 py-2 text-[11px] font-semibold text-zinc-400">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
            <Dumbbell className="h-3 w-3 text-[#C8FF00]" />
            近30天 {contextBundle.meta.workoutDaysCount} 练
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
            <UtensilsCrossed className="h-3 w-3 text-sky-400" />
            {contextBundle.meta.dietTrackedDays > 0
              ? `7日均 ${contextBundle.meta.avgCalories}kcal / ${contextBundle.meta.avgProteinG}g`
              : '近期无饮食记录'}
          </span>
          {chatTurns.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#C8FF00]/10 px-2 py-1 tabular-nums text-[#C8FF00]">
              <Brain className="h-3 w-3" />
              已联动 {chatTurns.length} 条历史对话
            </span>
          )}
          {coachMode === 'plan' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
              <Layers className="h-3 w-3 text-zinc-400" />
              动作库 {contextBundle.meta.catalogCount} 项
            </span>
          )}
        </div>

        {/* 主内容滚动区 */}
        <div ref={scrollAreaRef} className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5">
          {/* 未配置 Key 引导卡片 */}
          {!hasApiKey && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5">
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-amber-200">
                    请先在「我的」页面填入 API Key
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-200/80">
                    密钥仅存于本机独立空间，升级与备份均不丢失或泄露。
                  </p>
                  <button
                    type="button"
                    onClick={onGoConfigureKey}
                    className="mt-2.5 h-8 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 active:scale-95"
                  >
                    去「我的」页面填写
                  </button>
                </div>
              </div>
            </div>
          )}

          {coachMode === 'chat' ? (
            /* ================= 模式一：纯咨询问答（动作规范/加片/发力/恢复，绝不改计划） ================= */
            <>
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold text-zinc-400">
                  常问问题（记忆会自动同步给排课参考）
                </div>
                {chatTurns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setChatTurns([]);
                      setChatError('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>清空对话</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {chatQuickChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={chatLoading}
                    onClick={() => runChatRequest(chip.prompt)}
                    className="rounded-full border border-white/12 bg-[#161C28] px-3 py-1.5 text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-95 disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* 聊天记录流 */}
              {chatTurns.length > 0 ? (
                <div className="space-y-3">
                  {chatTurns.map((turn) => (
                    <div key={turn.id} className="space-y-2">
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[#C8FF00] px-3.5 py-2 text-xs font-extrabold leading-relaxed text-zinc-950">
                          {turn.question}
                        </div>
                      </div>

                      <div className="rounded-2xl rounded-tl-md border border-white/10 bg-[#131823] p-3.5">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#C8FF00]/15 text-[#C8FF00]">
                            <Sparkles className="h-3 w-3" />
                          </span>
                          <div className="text-xs font-black leading-snug text-white">
                            {turn.answer.headline}
                          </div>
                        </div>

                        {turn.answer.points?.length > 0 && (
                          <ul className="mt-2.5 space-y-1.5">
                            {turn.answer.points.map((pt, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-[#0D1119] px-2.5 py-2 text-xs leading-relaxed text-zinc-200"
                              >
                                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 text-[10px] font-black tabular-nums text-[#C8FF00]">
                                  {idx + 1}
                                </span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {turn.answer.caution && (
                          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-2.5 py-2 text-[11px] font-semibold leading-snug text-amber-200">
                            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                            <span>避坑提醒：{turn.answer.caution}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                !chatLoading &&
                !chatError &&
                hasApiKey && (
                  <div className="rounded-3xl border border-dashed border-white/10 bg-[#0D1119]/70 px-4 py-6 text-center">
                    <MessageSquare className="mx-auto h-6 w-6 text-[#C8FF00]/80" />
                    <p className="mt-2 text-xs font-bold text-zinc-200">
                      随时提问动作规范、发力感觉或加片思路
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      聊过的伤病、偏好与器械条件会被自动记住，制定计划时直接参考
                    </p>
                  </div>
                )
              )}

              {chatLoading && (
                <div className="space-y-2">
                  {chatPendingQ && (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[#C8FF00]/85 px-3.5 py-2 text-xs font-extrabold leading-relaxed text-zinc-950">
                        {chatPendingQ}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#C8FF00]/25 bg-[#131823] px-3.5 py-3 text-xs font-bold text-zinc-200">
                    <Loader2 className="h-4 w-4 animate-spin text-[#C8FF00]" />
                    <span>教练正在整理专业解答...</span>
                  </div>
                </div>
              )}

              {!chatLoading && chatError && (
                <div className="rounded-2xl border border-red-500/35 bg-red-500/12 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold leading-relaxed text-red-200">
                        {chatError}
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        {chatPendingQ && (
                          <button
                            type="button"
                            onClick={() => runChatRequest(chatPendingQ)}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-[11px] font-bold text-white active:scale-95"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>重试</span>
                          </button>
                        )}
                        {(chatErrorCode === 'AUTH_INVALID' ||
                          chatErrorCode === 'INSUFFICIENT_BALANCE' ||
                          chatErrorCode === 'MISSING_KEY') && (
                          <button
                            type="button"
                            onClick={onGoConfigureKey}
                            className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#C8FF00] px-3 text-[11px] font-black text-zinc-950 active:scale-95"
                          >
                            去检查 API Key
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ================= 模式二：制定 / 调整训练计划（先专业问诊，再预览一键替换旧计划） ================= */
            <>
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold text-zinc-400">计划快捷指令</div>
                {(planTurns.length > 0 || planResult) && (
                  <button
                    type="button"
                    onClick={handleResetPlanSession}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>重新问诊</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {planQuickChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={planLoading}
                    onClick={() => {
                      setPlanInput(chip.prompt);
                      runPlanRequest(chip.prompt);
                    }}
                    className="rounded-full border border-white/12 bg-[#161C28] px-3 py-1.5 text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-95 disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {planLoading && (
                <div className="rounded-3xl border border-[#C8FF00]/25 bg-[#131823] p-5 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#C8FF00]" />
                  <div className="mt-2.5 text-sm font-extrabold text-white">
                    AI 私教正在结合你的历史对话与数据评估排课...
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                    当前需求：{lastPlanPrompt}
                  </p>
                </div>
              )}

              {!planLoading && planError && (
                <div className="rounded-2xl border border-red-500/35 bg-red-500/12 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold leading-relaxed text-red-200">
                        {planError}
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        {lastPlanPrompt && (
                          <button
                            type="button"
                            onClick={() => runPlanRequest(lastPlanPrompt)}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-[11px] font-bold text-white active:scale-95"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>重试</span>
                          </button>
                        )}
                        {(planErrorCode === 'AUTH_INVALID' ||
                          planErrorCode === 'INSUFFICIENT_BALANCE' ||
                          planErrorCode === 'MISSING_KEY') && (
                          <button
                            type="button"
                            onClick={onGoConfigureKey}
                            className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#C8FF00] px-3 text-[11px] font-black text-zinc-950 active:scale-95"
                          >
                            去检查 API Key
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* === 阶段 A：AI 私教专业问诊卡片（信息不全时先问清再出计划） === */}
              {!planLoading && isNeedInfo && (
                <section className="animate-slide-up space-y-3.5 rounded-3xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C8FF00]/15 text-[#C8FF00]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                        排课前专业问诊
                      </span>
                      <h3 className="mt-1 text-sm font-black leading-snug text-white">
                        {planResult.summary}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {planResult.questions.map((q, idx) => {
                      const picked = intakeSelections[q.id] || '';
                      return (
                        <div
                          key={q.id}
                          className="rounded-2xl border border-white/[0.07] bg-[#0C1017] p-3"
                        >
                          <div className="text-xs font-extrabold text-zinc-100">
                            <span className="mr-1.5 text-[#C8FF00]">{idx + 1}.</span>
                            {q.question}
                          </div>
                          {q.options?.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {q.options.map((opt) => {
                                const isSelected = picked === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setIntakeSelections((prev) => ({
                                        ...prev,
                                        [q.id]: isSelected ? '' : opt,
                                      }))
                                    }
                                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all active:scale-95 ${
                                      isSelected
                                        ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950'
                                        : 'border-white/10 bg-[#151B27] text-zinc-300 hover:border-white/25 hover:text-white'
                                    }`}
                                  >
                                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                    <span>{opt}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 自由补充输入框 */}
                  <input
                    type="text"
                    value={intakeExtraText}
                    onChange={(e) => setIntakeExtraText(e.target.value)}
                    placeholder="其他补充要求（选填）：如左肩轻微不适、重点想强化背宽..."
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-3 text-xs font-medium text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                  />

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSubmitIntakeAnswers}
                      className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>提交要求，生成专属计划</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runPlanRequest(
                          `${lastPlanPrompt || '帮我制定训练计划'}（跳过补充，请直接按我现有记录和档案出方案）`,
                          { forceGenerate: true }
                        )
                      }
                      className="flex h-9 w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-[11px] font-bold text-zinc-400 hover:text-zinc-200 active:scale-95"
                    >
                      跳过问诊，直接按现有数据生成
                    </button>
                  </div>
                </section>
              )}

              {/* === 阶段 B：最终计划点评 + 可视化预览 + 一键自动替换旧计划 === */}
              {!planLoading && planResult && !isNeedInfo && (
                <div className="space-y-3.5">
                  <section className="rounded-3xl border border-white/10 bg-[#131823] p-4">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#C8FF00]/15 text-[#C8FF00]">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <h3 className="text-sm font-black text-white">{planResult.summary}</h3>
                    </div>

                    {planResult.analysis?.length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {planResult.analysis.map((line, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-[#0D1119] px-3 py-2 text-xs leading-relaxed text-zinc-200"
                          >
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 text-[10px] font-black tabular-nums text-[#C8FF00]">
                              {idx + 1}
                            </span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {planAction && proposedPlans.length > 0 && (
                    <section className="rounded-3xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                              方案预览
                            </span>
                            <h3 className="text-sm font-black text-white">
                              {proposedPlans.length > 1
                                ? `已定制 ${proposedPlans.length} 套完整分化计划`
                                : planAction.mode === 'update_current' && activePlan
                                  ? `建议调整「${activePlan.name}」`
                                  : `专属方案：${proposedPlans[0].name}`}
                            </h3>
                          </div>
                          {planAction.reason && (
                            <p className="mt-1 text-[11px] leading-snug text-zinc-400">
                              {planAction.reason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 space-y-3">
                        {proposedPlans.map((plan, pIdx) => {
                          const showDiff =
                            isSinglePlanProposal &&
                            planAction.mode === 'update_current' &&
                            singleDiff;
                          const rows = showDiff ? singleDiff.items : plan.exercises;

                          return (
                            <div
                              key={`${plan.name}-${pIdx}`}
                              className="rounded-2xl border border-white/[0.08] bg-[#0C1017] p-3"
                            >
                              <div className="mb-2.5 flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: plan.color }}
                                  />
                                  <span className="truncate text-xs font-black text-white">
                                    {plan.name}
                                  </span>
                                </div>
                                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-zinc-400">
                                  {plan.exercises.length} 动作 ·{' '}
                                  {plan.exercises.reduce((s, e) => s + e.defaultSets, 0)} 组
                                </span>
                              </div>

                              <div className="space-y-1.5">
                                {rows.map((ex, eIdx) => (
                                  <div
                                    key={`${ex.name}-${eIdx}`}
                                    className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.05] bg-[#131823] px-2.5 py-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] font-bold tabular-nums text-zinc-500">
                                          {eIdx + 1}.
                                        </span>
                                        <span className="text-xs font-bold text-zinc-100">
                                          {ex.name}
                                        </span>
                                        {showDiff && ex.diffStatus === 'added' && (
                                          <span className="rounded bg-[#C8FF00]/18 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                                            新增
                                          </span>
                                        )}
                                        {showDiff && ex.diffStatus === 'sets_changed' && (
                                          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-amber-300">
                                            组数 {ex.prevSets}→{ex.defaultSets}
                                          </span>
                                        )}
                                        {!ex.matchedLibrary && (
                                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                                            自定义
                                          </span>
                                        )}
                                      </div>
                                      {ex.targetSets?.length > 0 && (
                                        <div className="mt-1 pl-3.5 text-[11px] font-semibold tabular-nums text-[#C8FF00]/90">
                                          {formatTargetSetsPreview(ex.targetSets)}
                                        </div>
                                      )}
                                      {ex.advice && (
                                        <div className="mt-0.5 pl-3.5 text-[11px] text-zinc-400">
                                          {ex.advice}
                                        </div>
                                      )}
                                    </div>

                                    <span className="shrink-0 rounded-lg bg-white/[0.06] px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-zinc-200">
                                      {ex.defaultSets} 组
                                    </span>
                                  </div>
                                ))}
                              </div>

                              {showDiff && singleDiff.removed.length > 0 && (
                                <div className="mt-2 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-zinc-500">
                                  应用到当前计划将替换/移除：
                                  <span className="text-zinc-300">
                                    {singleDiff.removed.map((r) => r.name).join('、')}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* 确认写入操作区：新建计划默认自动删除旧计划，免手动清理 */}
                      {appliedLabel ? (
                        <div className="mt-3.5 flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 py-2.5 text-xs font-extrabold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>{appliedLabel}</span>
                        </div>
                      ) : isSinglePlanProposal && planAction.mode === 'update_current' && activePlan ? (
                        <div className="mt-3.5 space-y-2">
                          <button
                            type="button"
                            onClick={handleClickApplyCurrent}
                            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                          >
                            <RefreshCw className="h-3.5 w-3.5 stroke-[2.6]" />
                            <span>应用到当前计划「{activePlan.name}」</span>
                          </button>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleClickReplaceAllPlans}
                              className="flex h-10 items-center justify-center gap-1 rounded-2xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-[0.98]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>清空旧计划换新</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleClickAppendPlans}
                              className="flex h-10 items-center justify-center gap-1 rounded-2xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-[0.98]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>保留旧计划追加</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3.5 space-y-2">
                          <button
                            type="button"
                            onClick={handleClickReplaceAllPlans}
                            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                          >
                            <RefreshCw className="h-4 w-4 stroke-[2.6]" />
                            <span>
                              确认生成并自动删除旧计划（写入 {proposedPlans.length} 套）
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handleClickAppendPlans}
                            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-300 hover:border-white/25 hover:text-white active:scale-[0.98]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>保留旧计划，仅追加这 {proposedPlans.length} 套</span>
                          </button>
                        </div>
                      )}

                      <p className="mt-2 text-center text-[10px] text-zinc-500">
                        自动删除旧计划仅清理顶部模板列表，所有历史打卡记录与战绩日历均完整保留
                      </p>
                    </section>
                  )}
                </div>
              )}

              {!planLoading && !planResult && !planError && hasApiKey && (
                <div className="rounded-3xl border border-dashed border-white/10 bg-[#0D1119]/70 px-4 py-6 text-center">
                  <ClipboardList className="mx-auto h-6 w-6 text-[#C8FF00]/80" />
                  <p className="mt-2 text-xs font-bold text-zinc-200">
                    告诉教练你的目标，AI 会结合以往对话先问全关键要求
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    确认方案后可一键自动清理旧计划并预填每组重量与次数
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* 底部自由提问输入栏 */}
        <form
          onSubmit={handleSubmitForm}
          className="border-t border-white/[0.08] bg-[#121620] px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={currentInputVal}
              onChange={(e) =>
                coachMode === 'chat'
                  ? setChatInput(e.target.value)
                  : setPlanInput(e.target.value)
              }
              disabled={isCurrentLoading}
              placeholder={
                coachMode === 'chat'
                  ? '问动作规范、呼吸发力、加片瓶颈...（不改计划）'
                  : isNeedInfo
                    ? '直接回复你的目标/天数/器械/伤病要求...'
                    : '描述想要的计划，如：一周4练增肌、单次60分钟...'
              }
              className="h-11 min-w-0 flex-1 rounded-2xl border border-white/12 bg-[#0B0E14] px-3.5 text-xs font-medium text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isCurrentLoading || !currentInputVal.trim()}
              aria-label="发送给 AI 教练"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-all active:scale-95 ${
                isCurrentLoading || !currentInputVal.trim()
                  ? 'cursor-not-allowed bg-white/[0.06] text-zinc-500'
                  : 'bg-[#C8FF00] text-zinc-950 shadow-[0_4px_16px_rgba(200,255,0,0.28)]'
              }`}
            >
              {isCurrentLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4 stroke-[2.4]" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
