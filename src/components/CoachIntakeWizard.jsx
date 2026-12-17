import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Check,
  Dumbbell,
  HeartPulse,
  KeyRound,
  Sparkles,
  Target,
} from 'lucide-react';
import { useState } from 'react';

const BODY_TYPE_OPTIONS = [
  { id: '偏瘦难长肉', label: '偏瘦难长肉', desc: '体脂偏低 · 骨架偏细' },
  { id: '正常匀称', label: '正常匀称', desc: '体脂适中 · 想更有线条' },
  { id: '隐性肥胖(泡芙人)', label: '隐性肥胖 / 泡芙人', desc: '体重不高但腰腹有肉' },
  { id: '明显超重', label: '明显超重', desc: '体脂偏高 · 优先安全减重' },
  { id: '已有训练痕迹', label: '已有肌肉线条', desc: '有一定肌量 · 追求突破' },
];

const EXPERIENCE_OPTIONS = [
  { id: '0基础纯新手', label: '0 基础纯新手', isBeginner: true },
  { id: '断续练过(半年内)', label: '断续练过（半年内）', isBeginner: true },
  { id: '规律入门(半年~1年)', label: '规律入门（半年~1年）', isBeginner: false },
  { id: '进阶(1~2年)', label: '进阶（1~2年）', isBeginner: false },
  { id: '老手(2年以上)', label: '老手（2年以上）', isBeginner: false },
];

const DAYS_OPTIONS = ['2', '3', '4', '5', '6'];
const DURATION_OPTIONS = ['30~45分', '45~60分', '60~90分'];

const EQUIPMENT_OPTIONS = [
  '商业全器械健身房',
  '社区/单位简配器械',
  '居家哑铃/弹力带',
  '纯自重无器械',
];

const NEAT_OPTIONS = [
  '久坐办公(<4千步)',
  '轻度活动(5~8千步)',
  '走动较多(8千步+)',
  '体力工作',
];

const SLEEP_OPTIONS = ['不足6小时', '6~7小时', '7~8小时', '8小时以上'];
const STRESS_OPTIONS = ['压力大易疲劳', '中等', '精力充沛'];

const PAIN_POSTURE_OPTIONS = [
  '均无不适',
  '肩前/肩峰不适',
  '下背/腰易酸',
  '膝盖不适/弹响',
  '手腕/肘部不适',
  '圆肩驼背/颈紧',
  '深蹲蹲不下去',
];

const GOAL_OPTIONS = [
  { id: '减脂保肌', dietGoal: 'cut', desc: '稳步降体脂，保住肌肉与力量' },
  { id: '体态重塑(同步降脂增肌)', dietGoal: 'cut', desc: '改善腰腹松软，提升紧致线条' },
  { id: '增肌增围', dietGoal: 'bulk', desc: '提升肌肉维度与整体骨架感' },
  { id: '力量突破', dietGoal: 'maintain', desc: '系统提升三大项与综合力量' },
  { id: '体能恢复与体态改善', dietGoal: 'maintain', desc: '缓解久坐僵硬，找回运动状态' },
];

const FOCUS_AREA_OPTIONS = ['全身均衡', '胸', '背', '肩', '手臂', '臀腿', '核心/腰腹'];

const DIET_ENV_OPTIONS = ['外卖为主', '食堂为主', '自己做饭', '外卖+自炊混合'];
const PROTEIN_POWDER_OPTIONS = ['接受蛋白粉', '暂不喝蛋白粉'];
const TIMEFRAME_OPTIONS = ['4~8周快速上手', '8~12周明显变化', '长期习惯养成'];

const STEP_META = [
  { step: 1, title: '身体与体型', icon: Activity },
  { step: 2, title: '底子与器械', icon: Dumbbell },
  { step: 3, title: '恢复与体态', icon: HeartPulse },
  { step: 4, title: '目标与饮食', icon: Target },
];

function mapInitialGoal(bpGoal) {
  if (bpGoal === 'bulk') return '增肌增围';
  if (bpGoal === 'maintain') return '体态重塑(同步降脂增肌)';
  return '减脂保肌';
}

