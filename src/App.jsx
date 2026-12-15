import { KeyRound } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AiCoachModal from './components/AiCoachModal';
import AiDietModal from './components/AiDietModal';
import BottomNav from './components/BottomNav';
import CustomExerciseModal from './components/CustomExerciseModal';
import DietView from './components/DietView';
import ExerciseLibraryView from './components/ExerciseLibraryView';
import ExercisePickerModal from './components/ExercisePickerModal';
import ExerciseTutorialModal from './components/ExerciseTutorialModal';
import FoodPickerModal from './components/FoodPickerModal';
import PlanManagerModal from './components/PlanManagerModal';
import ProfileView from './components/ProfileView';
import RestTimerBar from './components/RestTimerBar';
import Toast from './components/Toast';
import TrainingView, { REST_PRESETS } from './components/TrainingView';
import UpdateModal from './components/UpdateModal';
import {
  loadCoachProfile,
  loadDeepSeekApiKey,
  mergeCoachProfile,
  saveCoachProfile,
  saveDeepSeekApiKey,
  shouldShowCoachOnboardingBanner,
} from './utils/deepseek';
import {
  loadDietHistory,
  loadDietTargets,
  loadRecentFoods,
  MEAL_TYPES,
  pushRecentFoodId,
  saveDietHistory,
  saveDietTargets,
  saveRecentFoods,
} from './utils/dietStore';
import {
  createCustomExerciseId,
  findExerciseInAll,
  getExerciseNoteKey,
  getMuscleGroupFromAll,
  loadCustomExercises,
  loadExerciseNotes,
  mergeAllExercises,
  saveCustomExercises,
  saveExerciseNotes,
} from './utils/exerciseStore';
import {
  buildTodayHistoryEntry,
  loadWorkoutHistory,
  saveWorkoutHistory,
} from './utils/history';
import { notifyRestFinished } from './utils/sound';
import {
  createTodayWorkoutFromPlan,
  generateId,
  getTodayDateKey,
  isWorkoutDivergedFromPlan,
  loadSessionState,
  loadWorkoutPlans,
  saveSessionState,
  saveWorkoutPlans,
} from './utils/storage';
import { checkForAppUpdate, skipUpdateVersion } from './utils/updater';

