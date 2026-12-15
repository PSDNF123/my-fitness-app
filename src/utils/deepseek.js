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
  bodyType: '', // 如：正常匀称 / 隐性肥胖(泡芙人) / 偏瘦难长肉 / 明显超重 / 已有训练痕迹
  experience: '', // 如：纯新手(0-3个月) / 入门(半年) / 进阶(1-2年) / 老手
  bigThree: '', // 如：卧推60kg×8 深蹲80kg×8 硬拉100kg×5 或 纯新手未测
  goal: '', // 如：减脂保肌，重点强化上胸和背宽
  scheduleAndEquip: '', // 如：一周4练 · 单次60分钟 · 商业健身房全器械
  lifestyle: '', // 如：久坐办公(<4千步) · 睡6-7h · 中等压力
  injuries: '', // 如：无伤病 / 右肩卧推轻微不适
  postureAndPain: '', // 如：圆肩驼背、深蹲后跟易起
  dietHabit: '', // 如：外卖为主 · 接受蛋白粉 · 期望8-12周
  preference: '', // 如：偏好固定器械，讨厌长跑
  assessmentDone: false, // 是否已完成初次深度评估
  bannerDismissed: false, // 是否手动关闭首页初诊引导条
  latestAssessment: null, // 最近一次结构化初诊报告与干预措施快照
};

function sanitizeLatestAssessment(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const levelTag = String(raw.levelTag || '').trim().slice(0, 60);
  const summary = String(raw.summary || '').trim().slice(0, 120);
  if (!levelTag && !summary && !raw.measures) return null;
  return {
    updatedAt: String(raw.updatedAt || '').trim(),
    levelTag,
    summary,
    metrics: raw.metrics && typeof raw.metrics === 'object' ? raw.metrics : null,
    priority: String(raw.priority || '').trim().slice(0, 120),
    bottlenecks: Array.isArray(raw.bottlenecks)
      ? raw.bottlenecks.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
      : [],
    measures: raw.measures && typeof raw.measures === 'object' ? raw.measures : null,
  };
}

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
      bodyType: String(parsed.bodyType || '').trim(),
      experience: String(parsed.experience || '').trim(),
      bigThree: String(parsed.bigThree || '').trim(),
      goal: String(parsed.goal || '').trim(),
      scheduleAndEquip: String(parsed.scheduleAndEquip || '').trim(),
      lifestyle: String(parsed.lifestyle || '').trim(),
      injuries: String(parsed.injuries || '').trim(),
      postureAndPain: String(parsed.postureAndPain || '').trim(),
      dietHabit: String(parsed.dietHabit || '').trim(),
      preference: String(parsed.preference || '').trim(),
      assessmentDone: Boolean(parsed.assessmentDone),
      bannerDismissed: Boolean(parsed.bannerDismissed),
      latestAssessment: sanitizeLatestAssessment(parsed.latestAssessment),
    };
  } catch {
    return { ...DEFAULT_COACH_PROFILE };
  }
}

