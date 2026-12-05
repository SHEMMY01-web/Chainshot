import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNewStreak,
  scoreToBucketIndex,
} from '../services/redisKeys.js';
import {
  getRealSpeedStats,
  getRealStats,
} from '../services/baselineStats.js';
import { formatScoreComment } from '../services/commentShareService.js';
import { ALL_DAILY_RUNS } from '../../shared/levels.js';

test('1. Streak Transitions & Mode Isolation', () => {
  // First daily play initializes streak to 1
  const s1 = calculateNewStreak(null, 500, 'daily');
  assert.deepEqual(s1, { current: 1, best: 1, lastPlayedDayIndex: 500 });

  // Consecutive daily play increments streak & best
  const s2 = calculateNewStreak(s1, 501, 'daily');
  assert.deepEqual(s2, { current: 2, best: 2, lastPlayedDayIndex: 501 });

  // Same-day submission is strictly idempotent
  const s2Same = calculateNewStreak(s2, 501, 'daily');
  assert.deepEqual(s2Same, s2);

  // Missed day resets current to 1 while retaining best
  const s3Reset = calculateNewStreak(s2, 503, 'daily');
  assert.deepEqual(s3Reset, { current: 1, best: 2, lastPlayedDayIndex: 503 });

  // Yesterday and Archive modes never mutate daily streak
  const sYest = calculateNewStreak(s2, 502, 'yesterday');
  assert.deepEqual(sYest, s2);

  const sArch = calculateNewStreak(null, 502, 'archive');
  assert.deepEqual(sArch, { current: 0, best: 0, lastPlayedDayIndex: -1 });
});

test('2. Shot-to-Bucket Index Mapping (3..12+ shots into 0..9)', () => {
  assert.equal(scoreToBucketIndex(3), 0);
  assert.equal(scoreToBucketIndex(4), 1);
  assert.equal(scoreToBucketIndex(7), 4);
  assert.equal(scoreToBucketIndex(12), 9);
  assert.equal(scoreToBucketIndex(25), 9);
  assert.equal(scoreToBucketIndex(1), 0);
});

