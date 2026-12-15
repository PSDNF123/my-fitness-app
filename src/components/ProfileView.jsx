import {
  ChevronLeft,
  ChevronRight,
  Download,
  Upload,
  Copy,
  ClipboardPaste,
  RefreshCw,
  Dumbbell,
  UtensilsCrossed,
  ShieldCheck,
  AlertTriangle,
  X,
  Flame,
  Coffee,
  Sparkles,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
  KeyRound,
  Wifi,
  Pencil,
  Trash2,
  Rocket,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  computeTrainingStats,
  hasCompletedTrainingOnDate,
  QUOTE_CATEGORIES,
} from '../data/quotes';
import {
  buildBackupPayload,
  copyTextToClipboard,
  downloadBackupFile,
  getBackupFilename,
  parseAndValidateBackup,
} from '../utils/backup';
import { testDeepSeekConnection } from '../utils/deepseek';
import { APP_VERSION, APP_VERSION_CODE } from '../utils/updater';

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

function formatMonthTitle(year, monthIndex) {
  return `${year}年${String(monthIndex + 1).padStart(2, '0')}月`;
}

function buildDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatFullDateLabel(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${y}年${m}月${d}日 · ${weekdays[dt.getDay()]}`;
}

function roundOne(val) {
  return Math.round(val * 10) / 10;
}

export default function ProfileView({
  todayDate,
  workoutPlans,
  workoutHistory,
  customExercises,
  exerciseNotes,
  dietHistory,
  dietTargets,
  recentFoods,
  deepseekApiKey = '',
  focusApiKeySignal = 0,
  hasActiveTimer,
  updateInfo = null,
  checkingUpdate = false,
  updateStatusMsg = null,
  onCheckAppUpdate,
  onOpenUpdateModal,
  onSaveDeepSeekApiKey,
  onRestoreBackup,
  onShowToast,
}) {
  const [todayY, todayM] = todayDate.split('-').map(Number);

  // 当前浏览的日历年月（monthIndex: 0~11）
  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState((todayM || 1) - 1);
  const [selectedDate, setSelectedDate] = useState(todayDate);

  // 统计数据与动态鼓励语分类
  const stats = useMemo(
    () => computeTrainingStats(workoutHistory, todayDate),
    [workoutHistory, todayDate]
  );

  const activeCategory = QUOTE_CATEGORIES[stats.categoryKey] || QUOTE_CATEGORIES.restDay;
  const [quoteIdx, setQuoteIdx] = useState(0);

  // 当状态分类改变时重置文案索引
  useEffect(() => {
    setQuoteIdx(0);
  }, [stats.categoryKey]);

  const currentQuote =
    activeCategory.quotes[quoteIdx % activeCategory.quotes.length] || activeCategory.quotes[0];

  const handleNextQuote = () => {
    const list = activeCategory.quotes;
    if (list.length <= 1) return;
    let nextIdx = Math.floor(Math.random() * list.length);
    if (nextIdx === quoteIdx) {
      nextIdx = (quoteIdx + 1) % list.length;
    }
    setQuoteIdx(nextIdx);
  };

  // 构建当前月历格子（周一为一周第一天）
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstWeekday = firstDay.getDay(); // 0=周日, 1=周一 ... 6=周六
    const leadingBlanks = firstWeekday === 0 ? 6 : firstWeekday - 1;

    const cells = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push({ type: 'blank', key: `blank-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = buildDateKey(viewYear, viewMonth, day);
      const hasTraining = hasCompletedTrainingOnDate(workoutHistory, dateKey);
      const hasDiet = Array.isArray(dietHistory?.[dateKey]) && dietHistory[dateKey].length > 0;
      cells.push({
        type: 'day',
        key: dateKey,
        day,
        dateKey,
        hasTraining,
        hasDiet,
        isToday: dateKey === todayDate,
        isSelected: dateKey === selectedDate,
      });
    }
    return cells;
  }, [viewYear, viewMonth, workoutHistory, dietHistory, todayDate, selectedDate]);

  const handleShiftMonth = (delta) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const handleJumpTodayMonth = () => {
    setViewYear(todayY);
    setViewMonth((todayM || 1) - 1);
    setSelectedDate(todayDate);
  };

  // 选中日期的训练与饮食复盘数据
  const dayRecap = useMemo(() => {
    const rawDayExercises = workoutHistory?.[selectedDate]?.exercises || [];
    const completedExercises = rawDayExercises
      .map((ex) => {
        const doneSets = (ex.sets || []).filter((s) => s && s.completed === true);
        if (doneSets.length === 0) return null;
        const exVolume = doneSets.reduce((sum, s) => {
          const w = parseFloat(s.weight) || 0;
          const r = parseInt(s.reps, 10) || 0;
          return sum + w * r;
        }, 0);
        return {
          name: ex.name,
          setsCount: doneSets.length,
          volume: Math.round(exVolume),
        };
      })
      .filter(Boolean);

    const totalSets = completedExercises.reduce((sum, ex) => sum + ex.setsCount, 0);
    const totalVolume = completedExercises.reduce((sum, ex) => sum + ex.volume, 0);

    const dietItems = dietHistory?.[selectedDate] || [];
    const dietTotals = dietItems.reduce(
      (acc, item) => {
        acc.calories += Number(item.calories) || 0;
        acc.protein += Number(item.protein) || 0;
        return acc;
      },
      { calories: 0, protein: 0 }
    );

    return {
      completedExercises,
      totalSets,
      totalVolume,
      hasDiet: dietItems.length > 0,
      dietCalories: Math.round(dietTotals.calories),
      dietProtein: roundOne(dietTotals.protein),
    };
  }, [selectedDate, workoutHistory, dietHistory]);

  // === AI 密钥设置（DeepSeek API Key，固化键 MY_FITNESS_DS_API_KEY，与训练/饮食隔离） ===
  const apiKeyCardRef = useRef(null);
  const apiKeyInputRef = useRef(null);
  const [apiKeyInput, setApiKeyInput] = useState(deepseekApiKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [isEditingKey, setIsEditingKey] = useState(() => !Boolean(deepseekApiKey?.trim()));
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null); // { type: 'success' | 'error', text: string }

  useEffect(() => {
    setApiKeyInput(deepseekApiKey);
    if (!deepseekApiKey?.trim()) {
      setIsEditingKey(true);
    }
  }, [deepseekApiKey]);

  // 从 AI 弹窗点击“去「我的」填写”时，自动滚动到密钥卡片并聚焦输入框
  useEffect(() => {
    if (!focusApiKeySignal) return;
    setIsEditingKey(true);
    const timer = setTimeout(() => {
      apiKeyCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      apiKeyInputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, [focusApiKeySignal]);

  const trimmedInputKey = apiKeyInput.trim();
  const hasSavedKey = Boolean(deepseekApiKey && deepseekApiKey.trim());
  const isKeyDirty = trimmedInputKey !== (deepseekApiKey || '').trim();

  const handleSaveApiKey = (e) => {
    e?.preventDefault?.();
    if (!trimmedInputKey && !hasSavedKey) {
      setConnectionStatus({ type: 'error', text: '请先输入有效的 DeepSeek API Key。' });
      return;
    }
    onSaveDeepSeekApiKey?.(trimmedInputKey);
    setConnectionStatus(null);
    if (trimmedInputKey) {
      setIsEditingKey(false);
      setShowApiKey(false);
      onShowToast?.('API Key 已保存至本机（升级与重置数据不会清空）');
    } else {
      setIsEditingKey(true);
      onShowToast?.('已清空本机 API Key', 'info');
    }
  };

  const handleStartEditKey = () => {
    setIsEditingKey(true);
    setConnectionStatus(null);
    setTimeout(() => {
      apiKeyInputRef.current?.focus();
      apiKeyInputRef.current?.select();
    }, 30);
  };

  const handleClearSavedKey = () => {
    setApiKeyInput('');
    setShowApiKey(false);
    setIsEditingKey(true);
    setConnectionStatus(null);
    onSaveDeepSeekApiKey?.('');
    onShowToast?.('已清空本机 API Key', 'info');
  };

  const handleTestConnection = async () => {
    const keyToTest = trimmedInputKey || (deepseekApiKey || '').trim();
    if (!keyToTest) {
      setConnectionStatus({
        type: 'error',
        text: '请先输入 DeepSeek API Key 再测试连接。',
      });
      return;
    }

    setTestingConnection(true);
    setConnectionStatus(null);
    try {
      const res = await testDeepSeekConnection(keyToTest);
      // 测试通过时若输入框有变更，自动顺手保存到本机
      if (keyToTest !== (deepseekApiKey || '').trim()) {
        onSaveDeepSeekApiKey?.(keyToTest);
      }
      setIsEditingKey(false);
      setConnectionStatus({
        type: 'success',
        text: `连接成功（${res.latencyMs}ms）· DeepSeek 模型可用`,
      });
      onShowToast?.('DeepSeek 连接测试通过');
    } catch (err) {
      setConnectionStatus({
        type: 'error',
        text: err?.message || '连接失败，请检查网络或 API Key。',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  // === 数据备份与恢复交互状态 ===
  const fileInputRef = useRef(null);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [pendingImport, setPendingImport] = useState(null); // { data, summary, exportedAt }

  const getBackupJsonString = () => {
    const payload = buildBackupPayload({
      workoutPlans,
      workoutHistory,
      customExercises,
      exerciseNotes,
      dietHistory,
      dietTargets,
      recentFoods,
    });
    return JSON.stringify(payload, null, 2);
  };

  const handleExportFile = () => {
    try {
      const jsonStr = getBackupJsonString();
      const filename = getBackupFilename(todayDate);
      downloadBackupFile(jsonStr, filename);
      onShowToast?.(`已导出备份文件 ${filename}`);
    } catch {
      onShowToast?.('导出失败，可尝试点击“复制备份文本”', 'info');
    }
  };

  const handleCopyBackup = async () => {
    const jsonStr = getBackupJsonString();
    const ok = await copyTextToClipboard(jsonStr);
    if (ok) {
      onShowToast?.('已复制备份文本到剪贴板');
    } else {
      onShowToast?.('复制失败，请尝试导出 JSON 文件', 'info');
    }
  };

  const handleTriggerFileImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        onShowToast?.(result.error, 'info');
        return;
      }
      setPendingImport(result);
    };
    reader.onerror = () => {
      onShowToast?.('文件读取失败，请重试', 'info');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleValidatePaste = (e) => {
    e.preventDefault();
    const result = parseAndValidateBackup(pasteText);
    if (!result.ok) {
      setPasteError(result.error);
      return;
    }
    setPasteError('');
    setPasteModalOpen(false);
    setPasteText('');
    setPendingImport(result);
  };

  const handleConfirmRestore = () => {
    if (!pendingImport?.data) return;
    onRestoreBackup(pendingImport.data);
    setPendingImport(null);
  };

  const isViewingCurrentMonth = viewYear === todayY && viewMonth === (todayM || 1) - 1;

  return (
    <div className={hasActiveTimer ? 'pb-52' : 'pb-24'}>
      {/* 顶部标题 */}
      <header className="pt-safe-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D12]/92 px-4 pb-3 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-zinc-400">个人战绩 · 离线归档</div>
            <h1 className="mt-0.5 text-xl font-black tracking-tight text-white">我的</h1>
          </div>
          {stats.streakDays >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#C8FF00]/30 bg-[#C8FF00]/12 px-3 py-1 text-xs font-extrabold tabular-nums text-[#C8FF00]">
              <Flame className="h-3.5 w-3.5" />
              <span>连续 {stats.streakDays} 天</span>
            </span>
          )}
        </div>
      </header>

      <main className="space-y-3.5 px-4 pt-4">
        {/* 1. 顶部战绩统计与动态鼓励语卡片 */}
        <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#171D29] via-[#131720] to-[#0E1118] p-4 shadow-lg">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/[0.06] bg-[#0D1017]/80 px-2.5 py-3 text-center">
              <div className="text-2xl leading-none font-black tabular-nums text-[#C8FF00]">
                {stats.monthDays}
              </div>
              <div className="mt-1.5 text-[11px] font-semibold text-zinc-400">本月训练(天)</div>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-[#0D1017]/80 px-2.5 py-3 text-center">
              <div className="text-2xl leading-none font-black tabular-nums text-white">
                {stats.weekDays}
              </div>
              <div className="mt-1.5 text-[11px] font-semibold text-zinc-400">本周已练(天)</div>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-[#0D1017]/80 px-2.5 py-3 text-center">
              <div className="text-2xl leading-none font-black tabular-nums text-sky-300">
                {stats.totalDays}
              </div>
              <div className="mt-1.5 text-[11px] font-semibold text-zinc-400">累计总天数</div>
            </div>
          </div>

          {/* 动态鼓励语（点击随机切换下一句） */}
          <button
            type="button"
            onClick={handleNextQuote}
            className="mt-3 flex w-full items-start justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0D1017]/90 px-3.5 py-3 text-left transition-colors hover:border-[#C8FF00]/35 active:scale-[0.99]"
            title="点击随机切换下一句"
          >
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-md bg-[#C8FF00]/12 px-2 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                {activeCategory.label}
              </span>
              <p className="mt-1.5 text-[13px] leading-relaxed font-semibold text-zinc-100">
                “{currentQuote}”
              </p>
            </div>
            <RefreshCw className="mt-1 h-3.5 w-3.5 shrink-0 text-zinc-500" />
          </button>
        </section>

        {/* 2. 训练打卡日历（月视图） */}
        <section className="rounded-3xl border border-white/10 bg-[#131720] p-4">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleShiftMonth(-1)}
              aria-label="上个月"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#181E2B] text-zinc-300 hover:text-white active:scale-90"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleJumpTodayMonth}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-sm font-black tabular-nums text-white active:scale-95"
              title="点击回到本月今日"
            >
              <span>{formatMonthTitle(viewYear, viewMonth)}</span>
              {!isViewingCurrentMonth && (
                <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#C8FF00]">
                  回本月
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleShiftMonth(1)}
              aria-label="下个月"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#181E2B] text-zinc-300 hover:text-white active:scale-90"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* 星期表头 */}
          <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold text-zinc-500">
            {WEEKDAY_HEADERS.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>

          {/* 日期网格 */}
          <div className="grid grid-cols-7 gap-y-1.5 text-center">
            {calendarCells.map((cell) => {
              if (cell.type === 'blank') {
                return <div key={cell.key} className="h-11" />;
              }

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className="flex flex-col items-center justify-center py-0.5 active:scale-90"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-all ${
                      cell.isSelected
                        ? 'bg-[#C8FF00] font-black text-zinc-950 shadow-[0_0_14px_rgba(200,255,0,0.4)]'
                        : cell.hasTraining
                          ? 'bg-[#C8FF00]/18 font-extrabold text-[#C8FF00] ring-1 ring-[#C8FF00]/45'
                          : cell.isToday
                            ? 'bg-white/10 font-black text-white ring-1 ring-white/40'
                            : 'text-zinc-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    {cell.day}
                  </span>

                  {/* 底部状态微点：主色点(训练) + 辅助色微点(饮食) */}
                  <div className="mt-1 flex h-1.5 items-center justify-center gap-1">
                    {cell.hasTraining && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF00]" />
                    )}
                    {cell.hasDiet && (
                      <span className="h-1 w-1 rounded-full bg-sky-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 图例 */}
          <div className="mt-3 flex items-center justify-center gap-4 border-t border-white/[0.06] pt-2.5 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#C8FF00]" />
              <span>训练打卡</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              <span>饮食记录</span>
            </span>
          </div>
        </section>

        {/* 当日复盘卡片 */}
        <section className="rounded-3xl border border-white/10 bg-[#131720] p-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-white">
                {formatFullDateLabel(selectedDate)}
              </span>
              {selectedDate === todayDate && (
                <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#C8FF00]">
                  今天
                </span>
              )}
            </div>
            {dayRecap.totalSets > 0 && (
              <span className="text-[11px] font-bold tabular-nums text-[#C8FF00]">
                {dayRecap.totalSets} 组 · {dayRecap.totalVolume.toLocaleString()} kg
              </span>
            )}
          </div>

          {/* 训练部分 */}
          <div className="pt-3">
            {dayRecap.completedExercises.length > 0 ? (
              <div className="space-y-2">
                {dayRecap.completedExercises.map((ex, idx) => (
                  <div
                    key={`${ex.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0D1017] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Dumbbell className="h-3.5 w-3.5 shrink-0 text-[#C8FF00]" />
                      <span className="truncate text-xs font-bold text-zinc-100">{ex.name}</span>
                    </div>
                    <div className="shrink-0 text-[11px] font-semibold tabular-nums text-zinc-400">
                      <span>{ex.setsCount} 组</span>
                      {ex.volume > 0 && (
                        <>
                          <span className="mx-1 text-zinc-600">·</span>
                          <span className="text-zinc-300">{ex.volume.toLocaleString()} kg</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-white/10 bg-[#0D1017]/60 px-3.5 py-3 text-xs text-zinc-500">
                <Coffee className="h-4 w-4 text-zinc-500" />
                <span>休息日 · 当天未记录力量训练</span>
              </div>
            )}
          </div>

          {/* 饮食部分（单行简明展示） */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-400">
              <UtensilsCrossed className="h-3.5 w-3.5 text-sky-400" />
              <span>当日饮食</span>
            </div>
            {dayRecap.hasDiet ? (
              <div className="font-bold tabular-nums text-zinc-200">
                <span>{dayRecap.dietCalories.toLocaleString()} kcal</span>
                <span className="mx-1.5 text-zinc-600">·</span>
                <span className="text-sky-300">蛋白 {dayRecap.dietProtein}g</span>
              </div>
            ) : (
              <span className="text-[11px] text-zinc-500">暂无记录</span>
            )}
          </div>
        </section>

        {/* 3. AI 密钥设置（DeepSeek API Key 固化键独立本机持久化） */}
        <section
          ref={apiKeyCardRef}
          className="rounded-3xl border border-white/10 bg-[#131720] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#C8FF00]" />
              <h2 className="text-sm font-extrabold text-white">AI 密钥设置</h2>
              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-zinc-400">
                DeepSeek
              </span>
            </div>
            {hasSavedKey ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                <span>已配置</span>
              </span>
            ) : (
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-extrabold text-zinc-400">
                未配置
              </span>
            )}
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
            密钥独立存于本机安全隔离区，
            <span className="font-semibold text-zinc-300">
              版本更新、重置或导入备份均不会清空，且导出 JSON 自动排除
            </span>
            。
          </p>

          <form onSubmit={handleSaveApiKey} className="mt-3 space-y-2.5">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                ref={apiKeyInputRef}
                type={showApiKey ? 'text' : 'password'}
                value={apiKeyInput}
                readOnly={hasSavedKey && !isEditingKey}
                onFocus={() => {
                  if (hasSavedKey && !isEditingKey) setIsEditingKey(true);
                }}
                onChange={(e) => {
                  setApiKeyInput(e.target.value);
                  if (!isEditingKey) setIsEditingKey(true);
                  if (connectionStatus) setConnectionStatus(null);
                }}
                autoComplete="off"
                spellCheck={false}
                placeholder="填入 DeepSeek API Key（sk-...）"
                aria-label="DeepSeek API Key"
                className={`h-11 w-full rounded-2xl border pr-12 pl-10 font-mono text-xs font-medium text-white placeholder-zinc-500 outline-none transition-colors ${
                  hasSavedKey && !isEditingKey
                    ? 'border-emerald-500/30 bg-[#0D1412] text-emerald-100'
                    : 'border-white/12 bg-[#0D1017] focus:border-[#C8FF00]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? '隐藏 API Key' : '显示明文 API Key'}
                title={showApiKey ? '隐藏密钥' : '切换明文显示'}
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300 hover:text-white active:scale-90"
              >
                {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            {hasSavedKey && !isEditingKey && !isKeyDirty ? (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleStartEditKey}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-95"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>修改</span>
                </button>

                <button
                  type="button"
                  disabled={testingConnection}
                  onClick={handleTestConnection}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-95 disabled:opacity-60"
                >
                  {testingConnection ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8FF00]" />
                      <span>测试中</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-[#C8FF00]" />
                      <span>测试连接</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClearSavedKey}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl border border-red-500/25 bg-red-500/10 text-xs font-bold text-red-300 transition-colors hover:bg-red-500/18 active:scale-95"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>清空</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="submit"
                  disabled={!trimmedInputKey && !hasSavedKey}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-black transition-all active:scale-95 ${
                    !trimmedInputKey && !hasSavedKey
                      ? 'cursor-not-allowed border border-white/[0.06] bg-white/[0.04] text-zinc-500'
                      : trimmedInputKey
                        ? 'bg-[#C8FF00] text-zinc-950 shadow-[0_4px_14px_rgba(200,255,0,0.2)]'
                        : 'border border-red-500/35 bg-red-500/15 text-red-300'
                  }`}
                >
                  <span>{trimmedInputKey ? '保存' : '清空密钥'}</span>
                </button>

                <button
                  type="button"
                  disabled={testingConnection || !trimmedInputKey}
                  onClick={handleTestConnection}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors active:scale-95 ${
                    testingConnection || !trimmedInputKey
                      ? 'cursor-not-allowed border-white/[0.06] bg-[#0D1017] text-zinc-600'
                      : 'border-white/12 bg-[#181E2B] text-zinc-200 hover:border-[#C8FF00]/45 hover:text-[#C8FF00]'
                  }`}
                >
                  {testingConnection ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8FF00]" />
                      <span>测试中...</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-[#C8FF00]" />
                      <span>测试连接</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </form>

          {connectionStatus && (
            <div
              className={`mt-2.5 flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold leading-snug ${
                connectionStatus.type === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                  : 'border-red-500/35 bg-red-500/12 text-red-300'
              }`}
            >
              {connectionStatus.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{connectionStatus.text}</span>
            </div>
          )}
        </section>

        {/* 4. 数据管理卡片（导出/复制 & 导入/粘贴恢复） */}
        <section className="rounded-3xl border border-white/10 bg-[#131720] p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#C8FF00]" />
            <h2 className="text-sm font-extrabold text-white">数据备份与恢复</h2>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
            全量离线存储于本机，包含训练计划、打卡历史、自定义动作、个人笔记与饮食数据（自动排除 API Key）。
          </p>

          {/* 导出操作 */}
          <div className="mt-3.5 space-y-2">
            <button
              type="button"
              onClick={handleExportFile}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.25)] transition-transform active:scale-[0.98]"
            >
              <Download className="h-4 w-4 stroke-[2.6]" />
              <span>导出 JSON 文件</span>
            </button>

            <button
              type="button"
              onClick={handleCopyBackup}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#181E2B] text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/40 hover:text-[#C8FF00] active:scale-[0.98]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>复制备份文本（兼容安卓 WebView）</span>
            </button>
          </div>

          {/* 导入恢复操作 */}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={handleTriggerFileImport}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1017] text-xs font-bold text-zinc-300 transition-colors hover:border-white/20 hover:text-white active:scale-95"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400" />
              <span>导入 JSON 文件</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPasteText('');
                setPasteError('');
                setPasteModalOpen(true);
              }}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1017] text-xs font-bold text-zinc-300 transition-colors hover:border-white/20 hover:text-white active:scale-95"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-sky-400" />
              <span>粘贴文本恢复</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </section>

        {/* 5. 应用版本与在线自动更新卡片（基于 GitHub Releases 零后端拉取） */}
        <section className="rounded-3xl border border-white/10 bg-[#131720] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Rocket className="h-4 w-4 text-[#C8FF00]" />
              <h2 className="text-sm font-extrabold text-white">应用版本与更新</h2>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-extrabold tabular-nums text-zinc-300">
              v{APP_VERSION} · build {APP_VERSION_CODE}
            </span>
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
            {Capacitor.isNativePlatform()
              ? '启动时自动静默检测新版本；已启用固定签名，更新直接覆盖安装不丢数据。'
              : '直连 GitHub Releases 免登录拉取最新安卓 APK 安装包。'}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={onCheckAppUpdate}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#181E2B] text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-95 disabled:opacity-60"
            >
              {checkingUpdate ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8FF00]" />
                  <span>正在检查最新版本...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5 text-[#C8FF00]" />
                  <span>检查更新</span>
                </>
              )}
            </button>

            {updateInfo?.hasUpdate && (
              <button
                type="button"
                onClick={onOpenUpdateModal}
                className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl bg-[#C8FF00] px-3.5 text-xs font-black text-zinc-950 shadow-[0_4px_14px_rgba(200,255,0,0.28)] active:scale-95"
              >
                <Download className="h-3.5 w-3.5 stroke-[2.6]" />
                <span>更新 v{updateInfo.latestVersion}</span>
              </button>
            )}
          </div>

          {updateStatusMsg && (
            <div
              className={`mt-2.5 flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold leading-snug ${
                updateStatusMsg.type === 'update'
                  ? 'border-[#C8FF00]/35 bg-[#C8FF00]/10 text-[#D8FF5C]'
                  : updateStatusMsg.type === 'error'
                    ? 'border-red-500/35 bg-red-500/12 text-red-300'
                    : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
              }`}
            >
              {updateStatusMsg.type === 'error' ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{updateStatusMsg.text}</span>
            </div>
          )}
        </section>
      </main>

      {/* 粘贴文本恢复弹窗 */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 backdrop-blur-sm">
          <button
            type="button"
            aria-label="关闭粘贴弹窗"
            onClick={() => setPasteModalOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />

          <form
            onSubmit={handleValidatePaste}
            role="dialog"
            aria-modal="true"
            aria-label="粘贴备份文本恢复"
            className="animate-slide-up relative z-10 w-full max-w-[430px] rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] p-4 shadow-2xl"
            style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="flex items-center justify-between pb-3">
              <div>
                <h3 className="text-base font-black text-white">粘贴备份文本恢复</h3>
                <p className="text-[11px] text-zinc-400">粘贴之前复制的 JSON 备份内容</p>
              </div>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-zinc-400 hover:text-white"
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value);
                if (pasteError) setPasteError('');
              }}
              placeholder='在此粘贴 JSON 文本（如 {"version": 1, "data": ...}）'
              className="w-full resize-none rounded-2xl border border-white/12 bg-[#0B0E14] p-3 font-mono text-xs leading-relaxed text-zinc-200 placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
            />

            {pasteError && (
              <div className="mt-2.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-300">
                {pasteError}
              </div>
            )}

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="h-11 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-zinc-300 active:scale-95"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-[#C8FF00] text-xs font-black text-zinc-950 active:scale-95"
              >
                校验并下一步
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 导入覆盖二次确认弹窗 */}
      {pendingImport && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
          <button
            type="button"
            aria-label="取消导入"
            onClick={() => setPendingImport(null)}
            className="absolute inset-0 h-full w-full cursor-default"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="确认导入覆盖本地数据"
            className="animate-slide-up relative z-10 w-full max-w-[360px] rounded-3xl border border-amber-400/35 bg-[#121620] p-5 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">确认导入备份？</h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                  导入将覆盖当前本地数据，是否继续？
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 rounded-2xl border border-white/[0.08] bg-[#0B0E14] p-3 text-xs tabular-nums text-zinc-300">
              <div className="flex justify-between">
                <span className="text-zinc-500">训练计划</span>
                <span className="font-bold text-white">{pendingImport.summary.planCount} 套</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">训练记录日期</span>
                <span className="font-bold text-white">{pendingImport.summary.workoutDays} 天</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">饮食记录日期</span>
                <span className="font-bold text-white">{pendingImport.summary.dietDays} 天</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">专属自定义动作</span>
                <span className="font-bold text-white">{pendingImport.summary.customExCount} 个</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="h-11 rounded-xl border border-white/10 bg-white/[0.05] text-xs font-bold text-zinc-300 active:scale-95"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="h-11 rounded-xl bg-[#C8FF00] text-xs font-black text-zinc-950 active:scale-95"
              >
                确认覆盖恢复
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