export function saveCoachProfile(profile) {
  try {
    const cleaned = {
      bodyInfo: String(profile?.bodyInfo || '').trim().slice(0, 80),
      bodyType: String(profile?.bodyType || '').trim().slice(0, 60),
      experience: String(profile?.experience || '').trim().slice(0, 60),
      bigThree: String(profile?.bigThree || '').trim().slice(0, 100),
      goal: String(profile?.goal || '').trim().slice(0, 90),
      scheduleAndEquip: String(profile?.scheduleAndEquip || '').trim().slice(0, 90),
      lifestyle: String(profile?.lifestyle || '').trim().slice(0, 90),
      injuries: String(profile?.injuries || '').trim().slice(0, 90),
      postureAndPain: String(profile?.postureAndPain || '').trim().slice(0, 100),
      dietHabit: String(profile?.dietHabit || '').trim().slice(0, 90),
      preference: String(profile?.preference || '').trim().slice(0, 100),
      assessmentDone: Boolean(profile?.assessmentDone),
      bannerDismissed: Boolean(profile?.bannerDismissed),
      latestAssessment: sanitizeLatestAssessment(profile?.latestAssessment),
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
    bodyType: pick('bodyType'),
    experience: pick('experience'),
    bigThree: pick('bigThree'),
    goal: pick('goal'),
    scheduleAndEquip: pick('scheduleAndEquip'),
    lifestyle: pick('lifestyle'),
    injuries: pick('injuries'),
    postureAndPain: pick('postureAndPain'),
    dietHabit: pick('dietHabit'),
    preference: pick('preference'),
    assessmentDone:
      typeof inc.assessmentDone === 'boolean' ? inc.assessmentDone : Boolean(base.assessmentDone),
    bannerDismissed:
      typeof inc.bannerDismissed === 'boolean' ? inc.bannerDismissed : Boolean(base.bannerDismissed),
    latestAssessment:
      inc.latestAssessment !== undefined
        ? sanitizeLatestAssessment(inc.latestAssessment)
        : sanitizeLatestAssessment(base.latestAssessment),
  };
}

/**
 * 结合私教档案与饮食页身体档案，检查排课/初诊前还缺哪些关键维度（8 维专业评估基准）
 */
export function inspectCoachProfileCompleteness(coachProfile, bodyProfile) {
  const cp = coachProfile || DEFAULT_COACH_PROFILE;
  const bp = bodyProfile || {};

  const hasBody =
    Boolean(cp.bodyInfo) ||
    Boolean(String(bp.weightKg || '').trim() && String(bp.heightCm || '').trim());
  const hasBodyType = Boolean(cp.bodyType);
  const hasExp = Boolean(cp.experience);
  const hasBigThree = Boolean(cp.bigThree);
  const hasGoal = Boolean(cp.goal) || Boolean(String(bp.goal || '').trim());
  const hasSchedule = Boolean(cp.scheduleAndEquip);
  const hasLifestyle = Boolean(cp.lifestyle);
  const hasInjuriesOrPosture = Boolean(cp.injuries) || Boolean(cp.postureAndPain);

  const missing = [];
  if (!hasBody) missing.push('bodyInfo（性别/年龄/身高/体重）');
  if (!hasBodyType) missing.push('bodyType（体型与体脂体感）');
  if (!hasExp) missing.push('experience（是否新手/系统训练年限）');
  if (!hasBigThree) missing.push('bigThree（卧推/深蹲/硬拉做组重量，纯新手注明未测）');
  if (!hasGoal) missing.push('goal（核心目标：增肌/减脂保肌/重塑与重点强化部位）');
  if (!hasSchedule) missing.push('scheduleAndEquip（每周练几天、单次时长、商业健身房还是居家器械）');
  if (!hasLifestyle) missing.push('lifestyle（日常步数/久坐程度、平均睡眠与压力水平）');
  if (!hasInjuriesOrPosture) missing.push('injuries/postureAndPain（有无肩/腰/膝/腕伤病或圆肩/蹲不下等体态受限）');

  return {
    filledCount: 8 - missing.length,
    totalCount: 8,
    missing,
  };
}

/**
 * 判断是否应在首页顶部展示轻量「开启 AI 私教初诊」引导条
 */
export function shouldShowCoachOnboardingBanner(coachProfile) {
  const cp = coachProfile || DEFAULT_COACH_PROFILE;
  if (cp.bannerDismissed || cp.assessmentDone) return false;
  return true;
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

function extractMessageText(rawContent) {
  if (typeof rawContent === 'string') return rawContent;
  if (Array.isArray(rawContent)) {
    return rawContent
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          if (typeof part.text === 'string') return part.text;
          if (typeof part.content === 'string') return part.content;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function parseJsonContent(rawText, diagnosticHint = '') {
  const suffix = diagnosticHint ? `（${diagnosticHint}）` : '';
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new DeepSeekError(`AI 返回内容为空，请重试。${suffix}`, { code: 'EMPTY_RESPONSE' });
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
    // 尝试提取被 ```json ... ``` 包裹的最后一个代码块
    const codeBlocks = [...cleaned.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
    for (let i = codeBlocks.length - 1; i >= 0; i -= 1) {
      try {
        const blockParsed = JSON.parse(codeBlocks[i][1].trim());
        if (blockParsed && typeof blockParsed === 'object' && !Array.isArray(blockParsed)) {
          return blockParsed;
        }
      } catch {
        // continue
      }
    }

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
    throw new DeepSeekError(`AI 返回的 JSON 结构解析失败，请点击重试。${suffix}`, {
      code: 'INVALID_JSON',
    });
  }
}

/**
 * 统一发送 DeepSeek Chat Completions（默认强制 JSON Mode，支持扩展参数如 thinking 开关）
 * - 在安卓 Capacitor 原生容器中优先走 CapacitorHttp（传纯 JSON 字符串避免转义异常），原生返回异常空体时自动回退 fetch
 * - 在浏览器环境走标准 fetch + AbortController 超时控制
 */
export async function callDeepSeekJson({
  apiKey,
  messages,
  model = DEEPSEEK_MODEL,
  temperature = 0.35,
  omitTemperature = false,
  maxTokens = 1600,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  useJsonMode = true,
  extraBody = null,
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
    ...(!omitTemperature && temperature !== null && temperature !== undefined
      ? { temperature }
      : {}),
    max_tokens: maxTokens,
    ...(useJsonMode ? { response_format: { type: 'json_object' } } : {}),
    ...(extraBody && typeof extraBody === 'object' ? extraBody : {}),
  };

  const payloadJson = JSON.stringify(payload);

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${resolvedKey}`,
  };

  const executeWebFetch = async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(DEEPSEEK_API_URL, {
        method: 'POST',
        headers,
        body: payloadJson,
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

      return { status: res.status, data: parsedBody };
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
  };

  let httpStatus = 0;
  let responseData = null;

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
          // 直接传序列化后的 JSON 字符串，避免安卓 org.json.JSONObject 对 Base64 data URL 做多余转义
          data: payloadJson,
          connectTimeout: Math.min(15000, timeoutMs),
          readTimeout: timeoutMs,
        }),
        timeoutPromise,
      ]);
      clearTimeout(timeoutId);

      const status = Number(nativeRes?.status) || 0;
      const rawData = nativeRes?.data;
      httpStatus = status;

      if (status < 200 || status >= 300) {
        throw mapHttpError(status, extractErrorMessage(rawData));
      }

      if (typeof rawData === 'string') {
        responseData = rawData.trim() ? JSON.parse(rawData) : null;
      } else {
        responseData = rawData;
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof DeepSeekError) throw err;
      // 若原生桥接对大图/复杂结构发生非 HTTP 异常，尝试回退 WebView fetch（DeepSeek 已支持 https://localhost CORS）
      try {
        const fallbackRes = await executeWebFetch();
        httpStatus = fallbackRes.status;
        responseData = fallbackRes.data;
      } catch (fetchErr) {
        if (fetchErr instanceof DeepSeekError) throw fetchErr;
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
    }

    // 若 CapacitorHttp 返回 200 但响应体异常缺失 choices，尝试用 WebView fetch 再取一次
    if (!responseData || !Array.isArray(responseData?.choices)) {
      try {
        const fallbackRes = await executeWebFetch();
        httpStatus = fallbackRes.status;
        responseData = fallbackRes.data;
      } catch {
        // 保留原始响应进入诊断报错
      }
    }
  } else {
    const webRes = await executeWebFetch();
    httpStatus = webRes.status;
    responseData = webRes.data;
  }

  // 部分网关会在 HTTP 200 里包一层 { error: ... }
  if (responseData && typeof responseData === 'object' && responseData.error && !responseData.choices) {
    throw mapHttpError(httpStatus || 400, extractErrorMessage(responseData));
  }

  const choice = responseData?.choices?.[0];
  const rawContent = choice?.message?.content;
  const contentText = extractMessageText(rawContent);
  const reasoningText = extractMessageText(choice?.message?.reasoning_content);
  const refusalText = String(choice?.message?.refusal || '').trim();
  const finishReason = String(choice?.finish_reason || '').trim();

  const actualModel = String(responseData?.model || model || '').slice(0, 32);
  const completionTokens = responseData?.usage?.completion_tokens;
  const topKeys =
    responseData && typeof responseData === 'object'
      ? Object.keys(responseData).slice(0, 5).join(',')
      : typeof responseData;
  const diag = `HTTP ${httpStatus || '?'} · ${actualModel} · reason=${finishReason || 'none'} · out=${
    completionTokens ?? '?'
  } · c=${contentText.trim().length}/r=${reasoningText.trim().length} · keys=${topKeys}`;

  if (refusalText || finishReason === 'content_filter') {
    throw new DeepSeekError(
      refusalText
        ? `图片未通过模型安全审核：${refusalText.slice(0, 80)}`
        : `图片未通过模型安全审核，请换一张清晰餐食照片重试。（${diag}）`,
      { code: 'CONTENT_FILTER' }
    );
  }

  if (contentText.trim()) {
    return parseJsonContent(contentText, diag);
  }

  // 兜底：若思考模型在 content 为空时已将 JSON 写在 reasoning_content 中，尝试挽救解析
  if (reasoningText.includes('{') && reasoningText.includes('}')) {
    try {
      return parseJsonContent(reasoningText, diag);
    } catch {
      // fall through to structured error
    }
  }

  if (finishReason === 'length') {
    throw new DeepSeekError(`AI 输出达到长度上限导致内容为空，请重试。（${diag}）`, {
      code: 'EMPTY_RESPONSE',
    });
  }
  return parseJsonContent(contentText, diag);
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

function normalizeCoachAssessment(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const levelTag = String(raw.levelTag || '').trim().slice(0, 60);
  const priority = String(raw.priority || '').trim().slice(0, 120);
  const bottlenecks = Array.isArray(raw.bottlenecks)
    ? raw.bottlenecks.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
    : [];
  const rawMetrics = raw.metrics && typeof raw.metrics === 'object' ? raw.metrics : {};
  const metrics = {
    bmi: String(rawMetrics.bmi || '').trim().slice(0, 24),
    estimatedBmr: String(rawMetrics.estimatedBmr || '').trim().slice(0, 32),
    estimatedTdee: String(rawMetrics.estimatedTdee || '').trim().slice(0, 32),
    weeklyVolumeNote: String(rawMetrics.weeklyVolumeNote || '').trim().slice(0, 48),
  };
  const hasMetrics = Object.values(metrics).some(Boolean);
  if (!levelTag && !priority && bottlenecks.length === 0 && !hasMetrics) return null;
  return {
    levelTag,
    priority,
    bottlenecks,
    metrics: hasMetrics ? metrics : null,
  };
}

function normalizeCoachMeasures(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const splitLogic = String(raw.splitLogic || '').trim().slice(0, 140);
  const warmupActivation = Array.isArray(raw.warmupActivation)
    ? raw.warmupActivation.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 5)
    : [];
  const progressionRule = String(raw.progressionRule || '').trim().slice(0, 180);
  const recoveryGuidelines = Array.isArray(raw.recoveryGuidelines)
    ? raw.recoveryGuidelines.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 3)
    : [];

  let nutritionPlan = null;
  const np = raw.nutritionPlan;
  if (np && typeof np === 'object' && !Array.isArray(np)) {
    const calories = Math.round(Number(np.calories) || 0);
    const protein = Math.round(Number(np.protein) || 0);
    const carbs = Math.round(Number(np.carbs) || 0);
    const fat = Math.round(Number(np.fat) || 0);
    const strategy = String(np.strategy || '').trim().slice(0, 120);
    const actionableRules = Array.isArray(np.actionableRules)
      ? np.actionableRules.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 3)
      : [];
    if (calories >= 800 && calories <= 8000 && protein >= 30 && protein <= 400) {
      nutritionPlan = {
        calories,
        protein,
        carbs: carbs > 0 && carbs <= 1200 ? carbs : 0,
        fat: fat > 0 && fat <= 300 ? fat : 0,
        strategy,
        actionableRules,
      };
    }
  }

  if (
    !splitLogic &&
    warmupActivation.length === 0 &&
    !progressionRule &&
    recoveryGuidelines.length === 0 &&
    !nutritionPlan
  ) {
    return null;
  }

  return {
    splitLogic,
    warmupActivation,
    progressionRule,
    recoveryGuidelines,
    nutritionPlan,
  };
}

/**
 * 调用 AI 私人力量教练：绑定 NSCA-CSCS 资深私教人格 + 分步建档 + 1~3 轮深度追问 + 专业初诊报告与训饮联动措施
 */
export async function requestAiCoach({
  apiKey,
  userPrompt,
  contextPayload,
  allExercises = [],
  bodyProfile = null,
  coachProfile = null,
  structuredIntake = null,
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
  const priorPlanMemory = (Array.isArray(planTurns) ? planTurns.slice(-10) : [])
    .map((t) => ({
      role: t?.role === 'coach' ? 'coach' : 'user',
      text: String(t?.text || '').slice(0, 340),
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

  // 精简发给模型的档案（避免把庞大的 latestAssessment 重复塞入浪费 Token）
  const slimCoachProfile = coachProfile
    ? {
        bodyInfo: coachProfile.bodyInfo || '',
        bodyType: coachProfile.bodyType || '',
        experience: coachProfile.experience || '',
        bigThree: coachProfile.bigThree || '',
        goal: coachProfile.goal || '',
        scheduleAndEquip: coachProfile.scheduleAndEquip || '',
        lifestyle: coachProfile.lifestyle || '',
        injuries: coachProfile.injuries || '',
        postureAndPain: coachProfile.postureAndPain || '',
        dietHabit: coachProfile.dietHabit || '',
        preference: coachProfile.preference || '',
      }
    : DEFAULT_COACH_PROFILE;

  const completeness = inspectCoachProfileCompleteness(coachProfile, bodyProfile);
  const sparseHistoryHint =
    (contextPayload?.recentWorkouts?.length || 0) <= 2
      ? '【注意】用户近期训练历史很少（≤2天，极可能是 App 初始自带示例数据），严禁仅凭示例记录盲目断定用户真实力量水平！必须以用户口述与建档信息为准。'
      : '用户已有较连续的真实训练历史，评估与排课配重时请结合近期记录与私教档案综合判断。';

  const maxRounds = 3;
  const shouldForceReady = forceGenerate || intakeRound >= maxRounds;

  const intakePolicy = shouldForceReady
    ? '【直接输出最终专业评估报告与综合方案】当前已收集足够信息或用户要求直接生成，本次必须将 status 设为 "ready"，questions 必须为空数组，完整输出 assessment（初诊评估报告）、measures（练前激活/4周进阶规则/恢复底线/配套饮食目标）与 planAction（专属训练计划及每组预填数值）。'
    : structuredIntake
      ? `【初次深度评估 · 针对性深挖状态机（当前第 ${intakeRound + 1}/${maxRounds} 轮）】
- 用户刚刚完成了 4 步「初诊建档卡片」，基础客观信息已齐备（见下方 structuredIntake 与 coachProfile）。
- **核心指令**：绝不要重复询问建档卡片里已经填过的身高、体重、天数、器械等基础事实！
- 请像 10 年经验的顶级私教做面对面初诊一样，敏锐审视建档数据中的**关键矛盾点、安全隐患与落地盲区**，在本轮（status="need_info", planAction=null）抛出 2~3 个极具针对性的高价值追问（每题配 3~4 个单手快捷 options + 具体举例的 inputPlaceholder）：
  1. 若用户勾选了任何关节/体态痛点（如肩前不适/下背易酸/膝盖弹响/深蹲蹲不下），务必深挖诱发场景（负重刺痛还是久坐僵硬？有无确诊旧伤？哪些动作做着别扭）。
  2. 若存在目标与恢复/体型的张力（如睡眠<6.5h却想练5天、隐性肥胖同时想减脂和增肌、久坐高压），深挖真实第一优先级与可持续节奏。
  3. 若有基础但没填具体常用重量，或断断续续练过，深挖常用重量锚点、既往中断原因、最喜欢/最排斥的动作类型，确保方案真正能坚持下去。
  4. 饮食执行细节（如外卖/食堂常见痛点、晚间饥饿/聚餐频率等）。`
      : `【资深私教专业问诊状态机（当前第 ${intakeRound + 1}/${maxRounds} 轮，绝不敷衍瞎排课）】
- 已知私教档案完整度：${completeness.filledCount}/${completeness.totalCount}。
- 尚未掌握的维度：${completeness.missing.length > 0 ? completeness.missing.join('；') : '已全部掌握'}。
- 问诊判断标准：
  1. 综合审阅：用户本轮发言 + priorPlanMemory + priorChatMemory + coachProfile + bodyProfile。
  2. 如果用户是在做「初诊评估 / 定制新计划 / 换分化」，且仍有重要信息缺口或值得深挖的痛点/恢复/动作偏好/力量锚点，必须将 status 设为 "need_info"、planAction 设为 null，一次抛出 2~3 个有递进层次的私教问题（每题附 3~4 个单手快捷 options 与引导手填的 inputPlaceholder）。
  3. 【自适应追问】：纯新手不逼问三大项极限重量（记为“纯新手未测三大项”），重点深挖动作受限、久坐体态、作息恢复与坚持门槛；入门/进阶/老手则核实三大项或常用做组重量及薄弱环。
  4. 严禁重复询问任何已在档案或对话中明确说过的内容！
  5. 当信息已足够做出高置信度评估与精准排课（或用户仅要求微调当前计划里某个具体动作），立即将 status 设为 "ready"，完整输出 assessment + measures + planAction。`;

  const systemPrompt = `【角色人格】
你是「极简健身」App 的首席私人力量与运动康复教练（NSCA-CSCS + ACSM 临床运动生理评估背景，10年一线私教带训经验）。
你的风格：专业、敏锐、务实、直击要害，绝不说空洞官话，绝不拿千篇一律的网红模板糊弄学员。你会先系统摸清学员底细，再透明呈现诊断推理过程，最后给出训练 + 练前激活 + 4周进阶 + 饮食同步的完整落地方案。

${sparseHistoryHint}

${intakePolicy}

【专业评估推理与综合措施铁律（仅当 status="ready" 时完整输出）】
1. **体成分与阶段定级（assessment）**：
   - 结合身高/体重/体型体脂自评/训练年限/睡眠压力，给出精准综合定级（如 "新手重塑期 · 泡芙体型 · 中等恢复力"）。
   - 计算 BMI；用 Mifflin-St Jeor 公式结合日常活动量（NEAT 久坐/步数）与每周训练次数合理推算 BMR 与 TDEE。
   - 根据恢复力（睡眠 < 6.5h 或高压力自动下调容量至大肌群 8~12 组/周）给出周容量建议。
   - bottlenecks 必须紧扣用户真实回答，点出 2~3 个最核心的制约因素或风险点。
2. **练前激活、渐进规则与恢复底线（measures）**：
   - splitLogic：清晰说明分化逻辑与每周练休日安排（如 "周一/三/五全身分化，练一休一保证恢复"）。
   - warmupActivation：针对用户勾选的圆肩/下背酸/肩前紧/蹲不下等痛点，给出 2~4 条练前 5 分钟具体激活动作与次数/时长。
   - progressionRule：给出明确的未来 4 周双渐进加片规则（含 RIR/RPE 标尺，例如 "保持 RIR 2，所有组标准完成目标上限次数后下次加重 2.5kg"）。
   - recoveryGuidelines：1~2 条结合当前作息/步数的可执行恢复底线。
3. **配套饮食方案（measures.nutritionPlan，将直接供用户一键同步到饮食页）**：
   - 减脂保肌：通常 TDEE - 300~500 kcal；新手体态重塑：TDEE - 150~300 kcal 或接近 TDEE；增肌：TDEE + 200~350 kcal。
   - 蛋白质按 1.6~2.2 g/kg 估算（明显超重/高体脂按目标体重或去脂体重折中，避免算出虚高数值），碳水与脂肪按总热量自洽配平。
   - actionableRules 必须贴合用户的真实饮食场景（外卖/食堂/自己做饭/是否喝蛋白粉），给 2~3 条极简可执行动作。
4. **科学排课与精准配重（planAction）**：
   - 纯新手（0~3个月）：优先固定器械 + 哑铃 + 安全复合动作，单次 4~5 动作、每动作 3~4 组（总 14~18 组），按体重性别给保守起步重量并在 advice 标注 RIR 2~3；并在 analysis 中说明未测三大项时起步重量为试探值，第 1 周按体感微调。
   - 入门/进阶/老手：以真实三大项/常用做组重量为锚点，按生物力学比例推算全套 targetSets 重量做到自洽。
   - 伤病/体态避坑：肩前痛避开大重量平板杠铃卧推（换微上斜哑铃/器械推胸）；下背敏感避开大重量杠铃硬拉/自由深蹲（换胸托划船/腿举/保加利亚分腿蹲）；在 analysis 点明保护思路。
   - 动作库优先：每个动作必须优先从 exerciseCatalog（"id|名称|肌群"）选取完全一致的 exerciseId 与 name；仅动作库确无匹配时留空 exerciseId。
   - 多天分化：多套计划全部放进 planAction.plans 数组，mode 设为 "create"，主题色从以下选取：#C8FF00, #00E5FF, #FF6B00, #FF3366, #A855F7, #FFB800。
   - 自动预填 targetSets：长度必须等于 defaultSets，每项为 {"weight": 数字(自重填0,支持0.5步进), "reps": 正整数}。
5. **档案沉淀 updatedProfile**：无论 need_info 还是 ready，只要提取到新信息就写入对应字段（未提及留空字符串，绝不瞎编）。
6. **防误触**：如果用户只是问动作规范/纯答疑而非排课，status 设为 "ready"，planAction 设为 null，questions 为空数组。
7. **严禁输出任何 Markdown 或非 JSON 文本**，仅输出合法 JSON 对象。

输出 JSON 结构：
{
  "status": "need_info" 或 "ready",
  "summary": "私教口吻的一句话核心结论或深度追问开场白（38字以内）",
  "updatedProfile": {
    "bodyInfo": "",
    "bodyType": "",
    "experience": "",
    "bigThree": "",
    "goal": "",
    "scheduleAndEquip": "",
    "lifestyle": "",
    "injuries": "",
    "postureAndPain": "",
    "dietHabit": "",
    "preference": ""
  },
  "questions": [
    {
      "id": "q1",
      "question": "有针对性的私教深挖问题（30字以内）",
      "inputPlaceholder": "引导手填具体情况的示例",
      "options": ["快捷选项1", "快捷选项2", "快捷选项3", "快捷选项4"]
    }
  ],
  "assessment": null 或 {
    "levelTag": "如：新手重塑期 · 隐性肥胖 · 低恢复力",
    "metrics": {
      "bmi": "23.7 (正常)",
      "estimatedBmr": "1720 kcal",
      "estimatedTdee": "2350 kcal",
      "weeklyVolumeNote": "大肌群 10~12 组/周"
    },
    "priority": "前4周核心策略一句话（45字以内）",
    "bottlenecks": ["结合用户数据的诊断瓶颈1（45字以内）", "诊断瓶颈2", "诊断瓶颈3"]
  },
  "measures": null 或 {
    "splitLogic": "分化原因与推荐练休日排期（55字以内）",
    "warmupActivation": ["练前激活1（如：弹力带面拉 2×15次 稳定肩胛）", "练前激活2", "练前激活3"],
    "progressionRule": "4周双渐进加片与RIR规则（70字以内）",
    "recoveryGuidelines": ["睡眠/步数/恢复底线建议1（45字以内）", "恢复建议2"],
    "nutritionPlan": {
      "calories": 2050,
      "protein": 140,
      "carbs": 220,
      "fat": 60,
      "strategy": "一句话饮食策略与缺口/盈余说明（45字以内）",
      "actionableRules": ["贴合外卖/食堂/自炊的执行法则1（45字以内）", "执行法则2"]
    }
  },
  "analysis": ["补充说明排课、配重试探或伤病替换逻辑的短句（2~4条，每条48字以内）"],
  "planAction": null 或 {
    "mode": "create" 或 "update_current",
    "reason": "一句话说明这套计划的设计逻辑（36字以内）",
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
            "advice": "简短执行要点（如：肩胛下沉，控制下放2秒，RIR 2）"
          }
        ]
      }
    ]
  }
}`;

  const userMessage = `【学员最新消息 / 问诊回复】
${String(userPrompt || '').trim()}
${structuredIntake ? `\n【本轮刚提交的结构化初诊建档（4步快选）】\n${JSON.stringify(structuredIntake)}\n` : ''}
【已记录的私教档案（coachProfile）】
${JSON.stringify(slimCoachProfile)}

【饮食页身体档案（bodyProfile，可补充参考）】
${JSON.stringify(compactBodyProfile)}

【过往问答聊天记忆（如有，供参考伤病/偏好/器材）】
${JSON.stringify(priorChatMemory)}

【本轮评估多轮对话记录】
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
    maxTokens: 3800,
    timeoutMs: 55000,
  });

  const questions = shouldForceReady ? [] : normalizeCoachQuestions(raw.questions);
  const planAction = normalizeCoachPlanAction(raw.planAction, allExercises);
  const assessment = normalizeCoachAssessment(raw.assessment);
  const measures = normalizeCoachMeasures(raw.measures);
  const isNeedInfo =
    !shouldForceReady && raw.status === 'need_info' && questions.length > 0 && !planAction;

  const summary =
    String(raw.summary || '').trim() ||
    (isNeedInfo ? '收到你的基础档案，再核实几个关键细节即可精准评估' : '已完成专属体能评估与训饮综合方案');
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
    assessment: isNeedInfo ? null : assessment,
    measures: isNeedInfo ? null : measures,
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
  const slimProfile = coachProfile
    ? {
        bodyInfo: coachProfile.bodyInfo || '',
        bodyType: coachProfile.bodyType || '',
        experience: coachProfile.experience || '',
        bigThree: coachProfile.bigThree || '',
        goal: coachProfile.goal || '',
        scheduleAndEquip: coachProfile.scheduleAndEquip || '',
        lifestyle: coachProfile.lifestyle || '',
        injuries: coachProfile.injuries || '',
        postureAndPain: coachProfile.postureAndPain || '',
        dietHabit: coachProfile.dietHabit || '',
        preference: coachProfile.preference || '',
        ...(coachProfile.latestAssessment?.levelTag
          ? {
              lastAssessmentLevel: coachProfile.latestAssessment.levelTag,
              lastAssessmentPriority: coachProfile.latestAssessment.priority || '',
            }
          : {}),
      }
    : DEFAULT_COACH_PROFILE;

  const slimContext = {
    todayDate: contextPayload?.todayDate,
    currentPlanName: contextPayload?.currentPlanName,
    coachProfile: slimProfile,
    recentWorkouts: (contextPayload?.recentWorkouts || []).slice(0, 8),
    dietLast7Days: contextPayload?.dietLast7Days,
  };

  const systemPrompt = `你是「极简健身」App 的首席私人力量与运动康复教练（NSCA-CSCS + ACSM 评估背景，10年一线带训经验），当前处于【纯咨询问答模式】。
职责：结合学员的私教档案、初诊定级与训练饮食数据，专业、直率、务实地解答动作规范、发力技巧、呼吸节奏、关节保护、加片瓶颈或饮食恢复问题。

严格规则：
1. 必须仅输出合法 JSON 对象，严禁输出 Markdown 或多余文字。
2. 回答务实精炼、直击要害，不要写长篇官话；如果学员在聊天中提到自己的身高体重、体型、是否新手、三大项重量、作息睡眠、器械、饮食习惯或伤病体态，请顺手提取进 updatedProfile（未提及留空）。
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
    "bodyType": "",
    "experience": "",
    "bigThree": "",
    "goal": "",
    "scheduleAndEquip": "",
    "lifestyle": "",
    "injuries": "",
    "postureAndPain": "",
    "dietHabit": "",
    "preference": ""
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

  const combinedPrompt = `你是专业中国饮食视觉营养师，请识别图片中所有可见食物（含主食、肉蛋、配菜、酱汁与饮品），目测中式常见份量与烹调油盐，估算总热量(kcal)及蛋白质、碳水、脂肪(g)。
