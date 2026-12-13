import { EXERCISE_LIBRARY, MUSCLE_GROUPS } from '../data/exercises';

const CUSTOM_EXERCISES_KEY = 'ironlog_custom_exercises_v1';
const EXERCISE_NOTES_KEY = 'ironlog_exercise_notes_v1';

export const EQUIPMENT_OPTIONS = ['杠铃', '哑铃', '固定器械', '龙门架', '自重', '其他'];

export function createCustomExerciseId() {
  return `custom_${Date.now()}`;
}

export function loadCustomExercises() {
  try {
    const raw = window.localStorage.getItem(CUSTOM_EXERCISES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((ex) => ex && typeof ex === 'object' && typeof ex.name === 'string' && ex.name.trim())
      .map((ex) => ({
        id: typeof ex.id === 'string' && ex.id ? ex.id : createCustomExerciseId(),
        name: ex.name.trim(),
        muscleGroup: MUSCLE_GROUPS.includes(ex.muscleGroup) ? ex.muscleGroup : '胸',
        equipment: EQUIPMENT_OPTIONS.includes(ex.equipment) ? ex.equipment : '其他',
        isCustom: true,
      }));
  } catch (err) {
    console.warn('Failed to parse customExercises:', err);
    return [];
  }
}

export function saveCustomExercises(customExercises) {
  try {
    window.localStorage.setItem(CUSTOM_EXERCISES_KEY, JSON.stringify(customExercises));
  } catch (err) {
    console.warn('Failed to save customExercises:', err);
  }
}

export function loadExerciseNotes() {
  try {
    const raw = window.localStorage.getItem(EXERCISE_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch (err) {
    console.warn('Failed to parse exerciseNotes:', err);
    return {};
  }
}

export function saveExerciseNotes(notes) {
  try {
    window.localStorage.setItem(EXERCISE_NOTES_KEY, JSON.stringify(notes));
  } catch (err) {
    console.warn('Failed to save exerciseNotes:', err);
  }
}

/**
 * 统一合并预设动作库与用户自定义专属动作（自定义动作排在前面方便快速找到）
 */
export function mergeAllExercises(customExercises = []) {
  return [...customExercises, ...EXERCISE_LIBRARY];
}

/**
 * 在合并后的完整动作库中查找目标动作（优先按 exerciseId/id，其次按 name）
 */
export function findExerciseInAll(target, allExercises = EXERCISE_LIBRARY) {
  if (!target) return null;
  const id = target.exerciseId || target.id;
  if (id) {
    const byId = allExercises.find((ex) => ex.id === id);
    if (byId) return byId;
  }
  const name = String(target.name || '').trim();
  if (name) {
    const byName = allExercises.find((ex) => ex.name === name);
    if (byName) return byName;
  }
  return null;
}

/**
 * 获取动作用于存取 exerciseNotes 的稳定键值
 */
export function getExerciseNoteKey(target, allExercises = EXERCISE_LIBRARY) {
  if (!target) return '';
  const matched = findExerciseInAll(target, allExercises);
  if (matched?.id) return matched.id;
  if (target.exerciseId) return String(target.exerciseId);
  if (target.id && (String(target.id).startsWith('custom_') || !String(target.id).startsWith('today-ex'))) {
    return String(target.id);
  }
  const name = String(target.name || '').trim();
  return name ? `name_${name}` : '';
}

/**
 * 获取目标动作所属肌群（支持预设动作与自定义动作）
 */
export function getMuscleGroupFromAll(target, allExercises = EXERCISE_LIBRARY) {
  const matched = findExerciseInAll(target, allExercises);
  if (matched?.muscleGroup) return matched.muscleGroup;
  if (target?.muscleGroup && MUSCLE_GROUPS.includes(target.muscleGroup)) {
    return target.muscleGroup;
  }
  return '全部';
}
