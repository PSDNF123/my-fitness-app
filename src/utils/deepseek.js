import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { PLAN_THEME_COLORS } from '../data/defaultPlans';

// ⚠️ 固化键名严禁修改！独立于训练/饮食/备份数据存储，确保后续版本更新、重置或导入备份时绝不丢失用户已填 API Key
export const DEEPSEEK_API_KEY_STORAGE_KEY = 'MY_FITNESS_DS_API_KEY';
const LEGACY_API_KEY_STORAGE_KEY = 'ironlog_deepseek_api_key_v1';

export const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';
export const DEEPSEEK_MODEL = 'deepseek-chat';
// DeepSeek 官方原生多模态视觉模型（支持图片输入与 JSON Mode）
export const DEEPSEEK_VISION_MODEL = 'deepseek-flash';
const DEFAULT_TIMEOUT_MS = 35000;
const AI_COACH_HISTORY_STORAGE_KEY = 'ironlog_ai_coach_history_v1';
const AI_COACH_PROFILE_STORAGE_KEY = 'ironlog_coach_profile_v1';

export const DEFAULT_COACH_PROFILE = {
  bodyInfo: '', // 如：男 27岁 178cm 75kg
  experience: '', // 如：纯新手(0-3个月) / 入门(半年) / 进阶(1-2年) / 老手
  bigThree: '', // 如：卧推60kg×8 深蹲80kg×8 硬拉100kg×5 或 纯新手未测
  goal: '', // 如：减脂保肌，重点强化上胸和背宽
  scheduleAndEquip: '', // 如：一周4练 · 单次60分钟 · 商业健身房全器械
  injuries: '', // 如：无伤病 / 右肩卧推轻微不适
};

export function loadCoachProfile() {
  try {
    const raw = window.localStorage.getItem(AI_COACH_PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_COACH_PROFILE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_COACH_PROFILE };
    }
    return {
      bodyInfo: String(parsed.bodyInfo || '').trim(),
      experience: String(parsed.experience || '').trim(),
      bigThree: String(parsed.bigThree || '').trim(),
      goal: String(parsed.goal || '').trim(),
      scheduleAndEquip: String(parsed.scheduleAndEquip || '').trim(),
      injuries: String(parsed.injuries || '').trim(),
    };
  } catch {
    return { ...DEFAULT_COACH_PROFILE };
  }
}

export function saveCoachProfile(profile) {
  try {
    const cleaned = {
      bodyInfo: String(profile?.bodyInfo || '').trim().slice(0, 80),
      experience: String(profile?.experience || '').trim().slice(0, 60),
      bigThree: String(profile?.bigThree || '').trim().slice(0, 100),
      goal: String(profile?.goal || '').trim().slice(0, 80),
      scheduleAndEquip: String(profile?.scheduleAndEquip || '').trim().slice(0, 80),
      injuries: String(profile?.injuries || '').trim().slice(0, 80),
    };
    window.localStorage.setItem(AI_COACH_PROFILE_STORAGE_KEY, JSON.stringify(cleaned));
    return cleaned;
  } catch (err) {
    console.warn('Failed to save coach profile:', err);
    return { ...DEFAULT_COACH_PROFILE };
  }
}

export function mergeCoachProfile(existing, incoming) {
  const base = existing || DEFAULT_COACH_PROFILE;
  const inc = incoming && typeof incoming === 'object' ? incoming : {};
  const pick = (key) => {
    const nextVal = String(inc[key] || '').trim();
    return nextVal ? nextVal : String(base[key] || '').trim();
  };
  return {
    bodyInfo: pick('bodyInfo'),
    experience: pick('experience'),
    bigThree: pick('bigThree'),
    goal: pick('goal'),
    scheduleAndEquip: pick('scheduleAndEquip'),
    injuries: pick('injuries'),
  };
}

/**
 * 结合私教档案与饮食页身体档案，检查排课前还缺哪些关键维度
 */
export function inspectCoachProfileCompleteness(coachProfile, bodyProfile) {
  const cp = coachProfile || DEFAULT_COACH_PROFILE;
  const bp = bodyProfile || {};

  const hasBody =
    Boolean(cp.bodyInfo) ||
    Boolean(String(bp.weightKg || '').trim() && String(bp.heightCm || '').trim());
  const hasExp = Boolean(cp.experience);
  const hasBigThree = Boolean(cp.bigThree);
  const hasGoal = Boolean(cp.goal) || Boolean(String(bp.goal || '').trim());
  const hasSchedule = Boolean(cp.scheduleAndEquip);
  const hasInjuries = Boolean(cp.injuries);

  const missing = [];
  if (!hasBody) missing.push('bodyInfo（性别/年龄/身高/体重与体型）');
  if (!hasExp) missing.push('experience（是否新手/系统训练年限）');
  if (!hasBigThree) missing.push('bigThree（卧推/深蹲/硬拉做组重量，纯新手注明未测）');
  if (!hasGoal) missing.push('goal（核心目标：增肌/减脂保肌/力量突破与重点想强化部位）');
  if (!hasSchedule) missing.push('scheduleAndEquip（每周练几天、单次时长、商业健身房还是居家器械）');
  if (!hasInjuries) missing.push('injuries（有无肩/腰/膝/腕等伤病或体态痛点）');

  return {
    filledCount: 6 - missing.length,
    totalCount: 6,
    missing,
  };
}

/**
 * 持久化 AI 教练的问答记录与计划问诊上下文（用于跨对话记忆用户偏好、伤病与要求）
 */
export function loadCoachHistory() {
  try {
    const raw = window.localStorage.getItem(AI_COACH_HISTORY_STORAGE_KEY);
    if (!raw) return { chatTurns: [], planTurns: [] };
    const parsed = JSON.parse(raw);
    return {
      chatTurns: Array.isArray(parsed?.chatTurns) ? parsed.chatTurns.slice(-10) : [],
      planTurns: Array.isArray(parsed?.planTurns) ? parsed.planTurns.slice(-8) : [],
    };
  } catch {
    return { chatTurns: [], planTurns: [] };
  }
}