export default function CoachIntakeWizard({
  initialBodyProfile = {},
  initialCoachProfile = {},
  hasApiKey = false,
  disabled = false,
  onGoConfigureKey,
  onSkip,
  onSaveDraftOnly,
  onSubmit,
}) {
  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState('');

  // Step 1: 身体基础与体型
  const [gender, setGender] = useState(initialBodyProfile.gender === 'female' ? 'female' : 'male');
  const [age, setAge] = useState(String(initialBodyProfile.age || ''));
  const [heightCm, setHeightCm] = useState(String(initialBodyProfile.heightCm || ''));
  const [weightKg, setWeightKg] = useState(String(initialBodyProfile.weightKg || ''));
  const [bodyType, setBodyType] = useState(initialCoachProfile.bodyType || '正常匀称');

  // Step 2: 训练底子与器械
  const [experience, setExperience] = useState(
    initialCoachProfile.experience || '0基础纯新手'
  );
  const [workoutsPerWeek, setWorkoutsPerWeek] = useState(
    DAYS_OPTIONS.includes(String(initialBodyProfile.workoutsPerWeek))
      ? String(initialBodyProfile.workoutsPerWeek)
      : '3'
  );
  const [duration, setDuration] = useState('45~60分');
  const [equipment, setEquipment] = useState('商业全器械健身房');
  const [bigThree, setBigThree] = useState(initialCoachProfile.bigThree || '');

  // Step 3: 作息恢复与体态关节筛查
  const [neat, setNeat] = useState('久坐办公(<4千步)');
  const [sleep, setSleep] = useState('6~7小时');
  const [stress, setStress] = useState('中等');
  const [painTags, setPainTags] = useState(['均无不适']);
  const [painNote, setPainNote] = useState('');

  // Step 4: 目标、饮食场景与偏好
  const [goal, setGoal] = useState(() => mapInitialGoal(initialBodyProfile.goal));
  const [focusAreas, setFocusAreas] = useState(['全身均衡']);
  const [dietEnv, setDietEnv] = useState('外卖+自炊混合');
  const [proteinPowder, setProteinPowder] = useState('接受蛋白粉');
  const [timeframe, setTimeframe] = useState('8~12周明显变化');
  const [preferenceNote, setPreferenceNote] = useState(initialCoachProfile.preference || '');

  const selectedExpMeta =
    EXPERIENCE_OPTIONS.find((item) => item.id === experience) || EXPERIENCE_OPTIONS[0];
  const selectedGoalMeta =
    GOAL_OPTIONS.find((item) => item.id === goal) || GOAL_OPTIONS[0];

  const handleTogglePain = (tag) => {
    if (tag === '均无不适') {
      setPainTags(['均无不适']);
      return;
    }
    setPainTags((prev) => {
      const cleaned = prev.filter((item) => item !== '均无不适');
      if (cleaned.includes(tag)) {
        const next = cleaned.filter((item) => item !== tag);
        return next.length > 0 ? next : ['均无不适'];
      }
      return [...cleaned, tag];
    });
  };

  const handleToggleFocus = (area) => {
    if (area === '全身均衡') {
      setFocusAreas(['全身均衡']);
      return;
    }
    setFocusAreas((prev) => {
      const cleaned = prev.filter((item) => item !== '全身均衡');
      if (cleaned.includes(area)) {
        const next = cleaned.filter((item) => item !== area);
        return next.length > 0 ? next : ['全身均衡'];
      }
      if (cleaned.length >= 3) {
        return [...cleaned.slice(1), area];
      }
      return [...cleaned, area];
    });
  };

  const handleNext = () => {
    setStepError('');
    if (step === 1) {
      const h = parseFloat(heightCm);
      const w = parseFloat(weightKg);
      if (Number.isNaN(h) || h < 100 || h > 240 || Number.isNaN(w) || w < 30 || w > 250) {
        setStepError('请填写有效的身高（100~240cm）和体重（30~250kg），用于精准测算代谢与配重。');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const buildSubmissionBundle = () => {
    const genderText = gender === 'female' ? '女' : '男';
    const agePart = age.trim() ? `${age.trim()}岁 ` : '';
    const bodyInfoText = `${genderText} ${agePart}${heightCm.trim()}cm ${weightKg.trim()}kg`;
    const bigThreeText = bigThree.trim()
      ? bigThree.trim()
      : selectedExpMeta.isBeginner
        ? '新手未测三大项'
        : '未填写具体三大项重量（需追问确认）';
    const scheduleText = `一周${workoutsPerWeek}练 · 单次${duration} · ${equipment}`;
    const lifestyleText = `${neat} · 睡${sleep} · 压力${stress}`;
    const hasPain = !painTags.includes('均无不适');
    const postureAndPainText = hasPain
      ? `${painTags.join('、')}${painNote.trim() ? `（${painNote.trim()}）` : ''}`
      : painNote.trim() || '无明显关节/体态不适';
    const goalText = `${goal} · 重点：${focusAreas.join('、')}`;
    const dietHabitText = `${dietEnv} · ${proteinPowder} · 周期${timeframe}`;

    const structuredIntake = {
      gender: genderText,
      age: age.trim() || '未填',
      heightCm: Number(heightCm),
      weightKg: Number(weightKg),
      bodyType,
      experience,
      bigThree: bigThreeText,
      workoutsPerWeek: Number(workoutsPerWeek),
      sessionDuration: duration,
      equipment,
      dailyActivityNEAT: neat,
      sleepHours: sleep,
      stressLevel: stress,
      postureAndJointScreen: painTags,
      painDetailNote: painNote.trim(),
      primaryGoal: goal,
      focusAreas,
      dietEnvironment: dietEnv,
      proteinPowder,
      expectedTimeframe: timeframe,
      preferenceOrDropoutHistory: preferenceNote.trim(),
    };

    const profilePatch = {
      bodyInfo: bodyInfoText,
      bodyType,
      experience,
      bigThree: bigThree.trim() || (selectedExpMeta.isBeginner ? '新手未测三大项' : ''),
      goal: goalText,
      scheduleAndEquip: scheduleText,
      lifestyle: lifestyleText,
      injuries: hasPain ? postureAndPainText : '无明显伤病',
      postureAndPain: postureAndPainText,
      dietHabit: dietHabitText,
      preference: preferenceNote.trim(),
    };

    const bodyProfilePatch = {
      gender,
      age: age.trim(),
      heightCm: heightCm.trim(),
      weightKg: weightKg.trim(),
      workoutsPerWeek: String(workoutsPerWeek),
      goal: selectedGoalMeta.dietGoal,
      extraNote: `${bodyType}，${neat}，睡${sleep}`,
    };

    const summaryPrompt = `我已完成4步初诊建档：${bodyInfoText}（${bodyType}），${experience}，${scheduleText}，${lifestyleText}，体态痛点：${postureAndPainText}，目标：${goalText}，饮食：${dietHabitText}${
      preferenceNote.trim() ? `，偏好补充：${preferenceNote.trim()}` : ''
    }。请像资深私教一样先抓住关键盲区或矛盾点进行深度追问，再给我完整的评估报告与训/热/饮综合方案。`;

    return {
      structuredIntake,
      profilePatch,
      bodyProfilePatch,
      summaryPrompt,
    };
  };

  const handleFinish = () => {
    const bundle = buildSubmissionBundle();
    if (!hasApiKey) {
      onSaveDraftOnly?.(bundle);
      return;
    }
    onSubmit?.(bundle);
  };

  return (
    <section className="animate-slide-up rounded-3xl border border-[#C8FF00]/30 bg-gradient-to-b from-[#161D2A] to-[#111620] p-4">
      {/* 顶部标题与跳过 */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 text-[10px] font-black text-[#C8FF00]">
              30秒专业初诊建档 · {step}/4
            </span>
          </div>
          <h3 className="mt-1 text-sm font-black text-white">
            {STEP_META[step - 1].title}
          </h3>
        </div>
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-zinc-400 hover:text-zinc-200 active:scale-95"
          >
            跳过建档
          </button>
        )}
      </div>

      {/* 4 步进度条 */}
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {STEP_META.map((item) => {
          const active = item.step === step;
          const done = item.step < step;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => {
                if (item.step < step) {
                  setStepError('');
                  setStep(item.step);
                }
              }}
              className="group text-left"
            >
              <div
                className={`h-1.5 rounded-full transition-all ${
                  active
                    ? 'bg-[#C8FF00]'
                    : done
                      ? 'bg-[#C8FF00]/55'
                      : 'bg-white/10'
                }`}
              />
              <div
                className={`mt-1 truncate text-[10px] font-bold ${
                  active ? 'text-[#C8FF00]' : done ? 'text-zinc-300' : 'text-zinc-500'
                }`}
              >
                {item.step}. {item.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* 步骤内容区 */}
      <div className="mt-4 space-y-3.5">
        {step === 1 && (
          <>
            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">性别</div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0B0E14] p-1">
                {[
                  { id: 'male', label: '男' },
                  { id: 'female', label: '女' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGender(g.id)}
                    className={`h-9 rounded-lg text-xs font-extrabold transition-all active:scale-95 ${
                      gender === g.id
                        ? 'bg-[#C8FF00] text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                  身高 (cm)*
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="100"
                  max="240"
                  value={heightCm}
                  onChange={(e) => {
                    setHeightCm(e.target.value);
                    if (stepError) setStepError('');
                  }}
                  placeholder="175"
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2.5 text-center text-sm font-black tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                  体重 (kg)*
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="30"
                  max="250"
                  value={weightKg}
                  onChange={(e) => {
                    setWeightKg(e.target.value);
                    if (stepError) setStepError('');
                  }}
                  placeholder="72"
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2.5 text-center text-sm font-black tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                  年龄 (岁)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="14"
                  max="90"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="26"
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2.5 text-center text-sm font-black tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C8FF00]"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">
                当前体型 / 体脂体感（决定热量与容量策略）
              </div>
              <div className="space-y-1.5">
                {BODY_TYPE_OPTIONS.map((opt) => {
                  const selected = bodyType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBodyType(opt.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.99] ${
                        selected
                          ? 'border-[#C8FF00] bg-[#C8FF00]/14 text-white'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-extrabold ${
                            selected ? 'text-[#C8FF00]' : 'text-zinc-100'
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[10px] text-zinc-500">{opt.desc}</div>
                      </div>
                      {selected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00] text-zinc-950">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">系统训练年限</div>
              <div className="flex flex-wrap gap-1.5">
                {EXPERIENCE_OPTIONS.map((opt) => {
                  const selected = experience === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExperience(opt.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-extrabold transition-all active:scale-95 ${
                        selected
                          ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-zinc-400">
                  <span>每周能稳定练几天</span>
                  <span className="tabular-nums text-[#C8FF00]">每周 {workoutsPerWeek} 天</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {DAYS_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setWorkoutsPerWeek(d)}
                      className={`h-9 rounded-xl border text-xs font-extrabold tabular-nums transition-all active:scale-95 ${
                        workoutsPerWeek === d
                          ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300'
                      }`}
                    >
                      {d}天
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold text-zinc-400">单次可用训练时长</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DURATION_OPTIONS.map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setDuration(dur)}
                      className={`h-9 rounded-xl border text-xs font-extrabold transition-all active:scale-95 ${
                        duration === dur
                          ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300'
                      }`}
                    >
                      {dur}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">训练场地与器械</div>
              <div className="grid grid-cols-2 gap-1.5">
                {EQUIPMENT_OPTIONS.map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipment(eq)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-all active:scale-95 ${
                      equipment === eq
                        ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                        : 'border-white/10 bg-[#0C1017] text-zinc-300'
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
            </div>

            {!selectedExpMeta.isBeginner && (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                  三大项或常用做组重量 <span className="font-normal text-zinc-500">（选填，用于精准配重）</span>
                </label>
                <input
                  type="text"
                  value={bigThree}
                  onChange={(e) => setBigThree(e.target.value)}
                  placeholder="如：卧推60kg×8 深蹲80kg×8 硬拉没练过"
                  className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-3 text-xs font-medium text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
                />
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">日常活动量（NEAT）</div>
              <div className="grid grid-cols-2 gap-1.5">
                {NEAT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setNeat(opt)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-all active:scale-95 ${
                      neat === opt
                        ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                        : 'border-white/10 bg-[#0C1017] text-zinc-300'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="mb-1.5 text-[11px] font-bold text-zinc-400">平均睡眠时长</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SLEEP_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSleep(opt)}
                      className={`h-9 rounded-xl border px-1.5 text-[11px] font-bold transition-all active:scale-95 ${
                        sleep === opt
                          ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold text-zinc-400">近期工作/精力压力</div>
                <div className="space-y-1.5">
                  {STRESS_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setStress(opt)}
                      className={`flex h-9 w-full items-center justify-center rounded-xl border px-2 text-[11px] font-bold transition-all active:scale-95 ${
                        stress === opt
                          ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">
                体态与关节筛查（可多选，用于避坑与定制练前激活）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PAIN_POSTURE_OPTIONS.map((tag) => {
                  const selected = painTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTogglePain(tag)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all active:scale-95 ${
                        selected
                          ? tag === '均无不适'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                            : 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 stroke-[3]" />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={painNote}
                onChange={(e) => setPainNote(e.target.value)}
                placeholder="选填补充：如右肩卧推偶有弹响、久坐腰酸..."
                className="mt-2 h-9 w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3 text-xs font-medium text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
              />
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">核心训练目标</div>
              <div className="space-y-1.5">
                {GOAL_OPTIONS.map((opt) => {
                  const selected = goal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGoal(opt.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.99] ${
                        selected
                          ? 'border-[#C8FF00] bg-[#C8FF00]/14'
                          : 'border-white/10 bg-[#0C1017] hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-extrabold ${
                            selected ? 'text-[#C8FF00]' : 'text-zinc-100'
                          }`}
                        >
                          {opt.id}
                        </div>
                        <div className="text-[10px] text-zinc-500">{opt.desc}</div>
                      </div>
                      {selected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00] text-zinc-950">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold text-zinc-400">
                重点想强化部位 <span className="font-normal text-zinc-500">（最多选 3 项）</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FOCUS_AREA_OPTIONS.map((area) => {
                  const selected = focusAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => handleToggleFocus(area)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-all active:scale-95 ${
                        selected
                          ? 'border-[#C8FF00] bg-[#C8FF00] text-zinc-950'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 stroke-[3]" />}
                      <span>{area}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div>
                <div className="mb-1.5 text-[11px] font-bold text-zinc-400">
                  平时饮食条件（用于给出可执行饮食法则）
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {DIET_ENV_OPTIONS.map((env) => (
                    <button
                      key={env}
                      type="button"
                      onClick={() => setDietEnv(env)}
                      className={`h-9 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                        dietEnv === env
                          ? 'border-[#C8FF00] bg-[#C8FF00]/16 text-[#C8FF00]'
                          : 'border-white/10 bg-[#0C1017] text-zinc-300'
                      }`}
                    >
                      {env}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-[11px] font-bold text-zinc-400">补剂接受度</div>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0B0E14] p-1">
                    {PROTEIN_POWDER_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setProteinPowder(opt)}
                        className={`h-8 rounded-lg px-1 text-[10px] font-extrabold transition-all ${
                          proteinPowder === opt
                            ? 'bg-[#C8FF00] text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {opt === '接受蛋白粉' ? '接受蛋白粉' : '不喝蛋白粉'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-[11px] font-bold text-zinc-400">期望节奏</div>
                  <select
                    value={timeframe}
                    onChange={(e) => setTimeframe(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#0B0E14] px-2 text-[11px] font-bold text-zinc-200 outline-none focus:border-[#C8FF00]"
                  >
                    {TIMEFRAME_OPTIONS.map((t) => (
                      <option key={t} value={t} className="bg-[#121620] text-white">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                偏好或过往放弃原因 <span className="font-normal text-zinc-500">（选填）</span>
              </label>
              <input
                type="text"
                value={preferenceNote}
                onChange={(e) => setPreferenceNote(e.target.value)}
                placeholder="如：不喜欢跑步、之前练腿太累没坚持、偏好固定器械..."
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3 text-xs font-medium text-white placeholder-zinc-500 outline-none focus:border-[#C8FF00]"
              />
            </div>
          </>
        )}

        {stepError && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 text-[11px] font-bold text-amber-200">
            {stepError}
          </div>
        )}
      </div>

      {/* 底部翻页 / 提交按钮 */}
      <div className="mt-4 flex items-center gap-2 pt-1">
        {step > 1 && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setStepError('');
              setStep((s) => Math.max(1, s - 1));
            }}
            className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 text-xs font-bold text-zinc-200 active:scale-95 disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>上一步</span>
          </button>
        )}

        {step < 4 ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleNext}
            className="flex h-11 flex-1 items-center justify-center gap-1 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_18px_rgba(200,255,0,0.25)] active:scale-[0.98] disabled:opacity-50"
          >
            <span>下一步（{step + 1}/4）</span>
            <ChevronRight className="h-4 w-4 stroke-[2.6]" />
          </button>
        ) : hasApiKey ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleFinish}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_20px_rgba(200,255,0,0.3)] active:scale-[0.98] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            <span>提交档案 · 开始 AI 深度追问</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              handleFinish();
              onGoConfigureKey?.();
            }}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-amber-400 text-xs font-black text-zinc-950 active:scale-[0.98]"
          >
            <KeyRound className="h-4 w-4" />
            <span>保存档案并去填写 API Key</span>
          </button>
        )}
      </div>
    </section>
  );
}
