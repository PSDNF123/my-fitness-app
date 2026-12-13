import {
  Flame,
  RotateCcw,
  Timer,
  Trophy,
  Zap,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Dumbbell,
  Sparkles,
  X,
  ArrowRight,
} from 'lucide-react';
import { useState } from 'react';
import { isLightThemeColor } from '../data/defaultPlans';
import { getExerciseNoteKey } from '../utils/exerciseStore';
import { getLastSets } from '../utils/history';
import ExerciseCard from './ExerciseCard';

const REST_PRESETS = [60, 90, 120];

function getTodayLabel() {
  const now = new Date();
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdays[now.getDay()]}`;
}

export default function TrainingView({
  plans,
  activePlan,
  allExercises,
  exerciseNotes,
  todayDate,
  todayWorkout,
  todayWorkoutsMap,
  workoutHistory,
  hasTemplateDiff,
  defaultRestSeconds,
  hasActiveTimer,
  showCoachOnboarding = false,
  hasApiKey = false,
  onSelectPlan,
  onOpenPlanManager,
  onOpenAiCoach,
  onStartCoachOnboarding,
  onDismissCoachOnboarding,
  onCycleDefaultRest,
  onUpdateSet,
  onToggleSetComplete,
  onAddSet,
  onRemoveSet,
  onViewTutorial,
  onOpenReplaceExercisePicker,
  onOpenAddExercisePicker,
  onRemoveTodayExercise,
  onSyncTodayToTemplate,
  onResetPlanProgress,
}) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const exercises = todayWorkout?.exercises || [];
  const planColor = activePlan?.color || '#C8FF00';
  const planColorDarkText = isLightThemeColor(planColor);

  const stats = exercises.reduce(
    (acc, ex) => {
      ex.sets.forEach((s) => {
        acc.totalSets += 1;
        if (s.completed) {
          acc.completedSets += 1;
          const w = parseFloat(s.weight) || 0;
          const r = parseInt(s.reps, 10) || 0;
          acc.volume += w * r;
        }
      });
      return acc;
    },
    { totalSets: 0, completedSets: 0, volume: 0 }
  );

  const progressPct =
    stats.totalSets > 0 ? Math.round((stats.completedSets / stats.totalSets) * 100) : 0;
  const planFinished = stats.totalSets > 0 && stats.completedSets === stats.totalSets;

  const handleConfirmReset = () => {
    onResetPlanProgress(activePlan.id);
    setConfirmingReset(false);
  };

  return (
    <div className={hasActiveTimer ? 'pb-52' : 'pb-24'}>
      {/* 顶部固定头部 + 横向胶囊计划切换栏 */}
      <header className="pt-safe-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D12]/92 pb-3 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 px-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
              <Zap className="h-3.5 w-3.5" style={{ color: planColor }} />
              <span>{getTodayLabel()}</span>
            </div>
            <h1 className="mt-0.5 text-xl font-black tracking-tight text-white">今日力训</h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenAiCoach}
              className="flex h-9 items-center gap-1.5 rounded-full border border-[#C8FF00]/35 bg-[#C8FF00]/12 px-3 text-xs font-extrabold text-[#C8FF00] transition-colors hover:bg-[#C8FF00]/20 active:scale-95"
              title="打开 AI 训练教练"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI 教练</span>
            </button>

            <button
              type="button"
              onClick={onCycleDefaultRest}
              className="flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-[#151A24] px-2.5 text-xs font-bold tabular-nums text-zinc-200 transition-colors hover:border-[#C8FF00]/40 active:scale-95"
              title="点击切换默认组间休息时长"
            >
              <Timer className="h-3.5 w-3.5 text-[#C8FF00]" />
              <span>休息 {defaultRestSeconds}s</span>
            </button>
          </div>
        </div>

        {/* 横向滑动胶囊标签栏 + 右侧固定「+ 管理」按钮 */}
        <div className="mt-3.5 flex items-center gap-2 px-4">
          <div className="relative min-w-0 flex-1">
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pr-3">
              {plans.map((plan) => {
                const isSelected = plan.id === activePlan.id;
                const session = todayWorkoutsMap[plan.id];
                const planDoneSets = session
                  ? session.exercises.reduce(
                      (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
                      0
                    )
                  : 0;
                const planTotalSets = session
                  ? session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0)
                  : plan.exercises.reduce((sum, ex) => sum + (Number(ex.defaultSets) || 4), 0);

                const useDarkText = isLightThemeColor(plan.color);

                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      onSelectPlan(plan.id);
                      setConfirmingReset(false);
                    }}
                    style={
                      isSelected
                        ? {
                            backgroundColor: plan.color,
                            borderColor: plan.color,
                            boxShadow: `0 4px 18px ${plan.color}40`,
                          }
                        : undefined
                    }
                    className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-extrabold transition-all active:scale-95 ${
                      isSelected
                        ? useDarkText
                          ? 'text-zinc-950'
                          : 'text-white'
                        : 'border-white/10 bg-[#141923] text-zinc-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: isSelected
                          ? useDarkText
                            ? '#09090B'
                            : '#FFFFFF'
                          : plan.color,
                      }}
                    />
                    <span className="whitespace-nowrap">{plan.name}</span>
                    {planDoneSets > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          isSelected
                            ? useDarkText
                              ? 'bg-black/15 text-zinc-950'
                              : 'bg-black/25 text-white'
                            : 'bg-white/[0.08] text-zinc-400'
                        }`}
                      >
                        {planDoneSets}/{planTotalSets}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-5 bg-gradient-to-l from-[#0B0D12] to-transparent" />
          </div>

          <button
            type="button"
            onClick={onOpenPlanManager}
            aria-label="打开训练计划管理"
            className="flex h-10 shrink-0 items-center gap-1 rounded-full border border-white/15 bg-[#171D29] px-3 text-xs font-extrabold text-zinc-100 shadow-sm transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-95"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.6] text-[#C8FF00]" />
            <span>管理</span>
          </button>
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="space-y-3.5 px-4 pt-4">
        {/* 新用户首页顶部轻量「开启 AI 私教初诊」引导条 */}
        {showCoachOnboarding && (
          <section className="animate-slide-up relative overflow-hidden rounded-2xl border border-[#C8FF00]/30 bg-gradient-to-r from-[#161E2B] via-[#131924] to-[#11151F] p-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8FF00]/15 text-[#C8FF00]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-black text-white">开启 AI 私教初诊</span>
                    <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                      30秒建档 · 深度定制
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                    {hasApiKey
                      ? '全面评估体型、恢复力与体态痛点，一键生成训/热/饮全案'
                      : '30秒录入体能档案，生成专属评估报告、训练计划与饮食目标'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onDismissCoachOnboarding}
                aria-label="暂时关闭初诊引导"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-300 active:scale-90"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 pl-11">
              <span className="text-[10px] font-semibold text-zinc-500">
                支持 4 步快选 + 1~3 轮 AI 针对性深挖
              </span>
              <button
                type="button"
                onClick={onStartCoachOnboarding}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-[#C8FF00] px-3 text-xs font-black text-zinc-950 shadow-[0_4px_14px_rgba(200,255,0,0.28)] active:scale-95"
              >
                <span>立即初诊</span>
                <ArrowRight className="h-3.5 w-3.5 stroke-[2.8]" />
              </button>
            </div>
          </section>
        )}

        {/* 今日计划进度概览卡 */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#171D29] via-[#131720] to-[#0E1118] p-4 shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-extrabold"
                  style={{
                    backgroundColor: `${planColor}22`,
                    color: planColor,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: planColor }}
                  />
                  当前计划
                </span>
                {planFinished && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                    <Trophy className="h-3 w-3" />
                    全部完成
                  </span>
                )}
              </div>
              <h2 className="mt-2 truncate text-lg font-black text-white">{activePlan.name}</h2>
              <p className="mt-0.5 text-xs tabular-nums text-zinc-400">
                今日共 {exercises.length} 个动作 · {stats.totalSets} 组目标
              </p>
            </div>

            <div className="shrink-0 text-right">
              <div
                className="text-2xl leading-none font-black tabular-nums"
                style={{ color: planColor }}
              >
                {progressPct}%
              </div>
              <div className="mt-1 text-[11px] font-medium tabular-nums text-zinc-400">
                {stats.completedSets} / {stats.totalSets} 组
              </div>
            </div>
          </div>

          <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor: planColor,
              }}
            />
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-300">
              <Flame className="h-4 w-4 text-orange-400" />
              <span className="text-zinc-400">已打卡容量</span>
              <span className="font-extrabold tabular-nums text-white">
                {Math.round(stats.volume).toLocaleString()} kg
              </span>
            </div>

            {stats.completedSets > 0 && (
              <div>
                {confirmingReset ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 active:scale-95"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      style={{ backgroundColor: planColor }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold active:scale-95 ${
                        planColorDarkText ? 'text-zinc-950' : 'text-white'
                      }`}
                    >
                      确认重置今日
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-white/20 hover:text-white active:scale-95"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>重置打卡</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 今日训练与模板不一致时的轻量同步提示条 */}
        {hasTemplateDiff && (
          <div className="animate-slide-up flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-amber-200">当前训练已调整</div>
                <div className="truncate text-[11px] text-amber-200/70">
                  动作或组数与「{activePlan.name}」模板不一致
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSyncTodayToTemplate}
              className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 shadow-sm transition-transform active:scale-95"
            >
              <RefreshCw className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>同步到模板</span>
            </button>
          </div>
        )}

        {/* 动作列表 */}
        {exercises.length > 0 ? (
          <div className="space-y-3.5">
            {exercises.map((exercise, idx) => {
              const lastSets = getLastSets(exercise, todayDate, workoutHistory);
              const noteKey = getExerciseNoteKey(exercise, allExercises);
              const noteText = noteKey ? exerciseNotes?.[noteKey] || '' : '';
              return (
                <ExerciseCard
                  key={exercise.id}
                  exercise={exercise}
                  exerciseIndex={idx}
                  allExercises={allExercises}
                  lastSets={lastSets}
                  noteText={noteText}
                  onUpdateSet={onUpdateSet}
                  onToggleSetComplete={onToggleSetComplete}
                  onAddSet={onAddSet}
                  onRemoveSet={onRemoveSet}
                  onViewTutorial={onViewTutorial}
                  onReplaceExercise={onOpenReplaceExercisePicker}
                  onRemoveExercise={onRemoveTodayExercise}
                />
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#12161F] px-6 py-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-zinc-400">
              <Dumbbell className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-zinc-200">今日训练暂无动作</p>
            <p className="mt-1 text-xs text-zinc-500">点击下方按钮从动作库添加动作</p>
          </div>
        )}

        {/* 底部「+ 添加动作」按钮（唤起全局动作选择抽屉） */}
        <button
          type="button"
          onClick={onOpenAddExercisePicker}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-[#11151E] text-xs font-extrabold text-zinc-200 transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>添加动作</span>
        </button>

        <p className="pt-1 text-center text-[11px] text-zinc-500">
          输入框浅灰数值为上次记录，留空直接打卡将自动回填
        </p>
      </main>
    </div>
  );
}

export { REST_PRESETS };
