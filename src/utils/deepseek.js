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

/**
 * 调用 AI 训练教练分析近况并给出可选计划变更建议
 */
export async function requestAiCoach({ apiKey, userPrompt, contextPayload, allExercises = [] }) {
  const systemPrompt = `你是「极简健身」App 的专业力量训练与营养教练。请基于用户的真实训练历史、当前训练计划、近7天饮食均值和动作库，给出简明、务实、可执行的中文建议。

严格遵守以下规则：
1. 必须仅输出合法 JSON 对象，禁止输出任何 Markdown 或多余文字。
2. analysis 必须简洁干练，分点短句（3~5 条，每条不超过 45 字），直接引用用户数据给具体建议（如某动作加片 2.5kg、补足蛋白质等），绝不写长篇废话。
3. 【严格防误触】仅当用户明确要求「新建计划 / 生成分化 / 优化或修改当前计划 / 替换动作 / 增减组数」时才返回 planAction；如果用户只是询问动作规范、发力技巧、呼吸方法、疼痛排查、加片思路或纯问答咨询，必须将 planAction 设为 null，严禁强行弹出修改训练计划！
4. 生成或调整计划中的每个动作，必须**优先从 exerciseCatalog 清单（格式 "id|名称|肌群"）中选取完全一致的 exerciseId 与 name**；仅当动作库确实没有合适动作时才留空 exerciseId。
5. 如果用户要求多天分化（如一周4练上下肢分化），请在 planAction.plans 数组中返回对应的多套计划（如4套），mode 设为 "create"，并从以下主题色中挑选：#C8FF00, #00E5FF, #FF6B00, #FF3366, #A855F7, #FFB800。
6. 单次训练计划通常 4~6 个动作，defaultSets 通常 3~5 组。
7. 【极其重要】planAction 中每个动作都必须提供 targetSets 数组（长度与 defaultSets 一致），用于确认后自动填入训练打卡卡片的重量(kg)和次数，让用户直接点打卡即可：
   - 请参考 recentWorkouts 中用户的实际力量水平给出合理且可渐进超负荷的具体数值（支持 0.5kg 步进，如 22.5、67.5）。
   - 自重动作（如引体向上、双杠臂屈伸、卷腹等）weight 填 0；无历史记录的新动作请按用户相近动作的力量水平估算保守起步重量。
   - targetSets 中每一项必须为 {"weight": 数字, "reps": 正整数}。

输出 JSON 结构：
{
  "summary": "一句话核心结论（28字以内）",
  "analysis": ["短句建议1", "短句建议2", "短句建议3"],
  "planAction": null 或 {
    "mode": "create" 或 "update_current",
    "reason": "一句话说明调整目的（30字以内）",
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
              { "weight": 70, "reps": 8 },
              { "weight": 70, "reps": 8 },
              { "weight": 75, "reps": 8 },
              { "weight": 75, "reps": 8 }
            ],
            "advice": "简短建议如 70kg×8起步，后两组冲75kg（可选）"
          }
        ]
      }
    ]
  }
}`;

  const userMessage = `【用户需求】
${String(userPrompt || '').trim()}

【用户数据摘要（JSON）】
${JSON.stringify(contextPayload)}`;

  const raw = await callDeepSeekJson({
    apiKey,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
    temperature: 0.4,
    maxTokens: 2800,
    timeoutMs: 45000,
  });

  const summary = String(raw.summary || '').trim() || '已完成近期训练与饮食数据分析';
  const analysis = Array.isArray(raw.analysis)
    ? raw.analysis.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 6)
    : [];

  const planAction = normalizeCoachPlanAction(raw.planAction, allExercises);

  return {
    summary,
    analysis,
    planAction,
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
}) {
  const cleaned = String(userPrompt || '').trim();
  if (!cleaned) {
    throw new DeepSeekError('请输入你想咨询的问题。', { code: 'EMPTY_INPUT' });
  }

  // 聊天问答只附带精简训练/饮食摘要（去掉庞大的 exerciseCatalog，省 Token 又提速）
  const slimContext = {
    todayDate: contextPayload?.todayDate,
    currentPlanName: contextPayload?.currentPlanName,
    recentWorkouts: (contextPayload?.recentWorkouts || []).slice(0, 8),
    dietLast7Days: contextPayload?.dietLast7Days,
  };

  const systemPrompt = `你是「极简健身」App 的专业力量训练与运动科学教练，当前处于【纯咨询问答模式】。
职责：清晰解答用户的动作规范、发力技巧、呼吸节奏、关节保护、加片瓶颈或饮食恢复问题。

严格规则：
1. 必须仅输出合法 JSON 对象，严禁输出 Markdown 或多余文字。
2. 回答务实精炼、直击要害，不要写长篇官话；如涉及用户训练/饮食数据请结合引用。
3. 严禁要求修改或生成训练计划模板（本模式只答疑，不修改计划）。

输出 JSON 结构：
{
  "headline": "一句话核心回答（30字以内）",
  "points": [
    "关键要点1（如动作步骤/发力感受/纠错点，50字以内）",
    "关键要点2",
    "关键要点3"
  ],
  "caution": "可选：1条最常见错误或安全提醒（没有则留空字符串）"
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

  return {
    headline,
    points,
    caution,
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
