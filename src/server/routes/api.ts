import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  ArchiveProgress,
  DailyRunResponse,
  ShareCommentPayload,
  ShareCommentResponse,
  StreakData,
  SubmitRunPayload,
  SubmitRunResponse,
} from '../../shared/types.js';
import {
  ALL_DAILY_RUNS,
  getDailyRunByTimestamp,
  getEditionNumber,
  getNextUtcMidnightIso,
  getUtcDayKey,
  getYesterdayRunByTimestamp,
} from '../../shared/levels.js';
import {
  REDIS_KEYS,
  calculateNewStreak,
  scoreToBucketIndex,
} from '../services/redisKeys.js';
import {
  getRealSpeedStats,
  getRealStats,
} from '../services/baselineStats.js';
import { awardMilestoneFlair } from '../services/flairService.js';
import { shareScoreComment } from '../services/commentShareService.js';

export const api = new Hono();

async function resolveUsername(): Promise<string> {
  try {
    const fromSdk = await reddit.getCurrentUsername();
    if (fromSdk) return fromSdk;
  } catch {
    // Fallback in non-authenticated contexts
  }
  return context.username ?? 'anonymous';
}

function parseStreakJson(raw: string | undefined): StreakData | null {
  if (!raw) return null;
  try {
    const obj: unknown = JSON.parse(raw);
    if (
      typeof obj === 'object' &&
      obj !== null &&
      'current' in obj &&
      'best' in obj &&
      'lastPlayedDayIndex' in obj &&
      typeof obj.current === 'number' &&
      typeof obj.best === 'number' &&
      typeof obj.lastPlayedDayIndex === 'number'
    ) {
      return {
        current: obj.current,
        best: obj.best,
        lastPlayedDayIndex: obj.lastPlayedDayIndex,
      };
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

function parseAttemptJson(raw: string | undefined): {
  stageShots: [number, number, number];
  totalShots: number;
  pureAim: boolean;
  elapsedMs: number;
  swiftClear: boolean;
} | null {
  if (!raw) return null;
  try {
    const obj: unknown = JSON.parse(raw);
    if (
      typeof obj === 'object' &&
      obj !== null &&
      'stageShots' in obj &&
      'totalShots' in obj &&
      'pureAim' in obj &&
      Array.isArray(obj.stageShots) &&
      obj.stageShots.length === 3 &&
      typeof obj.stageShots[0] === 'number' &&
      typeof obj.stageShots[1] === 'number' &&
      typeof obj.stageShots[2] === 'number' &&
      typeof obj.totalShots === 'number' &&
      typeof obj.pureAim === 'boolean'
    ) {
      const elapsedMs =
        'elapsedMs' in obj && typeof obj.elapsedMs === 'number'
          ? obj.elapsedMs
          : 0;
      const swiftClear =
        'swiftClear' in obj && typeof obj.swiftClear === 'boolean'
          ? obj.swiftClear
          : false;
      return {
        stageShots: [obj.stageShots[0], obj.stageShots[1], obj.stageShots[2]],
        totalShots: obj.totalShots,
        pureAim: obj.pureAim,
        elapsedMs,
        swiftClear,
      };
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

function parseArchiveJson(raw: string | undefined): ArchiveProgress {
  if (!raw) return {};
  try {
    const obj: unknown = JSON.parse(raw);
    if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
      const out: ArchiveProgress = {};
      for (const [key, val] of Object.entries(obj)) {
        if (
          typeof val === 'object' &&
          val !== null &&
          'bestShots' in val &&
          typeof val.bestShots === 'number'
        ) {
          out[key] = {
            bestShots: val.bestShots,
            bestMs:
              'bestMs' in val && typeof val.bestMs === 'number'
                ? val.bestMs
                : undefined,
          };
        }
      }
      return out;
    }
  } catch {
    // Ignore malformed JSON
  }
  return {};
}

/**
 * GET /api/daily
 * Returns daily run, yesterday's run, user streak, attempt state, and real community stats.
 */
api.get('/daily', async (c) => {
  const username = await resolveUsername();
  const now = Date.now();
  const todayIndex = Math.floor(now / 86400000);
  const dayIndex = getEditionNumber(now);
  const dayKey = getUtcDayKey(now);
  const nextResetUtcIso = getNextUtcMidnightIso(now);

  const today = getDailyRunByTimestamp(now);
  const yesterday = getYesterdayRunByTimestamp(now);

  const [
    streakRaw,
    attemptRaw,
    histogramRaw,
    bestShotsRaw,
    speedEntriesRaw,
    archiveRaw,
  ] = await Promise.all([
    redis.get(REDIS_KEYS.userStreak(username)),
    redis.get(REDIS_KEYS.userTodayAttempt(username, todayIndex)),
    redis.hGetAll(REDIS_KEYS.communityHistogram(todayIndex)),
    redis.get(REDIS_KEYS.dailyBestShots(todayIndex)),
    redis.zRange(REDIS_KEYS.dailyTimes(todayIndex), 0, -1),
    redis.get(REDIS_KEYS.userArchive(username)),
  ]);

  const parsedStreak = parseStreakJson(streakRaw);
  const streak = parsedStreak
    ? { current: parsedStreak.current, best: parsedStreak.best }
    : { current: 0, best: 0 };

  const todayAttempt = parseAttemptJson(attemptRaw);

  let realBestShots: number | null = null;
  if (bestShotsRaw) {
    const parsedBest = parseInt(bestShotsRaw, 10);
    if (!Number.isNaN(parsedBest) && parsedBest >= 3) {
      realBestShots = parsedBest;
    }
  }

  const stats = getRealStats(histogramRaw ?? {}, realBestShots);

  const realSpeedEntries = (speedEntriesRaw ?? []).map((e) => ({
    username: e.member,
    elapsedMs: e.score,
  }));
  const speedStats = getRealSpeedStats(
    realSpeedEntries,
    todayAttempt?.elapsedMs,
    username
  );
  const archiveProgress = parseArchiveJson(archiveRaw);

  const response: DailyRunResponse = {
    username,
    dayIndex,
    dayKey,
    nextResetUtcIso,
    today,
    yesterday,
    streak,
    todayAttempt,
    stats,
    speedStats,
    archiveProgress,
  };

  return c.json(response);
});

/**
 * POST /api/submit
 * Validates stage shots and updates daily streak, attempt record, histogram, and flair
 * strictly when mode === 'daily'.
 */
api.post('/submit', async (c) => {
  const username = await resolveUsername();
  const body = await c.req.json<SubmitRunPayload>();

  const { mode, stageShots, elapsedMs } = body;
  if (
    !Array.isArray(stageShots) ||
    stageShots.length !== 3 ||
    !stageShots.every((n) => Number.isInteger(n) && n >= 1)
  ) {
    return c.json({ error: 'stageShots must be 3 positive integers' }, 400);
  }

  if (
    typeof elapsedMs !== 'number' ||
    !Number.isFinite(elapsedMs) ||
    elapsedMs < 3000 ||
    elapsedMs > 600000
  ) {
    return c.json(
      { error: 'elapsedMs must be a finite number between 3000 and 600000 ms' },
      400
    );
  }

  // Derive totalShots and pureAim server-side
  const totalShots = stageShots[0] + stageShots[1] + stageShots[2];
  const pureAim = totalShots === 3;

  const now = Date.now();
  const todayIndex = Math.floor(now / 86400000);
  const dailyRun = getDailyRunByTimestamp(now);
  const swiftClear = elapsedMs <= dailyRun.parTimeMs;

  const streakKey = REDIS_KEYS.userStreak(username);
  const existingStreak = parseStreakJson(await redis.get(streakKey));
  const newStreak = calculateNewStreak(existingStreak, todayIndex, mode);

  let flairAwarded: string | undefined;
  let isNewRecord = false;
  const speedKey = REDIS_KEYS.dailyTimes(todayIndex);

  if (mode === 'daily') {
    await redis.set(streakKey, JSON.stringify(newStreak));

    const attemptKey = REDIS_KEYS.userTodayAttempt(username, todayIndex);
    await redis.set(
      attemptKey,
      JSON.stringify({
        stageShots,
        totalShots,
        pureAim,
        elapsedMs,
        swiftClear,
      })
    );

    const bucket = scoreToBucketIndex(totalShots);
    await redis.hIncrBy(
      REDIS_KEYS.communityHistogram(todayIndex),
      bucket.toString(),
      1
    );

    const bestKey = REDIS_KEYS.dailyBestShots(todayIndex);
    const bestRaw = await redis.get(bestKey);
    const currentBest = bestRaw ? parseInt(bestRaw, 10) : null;

    if (currentBest === null || Number.isNaN(currentBest) || totalShots < currentBest) {
      await redis.set(bestKey, totalShots.toString());
      isNewRecord = true;
    }

    // Personal-best speed protection: only overwrite if faster (lower elapsedMs)
    const existingScore = await redis.zScore(speedKey, username);
    if (existingScore === undefined || elapsedMs < existingScore) {
      await redis.zAdd(speedKey, { member: username, score: elapsedMs });
    }

    const flairResult = await awardMilestoneFlair(username, newStreak.current);
    flairAwarded = flairResult.flairAwarded;
  }

  // Persist per-stage archive progress for the completed run
  const archiveKey = REDIS_KEYS.userArchive(username);
  const archiveProgress = parseArchiveJson(await redis.get(archiveKey));
  const matchedRun =
    ALL_DAILY_RUNS.find((r) => r.id === body.runId) ?? dailyRun;
  let archiveUpdated = false;
  matchedRun.stages.forEach((stg, idx) => {
    const shots = stageShots[idx] ?? 1;
    const prev = archiveProgress[stg.id];
    if (!prev || shots < prev.bestShots) {
      archiveProgress[stg.id] = {
        bestShots: shots,
        bestMs: prev?.bestMs,
      };
      archiveUpdated = true;
    }
  });
  if (archiveUpdated) {
    await redis.set(archiveKey, JSON.stringify(archiveProgress));
  }

  const [histogramRaw, updatedBestRaw, speedEntriesRaw] = await Promise.all([
    redis.hGetAll(REDIS_KEYS.communityHistogram(todayIndex)),
    redis.get(REDIS_KEYS.dailyBestShots(todayIndex)),
    redis.zRange(speedKey, 0, -1),
  ]);

  let realBestShots: number | null = null;
  if (updatedBestRaw) {
    const parsedBest = parseInt(updatedBestRaw, 10);
    if (!Number.isNaN(parsedBest) && parsedBest >= 3) {
      realBestShots = parsedBest;
    }
  }
  const stats = getRealStats(histogramRaw ?? {}, realBestShots);

  const realSpeedEntries = (speedEntriesRaw ?? []).map((e) => ({
    username: e.member,
    elapsedMs: e.score,
  }));
  const speedStats = getRealSpeedStats(realSpeedEntries, elapsedMs, username);

  const response: SubmitRunResponse = {
    success: true,
    streak: { current: newStreak.current, best: newStreak.best },
    flairAwarded,
    isNewRecord,
    swiftClear,
    stats,
    speedStats,
    archiveProgress,
  };

  return c.json(response);
});

/**
 * POST /api/share-comment
 * Dispatches spoiler-free Bankshot scorecard comment.
 */
api.post('/share-comment', async (c) => {
  const username = await resolveUsername();
  const body = await c.req.json<ShareCommentPayload>();
  const todayIndex = Math.floor(Date.now() / 86400000);

  const result = await shareScoreComment(body, username, todayIndex);
  return c.json<ShareCommentResponse>(result);
});

/**
 * GET /api/archive
 * Returns all 7 Daily Runs (21 static stages) for stage practice & judge exploration.
 */
api.get('/archive', (c) => {
  return c.json({
    runs: ALL_DAILY_RUNS,
  });
});
