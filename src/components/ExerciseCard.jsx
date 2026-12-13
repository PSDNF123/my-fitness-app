import {
  Check,
  Plus,
  Minus,
  Trash2,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  BookOpen,
  ArrowLeftRight,
  NotebookPen,
} from 'lucide-react';
import { useState } from 'react';
import { findExerciseInAll } from '../utils/exerciseStore';

export default function ExerciseCard({
  exercise,
  exerciseIndex,
  allExercises,
  lastSets,
  noteText = '',
  onUpdateSet,
  onToggleSetComplete,
  onAddSet,
  onRemoveSet,
  onViewTutorial,
  onReplaceExercise,
  onRemoveExercise,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const libMatch = findExerciseInAll(exercise, allExercises);
  const displayMuscle = exercise.muscle || libMatch?.subMuscle || libMatch?.muscleGroup || '';
  const displayEquipment = exercise.equipment || libMatch?.equipment || '';
  const trimmedNote = String(noteText || '').trim();

  const completedCount = exercise.sets.filter((s) => s.completed).length;
  const totalSets = exercise.sets.length;
  const allCompleted = totalSets > 0 && completedCount === totalSets;
  const hasHistory = Array.isArray(lastSets) && lastSets.length > 0;

  const lastSet = exercise.sets[exercise.sets.length - 1];
  const canRemoveLastSet = totalSets > 1 && lastSet && !lastSet.completed;

  const getLastSetRef = (idx) => {
    if (!hasHistory) return null;
    return lastSets[idx] ?? lastSets[lastSets.length - 1];
  };

  return (
    <section
      className={`relative rounded-3xl border transition-colors ${
        allCompleted
          ? 'border-[#C8FF00]/40 bg-[#131812]'
          : 'border-white/10 bg-[#131720]'
      }`}
    >
      {/* 卡片头部 */}
      <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums transition-transform active:scale-95 ${
              allCompleted
                ? 'bg-[#C8FF00] text-zinc-950'
                : 'bg-[#1D2330] text-zinc-300'
            }`}
            aria-label={collapsed ? '展开动作' : '折叠动作'}
          >
            {allCompleted ? (
              <Check className="h-4 w-4 stroke-[3]" />
            ) : (
              String(exerciseIndex + 1).padStart(2, '0')
            )}
          </button>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="block w-full text-left"
            >
              <h3 className="truncate text-[17px] font-bold tracking-tight text-white">
                {exercise.name}
              </h3>
            </button>

            {/* 个人笔记/器械档位单行快捷透出（点击直接打开抽屉编辑） */}
            {trimmedNote && (
              <button
                type="button"
                onClick={() => onViewTutorial?.(exercise)}
                className="mt-1 flex max-w-full items-center gap-1 text-left text-[11px] leading-snug text-zinc-400 transition-colors hover:text-[#C8FF00] active:opacity-80"
                title="点击查看或修改个人笔记"
              >
                <NotebookPen className="h-3 w-3 shrink-0 text-[#C8FF00]/75" />
                <span className="truncate">{trimmedNote}</span>
              </button>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {displayMuscle ? (
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  {displayMuscle}
                </span>
              ) : null}
              {displayEquipment ? (
                <span className="rounded-md bg-[#C8FF00]/10 px-2 py-0.5 text-[11px] font-medium text-[#C8FF00]/90">
                  {displayEquipment}
                </span>
              ) : null}
              {!displayMuscle && !displayEquipment ? (
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                  自定义动作
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* 右上角：完成进度折叠 + ⋮ 操作菜单 */}
        <div className="relative flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex h-8 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold tabular-nums text-zinc-300 active:scale-95"
            aria-label={collapsed ? '展开动作组数' : '折叠动作组数'}
          >
            <span className={allCompleted ? 'text-[#C8FF00]' : 'text-white'}>{completedCount}</span>
            <span className="text-zinc-500">/</span>
            <span>{totalSets}组</span>
            {collapsed ? (
              <ChevronDown className="ml-0.5 h-3.5 w-3.5 text-zinc-400" />
            ) : (
              <ChevronUp className="ml-0.5 h-3.5 w-3.5 text-zinc-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={`${exercise.name} 更多操作`}
            aria-expanded={menuOpen}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors active:scale-90 ${
              menuOpen
                ? 'border-[#C8FF00]/50 bg-[#C8FF00]/15 text-[#C8FF00]'
                : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:border-white/20 hover:text-white'
            }`}
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {/* ⋮ 弹出菜单（查看教程 / 替换动作 / 删除动作） */}
          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="关闭菜单"
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-30 h-full w-full cursor-default"
              />
              <div
                role="menu"
                className="absolute top-10 right-0 z-40 w-36 overflow-hidden rounded-2xl border border-white/15 bg-[#171C27]/98 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.8)] backdrop-blur-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onViewTutorial?.(exercise);
                  }}
                  className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-xs font-bold text-zinc-200 transition-colors hover:bg-white/[0.07] hover:text-[#C8FF00] active:scale-[0.98]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#C8FF00]" />
                  <span>查看教程</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onReplaceExercise?.(exercise);
                  }}
                  className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-xs font-bold text-zinc-200 transition-colors hover:bg-white/[0.07] hover:text-white active:scale-[0.98]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-sky-400" />
                  <span>替换动作</span>
                </button>
                <div className="my-1 h-px bg-white/[0.08]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRemoveExercise?.(exercise.id);
                  }}
                  className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-xs font-bold text-red-400 transition-colors hover:bg-red-500/15 active:scale-[0.98]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>删除动作</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="px-3 pb-3.5">
          {/* 严格 4 列极简表头：组数 | kg | 次 | 打卡 */}
          <div className="mb-2 grid grid-cols-[36px_1fr_1fr_52px] items-center gap-2 px-1 text-[11px] font-semibold tracking-wide text-zinc-500">
            <span className="text-center">组数</span>
            <span className="text-center">kg</span>
            <span className="text-center">次</span>
            <span className="text-center">打卡</span>
          </div>

          {/* 组列表 */}
          <div className="space-y-2">
            {exercise.sets.map((setItem, setIdx) => {
              const isDone = setItem.completed;
              const lastSetRef = getLastSetRef(setIdx);

              const weightPlaceholder = lastSetRef
                ? String(lastSetRef.weight === '' ? '0' : lastSetRef.weight)
                : '-';
              const repsPlaceholder = lastSetRef ? String(lastSetRef.reps || '-') : '-';

              return (
                <div
                  key={setItem.id}
                  className={`rounded-2xl border p-2 transition-all ${
                    isDone
                      ? 'border-[#C8FF00]/40 bg-[#C8FF00]/[0.09] shadow-[inset_0_0_0_1px_rgba(200,255,0,0.08)]'
                      : 'border-white/[0.07] bg-[#0D1017]'
                  }`}
                >
                  <div className="grid grid-cols-[36px_1fr_1fr_52px] items-center gap-2">
                    <div
                      className={`flex h-10 w-9 items-center justify-center rounded-xl text-sm font-extrabold tabular-nums ${
                        isDone
                          ? 'bg-[#C8FF00]/20 text-[#C8FF00]'
                          : 'bg-[#171C27] text-zinc-400'
                      }`}
                    >
                      {setIdx + 1}
                    </div>

                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      value={setItem.weight}
                      disabled={isDone}
                      onChange={(e) =>
                        onUpdateSet(exercise.id, setItem.id, 'weight', e.target.value)
                      }
                      placeholder={weightPlaceholder}
                      aria-label={`${exercise.name} 第${setIdx + 1}组重量`}
                      className={`h-11 w-full rounded-xl border px-3 text-center text-base font-bold tabular-nums outline-none transition-colors placeholder:font-semibold placeholder:text-zinc-500/75 ${
                        isDone
                          ? 'cursor-not-allowed border-[#C8FF00]/20 bg-[#101510]/80 text-[#C8FF00]/95'
                          : 'border-white/10 bg-[#171C27] text-white focus:border-[#C8FF00] focus:bg-[#1B2230]'
                      }`}
                    />

                    <input
                      type="number"
                      inputMode="numeric"
                      step="1"
                      min="0"
                      value={setItem.reps}
                      disabled={isDone}
                      onChange={(e) =>
                        onUpdateSet(exercise.id, setItem.id, 'reps', e.target.value)
                      }
                      placeholder={repsPlaceholder}
                      aria-label={`${exercise.name} 第${setIdx + 1}组次数`}
                      className={`h-11 w-full rounded-xl border px-3 text-center text-base font-bold tabular-nums outline-none transition-colors placeholder:font-semibold placeholder:text-zinc-500/75 ${
                        isDone
                          ? 'cursor-not-allowed border-[#C8FF00]/20 bg-[#101510]/80 text-[#C8FF00]/95'
                          : 'border-white/10 bg-[#171C27] text-white focus:border-[#C8FF00] focus:bg-[#1B2230]'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        onToggleSetComplete(exercise, setItem, setIdx + 1, lastSetRef)
                      }
                      aria-label={isDone ? '取消该组打卡并解锁' : '完成该组打卡'}
                      className={`flex h-11 w-[52px] items-center justify-center rounded-xl transition-all active:scale-90 ${
                        isDone
                          ? 'bg-[#C8FF00] text-zinc-950 shadow-[0_0_16px_rgba(200,255,0,0.35)]'
                          : 'border border-white/15 bg-[#1B212E] text-zinc-400 hover:border-[#C8FF00]/60 hover:text-white'
                      }`}
                    >
                      <Check className={`h-5 w-5 ${isDone ? 'stroke-[3]' : 'stroke-[2.2]'}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 底部快速增减组数 */}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAddSet(exercise.id)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/50 hover:text-[#C8FF00] active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>添加一组</span>
            </button>

            <button
              type="button"
              disabled={!canRemoveLastSet}
              onClick={() => canRemoveLastSet && onRemoveSet(exercise.id, lastSet.id)}
              className={`flex h-10 items-center justify-center gap-1 rounded-2xl border px-4 text-xs font-bold transition-colors active:scale-[0.98] ${
                canRemoveLastSet
                  ? 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-red-500/40 hover:text-red-400'
                  : 'cursor-not-allowed border-white/5 bg-white/[0.015] text-zinc-600'
              }`}
            >
              <Minus className="h-4 w-4" />
              <span>减一组</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
