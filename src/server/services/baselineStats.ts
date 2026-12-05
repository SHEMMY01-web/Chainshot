import type {
  CommunityStats,
  SpeedLeaderboardEntry,
  SpeedStats,
} from '../../shared/types.js';

/**
 * Computes pure real-time community shot histogram stats from Redis.
 * Returns 0 players and null recordShots on a cold start (zero synthetic data).
 */
export function getRealStats(
  realCounts: Record<string, string>,
  realBestShots: number | null
): CommunityStats {
  const realBuckets = new Array<number>(10).fill(0);
  let realCount = 0;

  for (let b = 0; b < 10; b++) {
    const raw = realCounts[b.toString()];
    if (raw) {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        realBuckets[b] = parsed;
        realCount += parsed;
      }
    }
  }

  return {
    totalPlayers: realCount,
    histogramBuckets: realBuckets,
    recordShots: realCount > 0 ? realBestShots : null,
  };
}

/**
 * Computes pure real-time speedrun leaderboard stats from Redis ZSET entries.
 * Never pads with synthetic or bot entries.
 */
export function getRealSpeedStats(
  realEntries: { username: string; elapsedMs: number }[],
  userElapsedMs?: number,
  username?: string
): SpeedStats {
  const sorted = [...realEntries].sort((a, b) => a.elapsedMs - b.elapsedMs);

  const topFastest: SpeedLeaderboardEntry[] = sorted
    .slice(0, 5)
    .map((e, idx) => ({
      username: e.username,
      elapsedMs: e.elapsedMs,
      rank: idx + 1,
    }));

  const totalFinishers = sorted.length;

  let medianTimeMs: number | null = null;
  if (totalFinishers > 0) {
    const mid = Math.floor(totalFinishers / 2);
    if (totalFinishers % 2 === 1) {
      medianTimeMs = sorted[mid]?.elapsedMs ?? null;
    } else {
      const prev = sorted[mid - 1]?.elapsedMs ?? 0;
      const curr = sorted[mid]?.elapsedMs ?? 0;
      medianTimeMs = Math.round((prev + curr) / 2);
    }
  }

  let userRank: number | undefined;
  let percentile: number | undefined;

  if (userElapsedMs !== undefined && userElapsedMs > 0 && totalFinishers > 0) {
    if (username) {
      const idx = sorted.findIndex((e) => e.username === username);
      if (idx >= 0) {
        userRank = idx + 1;
      }
    }
    if (userRank === undefined) {
      const aheadCount = sorted.filter((e) => e.elapsedMs < userElapsedMs).length;
      userRank = aheadCount + 1;
    }

    percentile = Math.max(
      1,
      Math.min(100, Math.round((userRank / totalFinishers) * 100))
    );
  }

  return {
    topFastest,
    userRank,
    totalFinishers,
    medianTimeMs,
    percentile,
  };
}