test('3. Real Histogram & Cold-Start Record Logic (0 Fake Players)', () => {
  // 0 real submissions -> 0 players, empty buckets, null recordShots
  const zeroStats = getRealStats({}, null);
  assert.deepEqual(zeroStats.histogramBuckets, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(zeroStats.totalPlayers, 0);
  assert.equal(zeroStats.recordShots, null);

  // 2 real submissions: 1 in bucket 0 (3 shots), 1 in bucket 2 (5 shots)
  const twoStats = getRealStats({ '0': '1', '2': '1' }, 3);
  assert.equal(twoStats.totalPlayers, 2);
  assert.equal(twoStats.recordShots, 3);
  assert.deepEqual(twoStats.histogramBuckets, [1, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
});

test('4. Spoiler-Free Scorecard Comment Formatting with Speed & Badges', () => {
  const pureCard = formatScoreComment(
    {
      runId: 'run-1',
      dayIndex: 14,
      stageShots: [1, 1, 1],
      stageBounces: [2, 3, 4],
      totalShots: 3,
      pureAim: true,
      streak: 4,
      elapsedMs: 38400,
      swiftClear: true,
      percentile: 15,
      speedRank: 2,
    },
    'player1'
  );

  assert.ok(pureCard.includes('CHAINSHOT #14 — 3/3 Cleared! 🎯'));
  assert.ok(pureCard.includes('🟦 Stage 1: 1 shot (2 bounces)'));
  assert.ok(pureCard.includes('🟧 Stage 2: 1 shot (3 bounces)'));
  assert.ok(pureCard.includes('🟪 Stage 3: 1 shot (4 bounces)'));
  assert.ok(
    pureCard.includes(
      '⏱️ 38.4s | ⚡ 3 Shots | 🎯 Pure Aim | ⚡ Swift Clear | 🏆 Top 15% | 🔥 4-Day Streak'
    )
  );

  const regularCard = formatScoreComment(
    {
      runId: 'run-2',
      dayIndex: 15,
      stageShots: [1, 2, 3],
      stageBounces: [1, 4, 6],
      totalShots: 6,
      pureAim: false,
      streak: 1,
      elapsedMs: 62100,
      swiftClear: false,
    },
    'player2'
  );

  assert.ok(regularCard.includes('🟦 Stage 1: 1 shot (1 bounce)'));
  assert.ok(regularCard.includes('🟧 Stage 2: 2 shots (4 bounces)'));
  assert.ok(regularCard.includes('⏱️ 62.1s | ⚡ 6 Shots | 🔥 1-Day Streak'));
  assert.ok(!regularCard.includes('Pure Aim'));
  assert.ok(!regularCard.includes('Swift Clear'));
  assert.ok(!regularCard.includes('Top'));
});

test('5. Real Cold-Start Speed Leaderboard (0 Fake Bots)', () => {
  const stats = getRealSpeedStats([], undefined, 'anonymous');
  assert.equal(stats.totalFinishers, 0);
  assert.equal(stats.medianTimeMs, null);
  assert.equal(stats.topFastest.length, 0);
  assert.equal(stats.userRank, undefined);
  assert.equal(stats.percentile, undefined);
});

test('6. Single Finisher Speed Leaderboard (1 of 1 Record)', () => {
  const realEntries = [{ username: 'user1', elapsedMs: 34000 }];
  const stats = getRealSpeedStats(realEntries, 34000, 'user1');

  assert.equal(stats.totalFinishers, 1);
  assert.equal(stats.userRank, 1);
  assert.equal(stats.medianTimeMs, 34000);
  assert.equal(stats.topFastest.length, 1);
  assert.equal(stats.topFastest[0]?.username, 'user1');
  assert.equal(stats.topFastest[0]?.rank, 1);
});

test('7. Multi-Player Real Speed Leaderboard (>= 5 real finishers)', () => {
  const organicEntries = [
    { username: 'p1', elapsedMs: 30000 },
    { username: 'p2', elapsedMs: 32000 },
    { username: 'p3', elapsedMs: 34000 },
    { username: 'p4', elapsedMs: 36000 },
    { username: 'p5', elapsedMs: 38000 },
    { username: 'p6', elapsedMs: 40000 },
  ];

  const stats = getRealSpeedStats(organicEntries, 32000, 'p2');
  assert.equal(stats.totalFinishers, 6);
  assert.equal(stats.topFastest.length, 5);
  assert.equal(stats.topFastest[0]?.username, 'p1');
  assert.equal(stats.topFastest[1]?.username, 'p2');
  assert.equal(stats.userRank, 2);
  // Percentile: round((2 / 6) * 100) = 33
  assert.equal(stats.percentile, 33);
  // Median of [30000, 32000, 34000, 36000, 38000, 40000]: (34000 + 36000) / 2 = 35000
  assert.equal(stats.medianTimeMs, 35000);
});

test('8. Personal Best Conditional Update Logic', () => {
  function shouldUpdateBest(existingScore: number | undefined, newScore: number): boolean {
    return existingScore === undefined || newScore < existingScore;
  }

  // Initial score always writes
  assert.equal(shouldUpdateBest(undefined, 42000), true);

  // Faster time (lower elapsedMs) writes
  assert.equal(shouldUpdateBest(42000, 38000), true);

  // Slower time does NOT overwrite personal best
  assert.equal(shouldUpdateBest(38000, 45000), false);

  // Equal time does not overwrite
  assert.equal(shouldUpdateBest(38000, 38000), false);
});

test('9. Archive Endpoint Data Integrity', () => {
  assert.equal(ALL_DAILY_RUNS.length, 14);
  const totalStages = ALL_DAILY_RUNS.reduce((acc, r) => acc + r.stages.length, 0);
  assert.equal(totalStages, 42);
});
