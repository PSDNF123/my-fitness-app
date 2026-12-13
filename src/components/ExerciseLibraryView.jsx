import { Search, X, ChevronRight, BookOpen, Plus, NotebookPen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MUSCLE_GROUPS } from '../data/exercises';

const FILTER_GROUPS = ['全部', ...MUSCLE_GROUPS];

export default function ExerciseLibraryView({
  allExercises,
  exerciseNotes,
  hasActiveTimer,
  onOpenTutorial,
  onOpenCreateCustom,
}) {
  const [selectedGroup, setSelectedGroup] = useState('全部');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExercises.filter((ex) => {
      const matchGroup = selectedGroup === '全部' || ex.muscleGroup === selectedGroup;
      if (!matchGroup) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        (ex.subMuscle && ex.subMuscle.toLowerCase().includes(q)) ||
        (ex.equipment && ex.equipment.toLowerCase().includes(q))
      );
    });
  }, [allExercises, selectedGroup, searchQuery]);

  return (
    <div className={hasActiveTimer ? 'pb-52' : 'pb-24'}>
      {/* 顶部固定搜索与肌群筛选 */}
      <header className="pt-safe-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D12]/92 pb-3 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 px-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
              <BookOpen className="h-3.5 w-3.5 text-[#C8FF00]" />
              <span>共 {allExercises.length} 个动作 · 点击查看教程与笔记</span>
            </div>
            <h1 className="mt-0.5 text-xl font-black tracking-tight text-white">动作库</h1>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenCreateCustom(selectedGroup === '全部' ? '胸' : selectedGroup)
            }
            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#C8FF00] px-3.5 text-xs font-black text-zinc-950 shadow-[0_4px_16px_rgba(200,255,0,0.28)] transition-transform active:scale-95"
          >
            <Plus className="h-4 w-4 stroke-[2.8]" />
            <span>新增</span>
          </button>
        </div>

        {/* 搜索栏 */}
        <div className="mt-3 px-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索动作名称、肌群或器械（含自定义动作）"
              className="h-11 w-full rounded-2xl border border-white/10 bg-[#141923] pr-10 pl-10 text-sm font-medium text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00]"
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

        {/* 肌群分类胶囊 */}
        <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto px-4">
          {FILTER_GROUPS.map((group) => {
            const isSelected = selectedGroup === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => setSelectedGroup(group)}
                className={`h-9 shrink-0 rounded-full border px-4 text-xs font-extrabold transition-all active:scale-95 ${
                  isSelected
                    ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950 shadow-[0_4px_14px_rgba(200,255,0,0.28)]'
                    : 'border-white/10 bg-[#141923] text-zinc-300 hover:border-white/20 hover:text-white'
                }`}
              >
                {group}
              </button>
            );
          })}
        </div>
      </header>

      {/* 动作列表 */}
      <main className="px-4 pt-3.5">
        {filteredExercises.length > 0 ? (
          <div className="space-y-2.5">
            {filteredExercises.map((ex) => {
              const savedNote = String(exerciseNotes?.[ex.id] || '').trim();
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onOpenTutorial(ex)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#131720] px-4 py-3.5 text-left transition-colors hover:border-[#C8FF00]/35 hover:bg-[#171D29] active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-bold text-white">{ex.name}</span>
                      {ex.isCustom && (
                        <span className="shrink-0 rounded-md border border-[#C8FF00]/30 bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                          自定义
                        </span>
                      )}
                    </div>

                    {savedNote && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-zinc-400">
                        <NotebookPen className="h-3 w-3 shrink-0 text-[#C8FF00]/75" />
                        <span className="truncate">{savedNote}</span>
                      </div>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#C8FF00]/12 px-2 py-0.5 text-[11px] font-bold text-[#C8FF00]">
                        {ex.muscleGroup}
                      </span>
                      {ex.subMuscle && (
                        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                          {ex.subMuscle}
                        </span>
                      )}
                      {ex.equipment && (
                        <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                          {ex.equipment}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-3xl border border-dashed border-white/15 bg-[#12161F] px-6 py-12 text-center">
            <p className="text-sm font-bold text-zinc-200">未找到匹配的动作</p>
            <p className="mt-1 text-xs text-zinc-500">可重置筛选，或点击右上角「+ 新增」创建专属动作</p>
            {(searchQuery || selectedGroup !== '全部') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGroup('全部');
                }}
                className="mt-4 h-9 rounded-xl border border-white/15 bg-white/[0.05] px-4 text-xs font-bold text-zinc-200 active:scale-95"
              >
                重置筛选
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
