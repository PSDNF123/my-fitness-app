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
  UserCheck,
  ChevronDown,
  ChevronUp,
  Activity,
  Flame,
  Beef,
  Zap,
  HeartPulse,
  Target,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCoachContext,
  DEFAULT_COACH_PROFILE,
  inspectCoachProfileCompleteness,
  loadCoachHistory,
  loadCoachProfile,
  mergeCoachProfile,
  requestAiCoach,
  requestAiCoachChat,
  saveCoachHistory,
  saveCoachProfile,
} from '../utils/deepseek';
import { loadBodyProfile, saveBodyProfile } from '../utils/dietStore';
import CoachIntakeWizard from './CoachIntakeWizard';

const PROFILE_FIELD_META = [
  { key: 'bodyInfo', label: '身体基础', placeholder: '未记录（性别/年龄/身高/体重）' },
  { key: 'bodyType', label: '体型体脂', placeholder: '未记录（偏瘦/匀称/泡芙/超重）' },
  { key: 'experience', label: '训练水平', placeholder: '未记录（新手/入门/进阶/老手）' },
  { key: 'bigThree', label: '力量基准', placeholder: '未记录（卧推/深蹲/硬拉或新手）' },
  { key: 'goal', label: '核心目标', placeholder: '未记录（增肌/减脂保肌/重点部位）' },
  { key: 'scheduleAndEquip', label: '频次器械', placeholder: '未记录（每周天数/时长/健身房）' },
  { key: 'lifestyle', label: '作息恢复', placeholder: '未记录（久坐步数/睡眠/压力）' },
  { key: 'postureAndPain', label: '体态痛点', placeholder: '未记录（肩/腰/膝/体态受限）' },
  { key: 'dietHabit', label: '饮食场景', placeholder: '未记录（外卖/食堂/自炊/蛋白粉）' },
  { key: 'preference', label: '偏好补充', placeholder: '未记录（动作偏好/过往经验）' },
];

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
  initialMode = 'chat',
  startWithWizard = false,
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
  onSaveDietTargets,
  onCoachProfileChange,
  onShowToast,
  onGoConfigureKey,
  onClose,
}) {
  // 'chat'（纯咨询问答，绝不弹修改计划） | 'plan'（资深私教深度初诊 & 制定/调整计划）
  const [coachMode, setCoachMode] = useState(initialMode === 'plan' ? 'plan' : 'chat');
  const [showWizard, setShowWizard] = useState(Boolean(startWithWizard));
  const [wizardDismissedOnce, setWizardDismissedOnce] = useState(false);

  // 持久化的历史对话记忆与私教档案
  const initialHistory = useMemo(() => loadCoachHistory(), []);
  const [chatTurns, setChatTurns] = useState(initialHistory.chatTurns);
  const [planTurns, setPlanTurns] = useState(initialHistory.planTurns);
  const [coachProfile, setCoachProfile] = useState(() => loadCoachProfile());
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [lastReportExpanded, setLastReportExpanded] = useState(false);

  // === 咨询问答模式状态 ===
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatPendingQ, setChatPendingQ] = useState('');
  const [chatError, setChatError] = useState('');
  const [chatErrorCode, setChatErrorCode] = useState('');

  // === 制定/调整计划与初诊模式状态 ===
  const [planInput, setPlanInput] = useState('');
  const [lastPlanPrompt, setLastPlanPrompt] = useState('');
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');
  const [planErrorCode, setPlanErrorCode] = useState('');
  const [planResult, setPlanResult] = useState(null);
  const [intakeRound, setIntakeRound] = useState(0);
  const [appliedLabel, setAppliedLabel] = useState('');

  // 配套饮食目标微调与同步状态（严格预览确认后再写入饮食页）
  const [syncCalories, setSyncCalories] = useState('');
  const [syncProtein, setSyncProtein] = useState('');
  const [dietSynced, setDietSynced] = useState(false);

  // 私教深度追问：每道题同时支持点选选项 + 直接输入具体数值（{ [qId]: string }）
  const [intakeAnswers, setIntakeAnswers] = useState({});
  const [intakeExtraText, setIntakeExtraText] = useState('');

  const scrollAreaRef = useRef(null);
  const hasApiKey = Boolean(String(apiKey || '').trim());

  // 同步持久化对话历史
  useEffect(() => {
    saveCoachHistory({ chatTurns, planTurns });
  }, [chatTurns, planTurns]);

  const bodyProfile = useMemo(() => (isOpen ? loadBodyProfile() : {}), [isOpen]);
  const profileStatus = useMemo(
    () => inspectCoachProfileCompleteness(coachProfile, bodyProfile),
    [coachProfile, bodyProfile]
  );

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
        label: '量身定制基础训练计划',
        prompt:
          '请像专业私人教练一样，先全面了解我的身高体重、是否新手、三大项或常用力量水平、目标、时间器械与伤病，再为我定制一套最适合的基础训练计划。',
      },
      {
        label: '一周 4 练上下肢分化',
        prompt:
          '我想做一周 4 练上下肢分化计划，请先核实我缺失的身体数据、是否新手、三大项重量与伤病情况后再排课。',
      },
      {
        label: '三分化推拉腿计划',
        prompt:
          '我想做三分化推/拉/腿训练计划，请先问清我的基础身体数据、训练水平、三大项重量与伤病再精准配重。',
      },
      {
        label: `优化当前「${activePlan?.name || '当前'}」`,
        prompt: `请评估并优化我当前的「${activePlan?.name || '当前'}」训练计划（动作组合、顺序、组数与每组建议重量/次数）。`,
      },
    ],
    [activePlan?.name]
  );

  useEffect(() => {
    if (isOpen) {
      const freshProfile = loadCoachProfile();
      setChatError('');
      setChatErrorCode('');
      setPlanError('');
      setPlanErrorCode('');
      setCoachProfile(freshProfile);
      setCoachMode(initialMode === 'plan' ? 'plan' : 'chat');
      if (startWithWizard) {
        setShowWizard(true);
        setPlanResult(null);
      } else {
        setShowWizard(false);
      }
    }
  }, [isOpen, initialMode, startWithWizard]);

  if (!isOpen) return null;

  const applyProfileUpdate = (incomingProfile) => {
    if (!incomingProfile || typeof incomingProfile !== 'object') return coachProfile;
    const merged = mergeCoachProfile(coachProfile, incomingProfile);
    const saved = saveCoachProfile(merged);
    setCoachProfile(saved);
    onCoachProfileChange?.(saved);
    return saved;
  };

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
        coachProfile,
      });
      if (answer.updatedProfile) {
        applyProfileUpdate(answer.updatedProfile);
      }
      setChatTurns((prev) => [
        ...prev,
        {
          id: `turn-${Date.now()}`,
          question: cleaned,
          answer: {
            headline: answer.headline,
            points: answer.points,
            caution: answer.caution,
          },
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

  // === 执行制定 / 调整计划与初诊评估请求（绑定私教人格 + 1~3 轮深度追问 + 诊断报告与训饮联动） ===
  const runPlanRequest = async (
    text,
    {
      forceGenerate = false,
      roundOverride = null,
      structuredIntake = null,
      profileOverride = null,
    } = {}
  ) => {
    const cleaned = String(text || '').trim();
    if (!cleaned || planLoading) return;

    if (!hasApiKey) {
      setPlanError('请先在「我的」页面填入 API Key。');
      setPlanErrorCode('MISSING_KEY');
      return;
    }

    const activeRound = roundOverride !== null ? roundOverride : intakeRound;
    const activeCoachProfile = profileOverride || coachProfile;
    setLastPlanPrompt(cleaned);
    setPlanLoading(true);
    setPlanError('');
    setPlanErrorCode('');
    setAppliedLabel('');
    setDietSynced(false);

    const latestBodyProfile = loadBodyProfile();
    const basePlanTurns = roundOverride === 0 ? [] : planTurns;
    const nextTurnsBeforeCall = [
      ...basePlanTurns,
      { role: 'user', text: cleaned },
    ].slice(-10);

    try {
      const response = await requestAiCoach({
        apiKey,
        userPrompt: cleaned,
        contextPayload: contextBundle.payload,
        allExercises,
        bodyProfile: latestBodyProfile,
        coachProfile: activeCoachProfile,
        structuredIntake,
        chatTurns,
        planTurns: basePlanTurns,
        intakeRound: activeRound,
        forceGenerate,
      });

      let nextProfilePatch = response.updatedProfile ? { ...response.updatedProfile } : {};
      if (response.status === 'ready' && (response.assessment || response.measures || response.planAction)) {
        nextProfilePatch.assessmentDone = true;
        if (response.assessment || response.measures) {
          nextProfilePatch.latestAssessment = {
            updatedAt: todayDate || new Date().toISOString().slice(0, 10),
            levelTag: response.assessment?.levelTag || '',
            summary: response.summary || '',
            metrics: response.assessment?.metrics || null,
            priority: response.assessment?.priority || '',
            bottlenecks: response.assessment?.bottlenecks || [],
            measures: response.measures || null,
          };
        }
      }
      if (Object.keys(nextProfilePatch).length > 0) {
        const merged = mergeCoachProfile(activeCoachProfile, nextProfilePatch);
        const saved = saveCoachProfile(merged);
        setCoachProfile(saved);
        onCoachProfileChange?.(saved);
      }

      const coachNoteText =
        response.status === 'need_info'
          ? `${response.summary} ${response.questions.map((q) => q.question).join('；')}`
          : response.summary;

      setPlanTurns(
        [
          ...nextTurnsBeforeCall,
          { role: 'coach', text: coachNoteText },
        ].slice(-10)
      );
      setPlanResult(response);
      setShowWizard(false);
      setIntakeRound(response.status === 'need_info' ? activeRound + 1 : 0);
      setPlanInput('');
      setIntakeAnswers({});
      setIntakeExtraText('');

      if (response.measures?.nutritionPlan) {
        setSyncCalories(String(response.measures.nutritionPlan.calories || dietTargets.calories));
        setSyncProtein(String(response.measures.nutritionPlan.protein || dietTargets.protein));
      } else {
        setSyncCalories('');
        setSyncProtein('');
      }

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

  // 完成 4 步初诊建档卡片 -> 写入档案并联动 bodyProfile -> 启动 AI 深度追问
  const persistWizardBundle = (bundle) => {
    const mergedCoach = mergeCoachProfile(coachProfile, bundle.profilePatch);
    const savedCoach = saveCoachProfile(mergedCoach);
    setCoachProfile(savedCoach);
    onCoachProfileChange?.(savedCoach);

    const existingBody = loadBodyProfile();
    saveBodyProfile({
      ...existingBody,
      ...bundle.bodyProfilePatch,
    });
    return savedCoach;
  };

  const handleWizardSubmit = (bundle) => {
    const savedCoach = persistWizardBundle(bundle);
    setShowWizard(false);
    runPlanRequest(bundle.summaryPrompt, {
      roundOverride: 0,
      structuredIntake: bundle.structuredIntake,
      profileOverride: savedCoach,
    });
  };

  const handleWizardSaveDraftOnly = (bundle) => {
    persistWizardBundle(bundle);
    onShowToast?.('已保存初诊档案，填好 API Key 后即可直接生成评估', 'info');
  };

  // 提交本轮私教深度追问答案（最多 3 轮；随时可一键直出完整报告与方案）
  const handleSubmitIntakeAnswers = () => {
    const questions = planResult?.questions || [];
    const lines = [];
    questions.forEach((q) => {
      const ans = String(intakeAnswers[q.id] || '').trim();
      if (ans) {
        lines.push(`${q.question}：${ans}`);
      }
    });
    const extra = intakeExtraText.trim();
    if (extra) {
      lines.push(`额外补充：${extra}`);
    }

    if (lines.length === 0) {
      runPlanRequest('跳过补充，请直接根据我已有档案和训练记录生成完整评估报告与综合方案。', {
        forceGenerate: true,
      });
      return;
    }

    const answerPrompt = `以下是我的详细情况：\n${lines.join('\n')}`;
    runPlanRequest(answerPrompt, {
      forceGenerate: intakeRound >= 3,
      roundOverride: intakeRound,
    });
  };

  const handleConfirmSyncDietTargets = () => {
    const calNum = Math.round(Number(syncCalories));
    const proNum = Math.round(Number(syncProtein));
    if (Number.isNaN(calNum) || calNum < 500 || calNum > 10000) {
      onShowToast?.('请输入有效的每日热量（500~10000 kcal）', 'info');
      return;
    }
    if (Number.isNaN(proNum) || proNum < 20 || proNum > 500) {
      onShowToast?.('请输入有效的每日蛋白质（20~500 g）', 'info');
      return;
    }
    onSaveDietTargets?.({ calories: calNum, protein: proNum });
    setDietSynced(true);
  };

  const handleResetPlanSession = () => {
    setPlanTurns([]);
    setPlanResult(null);
    setPlanError('');
    setIntakeRound(0);
    setIntakeAnswers({});
    setIntakeExtraText('');
    setAppliedLabel('');
    setDietSynced(false);
  };

  const handleClearCoachProfile = () => {
    const empty = saveCoachProfile(DEFAULT_COACH_PROFILE);
    setCoachProfile(empty);
    onCoachProfileChange?.(empty);
    handleResetPlanSession();
    setShowWizard(true);
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    if (coachMode === 'chat') {
      runChatRequest(chatInput);
    } else {
      const answeringIntake = planResult?.status === 'need_info';
      setShowWizard(false);
      runPlanRequest(planInput, {
        forceGenerate: answeringIntake && intakeRound >= 3,
        roundOverride: answeringIntake ? intakeRound : 0,
      });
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
              <h2 className="text-base font-black text-white">AI 私人教练</h2>
              <span className="rounded bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                NSCA 专业排课
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {coachMode === 'chat'
                ? '纯答疑聊天：问动作规范/发力技巧，绝不弹改计划窗'
                : '4步快选建档 + 1~3轮深度追问 → 专业报告与训饮全案'}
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

        {/* 顶部双模式切换：咨询问答 | 初诊 / 制定计划 */}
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
              onClick={() => {
                setCoachMode('plan');
                if (
                  !coachProfile.assessmentDone &&
                  profileStatus.filledCount === 0 &&
                  !planResult &&
                  !planLoading &&
                  !wizardDismissedOnce
                ) {
                  setShowWizard(true);
                }
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                coachMode === 'plan'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>初诊 / 定制计划</span>
            </button>
          </div>
        </div>

        {/* 上下文记忆与数据摘要条 */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-white/[0.06] bg-[#0B0E14]/80 px-4 py-2 text-[11px] font-semibold text-zinc-400">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#C8FF00]/10 px-2 py-1 tabular-nums text-[#C8FF00]">
            <UserCheck className="h-3 w-3" />
            私教档案 {profileStatus.filledCount}/{profileStatus.totalCount}
          </span>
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
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 tabular-nums text-zinc-300">
              <Brain className="h-3 w-3 text-sky-300" />
              联动 {chatTurns.length} 条对话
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
                  常问问题（聊过的伤病/水平会自动沉淀到私教档案）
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
                      聊过的体重、是否新手、三大项或旧伤会被自动记住，排课时直接引用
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
            /* ================= 模式二：资深私教问诊 & 制定 / 调整计划 ================= */
            <>
              {/* 可折叠「我的私教训练档案」卡片 */}
              <div className="rounded-2xl border border-white/10 bg-[#131823]">
                <button
                  type="button"
                  onClick={() => setProfileExpanded((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <UserCheck className="h-4 w-4 shrink-0 text-[#C8FF00]" />
                    <span className="text-xs font-extrabold text-white">我的私教档案</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                        profileStatus.filledCount >= 6
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-[#C8FF00]/12 text-[#C8FF00]'
                      }`}
                    >
                      已掌握 {profileStatus.filledCount}/{profileStatus.totalCount} 维
                    </span>
                  </div>
                  {profileExpanded ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-zinc-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                </button>

                {profileExpanded && (
                  <div className="space-y-1.5 border-t border-white/[0.07] px-3.5 py-2.5">
                    {PROFILE_FIELD_META.map((item) => {
                      const val =
                        item.key === 'postureAndPain'
                          ? coachProfile.postureAndPain || coachProfile.injuries
                          : coachProfile[item.key];
                      return (
                        <div
                          key={item.key}
                          className="flex items-start justify-between gap-3 text-[11px]"
                        >
                          <span className="shrink-0 font-bold text-zinc-500">{item.label}</span>
                          <span
                            className={`text-right leading-snug ${
                              val ? 'font-semibold text-zinc-200' : 'text-zinc-600'
                            }`}
                          >
                            {val || item.placeholder}
                          </span>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileExpanded(false);
                          setPlanResult(null);
                          setShowWizard(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-2.5 py-1 text-[10px] font-extrabold text-[#C8FF00] active:scale-95"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>30秒重做初诊建档</span>
                      </button>
                      {profileStatus.filledCount > 0 && (
                        <button
                          type="button"
                          onClick={handleClearCoachProfile}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold text-red-300 active:scale-95"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>清空档案</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 最近一次初诊评估与练前激活快照（未展示新结果时方便随时回看） */}
              {!showWizard && !planResult && !planLoading && coachProfile.latestAssessment && (
                <div className="rounded-2xl border border-[#C8FF00]/20 bg-[#121824]">
                  <button
                    type="button"
                    onClick={() => setLastReportExpanded((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Activity className="h-4 w-4 shrink-0 text-[#C8FF00]" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-white">
                          上次初诊：{coachProfile.latestAssessment.levelTag || '已完成评估'}
                        </div>
                        {coachProfile.latestAssessment.updatedAt && (
                          <div className="text-[10px] text-zinc-500">
                            更新于 {coachProfile.latestAssessment.updatedAt} · 点击查看练前激活与进阶规则
                          </div>
                        )}
                      </div>
                    </div>
                    {lastReportExpanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                    )}
                  </button>

                  {lastReportExpanded && (
                    <div className="space-y-2.5 border-t border-white/[0.07] px-3.5 py-3 text-xs">
                      {coachProfile.latestAssessment.priority && (
                        <div className="rounded-xl border border-[#C8FF00]/20 bg-[#C8FF00]/[0.07] px-3 py-2 text-[11px] font-semibold text-[#D8FF5C]">
                          阶段重点：{coachProfile.latestAssessment.priority}
                        </div>
                      )}
                      {coachProfile.latestAssessment.measures?.warmupActivation?.length > 0 && (
                        <div>
                          <div className="mb-1 text-[11px] font-bold text-zinc-400">
                            练前 5 分钟激活清单
                          </div>
                          <ul className="space-y-1">
                            {coachProfile.latestAssessment.measures.warmupActivation.map((item, i) => (
                              <li
                                key={i}
                                className="rounded-lg bg-[#0B0E14] px-2.5 py-1.5 text-[11px] text-zinc-200"
                              >
                                • {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {coachProfile.latestAssessment.measures?.progressionRule && (
                        <div className="rounded-xl border border-white/[0.06] bg-[#0B0E14] px-3 py-2 text-[11px] leading-relaxed text-zinc-300">
                          <span className="font-bold text-[#C8FF00]">4周进阶：</span>
                          {coachProfile.latestAssessment.measures.progressionRule}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 4 步快选初诊建档卡片（30~45秒采集静态底数，再进入 AI 1~3 轮深挖） */}
              {showWizard && !planLoading && (
                <CoachIntakeWizard
                  initialBodyProfile={bodyProfile}
                  initialCoachProfile={coachProfile}
                  hasApiKey={hasApiKey}
                  disabled={planLoading}
                  onGoConfigureKey={onGoConfigureKey}
                  onSkip={() => {
                    setShowWizard(false);
                    setWizardDismissedOnce(true);
                  }}
                  onSaveDraftOnly={handleWizardSaveDraftOnly}
                  onSubmit={handleWizardSubmit}
                />
              )}

              {!showWizard && (
                <>
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-bold text-zinc-400">快捷初诊 / 排课入口</div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPlanResult(null);
                          setShowWizard(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#C8FF00] hover:underline"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>4步快选初诊</span>
                      </button>
                      {(planTurns.length > 0 || planResult) && (
                        <button
                          type="button"
                          onClick={handleResetPlanSession}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-300"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>重开本轮</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {planQuickChips.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={planLoading}
                        onClick={() => {
                          if (chip.label === '量身定制基础训练计划') {
                            setPlanResult(null);
                            setShowWizard(true);
                            return;
                          }
                          setPlanInput(chip.prompt);
                          runPlanRequest(chip.prompt, { roundOverride: 0 });
                        }}
                        className="rounded-full border border-white/12 bg-[#161C28] px-3 py-1.5 text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-95 disabled:opacity-50"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {planLoading && (
                <div className="rounded-3xl border border-[#C8FF00]/25 bg-[#131823] p-5 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#C8FF00]" />
                  <div className="mt-2.5 text-sm font-extrabold text-white">
                    私教正在评估你的体能档案并制定方案...
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                    当前内容：{lastPlanPrompt}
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

              {/* === 阶段 A：NSCA 资深私教针对性深度追问卡片（1~3 轮，点选胶囊 + 手填数值双支持） === */}
              {!planLoading && !showWizard && isNeedInfo && (
                <section className="animate-slide-up space-y-3.5 rounded-3xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C8FF00]/15 text-[#C8FF00]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                          私教深度追问 · 第 {Math.min(3, Math.max(1, intakeRound))}/3 轮
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3].map((r) => (
                            <span
                              key={r}
                              className={`h-1.5 w-4 rounded-full ${
                                r <= intakeRound ? 'bg-[#C8FF00]' : 'bg-white/12'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <h3 className="mt-1 text-sm font-black leading-snug text-white">
                        {planResult.summary}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {planResult.questions.map((q, idx) => {
                      const currentAnswer = intakeAnswers[q.id] || '';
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
                                const isSelected = currentAnswer === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setIntakeAnswers((prev) => ({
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

                          {/* 每道题支持直接手填精确数据（具体痛感场景、常用重量、饮食痛点等） */}
                          <input
                            type="text"
                            value={currentAnswer}
                            onChange={(e) =>
                              setIntakeAnswers((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder={q.inputPlaceholder || '也可直接输入具体数值或情况'}
                            className="mt-2 h-9 w-full rounded-xl border border-white/10 bg-[#121722] px-3 text-xs font-medium text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* 额外自由补充 */}
                  <input
                    type="text"
                    value={intakeExtraText}
                    onChange={(e) => setIntakeExtraText(e.target.value)}
                    placeholder="其他补充（选填）：如偏爱的动作、忌讳动作、作息情况..."
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-3 text-xs font-medium text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                  />

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSubmitIntakeAnswers}
                      className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {intakeRound >= 3
                          ? '提交并生成完整初诊报告与方案'
                          : '提交回复（继续深挖或生成报告）'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runPlanRequest(
                          `${lastPlanPrompt || '帮我生成专属评估报告与综合方案'}（我已说清楚，请直接按已有档案与对话生成最终初诊报告、练前激活、饮食目标与训练计划）`,
                          { forceGenerate: true }
                        )
                      }
                      className="flex h-9 w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-[11px] font-bold text-zinc-400 hover:text-zinc-200 active:scale-95"
                    >
                      我已说清楚，直接生成评估与方案
                    </button>
                  </div>
                </section>
              )}

              {/* === 阶段 B：专业初诊评估报告 + 练前激活/4周进阶 + 配套饮食一键同步 + 定制计划预览 === */}
              {!planLoading && !showWizard && planResult && !isNeedInfo && (
                <div className="space-y-3.5">
                  {/* B1. 个人体能与形体初诊评估报告卡片 */}
                  <section className="rounded-3xl border border-[#C8FF00]/25 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C8FF00]/15 text-[#C8FF00]">
                        <Activity className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                            个人初诊评估报告
                          </span>
                          {planResult.assessment?.levelTag && (
                            <span className="rounded bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold text-zinc-200">
                              {planResult.assessment.levelTag}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-sm font-black leading-snug text-white">
                          {planResult.summary}
                        </h3>
                      </div>
                    </div>

                    {/* 量化代谢与容量推算 4 格卡片 */}
                    {planResult.assessment?.metrics && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        {[
                          { label: 'BMI 评估', value: planResult.assessment.metrics.bmi },
                          { label: '估算基础代谢 BMR', value: planResult.assessment.metrics.estimatedBmr },
                          { label: '估算日消耗 TDEE', value: planResult.assessment.metrics.estimatedTdee },
                          { label: '周容量建议', value: planResult.assessment.metrics.weeklyVolumeNote },
                        ]
                          .filter((m) => m.value)
                          .map((metric) => (
                            <div
                              key={metric.label}
                              className="rounded-xl border border-white/[0.06] bg-[#0B0E14] px-2.5 py-2"
                            >
                              <div className="text-[10px] font-semibold text-zinc-500">
                                {metric.label}
                              </div>
                              <div className="mt-0.5 text-xs font-black tabular-nums text-zinc-100">
                                {metric.value}
                              </div>
                            </div>
                          ))}
                      </div>
                    )}

                    {/* 前 4 周核心优先级 */}
                    {planResult.assessment?.priority && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#C8FF00]/20 bg-[#C8FF00]/[0.07] px-3 py-2 text-xs leading-relaxed text-[#D8FF5C]">
                        <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]" />
                        <span>
                          <strong className="font-black">阶段第一优先级：</strong>
                          {planResult.assessment.priority}
                        </span>
                      </div>
                    )}

                    {/* 核心瓶颈诊断 */}
                    {planResult.assessment?.bottlenecks?.length > 0 && (
                      <div className="mt-3">
                        <div className="mb-1.5 text-[11px] font-bold text-zinc-400">
                          核心瓶颈与风险诊断
                        </div>
                        <ul className="space-y-1.5">
                          {planResult.assessment.bottlenecks.map((line, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-[#0D1119] px-3 py-2 text-xs leading-relaxed text-zinc-200"
                            >
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[10px] font-black tabular-nums text-amber-300">
                                {idx + 1}
                              </span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 排课与配重补充点评 */}
                    {planResult.analysis?.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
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

                  {/* B2. 练前激活、4 周进阶与恢复措施卡片 */}
                  {planResult.measures &&
                    (planResult.measures.splitLogic ||
                      planResult.measures.warmupActivation?.length > 0 ||
                      planResult.measures.progressionRule ||
                      planResult.measures.recoveryGuidelines?.length > 0) && (
                      <section className="space-y-3 rounded-3xl border border-white/10 bg-[#131823] p-4">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                            <HeartPulse className="h-3.5 w-3.5" />
                          </span>
                          <h3 className="text-sm font-black text-white">练前激活 · 进阶与恢复措施</h3>
                        </div>

                        {planResult.measures.splitLogic && (
                          <div className="rounded-xl border border-white/[0.06] bg-[#0C1017] px-3 py-2.5 text-xs leading-relaxed text-zinc-200">
                            <span className="font-extrabold text-[#C8FF00]">周排期与分化：</span>
                            {planResult.measures.splitLogic}
                          </div>
                        )}

                        {planResult.measures.warmupActivation?.length > 0 && (
                          <div>
                            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-zinc-400">
                              <Zap className="h-3 w-3 text-[#C8FF00]" />
                              <span>练前 5 分钟针对性热身与激活</span>
                            </div>
                            <ul className="space-y-1.5">
                              {planResult.measures.warmupActivation.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-[#0C1017] px-3 py-2 text-xs leading-relaxed text-zinc-200"
                                >
                                  <span className="mt-0.5 text-[#C8FF00]">•</span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {planResult.measures.progressionRule && (
                          <div className="rounded-xl border border-white/[0.06] bg-[#0C1017] px-3 py-2.5 text-xs leading-relaxed text-zinc-200">
                            <span className="font-extrabold text-sky-300">4 周双渐进加片规则：</span>
                            {planResult.measures.progressionRule}
                          </div>
                        )}

                        {planResult.measures.recoveryGuidelines?.length > 0 && (
                          <div className="rounded-xl border border-white/[0.06] bg-[#0C1017] px-3 py-2.5">
                            <div className="mb-1 text-[11px] font-extrabold text-emerald-300">
                              恢复与作息底线
                            </div>
                            <ul className="space-y-1 text-xs leading-relaxed text-zinc-300">
                              {planResult.measures.recoveryGuidelines.map((g, idx) => (
                                <li key={idx}>• {g}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </section>
                    )}

                  {/* B3. 配套饮食方案与一键同步到饮食页（严格可微调 + 手动确认后写入） */}
                  {planResult.measures?.nutritionPlan && (
                    <section className="space-y-3 rounded-3xl border border-sky-400/25 bg-gradient-to-b from-[#131C28] to-[#10151F] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                            <UtensilsCrossed className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <h3 className="text-sm font-black text-white">配套饮食目标</h3>
                            <p className="text-[10px] text-zinc-400">可微调后一键同步至「饮食」页</p>
                          </div>
                        </div>
                        {(planResult.measures.nutritionPlan.carbs > 0 ||
                          planResult.measures.nutritionPlan.fat > 0) && (
                          <span className="rounded-lg bg-white/[0.06] px-2 py-1 text-[10px] font-bold tabular-nums text-zinc-300">
                            碳 {planResult.measures.nutritionPlan.carbs}g · 脂{' '}
                            {planResult.measures.nutritionPlan.fat}g
                          </span>
                        )}
                      </div>

                      {planResult.measures.nutritionPlan.strategy && (
                        <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-xs leading-relaxed text-sky-200">
                          {planResult.measures.nutritionPlan.strategy}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-zinc-300">
                            <Flame className="h-3 w-3 text-orange-400" />
                            <span>每日目标热量 (kcal)</span>
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            min="500"
                            max="10000"
                            value={syncCalories}
                            onChange={(e) => {
                              setSyncCalories(e.target.value);
                              setDietSynced(false);
                            }}
                            className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-3 text-base font-black tabular-nums text-[#C8FF00] outline-none focus:border-[#C8FF00]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-zinc-300">
                            <Beef className="h-3 w-3 text-sky-400" />
                            <span>每日蛋白质 (g)</span>
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            min="20"
                            max="500"
                            value={syncProtein}
                            onChange={(e) => {
                              setSyncProtein(e.target.value);
                              setDietSynced(false);
                            }}
                            className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-3 text-base font-black tabular-nums text-sky-300 outline-none focus:border-[#C8FF00]"
                          />
                        </div>
                      </div>

                      {planResult.measures.nutritionPlan.actionableRules?.length > 0 && (
                        <ul className="space-y-1.5">
                          {planResult.measures.nutritionPlan.actionableRules.map((rule, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-[#0B0E14] px-3 py-2 text-xs leading-relaxed text-zinc-200"
                            >
                              <span className="mt-0.5 text-sky-400">•</span>
                              <span>{rule}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {dietSynced ? (
                        <div className="flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 text-xs font-extrabold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            已同步至饮食页目标（{syncCalories} kcal / {syncProtein}g 蛋白）
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleConfirmSyncDietTargets}
                          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-sky-400/40 bg-sky-400/15 text-xs font-black text-sky-200 transition-colors hover:bg-sky-400/25 active:scale-[0.98]"
                        >
                          <Check className="h-4 w-4 stroke-[2.8]" />
                          <span>一键同步热量与蛋白质到饮食页</span>
                        </button>
                      )}
                    </section>
                  )}

                  {planAction && proposedPlans.length > 0 && (
                    <section className="rounded-3xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                              定制方案预览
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

              {!planLoading && !showWizard && !planResult && !planError && hasApiKey && (
                <div className="rounded-3xl border border-dashed border-white/10 bg-[#0D1119]/70 px-4 py-6 text-center">
                  <ClipboardList className="mx-auto h-6 w-6 text-[#C8FF00]/80" />
                  <p className="mt-2 text-xs font-bold text-zinc-200">
                    点击「4步快选初诊」或下方直接告诉教练你的需求
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    先用 30 秒采集体型、作息与体态痛点，再由 AI 深度追问 1~3 轮输出完整评估与训饮方案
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
                    ? '也可直接在这里用一句话回复你的身高体重/三大项/伤病...'
                    : '告诉教练你的想法，如：我是新手75kg想一周3练减脂...'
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
