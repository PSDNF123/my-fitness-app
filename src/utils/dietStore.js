const DIET_HISTORY_KEY = 'ironlog_diet_history_v1';
const DIET_TARGETS_KEY = 'ironlog_diet_targets_v1';
const RECENT_FOODS_KEY = 'ironlog_recent_foods_v1';

export const DEFAULT_DIET_TARGETS = {
  calories: 2000,
  protein: 130,
};

export const MEAL_TYPES = [
  { id: 'breakfast', label: '早餐', accent: '#FFB800' },
  { id: 'lunch', label: '午餐', accent: '#C8FF00' },
  { id: 'dinner', label: '晚餐', accent: '#00E5FF' },
  { id: 'snack', label: '加餐/补剂', accent: '#A855F7' },
];

export function loadDietHistory() {
  try {
    const raw = window.localStorage.getItem(DIET_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch (err) {
    console.warn('Failed to load dietHistory:', err);
    return {};
  }
}

export function saveDietHistory(history) {
  try {
    window.localStorage.setItem(DIET_HISTORY_KEY, JSON.stringify(history));
  } catch (err) {
    console.warn('Failed to save dietHistory:', err);
  }
}

export function loadDietTargets() {
  try {
    const raw = window.localStorage.getItem(DIET_TARGETS_KEY);
    if (!raw) return { ...DEFAULT_DIET_TARGETS };
    const parsed = JSON.parse(raw);
    const calories = Number(parsed?.calories);
    const protein = Number(parsed?.protein);
    return {
      calories: calories >= 500 && calories <= 10000 ? Math.round(calories) : DEFAULT_DIET_TARGETS.calories,
      protein: protein >= 20 && protein <= 500 ? Math.round(protein) : DEFAULT_DIET_TARGETS.protein,
    };
  } catch (err) {
    console.warn('Failed to load dietTargets:', err);
    return { ...DEFAULT_DIET_TARGETS };
  }
}

export function saveDietTargets(targets) {
  try {
    window.localStorage.setItem(DIET_TARGETS_KEY, JSON.stringify(targets));
  } catch (err) {
    console.warn('Failed to save dietTargets:', err);
  }
}

export function loadRecentFoods() {
  try {
    const raw = window.localStorage.getItem(RECENT_FOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id) => typeof id === 'string').slice(0, 6);
  } catch (err) {
    console.warn('Failed to load recentFoods:', err);
    return [];
  }
}

export function saveRecentFoods(recentIds) {
  try {
    window.localStorage.setItem(RECENT_FOODS_KEY, JSON.stringify(recentIds.slice(0, 6)));
  } catch (err) {
    console.warn('Failed to save recentFoods:', err);
  }
}

export function pushRecentFoodId(prevIds, foodId) {
  if (!foodId) return prevIds;
  const filtered = prevIds.filter((id) => id !== foodId);
  return [foodId, ...filtered].slice(0, 6);
}

export function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function formatDietDateLabel(dateKey, todayDate) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const md = `${m}月${d}日`;

  if (dateKey === todayDate) return `今天 · ${md}`;
  if (dateKey === shiftDateKey(todayDate, -1)) return `昨天 · ${md}`;
  if (dateKey === shiftDateKey(todayDate, -2)) return `前天 · ${md}`;
  return `${md} ${weekdays[dt.getDay()]}`;
}
