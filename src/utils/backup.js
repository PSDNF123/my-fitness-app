import { DEFAULT_DIET_TARGETS } from './dietStore';

export const BACKUP_SCHEMA_VERSION = 1;

/**
 * 构造全量离线备份载荷（白名单模式）
 * 安全约束：严禁将任何 API Key（固定键 MY_FITNESS_DS_API_KEY）纳入导出 JSON，导入恢复时也绝不触碰该键
 */
export function buildBackupPayload({
  workoutPlans,
  workoutHistory,
  customExercises,
  exerciseNotes,
  dietHistory,
  dietTargets,
  recentFoods,
}) {
  return {
    app: 'IronLogFitness',
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      workoutPlans,
      workoutHistory,
      customExercises,
      exerciseNotes,
      dietHistory,
      dietTargets,
      recentFoods,
    },
  };
}

export function getBackupFilename(todayDate) {
  const compact = String(todayDate || '').replace(/-/g, '') || 'backup';
  return `MyFitness_${compact}.json`;
}

export function downloadBackupFile(jsonString, filename) {
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback below for WebView restrictions
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * 校验导入的 JSON 文本是否合法并包含核心字段
 * 成功返回 { ok: true, data, summary, exportedAt }，失败返回 { ok: false, error }
 */
export function parseAndValidateBackup(rawText) {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: '备份内容为空，请选择文件或粘贴 JSON 文本。' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch {
    return { ok: false, error: 'JSON 格式不合法，请检查是否完整复制或文件是否损坏。' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '备份文件根节点必须是 JSON 对象。' };
  }

  // 兼容带 data 包装层与扁平结构
  const body =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? parsed.data
      : parsed;

  const expectedKeys = [
    'workoutPlans',
    'workoutHistory',
    'customExercises',
    'exerciseNotes',
    'dietHistory',
    'dietTargets',
    'recentFoods',
  ];

  const hasAnyKey = expectedKeys.some((k) => Object.prototype.hasOwnProperty.call(body, k));
  if (!hasAnyKey) {
    return {
      ok: false,
      error: '未检测到有效的健身记录字段（需包含 workoutPlans / workoutHistory / dietHistory 等）。',
    };
  }

  if (body.workoutPlans !== undefined && (!Array.isArray(body.workoutPlans) || body.workoutPlans.length === 0)) {
    return { ok: false, error: '字段 workoutPlans 格式异常（必须为非空数组）。' };
  }
  if (body.workoutHistory !== undefined && (typeof body.workoutHistory !== 'object' || Array.isArray(body.workoutHistory))) {
    return { ok: false, error: '字段 workoutHistory 格式异常（必须为按日期存储的对象）。' };
  }
  if (body.customExercises !== undefined && !Array.isArray(body.customExercises)) {
    return { ok: false, error: '字段 customExercises 格式异常（必须为数组）。' };
  }
  if (body.exerciseNotes !== undefined && (typeof body.exerciseNotes !== 'object' || Array.isArray(body.exerciseNotes))) {
    return { ok: false, error: '字段 exerciseNotes 格式异常（必须为对象）。' };
  }
  if (body.dietHistory !== undefined && (typeof body.dietHistory !== 'object' || Array.isArray(body.dietHistory))) {
    return { ok: false, error: '字段 dietHistory 格式异常（必须为按日期存储的对象）。' };
  }
  if (body.recentFoods !== undefined && !Array.isArray(body.recentFoods)) {
    return { ok: false, error: '字段 recentFoods 格式异常（必须为数组）。' };
  }

  const normalizedData = {
    workoutPlans: body.workoutPlans,
    workoutHistory: body.workoutHistory || {},
    customExercises: body.customExercises || [],
    exerciseNotes: body.exerciseNotes || {},
    dietHistory: body.dietHistory || {},
    dietTargets:
      body.dietTargets && typeof body.dietTargets === 'object'
        ? {
            calories: Number(body.dietTargets.calories) || DEFAULT_DIET_TARGETS.calories,
            protein: Number(body.dietTargets.protein) || DEFAULT_DIET_TARGETS.protein,
          }
        : { ...DEFAULT_DIET_TARGETS },
    recentFoods: Array.isArray(body.recentFoods) ? body.recentFoods.slice(0, 6) : [],
  };

  const planCount = Array.isArray(normalizedData.workoutPlans)
    ? normalizedData.workoutPlans.length
    : 0;
  const workoutDays = Object.keys(normalizedData.workoutHistory).length;
  const dietDays = Object.keys(normalizedData.dietHistory).length;
  const customExCount = normalizedData.customExercises.length;

  return {
    ok: true,
    exportedAt: parsed.exportedAt || null,
    data: normalizedData,
    summary: {
      planCount,
      workoutDays,
      dietDays,
      customExCount,
    },
  };
}
