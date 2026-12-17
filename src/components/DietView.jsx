import {
  ChevronLeft,
  ChevronRight,
  Settings,
  Plus,
  Trash2,
  X,
  Flame,
  Beef,
  Sparkles,
  SlidersHorizontal,
  Pencil,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatDietDateLabel,
  MEAL_TYPES,
  shiftDateKey,
} from '../utils/dietStore';

function roundOne(val) {
  return Math.round(val * 10) / 10;
}

export default function DietView({
  todayDate,
  selectedDate,
  dietHistory,
  dietTargets,
  hasActiveTimer,
  onChangeDate,
  onOpenAddFood,
  onOpenAiDiet,
  onUpdateFoodEntry,
  onDeleteFoodEntry,
  onSaveTargets,
}) {
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [calInput, setCalInput] = useState(String(dietTargets.calories));
  const [proInput, setProInput] = useState(String(dietTargets.protein));

  // 单条已记录食物微调弹窗状态
  const [editingEntry, setEditingEntry] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editError, setEditError] = useState('');

  useEffect(() => {
    if (targetsOpen) {
      setCalInput(String(dietTargets.calories));
      setProInput(String(dietTargets.protein));
    }
  }, [targetsOpen, dietTargets]);

  const dayEntries = dietHistory?.[selectedDate] || [];
  const isToday = selectedDate === todayDate;

  const totals = useMemo(() => {
    return dayEntries.reduce(
      (acc, item) => {
        acc.calories += Number(item.calories) || 0;
        acc.protein += Number(item.protein) || 0;
        acc.carbs += Number(item.carbs) || 0;
        acc.fat += Number(item.fat) || 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [dayEntries]);

  const calTarget = dietTargets.calories || 2000;
  const proTarget = dietTargets.protein || 130;

  const isCalOver = totals.calories > calTarget;
  const calPct = Math.min(100, Math.round((totals.calories / calTarget) * 100));
  const proPct = Math.min(100, Math.round((totals.protein / proTarget) * 100));
  const isProMet = totals.protein >= proTarget;

  const handleSaveTargetsSubmit = (e) => {
    e.preventDefault();
    const nextCal = Math.max(500, Math.min(10000, Math.round(Number(calInput) || 2000)));
    const nextPro = Math.max(20, Math.min(500, Math.round(Number(proInput) || 130)));
    onSaveTargets({ calories: nextCal, protein: nextPro });
    setTargetsOpen(false);
  };

  const handleOpenEditEntry = (entry) => {
    setEditingEntry(entry);
    setEditName(String(entry.name || ''));
    setEditCalories(String(Math.round(Number(entry.calories) || 0)));
    setEditProtein(String(roundOne(Number(entry.protein) || 0)));
    setEditCarbs(String(roundOne(Number(entry.carbs) || 0)));
    setEditFat(String(roundOne(Number(entry.fat) || 0)));
    setEditError('');
  };

  const handleSaveEditEntry = (e) => {
    e.preventDefault();
    if (!editingEntry) return;
    const trimmedName = editName.trim();
    const calNum = parseFloat(editCalories);
    const proNum = editProtein.trim() === '' ? 0 : parseFloat(editProtein);
    const carbsNum = editCarbs.trim() === '' ? 0 : parseFloat(editCarbs);
    const fatNum = editFat.trim() === '' ? 0 : parseFloat(editFat);

    if (!trimmedName) {
      setEditError('请输入食物名称');
      return;
    }
    if (
      Number.isNaN(calNum) ||
      calNum < 0 ||
      Number.isNaN(proNum) ||
      proNum < 0 ||
      Number.isNaN(carbsNum) ||
      carbsNum < 0 ||
      Number.isNaN(fatNum) ||
      fatNum < 0
    ) {
      setEditError('热量与营养素请输入非负数字');
      return;
    }

    onUpdateFoodEntry?.(selectedDate, editingEntry.id, {
      name: trimmedName,
      calories: Math.round(calNum),
      protein: roundOne(proNum),
      carbs: roundOne(carbsNum),
      fat: roundOne(fatNum),
    });
    setEditingEntry(null);
  };

  return (
    <div className={hasActiveTimer ? 'pb-52' : 'pb-24'}>
      {/* 顶部日期栏 + AI 饮食助手 + 目标设置按钮 */}
      <header className="pt-safe-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D12]/92 px-4 pb-3 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateKey(selectedDate, -1))}
              aria-label="前一天"
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141923] text-zinc-300 transition-colors hover:text-white active:scale-90"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => !isToday && onChangeDate(todayDate)}
              className="flex h-9 min-w-0 items-center gap-1 rounded-xl border border-white/10 bg-[#141923] px-2.5 text-xs font-extrabold text-white active:scale-95"
              title={isToday ? '今日饮食记录' : '点击快速回到今天'}
            >
              <span className="truncate">{formatDietDateLabel(selectedDate, todayDate)}</span>
              {!isToday && (
                <span className="shrink-0 rounded bg-[#C8FF00]/15 px-1 py-0.5 text-[10px] font-bold text-[#C8FF00]">
                  今
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={isToday}
              onClick={() => !isToday && onChangeDate(shiftDateKey(selectedDate, 1))}
              aria-label="后一天"
              className={`flex h-9 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors active:scale-90 ${
                isToday
                  ? 'cursor-not-allowed border-white/5 bg-white/[0.02] text-zinc-600'
                  : 'border-white/10 bg-[#141923] text-zinc-300 hover:text-white'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenAiDiet?.('meal')}
              className="flex h-9 items-center gap-1.5 rounded-full border border-[#C8FF00]/35 bg-[#C8FF00]/12 px-3 text-xs font-extrabold text-[#C8FF00] transition-colors hover:bg-[#C8FF00]/20 active:scale-95"
              title="打开 AI 饮食助手（估热量 / 算目标）"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI 饮食</span>
            </button>

            <button
              type="button"
              onClick={() => setTargetsOpen(true)}
              aria-label="设置每日饮食目标"
              title="调整每日热量与蛋白质目标"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#141923] text-zinc-300 transition-colors hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-90"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="space-y-3.5 px-4 pt-4">
        {/* 核心目标卡片：热量 + 蛋白质双进度条 + 底部极简碳水/脂肪一行 */}
        <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#171D29] via-[#131720] to-[#0E1118] p-4 shadow-lg">
          {/* 热量进度 */}
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Flame
                  className={`h-4 w-4 ${isCalOver ? 'text-orange-500' : 'text-[#C8FF00]'}`}
                />
                <span className="text-xs font-extrabold text-zinc-200">热量</span>
                {isCalOver && (
                  <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-400">
                    超出 +{Math.round(totals.calories - calTarget)}
                  </span>
                )}
              </div>
              <div className="tabular-nums">
                <span
                  className={`text-lg font-black ${
                    isCalOver ? 'text-orange-400' : 'text-white'
                  }`}
                >
                  {Math.round(totals.calories).toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-zinc-500">
                  {' '}
                  / {calTarget.toLocaleString()} kcal
                </span>
              </div>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isCalOver
                    ? 'bg-gradient-to-r from-orange-500 to-red-500'
                    : 'bg-[#C8FF00]'
                }`}
                style={{ width: `${calPct}%` }}
              />
            </div>
          </div>

          {/* 蛋白质进度 */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Beef className="h-4 w-4 text-sky-400" />
                <span className="text-xs font-extrabold text-zinc-200">蛋白质</span>
                {isProMet && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    已达标
                  </span>
                )}
              </div>
              <div className="tabular-nums">
                <span className="text-lg font-black text-white">
                  {roundOne(totals.protein)}
                </span>
                <span className="text-xs font-semibold text-zinc-500">
                  {' '}
                  / {proTarget} g
                </span>
              </div>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isProMet ? 'bg-emerald-400' : 'bg-[#00E5FF]'
                }`}
                style={{ width: `${proPct}%` }}
              />
            </div>
          </div>

          {/* 底部：碳水 · 脂肪 + 醒目的调整目标 & AI 测算入口 */}
          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5">
            <span className="text-[11px] font-medium tabular-nums text-zinc-500">
              碳水 {roundOne(totals.carbs)}g · 脂肪 {roundOne(totals.fat)}g
            </span>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAiDiet?.('target')}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-2 text-[11px] font-extrabold text-[#C8FF00] transition-colors hover:bg-[#C8FF00]/18 active:scale-95"
              >
                <Sparkles className="h-3 w-3" />
                <span>AI 算目标</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetsOpen(true)}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.05] px-2 text-[11px] font-bold text-zinc-200 transition-colors hover:border-white/25 hover:text-white active:scale-95"
              >
                <SlidersHorizontal className="h-3 w-3 text-zinc-400" />
                <span>调整目标</span>
              </button>
            </div>
          </div>
        </section>

        {/* 四餐紧凑卡片列表 */}
        <div className="space-y-3">
          {MEAL_TYPES.map((meal) => {
            const items = dayEntries.filter((e) => e.mealType === meal.id);
            const mealCalories = items.reduce(
              (sum, item) => sum + (Number(item.calories) || 0),
              0
            );

            return (
              <section
                key={meal.id}
                className="overflow-hidden rounded-3xl border border-white/10 bg-[#131720]"
              >
                {/* 餐次卡片头部 */}
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: meal.accent }}
                    />
                    <h2 className="text-[15px] font-extrabold text-white">{meal.label}</h2>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold tabular-nums text-zinc-400">
                      {Math.round(mealCalories)} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAddFood(meal.id)}
                      aria-label={`添加${meal.label}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/12 text-[#C8FF00] transition-colors hover:bg-[#C8FF00] hover:text-zinc-950 active:scale-90"
                    >
                      <Plus className="h-4 w-4 stroke-[2.8]" />
                    </button>
                  </div>
                </div>

                {/* 已记食物列表 */}
                {items.length > 0 ? (
                  <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] px-4">
                    {items.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenEditEntry(entry)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl py-0.5 text-left transition-opacity active:opacity-75"
                          title="点击微调该食物的热量与蛋白质"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-1.5">
                              <span className="truncate text-[13px] font-bold text-zinc-100">
                                {entry.name}
                              </span>
                              <span className="shrink-0 text-[11px] font-medium text-zinc-500">
                                {entry.amountText}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <div className="text-right tabular-nums">
                              <div className="text-xs font-extrabold text-white">
                                {Math.round(entry.calories)} kcal
                              </div>
                              <div className="text-[10px] font-medium text-sky-400/90">
                                蛋白 {roundOne(entry.protein)}g
                              </div>
                            </div>
                            <Pencil className="h-3 w-3 shrink-0 text-zinc-600" />
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteFoodEntry(selectedDate, entry.id)}
                          aria-label={`删除 ${entry.name}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-400 active:scale-90"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="border-t border-white/[0.05] px-4 py-2.5 text-[11px] text-zinc-600">
                    暂未记录，点击右上角 + 快速添加
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>

      {/* 轻量目标设置弹窗 */}
      {targetsOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
          <button
            type="button"
            aria-label="关闭目标设置"
            onClick={() => setTargetsOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />

          <form
            onSubmit={handleSaveTargetsSubmit}
            role="dialog"
            aria-modal="true"
            aria-label="修改每日饮食目标"
            className="animate-slide-up relative z-10 w-full max-w-[360px] rounded-3xl border border-white/15 bg-[#121620] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">每日饮食目标</h3>
              <button
                type="button"
                onClick={() => setTargetsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-zinc-400 hover:text-white"
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              {/* 快捷跳转 AI 按身体数据测算目标 */}
              <button
                type="button"
                onClick={() => {
                  setTargetsOpen(false);
                  onOpenAiDiet?.('target');
                }}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3.5 py-2.5 text-left transition-colors hover:bg-[#C8FF00]/16 active:scale-[0.98]"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#C8FF00]" />
                  <div>
                    <div className="text-xs font-extrabold text-[#C8FF00]">
                      不知道怎么填？让 AI 按身体数据算
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      输入身高体重与目标，自动估算并填入
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#C8FF00]" />
              </button>

              <div>
                <label
                  htmlFor="target-calories-input"
                  className="mb-1.5 block text-xs font-bold text-zinc-300"
                >
                  目标热量 (kcal)
                </label>
                <input
                  id="target-calories-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="500"
                  max="10000"
                  value={calInput}
                  onChange={(e) => setCalInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/15 bg-[#0C1017] px-3.5 text-base font-black tabular-nums text-white outline-none focus:border-[#C8FF00]"
                />
              </div>

              <div>
                <label
                  htmlFor="target-protein-input"
                  className="mb-1.5 block text-xs font-bold text-zinc-300"
                >
                  目标蛋白质 (g)
                </label>
                <input
                  id="target-protein-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="20"
                  max="500"
                  value={proInput}
                  onChange={(e) => setProInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/15 bg-[#0C1017] px-3.5 text-base font-black tabular-nums text-white outline-none focus:border-[#C8FF00]"
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTargetsOpen(false)}
                className="h-11 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-zinc-300 active:scale-95"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-[#C8FF00] text-xs font-black text-zinc-950 active:scale-95"
              >
                保存目标
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 单条已记录食物微调弹窗 */}
      {editingEntry && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
          <button
            type="button"
            aria-label="关闭食物调整窗口"
            onClick={() => setEditingEntry(null)}
            className="absolute inset-0 h-full w-full cursor-default"
          />

          <form
            onSubmit={handleSaveEditEntry}
            role="dialog"
            aria-modal="true"
            aria-label="调整食物热量与蛋白质"
            className="animate-slide-up relative z-10 w-full max-w-[360px] rounded-3xl border border-white/15 bg-[#121620] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">调整饮食记录</h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-zinc-400 hover:text-white"
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-300">食物名称</label>
                <input
                  type="text"
                  maxLength={30}
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="h-11 w-full rounded-xl border border-white/15 bg-[#0C1017] px-3 text-sm font-bold text-white outline-none focus:border-[#C8FF00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-300">热量 (kcal)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={editCalories}
                    onChange={(e) => {
                      setEditCalories(e.target.value);
                      if (editError) setEditError('');
                    }}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#0C1017] px-3 text-base font-black tabular-nums text-[#C8FF00] outline-none focus:border-[#C8FF00]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-300">蛋白质 (g)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={editProtein}
                    onChange={(e) => {
                      setEditProtein(e.target.value);
                      if (editError) setEditError('');
                    }}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#0C1017] px-3 text-base font-black tabular-nums text-sky-300 outline-none focus:border-[#C8FF00]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-zinc-400">碳水 (g)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={editCarbs}
                    onChange={(e) => setEditCarbs(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0C1017] px-3 text-sm font-bold tabular-nums text-zinc-200 outline-none focus:border-[#C8FF00]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-zinc-400">脂肪 (g)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={editFat}
                    onChange={(e) => setEditFat(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#0C1017] px-3 text-sm font-bold tabular-nums text-zinc-200 outline-none focus:border-[#C8FF00]"
                  />
                </div>
              </div>

              {editError && (
                <div className="rounded-xl border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-300">
                  {editError}
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="h-11 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-zinc-300 active:scale-95"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-[#C8FF00] text-xs font-black text-zinc-950 active:scale-95"
              >
                保存修改
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
