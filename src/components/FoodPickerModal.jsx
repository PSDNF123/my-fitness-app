import {
  Search,
  X,
  Clock,
  Check,
  Flame,
  Plus,
  Sparkles,
  Loader2,
  KeyRound,
  AlertTriangle,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateFoodEntry,
  findFoodById,
  FOOD_CATEGORIES,
  FOOD_LIBRARY,
} from '../data/foods';
import { estimateFoodWithAi, estimateFoodWithAiImage } from '../utils/deepseek';
import { MEAL_TYPES } from '../utils/dietStore';
import { compressImageFileToDataUrl } from '../utils/image';

const FILTER_CATEGORIES = ['全部', ...FOOD_CATEGORIES];
const GRAM_PRESETS = [50, 100, 150, 200];
const UNIT_PRESETS = [0.5, 1, 1.5, 2];

export default function FoodPickerModal({
  isOpen,
  mealType = 'lunch',
  recentFoodIds = [],
  apiKey = '',
  onAddFoodEntry,
  onRequireApiKey,
  onGoConfigureKey,
  onClose,
}) {
  // 'library' | 'manual'
  const [activeTab, setActiveTab] = useState('library');
  const [selectedCategory, setSelectedCategory] = useState('全部');
  const [searchQuery, setSearchQuery] = useState('');

  // 食物库选中项与份量微调
  const [selectedFood, setSelectedFood] = useState(null);
  const [amountInput, setAmountInput] = useState('100');

  // 手动快记与 AI 估算（文本 + 拍照识图）状态
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [aiQuery, setAiQuery] = useState('');
  const [aiPhoto, setAiPhoto] = useState(null); // { dataUrl, sizeKB }
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNote, setAiNote] = useState('');
  const [aiEstimateKind, setAiEstimateKind] = useState(''); // '' | 'text' | 'image'

  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualError, setManualError] = useState('');

  const hasApiKey = Boolean(String(apiKey || '').trim());

  useEffect(() => {
    if (isOpen) {
      setActiveTab('library');
      setSelectedCategory('全部');
      setSearchQuery('');
      setSelectedFood(null);
      setAmountInput('100');
      setAiQuery('');
      setAiPhoto(null);
      setPhotoProcessing(false);
      setAiLoading(false);
      setAiError('');
      setAiNote('');
      setAiEstimateKind('');
      setManualName('');
      setManualCalories('');
      setManualProtein('');
      setManualCarbs('');
      setManualFat('');
      setManualError('');
    }
  }, [isOpen, mealType]);

  const mealMeta = MEAL_TYPES.find((m) => m.id === mealType) || MEAL_TYPES[1];

  const recentFoods = useMemo(
    () => recentFoodIds.map((id) => findFoodById(id)).filter(Boolean),
    [recentFoodIds]
  );

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FOOD_LIBRARY.filter((food) => {
      const matchCat = selectedCategory === '全部' || food.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        food.name.toLowerCase().includes(q) ||
        food.category.toLowerCase().includes(q) ||
        food.unitLabel.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  if (!isOpen) return null;

  const handleSelectFood = (food) => {
    setSelectedFood(food);
    setAmountInput(food.unitType === 'g' ? '100' : '1');
  };

  const calculated = selectedFood ? calculateFoodEntry(selectedFood, amountInput) : null;
  const isValidAmount = selectedFood && Number(amountInput) > 0;

  const handleConfirmLibraryAdd = () => {
    if (!selectedFood || !isValidAmount || !calculated) return;
    onAddFoodEntry({
      mealType,
      foodId: selectedFood.id,
      name: selectedFood.name,
      amountText: calculated.amountText,
      calories: calculated.calories,
      protein: calculated.protein,
      carbs: calculated.carbs,
      fat: calculated.fat,
    });
  };

  const handlePickPhotoFile = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    setPhotoProcessing(true);
    setAiError('');
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxSide: 1024,
        quality: 0.76,
      });
      setAiPhoto({ dataUrl: compressed.dataUrl, sizeKB: compressed.sizeKB });
    } catch (err) {
      setAiError(err?.message || '图片处理失败，请重试。');
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleAiEstimate = async () => {
    if (!hasApiKey) {
      onRequireApiKey?.();
      return;
    }
    const cleaned = aiQuery.trim();
    if ((!cleaned && !aiPhoto) || aiLoading || photoProcessing) return;

    setAiLoading(true);
    setAiError('');
    setManualError('');

    try {
      const estimated = aiPhoto
        ? await estimateFoodWithAiImage({
            apiKey,
            imageDataUrl: aiPhoto.dataUrl,
            description: cleaned,
          })
        : await estimateFoodWithAi({
            apiKey,
            description: cleaned,
          });
      setManualName(estimated.name);
      setManualCalories(String(estimated.calories));
      setManualProtein(String(estimated.protein));
      setManualCarbs(String(estimated.carbs));
      setManualFat(String(estimated.fat));
      setAiNote(estimated.note || '已自动回填热量与三大营养素，可按需微调');
      setAiEstimateKind(aiPhoto ? 'image' : 'text');
    } catch (err) {
      setAiError(err?.message || 'AI 估算失败，请稍后重试。');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmitManual = (e) => {
    e.preventDefault();
    const trimmedName = manualName.trim();
    const calNum = parseFloat(manualCalories);
    const proNum = manualProtein.trim() === '' ? 0 : parseFloat(manualProtein);
    const carbsNum = manualCarbs.trim() === '' ? 0 : parseFloat(manualCarbs);
    const fatNum = manualFat.trim() === '' ? 0 : parseFloat(manualFat);

    if (!trimmedName) {
      setManualError('请输入食物名称（如：外卖黄焖鸡、烤肉）');
      return;
    }
    if (Number.isNaN(calNum) || calNum < 0) {
      setManualError('请输入有效的估算热量 (kcal)');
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
      setManualError('蛋白质、碳水和脂肪请输入非负数字');
      return;
    }

    onAddFoodEntry({
      mealType,
      foodId: null,
      name: trimmedName,
      amountText:
        aiEstimateKind === 'image'
          ? 'AI 识图'
          : aiEstimateKind === 'text'
            ? 'AI 估算'
            : '手动估算',
      calories: Math.round(calNum),
      protein: Math.round(proNum * 10) / 10,
      carbs: Math.round(carbsNum * 10) / 10,
      fat: Math.round(fatNum * 10) / 10,
    });
  };

  const quickPresets = selectedFood?.unitType === 'g' ? GRAM_PRESETS : UNIT_PRESETS;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 backdrop-blur-sm">
      <button
        type="button"
        aria-label="关闭添加食物抽屉"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`添加食物到${mealMeta.label}`}
        className="animate-slide-up relative z-10 flex h-[86dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/15 bg-[#0F131B] shadow-[0_-20px_60px_rgba(0,0,0,0.9)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 pt-1 pb-3">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: mealMeta.accent }}
            />
            <h2 className="text-base font-black text-white">添加到 · {mealMeta.label}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭抽屉"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 顶部 2 Tab 切换：食物库 | 手动快记 */}
        <div className="px-4 pb-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.08] bg-[#141923] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className={`h-9 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                activeTab === 'library'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              食物库
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('manual');
                setManualError('');
              }}
              className={`h-9 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${
                activeTab === 'manual'
                  ? 'bg-[#C8FF00] text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              手动快记
            </button>
          </div>
        </div>

        {activeTab === 'library' ? (
          <>
            {/* 搜索栏 + 分类胶囊 */}
            <div className="border-b border-white/[0.08] pb-3">
              <div className="px-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索米饭、鸡胸肉、鸡蛋、蛋白粉..."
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
                {FILTER_CATEGORIES.map((cat) => {
                  const selected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`h-8 shrink-0 rounded-full border px-3.5 text-xs font-extrabold transition-all active:scale-95 ${
                        selected
                          ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950'
                          : 'border-white/10 bg-[#151A24] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 食物列表区 */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {/* 未搜索时展示「最近常吃」小胶囊 */}
              {!searchQuery.trim() && recentFoods.length > 0 && (
                <div className="mb-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-zinc-400">
                    <Clock className="h-3.5 w-3.5 text-[#C8FF00]" />
                    <span>最近常吃</span>
                  </div>
                  <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
                    {recentFoods.map((food) => {
                      const isPicked = selectedFood?.id === food.id;
                      return (
                        <button
                          key={food.id}
                          type="button"
                          onClick={() => handleSelectFood(food)}
                          className={`h-8 shrink-0 rounded-full border px-3 text-xs font-bold transition-all active:scale-95 ${
                            isPicked
                              ? 'border-[#C8FF00] bg-[#C8FF00]/20 text-[#C8FF00]'
                              : 'border-white/10 bg-[#161C27] text-zinc-200 hover:border-[#C8FF00]/40'
                          }`}
                        >
                          {food.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredFoods.length > 0 ? (
                <div className="space-y-2">
                  {filteredFoods.map((food) => {
                    const isPicked = selectedFood?.id === food.id;
                    return (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => handleSelectFood(food)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all active:scale-[0.99] ${
                          isPicked
                            ? 'border-[#C8FF00]/60 bg-[#C8FF00]/[0.09]'
                            : 'border-white/[0.07] bg-[#141923] hover:border-white/15'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-white">
                              {food.name}
                            </span>
                            <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                              {food.unitLabel}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[11px] tabular-nums text-zinc-400">
                            <span>蛋白 {food.protein}g</span>
                            <span className="text-zinc-600">·</span>
                            <span>碳 {food.carbs}g</span>
                            <span className="text-zinc-600">·</span>
                            <span>脂 {food.fat}g</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <div className="text-right tabular-nums">
                            <span className="text-sm font-black text-white">{food.calories}</span>
                            <span className="ml-0.5 text-[10px] text-zinc-500">kcal</span>
                          </div>
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                              isPicked
                                ? 'bg-[#C8FF00] text-zinc-950'
                                : 'bg-white/[0.06] text-zinc-400'
                            }`}
                          >
                            {isPicked ? (
                              <Check className="h-4 w-4 stroke-[3]" />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="text-sm font-bold text-zinc-300">未找到匹配食物</p>
                  <button
                    type="button"
                    onClick={() => {
                      setManualName(searchQuery.trim());
                      setActiveTab('manual');
                    }}
                    className="mt-3 h-9 rounded-xl border border-[#C8FF00]/40 bg-[#C8FF00]/10 px-4 text-xs font-bold text-[#C8FF00] active:scale-95"
                  >
                    去「手动快记」记录“{searchQuery.trim()}”
                  </button>
                </div>
              )}
            </div>

            {/* 选中食物后底部浮出的份量调整条 */}
            {selectedFood && calculated && (
              <div className="animate-slide-up border-t border-[#C8FF00]/30 bg-[#121722] px-4 pt-3 pb-3.5 shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-black text-white">
                        {selectedFood.name}
                      </span>
                      <span className="shrink-0 text-[11px] font-semibold text-zinc-400">
                        ({calculated.amountText})
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs font-bold tabular-nums">
                      <span className="text-[#C8FF00]">{calculated.calories} kcal</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-sky-300">蛋白 {calculated.protein}g</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFood(null)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-400 hover:text-white"
                    aria-label="取消选中"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* 4 个单手快捷份量按钮 */}
                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {quickPresets.map((val) => {
                    const isCurrent = Number(amountInput) === val;
                    const label =
                      selectedFood.unitType === 'g'
                        ? `${val}g`
                        : `${val}${selectedFood.unitShort || '份'}`;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setAmountInput(String(val))}
                        className={`h-9 rounded-xl border text-xs font-extrabold tabular-nums transition-all active:scale-95 ${
                          isCurrent
                            ? 'border-[#C8FF00] bg-[#C8FF00]/18 text-[#C8FF00]'
                            : 'border-white/10 bg-[#19202E] text-zinc-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* 自定义数字微调框 + 确认添加 */}
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="relative w-32 shrink-0">
                    <input
                      type="number"
                      inputMode="decimal"
                      step={selectedFood.unitType === 'g' ? '10' : '0.5'}
                      min="0"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      aria-label="自定义份量"
                      className="h-11 w-full rounded-xl border border-white/15 bg-[#0C1017] pr-9 pl-3 text-center text-sm font-black tabular-nums text-white outline-none focus:border-[#C8FF00]"
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-zinc-500">
                      {selectedFood.unitType === 'g' ? 'g' : selectedFood.unitShort || '份'}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!isValidAmount}
                    onClick={handleConfirmLibraryAdd}
                    className={`h-11 flex-1 rounded-xl text-sm font-black transition-transform active:scale-[0.98] ${
                      isValidAmount
                        ? 'bg-[#C8FF00] text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.28)]'
                        : 'cursor-not-allowed bg-white/10 text-zinc-500'
                    }`}
                  >
                    确认添加
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          /* 手动快记模式：顶部一句话 AI 估算 + 可微调营养表单 */
          <form onSubmit={handleSubmitManual} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 pt-1 pb-4">
              {/* 拍照识图 / 一句话 AI 估算热量模块 */}
              <div className="rounded-2xl border border-[#C8FF00]/25 bg-gradient-to-br from-[#161D2A] to-[#111620] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#C8FF00]" />
                    <span className="text-xs font-extrabold text-white">拍照识图 / 一句话估算</span>
                  </div>
                  <span className="rounded bg-[#C8FF00]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#C8FF00]">
                    {aiPhoto ? 'deepseek-flash' : 'DeepSeek'}
                  </span>
                </div>

                {hasApiKey ? (
                  <>
                    <div className="mb-2 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={aiLoading || photoProcessing}
                        onClick={() => cameraInputRef.current?.click()}
                        className="flex h-8 items-center justify-center gap-1 rounded-xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 text-[11px] font-extrabold text-[#C8FF00] active:scale-95 disabled:opacity-50"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>拍照识热量</span>
                      </button>
                      <button
                        type="button"
                        disabled={aiLoading || photoProcessing}
                        onClick={() => galleryInputRef.current?.click()}
                        className="flex h-8 items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#0B0E14] text-[11px] font-bold text-zinc-200 active:scale-95 disabled:opacity-50"
                      >
                        <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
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

                    {photoProcessing && (
                      <div className="mb-2 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-[11px] text-zinc-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8FF00]" />
                        <span>正在压缩餐食图片...</span>
                      </div>
                    )}

                    {aiPhoto && !photoProcessing && (
                      <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-[#C8FF00]/30 bg-[#0B0E14] p-1.5">
                        <img
                          src={aiPhoto.dataUrl}
                          alt="待识别餐食"
                          className="h-12 w-12 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-white">已载入照片</div>
                          <div className="text-[10px] tabular-nums text-zinc-400">
                            {aiPhoto.sizeKB} KB · 点下方按钮识图回填
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAiPhoto(null)}
                          aria-label="移除照片"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-400 hover:text-red-300 active:scale-90"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={aiQuery}
                      onChange={(e) => {
                        setAiQuery(e.target.value);
                        if (aiError) setAiError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleAiEstimate();
                        }
                      }}
                      disabled={aiLoading}
                      placeholder={
                        aiPhoto
                          ? '选填补充说明（如：米饭只吃一半、无糖）'
                          : '如：半份黄焖鸡米饭 + 一个卤蛋 + 一杯无糖美式'
                      }
                      className="w-full resize-none rounded-xl border border-white/12 bg-[#0B0E14] px-3 py-2 text-xs font-medium leading-relaxed text-white placeholder-zinc-500 outline-none transition-colors focus:border-[#C8FF00] disabled:opacity-60"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-zinc-500">
                        自动回填热量与蛋白/碳水/脂肪，可微调后入账
                      </span>
                      <button
                        type="button"
                        disabled={aiLoading || photoProcessing || (!aiQuery.trim() && !aiPhoto)}
                        onClick={handleAiEstimate}
                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-black transition-all active:scale-95 ${
                          aiLoading || photoProcessing || (!aiQuery.trim() && !aiPhoto)
                            ? 'cursor-not-allowed bg-white/10 text-zinc-500'
                            : 'bg-[#C8FF00] text-zinc-950 shadow-[0_4px_14px_rgba(200,255,0,0.25)]'
                        }`}
                      >
                        {aiLoading ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>{aiPhoto ? '识图中...' : '估算中...'}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>{aiPhoto ? 'AI 识图估算' : 'AI 估算'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {aiError && (
                      <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-red-500/35 bg-red-500/12 px-2.5 py-2 text-[11px] font-bold text-red-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{aiError}</span>
                      </div>
                    )}

                    {aiNote && !aiError && (
                      <div className="mt-2 rounded-xl border border-[#C8FF00]/25 bg-[#C8FF00]/[0.08] px-2.5 py-1.5 text-[11px] leading-snug text-[#D8FF5C]">
                        AI 拆解：{aiNote}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B0E14]/80 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2 text-[11px] text-zinc-400">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span className="leading-snug">
                        请先在「我的」页面填入 API Key
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => (onRequireApiKey ? onRequireApiKey() : onGoConfigureKey?.())}
                      className="h-7 shrink-0 rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 text-[11px] font-extrabold text-amber-200 active:scale-95"
                    >
                      去填写
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="manual-food-name"
                  className="mb-1.5 block text-xs font-bold text-zinc-300"
                >
                  食物名称 <span className="text-[#C8FF00]">*</span>
                </label>
                <input
                  id="manual-food-name"
                  type="text"
                  maxLength={30}
                  value={manualName}
                  onChange={(e) => {
                    setManualName(e.target.value);
                    if (manualError) setManualError('');
                  }}
                  placeholder="例如：黄焖鸡外卖、牛肉拉面、聚餐烤肉"
                  className="h-11 w-full rounded-2xl border border-white/15 bg-[#151A24] px-3.5 text-sm font-bold text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="manual-food-calories"
                    className="mb-1.5 flex items-center gap-1 text-xs font-bold text-zinc-300"
                  >
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    <span>热量 (kcal)</span>
                    <span className="text-[#C8FF00]">*</span>
                  </label>
                  <input
                    id="manual-food-calories"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={manualCalories}
                    onChange={(e) => {
                      setManualCalories(e.target.value);
                      if (manualError) setManualError('');
                    }}
                    placeholder="例如：650"
                    className="h-11 w-full rounded-2xl border border-white/15 bg-[#151A24] px-3.5 text-base font-black tabular-nums text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="manual-food-protein"
                    className="mb-1.5 block text-xs font-bold text-zinc-300"
                  >
                    蛋白质 (g) <span className="font-normal text-zinc-500">选填</span>
                  </label>
                  <input
                    id="manual-food-protein"
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    value={manualProtein}
                    onChange={(e) => {
                      setManualProtein(e.target.value);
                      if (manualError) setManualError('');
                    }}
                    placeholder="0"
                    className="h-11 w-full rounded-2xl border border-white/15 bg-[#151A24] px-3.5 text-base font-black tabular-nums text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                  />
                </div>
              </div>

              {/* 碳水与脂肪（AI 估算自动回填，也可手动微调） */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="manual-food-carbs"
                    className="mb-1.5 block text-[11px] font-bold text-zinc-400"
                  >
                    碳水 (g) <span className="font-normal text-zinc-500">选填</span>
                  </label>
                  <input
                    id="manual-food-carbs"
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    value={manualCarbs}
                    onChange={(e) => {
                      setManualCarbs(e.target.value);
                      if (manualError) setManualError('');
                    }}
                    placeholder="0"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#141923] px-3 text-sm font-bold tabular-nums text-zinc-100 placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="manual-food-fat"
                    className="mb-1.5 block text-[11px] font-bold text-zinc-400"
                  >
                    脂肪 (g) <span className="font-normal text-zinc-500">选填</span>
                  </label>
                  <input
                    id="manual-food-fat"
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    value={manualFat}
                    onChange={(e) => {
                      setManualFat(e.target.value);
                      if (manualError) setManualError('');
                    }}
                    placeholder="0"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#141923] px-3 text-sm font-bold tabular-nums text-zinc-100 placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                  />
                </div>
              </div>

              {manualError && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-bold text-red-300">
                  {manualError}
                </div>
              )}
            </div>

            <div className="border-t border-white/[0.08] bg-[#0F131B] px-4 py-3">
              <button
                type="submit"
                className="h-12 w-full rounded-2xl bg-[#C8FF00] text-sm font-black text-zinc-950 shadow-[0_6px_22px_rgba(200,255,0,0.28)] transition-transform active:scale-[0.98]"
              >
                确认入账 · {mealMeta.label}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
