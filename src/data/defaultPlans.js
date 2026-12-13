export const DEFAULT_REST_SECONDS = 90;

export const PLAN_THEME_COLORS = [
  { id: 'volt', name: '荧光黄绿', hex: '#C8FF00', darkText: true },
  { id: 'cyan', name: '电光青蓝', hex: '#00E5FF', darkText: true },
  { id: 'orange', name: '烈焰运动橙', hex: '#FF6B00', darkText: false },
  { id: 'crimson', name: '疾速玫红', hex: '#FF3366', darkText: false },
  { id: 'violet', name: '极光紫', hex: '#A855F7', darkText: false },
  { id: 'amber', name: '能量琥珀金', hex: '#FFB800', darkText: true },
];

export function isLightThemeColor(hex) {
  const found = PLAN_THEME_COLORS.find((c) => c.hex.toLowerCase() === String(hex || '').toLowerCase());
  if (found) return found.darkText;
  return true;
}

/**
 * 默认预设训练计划模板（胸、腿、背）
 * 结构：{ id, name, color, exercises: [{ id, name, defaultSets, exerciseId?, muscle?, equipment? }] }
 */
export const createInitialWorkoutPlans = () => [
  {
    id: 'plan-chest',
    name: '胸部强化',
    color: '#C8FF00',
    exercises: [
      {
        id: 'tpl-c1',
        exerciseId: 'chest-bench-press',
        name: '平板杠铃卧推',
        defaultSets: 4,
        muscle: '胸大肌中束',
        equipment: '杠铃',
      },
      {
        id: 'tpl-c2',
        exerciseId: 'chest-incline-db',
        name: '上斜哑铃卧推',
        defaultSets: 4,
        muscle: '胸大肌上束',
        equipment: '哑铃',
      },
      {
        id: 'tpl-c3',
        exerciseId: 'chest-pec-deck',
        name: '坐姿器械夹胸',
        defaultSets: 3,
        muscle: '胸肌中缝',
        equipment: '固定器械',
      },
      {
        id: 'tpl-c4',
        exerciseId: 'chest-tricep-pushdown',
        name: '龙门架绳索下压',
        defaultSets: 3,
        muscle: '肱三头肌',
        equipment: '龙门架',
      },
    ],
  },
  {
    id: 'plan-legs',
    name: '下肢爆发',
    color: '#00E5FF',
    exercises: [
      {
        id: 'tpl-l1',
        exerciseId: 'legs-squat',
        name: '杠铃颈后深蹲',
        defaultSets: 4,
        muscle: '股四头肌 / 臀大肌',
        equipment: '杠铃',
      },
      {
        id: 'tpl-l2',
        exerciseId: 'legs-press',
        name: '45° 倒蹬机腿举',
        defaultSets: 4,
        muscle: '股四头肌',
        equipment: '固定器械',
      },
      {
        id: 'tpl-l3',
        exerciseId: 'legs-rdl',
        name: '杠铃罗马尼亚硬拉',
        defaultSets: 3,
        muscle: '腘绳肌 / 臀大肌',
        equipment: '杠铃',
      },
      {
        id: 'tpl-l4',
        exerciseId: 'legs-extension',
        name: '坐姿器械腿屈伸',
        defaultSets: 3,
        muscle: '股四头肌孤立',
        equipment: '固定器械',
      },
    ],
  },
  {
    id: 'plan-back',
    name: '背部厚度',
    color: '#FF6B00',
    exercises: [
      {
        id: 'tpl-b1',
        exerciseId: 'back-lat-pulldown',
        name: '宽握高位下拉',
        defaultSets: 4,
        muscle: '背阔肌宽度',
        equipment: '固定器械',
      },
      {
        id: 'tpl-b2',
        exerciseId: 'back-barbell-row',
        name: '杠铃俯身划船',
        defaultSets: 4,
        muscle: '中下斜方肌 / 背阔肌',
        equipment: '杠铃',
      },
      {
        id: 'tpl-b3',
        exerciseId: 'back-cable-row',
        name: '坐姿窄距绳索划船',
        defaultSets: 3,
        muscle: '背部厚度 / 菱形肌',
        equipment: '龙门架',
      },
      {
        id: 'tpl-b4',
        exerciseId: 'back-face-pull',
        name: '绳索面拉',
        defaultSets: 3,
        muscle: '三角肌后束 / 上背',
        equipment: '龙门架',
      },
    ],
  },
];

/**
 * 初始历史参考数据，用于首次生成今日训练时的“上次记录”提示
 */
export const INITIAL_EXERCISE_PRESETS = {
  'chest-bench-press': [
    { weight: '60', reps: '10' },
    { weight: '65', reps: '8' },
    { weight: '65', reps: '8' },
    { weight: '60', reps: '10' },
  ],
  'chest-incline-db': [
    { weight: '22.5', reps: '10' },
    { weight: '22.5', reps: '10' },
    { weight: '22.5', reps: '10' },
    { weight: '20', reps: '12' },
  ],
  'chest-pec-deck': [
    { weight: '45', reps: '12' },
    { weight: '50', reps: '12' },
    { weight: '50', reps: '10' },
  ],
  'chest-tricep-pushdown': [
    { weight: '25', reps: '12' },
    { weight: '25', reps: '12' },
    { weight: '27.5', reps: '10' },
  ],
  'legs-squat': [
    { weight: '80', reps: '8' },
    { weight: '85', reps: '8' },
    { weight: '85', reps: '6' },
    { weight: '80', reps: '8' },
  ],
  'legs-press': [
    { weight: '120', reps: '12' },
    { weight: '140', reps: '10' },
    { weight: '140', reps: '10' },
    { weight: '140', reps: '10' },
  ],
  'legs-rdl': [
    { weight: '70', reps: '10' },
    { weight: '70', reps: '10' },
    { weight: '70', reps: '10' },
  ],
  'legs-extension': [
    { weight: '45', reps: '15' },
    { weight: '45', reps: '15' },
    { weight: '50', reps: '12' },
  ],
  'back-lat-pulldown': [
    { weight: '50', reps: '12' },
    { weight: '55', reps: '10' },
    { weight: '55', reps: '10' },
    { weight: '50', reps: '12' },
  ],
  'back-barbell-row': [
    { weight: '60', reps: '10' },
    { weight: '60', reps: '10' },
    { weight: '65', reps: '8' },
    { weight: '60', reps: '10' },
  ],
  'back-cable-row': [
    { weight: '45', reps: '12' },
    { weight: '50', reps: '12' },
    { weight: '50', reps: '10' },
  ],
  'back-face-pull': [
    { weight: '20', reps: '15' },
    { weight: '20', reps: '15' },
    { weight: '22.5', reps: '12' },
  ],
};
