/**
 * Pure streak and session history helpers.
 * Works identically for guest solo sessions and signed-in solo + group sessions.
 */

function toLocalDayKey(dateInput) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDaysToDayKey(dayKey, deltaDays) {
  const [year, month, day] = dayKey.split('-').map(Number);
  const date = new Date(year, month - 1, day + deltaDays);
  return toLocalDayKey(date);
}

/**
 * Computes streak stats from an array of plant/session records.
 * Only completed sessions (`stage === 'full'` / `outcome === 'completed'`) count toward streaks.
 */
export function computeStreakStats(sessions, now = new Date()) {
  if (!Array.isArray(sessions) || sessions.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      completedCount: 0,
      totalFocusSeconds: 0,
    };
  }

  let completedCount = 0;
  let totalFocusSeconds = 0;
  const completedDaySet = new Set();

  for (const item of sessions) {
    if (!item) continue;
    const duration =
      typeof item.durationSeconds === 'number' && Number.isFinite(item.durationSeconds)
        ? Math.max(0, item.durationSeconds)
        : 0;
    totalFocusSeconds += duration;

    if (item.stage === 'full' || item.outcome === 'completed') {
      completedCount += 1;
      const dayKey = toLocalDayKey(item.completedAt);
      if (dayKey) {
        completedDaySet.add(dayKey);
      }
    }
  }

  if (completedDaySet.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      completedCount,
      totalFocusSeconds,
    };
  }

  const sortedDays = Array.from(completedDaySet).sort();

  // Longest streak across all recorded days
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < sortedDays.length; i += 1) {
    if (addDaysToDayKey(sortedDays[i - 1], 1) === sortedDays[i]) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  // Current streak: consecutive days ending today (or yesterday if today has no session yet)
  const todayKey = toLocalDayKey(now);
  const yesterdayKey = addDaysToDayKey(todayKey, -1);

  let anchor = null;
  if (completedDaySet.has(todayKey)) {
    anchor = todayKey;
  } else if (completedDaySet.has(yesterdayKey)) {
    anchor = yesterdayKey;
  }

  let currentStreak = 0;
  while (anchor && completedDaySet.has(anchor)) {
    currentStreak += 1;
    anchor = addDaysToDayKey(anchor, -1);
  }

  return {
    currentStreak,
    longestStreak,
    completedCount,
    totalFocusSeconds,
  };
}
