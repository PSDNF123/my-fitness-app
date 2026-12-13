import { INITIAL_EXERCISE_PRESETS } from '../data/defaultPlans';

const HISTORY_STORAGE_KEY = 'ironlog_workout_history_v1';

export function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysOffset = 0, baseDate = new Date()) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  return formatDateKey(d);
}

/**
 * 首次本地无历史记录时，在昨天日期下初始化简单的胸/腿/背测试记录
 */
function createYesterdaySeedEntry(todayDate = getOffsetDateKey(0)) {
  const [y, m, d] = todayDate.split('-').map(Number);
  const base = new Date(y, (m || 1) - 1, d || 1);
  base.setDate(base.getDate() - 1);
  const yesterdayKey = formatDateKey(base);

  const seedDefs = [
    { planId: 'plan-chest', exerciseId: 'chest-bench-press', name: '平板杠铃卧推' },
    { planId: 'plan-chest', exerciseId: 'chest-incline-db', name: '上斜哑铃卧推' },
    { planId: 'plan-chest', exerciseId: 'chest-pec-deck', name: '坐姿器械夹胸' },
    { planId: 'plan-chest', exerciseId: 'chest-tricep-pushdown', name: '龙门架绳索下压' },
    { planId: 'plan-legs', exerciseId: 'legs-squat', name: '杠铃颈后深蹲' },
    { planId: 'plan-legs', exerciseId: 'legs-press', name: '45° 倒蹬机腿举' },
    { planId: 'plan-legs', exerciseId: 'legs-rdl', name: '杠铃罗马尼亚硬拉' },
    { planId: 'plan-legs', exerciseId: 'legs-extension', name: '坐姿器械腿屈伸' },
    { planId: 'plan-back', exerciseId: 'back-lat-pulldown', name: '宽握高位下拉' },
    { planId: 'plan-back', exerciseId: 'back-barbell-row', name: '杠铃俯身划船' },
    { planId: 'plan-back', exerciseId: 'back-cable-row', name: '坐姿窄距绳索划船' },
    { planId: 'plan-back', exerciseId: 'back-face-pull', name: '绳索面拉' },
  ];

  const extraSeeds = [
    {
      planId: 'plan-legs',
      exerciseId: 'legs-hip-adduction',
      name: '坐姿髋内收（内收肌训练）',
      sets: [
        { weight: '45', reps: '15', completed: true },
        { weight: '50', reps: '15', completed: true },
        { weight: '50', reps: '12', completed: true },
      ],
    },
    {
      planId: 'plan-back',
      exerciseId: 'back-pullup',
      name: '引体向上',
      sets: [
        { weight: '0', reps: '10', completed: true },
        { weight: '0', reps: '8', completed: true },
        { weight: '0', reps: '8', completed: true },
      ],
    },
    {
      planId: 'plan-chest',
      exerciseId: 'chest-dips',
      name: '双杠臂屈伸',
      sets: [
        { weight: '0', reps: '12', completed: true },
        { weight: '0', reps: '12', completed: true },
        { weight: '0', reps: '10', completed: true },
      ],
    },
    {
      planId: 'plan-chest',
      exerciseId: 'chest-cable-fly',
      name: '龙门架绳索夹胸',
      sets: [
        { weight: '15', reps: '12', completed: true },
        { weight: '15', reps: '12', completed: true },
        { weight: '17.5', reps: '10', completed: true },
      ],
    },
    {
      planId: 'plan-shoulder',
      exerciseId: 'shoulder-lateral-raise',
      name: '哑铃侧平举',
      sets: [
        { weight: '10', reps: '15', completed: true },
        { weight: '10', reps: '15', completed: true },
        { weight: '12.5', reps: '12', completed: true },
      ],
    },
  ];

  const exercises = [
    ...seedDefs.map((item) => {
      const presetSets = INITIAL_EXERCISE_PRESETS[item.exerciseId] || [
        { weight: '40', reps: '10' },
        { weight: '40', reps: '10' },
        { weight: '40', reps: '10' },
      ];
      return {
        exerciseId: item.exerciseId,
        name: item.name,
        planId: item.planId,
        sets: presetSets.map((s) => ({
          weight: String(s.weight),
          reps: String(s.reps),
          completed: true,
        })),
      };
    }),
    ...extraSeeds,
  ];

  return {
    dateKey: yesterdayKey,
    entry: {
      date: yesterdayKey,
      updatedAt: Date.now(),
      exercises,
    },
  };
}