export default function App() {
  const todayDate = getTodayDateKey();

  const [workoutPlans, setWorkoutPlans] = useState(() => loadWorkoutPlans());
  const [session, setSession] = useState(() => loadSessionState(workoutPlans));
  const [workoutHistory, setWorkoutHistory] = useState(() =>
    loadWorkoutHistory(todayDate)
  );
  const [customExercises, setCustomExercises] = useState(() => loadCustomExercises());
  const [exerciseNotes, setExerciseNotes] = useState(() => loadExerciseNotes());

  // 饮食模块独立状态（按日期存储饮食记录、每日目标与最近常吃食物）
  const [dietHistory, setDietHistory] = useState(() => loadDietHistory());
  const [dietTargets, setDietTargets] = useState(() => loadDietTargets());
  const [recentFoods, setRecentFoods] = useState(() => loadRecentFoods());
  const [selectedDietDate, setSelectedDietDate] = useState(() => todayDate);
  const [foodPickerState, setFoodPickerState] = useState({
    isOpen: false,
    mealType: 'lunch',
  });

  // 合并预设动作库与用户自定义专属动作
  const allExercises = useMemo(
    () => mergeAllExercises(customExercises),
    [customExercises]
  );

  // DeepSeek API Key 独立存储（固定键 MY_FITNESS_DS_API_KEY，严禁写入备份 JSON）
  const [deepseekApiKey, setDeepseekApiKey] = useState(() => loadDeepSeekApiKey());
  const [coachProfile, setCoachProfile] = useState(() => loadCoachProfile());
  const [aiCoachState, setAiCoachState] = useState({
    isOpen: false,
    initialMode: 'chat', // 'chat' | 'plan'
    startWizard: false,
  });
  const [aiDietState, setAiDietState] = useState({
    isOpen: false,
    mode: 'meal', // 'meal' | 'target'
  });
  const [aiKeyPromptOpen, setAiKeyPromptOpen] = useState(false);
  const [focusApiKeySignal, setFocusApiKeySignal] = useState(0);

  // 零后端自动更新状态（基于 GitHub Releases）
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusMsg, setUpdateStatusMsg] = useState(null);

  const [isPlanManagerOpen, setIsPlanManagerOpen] = useState(false);
  const [tutorialExercise, setTutorialExercise] = useState(null);
  const [customModalState, setCustomModalState] = useState({
    isOpen: false,
    editingExercise: null,
    defaultMuscleGroup: '胸',
  });
  const [trainingPicker, setTrainingPicker] = useState({
    isOpen: false,
    mode: 'add',
    targetExercise: null,
    defaultMuscleGroup: '全部',
  });
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const notifiedFinishedRef = useRef(false);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 安卓原生端启动 2 秒后自动静默检查 GitHub Releases 新版本（6 小时节流）
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await checkForAppUpdate({ force: false });
        if (cancelled || res?.skippedByCooldown) return;
        if (res?.hasUpdate) {
          setUpdateInfo(res);
          if (!res.isSkipped) {
            setUpdateModalOpen(true);
          }
        }
      } catch {
        // 静默检查失败不打扰用户正常使用
      }
    }, 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const handleManualCheckUpdate = useCallback(async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    setUpdateStatusMsg(null);
    try {
      const res = await checkForAppUpdate({ force: true });
      if (res?.hasUpdate) {
        setUpdateInfo(res);
        setUpdateStatusMsg({
          type: 'update',
          text: `发现新版本 v${res.latestVersion}，点击上方按钮或弹窗即可拉取下载。`,
        });
        setUpdateModalOpen(true);
      } else if (res?.noReleaseYet) {
        setUpdateStatusMsg({
          type: 'ok',
          text: `当前版本 v${res.currentVersion}，云端尚未发布新 Release。`,
        });
      } else {
        setUpdateStatusMsg({
          type: 'ok',
          text: `当前已是最新版本（v${res.currentVersion}）。`,
        });
      }
    } catch (err) {
      setUpdateStatusMsg({
        type: 'error',
        text: err?.message || '检查更新失败，请稍后重试。',
      });
    } finally {
      setCheckingUpdate(false);
    }
  }, [checkingUpdate]);

  const handleSkipUpdateVersion = useCallback(
    (tagName) => {
      if (tagName) skipUpdateVersion(tagName);
      setUpdateModalOpen(false);
      showToast('已忽略该版本提醒，后续有更新会再提示你', 'info');
    },
    [showToast]
  );

  useEffect(() => {
    saveWorkoutPlans(workoutPlans);
  }, [workoutPlans]);

  useEffect(() => {
    saveSessionState(session);
  }, [session]);

  useEffect(() => {
    saveWorkoutHistory(workoutHistory);
  }, [workoutHistory]);

  useEffect(() => {
    saveCustomExercises(customExercises);
  }, [customExercises]);

  useEffect(() => {
    saveExerciseNotes(exerciseNotes);
  }, [exerciseNotes]);

  useEffect(() => {
    saveDietHistory(dietHistory);
  }, [dietHistory]);

  useEffect(() => {
    saveDietTargets(dietTargets);
  }, [dietTargets]);

  useEffect(() => {
    saveRecentFoods(recentFoods);
  }, [recentFoods]);

  // 每日打卡实时同步到 workoutHistory[todayDate]
  useEffect(() => {
    const todayEntry = buildTodayHistoryEntry(session.todayWorkouts, todayDate);
    setWorkoutHistory((prev) => {
      const next = { ...prev };
      if (todayEntry.exercises.length > 0) {
        next[todayDate] = todayEntry;
      } else {
        delete next[todayDate];
      }
      return next;
    });
  }, [session.todayWorkouts, todayDate]);

  const activePlan = useMemo(
    () => workoutPlans.find((p) => p.id === session.activePlanId) || workoutPlans[0],
    [workoutPlans, session.activePlanId]
  );

  const activeTodayWorkout = useMemo(() => {
    if (!activePlan) return null;
    return session.todayWorkouts[activePlan.id] || createTodayWorkoutFromPlan(activePlan);
  }, [activePlan, session.todayWorkouts]);

  const hasTemplateDiff = useMemo(
    () => isWorkoutDivergedFromPlan(activeTodayWorkout, activePlan),
    [activeTodayWorkout, activePlan]
  );

  // 组间休息倒计时精确驱动
  useEffect(() => {
    const rt = session.restTimer;
    if (!rt || !rt.active || rt.paused) return;

    if (rt.remainingSeconds <= 0) {
      if (!notifiedFinishedRef.current) {
        notifiedFinishedRef.current = true;
        notifyRestFinished();
      }
      const autoDismiss = setTimeout(() => {
        setSession((prev) => {
          if (!prev.restTimer || prev.restTimer.remainingSeconds > 0) return prev;
          return { ...prev, restTimer: null };
        });
      }, 6000);
      return () => clearTimeout(autoDismiss);
    }

    const interval = setInterval(() => {
      setSession((prev) => {
        const current = prev.restTimer;
        if (!current || !current.active || current.paused) return prev;
        const nextRemaining = Math.max(0, Math.ceil((current.endTime - Date.now()) / 1000));
        if (nextRemaining === current.remainingSeconds) return prev;
        return {
          ...prev,
          restTimer: {
            ...current,
            remainingSeconds: nextRemaining,
          },
        };
      });
    }, 250);

    return () => clearInterval(interval);
  }, [
    session.restTimer?.active,
    session.restTimer?.paused,
    session.restTimer?.endTime,
    session.restTimer?.remainingSeconds <= 0,
  ]);

  const handleChangeTab = (tabId) => {
    setSession((prev) => ({ ...prev, activeTab: tabId }));
  };

  const handleSelectPlan = (planId) => {
    const targetPlan = workoutPlans.find((p) => p.id === planId);
    if (!targetPlan) return;
    setSession((prev) => ({
      ...prev,
      activePlanId: planId,
      todayWorkouts: prev.todayWorkouts[planId]
        ? prev.todayWorkouts
        : {
            ...prev.todayWorkouts,
            [planId]: createTodayWorkoutFromPlan(targetPlan),
          },
    }));
  };

  const handleCycleDefaultRest = () => {
    setSession((prev) => {
      const idx = REST_PRESETS.indexOf(prev.defaultRestSeconds);
      const nextSeconds = REST_PRESETS[(idx + 1) % REST_PRESETS.length];
      return { ...prev, defaultRestSeconds: nextSeconds };
    });
  };

  const updateActiveTodayExercises = (updater) => {
    if (!activePlan) return;
    const planId = activePlan.id;
    setSession((prev) => {
      const baseWorkout =
        prev.todayWorkouts[planId] || createTodayWorkoutFromPlan(activePlan);
      return {
        ...prev,
        todayWorkouts: {
          ...prev.todayWorkouts,
          [planId]: {
            ...baseWorkout,
            exercises: updater(baseWorkout.exercises),
          },
        },
      };
    });
  };

  const handleUpdateSet = (exerciseId, setId, field, value) => {
    if (value !== '' && Number(value) < 0) return;
    updateActiveTodayExercises((exercises) =>
      exercises.map((ex) =>
        ex.id !== exerciseId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, [field]: value } : s)),
            }
      )
    );
  };

  // 空值打卡自动补全 placeholder 历史值 + 触发组间倒计时
  const handleToggleSetComplete = (exercise, setItem, setNumber, lastSetRef) => {
    if (!activePlan) return;
    const willComplete = !setItem.completed;
    notifiedFinishedRef.current = false;
    const planId = activePlan.id;

    setSession((prev) => {
      const baseWorkout =
        prev.todayWorkouts[planId] || createTodayWorkoutFromPlan(activePlan);
      const nextExercises = baseWorkout.exercises.map((ex) => {
        if (ex.id !== exercise.id) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.id !== setItem.id) return s;
            if (!willComplete) {
              return { ...s, completed: false };
            }

            let nextWeight = String(s.weight ?? '');
            let nextReps = String(s.reps ?? '');

            if (lastSetRef) {
              if (nextWeight.trim() === '') {
                nextWeight = lastSetRef.weight === '' ? '0' : String(lastSetRef.weight);
              }
              if (nextReps.trim() === '') {
                nextReps = String(lastSetRef.reps ?? '');
              }
            }

            return {
              ...s,
              weight: nextWeight,
              reps: nextReps,
              completed: true,
            };
          }),
        };
      });

      const duration = prev.defaultRestSeconds || 90;
      const nextTimer = willComplete
        ? {
            active: true,
            exerciseName: exercise.name,
            setNumber,
            totalSeconds: duration,
            remainingSeconds: duration,
            endTime: Date.now() + duration * 1000,
            paused: false,
          }
        : prev.restTimer;

      return {
        ...prev,
        todayWorkouts: {
          ...prev.todayWorkouts,
          [planId]: {
            ...baseWorkout,
            exercises: nextExercises,
          },
        },
        restTimer: nextTimer,
      };
    });
  };

  const handleAddSet = (exerciseId) => {
    updateActiveTodayExercises((exercises) =>
      exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const newSet = {
          id: generateId('set'),
          weight: '',
          reps: '',
          completed: false,
        };
        return { ...ex, sets: [...ex.sets, newSet] };
      })
    );
  };

  const handleRemoveSet = (exerciseId, setId) => {
    updateActiveTodayExercises((exercises) =>
      exercises.map((ex) => {
        if (ex.id !== exerciseId || ex.sets.length <= 1) return ex;
        return {
          ...ex,
          sets: ex.sets.filter((s) => s.id !== setId),
        };
      })
    );
  };

  // === 自定义动作与个人笔记管理 ===

  const handleSaveExerciseNote = useCallback((noteKey, value) => {
    if (!noteKey) return;
    setExerciseNotes((prev) => {
      const next = { ...prev };
      if (String(value || '').trim() === '') {
        delete next[noteKey];
      } else {
        next[noteKey] = value;
      }
      return next;
    });
  }, []);

  const handleOpenCreateCustomExercise = (defaultMuscleGroup = '胸') => {
    setCustomModalState({
      isOpen: true,
      editingExercise: null,
      defaultMuscleGroup,
    });
  };

  const handleOpenEditCustomExercise = (exercise) => {
    setCustomModalState({
      isOpen: true,
      editingExercise: exercise,
      defaultMuscleGroup: exercise.muscleGroup || '胸',
    });
  };

  const handleSubmitCustomExercise = (data, isEdit) => {
    if (isEdit && data.id) {
      const updated = {
        id: data.id,
        name: data.name,
        muscleGroup: data.muscleGroup,
        equipment: data.equipment,
        isCustom: true,
      };
      setCustomExercises((prev) =>
        prev.map((ex) => (ex.id === data.id ? updated : ex))
      );
      handleSaveExerciseNote(data.id, data.note);

      // 同步刷新计划模板与今日训练中引用该自定义动作的名称/标签
      setWorkoutPlans((prev) =>
        prev.map((plan) => ({
          ...plan,
          exercises: plan.exercises.map((ex) =>
            ex.exerciseId === data.id
              ? { ...ex, name: data.name, muscle: data.muscleGroup, equipment: data.equipment }
              : ex
          ),
        }))
      );
      setSession((prev) => {
        const nextToday = {};
        Object.entries(prev.todayWorkouts).forEach(([planId, workout]) => {
          nextToday[planId] = {
            ...workout,
            exercises: workout.exercises.map((ex) =>
              ex.exerciseId === data.id
                ? { ...ex, name: data.name, muscle: data.muscleGroup, equipment: data.equipment }
                : ex
            ),
          };
        });
        return { ...prev, todayWorkouts: nextToday };
      });

      if (tutorialExercise?.id === data.id) {
        setTutorialExercise(updated);
      }

      showToast(`已更新专属动作「${data.name}」`);
    } else {
      const newId = createCustomExerciseId();
      const created = {
        id: newId,
        name: data.name,
        muscleGroup: data.muscleGroup,
        equipment: data.equipment,
        isCustom: true,
      };
      setCustomExercises((prev) => [created, ...prev]);
      if (data.note) {
        handleSaveExerciseNote(newId, data.note);
      }
      showToast(`已新增专属动作「${data.name}」`);
    }

    setCustomModalState((prev) => ({ ...prev, isOpen: false, editingExercise: null }));
  };

  const handleDeleteCustomExercise = (exercise) => {
    if (!exercise?.id) return;
    setCustomExercises((prev) => prev.filter((ex) => ex.id !== exercise.id));
    handleSaveExerciseNote(exercise.id, '');
    setTutorialExercise(null);
    showToast(`已删除自定义动作「${exercise.name}」`, 'info');
  };

  // 打开动作详情 / 笔记抽屉（合并库查找，支持预设、自定义与临时兜底动作）
  const handleViewTutorial = (exercise) => {
    const matched = findExerciseInAll(exercise, allExercises);
    setTutorialExercise(
      matched || {
        id: exercise.exerciseId || '',
        name: exercise.name,
        muscleGroup: exercise.muscle || '',
        equipment: exercise.equipment || '',
        steps: [],
      }
    );
  };

  const handleOpenAddExercisePicker = () => {
    setTrainingPicker({
      isOpen: true,
      mode: 'add',
      targetExercise: null,
      defaultMuscleGroup: '全部',
    });
  };

  const handleOpenReplaceExercisePicker = (exercise) => {
    setTrainingPicker({
      isOpen: true,
      mode: 'replace',
      targetExercise: exercise,
      defaultMuscleGroup: getMuscleGroupFromAll(exercise, allExercises),
    });
  };

  const handleTrainingExercisePicked = (picked) => {
    if (!picked || !picked.name) return;

    const libMatch = findExerciseInAll(picked, allExercises);
    const nextMeta = {
      exerciseId: picked.exerciseId || undefined,
      name: picked.name.trim(),
      muscle: picked.subMuscle || libMatch?.subMuscle || picked.muscleGroup || '',
      equipment: picked.equipment || libMatch?.equipment || '',
    };

    if (trainingPicker.mode === 'replace' && trainingPicker.targetExercise) {
      const targetId = trainingPicker.targetExercise.id;
      const keepSetsCount = Math.max(1, trainingPicker.targetExercise.sets?.length || 4);

      updateActiveTodayExercises((exercises) =>
        exercises.map((ex) => {
          if (ex.id !== targetId) return ex;
          return {
            ...ex,
            ...nextMeta,
            sets: Array.from({ length: keepSetsCount }, () => ({
              id: generateId('set'),
              weight: '',
              reps: '',
              completed: false,
            })),
          };
        })
      );
      showToast(`已替换为「${nextMeta.name}」`);
    } else {
      const newExercise = {
        id: generateId('today-ex'),
        templateExerciseId: null,
        ...nextMeta,
        sets: Array.from({ length: 4 }, () => ({
          id: generateId('set'),
          weight: '',
          reps: '',
          completed: false,
        })),
      };
      updateActiveTodayExercises((exercises) => [...exercises, newExercise]);
      showToast(`已添加「${nextMeta.name}」到今日训练`);
    }

    setTrainingPicker((prev) => ({ ...prev, isOpen: false, targetExercise: null }));
  };

  const handleRemoveTodayExercise = (exerciseId) => {
    const target = activeTodayWorkout?.exercises.find((ex) => ex.id === exerciseId);
    updateActiveTodayExercises((exercises) => exercises.filter((ex) => ex.id !== exerciseId));
    if (target) {
      showToast(`已从今日移除「${target.name}」`, 'info');
    }
  };

  const handleSyncTodayToTemplate = () => {
    if (!activePlan || !activeTodayWorkout) return;

    const syncedTemplateExercises = activeTodayWorkout.exercises.map((ex) => ({
      id: ex.templateExerciseId || generateId('tpl-ex'),
      name: ex.name.trim(),
      defaultSets: Math.max(1, ex.sets.length),
      ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
      ...(ex.muscle ? { muscle: ex.muscle } : {}),
      ...(ex.equipment ? { equipment: ex.equipment } : {}),
    }));

    setWorkoutPlans((prev) =>
      prev.map((plan) =>
        plan.id === activePlan.id
          ? { ...plan, exercises: syncedTemplateExercises }
          : plan
      )
    );

    setSession((prev) => {
      const currentWorkout = prev.todayWorkouts[activePlan.id];
      if (!currentWorkout) return prev;
      return {
        ...prev,
        todayWorkouts: {
          ...prev.todayWorkouts,
          [activePlan.id]: {
            ...currentWorkout,
            exercises: currentWorkout.exercises.map((ex, idx) => ({
              ...ex,
              templateExerciseId: syncedTemplateExercises[idx]?.id || ex.templateExerciseId,
            })),
          },
        },
      };
    });

    showToast(`已将当前调整同步至「${activePlan.name}」模板`);
  };

  const handleResetPlanProgress = (planId) => {
    setSession((prev) => {
      const targetWorkout = prev.todayWorkouts[planId];
      if (!targetWorkout) return prev;
      return {
        ...prev,
        todayWorkouts: {
          ...prev.todayWorkouts,
          [planId]: {
            ...targetWorkout,
            exercises: targetWorkout.exercises.map((ex) => ({
              ...ex,
              sets: ex.sets.map((s) => ({
                ...s,
                weight: '',
                reps: '',
                completed: false,
              })),
            })),
          },
        },
        restTimer: null,
      };
    });
    showToast('已重置今日打卡记录');
  };

  // === DeepSeek AI 教练与 Key 配置操作 ===

  const handleSaveDeepSeekApiKey = useCallback((nextKey) => {
    const saved = saveDeepSeekApiKey(nextKey);
    setDeepseekApiKey(saved);
  }, []);

  const handleGoConfigureKey = useCallback(() => {
    setAiKeyPromptOpen(false);
    setAiCoachState((prev) => ({ ...prev, isOpen: false }));
    setAiDietState((prev) => ({ ...prev, isOpen: false }));
    setFoodPickerState((prev) => ({ ...prev, isOpen: false }));
    setSession((prev) => ({ ...prev, activeTab: 'profile' }));
    setFocusApiKeySignal((n) => n + 1);
  }, []);

  const handleOpenAiCoachGuarded = useCallback(() => {
    if (!String(deepseekApiKey || '').trim()) {
      setAiKeyPromptOpen(true);
      return;
    }
    setAiCoachState({ isOpen: true, initialMode: 'chat', startWizard: false });
  }, [deepseekApiKey]);

  const handleStartCoachOnboarding = useCallback(() => {
    setAiCoachState({ isOpen: true, initialMode: 'plan', startWizard: true });
  }, []);

  const handleDismissCoachOnboarding = useCallback(() => {
    setCoachProfile((prev) => {
      const merged = mergeCoachProfile(prev, { bannerDismissed: true });
      saveCoachProfile(merged);
      return merged;
    });
  }, []);

  const handleCoachProfileUpdated = useCallback((nextProfile) => {
    if (nextProfile && typeof nextProfile === 'object') {
      setCoachProfile(nextProfile);
    } else {
      setCoachProfile(loadCoachProfile());
    }
  }, []);

  const handleOpenAiDietGuarded = useCallback(
    (mode = 'meal') => {
      if (!String(deepseekApiKey || '').trim()) {
        setAiKeyPromptOpen(true);
        return;
      }
      setAiDietState({ isOpen: true, mode });
    },
    [deepseekApiKey]
  );

  const buildAiPlanObjects = (proposedPlans) =>
    proposedPlans.map((p) => ({
      id: generateId('plan'),
      name: p.name,
      color: p.color || '#C8FF00',
      exercises: (p.exercises || []).map((ex) => ({
        id: generateId('tpl-ex'),
        name: ex.name,
        defaultSets: Math.max(1, Math.min(12, Number(ex.defaultSets) || 4)),
        ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
        ...(ex.muscle ? { muscle: ex.muscle } : {}),
        ...(ex.equipment ? { equipment: ex.equipment } : {}),
        ...(Array.isArray(ex.targetSets) && ex.targetSets.length > 0
          ? { targetSets: ex.targetSets }
          : {}),
      })),
    }));

  const handleAiReplaceAllPlans = (proposedPlans) => {
    if (!Array.isArray(proposedPlans) || proposedPlans.length === 0) return;
    const createdPlans = buildAiPlanObjects(proposedPlans);

    setWorkoutPlans(createdPlans);
    setSession((prev) => {
      const nextTodayWorkouts = {};
      createdPlans.forEach((plan) => {
        nextTodayWorkouts[plan.id] = createTodayWorkoutFromPlan(plan, null, {
          applyTargetSets: true,
        });
      });
      return {
        ...prev,
        activeTab: 'training',
        activePlanId: createdPlans[0].id,
        todayWorkouts: nextTodayWorkouts,
        restTimer: null,
      };
    });

    if (createdPlans.length === 1) {
      showToast(`已替换旧计划为「${createdPlans[0].name}」并预填建议数值`);
    } else {
      showToast(`已清空旧计划，写入 ${createdPlans.length} 套新计划并预填数值`);
    }
  };

  const handleAiCreatePlans = (proposedPlans) => {
    if (!Array.isArray(proposedPlans) || proposedPlans.length === 0) return;
    const createdPlans = buildAiPlanObjects(proposedPlans);

    setWorkoutPlans((prev) => [...prev, ...createdPlans]);
    setSession((prev) => {
      const nextTodayWorkouts = { ...prev.todayWorkouts };
      createdPlans.forEach((plan) => {
        nextTodayWorkouts[plan.id] = createTodayWorkoutFromPlan(plan, null, {
          applyTargetSets: true,
        });
      });
      return {
        ...prev,
        activeTab: 'training',
        activePlanId: createdPlans[0].id,
        todayWorkouts: nextTodayWorkouts,
      };
    });

    if (createdPlans.length === 1) {
      showToast(`已追加计划「${createdPlans[0].name}」并自动填入建议重量与次数`);
    } else {
      showToast(`已追加 ${createdPlans.length} 套计划并自动填入建议数值`);
    }
  };

  const handleAiApplyToCurrentPlan = (proposedPlan) => {
    if (!activePlan || !proposedPlan) return;

    const updatedPlan = {
      ...activePlan,
      exercises: (proposedPlan.exercises || []).map((ex) => ({
        id: generateId('tpl-ex'),
        name: ex.name,
        defaultSets: Math.max(1, Math.min(12, Number(ex.defaultSets) || 4)),
        ...(ex.exerciseId ? { exerciseId: ex.exerciseId } : {}),
        ...(ex.muscle ? { muscle: ex.muscle } : {}),
        ...(ex.equipment ? { equipment: ex.equipment } : {}),
        ...(Array.isArray(ex.targetSets) && ex.targetSets.length > 0
          ? { targetSets: ex.targetSets }
          : {}),
      })),
    };

    setWorkoutPlans((prev) =>
      prev.map((p) => (p.id === activePlan.id ? updatedPlan : p))
    );
    setSession((prev) => ({
      ...prev,
      todayWorkouts: {
        ...prev.todayWorkouts,
        [activePlan.id]: createTodayWorkoutFromPlan(
          updatedPlan,
          prev.todayWorkouts[activePlan.id],
          { applyTargetSets: true }
        ),
      },
    }));

    showToast(`已应用到「${activePlan.name}」并填入建议重量与次数`);
  };

  // === 计划管理弹窗相关操作 ===

  const handleReorderPlan = (index, direction) => {
    const targetIdx = index + direction;
    setWorkoutPlans((prev) => {
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleDuplicatePlan = (planId) => {
    const source = workoutPlans.find((p) => p.id === planId);
    if (!source) return;

    const duplicated = {
      id: generateId('plan'),
      name: `${source.name} (副本)`,
      color: source.color,
      exercises: source.exercises.map((ex) => ({
        ...ex,
        id: generateId('tpl-ex'),
      })),
    };

    setWorkoutPlans((prev) => {
      const idx = prev.findIndex((p) => p.id === planId);
      const next = [...prev];
      next.splice(idx + 1, 0, duplicated);
      return next;
    });

    setSession((prev) => ({
      ...prev,
      todayWorkouts: {
        ...prev.todayWorkouts,
        [duplicated.id]: createTodayWorkoutFromPlan(duplicated),
      },
    }));

    showToast(`已复制计划「${duplicated.name}」`);
  };

  const handleDeletePlan = (planId) => {
    if (workoutPlans.length <= 1) return;
    const target = workoutPlans.find((p) => p.id === planId);
    const remaining = workoutPlans.filter((p) => p.id !== planId);

    setWorkoutPlans(remaining);
    setSession((prev) => {
      const nextToday = { ...prev.todayWorkouts };
      delete nextToday[planId];
      const nextActiveId =
        prev.activePlanId === planId ? remaining[0].id : prev.activePlanId;
      return {
        ...prev,
        activePlanId: nextActiveId,
        todayWorkouts: nextToday,
      };
    });

    if (target) {
      showToast(`已删除计划「${target.name}」`, 'info');
    }
  };

  const handleSavePlan = (planData, isEdit) => {
    if (isEdit) {
      setWorkoutPlans((prev) =>
        prev.map((p) => (p.id === planData.id ? planData : p))
      );
      setSession((prev) => ({
        ...prev,
        todayWorkouts: {
          ...prev.todayWorkouts,
          [planData.id]: createTodayWorkoutFromPlan(
            planData,
            prev.todayWorkouts[planData.id]
          ),
        },
      }));
      showToast(`已保存计划「${planData.name}」`);
    } else {
      setWorkoutPlans((prev) => [...prev, planData]);
      setSession((prev) => ({
        ...prev,
        activePlanId: planData.id,
        todayWorkouts: {
          ...prev.todayWorkouts,
          [planData.id]: createTodayWorkoutFromPlan(planData),
        },
      }));
      showToast(`已创建计划「${planData.name}」`);
    }
  };

  // === 饮食记录相关操作 ===

  const handleOpenAddFood = (mealType) => {
    setFoodPickerState({ isOpen: true, mealType });
  };

  const handleAddFoodEntry = (entryData) => {
    const newEntry = {
      id: generateId('diet'),
      mealType: entryData.mealType,
      name: entryData.name,
      amountText: entryData.amountText,
      calories: entryData.calories,
      protein: entryData.protein,
      carbs: entryData.carbs,
      fat: entryData.fat,
      ...(entryData.foodId ? { foodId: entryData.foodId } : {}),
    };

    setDietHistory((prev) => {
      const existing = prev[selectedDietDate] || [];
      return {
        ...prev,
        [selectedDietDate]: [...existing, newEntry],
      };
    });

    if (entryData.foodId) {
      setRecentFoods((prev) => pushRecentFoodId(prev, entryData.foodId));
    }

    const mealLabel =
      MEAL_TYPES.find((m) => m.id === entryData.mealType)?.label || '饮食';
    setFoodPickerState((prev) => ({ ...prev, isOpen: false }));
    showToast(`已添加到${mealLabel} · +${entryData.calories} kcal`);
  };

  const handleUpdateFoodEntry = (dateKey, entryId, updates) => {
    setDietHistory((prev) => {
      const list = prev[dateKey] || [];
      const nextList = list.map((item) =>
        item.id === entryId ? { ...item, ...updates } : item
      );
      return {
        ...prev,
        [dateKey]: nextList,
      };
    });
    showToast(`已更新「${updates.name}」· ${updates.calories} kcal`);
  };

  const handleDeleteFoodEntry = (dateKey, entryId) => {
    setDietHistory((prev) => {
      const list = prev[dateKey] || [];
      const nextList = list.filter((item) => item.id !== entryId);
      const next = { ...prev };
      if (nextList.length > 0) {
        next[dateKey] = nextList;
      } else {
        delete next[dateKey];
      }
      return next;
    });
  };

  const handleSaveDietTargets = (nextTargets) => {
    setDietTargets(nextTargets);
    showToast(`目标已更新：${nextTargets.calories} kcal / ${nextTargets.protein}g 蛋白`);
  };

  // === 全量数据导入恢复（写入 localStorage 并同步刷新应用全部状态） ===
  const handleRestoreBackup = (restored) => {
    const nextPlans =
      Array.isArray(restored.workoutPlans) && restored.workoutPlans.length > 0
        ? restored.workoutPlans
        : workoutPlans;
    const nextHistory = restored.workoutHistory || {};
    const nextCustomExercises = Array.isArray(restored.customExercises)
      ? restored.customExercises
      : [];
    const nextNotes = restored.exerciseNotes || {};
    const nextDietHistory = restored.dietHistory || {};
    const nextDietTargets = restored.dietTargets || dietTargets;
    const nextRecentFoods = Array.isArray(restored.recentFoods)
      ? restored.recentFoods.slice(0, 6)
      : [];

    // 重建各计划的今日会话，并从恢复后的 workoutHistory[todayDate] 还原今日已打卡状态
    const todayRestoredExs = nextHistory[todayDate]?.exercises || [];
    const nextTodayWorkouts = {};
    nextPlans.forEach((plan) => {
      const baseWorkout = createTodayWorkoutFromPlan(plan);
      if (todayRestoredExs.length > 0) {
        baseWorkout.exercises = baseWorkout.exercises.map((ex) => {
          const matched = todayRestoredExs.find(
            (h) =>
              (ex.exerciseId && h.exerciseId && h.exerciseId === ex.exerciseId) ||
              h.name?.trim() === ex.name?.trim()
          );
          if (!matched || !Array.isArray(matched.sets) || matched.sets.length === 0) {
            return ex;
          }
          return {
            ...ex,
            sets: matched.sets.map((s) => ({
              id: generateId('set'),
              weight: String(s.weight ?? ''),
              reps: String(s.reps ?? ''),
              completed: Boolean(s.completed),
            })),
          };
        });
      }
      nextTodayWorkouts[plan.id] = baseWorkout;
    });

    const nextSession = {
      ...session,
      activePlanId: nextPlans[0].id,
      todayWorkouts: nextTodayWorkouts,
      restTimer: null,
    };

    // 立即写入全部 localStorage 键
    saveWorkoutPlans(nextPlans);
    saveWorkoutHistory(nextHistory);
    saveCustomExercises(nextCustomExercises);
    saveExerciseNotes(nextNotes);
    saveDietHistory(nextDietHistory);
    saveDietTargets(nextDietTargets);
    saveRecentFoods(nextRecentFoods);
    saveSessionState(nextSession);

    // 刷新 React 状态即时生效
    setWorkoutPlans(nextPlans);
    setWorkoutHistory(nextHistory);
    setCustomExercises(nextCustomExercises);
    setExerciseNotes(nextNotes);
    setDietHistory(nextDietHistory);
    setDietTargets(nextDietTargets);
    setRecentFoods(nextRecentFoods);
    setSession(nextSession);

    showToast('备份数据已成功恢复并生效');
  };

  // === 组间休息倒计时控制 ===

  const handleAdjustRestTime = (deltaSeconds) => {
    notifiedFinishedRef.current = false;
    setSession((prev) => {
      const rt = prev.restTimer;
      if (!rt || !rt.active) return prev;

      const nextRemaining = Math.max(5, Math.min(600, rt.remainingSeconds + deltaSeconds));
      const nextTotal = Math.max(rt.totalSeconds, nextRemaining);

      return {
        ...prev,
        restTimer: {
          ...rt,
          totalSeconds: nextTotal,
          remainingSeconds: nextRemaining,
          endTime: rt.paused ? rt.endTime : Date.now() + nextRemaining * 1000,
        },
      };
    });
  };

  const handleTogglePauseRest = () => {
    setSession((prev) => {
      const rt = prev.restTimer;
      if (!rt || !rt.active) return prev;

      if (rt.paused) {
        return {
          ...prev,
          restTimer: {
            ...rt,
            paused: false,
            endTime: Date.now() + rt.remainingSeconds * 1000,
          },
        };
      }

      const remaining = Math.max(0, Math.ceil((rt.endTime - Date.now()) / 1000));
      return {
        ...prev,
        restTimer: {
          ...rt,
          paused: true,
          remainingSeconds: remaining,
        },
      };
    });
  };

  const handleSkipRest = () => {
    notifiedFinishedRef.current = false;
    setSession((prev) => ({ ...prev, restTimer: null }));
  };

  const hasActiveTimer = Boolean(session.restTimer && session.restTimer.active);
  const tutorialNoteKey = tutorialExercise
    ? getExerciseNoteKey(tutorialExercise, allExercises)
    : '';
  const tutorialNoteValue = tutorialNoteKey ? exerciseNotes[tutorialNoteKey] || '' : '';

  const showCoachOnboarding = useMemo(
    () => shouldShowCoachOnboardingBanner(coachProfile),
    [coachProfile]
  );

  return (
    <div className="min-h-dvh w-full bg-[#050608] text-zinc-100">
      <Toast toast={toast} />

      <div className="relative mx-auto min-h-dvh w-full max-w-[430px] border-x border-white/[0.06] bg-[#0B0D12] shadow-[0_0_80px_rgba(0,0,0,0.85)]">
        {session.activeTab === 'training' && activePlan ? (
          <TrainingView
            plans={workoutPlans}
            activePlan={activePlan}
            allExercises={allExercises}
            exerciseNotes={exerciseNotes}
            todayDate={todayDate}
            todayWorkout={activeTodayWorkout}
            todayWorkoutsMap={session.todayWorkouts}
            workoutHistory={workoutHistory}
            hasTemplateDiff={hasTemplateDiff}
            defaultRestSeconds={session.defaultRestSeconds}
            hasActiveTimer={hasActiveTimer}
            showCoachOnboarding={showCoachOnboarding}
            hasApiKey={Boolean(String(deepseekApiKey || '').trim())}
            onSelectPlan={handleSelectPlan}
            onOpenPlanManager={() => setIsPlanManagerOpen(true)}
            onOpenAiCoach={handleOpenAiCoachGuarded}
            onStartCoachOnboarding={handleStartCoachOnboarding}
            onDismissCoachOnboarding={handleDismissCoachOnboarding}
            onCycleDefaultRest={handleCycleDefaultRest}
            onUpdateSet={handleUpdateSet}
            onToggleSetComplete={handleToggleSetComplete}
            onAddSet={handleAddSet}
            onRemoveSet={handleRemoveSet}
            onViewTutorial={handleViewTutorial}
            onOpenReplaceExercisePicker={handleOpenReplaceExercisePicker}
            onOpenAddExercisePicker={handleOpenAddExercisePicker}
            onRemoveTodayExercise={handleRemoveTodayExercise}
            onSyncTodayToTemplate={handleSyncTodayToTemplate}
            onResetPlanProgress={handleResetPlanProgress}
          />
        ) : session.activeTab === 'library' ? (
          <ExerciseLibraryView
            allExercises={allExercises}
            exerciseNotes={exerciseNotes}
            hasActiveTimer={hasActiveTimer}
            onOpenTutorial={handleViewTutorial}
            onOpenCreateCustom={handleOpenCreateCustomExercise}
          />
        ) : session.activeTab === 'diet' ? (
          <DietView
            todayDate={todayDate}
            selectedDate={selectedDietDate}
            dietHistory={dietHistory}
            dietTargets={dietTargets}
            hasActiveTimer={hasActiveTimer}
            onChangeDate={setSelectedDietDate}
            onOpenAddFood={handleOpenAddFood}
            onOpenAiDiet={handleOpenAiDietGuarded}
            onUpdateFoodEntry={handleUpdateFoodEntry}
            onDeleteFoodEntry={handleDeleteFoodEntry}
            onSaveTargets={handleSaveDietTargets}
          />
        ) : (
          <ProfileView
            todayDate={todayDate}
            workoutPlans={workoutPlans}
            workoutHistory={workoutHistory}
            customExercises={customExercises}
            exerciseNotes={exerciseNotes}
            dietHistory={dietHistory}
            dietTargets={dietTargets}
            recentFoods={recentFoods}
            deepseekApiKey={deepseekApiKey}
            focusApiKeySignal={focusApiKeySignal}
            hasActiveTimer={hasActiveTimer}
            updateInfo={updateInfo}
            checkingUpdate={checkingUpdate}
            updateStatusMsg={updateStatusMsg}
            onCheckAppUpdate={handleManualCheckUpdate}
            onOpenUpdateModal={() => setUpdateModalOpen(true)}
            onSaveDeepSeekApiKey={handleSaveDeepSeekApiKey}
            onRestoreBackup={handleRestoreBackup}
            onShowToast={showToast}
          />
        )}

        <RestTimerBar
          timer={session.restTimer}
          onAdjustTime={handleAdjustRestTime}
          onTogglePause={handleTogglePauseRest}
          onSkip={handleSkipRest}
        />

        <BottomNav activeTab={session.activeTab} onChangeTab={handleChangeTab} />

        {/* 训练计划管理抽屉 */}
        <PlanManagerModal
          isOpen={isPlanManagerOpen}
          plans={workoutPlans}
          activePlanId={activePlan?.id}
          allExercises={allExercises}
          onClose={() => setIsPlanManagerOpen(false)}
          onSelectPlan={handleSelectPlan}
          onReorderPlan={handleReorderPlan}
          onDuplicatePlan={handleDuplicatePlan}
          onDeletePlan={handleDeletePlan}
          onSavePlan={handleSavePlan}
        />

        {/* 「训练」页全局动作选择抽屉（包含预设 + 自定义专属动作） */}
        <ExercisePickerModal
          isOpen={trainingPicker.isOpen}
          exercises={allExercises}
          title={trainingPicker.mode === 'replace' ? '替换动作' : '添加动作'}
          subtitle={
            trainingPicker.mode === 'replace' && trainingPicker.targetExercise
              ? `将替换：${trainingPicker.targetExercise.name}`
              : '选择预设或专属动作，或输入名称作为自定义动作'
          }
          defaultMuscleGroup={trainingPicker.defaultMuscleGroup}
          currentExerciseId={trainingPicker.targetExercise?.exerciseId || null}
          onSelect={handleTrainingExercisePicked}
          onClose={() =>
            setTrainingPicker((prev) => ({ ...prev, isOpen: false, targetExercise: null }))
          }
        />

        {/* 全局动作详情与置顶笔记抽屉 */}
        <ExerciseTutorialModal
          exercise={tutorialExercise}
          noteKey={tutorialNoteKey}
          noteValue={tutorialNoteValue}
          onSaveNote={handleSaveExerciseNote}
          onEditCustom={handleOpenEditCustomExercise}
          onDeleteCustom={handleDeleteCustomExercise}
          onClose={() => setTutorialExercise(null)}
        />

        {/* 新增 / 编辑自定义专属动作弹窗 */}
        <CustomExerciseModal
          isOpen={customModalState.isOpen}
          editingExercise={customModalState.editingExercise}
          initialNote={
            customModalState.editingExercise?.id
              ? exerciseNotes[customModalState.editingExercise.id] || ''
              : ''
          }
          defaultMuscleGroup={customModalState.defaultMuscleGroup}
          onSubmit={handleSubmitCustomExercise}
          onClose={() =>
            setCustomModalState((prev) => ({ ...prev, isOpen: false, editingExercise: null }))
          }
        />

        {/* 底部添加食物抽屉 */}
        <FoodPickerModal
          isOpen={foodPickerState.isOpen}
          mealType={foodPickerState.mealType}
          recentFoodIds={recentFoods}
          apiKey={deepseekApiKey}
          onAddFoodEntry={handleAddFoodEntry}
          onRequireApiKey={() => setAiKeyPromptOpen(true)}
          onGoConfigureKey={handleGoConfigureKey}
          onClose={() => setFoodPickerState((prev) => ({ ...prev, isOpen: false }))}
        />

        {/* 未填写 API Key 时的友好提示弹窗 */}
        {aiKeyPromptOpen && (
          <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
            <button
              type="button"
              aria-label="关闭密钥提示弹窗"
              onClick={() => setAiKeyPromptOpen(false)}
              className="absolute inset-0 h-full w-full cursor-default"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="需要配置 API Key"
              className="animate-slide-up relative z-10 w-full max-w-[340px] rounded-3xl border border-[#C8FF00]/30 bg-[#121620] p-5 shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C8FF00]/15 text-[#C8FF00]">
                <KeyRound className="h-6 w-6" />
              </div>
              <h3 className="mt-3.5 text-center text-base font-black text-white">
                尚未配置 AI 密钥
              </h3>
              <p className="mt-1.5 text-center text-sm font-bold text-zinc-200">
                请先在「我的」页面填入 API Key
              </p>
              <p className="mt-1.5 text-center text-[11px] leading-relaxed text-zinc-400">
                密钥仅保存在你的设备本地，不会上传第三方；后续版本更新或导入备份也不会清空。
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAiKeyPromptOpen(false)}
                  className="h-11 rounded-xl border border-white/10 bg-white/[0.05] text-xs font-bold text-zinc-300 active:scale-95"
                >
                  稍后再说
                </button>
                <button
                  type="button"
                  onClick={handleGoConfigureKey}
                  className="h-11 rounded-xl bg-[#C8FF00] text-xs font-black text-zinc-950 shadow-[0_6px_18px_rgba(200,255,0,0.28)] active:scale-95"
                >
                  去「我的」填写
                </button>
              </div>
            </div>
          </div>
        )}

        {/* AI 饮食助手底部抽屉（记一餐估热量 / 身体数据算目标） */}
        <AiDietModal
          isOpen={aiDietState.isOpen}
          initialMode={aiDietState.mode}
          apiKey={deepseekApiKey}
          dietTargets={dietTargets}
          onAddFoodEntry={handleAddFoodEntry}
          onSaveTargets={handleSaveDietTargets}
          onGoConfigureKey={handleGoConfigureKey}
          onClose={() => setAiDietState((prev) => ({ ...prev, isOpen: false }))}
        />

        {/* AI 训练教练底部抽屉 */}
        <AiCoachModal
          isOpen={aiCoachState.isOpen}
          initialMode={aiCoachState.initialMode}
          startWithWizard={aiCoachState.startWizard}
          apiKey={deepseekApiKey}
          workoutPlans={workoutPlans}
          activePlan={activePlan}
          workoutHistory={workoutHistory}
          dietHistory={dietHistory}
          dietTargets={dietTargets}
          allExercises={allExercises}
          todayDate={todayDate}
          onReplaceAllPlans={handleAiReplaceAllPlans}
          onCreatePlans={handleAiCreatePlans}
          onApplyToCurrentPlan={handleAiApplyToCurrentPlan}
          onSaveDietTargets={handleSaveDietTargets}
          onCoachProfileChange={handleCoachProfileUpdated}
          onShowToast={showToast}
          onGoConfigureKey={handleGoConfigureKey}
          onClose={() => setAiCoachState((prev) => ({ ...prev, isOpen: false, startWizard: false }))}
        />
        {/* 发现新版本更新提示弹窗 */}
        <UpdateModal
          isOpen={updateModalOpen}
          updateInfo={updateInfo}
          onSkipVersion={handleSkipUpdateVersion}
          onShowToast={showToast}
          onClose={() => setUpdateModalOpen(false)}
        />
      </div>
    </div>
  );
}
