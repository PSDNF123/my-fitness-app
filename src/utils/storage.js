import {
  createInitialWorkoutPlans,
  DEFAULT_REST_SECONDS,
  PLAN_THEME_COLORS,
} from '../data/defaultPlans';

const PLANS_STORAGE_KEY = 'ironlog_workout_plans_v2';
const SESSION_STORAGE_KEY = 'ironlog_fitness_session_v3';
const PREV_SESSION_STORAGE_KEY = 'ironlog_fitness_session_v2';

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildSessionExerciseFromTemplate(
  tplExercise,
  existingSessionEx = null,
  options = {}
) {
  const { applyTargetSets = false } = options;
  const defaultSets = Math.max(1, Math.min(20, Number(tplExercise.defaultSets) || 4));
  const existingSets = existingSessionEx?.sets || [];
  const targetSets = Array.isArray(tplExercise.targetSets) ? tplExercise.targetSets : [];

  const getTargetSet = (idx) => {
    if (targetSets.length === 0) return null;
    return targetSets[idx] || targetSets[targetSets.length - 1] || null;
  };

  const sets = Array.from({ length: defaultSets }, (_, idx) => {
    const oldSet = existingSets[idx];
    const target = getTargetSet(idx);

    if (oldSet) {
      // 已打卡完成的组绝不覆盖；仅在显式应用 AI 目标组数值时刷新未打卡组
      if (applyTargetSets && !oldSet.completed && target) {
        return {
          ...oldSet,
          weight: target.weight !== undefined ? String(target.weight) : '',
          reps: target.reps !== undefined ? String(target.reps) : '',
        };
      }
      return { ...oldSet };
    }

    return {
      id: generateId('set'),
      weight: target && target.weight !== undefined ? String(target.weight) : '',
      reps: target && target.reps !== undefined ? String(target.reps) : '',
      completed: false,
    };
  });

  return {
    id: existingSessionEx?.id || generateId('today-ex'),
    templateExerciseId: tplExercise.id,
    exerciseId: tplExercise.exerciseId || undefined,
    name: tplExercise.name,
    muscle: tplExercise.muscle || '',
    equipment: tplExercise.equipment || '',
    sets,
  };
}

export function createTodayWorkoutFromPlan(plan, existingWorkout = null, options = {}) {
  const existingMap = new Map();
  if (existingWorkout && Array.isArray(existingWorkout.exercises)) {
    existingWorkout.exercises.forEach((ex) => {
      if (ex.templateExerciseId) existingMap.set(ex.templateExerciseId, ex);
      existingMap.set(ex.name.trim(), ex);
    });
  }

  return {
    planId: plan.id,
    date: getTodayDateKey(),
    exercises: plan.exercises.map((tplEx) => {
      const matched = existingMap.get(tplEx.id) || existingMap.get(tplEx.name.trim()) || null;
      return buildSessionExerciseFromTemplate(tplEx, matched, options);
    }),
  };
}

/**
 * 检测今日训练的动作结构（动作数量、顺序、名称、组数）是否与计划模板不一致
 */
export function isWorkoutDivergedFromPlan(todayWorkout, plan) {
  if (!todayWorkout || !plan) return false;
  const sessionExs = todayWorkout.exercises || [];
  const planExs = plan.exercises || [];

  if (sessionExs.length !== planExs.length) return true;

  for (let i = 0; i < planExs.length; i += 1) {
    const sEx = sessionExs[i];
    const pEx = planExs[i];
    if (!sEx || !pEx) return true;
    if ((sEx.exerciseId || '') !== (pEx.exerciseId || '')) return true;
    if (sEx.name.trim() !== pEx.name.trim()) return true;
    if ((sEx.sets?.length || 0) !== (Number(pEx.defaultSets) || 4)) return true;
  }

  return false;
}

function sanitizePlans(rawPlans) {
  if (!Array.isArray(rawPlans) || rawPlans.length === 0) {
    return createInitialWorkoutPlans();
  }

  const sanitized = rawPlans
    .filter((p) => p && typeof p === 'object')
    .map((p, idx) => ({
      id: typeof p.id === 'string' && p.id ? p.id : generateId('plan'),
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `训练计划 ${idx + 1}`,
      color:
        typeof p.color === 'string' && p.color.startsWith('#')
          ? p.color
          : PLAN_THEME_COLORS[idx % PLAN_THEME_COLORS.length].hex,
      exercises: Array.isArray(p.exercises)
        ? p.exercises
            .filter((ex) => ex && typeof ex === 'object' && typeof ex.name === 'string' && ex.name.trim())
            .map((ex) => ({
              id: typeof ex.id === 'string' && ex.id ? ex.id : generateId('tpl-ex'),
              name: ex.name.trim(),
              defaultSets: Math.max(1, Math.min(20, Number(ex.defaultSets) || 4)),
              ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
              ...(ex.muscle ? { muscle: ex.muscle } : {}),
              ...(ex.equipment ? { equipment: ex.equipment } : {}),
              ...(Array.isArray(ex.targetSets) && ex.targetSets.length > 0
                ? {
                    targetSets: ex.targetSets
                      .filter((s) => s && typeof s === 'object')
                      .map((s) => ({
                        weight: String(s.weight ?? ''),
                        reps: String(s.reps ?? ''),
                      })),
                  }
                : {}),
            }))
        : [],
    }));

  return sanitized.length > 0 ? sanitized : createInitialWorkoutPlans();
}

