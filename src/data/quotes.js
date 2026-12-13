export const QUOTE_CATEGORIES = {
  trainedToday: {
    label: '今日已打卡',
    quotes: [
      '今天的铁没白撸，去补充蛋白质吧。',
      '打卡完成，今天的自己比昨天稳一点。',
      '推完最后一组，今晚一定睡得特别香。',
      '汗水已经入账，剩下的交给碳水和睡眠。',
      '动作到位、组数清空，今天满分下班。',
      '又攒下一天的训练量，慢慢来比较快。',
    ],
  },
  highFrequency: {
    label: '状态火热',
    quotes: [
      '手感火热，注意睡眠和恢复。',
      '这周出勤拉满，记得多吃点优质碳水。',
      '连着练状态真好，关节热身别偷懒。',
      '训练频率在线，睡够 7 小时增肌更快。',
      '自律已经成习惯了，也别忘了给自己留一天恢复。',
      '连续打卡很顶，练完拉伸 5 分钟会更舒服。',
    ],
  },
  restDay: {
    label: '恢复休息日',
    quotes: [
      '肌肉是在休息时长的，今天好好吃。',
      '主动休息也是训练计划里重要的一环。',
      '今天把蛋白质和睡眠安排明白，明天更有劲。',
      '身体正在超量恢复中，别焦虑，稳稳吃好睡好。',
      '歇一天不会掉肌肉，熬夜不吃饭才会。',
      '留得体能在，下次进馆继续稳步加片。',
    ],
  },
  inactiveOver3Days: {
    label: '重启热身',
    quotes: [
      '热身 5 分钟就行，进门就算赢。',
      '别想整套计划，先换上运动鞋出门。',
      '歇久了手感会生，今天轻重量找找感觉就好。',
      '最难的动作永远是推开健身房的门。',
      '不用追求状态拉满，完成 3 组就算重新开机。',
      '断了也没关系，今天练完就是新的第 1 天。',
    ],
  },
};

export function hasCompletedTrainingOnDate(workoutHistory, dateKey) {
  const day = workoutHistory?.[dateKey];
  if (!day || !Array.isArray(day.exercises)) return false;
  return day.exercises.some(
    (ex) => Array.isArray(ex?.sets) && ex.sets.some((s) => s && s.completed === true)
  );
}

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatDateKey(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDate(dateKey, deltaDays) {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

/**
 * 统计本月、本周（周一至周日）、累计总训练天数，并自动判定当前鼓励语场景分类
 */
export function computeTrainingStats(workoutHistory, todayDate) {
  const trainedDates = Object.keys(workoutHistory || {})
    .filter((dateKey) => /^\d{4}-\d{2}-\d{2}$/.test(dateKey) && hasCompletedTrainingOnDate(workoutHistory, dateKey))
    .sort();

  const trainedSet = new Set(trainedDates);
  const currentMonthPrefix = todayDate.slice(0, 7);

  // 计算本周周一日期（中国习惯：周一为一周起始）
  const todayObj = parseDateKey(todayDate);
  const dayOfWeek = todayObj.getDay(); // 0=周日, 1=周一 ... 6=周六
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const mondayDateKey = shiftDate(todayDate, -daysSinceMonday);
  const sundayDateKey = shiftDate(mondayDateKey, 6);

  let monthDays = 0;
  let weekDays = 0;

  trainedDates.forEach((dateKey) => {
    if (dateKey.startsWith(currentMonthPrefix)) monthDays += 1;
    if (dateKey >= mondayDateKey && dateKey <= sundayDateKey) weekDays += 1;
  });

  const totalDays = trainedDates.length;
  const trainedToday = trainedSet.has(todayDate);

  // 计算截至今天或昨天的连续打卡天数
  let streakDays = 0;
  let cursor = trainedToday ? todayDate : shiftDate(todayDate, -1);
  while (trainedSet.has(cursor)) {
    streakDays += 1;
    cursor = shiftDate(cursor, -1);
  }

  // 计算近 7 天打卡天数
  let recent7Days = 0;
  for (let i = 0; i < 7; i += 1) {
    if (trainedSet.has(shiftDate(todayDate, -i))) {
      recent7Days += 1;
    }
  }

  // 距离最近一次打卡的天数
  const pastOrTodayTrained = trainedDates.filter((d) => d <= todayDate);
  let daysSinceLastTrain = Infinity;
  if (pastOrTodayTrained.length > 0) {
    const lastDate = pastOrTodayTrained[pastOrTodayTrained.length - 1];
    const diffMs = parseDateKey(todayDate).getTime() - parseDateKey(lastDate).getTime();
    daysSinceLastTrain = Math.round(diffMs / (1000 * 60 * 60 * 24));
  }

  // 判定当前鼓励语类别
  let categoryKey = 'restDay';
  if (trainedToday) {
    categoryKey = streakDays >= 3 || recent7Days >= 4 ? 'highFrequency' : 'trainedToday';
  } else if (daysSinceLastTrain === Infinity || daysSinceLastTrain > 3) {
    categoryKey = 'inactiveOver3Days';
  } else if (streakDays >= 3 || recent7Days >= 4) {
    categoryKey = 'highFrequency';
  } else {
    categoryKey = 'restDay';
  }

  return {
    monthDays,
    weekDays,
    totalDays,
    trainedToday,
    streakDays,
    categoryKey,
  };
}
