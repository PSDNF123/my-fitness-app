import {
  X,
  BookOpen,
  Zap,
  AlertTriangle,
  NotebookPen,
  Check,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export default function ExerciseTutorialModal({
  exercise,
  noteKey = '',
  noteValue = '',
  onSaveNote,
  onEditCustom,
  onDeleteCustom,
  onClose,
}) {
  const [draftNote, setDraftNote] = useState(noteValue || '');
  const [savedTip, setSavedTip] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const debounceRef = useRef(null);
  const savedTipTimerRef = useRef(null);
  const lastSavedRef = useRef(noteValue || '');

  useEffect(() => {
    setDraftNote(noteValue || '');
    lastSavedRef.current = noteValue || '';
    setSavedTip(false);
    setConfirmingDelete(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (savedTipTimerRef.current) clearTimeout(savedTipTimerRef.current);
  }, [noteKey, noteValue, exercise?.id, exercise?.name]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (savedTipTimerRef.current) clearTimeout(savedTipTimerRef.current);
    };
  }, []);

  if (!exercise) return null;

  const isCustom = Boolean(exercise.isCustom);
  const hasTutorial = Array.isArray(exercise.steps) && exercise.steps.length > 0;

  const commitNote = (valueToSave) => {
    if (!noteKey || !onSaveNote) return;
    const normalized = valueToSave;
    if (normalized === lastSavedRef.current) return;
    lastSavedRef.current = normalized;
    onSaveNote(noteKey, normalized);
    setSavedTip(true);
    if (savedTipTimerRef.current) clearTimeout(savedTipTimerRef.current);
    savedTipTimerRef.current = setTimeout(() => {
      setSavedTip(false);
    }, 1800);
  };

  const handleNoteChange = (e) => {
    const nextVal = e.target.value;
    setDraftNote(nextVal);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      commitNote(nextVal);
    }, 550);
  };

  const handleNoteBlur = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    commitNote(draftNote);
  };

  const handleSafeClose = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    commitNote(draftNote);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭动作详情"
        onClick={handleSafeClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${exercise.name} 动作详情`}
        className="animate-slide-up relative z-10 flex max-h-[86dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* 顶部拉条 */}
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="border-b border-white/[0.08] px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {isCustom && (
                  <span className="rounded-md border border-[#C8FF00]/35 bg-[#C8FF00]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                    自定义
                  </span>
                )}
                {exercise.muscleGroup && (
                  <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[11px] font-bold text-zinc-200">
                    {exercise.muscleGroup}
                  </span>
                )}
                {exercise.subMuscle && (
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                    {exercise.subMuscle}
                  </span>
                )}
                {exercise.equipment && (
                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                    {exercise.equipment}
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-lg font-black tracking-tight text-white">
                {exercise.name}
              </h2>
            </div>

            {/* 右上角：自定义动作提供编辑 & 删除，所有动作提供关闭 */}
            <div className="flex shrink-0 items-center gap-1.5">
              {isCustom && onEditCustom && (
                <button
                  type="button"
                  onClick={() => {
                    handleNoteBlur();
                    onEditCustom(exercise);
                  }}
                  aria-label="编辑自定义动作"
                  className="flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-xs font-bold text-zinc-200 transition-colors hover:border-[#C8FF00]/45 hover:text-[#C8FF00] active:scale-95"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>编辑</span>
                </button>
              )}
              {isCustom && onDeleteCustom && (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete((v) => !v)}
                  aria-label="删除自定义动作"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors active:scale-95 ${
                    confirmingDelete
                      ? 'border-red-500/50 bg-red-500/20 text-red-300'
                      : 'border-white/10 bg-white/[0.05] text-zinc-400 hover:border-red-500/40 hover:text-red-400'
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleSafeClose}
                aria-label="关闭抽屉"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 transition-colors hover:text-white active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 删除自定义动作二次确认条 */}
          {isCustom && confirmingDelete && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-red-500/35 bg-red-500/10 px-3 py-2">
              <span className="text-xs font-bold text-red-200">
                确认删除「{exercise.name}」？
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 active:scale-95"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDeleteCustom(exercise);
                  }}
                  className="rounded-lg bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
                >
                  确认删除
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 正文 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {/* 置顶：我的笔记 / 器械档位 */}
          <section className="rounded-2xl border border-white/12 bg-[#141923] p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-zinc-200">
                <NotebookPen className="h-3.5 w-3.5 text-[#C8FF00]" />
                <span>我的笔记 / 器械档位</span>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8FF00] transition-opacity duration-200 ${
                  savedTip ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <Check className="h-3 w-3 stroke-[2.8]" />
                <span>已保存</span>
              </span>
            </div>

            <textarea
              rows={3}
              maxLength={240}
              value={draftNote}
              onChange={handleNoteChange}
              onBlur={handleNoteBlur}
              placeholder="记录座椅档位、握距、发力心得..."
              className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#0D1017] p-2.5 text-[13px] leading-relaxed text-zinc-100 placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00]/60"
            />
          </section>

          {/* 通用预设教程区 */}
          {hasTutorial ? (
            <>
              <section>
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-zinc-300">
                  <BookOpen className="h-4 w-4 text-[#C8FF00]" />
                  <span>动作步骤</span>
                </div>
                <div className="space-y-2">
                  {exercise.steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-[#141923] p-3"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C8FF00]/15 text-[11px] font-black tabular-nums text-[#C8FF00]">
                        0{idx + 1}
                      </span>
                      <p className="text-[13px] leading-relaxed text-zinc-200">{step}</p>
                    </div>
                  ))}
                </div>
              </section>

              {exercise.tips && (
                <section className="rounded-2xl border border-[#C8FF00]/25 bg-[#C8FF00]/[0.07] p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[#C8FF00]">
                    <Zap className="h-4 w-4" />
                    <span>发力要领与呼吸</span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-zinc-200">{exercise.tips}</p>
                </section>
              )}

              {Array.isArray(exercise.mistakes) && exercise.mistakes.length > 0 && (
                <section>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                    <span>常见错误避坑</span>
                  </div>
                  <div className="space-y-2">
                    {exercise.mistakes.map((mistake, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.07] p-3"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <p className="text-[13px] leading-relaxed text-amber-100/90">{mistake}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <p className="px-1 text-center text-xs leading-relaxed text-zinc-500">
              {isCustom
                ? '专属自定义动作 · 上方填写的个人笔记与器械档位将直接显示在训练页卡片标题下方'
                : '该动作为自定义名称，暂无内置图文教程，可在上方自由记录你的器械档位与发力笔记'}
            </p>
          )}
        </div>

        {/* 底部关闭按钮 */}
        <div className="border-t border-white/[0.08] bg-[#0C0F16] px-4 py-3">
          <button
            type="button"
            onClick={handleSafeClose}
            className="h-11 w-full rounded-2xl bg-[#1A202E] text-sm font-extrabold text-zinc-100 transition-colors hover:bg-[#232B3D] active:scale-[0.98]"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