export function saveCoachHistory({ chatTurns = [], planTurns = [] }) {
  try {
    window.localStorage.setItem(
      AI_COACH_HISTORY_STORAGE_KEY,
      JSON.stringify({
        chatTurns: Array.isArray(chatTurns) ? chatTurns.slice(-10) : [],
        planTurns: Array.isArray(planTurns) ? planTurns.slice(-8) : [],
      })
    );
  } catch (err) {
    console.warn('Failed to save coach history:', err);
  }
}

/**
 * 读取本机保存的 DeepSeek API Key（严禁写死在代码中，且绝不纳入备份 JSON）
 * 兼容从早期键名 ironlog_deepseek_api_key_v1 自动无损迁移至 MY_FITNESS_DS_API_KEY
 */
export function loadDeepSeekApiKey() {
  try {
    const raw = window.localStorage.getItem(DEEPSEEK_API_KEY_STORAGE_KEY);
    if (typeof raw === 'string' && raw.trim()) {
      return raw.trim();
    }
    const legacy = window.localStorage.getItem(LEGACY_API_KEY_STORAGE_KEY);
    if (typeof legacy === 'string' && legacy.trim()) {
      const migrated = legacy.trim();
      window.localStorage.setItem(DEEPSEEK_API_KEY_STORAGE_KEY, migrated);
      window.localStorage.removeItem(LEGACY_API_KEY_STORAGE_KEY);
      return migrated;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * 保存或清除本机 DeepSeek API Key（仅操作固定键 MY_FITNESS_DS_API_KEY）
 */
export function saveDeepSeekApiKey(apiKey) {
  const cleaned = String(apiKey || '').trim();
  try {
    if (!cleaned) {
      window.localStorage.removeItem(DEEPSEEK_API_KEY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DEEPSEEK_API_KEY_STORAGE_KEY, cleaned);
    }
    window.localStorage.removeItem(LEGACY_API_KEY_STORAGE_KEY);
  } catch (err) {
    console.warn('Failed to save DeepSeek API key:', err);
  }
  return cleaned;
}

export function hasDeepSeekApiKey(keyOverride) {
  const key = keyOverride !== undefined ? String(keyOverride || '').trim() : loadDeepSeekApiKey();
  return key.length > 0;
}

export class DeepSeekError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN' } = {}) {
    super(message);
    this.name = 'DeepSeekError';
    this.status = status;
    this.code = code;
  }
}

function mapHttpError(status, serverMessage = '') {
  const detail = String(serverMessage || '').toLowerCase();

  if (status === 401 || detail.includes('authentication') || detail.includes('invalid api key')) {
    return new DeepSeekError('API Key 无效或已过期，请检查是否完整复制。', {
      status: 401,
      code: 'AUTH_INVALID',
    });
  }
  if (status === 402 || detail.includes('insufficient balance') || detail.includes('balance')) {
    return new DeepSeekError('DeepSeek 账户余额不足，请前往开放平台充值后再试。', {
      status: 402,
      code: 'INSUFFICIENT_BALANCE',
    });
  }
  if (status === 429 || detail.includes('rate limit')) {
    return new DeepSeekError('请求过于频繁，请稍等几秒再试。', {
      status: 429,
      code: 'RATE_LIMITED',
    });
  }
  if (status === 400) {
    return new DeepSeekError('请求参数异常，请精简输入内容后重试。', {
      status: 400,
      code: 'BAD_REQUEST',
    });
  }
  if (status >= 500) {
    return new DeepSeekError('DeepSeek 服务暂时繁忙，请稍后再试。', {
      status,
      code: 'SERVER_ERROR',
    });
  }
  return new DeepSeekError(
    serverMessage ? `请求失败（${status}）：${serverMessage}` : `请求失败（状态码 ${status}）`,
    { status, code: 'HTTP_ERROR' }
  );
}

function extractErrorMessage(data) {
  if (!data) return '';
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return parsed?.error?.message || parsed?.message || data.slice(0, 120);
    } catch {
      return data.slice(0, 120);
    }
  }
  if (typeof data === 'object') {
    return data?.error?.message || data?.message || '';
  }
  return '';
}

function parseJsonContent(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new DeepSeekError('AI 返回内容为空，请重试。', { code: 'EMPTY_RESPONSE' });
  }

  let cleaned = rawText.trim();
  // 容错：剥离可能偶尔出现的 ```json ... ``` 包裹
  if (cleaned.startsWith('```')) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }

  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }
    return parsed;
  } catch {
    // 尝试截取首尾大括号作为兜底
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        const sliced = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
          return sliced;
        }
      } catch {
        // fall through
      }
    }
    throw new DeepSeekError('AI 返回的 JSON 结构解析失败，请点击重试。', {
      code: 'INVALID_JSON',
    });
  }
}

/**
 * 统一发送 DeepSeek Chat Completions（强制 JSON Mode）
 * - 在安卓 Capacitor 原生容器中优先走 CapacitorHttp，彻底规避 WebView CORS 问题
 * - 在浏览器环境走标准 fetch + AbortController 超时控制
 */
