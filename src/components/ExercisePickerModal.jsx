import { Search, X, Plus, Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EXERCISE_LIBRARY, MUSCLE_GROUPS } from '../data/exercises';

const FILTER_GROUPS = ['全部', ...MUSCLE_GROUPS];

export default function ExercisePickerModal({
  isOpen,
  exercises = EXERCISE_LIBRARY,
  title = '选择动作',
  subtitle = '',
  defaultMuscleGroup = '全部',
  currentExerciseId = null,
  onSelect,
  onClose,
}) {
  const [selectedGroup, setSelectedGroup] = useState('全部');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      const validGroup = FILTER_GROUPS.includes(defaultMuscleGroup)
        ? defaultMuscleGroup
        : '全部';
      setSelectedGroup(validGroup);
      setSearchQuery('');
    }
  }, [isOpen, defaultMuscleGroup]);

  const trimmedQuery = searchQuery.trim();

  const { displayedExercises, isGlobalFallback } = useMemo(() => {
    const q = trimmedQuery.toLowerCase();

    const matchesQuery = (ex) => {
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        (ex.subMuscle && ex.subMuscle.toLowerCase().includes(q)) ||
        (ex.equipment && ex.equipment.toLowerCase().includes(q))
      );
    };

    const inSelectedGroup = exercises.filter(
      (ex) => (selectedGroup === '全部' || ex.muscleGroup === selectedGroup) && matchesQuery(ex)
    );

    if (inSelectedGroup.length > 0 || !q || selectedGroup === '全部') {
      return { displayedExercises: inSelectedGroup, isGlobalFallback: false };
    }

    const globalMatches = exercises.filter(matchesQuery);
    return {
      displayedExercises: globalMatches,
      isGlobalFallback: globalMatches.length > 0,
    };
  }, [exercises, selectedGroup, trimmedQuery]);

  if (!isOpen) return null;

  const handlePickExercise = (ex) => {
    onSelect({
      exerciseId: ex.id,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      subMuscle: ex.subMuscle,
      equipment: ex.equipment,
      isCustom: Boolean(ex.isCustom),
    });
  };

  const handlePickCustom = () => {
    if (!trimmedQuery) return;
    onSelect({
      exerciseId: null,
      name: trimmedQuery,
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭动作选择"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-slide-up relative z-10 flex h-[84dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.9)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 pt-1.5 pb-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-black text-white">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-[11px] text-zinc-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭选择抽屉"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 搜索框 + 肌群胶囊 */}
        <div className="border-b border-white/[0.08] pb-3">
          <div className="px-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索预设或自定义动作..."
                className="h-11 w-full rounded-2xl border border-white/12 bg-[#151A24] pr-10 pl-10 text-sm font-medium text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清空搜索"
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-zinc-300 active:scale-90"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto px-4">
            {FILTER_GROUPS.map((group) => {
              const isSelected = selectedGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedGroup(group)}
                  className={`h-8 shrink-0 rounded-full border px-3.5 text-xs font-extrabold transition-all active:scale-95 ${
                    isSelected
                      ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950'
                      : 'border-white/10 bg-[#151A24] text-zinc-300 hover:text-white'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        {/* 动作候选列表 */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {isGlobalFallback && (
            <div className="mb-2.5 rounded-xl bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-zinc-400">
              当前「{selectedGroup}」分类下无匹配，已为你展示全部分类中的结果
            </div>
          )}

          {displayedExercises.length > 0 ? (
            <div className="space-y-2">
              {displayedExercises.map((ex) => {
                const isCurrent = currentExerciseId && ex.id === currentExerciseId;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handlePickExercise(ex)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all active:scale-[0.98] ${
                      isCurrent
                        ? 'border-[#C8FF00]/45 bg-[#C8FF00]/[0.08]'
                        : 'border-white/[0.08] bg-[#141923] hover:border-[#C8FF00]/40 hover:bg-[#19202D]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">{ex.name}</span>
                        {ex.isCustom && (
                          <span className="shrink-0 rounded border border-[#C8FF00]/30 bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                            自定义
                          </span>
                        )}
                        {isCurrent && (
                          <span className="shrink-0 rounded bg-[#C8FF00]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#C8FF00]">
                            当前
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                          {ex.muscleGroup}
                        </span>
                        {ex.subMuscle && (
                          <span className="text-[11px] text-zinc-400">{ex.subMuscle}</span>
                        )}
                        {ex.equipment && (
                          <span className="text-[11px] text-zinc-500">· {ex.equipment}</span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isCurrent
                          ? 'bg-[#C8FF00] text-zinc-950'
                          : 'bg-white/[0.06] text-zinc-300'
                      }`}
                    >
                      {isCurrent ? <Check className="h-4 w-4 stroke-[3]" /> : <Plus className="h-4 w-4" />}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm font-bold text-zinc-300">未在动作库中找到「{trimmedQuery}」</p>
              <p className="mt-1 text-xs text-zinc-500">可直接作为自定义动作使用</p>
            </div>
          )}
        </div>

        {/* 搜索无结果时底部的自定义兜底按钮 */}
        {displayedExercises.length === 0 && trimmedQuery && (
          <div className="border-t border-white/[0.08] bg-[#0C0F16] px-4 py-3.5">
            <button
              type="button"
              onClick={handlePickCustom}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] px-4 text-sm font-black text-zinc-950 shadow-[0_6px_22px_rgba(200,255,0,0.28)] transition-transform active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 stroke-[2.8]" />
              <span className="truncate">使用“{trimmedQuery}”作为自定义动作</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
