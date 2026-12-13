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
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildCoachContext, requestAiCoach } from '../utils/deepseek';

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
  onCreatePlans,
  onApplyToCurrentPlan,
  onGoConfigureKey,
  onClose,
}) {
  const [promptInput, setPromptInput] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [result, setResult] = useState(null);
  const [appliedLabel, setAppliedLabel] = useState('');

  const scrollAreaRef = useRef(null);
  const hasApiKey = Boolean(String(apiKey || '').trim());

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

  const quickChips = useMemo(
    () => [
      {
        label: '分析瓶颈与加片建议',
        prompt:
          '请分析我近 14~30 天的训练记录和近 7 天饮食均值，指出当前瓶颈或薄弱环节，并给出具体动作的加片/次数进阶建议。',
      },
      {
        label: '优化当前计划',
        prompt: `请评估并优化我当前的「${activePlan?.name || '当前'}」训练计划（动作组合、先后顺序与组数是否合理），给出可直接应用到当前计划的调整版本。`,
      },
      {
        label: '生成一周 4 练上下肢分化',
        prompt:
          '请结合我现有动作库，生成一套科学的一周 4 练上下肢分化计划（上肢A、下肢A、上肢B、下肢B），优先使用动作库中已有动作，直接返回可新建的计划方案。',
      },
      {
        label: '训练与饮食匹配点评',
        prompt:
          '请结合我近 7 天的热量、蛋白质摄入和近期训练频率，评估恢复与营养是否匹配，并给出下两周执行重点。',
      },
    ],
    [activePlan?.name]
  );

  // 每次打开抽屉时仅清理临时错误，保留本次对话内刚生成的结果方便查看
  useEffect(() => {
    if (isOpen) {
      setError('');
      setErrorCode('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const runCoachRequest = async (text) => {
    const cleaned = String(text || '').trim();
    if (!cleaned || loading) return;

    if (!hasApiKey) {
      setError('尚未配置 DeepSeek API Key，请先前往「我的」页面填写。');
      setErrorCode('MISSING_KEY');
      return;
    }

    setLastPrompt(cleaned);
    setLoading(true);
    setError('');
    setErrorCode('');
    setAppliedLabel('');

    try {
      const response = await requestAiCoach({
        apiKey,
        userPrompt: cleaned,
        contextPayload: contextBundle.payload,
        allExercises,
      });
      setResult(response);
      setPromptInput('');
      setTimeout(() => {
        scrollAreaRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
    } catch (err) {
      setError(err?.message || 'AI 教练请求失败，请稍后重试。');
      setErrorCode(err?.code || '');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    runCoachRequest(promptInput);
  };

  const handleClickCreatePlans = () => {
    const plans = result?.planAction?.plans || [];
    if (plans.length === 0) return;
    onCreatePlans?.(plans);
    setAppliedLabel(plans.length > 1 ? `已新建 ${plans.length} 套计划` : `已新建「${plans[0].name}」`);
    onClose?.();
  };

  const handleClickApplyCurrent = () => {
    const firstPlan = result?.planAction?.plans?.[0];
    if (!firstPlan || !activePlan) return;
    onApplyToCurrentPlan?.(firstPlan);
    setAppliedLabel(`已更新「${activePlan.name}」`);
    onClose?.();
  };

  const planAction = result?.planAction || null;
  const proposedPlans = planAction?.plans || [];
  const isSinglePlanProposal = proposedPlans.length === 1;
  const singleDiff = isSinglePlanProposal
    ? computePlanDiff(proposedPlans[0], activePlan)
    : null;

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
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 pt-1 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#C8FF00]" />
              <h2 className="text-base font-black text-white">AI 训练教练</h2>
              <span className="rounded bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                DeepSeek
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              自动结合训练历史、饮食均值与动作库，先预览再确认写入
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

        {/* 上下文摘要条 */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-white/[0.06] bg-[#0B0E14]/80 px-4 py-2 text-[11px] font-semibold text-zinc-400">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
            <Dumbbell className="h-3 w-3 text-[#C8FF00]" />
            近30天 {contextBundle.meta.workoutDaysCount} 次训练
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
            <UtensilsCrossed className="h-3 w-3 text-sky-400" />
            {contextBundle.meta.dietTrackedDays > 0
              ? `7日均 ${contextBundle.meta.avgCalories}kcal / ${contextBundle.meta.avgProteinG}g蛋白`
              : '近7天暂无饮食记录'}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
            <Layers className="h-3 w-3 text-zinc-400" />
            动作库 {contextBundle.meta.catalogCount} 项
          </span>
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
                    尚未配置 DeepSeek API Key
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-200/80">
                    请在「我的」页面填入你的 DeepSeek API Key（仅存本机，不随备份导出），即可解锁 AI 分析与计划生成。
                  </p>
                  <button
                    type="button"
                    onClick={onGoConfigureKey}
                    className="mt-2.5 h-8 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 active:scale-95"
                  >
                    去「我的」页面配置
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 快捷指令胶囊 */}
          <div>
            <div className="mb-2 text-[11px] font-bold text-zinc-400">快捷指令</div>
            <div className="flex flex-wrap gap-2">
              {quickChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setPromptInput(chip.prompt);
                    runCoachRequest(chip.prompt);
                  }}
                  className="rounded-full border border-white/12 bg-[#161C28] px-3 py-1.5 text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-95 disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* 加载中状态 */}
          {loading && (
            <div className="rounded-3xl border border-[#C8FF00]/25 bg-[#131823] p-5 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#C8FF00]" />
              <div className="mt-2.5 text-sm font-extrabold text-white">
                AI 教练正在分析你的训练与饮食数据...
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                当前指令：{lastPrompt}
              </p>
            </div>
          )}

          {/* 错误提示 */}
          {!loading && error && (
            <div className="rounded-2xl border border-red-500/35 bg-red-500/12 p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold leading-relaxed text-red-200">{error}</div>
                  <div className="mt-2.5 flex items-center gap-2">
                    {lastPrompt && (
                      <button
                        type="button"
                        onClick={() => runCoachRequest(lastPrompt)}
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-[11px] font-bold text-white active:scale-95"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>重试</span>
                      </button>
                    )}
                    {(errorCode === 'AUTH_INVALID' ||
                      errorCode === 'INSUFFICIENT_BALANCE' ||
                      errorCode === 'MISSING_KEY') && (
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

          {/* AI 分析结果与计划预览卡片 */}
          {!loading && result && (
            <div className="space-y-3.5">
              {/* 1. 简洁点评卡片 */}
              <section className="rounded-3xl border border-white/10 bg-[#131823] p-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#C8FF00]/15 text-[#C8FF00]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-sm font-black text-white">{result.summary}</h3>
                </div>

                {result.analysis?.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {result.analysis.map((line, idx) => (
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

              {/* 2. 可视化动作/组数变更预览卡片（先预览再确认，绝不静默覆盖） */}
              {planAction && proposedPlans.length > 0 && (
                <section className="rounded-3xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                          变更预览
                        </span>
                        <h3 className="text-sm font-black text-white">
                          {proposedPlans.length > 1
                            ? `建议新建 ${proposedPlans.length} 套训练计划`
                            : planAction.mode === 'update_current' && activePlan
                              ? `建议调整「${activePlan.name}」`
                              : `建议方案：${proposedPlans[0].name}`}
                        </h3>
                      </div>
                      {planAction.reason && (
                        <p className="mt-1 text-[11px] leading-snug text-zinc-400">
                          {planAction.reason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 预览计划明细 */}
                  <div className="mt-3 space-y-3">
                    {proposedPlans.map((plan, pIdx) => {
                      const showDiff = isSinglePlanProposal && singleDiff;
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

                          {/* 单套计划与当前模板对比时，展示将被移除的动作提示 */}
                          {showDiff && singleDiff.removed.length > 0 && (
                            <div className="mt-2 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-zinc-500">
                              若应用到当前计划，将替换/移除：
                              <span className="text-zinc-300">
                                {singleDiff.removed.map((r) => r.name).join('、')}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 确认写入操作区 */}
                  {appliedLabel ? (
                    <div className="mt-3.5 flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 py-2.5 text-xs font-extrabold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{appliedLabel}</span>
                    </div>
                  ) : isSinglePlanProposal ? (
                    <div className="mt-3.5 space-y-2">
                      {planAction.mode === 'update_current' && activePlan ? (
                        <>
                          <button
                            type="button"
                            onClick={handleClickApplyCurrent}
                            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                          >
                            <RefreshCw className="h-3.5 w-3.5 stroke-[2.6]" />
                            <span>应用到当前计划「{activePlan.name}」</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleClickCreatePlans}
                            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-[0.98]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>改为一键新建计划</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleClickCreatePlans}
                            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                          >
                            <Plus className="h-4 w-4 stroke-[2.8]" />
                            <span>一键新建计划「{proposedPlans[0].name}」</span>
                          </button>
                          {activePlan && (
                            <button
                              type="button"
                              onClick={handleClickApplyCurrent}
                              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-[0.98]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>应用到当前计划「{activePlan.name}」</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3.5">
                      <button
                        type="button"
                        onClick={handleClickCreatePlans}
                        className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                      >
                        <Plus className="h-4 w-4 stroke-[2.8]" />
                        <span>一键新建全部 {proposedPlans.length} 套计划</span>
                      </button>
                    </div>
                  )}

                  <p className="mt-2 text-center text-[10px] text-zinc-500">
                    确认后将自动填入每组建议重量与次数，开练直接点 ✓ 打卡即可（仍可随时修改）
                  </p>
                </section>
              )}
            </div>
          )}

          {/* 初始空状态提示 */}
          {!loading && !result && !error && hasApiKey && (
            <div className="rounded-3xl border border-dashed border-white/10 bg-[#0D1119]/70 px-4 py-6 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-[#C8FF00]/80" />
              <p className="mt-2 text-xs font-bold text-zinc-200">
                点击上方快捷指令，或在底部输入你的训练诉求
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                例如：“卧推卡在 65kg 两周了怎么办？” 或 “帮我设计 45 分钟肩臂强化计划”
              </p>
            </div>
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
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              disabled={loading}
              placeholder="输入问题或计划需求，例如：生成三分化推拉腿..."
              className="h-11 min-w-0 flex-1 rounded-2xl border border-white/12 bg-[#0B0E14] px-3.5 text-xs font-medium text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !promptInput.trim()}
              aria-label="发送给 AI 教练"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-all active:scale-95 ${
                loading || !promptInput.trim()
                  ? 'cursor-not-allowed bg-white/[0.06] text-zinc-500'
                  : 'bg-[#C8FF00] text-zinc-950 shadow-[0_4px_16px_rgba(200,255,0,0.28)]'
              }`}
            >
              {loading ? (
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
