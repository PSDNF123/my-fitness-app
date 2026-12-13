import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Copy,
  Minus,
  Pencil,
  Plus,
  Trash2,
  X,
  Dumbbell,
  AlertTriangle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { isLightThemeColor, PLAN_THEME_COLORS } from '../data/defaultPlans';
import { findExerciseInAll, getMuscleGroupFromAll } from '../utils/exerciseStore';
import { generateId } from '../utils/storage';
import ExercisePickerModal from './ExercisePickerModal';

export default function PlanManagerModal({
  isOpen,
  plans,
  activePlanId,
  allExercises,
  onClose,
  onSelectPlan,
  onReorderPlan,
  onDuplicatePlan,
  onDeletePlan,
  onSavePlan,
}) {
  // 'list' | 'form'
  const [mode, setMode] = useState('list');
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // 表单状态
  const [nameInput, setNameInput] = useState('');
  const [colorInput, setColorInput] = useState(PLAN_THEME_COLORS[0].hex);
  const [exercisesInput, setExercisesInput] = useState([]);
  const [formError, setFormError] = useState('');

  // 模板内动作选择抽屉状态：{ isOpen, action: 'add' | 'replace', targetRowId?, defaultMuscleGroup, currentExerciseId? }
  const [pickerState, setPickerState] = useState({
    isOpen: false,
    action: 'add',
    targetRowId: null,
    targetName: '',
    defaultMuscleGroup: '全部',
    currentExerciseId: null,
  });

  useEffect(() => {
    if (isOpen) {
      setMode('list');
      setEditingPlanId(null);
      setConfirmDeleteId(null);
      setFormError('');
      setPickerState((prev) => ({ ...prev, isOpen: false }));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const openCreateForm = () => {
    const nextColor =
      PLAN_THEME_COLORS[plans.length % PLAN_THEME_COLORS.length]?.hex ||
      PLAN_THEME_COLORS[0].hex;
    setEditingPlanId(null);
    setNameInput('');
    setColorInput(nextColor);
    setExercisesInput([]);
    setFormError('');
    setConfirmDeleteId(null);
    setMode('form');
  };

  const openEditForm = (plan) => {
    setEditingPlanId(plan.id);
    setNameInput(plan.name);
    setColorInput(plan.color || PLAN_THEME_COLORS[0].hex);
    setExercisesInput(
      plan.exercises.map((ex) => ({
        ...ex,
        defaultSets: Number(ex.defaultSets) || 4,
      }))
    );
    setFormError('');
    setConfirmDeleteId(null);
    setMode('form');
  };

  const handleExerciseSetsDelta = (id, delta) => {
    setExercisesInput((prev) =>
      prev.map((ex) => {
        if (ex.id !== id) return ex;
        const nextSets = Math.max(1, Math.min(12, (Number(ex.defaultSets) || 4) + delta));
        return { ...ex, defaultSets: nextSets };
      })
    );
  };

  const handleMoveExercise = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= exercisesInput.length) return;
    setExercisesInput((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleRemoveExerciseRow = (id) => {
    setExercisesInput((prev) => prev.filter((ex) => ex.id !== id));
  };

  const openAddExercisePicker = () => {
    setPickerState({
      isOpen: true,
      action: 'add',
      targetRowId: null,
      targetName: '',
      defaultMuscleGroup: '全部',
      currentExerciseId: null,
    });
  };

  const openReplaceExercisePicker = (ex) => {
    setPickerState({
      isOpen: true,
      action: 'replace',
      targetRowId: ex.id,
      targetName: ex.name,
      defaultMuscleGroup: getMuscleGroupFromAll(ex, allExercises),
      currentExerciseId: ex.exerciseId || null,
    });
  };

  const handlePickedExercise = (picked) => {
    if (!picked || !picked.name) return;

    const libEx = findExerciseInAll(picked, allExercises);
    const nextMeta = {
      exerciseId: picked.exerciseId || undefined,
      name: picked.name.trim(),
      muscle: picked.subMuscle || libEx?.subMuscle || picked.muscleGroup || '',
      equipment: picked.equipment || libEx?.equipment || '',
    };

    if (pickerState.action === 'replace' && pickerState.targetRowId) {
      setExercisesInput((prev) =>
        prev.map((ex) =>
          ex.id === pickerState.targetRowId
            ? {
                ...ex,
                ...nextMeta,
              }
            : ex
        )
      );
    } else {
      setExercisesInput((prev) => [
        ...prev,
        {
          id: generateId('tpl-ex'),
          defaultSets: 4,
          ...nextMeta,
        },
      ]);
    }

    if (formError) setFormError('');
    setPickerState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError('请输入计划名称（如：手肩日、推拉腿-推日）');
      return;
    }

    if (exercisesInput.length === 0) {
      setFormError('请点击「+ 从动作库添加」至少选择 1 个动作');
      return;
    }

    const cleanedExercises = exercisesInput.map((ex) => ({
      id: ex.id || generateId('tpl-ex'),
      name: ex.name.trim(),
      defaultSets: Math.max(1, Math.min(12, Number(ex.defaultSets) || 4)),
      ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
      ...(ex.muscle ? { muscle: ex.muscle } : {}),
      ...(ex.equipment ? { equipment: ex.equipment } : {}),
    }));

    onSavePlan(
      {
        id: editingPlanId || generateId('plan'),
        name: trimmedName,
        color: colorInput,
        exercises: cleanedExercises,
      },
      Boolean(editingPlanId)
    );

    setMode('list');
    setEditingPlanId(null);
    setFormError('');
  };

  const selectedColorDarkText = isLightThemeColor(colorInput);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
        <button
          type="button"
          aria-label="关闭计划管理"
          onClick={onClose}
          className="absolute inset-0 h-full w-full cursor-default"
        />

        <div
          role="dialog"
          aria-modal="true"
          aria-label={mode === 'list' ? '管理训练计划' : editingPlanId ? '编辑训练计划' : '新建训练计划'}
          className="animate-slide-up relative z-10 flex max-h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="flex justify-center pt-2.5 pb-1">
            <span className="h-1 w-10 rounded-full bg-white/15" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
            {mode === 'list' ? (
              <div>
                <h2 className="text-lg font-black tracking-tight text-white">训练计划管理</h2>
                <p className="text-[11px] text-zinc-400">
                  共 {plans.length} 套模板 · 支持排序、复制、编辑与新建
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('list');
                  setFormError('');
                }}
                className="flex items-center gap-2 text-left text-zinc-200 transition-colors hover:text-white active:scale-95"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06]">
                  <ArrowLeft className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-black text-white">
                    {editingPlanId ? '编辑训练计划' : '新建训练计划'}
                  </h2>
                  <p className="text-[11px] text-zinc-400">从动作库选配动作与默认组数</p>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 transition-colors hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {mode === 'list' ? (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {plans.map((plan, idx) => {
                  const isActive = plan.id === activePlanId;
                  const totalDefaultSets = plan.exercises.reduce(
                    (sum, ex) => sum + (Number(ex.defaultSets) || 4),
                    0
                  );
                  const isConfirming = confirmDeleteId === plan.id;
                  const canDelete = plans.length > 1;

                  return (
                    <div
                      key={plan.id}
                      className={`rounded-2xl border p-3.5 transition-all ${
                        isActive
                          ? 'border-white/20 bg-[#171D29]'
                          : 'border-white/[0.08] bg-[#131720]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPlan(plan.id);
                            onClose();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span
                            className="h-9 w-1.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: plan.color,
                              boxShadow: `0 0 12px ${plan.color}88`,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-[15px] font-extrabold text-white">
                                {plan.name}
                              </span>
                              {isActive && (
                                <span
                                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold"
                                  style={{
                                    backgroundColor: `${plan.color}22`,
                                    color: plan.color,
                                  }}
                                >
                                  当前
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs tabular-nums text-zinc-400">
                              {plan.exercises.length} 个动作 · 默认 {totalDefaultSets} 组
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderPlan(idx, -1)}
                            aria-label={`上移 ${plan.name}`}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors active:scale-90 ${
                              idx === 0
                                ? 'cursor-not-allowed border-white/5 bg-white/[0.02] text-zinc-600'
                                : 'border-white/10 bg-[#1C2331] text-zinc-300 hover:text-white'
                            }`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === plans.length - 1}
                            onClick={() => onReorderPlan(idx, 1)}
                            aria-label={`下移 ${plan.name}`}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors active:scale-90 ${
                              idx === plans.length - 1
                                ? 'cursor-not-allowed border-white/5 bg-white/[0.02] text-zinc-600'
                                : 'border-white/10 bg-[#1C2331] text-zinc-300 hover:text-white'
                            }`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {plan.exercises.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 pl-4">
                          {plan.exercises.slice(0, 4).map((ex) => (
                            <span
                              key={ex.id}
                              className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-zinc-300"
                            >
                              {ex.name} · {ex.defaultSets}组
                            </span>
                          ))}
                          {plan.exercises.length > 4 && (
                            <span className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-500">
                              +{plan.exercises.length - 4}
                            </span>
                          )}
                        </div>
                      )}

                      {isConfirming ? (
                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-red-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>确认删除「{plan.name}」？</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 active:scale-95"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePlan(plan.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
                            >
                              确认删除
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-2.5">
                          <button
                            type="button"
                            onClick={() => onDuplicatePlan(plan.id)}
                            className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1017] text-xs font-semibold text-zinc-300 transition-colors hover:border-white/20 hover:text-white active:scale-95"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>复制</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(plan)}
                            className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1017] text-xs font-semibold text-zinc-200 transition-colors hover:border-[#C8FF00]/40 hover:text-[#C8FF00] active:scale-95"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>编辑</span>
                          </button>
                          <button
                            type="button"
                            disabled={!canDelete}
                            onClick={() => canDelete && setConfirmDeleteId(plan.id)}
                            title={canDelete ? '删除计划' : '至少保留 1 个训练计划'}
                            className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors active:scale-95 ${
                              canDelete
                                ? 'border-white/10 bg-[#0D1017] text-zinc-400 hover:border-red-500/40 hover:text-red-400'
                                : 'cursor-not-allowed border-white/5 bg-white/[0.02] text-zinc-600'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>删除</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-white/[0.08] bg-[#0C0F16] px-4 py-3.5">
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] text-sm font-black text-zinc-950 shadow-[0_6px_24px_rgba(200,255,0,0.28)] transition-transform active:scale-[0.98]"
                >
                  <Plus className="h-5 w-5 stroke-[2.6]" />
                  <span>新建训练计划</span>
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmitForm} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
                {/* 计划名称 */}
                <div>
                  <label
                    htmlFor="plan-name-input"
                    className="mb-1.5 block text-xs font-bold text-zinc-300"
                  >
                    计划名称
                  </label>
                  <input
                    id="plan-name-input"
                    type="text"
                    maxLength={20}
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="例如：手肩日、推拉腿-推日、上肢强化"
                    className="h-12 w-full rounded-2xl border border-white/15 bg-[#151A24] px-3.5 text-sm font-bold text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00]"
                  />
                </div>

                {/* 主题强调色 */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-300">主题强调色</span>
                    <span className="text-[11px] font-semibold text-zinc-400">
                      {PLAN_THEME_COLORS.find((c) => c.hex === colorInput)?.name || '自定义色'}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-2.5">
                    {PLAN_THEME_COLORS.map((swatch) => {
                      const selected = swatch.hex === colorInput;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => setColorInput(swatch.hex)}
                          aria-label={`选择主题色 ${swatch.name}`}
                          className={`relative flex h-11 items-center justify-center rounded-2xl transition-transform active:scale-90 ${
                            selected
                              ? 'scale-105 ring-2 ring-white ring-offset-2 ring-offset-[#0F131B]'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {selected && (
                            <Check
                              className={`h-5 w-5 stroke-[3] ${
                                swatch.darkText ? 'text-zinc-950' : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 动作列表配置（从动作库添加 / 替换 / 调组数 / 排序 / 删除） */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-zinc-300">
                      <Dumbbell className="h-3.5 w-3.5 text-[#C8FF00]" />
                      <span>模板动作列表</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-zinc-400">
                      共 {exercisesInput.length} 个动作
                    </span>
                  </div>

                  {exercisesInput.length > 0 ? (
                    <div className="space-y-2.5">
                      {exercisesInput.map((ex, idx) => {
                        const libMatch = findExerciseInAll(ex, allExercises);
                        const muscleTag =
                          libMatch?.muscleGroup || ex.muscle || (ex.exerciseId ? '' : '自定义');
                        const equipTag = ex.equipment || libMatch?.equipment || '';

                        return (
                          <div
                            key={ex.id}
                            className="rounded-2xl border border-white/10 bg-[#141923] p-3"
                          >
                            <div className="flex items-center gap-2.5">
                              {/* 上下调序 */}
                              <div className="flex flex-col gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveExercise(idx, -1)}
                                  aria-label="上移动作"
                                  className={`flex h-6 w-6 items-center justify-center rounded-md border ${
                                    idx === 0
                                      ? 'cursor-not-allowed border-white/5 text-zinc-600'
                                      : 'border-white/10 bg-[#1C2230] text-zinc-300 active:scale-90'
                                  }`}
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === exercisesInput.length - 1}
                                  onClick={() => handleMoveExercise(idx, 1)}
                                  aria-label="下移动作"
                                  className={`flex h-6 w-6 items-center justify-center rounded-md border ${
                                    idx === exercisesInput.length - 1
                                      ? 'cursor-not-allowed border-white/5 text-zinc-600'
                                      : 'border-white/10 bg-[#1C2230] text-zinc-300 active:scale-90'
                                  }`}
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                              </div>

                              {/* 动作名称与标签 */}
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-bold text-white">
                                  {ex.name}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  {muscleTag && (
                                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                                      {muscleTag}
                                    </span>
                                  )}
                                  {equipTag && (
                                    <span className="rounded bg-[#C8FF00]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#C8FF00]/90">
                                      {equipTag}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* 替换图标按钮 + 删除图标按钮 */}
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openReplaceExercisePicker(ex)}
                                  title="从动作库替换"
                                  aria-label={`替换 ${ex.name}`}
                                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#0D1017] text-sky-400 transition-colors hover:border-sky-400/50 hover:bg-sky-500/10 active:scale-90"
                                >
                                  <ArrowLeftRight className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExerciseRow(ex.id)}
                                  title="删除该动作"
                                  aria-label={`删除 ${ex.name}`}
                                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#0D1017] text-zinc-400 transition-colors hover:border-red-500/40 hover:text-red-400 active:scale-90"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            {/* 默认组数步进器 */}
                            <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5 pl-8">
                              <span className="text-[11px] font-medium text-zinc-400">默认组数</span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleExerciseSetsDelta(ex.id, -1)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1B2230] text-zinc-200 active:scale-90"
                                  aria-label="减少默认组数"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="min-w-[44px] text-center text-xs font-extrabold tabular-nums text-white">
                                  {ex.defaultSets} 组
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleExerciseSetsDelta(ex.id, 1)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1B2230] text-zinc-200 active:scale-90"
                                  aria-label="增加默认组数"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/12 bg-[#12161F] px-4 py-6 text-center text-xs text-zinc-400">
                      尚未配置动作，请点击下方按钮从动作库挑选
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={openAddExercisePicker}
                    className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#C8FF00]/40 bg-[#C8FF00]/[0.06] text-xs font-extrabold text-[#C8FF00] transition-colors hover:bg-[#C8FF00]/12 active:scale-[0.98]"
                  >
                    <Plus className="h-4 w-4 stroke-[2.6]" />
                    <span>从动作库添加</span>
                  </button>
                </div>

                {formError && (
                  <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-bold text-red-300">
                    {formError}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-[1fr_2fr] gap-2.5 border-t border-white/[0.08] bg-[#0C0F16] px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('list');
                    setFormError('');
                  }}
                  className="h-12 rounded-2xl border border-white/10 bg-[#161B26] text-sm font-bold text-zinc-300 active:scale-[0.98]"
                >
                  返回
                </button>
                <button
                  type="submit"
                  className={`h-12 rounded-2xl text-sm font-black shadow-lg transition-transform active:scale-[0.98] ${
                    selectedColorDarkText ? 'text-zinc-950' : 'text-white'
                  }`}
                  style={{
                    backgroundColor: colorInput,
                    boxShadow: `0 6px 22px ${colorInput}40`,
                  }}
                >
                  {editingPlanId ? '保存计划修改' : '创建并使用计划'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* 模板编辑专用的全局动作选择抽屉（浮于计划管理弹窗之上） */}
      <ExercisePickerModal
        isOpen={pickerState.isOpen}
        exercises={allExercises}
        title={pickerState.action === 'replace' ? '替换模板动作' : '从动作库添加'}
        subtitle={
          pickerState.action === 'replace' && pickerState.targetName
            ? `将替换：${pickerState.targetName}`
            : '点击任意动作立即加入模板'
        }
        defaultMuscleGroup={pickerState.defaultMuscleGroup}
        currentExerciseId={pickerState.currentExerciseId}
        onSelect={handlePickedExercise}
        onClose={() => setPickerState((prev) => ({ ...prev, isOpen: false }))}
      />
    </>
  );
}
