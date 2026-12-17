import {
  Sparkles,
  X,
  Loader2,
  AlertTriangle,
  KeyRound,
  Flame,
  Beef,
  UtensilsCrossed,
  SlidersHorizontal,
  Check,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  estimateDietTargetsWithAi,
  estimateFoodWithAi,
  estimateFoodWithAiImage,
} from '../utils/deepseek';
import { loadBodyProfile, MEAL_TYPES, saveBodyProfile } from '../utils/dietStore';
import { compressImageFileToDataUrl } from '../utils/image';

const GOAL_OPTIONS = [
  { id: 'cut', label: '减脂' },
  { id: 'maintain', label: '维持' },
  { id: 'bulk', label: '增肌' },
];

function getDefaultMealTypeByTime() {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

export default function AiDietModal({
  isOpen,
  initialMode = 'meal', // 'meal' | 'target'
  apiKey = '',
  dietTargets = { calories: 2000, protein: 130 },
  onAddFoodEntry,
  onSaveTargets,
  onGoConfigureKey,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode);

  // === Tab 1: 一句话 / 拍照记一餐 ===
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [mealType, setMealType] = useState(getDefaultMealTypeByTime);
  const [foodQuery, setFoodQuery] = useState('');
  const [foodPhoto, setFoodPhoto] = useState(null); // { dataUrl, sizeKB }
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [foodLoading, setFoodLoading] = useState(false);
  const [foodError, setFoodError] = useState('');
  const [foodResult, setFoodResult] = useState(null); // { name, calories, protein, carbs, fat, note }
  const [foodFormError, setFoodFormError] = useState('');

  // === Tab 2: 身体数据算目标 ===
  const [bodyProfile, setBodyProfile] = useState(() => loadBodyProfile());
  const [targetLoading, setTargetLoading] = useState(false);
  const [targetError, setTargetError] = useState('');
  const [targetResult, setTargetResult] = useState(null); // { calories, protein, tdee, note }

  const hasApiKey = Boolean(String(apiKey || '').trim());

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode === 'target' ? 'target' : 'meal');
      setMealType(getDefaultMealTypeByTime());
      setFoodError('');
      setFoodFormError('');
      setTargetError('');
      setBodyProfile(loadBodyProfile());
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const activeMealMeta = MEAL_TYPES.find((m) => m.id === mealType) || MEAL_TYPES[1];

  const handleUpdateBodyField = (field, value) => {
    setBodyProfile((prev) => {
      const next = { ...prev, [field]: value };
      saveBodyProfile(next);
      return next;
    });
    if (targetError) setTargetError('');
  };

  // 选择或拍摄餐食图片并前端压缩
  const handlePickPhotoFile = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    setPhotoProcessing(true);
    setFoodError('');
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxSide: 1024,
        quality: 0.76,
      });
      setFoodPhoto({ dataUrl: compressed.dataUrl, sizeKB: compressed.sizeKB });
    } catch (err) {
      setFoodError(err?.message || '图片处理失败，请重试。');
    } finally {
      setPhotoProcessing(false);
    }
  };

  // 调用 AI 估算一餐热量（支持拍照识图 / 文本 / 图文混合）
  const handleEstimateMeal = async () => {
    const cleaned = foodQuery.trim();
    if ((!cleaned && !foodPhoto) || foodLoading || photoProcessing) return;

    setFoodLoading(true);
    setFoodError('');
    setFoodFormError('');

    try {
      const res = foodPhoto
        ? await estimateFoodWithAiImage({
            apiKey,
            imageDataUrl: foodPhoto.dataUrl,
            description: cleaned,
          })
        : await estimateFoodWithAi({ apiKey, description: cleaned });

      setFoodResult({
        name: res.name,
        calories: String(res.calories),
        protein: String(res.protein),
        carbs: String(res.carbs),
        fat: String(res.fat),
        note: res.note,
        fromImage: Boolean(foodPhoto),
      });
    } catch (err) {
      setFoodError(err?.message || 'AI 估算失败，请稍后重试。');
    } finally {
      setFoodLoading(false);
    }
  };

  const handleConfirmMealEntry = (e) => {
    e.preventDefault();
    if (!foodResult) return;

    const trimmedName = String(foodResult.name || '').trim();
    const calNum = parseFloat(foodResult.calories);
    const proNum = foodResult.protein === '' ? 0 : parseFloat(foodResult.protein);
    const carbsNum = foodResult.carbs === '' ? 0 : parseFloat(foodResult.carbs);
    const fatNum = foodResult.fat === '' ? 0 : parseFloat(foodResult.fat);

    if (!trimmedName) {
      setFoodFormError('请输入食物名称');
      return;
    }
    if (Number.isNaN(calNum) || calNum < 0) {
      setFoodFormError('请输入有效的热量数值');
      return;
    }
    if (
      Number.isNaN(proNum) ||
      proNum < 0 ||
      Number.isNaN(carbsNum) ||
      carbsNum < 0 ||
      Number.isNaN(fatNum) ||
      fatNum < 0
    ) {
      setFoodFormError('营养素请输入非负数字');
      return;
    }

    onAddFoodEntry?.({
      mealType,
      foodId: null,
      name: trimmedName,
      amountText: foodResult.fromImage ? 'AI 识图' : 'AI 估算',
      calories: Math.round(calNum),
      protein: Math.round(proNum * 10) / 10,
      carbs: Math.round(carbsNum * 10) / 10,
      fat: Math.round(fatNum * 10) / 10,
    });
    setFoodQuery('');
    setFoodPhoto(null);
    setFoodResult(null);
    onClose?.();
  };

  // 调用 AI 按身体数据测算每日热量与蛋白质目标
  const handleEstimateTargets = async () => {
    if (targetLoading) return;
    saveBodyProfile(bodyProfile);
    setTargetLoading(true);
    setTargetError('');

    try {
      const res = await estimateDietTargetsWithAi({ apiKey, bodyProfile });
      setTargetResult({
        calories: String(res.calories),
        protein: String(res.protein),
        tdee: res.tdee,
        note: res.note,
      });
    } catch (err) {
      setTargetError(err?.message || 'AI 测算失败，请稍后重试。');
    } finally {
      setTargetLoading(false);
    }
  };

  const handleConfirmSaveTargets = (e) => {
    e.preventDefault();
    if (!targetResult) return;
    const nextCal = Math.max(500, Math.min(10000, Math.round(Number(targetResult.calories) || dietTargets.calories)));
    const nextPro = Math.max(20, Math.min(500, Math.round(Number(targetResult.protein) || dietTargets.protein)));
    onSaveTargets?.({ calories: nextCal, protein: nextPro });
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭 AI 饮食助手"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 饮食助手"
        className="animate-slide-up relative z-10 flex h-[88dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.9)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* 抽屉头部 */}
        <div className="flex items-center justify-between gap-2 px-4 pt-1 pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#C8FF00]" />
              <h2 className="text-base font-black text-white">AI 饮食助手</h2>
              <span className="rounded bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C8FF00]">
                DeepSeek
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              拍照/一句话估热量直接入账 · 身体数据算每日目标
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭抽屉"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 双功能 Tab 切换 */}
        <div className="border-b border-white/[0.08] px-4 pb-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.08] bg-[#141923] p-1">
            <button
              type="button"
              onClick={() => setMode('meal')}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                mode === 'meal'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>记一餐 · 估热量</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('target')}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                mode === 'target'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>身体数据 · 算目标</span>
            </button>
          </div>
        </div>

        {/* 未配置 Key 提醒 */}
        {!hasApiKey && (
          <div className="px-4 pt-3">
            <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-[11px] font-bold text-amber-200">
                <KeyRound className="h-4 w-4 shrink-0 text-amber-300" />
                <span>请先在「我的」配置 DeepSeek API Key</span>
              </div>
              {onGoConfigureKey && (
                <button
                  type="button"
                  onClick={onGoConfigureKey}
                  className="h-8 shrink-0 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 active:scale-95"
                >
                  去配置
                </button>
              )}
            </div>
          </div>
        )}

        {mode === 'meal' ? (
          /* ================= 模式一：一句话估热量并计入 ================= */
          <form onSubmit={handleConfirmMealEntry} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5">
              {/* 选择计入哪一餐 */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold text-zinc-400">计入餐次</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {MEAL_TYPES.map((meal) => {
                    const selected = meal.id === mealType;
                    return (
                      <button
                        key={meal.id}
                        type="button"
                        onClick={() => setMealType(meal.id)}
                        className={`flex h-9 items-center justify-center gap-1 rounded-xl border text-xs font-extrabold transition-all active:scale-95 ${
                          selected
                            ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                            : 'border-white/10 bg-[#141923] text-zinc-300 hover:text-white'
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: meal.accent }}
                        />
                        <span>{meal.label.replace('/补剂', '')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 拍照 / 选图 + 自然语言输入与 AI 估算触发 */}
              <div className="rounded-2xl border border-white/10 bg-[#131823] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="ai-diet-meal-input"
                    className="text-xs font-extrabold text-zinc-200"
                  >
                    拍照识图或一句话描述
                  </label>
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                    {foodPhoto ? 'deepseek-flash 识图' : '支持图文混合'}
                  </span>
                </div>

                {/* 拍照 / 相册按钮 */}
                <div className="mb-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={foodLoading || photoProcessing}
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/10 text-xs font-extrabold text-[#C8FF00] transition-colors hover:bg-[#C8FF00]/18 active:scale-95 disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4" />
                    <span>拍照识热量</span>
                  </button>
                  <button
                    type="button"
                    disabled={foodLoading || photoProcessing}
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#0B0E14] text-xs font-bold text-zinc-200 transition-colors hover:border-white/25 hover:text-white active:scale-95 disabled:opacity-50"
                  >
                    <ImageIcon className="h-4 w-4 text-sky-400" />
                    <span>相册选图</span>
                  </button>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePickPhotoFile}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePickPhotoFile}
                  className="hidden"
                />

                {/* 照片预览卡 */}
                {photoProcessing && (
                  <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2.5 text-xs text-zinc-300">
                    <Loader2 className="h-4 w-4 animate-spin text-[#C8FF00]" />
                    <span>正在压缩餐食照片以加速识图...</span>
                  </div>
                )}

                {foodPhoto && !photoProcessing && (
                  <div className="mb-2.5 flex items-center gap-3 rounded-xl border border-[#C8FF00]/30 bg-[#0B0E14] p-2">
                    <img
                      src={foodPhoto.dataUrl}
                      alt="待识别的餐食照片"
                      className="h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-white">已载入餐食照片</div>
                      <div className="mt-0.5 text-[11px] tabular-nums text-zinc-400">
                        已自动压缩至 {foodPhoto.sizeKB} KB · 可直接识图
                      </div>
                      <div className="mt-0.5 text-[10px] text-zinc-500">
                        下方可补充说明（如：米饭只吃了一半）
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFoodPhoto(null)}
                      aria-label="移除照片"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-400 hover:bg-red-500/15 hover:text-red-300 active:scale-90"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <textarea
                  id="ai-diet-meal-input"
                  rows={foodPhoto ? 2 : 3}
                  value={foodQuery}
                  onChange={(e) => {
                    setFoodQuery(e.target.value);
                    if (foodError) setFoodError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleEstimateMeal();
                    }
                  }}
                  disabled={foodLoading}
                  placeholder={
                    foodPhoto
                      ? '选填补充说明：例如“米饭只吃一半、汤没喝、无糖可乐”'
                      : '例如：一碗兰州牛肉面加了一份牛肉 + 一个茶叶蛋 + 半瓶无糖乌龙茶'
                  }
                  className="w-full resize-none rounded-xl border border-white/12 bg-[#0B0E14] px-3 py-2.5 text-xs font-medium leading-relaxed text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00] disabled:opacity-60"
                />

                <button
                  type="button"
                  disabled={!hasApiKey || foodLoading || photoProcessing || (!foodQuery.trim() && !foodPhoto)}
                  onClick={handleEstimateMeal}
                  className={`mt-2.5 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-black transition-all active:scale-[0.98] ${
                    !hasApiKey || foodLoading || photoProcessing || (!foodQuery.trim() && !foodPhoto)
                      ? 'cursor-not-allowed bg-white/10 text-zinc-500'
                      : 'bg-[#C8FF00] text-zinc-950 shadow-[0_4px_16px_rgba(200,255,0,0.25)]'
                  }`}
                >
                  {foodLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {foodPhoto
                          ? 'DeepSeek 正在识图估算热量与蛋白...'
                          : 'DeepSeek 正在估算热量与蛋白...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>{foodPhoto ? 'AI 识图估算热量' : 'AI 估算这顿热量'}</span>
                    </>
                  )}
                </button>

                {foodError && (
                  <div className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-red-500/35 bg-red-500/12 px-3 py-2 text-[11px] font-bold text-red-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{foodError}</span>
                  </div>
                )}
              </div>

              {/* AI 估算结果可微调预览卡片 */}
              {foodResult && (
                <div className="animate-slide-up space-y-3 rounded-2xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                      估算完成 · 可微调后入账
                    </span>
                  </div>

                  {foodResult.note && (
                    <div className="rounded-xl border border-[#C8FF00]/20 bg-[#C8FF00]/[0.07] px-3 py-2 text-[11px] leading-relaxed text-[#D8FF5C]">
                      AI 拆解：{foodResult.note}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                      入账名称
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={foodResult.name}
                      onChange={(e) =>
                        setFoodResult((prev) => ({ ...prev, name: e.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-white/12 bg-[#0C1017] px-3 text-sm font-bold text-white outline-none focus:border-[#C8FF00]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-zinc-300">
                        <Flame className="h-3 w-3 text-orange-400" />
                        <span>热量 (kcal)</span>
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={foodResult.calories}
                        onChange={(e) =>
                          setFoodResult((prev) => ({ ...prev, calories: e.target.value }))
                        }
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0C1017] px-3 text-base font-black tabular-nums text-[#C8FF00] outline-none focus:border-[#C8FF00]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-zinc-300">
                        <Beef className="h-3 w-3 text-sky-400" />
                        <span>蛋白质 (g)</span>
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={foodResult.protein}
                        onChange={(e) =>
                          setFoodResult((prev) => ({ ...prev, protein: e.target.value }))
                        }
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0C1017] px-3 text-base font-black tabular-nums text-sky-300 outline-none focus:border-[#C8FF00]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-zinc-500">
                        碳水 (g)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={foodResult.carbs}
                        onChange={(e) =>
                          setFoodResult((prev) => ({ ...prev, carbs: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-white/10 bg-[#0C1017] px-3 text-xs font-bold tabular-nums text-zinc-200 outline-none focus:border-[#C8FF00]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-zinc-500">
                        脂肪 (g)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={foodResult.fat}
                        onChange={(e) =>
                          setFoodResult((prev) => ({ ...prev, fat: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-white/10 bg-[#0C1017] px-3 text-xs font-bold tabular-nums text-zinc-200 outline-none focus:border-[#C8FF00]"
                      />
                    </div>
                  </div>

                  {foodFormError && (
                    <div className="rounded-xl border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-300">
                      {foodFormError}
                    </div>
                  )}
                </div>
              )}
            </div>

            {foodResult && (
              <div className="border-t border-white/[0.08] bg-[#0F131B] px-4 py-3">
                <button
                  type="submit"
                  className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-sm font-black text-zinc-950 shadow-[0_6px_22px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                  <span>一键计入 · {activeMealMeta.label}</span>
                </button>
              </div>
            )}
          </form>
        ) : (
          /* ================= 模式二：输入身体数据，AI 测算每日热量与蛋白质目标 ================= */
          <form onSubmit={handleConfirmSaveTargets} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5">
              <div className="space-y-3 rounded-2xl border border-white/10 bg-[#131823] p-3.5">
                {/* 性别 + 目标 */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="mb-1.5 text-[11px] font-bold text-zinc-400">性别</div>
                    <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0B0E14] p-1">
                      {[
                        { id: 'male', label: '男' },
                        { id: 'female', label: '女' },
                      ].map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleUpdateBodyField('gender', g.id)}
                          className={`h-8 rounded-lg text-xs font-extrabold transition-all ${
                            bodyProfile.gender === g.id
                              ? 'bg-[#C8FF00] text-zinc-950'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[11px] font-bold text-zinc-400">当前目标</div>
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#0B0E14] p-1">
                      {GOAL_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleUpdateBodyField('goal', opt.id)}
                          className={`h-8 rounded-lg text-xs font-extrabold transition-all ${
                            bodyProfile.goal === opt.id
                              ? 'bg-[#C8FF00] text-zinc-950'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 身高 / 体重 / 年龄 */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                      身高 (cm)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="100"
                      max="240"
                      value={bodyProfile.heightCm}
                      onChange={(e) => handleUpdateBodyField('heightCm', e.target.value)}
                      placeholder="175"
                      className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2.5 text-center text-sm font-black tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                      体重 (kg)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="30"
                      max="250"
                      value={bodyProfile.weightKg}
                      onChange={(e) => handleUpdateBodyField('weightKg', e.target.value)}
                      placeholder="72"
                      className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2.5 text-center text-sm font-black tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                      年龄 (岁)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="12"
                      max="99"
                      value={bodyProfile.age}
                      onChange={(e) => handleUpdateBodyField('age', e.target.value)}
                      placeholder="26"
                      className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2.5 text-center text-sm font-black tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                    />
                  </div>
                </div>

                {/* 每周训练频率 */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-zinc-400">
                    <span>每周训练次数</span>
                    <span className="tabular-nums text-[#C8FF00]">
                      每周 {bodyProfile.workoutsPerWeek || 0} 练
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {['0', '2', '3', '4', '5', '6'].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => handleUpdateBodyField('workoutsPerWeek', num)}
                        className={`h-8 rounded-xl border text-xs font-extrabold tabular-nums transition-all active:scale-95 ${
                          String(bodyProfile.workoutsPerWeek) === num
                            ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                            : 'border-white/10 bg-[#0B0E14] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {num}次
                      </button>
                    ))}
                  </div>
                </div>

                {/* 补充说明 */}
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                    补充说明 <span className="font-normal text-zinc-500">（选填：体脂率、久坐/体力活等）</span>
                  </label>
                  <input
                    type="text"
                    value={bodyProfile.extraNote}
                    onChange={(e) => handleUpdateBodyField('extraNote', e.target.value)}
                    placeholder="例如：上班久坐，体脂约20%，想稳步减脂不掉肌"
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-3 text-xs font-medium text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                  />
                </div>

                <button
                  type="button"
                  disabled={!hasApiKey || targetLoading}
                  onClick={handleEstimateTargets}
                  className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-black transition-all active:scale-[0.98] ${
                    !hasApiKey || targetLoading
                      ? 'cursor-not-allowed bg-white/10 text-zinc-500'
                      : 'bg-[#C8FF00] text-zinc-950 shadow-[0_4px_16px_rgba(200,255,0,0.25)]'
                  }`}
                >
                  {targetLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>正在根据身体数据测算目标...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>AI 测算每日热量与蛋白质目标</span>
                    </>
                  )}
                </button>

                {targetError && (
                  <div className="flex items-start gap-1.5 rounded-xl border border-red-500/35 bg-red-500/12 px-3 py-2 text-[11px] font-bold text-red-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{targetError}</span>
                  </div>
                )}
              </div>

              {/* AI 测算结果卡片（可微调后一键填入） */}
              {targetResult && (
                <div className="animate-slide-up space-y-3 rounded-2xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
                      AI 推荐每日目标
                    </span>
                    {targetResult.tdee > 0 && (
                      <span className="text-[11px] font-bold tabular-nums text-zinc-400">
                        估算 TDEE ≈ {targetResult.tdee} kcal
                      </span>
                    )}
                  </div>

                  {targetResult.note && (
                    <div className="rounded-xl border border-[#C8FF00]/20 bg-[#C8FF00]/[0.07] px-3 py-2 text-[11px] leading-relaxed text-[#D8FF5C]">
                      {targetResult.note}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-zinc-300">
                        <Flame className="h-3.5 w-3.5 text-[#C8FF00]" />
                        <span>每日目标热量 (kcal)</span>
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="500"
                        max="10000"
                        value={targetResult.calories}
                        onChange={(e) =>
                          setTargetResult((prev) => ({ ...prev, calories: e.target.value }))
                        }
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0C1017] px-3 text-base font-black tabular-nums text-[#C8FF00] outline-none focus:border-[#C8FF00]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-zinc-300">
                        <Beef className="h-3.5 w-3.5 text-sky-400" />
                        <span>每日目标蛋白质 (g)</span>
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="20"
                        max="500"
                        value={targetResult.protein}
                        onChange={(e) =>
                          setTargetResult((prev) => ({ ...prev, protein: e.target.value }))
                        }
                        className="h-11 w-full rounded-xl border border-white/12 bg-[#0C1017] px-3 text-base font-black tabular-nums text-sky-300 outline-none focus:border-[#C8FF00]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {targetResult && (
              <div className="border-t border-white/[0.08] bg-[#0F131B] px-4 py-3">
                <button
                  type="submit"
                  className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-sm font-black text-zinc-950 shadow-[0_6px_22px_rgba(200,255,0,0.28)] active:scale-[0.98]"
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                  <span>一键填入并保存目标</span>
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