export function loadWorkoutPlans() {
  try {
    const raw = window.localStorage.getItem(PLANS_STORAGE_KEY);
    if (raw) {
      return sanitizePlans(JSON.parse(raw));
    }
  } catch (err) {
    console.warn('Failed to parse workoutPlans from localStorage:', err);
  }
  return createInitialWorkoutPlans();
}

export function saveWorkoutPlans(plans) {
  try {
    window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(plans));
  } catch (err) {
    console.warn('Failed to save workoutPlans:', err);
  }
}

function restoreTimer(rt) {
  if (!rt || !rt.active) return null;
  if (rt.paused) {
    const rem = Math.max(0, Math.round(rt.remainingSeconds ?? 0));
    return rem > 0 ? { ...rt, remainingSeconds: rem } : null;
  }
  if (typeof rt.endTime === 'number') {
    const rem = Math.ceil((rt.endTime - Date.now()) / 1000);
    return rem > 0 ? { ...rt, remainingSeconds: rem } : null;
  }
  return null;
}

export function loadSessionState(workoutPlans) {
  const todayDate = getTodayDateKey();
  const defaultPlanId = workoutPlans[0]?.id || 'plan-chest';
  const defaultTodayWorkouts = {};
  workoutPlans.forEach((plan) => {
    defaultTodayWorkouts[plan.id] = createTodayWorkoutFromPlan(plan);
  });

  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validTabs = ['training', 'library', 'diet', 'profile'];
      const activeTab = validTabs.includes(parsed.activeTab) ? parsed.activeTab : 'training';
      const activePlanId = workoutPlans.some((p) => p.id === parsed.activePlanId)
        ? parsed.activePlanId
        : defaultPlanId;

      const defaultRestSeconds =
        typeof parsed.defaultRestSeconds === 'number' &&
        parsed.defaultRestSeconds >= 15 &&
        parsed.defaultRestSeconds <= 600
          ? parsed.defaultRestSeconds
          : DEFAULT_REST_SECONDS;

      const todayWorkouts = { ...defaultTodayWorkouts };
      if (parsed.todayWorkouts && typeof parsed.todayWorkouts === 'object') {
        workoutPlans.forEach((plan) => {
          const saved = parsed.todayWorkouts[plan.id];
          // 仅恢复今天的会话；跨天后自动从模板开启新一天的空白输入
          if (saved && saved.date === todayDate && Array.isArray(saved.exercises)) {
            todayWorkouts[plan.id] = saved;
          }
        });
      }

      return {
        activeTab,
        activePlanId,
        todayWorkouts,
        defaultRestSeconds,
        restTimer: restoreTimer(parsed.restTimer),
      };
    }

    // 兼容从 v2 升级：保留已完成的组，将旧版预填的未完成组清空以便展示 placeholder 与一键套用
    const prevRaw = window.localStorage.getItem(PREV_SESSION_STORAGE_KEY);
    if (prevRaw) {
      const prev = JSON.parse(prevRaw);
      const activePlanId = workoutPlans.some((p) => p.id === prev.activePlanId)
        ? prev.activePlanId
        : defaultPlanId;
      const defaultRestSeconds =
        typeof prev.defaultRestSeconds === 'number' &&
        prev.defaultRestSeconds >= 15 &&
        prev.defaultRestSeconds <= 600
          ? prev.defaultRestSeconds
          : DEFAULT_REST_SECONDS;

      const todayWorkouts = { ...defaultTodayWorkouts };
      if (prev.todayWorkouts && typeof prev.todayWorkouts === 'object') {
        workoutPlans.forEach((plan) => {
          const saved = prev.todayWorkouts[plan.id];
          if (saved && saved.date === todayDate && Array.isArray(saved.exercises)) {
            todayWorkouts[plan.id] = {
              ...saved,
              exercises: saved.exercises.map((ex) => ({
                ...ex,
                sets: (ex.sets || []).map((s) =>
                  s.completed
                    ? { id: s.id, weight: String(s.weight ?? ''), reps: String(s.reps ?? ''), completed: true }
                    : { id: s.id, weight: '', reps: '', completed: false }
                ),
              })),
            };
          }
        });
      }

      return {
        activeTab: 'training',
        activePlanId,
        todayWorkouts,
        defaultRestSeconds,
        restTimer: restoreTimer(prev.restTimer),
      };
    }
  } catch (err) {
    console.warn('Failed to load session state:', err);
  }

  return {
    activeTab: 'training',
    activePlanId: defaultPlanId,
    todayWorkouts: defaultTodayWorkouts,
    defaultRestSeconds: DEFAULT_REST_SECONDS,
    restTimer: null,
  };
}

export function saveSessionState(sessionState) {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionState));
  } catch (err) {
    console.warn('Failed to save session state:', err);
  }
}
