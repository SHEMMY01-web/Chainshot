require('tsx/cjs');
const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  ALL_DAILY_RUNS,
  getDailyRunByTimestamp,
  getEditionNumber,
  getNextUtcMidnightIso,
  getUtcDayKey,
  getYesterdayRunByTimestamp,
} = require('./src/shared/levels.ts');

const PORT = 5173;
const CLIENT_DIR = path.join(__dirname, 'dist', 'client');

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

// In-memory local state per UTC dayKey (zero synthetic bots or fake records)
const localStateByDay = new Map();
let localStreak = { current: 0, best: 0, lastPlayedDayIndex: -1 };
const localArchive = {};

function getOrCreateDayState(dayKey) {
  if (!localStateByDay.has(dayKey)) {
    localStateByDay.set(dayKey, {
      buckets: new Array(10).fill(0),
      totalPlayers: 0,
      bestShots: null,
      speedEntries: [], // { username, elapsedMs }
      todayAttempt: null,
    });
  }
  return localStateByDay.get(dayKey);
}

function buildStats(dayState) {
  return {
    totalPlayers: dayState.totalPlayers,
    histogramBuckets: [...dayState.buckets],
    recordShots: dayState.totalPlayers > 0 ? dayState.bestShots : null,
  };
}

function buildSpeedStats(dayState, userElapsedMs, username) {
  const sorted = [...dayState.speedEntries].sort(
    (a, b) => a.elapsedMs - b.elapsedMs
  );
  const topFastest = sorted.slice(0, 5).map((e, i) => ({
    username: e.username,
    elapsedMs: e.elapsedMs,
    rank: i + 1,
  }));
  const totalFinishers = sorted.length;
  let medianTimeMs = null;
  if (totalFinishers > 0) {
    const mid = Math.floor(totalFinishers / 2);
    medianTimeMs =
      totalFinishers % 2 === 1
        ? sorted[mid].elapsedMs
        : Math.round((sorted[mid - 1].elapsedMs + sorted[mid].elapsedMs) / 2);
  }
  let userRank;
  let percentile;
  if (userElapsedMs !== undefined && userElapsedMs > 0 && totalFinishers > 0) {
    const idx = sorted.findIndex((e) => e.username === username);
    userRank =
      idx >= 0
        ? idx + 1
        : sorted.filter((e) => e.elapsedMs < userElapsedMs).length + 1;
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

function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=UTF-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  let reqUrl = parsedUrl.pathname;
  const dayOffset = Number(parsedUrl.searchParams.get('dayOffset') || '0') || 0;
  const effectiveNow = Date.now() + dayOffset * 86400000;

  if (reqUrl === '/api/daily' && req.method === 'GET') {
    const dayKey = getUtcDayKey(effectiveNow);
    const dayIndex = getEditionNumber(effectiveNow);
    const nextResetUtcIso = getNextUtcMidnightIso(effectiveNow);
    const today = getDailyRunByTimestamp(effectiveNow);
    const yesterday = getYesterdayRunByTimestamp(effectiveNow);
    const dayState = getOrCreateDayState(dayKey);
    const username = 'LocalPlayer';

    sendJson(res, 200, {
      username,
      dayIndex,
      dayKey,
      nextResetUtcIso,
      today,
      yesterday,
      streak: { current: localStreak.current, best: localStreak.best },
      todayAttempt: dayState.todayAttempt,
      stats: buildStats(dayState),
      speedStats: buildSpeedStats(
        dayState,
        dayState.todayAttempt ? dayState.todayAttempt.elapsedMs : undefined,
        username
      ),
      archiveProgress: localArchive,
    });
    return;
  }

  if (reqUrl === '/api/submit' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    const elapsedMs = Math.max(3000, Number(payload.elapsedMs) || 32000);
    const stageShots = Array.isArray(payload.stageShots)
      ? payload.stageShots
      : [1, 1, 1];
    const totalShots = stageShots[0] + stageShots[1] + stageShots[2];
    const pureAim = totalShots === 3;
    const mode = payload.mode || 'daily';

    const dayKey = getUtcDayKey(effectiveNow);
    const epochDay = Math.floor(effectiveNow / 86400000);
    const today = getDailyRunByTimestamp(effectiveNow);
    const swiftClear = elapsedMs <= today.parTimeMs;
    const dayState = getOrCreateDayState(dayKey);
    const username = 'LocalPlayer';

    let isNewRecord = false;
    if (mode === 'daily') {
      if (localStreak.lastPlayedDayIndex !== epochDay) {
        const nextCur =
          localStreak.lastPlayedDayIndex === epochDay - 1
            ? localStreak.current + 1
            : 1;
        localStreak = {
          current: nextCur,
          best: Math.max(localStreak.best, nextCur),
          lastPlayedDayIndex: epochDay,
        };
      }

      dayState.todayAttempt = {
        stageShots,
        totalShots,
        pureAim,
        elapsedMs,
        swiftClear,
      };
      const bucketIdx = Math.max(0, Math.min(9, totalShots - 3));
      dayState.buckets[bucketIdx] += 1;
      dayState.totalPlayers += 1;

      if (dayState.bestShots === null || totalShots < dayState.bestShots) {
        dayState.bestShots = totalShots;
        isNewRecord = true;
      }

      const existing = dayState.speedEntries.find(
        (e) => e.username === username
      );
      if (!existing) {
        dayState.speedEntries.push({ username, elapsedMs });
      } else if (elapsedMs < existing.elapsedMs) {
        existing.elapsedMs = elapsedMs;
      }
    }

    const matchedRun =
      ALL_DAILY_RUNS.find((r) => r.id === payload.runId) || today;
    matchedRun.stages.forEach((stg, idx) => {
      const shots = stageShots[idx] || 1;
      if (!localArchive[stg.id] || shots < localArchive[stg.id].bestShots) {
        localArchive[stg.id] = { bestShots: shots };
      }
    });

    sendJson(res, 200, {
      success: true,
      streak: { current: localStreak.current, best: localStreak.best },
      isNewRecord,
      swiftClear,
      stats: buildStats(dayState),
      speedStats: buildSpeedStats(dayState, elapsedMs, username),
      archiveProgress: localArchive,
    });
    return;
  }

  if (reqUrl === '/api/share-comment' && req.method === 'POST') {
    sendJson(res, 200, {
      success: true,
      message:
        'Local preview mode: scorecard validated (comment posting activates on Reddit).',
    });
    return;
  }

  if (reqUrl === '/' || reqUrl === '/game') {
    reqUrl = '/game.html';
  } else if (reqUrl === '/splash') {
    reqUrl = '/splash.html';
  }

  const filePath = path.join(CLIENT_DIR, reqUrl);
  if (!filePath.startsWith(CLIENT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      const fallbackPath = path.join(CLIENT_DIR, 'game.html');
      fs.readFile(fallbackPath, (readErr, content) => {
        if (readErr) {
          res.writeHead(404);
          res.end('Not found');
        } else {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
          res.end(content);
        }
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Server error');
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      }
    });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `Chainshot local dev server running at http://localhost:${PORT}/game.html`
  );
});
