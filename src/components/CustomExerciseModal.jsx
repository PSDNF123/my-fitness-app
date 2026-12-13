import { X, NotebookPen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MUSCLE_GROUPS } from '../data/exercises';
import { EQUIPMENT_OPTIONS } from '../utils/exerciseStore';

export default function CustomExerciseModal({
  isOpen,
  editingExercise = null,
  initialNote = '',
  defaultMuscleGroup = '胸',
  onSubmit,
  onClose,
}) {
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('胸');
  const [equipment, setEquipment] = useState('固定器械');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const isEdit = Boolean(editingExercise);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExercise) {
      setName(editingExercise.name || '');
      setMuscleGroup(
        MUSCLE_GROUPS.includes(editingExercise.muscleGroup)
          ? editingExercise.muscleGroup
          : '胸'
      );
      setEquipment(
        EQUIPMENT_OPTIONS.includes(editingExercise.equipment)
          ? editingExercise.equipment
          : '其他'
      );
      setNote(initialNote || '');
    } else {
      setName('');
      setMuscleGroup(MUSCLE_GROUPS.includes(defaultMuscleGroup) ? defaultMuscleGroup : '胸');
      setEquipment('固定器械');
      setNote('');
    }
    setError('');
  }, [isOpen, editingExercise, initialNote, defaultMuscleGroup]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('请输入动作名称');
      return;
    }

    onSubmit(
      {
        ...(editingExercise?.id ? { id: editingExercise.id } : {}),
        name: trimmedName,
        muscleGroup,
        equipment,
        note: note.trim(),
      },
      isEdit
    );
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/80 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭自定义动作表单"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? '编辑自定义动作' : '新增自定义动作'}
        className="animate-slide-up relative z-10 flex max-h-[86dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.9)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <div>
            <h2 className="text-lg font-black tracking-tight text-white">
              {isEdit ? '编辑自定义动作' : '新增专属动作'}
            </h2>
            <p className="text-[11px] text-zinc-400">
              保存后可在动作库与计划编排中随时搜索选用
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {/* 动作名称 */}
            <div>
              <label
                htmlFor="custom-ex-name"
                className="mb-1.5 block text-xs font-bold text-zinc-300"
              >
                动作名称 <span className="text-[#C8FF00]">*</span>
              </label>
              <input
                id="custom-ex-name"
                type="text"
                autoFocus
                maxLength={28}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="例如：悍马机上斜推胸、单臂绳索下拉"
                className="h-12 w-full rounded-2xl border border-white/15 bg-[#151A24] px-3.5 text-sm font-bold text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00]"
              />
            </div>

            {/* 目标肌群 */}
            <div>
              <div className="mb-2 text-xs font-bold text-zinc-300">
                目标肌群 <span className="text-[#C8FF00]">*</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {MUSCLE_GROUPS.map((group) => {
                  const selected = muscleGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setMuscleGroup(group)}
                      className={`h-10 rounded-xl border text-xs font-extrabold transition-all active:scale-95 ${
                        selected
                          ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950'
                          : 'border-white/10 bg-[#151A24] text-zinc-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {group}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 器械类型 */}
            <div>
              <div className="mb-2 text-xs font-bold text-zinc-300">
                器械 <span className="text-[#C8FF00]">*</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {EQUIPMENT_OPTIONS.map((item) => {
                  const selected = equipment === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setEquipment(item)}
                      className={`h-10 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                        selected
                          ? 'border-[#C8FF00]/60 bg-[#C8FF00]/15 text-[#C8FF00]'
                          : 'border-white/10 bg-[#151A24] text-zinc-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 选填：个人笔记与器械设置 */}
            <div>
              <label
                htmlFor="custom-ex-note"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-zinc-300"
              >
                <NotebookPen className="h-3.5 w-3.5 text-[#C8FF00]" />
                <span>个人笔记与器械设置</span>
                <span className="font-normal text-zinc-500">（选填）</span>
              </label>
              <textarea
                id="custom-ex-note"
                rows={3}
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="记录座椅档位、握距、靠垫位置或发力心得..."
                className="w-full resize-none rounded-2xl border border-white/12 bg-[#151A24] p-3 text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-bold text-red-300">
                {error}
              </div>
            )}
          </div>

          {/* 底部按钮 */}
          <div className="grid grid-cols-[1fr_2fr] gap-2.5 border-t border-white/[0.08] bg-[#0C0F16] px-4 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-2xl border border-white/10 bg-[#161B26] text-sm font-bold text-zinc-300 active:scale-[0.98]"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-12 rounded-2xl bg-[#C8FF00] text-sm font-black text-zinc-950 shadow-[0_6px_22px_rgba(200,255,0,0.28)] transition-transform active:scale-[0.98]"
            >
              {isEdit ? '保存修改' : '保存专属动作'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
