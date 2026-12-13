import { Timer, Play, Pause, SkipForward, CheckCircle2 } from 'lucide-react';

function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function RestTimerBar({
  timer,
  onAdjustTime,
  onTogglePause,
  onSkip,
}) {
  if (!timer || !timer.active) return null;

  const isFinished = timer.remainingSeconds <= 0;
  const progress =
    timer.totalSeconds > 0
      ? Math.min(100, Math.max(0, (timer.remainingSeconds / timer.totalSeconds) * 100))
      : 0;

  return (
    <div
      className="fixed bottom-[78px] left-1/2 z-50 w-full max-w-[430px] -translate-x-1/2 px-3"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div
        className={`animate-slide-up overflow-hidden rounded-3xl border shadow-[0_14px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl ${
          isFinished
            ? 'border-[#C8FF00] bg-[#18220A]/95'
            : 'border-[#C8FF00]/35 bg-[#121620]/95'
        }`}
      >
        {/* 顶部倒计时进度条 */}
        <div className="h-1 w-full bg-white/10">
          <div
            className="h-full bg-[#C8FF00] transition-[width] duration-300 ease-linear"
            style={{ width: isFinished ? '100%' : `${progress}%` }}
          />
        </div>

        <div className="p-3.5">
          {isFinished ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#C8FF00] text-zinc-950">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#C8FF00]">
                    休息结束 · 准备下一组！
                  </div>
                  <div className="text-xs text-zinc-300">
                    {timer.exerciseName} · 第 {timer.setNumber} 组已完成
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSkip}
                className="h-10 shrink-0 rounded-xl bg-[#C8FF00] px-4 text-xs font-extrabold text-zinc-950 active:scale-95"
              >
                知道了
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                      timer.paused
                        ? 'bg-amber-400/15 text-amber-300'
                        : 'bg-[#C8FF00]/15 text-[#C8FF00]'
                    }`}
                  >
                    <Timer className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#C8FF00]">
                        {timer.paused ? '已暂停休息' : '组间休息倒计时'}
                      </span>
                    </div>
                    <p className="truncate text-xs text-zinc-400">
                      {timer.exerciseName} · 第 {timer.setNumber} 组后
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div className="text-[28px] leading-none font-black tracking-tight tabular-nums text-white">
                    {formatTime(timer.remainingSeconds)}
                  </div>
                </div>
              </div>

              {/* 大按钮操作栏：-15s / +15s / 暂停继续 / 跳过 */}
              <div className="mt-3 grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => onAdjustTime(-15)}
                  className="flex h-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B212E] text-xs font-bold tabular-nums text-zinc-200 transition-colors active:scale-95 active:bg-white/15"
                >
                  -15s
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustTime(15)}
                  className="flex h-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B212E] text-xs font-bold tabular-nums text-zinc-200 transition-colors active:scale-95 active:bg-white/15"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#1B212E] text-xs font-bold text-zinc-200 transition-colors active:scale-95 active:bg-white/15"
                >
                  {timer.paused ? (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current text-[#C8FF00]" />
                      <span>继续</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>暂停</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onSkip}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl bg-[#C8FF00] text-xs font-extrabold text-zinc-950 transition-transform active:scale-95"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>跳过</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