export function loadWorkoutHistory(todayDate = getOffsetDateKey(0)) {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const hasPastRecords = Object.keys(parsed).some((dateKey) => dateKey < todayDate);
        if (hasPastRecords) {
          return parsed;
        }
        const { dateKey, entry } = createYesterdaySeedEntry(todayDate);
        const seeded = { ...parsed, [dateKey]: entry };
        saveWorkoutHistory(seeded);
        return seeded;
      }
    }
  } catch (err) {
    console.warn('Failed to parse workoutHistory:', err);
  }

  const { dateKey, entry } = createYesterdaySeedEntry(todayDate);
  const initial = { [dateKey]: entry };
  saveWorkoutHistory(initial);
  return initial;
}

export function saveWorkoutHistory(history) {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch (err) {
    console.warn('Failed to save workoutHistory:', err);
  }
}

/**
 * 按日期同步今日已完成打卡的训练记录到 workoutHistory[todayDate]
 */
export function buildTodayHistoryEntry(todayWorkoutsMap, todayDate) {
  const mergedExercises = [];
  const seenKeys = new Map();

  Object.values(todayWorkoutsMap || {}).forEach((workout) => {
    if (!workout || !Array.isArray(workout.exercises)) return;
    workout.exercises.forEach((ex) => {
      const hasCompleted = Array.isArray(ex.sets) && ex.sets.some((s) => s.completed);
      if (!hasCompleted) return;

      const matchKey = ex.exerciseId
        ? `id:${ex.exerciseId}`
        : `name:${String(ex.name || '').trim()}`;

      const snapshot = {
        ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
        name: String(ex.name || '').trim(),
        planId: workout.planId,
        sets: ex.sets.map((s) => ({
          weight: String(s.weight ?? ''),
          reps: String(s.reps ?? ''),
          completed: Boolean(s.completed),
        })),
      };

      if (seenKeys.has(matchKey)) {
        mergedExercises[seenKeys.get(matchKey)] = snapshot;
      } else {
        seenKeys.set(matchKey, mergedExercises.length);
        mergedExercises.push(snapshot);
      }
    });
  });

  return {
    date: todayDate,
    updatedAt: Date.now(),
    exercises: mergedExercises,
  };
}

/**
 * 查询早于 todayDate、最近一次包含该动作且至少完成 1 组的记录
 * 优先匹配 exerciseId，其次匹配 name.trim()，返回已完成的组数组 [{ weight, reps }]；无记录返回 null
 */
export function getLastSets(exercise, todayDate, historySource = null) {
  if (!exercise || !todayDate) return null;

  const history =
    historySource ??
    (() => {
      try {
        const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    })();

  if (!history || typeof history !== 'object') return null;

  const targetId = exercise.exerciseId ? String(exercise.exerciseId).trim() : '';
  const targetName = String(exercise.name || '').trim();

  const pastDates = Object.keys(history)
    .filter((dateKey) => dateKey < todayDate)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));

  for (const dateKey of pastDates) {
    const dayExercises = history[dateKey]?.exercises;
    if (!Array.isArray(dayExercises) || dayExercises.length === 0) continue;

    const extractCompleted = (item) =>
      Array.isArray(item?.sets)
        ? item.sets
            .filter((s) => s && s.completed === true)
            .map((s) => ({
              weight: String(s.weight ?? ''),
              reps: String(s.reps ?? ''),
            }))
        : [];

    let matched = null;

    if (targetId) {
      const byId = dayExercises.find(
        (item) =>
          item &&
          item.exerciseId &&
          String(item.exerciseId).trim() === targetId &&
          extractCompleted(item).length > 0
      );
      if (byId) matched = extractCompleted(byId);
    }

    if (!matched && targetName) {
      const byName = dayExercises.find(
        (item) =>
          item &&
          (!targetId || !item.exerciseId) &&
          String(item.name || '').trim() === targetName &&
          extractCompleted(item).length > 0
      );
      if (byName) matched = extractCompleted(byName);
    }

    if (matched && matched.length > 0) {
      return matched;
    }
  }

  return null;
}