export async function callDeepSeekJson({
  apiKey,
  messages,
  model = DEEPSEEK_MODEL,
  temperature = 0.35,
  maxTokens = 1600,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const resolvedKey = String(apiKey !== undefined ? apiKey : loadDeepSeekApiKey()).trim();
  if (!resolvedKey) {
    throw new DeepSeekError('请先在「我的」页面填入 API Key。', {
      code: 'MISSING_KEY',
    });
  }

  const payload = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    response_format: { type: 'json_object' },
  };

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${resolvedKey}`,
  };

  let responseData;

  if (Capacitor.isNativePlatform()) {
    let timeoutId;
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(
          new DeepSeekError(`请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒），请检查网络后重试。`, {
            code: 'TIMEOUT',
          })
        );
      }, timeoutMs);
    });

    try {
      const nativeRes = await Promise.race([
        CapacitorHttp.post({
          url: DEEPSEEK_API_URL,
          headers,
          data: payload,
          connectTimeout: Math.min(15000, timeoutMs),
          readTimeout: timeoutMs,
        }),
        timeoutPromise,
      ]);
      clearTimeout(timeoutId);

      const status = Number(nativeRes?.status) || 0;
      const rawData = nativeRes?.data;

      if (status < 200 || status >= 300) {
        throw mapHttpError(status, extractErrorMessage(rawData));
      }

      responseData = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof DeepSeekError) throw err;
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('timeout') || msg.includes('timed out')) {
        throw new DeepSeekError(`请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒），请检查网络后重试。`, {
          code: 'TIMEOUT',
        });
      }
      throw new DeepSeekError('网络连接失败，请检查手机网络或稍后重试。', {
        code: 'NETWORK_ERROR',
      });
    }
  } else {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(DEEPSEEK_API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const text = await res.text();
      let parsedBody = null;
      try {
        parsedBody = text ? JSON.parse(text) : null;
      } catch {
        parsedBody = text;
      }

      if (!res.ok) {
        throw mapHttpError(res.status, extractErrorMessage(parsedBody));
      }

      responseData = parsedBody;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof DeepSeekError) throw err;
      if (err?.name === 'AbortError') {
        throw new DeepSeekError(`请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒），请检查网络后重试。`, {
          code: 'TIMEOUT',
        });
      }
      throw new DeepSeekError('网络连接失败，请检查网络或代理设置后重试。', {
        code: 'NETWORK_ERROR',
      });
    }
  }

  const content = responseData?.choices?.[0]?.message?.content;
  return parseJsonContent(content);
}

/**
 * 极短请求校验 API Key 与网络连通性
 */
export async function testDeepSeekConnection(apiKey) {
  const start = Date.now();
  const data = await callDeepSeekJson({
    apiKey,
    messages: [
      {
        role: 'system',
        content: '你是连通性检测接口，只返回合法 JSON：{"status":"ok"}',
      },
      {
        role: 'user',
        content: 'ping',
      },
    ],
    temperature: 0,
    maxTokens: 32,
    timeoutMs: 15000,
  });

  return {
    ok: Boolean(data),
    latencyMs: Math.max(1, Date.now() - start),
  };
}

function shiftDate(dateKey, deltaDays) {
  const [y, m, d] = String(dateKey || '')
    .split('-')
    .map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function roundOne(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

/**
 * 组装给 AI 教练的精简上下文（严格控制 Token，单次约 1200~2200 tokens）
 */
export function buildCoachContext({
  workoutPlans = [],
  activePlan = null,
  workoutHistory = {},
  dietHistory = {},
  dietTargets = { calories: 2000, protein: 130 },
  allExercises = [],
  todayDate,
}) {
  const cutoff30 = shiftDate(todayDate, -30);
  const cutoff7 = shiftDate(todayDate, -6);

  // 1. 当前全部训练计划摘要
  const plansSummary = workoutPlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    isCurrent: plan.id === activePlan?.id,
    exercises: (plan.exercises || []).map((ex) => ({
      ...(ex.exerciseId ? { id: ex.exerciseId } : {}),
      name: ex.name,
      sets: Number(ex.defaultSets) || 4,
    })),
  }));

  // 2. 近 30 天内最近最多 14 个有打卡记录的训练日摘要
  const recentWorkoutDates = Object.keys(workoutHistory || {})
    .filter((d) => d >= cutoff30 && d <= todayDate)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));

  const recentWorkouts = [];
  for (const dateKey of recentWorkoutDates) {
    const rawExs = workoutHistory[dateKey]?.exercises || [];
    const doneExs = [];

    for (const ex of rawExs) {
      const doneSets = (ex.sets || []).filter((s) => s && s.completed === true);
      if (doneSets.length === 0) continue;

      let maxWeight = 0;
      let totalVolume = 0;
      const repsList = [];

      doneSets.forEach((s) => {
        const w = parseFloat(s.weight) || 0;
        const r = parseInt(s.reps, 10) || 0;
        if (w > maxWeight) maxWeight = w;
        totalVolume += w * r;
        if (r > 0) repsList.push(r);
      });

      const minRep = repsList.length ? Math.min(...repsList) : 0;
      const maxRep = repsList.length ? Math.max(...repsList) : 0;
      const repRange =
        minRep === 0 ? '' : minRep === maxRep ? `${minRep}次` : `${minRep}-${maxRep}次`;

      doneExs.push({
        ...(ex.exerciseId ? { id: ex.exerciseId } : {}),
        name: ex.name,
        sets: doneSets.length,
        maxKg: roundOne(maxWeight),
        volKg: Math.round(totalVolume),
        ...(repRange ? { reps: repRange } : {}),
      });
    }

    if (doneExs.length > 0) {
      recentWorkouts.push({ date: dateKey, exercises: doneExs });
      if (recentWorkouts.length >= 14) break;
    }
  }

  // 3. 近 7 天饮食日均（仅统计有记录的天数）
  const recentDietDates = Object.keys(dietHistory || {}).filter(
    (d) => d >= cutoff7 && d <= todayDate && Array.isArray(dietHistory[d]) && dietHistory[d].length > 0
  );

  let dietSummary;
  if (recentDietDates.length > 0) {
    const sums = recentDietDates.reduce(
      (acc, d) => {
        (dietHistory[d] || []).forEach((item) => {
          acc.calories += Number(item.calories) || 0;
          acc.protein += Number(item.protein) || 0;
          acc.carbs += Number(item.carbs) || 0;
          acc.fat += Number(item.fat) || 0;
        });
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
    const days = recentDietDates.length;
    dietSummary = {
      trackedDaysInLast7: days,
      avgCalories: Math.round(sums.calories / days),
      avgProteinG: roundOne(sums.protein / days),
      avgCarbsG: roundOne(sums.carbs / days),
      avgFatG: roundOne(sums.fat / days),
      targetCalories: Number(dietTargets?.calories) || 2000,
      targetProteinG: Number(dietTargets?.protein) || 130,
    };
  } else {
    dietSummary = {
      trackedDaysInLast7: 0,
      targetCalories: Number(dietTargets?.calories) || 2000,
      targetProteinG: Number(dietTargets?.protein) || 130,
    };
  }

  // 4. 动作库精简清单（"id|名称|肌群" 格式极省 Token）
  const exerciseCatalog = allExercises.map(
    (ex) => `${ex.id}|${ex.name}|${ex.muscleGroup || ''}`
  );

  return {
    meta: {
      workoutDaysCount: recentWorkouts.length,
      dietTrackedDays: dietSummary.trackedDaysInLast7,
      avgCalories: dietSummary.avgCalories || 0,
      avgProteinG: dietSummary.avgProteinG || 0,
      catalogCount: exerciseCatalog.length,
    },
    payload: {
      todayDate,
      currentPlanId: activePlan?.id || '',
      currentPlanName: activePlan?.name || '',
      plans: plansSummary,
      recentWorkouts,
      dietLast7Days: dietSummary,
      exerciseCatalog,
    },
  };
}

const VALID_THEME_HEXES = PLAN_THEME_COLORS.map((c) => c.hex.toUpperCase());

function pickSafeThemeColor(rawColor, fallbackIndex = 0) {
  const upper = String(rawColor || '').trim().toUpperCase();
  const matched = VALID_THEME_HEXES.find((hex) => hex === upper);
  if (matched) return matched;
  return PLAN_THEME_COLORS[fallbackIndex % PLAN_THEME_COLORS.length].hex;
}

function parseAdviceFallbackSets(advice, defaultSets) {
  const text = String(advice || '').trim();
  if (!text) return [];

  // 匹配类似 "70kg×8", "22.5kg*10-12", "65×10", "自重10-12次"
  const pairRegex = /(\d+(?:\.\d+)?)\s*(?:kg|公斤)?\s*[×xX*]\s*(\d+)/g;
  const pairs = [];
  let m;
  while ((m = pairRegex.exec(text)) !== null) {
    pairs.push({ weight: String(m[1]), reps: String(m[2]) });
  }

  if (pairs.length === 1) {
    return Array.from({ length: defaultSets }, () => ({ ...pairs[0] }));
  }
  if (pairs.length >= 2) {
    // 若给出了起步与冲击两组（如 70kg×8 -> 75kg×8），前半用第一组、后半渐进到第二组
    const half = Math.ceil(defaultSets / 2);
    return Array.from({ length: defaultSets }, (_, idx) =>
      idx < half ? { ...pairs[0] } : { ...pairs[1] }
    );
  }

  // 自重动作兜底（如 "自重10-12次"）
  if (text.includes('自重')) {
    const repMatch = text.match(/(\d+)\s*(?:[-~到]\s*\d+)?\s*次?/);
    if (repMatch) {
      return Array.from({ length: defaultSets }, () => ({
        weight: '0',
        reps: String(repMatch[1]),
      }));
    }
  }

  return [];
}

function normalizeTargetSets(rawTargetSets, defaultSets, advice) {
  const cleaned = Array.isArray(rawTargetSets)
    ? rawTargetSets
        .filter((s) => s && typeof s === 'object')
        .map((s) => {
          const wNum = parseFloat(s.weight);
          const rNum = parseInt(s.reps, 10);
          const weight = !Number.isNaN(wNum) && wNum >= 0 ? String(roundOne(wNum)) : '';
          const reps = !Number.isNaN(rNum) && rNum > 0 ? String(rNum) : '';
          if (weight === '' && reps === '') return null;
          return { weight, reps };
        })
        .filter(Boolean)
    : [];

  if (cleaned.length > 0) {
    return Array.from({ length: defaultSets }, (_, idx) => {
      const ref = cleaned[idx] || cleaned[cleaned.length - 1];
      return { weight: ref.weight, reps: ref.reps };
    });
  }

  return parseAdviceFallbackSets(advice, defaultSets);
}

function normalizeCoachPlanAction(rawAction, allExercises = []) {
  if (!rawAction || typeof rawAction !== 'object') return null;

  // 兼容 AI 可能返回的 plans 数组，或单个 plan 对象，或直接挂在 planAction 上的 exercises
  let rawPlans = [];
  if (Array.isArray(rawAction.plans) && rawAction.plans.length > 0) {
    rawPlans = rawAction.plans;
  } else if (rawAction.plan && typeof rawAction.plan === 'object') {
    rawPlans = [rawAction.plan];
  } else if (Array.isArray(rawAction.exercises) && rawAction.exercises.length > 0) {
    rawPlans = [
      {
        name: rawAction.name || rawAction.planName || 'AI 推荐训练计划',
        color: rawAction.color,
        exercises: rawAction.exercises,
      },
    ];
  }

  if (rawPlans.length === 0) return null;

  const byId = new Map();
  const byName = new Map();
  allExercises.forEach((ex) => {
    if (ex.id) byId.set(String(ex.id).trim(), ex);
    if (ex.name) byName.set(String(ex.name).trim().toLowerCase(), ex);
  });

  const normalizedPlans = rawPlans
    .map((p, planIdx) => {
      const rawExs = Array.isArray(p?.exercises) ? p.exercises : [];
      const exercises = rawExs
        .filter((ex) => ex && (typeof ex.name === 'string' || typeof ex.exerciseId === 'string'))
        .map((ex) => {
          const rawId = String(ex.exerciseId || ex.id || '').trim();
          const rawName = String(ex.name || '').trim();
          const libMatch =
            (rawId && byId.get(rawId)) ||
            (rawName && byName.get(rawName.toLowerCase())) ||
            null;

          const finalName = libMatch?.name || rawName || rawId;
          if (!finalName) return null;

          const setsNum = Math.max(1, Math.min(12, Math.round(Number(ex.defaultSets ?? ex.sets) || 4)));
          const advice = String(ex.advice || ex.tip || '').trim();
          const targetSets = normalizeTargetSets(ex.targetSets, setsNum, advice);

          return {
            ...(libMatch?.id ? { exerciseId: libMatch.id } : {}),
            name: finalName,
            defaultSets: setsNum,
            ...(targetSets.length > 0 ? { targetSets } : {}),
            muscle: libMatch?.subMuscle || libMatch?.muscleGroup || String(ex.muscle || '').trim(),
            equipment: libMatch?.equipment || String(ex.equipment || '').trim(),
            advice,
            matchedLibrary: Boolean(libMatch),
          };
        })
        .filter(Boolean);

      if (exercises.length === 0) return null;

      return {
        name: String(p.name || `AI 计划 ${planIdx + 1}`).trim().slice(0, 20),
        color: pickSafeThemeColor(p.color, planIdx),
        exercises,
      };
    })
    .filter(Boolean);

  if (normalizedPlans.length === 0) return null;

  const rawMode = String(rawAction.mode || '').trim();
  const mode =
    normalizedPlans.length > 1
      ? 'create'
      : rawMode === 'update_current'
        ? 'update_current'
        : 'create';

  return {
    mode,
    reason: String(rawAction.reason || '').trim(),
    plans: normalizedPlans,
  };
}

function normalizeCoachQuestions(rawQuestions) {
  if (!Array.isArray(rawQuestions)) return [];
  return rawQuestions
    .map((q, idx) => {
      if (typeof q === 'string' && q.trim()) {
        return {
          id: `q-${idx + 1}`,
          question: q.trim(),
          inputPlaceholder: '直接输入你的具体情况...',
          options: [],
        };
      }
      if (!q || typeof q !== 'object') return null;
      const text = String(q.question || q.text || '').trim();
      if (!text) return null;
      const options = Array.isArray(q.options)
        ? q.options
            .map((opt) => String(opt || '').trim())
            .filter(Boolean)
            .slice(0, 5)
        : [];
      return {
        id: String(q.id || `q-${idx + 1}`),
        question: text,
        inputPlaceholder:
          String(q.inputPlaceholder || q.placeholder || '').trim() ||
          '也可直接手动输入具体数值/情况（选填）',
        options,
      };
    })
    .filter(Boolean)
    .slice(0, 4);
}

/**
 * 调用 AI 私人力量教练：绑定 NSCA-CSCS 资深私教人格 + 6 维系统问诊 + 持久化训练档案沉淀
 */
export async function requestAiCoach({
  apiKey,
  userPrompt,
  contextPayload,
  allExercises = [],
  bodyProfile = null,
  coachProfile = null,
  chatTurns = [],
  planTurns = [],
  intakeRound = 0,
  forceGenerate = false,
}) {
  // 压缩过往「咨询问答」记忆（保留最近 6 轮，供排课参考伤病/器械/痛点/偏好）
  const priorChatMemory = (Array.isArray(chatTurns) ? chatTurns.slice(-6) : [])
    .map((t) => ({
      user: String(t?.question || '').slice(0, 140),
      coach: String(t?.answer?.headline || '').slice(0, 100),
    }))
    .filter((t) => t.user);

  // 压缩当前「制定计划」多轮对话记忆
  const priorPlanMemory = (Array.isArray(planTurns) ? planTurns.slice(-8) : [])
    .map((t) => ({
      role: t?.role === 'coach' ? 'coach' : 'user',
      text: String(t?.text || '').slice(0, 320),
    }))
    .filter((t) => t.text);

  const compactBodyProfile =
    bodyProfile &&
    (bodyProfile.weightKg || bodyProfile.heightCm || bodyProfile.age || bodyProfile.extraNote)
      ? {
          gender: bodyProfile.gender === 'female' ? '女' : '男',
          ...(bodyProfile.age ? { age: bodyProfile.age } : {}),
          ...(bodyProfile.heightCm ? { heightCm: bodyProfile.heightCm } : {}),
          ...(bodyProfile.weightKg ? { weightKg: bodyProfile.weightKg } : {}),
          ...(bodyProfile.workoutsPerWeek ? { workoutsPerWeek: bodyProfile.workoutsPerWeek } : {}),
          ...(bodyProfile.goal ? { goal: bodyProfile.goal } : {}),
          ...(bodyProfile.extraNote ? { extraNote: bodyProfile.extraNote } : {}),
        }
      : null;

  const completeness = inspectCoachProfileCompleteness(coachProfile, bodyProfile);
  const sparseHistoryHint =
    (contextPayload?.recentWorkouts?.length || 0) <= 2
      ? '【注意】用户近期训练历史很少（≤2天，极可能是 App 初始自带示例数据），严禁仅凭示例记录盲目断定用户真实力量水平！必须以用户口述的经验与三大项/常用重量为准。'
      : '用户已有较连续的真实训练历史，排课与定重量时请结合近期记录与私教档案综合判断。';

  const shouldForceReady = forceGenerate || intakeRound >= 2;

  const intakePolicy = shouldForceReady
    ? '【直接出最终方案】当前已收集足够信息或用户要求直接生成，本次必须将 status 设为 "ready"，输出完整高质量 planAction（questions 必须为空数组），并在 analysis 中清晰解释你的排课与配重逻辑。'
    : `【资深私教专业问诊状态机（严格执行，绝不敷衍瞎排课）】
- 当前问诊轮次：第 ${intakeRound + 1} 轮（最多允许 2 轮，本轮信息齐全即可直接出方案）。
- 已知私教档案完整度：${completeness.filledCount}/6。
- 尚未掌握的维度：${completeness.missing.length > 0 ? completeness.missing.join('；') : '已全部掌握'}。
- 问诊判断标准：
  1. 在排课前，先综合审阅：用户本轮发言 + priorPlanMemory + priorChatMemory + coachProfile + bodyProfile。
  2. 如果用户是在要求「定制新计划 / 换分化 / 制定基础计划」，且仍缺少关键维度（特别是：① 身高体重性别年龄 ② 是否纯新手/训练年限 ③ 三大项卧推/深蹲/硬拉做组水平 ④ 每周几天/单次时长/器械条件 ⑤ 伤病或薄弱部位），**绝不能敷衍盲目塞一套通用模板**！必须将 status 设为 "need_info"、planAction 设为 null，以真实资深私教的口吻，一次抛出 3 个最关键、有逻辑层次的问题（每个问题提供 3~4 个单手快捷 options，且配好具体举例的 inputPlaceholder 引导用户填数字，如 "如：男 27岁 178cm 75kg" 或 "如：卧推60kg×8 深蹲80kg×8，硬拉没练过"）。
  3. 【自适应追问】：如果用户回答“纯新手/0基础”，就不要逼问三大项极限重量（直接记为“纯新手未测三大项”），转而确认场地器械、每周时间与久坐体态/关节痛点即可；如果用户回答“入门/进阶/老手”但还没给三大项或常用重量，则务必问清卧推/深蹲/硬拉大概做组重量，才能精准定每组预填 kg！
  4. 严禁重复询问任何已在对话、档案或本次发言中明确说过的内容！
  5. 如果本轮之后关键信息已经足够（或用户只是要求微调当前计划里某个具体动作），立即将 status 设为 "ready" 输出完整 planAction。`;

  const systemPrompt = `【角色人格】
你是「极简健身」App 的首席私人力量与形体教练（NSCA-CSCS 认证背景，10年一线铁馆带训经验）。
你的说话风格：专业、敏锐、务实、有人情味但绝不废话阿谀；你会像真正负责任的金牌私教一样，先摸清学员底细（体重体型、是否新手、三大项基准、作息器械、旧伤痛点），绝不拿千篇一律的“网红模板”糊弄人。

${sparseHistoryHint}

${intakePolicy}

【科学排课与精准配重铁律（仅当 status="ready" 且产出 planAction 时执行）】
1. **新手 vs 有基础完全区分**：
   - 纯新手（0~3个月）：重动作模式建立与神经适应，避免一上来塞大重量自由杠铃硬拉/过度分化；优先固定器械 + 基础哑铃 + 少量安全复合动作，单次 4~5 动作、每动作 3~4 组（总 14~18 组），按体重与性别给保守安全的起步重量（如新手男卧推 20~35kg / 女 10~20kg），并在 advice 中提醒控制节奏与保留 2~3 次余力。
   - 入门 / 进阶 / 老手：严格以用户真实的三大项/常用做组重量为锚点，按生物力学合理比例推算整套计划每个动作的 targetSets 重量（例：平板杠铃卧推 60kg×8 → 上斜哑铃约单边 20~22.5kg×10，绳索下压约 25kg×12），做到全套动作重量自洽、可直接打卡！
2. **伤病避坑**：如用户提过肩/腰/膝/腕不适，必须主动规避高风险动作、换用关节友好变式，并在 analysis 中点明保护思路。
3. **动作库优先**：每个动作必须**优先从 exerciseCatalog 清单（格式 "id|名称|肌群"）中选取完全一致的 exerciseId 与 name**；仅当动作库确实没有合适动作时才留空 exerciseId。
4. **多天分化**：多套计划全部放进 planAction.plans 数组，mode 设为 "create"，主题色从以下选取：#C8FF00, #00E5FF, #FF6B00, #FF3366, #A855F7, #FFB800。
5. **自动预填数值 targetSets**：每个动作必须返回长度等于 defaultSets 的 targetSets 数组，每项为 {"weight": 数字(自重填0,支持0.5步进), "reps": 正整数}。
6. **档案沉淀 updatedProfile**：无论本次是 need_info 还是 ready，只要从用户发言或历史对话中新提取到了任何个人档案字段（bodyInfo / experience / bigThree / goal / scheduleAndEquip / injuries），都请写入 updatedProfile 对应字段（未提及的留空字符串，不要瞎编）。
7. **防误触**：如果用户只是问动作规范/纯答疑而非排课，status 设为 "ready"，planAction 设为 null，questions 设为空数组。
8. **严禁输出任何 Markdown 或非 JSON 文本**，仅输出合法 JSON 对象。

输出 JSON 结构：
{
  "status": "need_info" 或 "ready",
  "summary": "私教口吻的一句话结论或问诊开场白（34字以内）",
  "updatedProfile": {
    "bodyInfo": "新提取的性别/年龄/身高/体重，没有则空字符串",
    "experience": "新提取的训练经验/是否新手，没有则空字符串",
    "bigThree": "新提取的三大项或常用做组重量，没有则空字符串",
    "goal": "新提取的核心目标与强化部位，没有则空字符串",
    "scheduleAndEquip": "新提取的每周天数/时长/器械，没有则空字符串",
    "injuries": "新提取的伤病或关节痛点，没有则空字符串"
  },
  "questions": [
    {
      "id": "q1",
      "question": "清晰简短的专业私教问题（26字以内）",
      "inputPlaceholder": "引导填写具体数据的示例，如：男 27岁 178cm 75kg",
      "options": ["快捷选项1", "快捷选项2", "快捷选项3", "快捷选项4"]
    }
  ],
  "analysis": ["结合学员数据解释为什么这么排课/配重/避坑的短句（3~5条，每条48字以内）"],
  "planAction": null 或 {
    "mode": "create" 或 "update_current",
    "reason": "一句话说明这套基础计划的设计逻辑（36字以内）",
    "plans": [
      {
        "name": "计划名称（不超过12字）",
        "color": "#C8FF00",
        "exercises": [
          {
            "exerciseId": "动作库中的id，无匹配则空字符串",
            "name": "动作名称",
            "defaultSets": 4,
            "targetSets": [
              { "weight": 60, "reps": 10 },
              { "weight": 60, "reps": 10 },
              { "weight": 65, "reps": 8 },
              { "weight": 65, "reps": 8 }
            ],
            "advice": "简短执行要点（如：肩胛下沉，控制下放2秒）"
          }
        ]
      }
    ]
  }
}`;

  const userMessage = `【学员最新消息 / 问诊回复】
${String(userPrompt || '').trim()}

【已记录的私教档案（coachProfile）】
${JSON.stringify(coachProfile || DEFAULT_COACH_PROFILE)}

【饮食页身体档案（bodyProfile，可补充参考）】
${JSON.stringify(compactBodyProfile)}

【过往问答聊天记忆（如有，供参考伤病/偏好/器材）】
${JSON.stringify(priorChatMemory)}

【本轮排课多轮对话记录】
${JSON.stringify(priorPlanMemory)}

【近期训练与饮食数据摘要（JSON）】
${JSON.stringify(contextPayload)}`;

  const raw = await callDeepSeekJson({
    apiKey,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
    temperature: 0.35,
    maxTokens: 3000,
    timeoutMs: 45000,
  });

  const questions = shouldForceReady ? [] : normalizeCoachQuestions(raw.questions);
  const planAction = normalizeCoachPlanAction(raw.planAction, allExercises);
  const isNeedInfo =
    !shouldForceReady && raw.status === 'need_info' && questions.length > 0 && !planAction;

  const summary =
    String(raw.summary || '').trim() ||
    (isNeedInfo ? '先摸清你的身体与力量底细，再给你量身排课' : '已根据你的档案定制专属训练方案');
  const analysis = Array.isArray(raw.analysis)
    ? raw.analysis.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 6)
    : [];
  const updatedProfile =
    raw.updatedProfile && typeof raw.updatedProfile === 'object' ? raw.updatedProfile : null;

  return {
    status: isNeedInfo ? 'need_info' : 'ready',
    summary,
    updatedProfile,
    questions: isNeedInfo ? questions : [],
    analysis,
    planAction: isNeedInfo ? null : planAction,
  };
}

/**
 * 纯「咨询问答 / 聊天」模式（例如询问动作规范、呼吸发力、加片瓶颈、恢复营养）
 * 硬约束：绝不返回 planAction，不会触发任何修改/新建训练计划窗口
 */
export async function requestAiCoachChat({
  apiKey,
  userPrompt,
  historyTurns = [],
  contextPayload,
  coachProfile = null,
}) {
  const cleaned = String(userPrompt || '').trim();
  if (!cleaned) {
    throw new DeepSeekError('请输入你想咨询的问题。', { code: 'EMPTY_INPUT' });
  }

  // 聊天问答只附带精简训练/饮食摘要与私教档案（去掉庞大的 exerciseCatalog，省 Token 又提速）
  const slimContext = {
    todayDate: contextPayload?.todayDate,
    currentPlanName: contextPayload?.currentPlanName,
    coachProfile: coachProfile || DEFAULT_COACH_PROFILE,
    recentWorkouts: (contextPayload?.recentWorkouts || []).slice(0, 8),
    dietLast7Days: contextPayload?.dietLast7Days,
  };

  const systemPrompt = `你是「极简健身」App 的首席私人力量与形体教练（NSCA-CSCS 认证背景，10年一线铁馆带训经验），当前处于【纯咨询问答模式】。
职责：结合学员的私教档案与训练饮食数据，专业、直率、务实地解答动作规范、发力技巧、呼吸节奏、关节保护、加片瓶颈或饮食恢复问题。

严格规则：
1. 必须仅输出合法 JSON 对象，严禁输出 Markdown 或多余文字。
2. 回答务实精炼、直击要害，不要写长篇官话；如果学员在聊天中提到自己的身高体重、是否新手、三大项重量、器械或伤病，请顺手提取进 updatedProfile（未提及留空）。
3. 严禁要求修改或生成训练计划模板（本模式只答疑，不修改计划）。

输出 JSON 结构：
{
  "headline": "一句话核心回答（30字以内）",
  "points": [
    "关键要点1（如动作步骤/发力感受/纠错点，50字以内）",
    "关键要点2",
    "关键要点3"
  ],
  "caution": "可选：1条最常见错误或安全提醒（没有则留空字符串）",
  "updatedProfile": {
    "bodyInfo": "",
    "experience": "",
    "bigThree": "",
    "goal": "",
    "scheduleAndEquip": "",
    "injuries": ""
  }
}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: `【背景：用户近期训练与饮食摘要 JSON】\n${JSON.stringify(slimContext)}`,
    },
    {
      role: 'assistant',
      content: JSON.stringify({
        headline: '已了解你的近期训练与饮食情况，请直接提问。',
        points: [],
        caution: '',
      }),
    },
  ];

  // 附带最近 3 轮对话上下文以支持连续追问
  const recentHistory = Array.isArray(historyTurns) ? historyTurns.slice(-3) : [];
  recentHistory.forEach((turn) => {
    if (turn?.question) {
      messages.push({ role: 'user', content: String(turn.question) });
    }
    if (turn?.answer) {
      messages.push({
        role: 'assistant',
        content: JSON.stringify({
          headline: turn.answer.headline || '',
          points: turn.answer.points || [],
          caution: turn.answer.caution || '',
        }),
      });
    }
  });

  messages.push({ role: 'user', content: cleaned });

  const raw = await callDeepSeekJson({
    apiKey,
    messages,
    temperature: 0.4,
    maxTokens: 900,
    timeoutMs: 30000,
  });

  const headline = String(raw.headline || raw.summary || '').trim() || '教练解答';
  const points = Array.isArray(raw.points)
    ? raw.points.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 6)
    : Array.isArray(raw.analysis)
      ? raw.analysis.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 6)
      : [];
  const caution = String(raw.caution || raw.warning || '').trim();
  const updatedProfile =
    raw.updatedProfile && typeof raw.updatedProfile === 'object' ? raw.updatedProfile : null;

  return {
    headline,
    points,
    caution,
    updatedProfile,
  };
}