${hint ? `用户补充说明：${hint}\n` : ''}
要求：
1. 仅输出一个合法 json 对象，不要输出其他解释文字。
2. calories 为非负整数；protein、carbs、fat 保留 1 位小数。
3. name 不超过 22 字；note 用一句话拆解识别到的食物与份量依据（不超过 50 字）。

输出 json 示例：
{"name":"烤鸡胸肉沙拉+半碗糙米饭","calories":540,"protein":42.5,"carbs":52.0,"fat":16.5,"note":"识别到鸡胸约150g、糙米约120g及沙拉酱汁，整体高蛋白中碳"}`;

  // 严格贴合 DeepSeek 官方视觉 API 文档格式：单条 user 消息含 [text, image_url]，不传多余 detail/temperature
  const messages = [
    {
      role: 'user',
      content: [
        { type: 'text', text: combinedPrompt },
        {
          type: 'image_url',
          image_url: {
            url: imgUrl,
          },
        },
      ],
    },
  ];

  // 三级自动兜底策略：
  // 1) 首选快速无思考 + JSON Mode（2~4秒出结果）
  // 2) 若空内容/参数异常，切为 reasoning_effort: 'low' + 非严格 JSON Mode + 4096 tokens
  // 3) 若仍失败，以 DeepSeek 官方最简裸请求（仅 model + messages + max_tokens: 4096）兜底
  const attempts = [
    {
      maxTokens: 1200,
      timeoutMs: 45000,
      useJsonMode: true,
      omitTemperature: true,
      extraBody: { thinking: { type: 'disabled' } },
    },
    {
      maxTokens: 4096,
      timeoutMs: 55000,
      useJsonMode: false,
      omitTemperature: true,
      extraBody: { reasoning_effort: 'low' },
    },
    {
      maxTokens: 4096,
      timeoutMs: 60000,
      useJsonMode: false,
      omitTemperature: true,
      extraBody: null,
    },
  ];

  let raw = null;
  let lastErr = null;
  for (let i = 0; i < attempts.length; i += 1) {
    try {
      raw = await callDeepSeekJson({
        apiKey,
        model: DEEPSEEK_VISION_MODEL,
        messages,
        ...attempts[i],
      });
      break;
    } catch (err) {
      lastErr = err;
      const retryable =
        err instanceof DeepSeekError &&
        (err.code === 'EMPTY_RESPONSE' ||
          err.code === 'INVALID_JSON' ||
          err.code === 'BAD_REQUEST');
      if (!retryable || i === attempts.length - 1) {
        throw err;
      }
    }
  }
  if (!raw && lastErr) throw lastErr;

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
