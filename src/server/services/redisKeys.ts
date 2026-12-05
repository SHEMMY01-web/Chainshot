import type { RunMode, StreakData } from '../../shared/types.js';

export const REDIS_KEYS = {
  userStreak: (username: string) => `user:${username}:streak`,
  userTodayAttempt: (username: string, dayIndex: number) =>
    `user:${username}:attempt:${dayIndex}`,
  communityHistogram: (dayIndex: number) => `daily:${dayIndex}:histogram`,
  dailyBestShots: (dayIndex: number) => `daily:${dayIndex}:best_shots`,
  dailyTimes: (epochDay: number) => `daily:${epochDay}:times`,
  userCommentShare: (username: string, dayIndex: number) =>
    `user:${username}:share:${dayIndex}`,
  userArchive: (username: string) => `user:${username}:archive`,
};

export function calculateNewStreak(
  existingStreak: StreakData | null,
  currentDayIndex: number,
  mode: RunMode
): StreakData {
  if (mode !== 'daily') {
    return existingStreak ?? { current: 0, best: 0, lastPlayedDayIndex: -1 };
  }

  if (!existingStreak || existingStreak.lastPlayedDayIndex < 0) {
    return {
      current: 1,
      best: 1,
      lastPlayedDayIndex: currentDayIndex,
    };
  }

  const { current, best, lastPlayedDayIndex } = existingStreak;

  if (lastPlayedDayIndex === currentDayIndex) {
    return { current, best, lastPlayedDayIndex };
  }

  if (lastPlayedDayIndex === currentDayIndex - 1) {
    const newCurrent = current + 1;
    return {
      current: newCurrent,
      best: Math.max(best, newCurrent),
      lastPlayedDayIndex: currentDayIndex,
    };
  }

  return {
    current: 1,
    best: Math.max(best, 1),
    lastPlayedDayIndex: currentDayIndex,
  };
}

export function scoreToBucketIndex(totalShots: number): number {
  return Math.max(0, Math.min(9, Math.floor(totalShots) - 3));
}