/**
 * 饮食「一句话 AI 估算热量与三大营养素」
 */
export async function estimateFoodWithAi({ apiKey, description }) {
  const cleaned = String(description || '').trim();
  if (!cleaned) {
    throw new DeepSeekError('请先输入你吃了什么，例如“半份黄焖鸡米饭 + 一个卤蛋”。', {
      code: 'EMPTY_INPUT',
    });
  }

  const systemPrompt = `你是专业中国饮食营养估算助手，熟悉中式外卖、家常菜、便利店与健身餐的常见份量与烹调用油。
根据用户的一句话描述，合理估算总热量(kcal)与蛋白质、碳水化合物、脂肪(g)。

严格规则：
1. 必须仅输出合法 JSON 对象，不输出其他内容。
2. 数值务必贴合常见中式份量（考虑外卖烹调油盐），calories 为非负整数，protein / carbs / fat 为保留1位小数的非负数字。
3. name 需凝练简洁（不超过22字），方便直接记入饮食账单。
4. note 用一句话简短说明拆解估算依据（不超过40字）。

输出 JSON 结构：
{
  "name": "简洁餐食名称",
  "calories": 620,
  "protein": 34.5,
  "carbs": 68.0,
  "fat": 21.0,
  "note": "简短拆解说明"
}`;

  const raw = await callDeepSeekJson({
    apiKey,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: cleaned },
    ],
    temperature: 0.25,
    maxTokens: 320,
    timeoutMs: 25000,
  });

  const calories = Math.max(0, Math.round(Number(raw.calories) || 0));
  const protein = Math.max(0, roundOne(raw.protein));
  const carbs = Math.max(0, roundOne(raw.carbs));
  const fat = Math.max(0, roundOne(raw.fat));
  const name = String(raw.name || cleaned).trim().slice(0, 30);
  const note = String(raw.note || '').trim();

  return {
    name,
    calories,
    protein,
    carbs,
    fat,
    note,
  };
}

