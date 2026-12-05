import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DAILY_RUNS,
  getDailyRunByTimestamp,
  getEditionNumber,
  getUtcDayKey,
  getYesterdayRunByTimestamp,
} from '../../levels.js';
import {
  BALL_RADIUS,
  LAUNCHER_POS,
  PREVIEW_POST_BOUNCE_LEN,
  clampAngleDeg,
  clampLauncherAngleDeg,
  computeFirstBouncePreview,
  dist,
  getTargetVertices,
  norm,
  reflect,
  simulateShot,
} from '../index.js';
import type { Level } from '../../types.js';

test('1. Vector Reflection, Angle Clamping Continuity & Polygon Geometry', () => {
  const reflected = reflect({ x: 1, y: -1 }, { x: 0, y: 1 });
  assert.ok(Math.abs(reflected.x - 1) < 1e-6);
  assert.ok(Math.abs(reflected.y - 1) < 1e-6);

  // Verify bottom-left quadrant branch wrap clamps smoothly to -170, NOT -10
  assert.equal(clampLauncherAngleDeg(100, 490), -170);
  assert.equal(clampLauncherAngleDeg(260, 490), -10);
  assert.equal(clampLauncherAngleDeg(180, 200), -90);

  // Verify continuous fractional clampAngleDeg precision & non-finite fallbacks
  assert.equal(clampAngleDeg(-90.25), -90.25);
  assert.equal(clampAngleDeg(-10.05), -10.05);
  assert.equal(clampAngleDeg(-170.5), -170);
  assert.equal(clampAngleDeg(5), -10);
  assert.equal(clampAngleDeg(Number.NaN), -90);
  assert.equal(clampAngleDeg(Number.POSITIVE_INFINITY), -90);

  const sqVerts = getTargetVertices({
    id: 'sq',
    pos: { x: 100, y: 100 },
    radius: 20,
    shape: 'square',
    hp: 1,
    maxHp: 1,
  });
  assert.equal(sqVerts.length, 4);

  const hexVerts = getTargetVertices({
    id: 'hx',
    pos: { x: 100, y: 100 },
    radius: 20,
    shape: 'hexagon',
    hp: 2,
    maxHp: 2,
  });
  assert.equal(hexVerts.length, 6);
});

test('2. Out-of-Bounds Bottom Boundary Triggers Instant Reset', () => {
  const emptyLevel: Level = {
    id: 'empty',
    stage: 1,
    title: 'Empty',
    targets: [
      {
        id: 't1',
        pos: { x: 50, y: 50 },
        radius: 15,
        shape: 'circle',
        hp: 1,
        maxHp: 1,
      },
    ],
    deflectors: [],
    portals: [],
    maxBounces: 14,
    solution: { angleDeg: -90 },
  };

  // Aim down-right below launcher
  const result = simulateShot(emptyLevel, { angleDeg: 45 });
  assert.equal(result.cleared, false);
  assert.equal(result.endReason, 'out_of_bounds');
});

test('3. First-Bounce Preview Truncates Post-Impact Ray at ~110 Units & Hides Bounces 2+', () => {
  const d1 = ALL_DAILY_RUNS[0]!;
  const level = d1.stages[0];
  const preview = computeFirstBouncePreview(level, { angleDeg: -135 });

  assert.equal(preview.segments.length, 2);
  assert.ok(preview.firstImpact !== null);

  const seg1 = preview.segments[0]!;
  assert.equal(seg1[0].x, LAUNCHER_POS.x);
  assert.equal(seg1[0].y, LAUNCHER_POS.y);

  const seg2 = preview.segments[1]!;
  const seg2Len = dist(seg2[0], seg2[1]);
  assert.ok(
    seg2Len <= PREVIEW_POST_BOUNCE_LEN + 1e-6,
    `Expected post-bounce length <= ${PREVIEW_POST_BOUNCE_LEN + 1e-6}, got ${seg2Len}`
  );
  assert.ok(
    Math.abs(seg2Len - PREVIEW_POST_BOUNCE_LEN) < 1e-6,
    `Expected unobstructed post-bounce length == ${PREVIEW_POST_BOUNCE_LEN}, got ${seg2Len}`
  );
});

test('4. Termination Precedence: Clearing Final Target on Max Bounce Counts as Win', () => {
  // Place target directly above launcher; top wall doesn't need bounce if hit straight up
  const tightLevel: Level = {
    id: 'tight',
    stage: 1,
    title: 'Tight Max Bounce',
    targets: [
      {
        id: 't1',
        pos: { x: 180, y: 200 },
        radius: 20,
        shape: 'circle',
        hp: 1,
        maxHp: 1,
      },
    ],
    deflectors: [],
    portals: [],
    maxBounces: 1,
    solution: { angleDeg: -90 },
  };

  const res = simulateShot(tightLevel, { angleDeg: -90 });
  assert.equal(res.cleared, true);
  assert.equal(res.endReason, 'cleared');
  assert.equal(res.bounces, 1);
});

test('5. Deterministic Date Selectors Return Complete 3-Stage Daily Runs', () => {
  const now = Date.UTC(2026, 10, 26, 12, 0, 0);
  const today = getDailyRunByTimestamp(now);
  const yesterday = getYesterdayRunByTimestamp(now);

  assert.equal(today.stages.length, 3);
  assert.equal(yesterday.stages.length, 3);
  assert.notEqual(today.id, yesterday.id);
  assert.equal(today.dayIndex, yesterday.dayIndex + 1);
  assert.ok(BALL_RADIUS > 0);
  assert.ok(norm({ x: 3, y: 4 }).x > 0);
});

test('6. Solvability Verification Gate: 100% of 42 Levels Clear Within maxBounces (<15ms/level)', () => {
  assert.equal(ALL_DAILY_RUNS.length, 14);

  const runIds = new Set<string>();
  const stageIds = new Set<string>();
  let totalLevels = 0;
  const startMs = performance.now();

  for (const run of ALL_DAILY_RUNS) {
    assert.ok(!runIds.has(run.id), `Duplicate run id: ${run.id}`);
    runIds.add(run.id);
    assert.equal(run.stages.length, 3);
    for (const level of run.stages) {
      assert.ok(!stageIds.has(level.id), `Duplicate stage id: ${level.id}`);
      stageIds.add(level.id);
      totalLevels++;
      const res = simulateShot(level, level.solution);
      assert.equal(
        res.cleared,
        true,
        `Level ${level.id} (${level.title}) failed to clear at angle ${level.solution.angleDeg}°: endReason=${res.endReason}, hits=${res.targetsHit}/${res.totalTargets}`
      );
      assert.ok(
        res.bounces <= level.maxBounces,
        `Level ${level.id} exceeded maxBounces: ${res.bounces} > ${level.maxBounces}`
      );
    }
  }

  const elapsedMs = performance.now() - startMs;
  const avgMs = elapsedMs / totalLevels;
  console.log(
    `Validated ${totalLevels} static levels in ${elapsedMs.toFixed(2)}ms (avg ${avgMs.toFixed(2)}ms/level)`
  );
  assert.equal(totalLevels, 42);
  assert.ok(avgMs < 15, `Average simulation took ${avgMs.toFixed(2)}ms (>= 15ms limit)`);
});

test('8. Deterministic 14-Day UTC Rotation Produces 14 Distinct Runs With Zero Repeats', () => {
  const baseTs = Date.UTC(2026, 10, 24, 12, 0, 0);
  const seenRunIds = new Set<string>();
  const seenDayKeys = new Set<string>();
  const seenEditions = new Set<number>();

  for (let d = 0; d < 14; d++) {
    const ts = baseTs + d * 86400000;
    const run = getDailyRunByTimestamp(ts);
    const dayKey = getUtcDayKey(ts);
    const edition = getEditionNumber(ts);
    seenRunIds.add(run.id);
    seenDayKeys.add(dayKey);
    seenEditions.add(edition);
  }

  assert.equal(seenRunIds.size, 14);
  assert.equal(seenDayKeys.size, 14);
  assert.equal(seenEditions.size, 14);
});

test('7. Differential Sweep Parity (0.1° Step): Preview vs Simulation Align < 1e-4 Across [-170°, -10°]', () => {
  const representativeStages: Level[] = [
    ALL_DAILY_RUNS[0]!.stages[0], // d1-s1: walls, circle & diamond targets
    ALL_DAILY_RUNS[0]!.stages[1], // d1-s2: angled deflectors, square/diamond/circle targets
    ALL_DAILY_RUNS[0]!.stages[2], // d1-s3: portals & hexagon armored target
    ALL_DAILY_RUNS[1]!.stages[1], // d2-s2: shared-vertex wedge deflectors & hexagon targets
    ALL_DAILY_RUNS[3]!.stages[2], // d4-s3: diamond + square + circle + angled deflectors
    ALL_DAILY_RUNS[6]!.stages[2], // d7-s3: non-unit portal exitDir & vertical deflectors
  ];

  let checkedAngles = 0;
  for (const level of representativeStages) {
    for (let tenths = -1700; tenths <= -100; tenths++) {
      const angleDeg = tenths / 10;
      const preview = computeFirstBouncePreview(level, { angleDeg });
      const sim = simulateShot(level, { angleDeg });

      assert.ok(
        preview.firstImpact !== null,
        `Expected non-null firstImpact on ${level.id} at ${angleDeg}°`
      );
      const impactPos = sim.trajectory[1];
      assert.ok(
        impactPos !== undefined,
        `Expected trajectory[1] on ${level.id} at ${angleDeg}°`
      );
      const err = dist(preview.firstImpact, impactPos);
      assert.ok(
        err < 1e-4,
        `Preview vs simulation divergence on ${level.id} at ${angleDeg}°: ${err}`
      );
      checkedAngles++;
    }
  }

  assert.equal(checkedAngles, representativeStages.length * 1601);
});