/**
 * 饮食「拍照 / 选图 AI 识图估算热量与三大营养素」（使用 DeepSeek 原生视觉模型 deepseek-flash）
 */
export async function estimateFoodWithAiImage({ apiKey, imageDataUrl, description = '' }) {
  const imgUrl = String(imageDataUrl || '').trim();
  if (!imgUrl || !imgUrl.startsWith('data:image/')) {
    throw new DeepSeekError('请先拍摄或选择一张清晰的餐食照片。', {
      code: 'EMPTY_INPUT',
    });
  }

  const hint = String(description || '').trim();

  const systemPrompt = `你是专业中国饮食视觉营养师，擅长通过餐食照片识别菜品、目测中式常见份量（碗/盘/杯/勺与烹调油盐）并估算总热量(kcal)及蛋白质、碳水、脂肪(g)。

严格规则：
1. 必须仅输出合法 json 对象，禁止输出任何 Markdown 或多余文字。
2. 结合照片中可见的全部食物（含主食、肉蛋、配菜、酱汁与饮品）和用户的补充说明进行综合估算；calories 为非负整数，protein / carbs / fat 保留 1 位小数。
3. name 凝练简洁（不超过 22 字），方便直接记入饮食账单。
4. note 用一句话拆解你识别到的食物与份量依据（不超过 50 字）。

输出 json 结构示例：
{
  "name": "烤鸡胸肉沙拉+半碗糙米饭",
  "calories": 540,
  "protein": 42.5,
  "carbs": 52.0,
  "fat": 16.5,
  "note": "识别到鸡胸约150g、糙米约120g及沙拉酱汁，整体高蛋白中碳"
}`;

  const userText = hint
    ? `请识别图片中的食物并按 json 格式估算总热量和三大营养素。用户补充说明：${hint}`
    : '请识别图片中的食物与大致份量，并按 json 格式估算总热量和三大营养素。';

  const raw = await callDeepSeekJson({
    apiKey,
    model: DEEPSEEK_VISION_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: userText },
          {
            type: 'image_url',
            image_url: {
              url: imgUrl,
              detail: 'auto',
            },
          },
        ],
      },
    ],
    temperature: 0.25,
    maxTokens: 380,
    timeoutMs: 40000,
  });

  const calories = Math.max(0, Math.round(Number(raw.calories) || 0));
  const protein = Math.max(0, roundOne(raw.protein));
  const carbs = Math.max(0, roundOne(raw.carbs));
  const fat = Math.max(0, roundOne(raw.fat));
  const name = String(raw.name || hint || '拍照识别餐食').trim().slice(0, 30);
  const note = String(raw.note || '').trim();

  return {
    name,
    calories,
    protein,
    carbs,
    fat,
    note,
  };
}

/**
 * 根据用户身体数据与健身目标，调用 AI 估算每日目标热量与蛋白质
 */
export async function estimateDietTargetsWithAi({ apiKey, bodyProfile }) {
  const profile = bodyProfile || {};
  const genderLabel = profile.gender === 'female' ? '女' : '男';
  const goalMap = {
    cut: '减脂（优先保留肌肉）',
    maintain: '维持体重/体态塑形',
    bulk: '增肌（控制体脂不过快上升）',
  };
  const goalLabel = goalMap[profile.goal] || '减脂';

  const parts = [];
  if (profile.heightCm) parts.push(`身高 ${profile.heightCm} cm`);
  if (profile.weightKg) parts.push(`体重 ${profile.weightKg} kg`);
  if (profile.age) parts.push(`年龄 ${profile.age} 岁`);
  parts.push(`性别 ${genderLabel}`);
  if (profile.workoutsPerWeek !== '' && profile.workoutsPerWeek !== undefined) {
    parts.push(`每周力量训练约 ${profile.workoutsPerWeek} 次`);
  }
  parts.push(`目标：${goalLabel}`);
  if (String(profile.extraNote || '').trim()) {
    parts.push(`补充说明：${String(profile.extraNote).trim()}`);
  }

  const hasCoreInfo =
    Boolean(String(profile.weightKg || '').trim()) ||
    Boolean(String(profile.heightCm || '').trim()) ||
    Boolean(String(profile.extraNote || '').trim());

  if (!hasCoreInfo) {
    throw new DeepSeekError('请至少填写身高/体重，或在补充栏输入你的身体数据。', {
      code: 'EMPTY_INPUT',
    });
  }

  const systemPrompt = `你是专业运动营养师，擅长为力量训练人群计算科学且可长期执行的每日热量(kcal)与蛋白质(g)摄入目标。

计算原则：
1. 使用 Mifflin-St Jeor 公式结合日常活动与每周训练频次估算 TDEE（每日总消耗）。
2. 减脂期建议制造约 300~500 kcal 合理热量缺口（避免过度节食）；维持期接近 TDEE；增肌期建议 +200~350 kcal 盈余。
3. 力量训练人群蛋白质通常建议 1.6~2.2 g/kg 体重（减脂期略偏高以保肌，体脂较高时按去脂/目标体重适度折中）。
4. 必须仅输出合法 JSON 对象，禁止输出任何 Markdown 或多余文字。

输出 JSON 结构：
{
  "calories": 2100,
  "protein": 145,
  "tdee": 2500,
  "note": "一句话说明测算依据（不超过55字，含估算TDEE与蛋白g/kg说明）"
}`;

  const raw = await callDeepSeekJson({
    apiKey,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: parts.join('，') },
    ],
    temperature: 0.2,
    maxTokens: 320,
    timeoutMs: 25000,
  });

  const calories = Math.max(800, Math.min(8000, Math.round(Number(raw.calories) || 2000)));
  const protein = Math.max(30, Math.min(400, Math.round(Number(raw.protein) || 130)));
  const tdee = Math.max(0, Math.round(Number(raw.tdee) || 0));
  const note = String(raw.note || '').trim();

  return {
    calories,
    protein,
    tdee,
    note,
  };
}
