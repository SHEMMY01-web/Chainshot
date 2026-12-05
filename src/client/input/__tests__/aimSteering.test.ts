import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNearLauncherCushion,
  computeAdaptiveAngleDelta,
  computeAdaptiveGlideRate,
  computeDirectAimAngle,
  computeSmoothstepGain,
  createLiftoffBuffer,
  STEERING_THRESHOLDS,
  stepExponentialAngleGlide,
} from '../aimSteering.js';
import type { LiftoffSample } from '../aimSteering.js';

test('1. Displacement guards and sign preservation', () => {
  assert.equal(computeAdaptiveAngleDelta(0, 0.016, 'touch'), 0);
  assert.equal(computeAdaptiveAngleDelta(-0, 0.016, 'mouse'), 0);
  assert.equal(computeAdaptiveAngleDelta(Number.NaN, 0.016, 'touch'), 0);
  assert.equal(computeAdaptiveAngleDelta(Number.POSITIVE_INFINITY, 0.016, 'touch'), 0);
  assert.equal(computeAdaptiveAngleDelta(Number.NEGATIVE_INFINITY, 0.016, 'pen'), 0);

  const pos = computeAdaptiveAngleDelta(10, 0.016, 'touch');
  const neg = computeAdaptiveAngleDelta(-10, 0.016, 'touch');
  assert.ok(pos > 0);
  assert.equal(neg, -pos);
});

test('2. dtSec clamps below 0.008s and falls back safely on non-finite/non-positive values', () => {
  assert.equal(
    computeAdaptiveAngleDelta(2, 0.001, 'touch'),
    computeAdaptiveAngleDelta(2, 0.008, 'touch')
  );
  assert.equal(
    computeAdaptiveAngleDelta(2, Number.NaN, 'touch'),
    computeAdaptiveAngleDelta(2, 0.016, 'touch')
  );
  assert.equal(
    computeAdaptiveAngleDelta(3, Number.POSITIVE_INFINITY, 'mouse'),
    computeAdaptiveAngleDelta(3, 0.016, 'mouse')
  );
  assert.equal(
    computeAdaptiveAngleDelta(3, 0, 'mouse'),
    computeAdaptiveAngleDelta(3, 0.016, 'mouse')
  );
  assert.equal(
    computeAdaptiveAngleDelta(3, -0.05, 'mouse'),
    computeAdaptiveAngleDelta(3, 0.016, 'mouse')
  );
});

test('3. Smoothstep velocity sensitivity transfer function: micro, mid, and fast zones', () => {
  const dt = 0.016;
  const dtMs = dt * 1000; // 16ms

  // Low-velocity zone (v <= 0.12 px/ms):
  // At dt = 16ms, v <= 0.12 px/ms corresponds to dx <= 1.92px
  for (const v of [0.01, 0.05, 0.10, 0.12]) {
    const dx = v * dtMs;
    const touchDelta = computeAdaptiveAngleDelta(dx, dt, 'touch');
    const touchGain = touchDelta / dx;
    assert.ok(
      Math.abs(touchGain - 0.04) < 1e-9,
      `Touch low-velocity gain expected 0.04, got ${touchGain} at v=${v}`
    );

    const mouseDelta = computeAdaptiveAngleDelta(dx, dt, 'mouse');
    const mouseGain = mouseDelta / dx;
    assert.ok(
      Math.abs(mouseGain - 0.12) < 1e-9,
      `Mouse low-velocity gain expected 0.12, got ${mouseGain} at v=${v}`
    );
  }

  // High-velocity zone (v >= 0.85 px/ms):
  // Clamped at 0.95°/px for touch, 0.85°/px for mouse
  for (const v of [0.85, 1.0, 2.5, 8.0]) {
    const dx = v * dtMs;
    const touchDelta = computeAdaptiveAngleDelta(dx, dt, 'touch');
    const touchGain = touchDelta / dx;
    assert.ok(
      Math.abs(touchGain - 0.95) < 1e-9,
      `Touch high-velocity gain expected 0.95, got ${touchGain} at v=${v}`
    );

    const mouseDelta = computeAdaptiveAngleDelta(dx, dt, 'mouse');
    const mouseGain = mouseDelta / dx;
    assert.ok(
      Math.abs(mouseGain - 0.85) < 1e-9,
      `Mouse high-velocity gain expected 0.85, got ${mouseGain} at v=${v}`
    );
  }

  // Mid-velocity zone (0.12 < v < 0.85 px/ms): smoothstep blend from low to high
  const midV = (0.12 + 0.85) / 2; // 0.485 px/ms -> normalized t = 0.5 -> smoothstep(0.5) = 0.5
  const midDx = midV * dtMs;

  const expectedTouchMidGain = 0.04 + 0.5 * (0.95 - 0.04); // 0.495
  const touchMidGain = computeAdaptiveAngleDelta(midDx, dt, 'touch') / midDx;
  assert.ok(
    Math.abs(touchMidGain - expectedTouchMidGain) < 1e-9,
    `Touch mid-velocity midpoint gain expected ${expectedTouchMidGain}, got ${touchMidGain}`
  );

  const expectedMouseMidGain = 0.12 + 0.5 * (0.85 - 0.12); // 0.485
  const mouseMidGain = computeAdaptiveAngleDelta(midDx, dt, 'mouse') / midDx;
  assert.ok(
    Math.abs(mouseMidGain - expectedMouseMidGain) < 1e-9,
    `Mouse mid-velocity midpoint gain expected ${expectedMouseMidGain}, got ${mouseMidGain}`
  );

  // Pen and fallback pointer types adopt touch tuning
  for (const ptr of ['pen', 'stylus', 'unknown', '']) {
    assert.equal(
      computeAdaptiveAngleDelta(5, dt, ptr),
      computeAdaptiveAngleDelta(5, dt, 'touch')
    );
  }
});

test('4. C^1 continuity: value continuity and smooth first derivatives across velocity boundaries', () => {
  const vMin = 0.12;
  const vMax = 0.85;
  const eps = 1e-6;
  const h = 1e-4;

  // Boundary 1: vMin = 0.12 px/ms
  const touchGainBelowMin = computeSmoothstepGain(vMin - eps, vMin, vMax, 0.04, 0.95);
  const touchGainAtMin = computeSmoothstepGain(vMin, vMin, vMax, 0.04, 0.95);
  const touchGainAboveMin = computeSmoothstepGain(vMin + eps, vMin, vMax, 0.04, 0.95);
  assert.ok(Math.abs(touchGainBelowMin - touchGainAtMin) < 1e-8);
  assert.ok(Math.abs(touchGainAboveMin - touchGainAtMin) < 1e-8);

  // Numerical derivative at vMin from the right: should approach 0 (C^1 zero derivative)
  const derivRightAtMin =
    (computeSmoothstepGain(vMin + h, vMin, vMax, 0.04, 0.95) - touchGainAtMin) / h;
  assert.ok(
    derivRightAtMin < 1e-3,
    `Derivative at vMin expected ~0, got ${derivRightAtMin}`
  );

  // Boundary 2: vMax = 0.85 px/ms
  const touchGainBelowMax = computeSmoothstepGain(vMax - eps, vMin, vMax, 0.04, 0.95);
  const touchGainAtMax = computeSmoothstepGain(vMax, vMin, vMax, 0.04, 0.95);
  const touchGainAboveMax = computeSmoothstepGain(vMax + eps, vMin, vMax, 0.04, 0.95);
  assert.ok(Math.abs(touchGainBelowMax - touchGainAtMax) < 1e-8);
  assert.ok(Math.abs(touchGainAboveMax - touchGainAtMax) < 1e-8);

  // Numerical derivative at vMax from the left: should approach 0 (C^1 zero derivative)
  const derivLeftAtMax =
    (touchGainAtMax - computeSmoothstepGain(vMax - h, vMin, vMax, 0.04, 0.95)) / h;
  assert.ok(
    derivLeftAtMax < 1e-3,
    `Derivative at vMax expected ~0, got ${derivLeftAtMax}`
  );

  // Monotonicity check across fine increments from 0 to 1.5 px/ms
  let prevTouchGain = 0;
  let prevMouseGain = 0;
  for (let v = 0; v <= 1.5; v += 0.01) {
    const tGain = computeSmoothstepGain(v, vMin, vMax, 0.04, 0.95);
    const mGain = computeSmoothstepGain(v, vMin, vMax, 0.12, 0.85);
    assert.ok(tGain >= prevTouchGain - 1e-12, `Touch gain non-monotonic at v=${v}`);
    assert.ok(mGain >= prevMouseGain - 1e-12, `Mouse gain non-monotonic at v=${v}`);
    prevTouchGain = tGain;
    prevMouseGain = mGain;
  }
});

test('5. Sub-degree precision: retains continuous floating point precision', () => {
  const delta1 = computeAdaptiveAngleDelta(0.5, 0.016, 'touch');
  const delta2 = computeAdaptiveAngleDelta(0.75, 0.016, 'touch');
  assert.notEqual(delta1, Math.round(delta1));
  assert.notEqual(delta2, Math.round(delta2));
  assert.ok(Math.abs(delta1 - 0.02) < 1e-6);
  assert.ok(Math.abs(delta2 - 0.03) < 1e-6);
});

test('6. LiftoffBuffer: steady hold followed by terminal roll clamps to pre-liftoff steady angle', () => {
  const buffer = createLiftoffBuffer();

  // User steadily micro-aims at 45.0° with slow velocity (0.02 px/ms < 0.12)
  buffer.addSample({ angleDeg: 45.0, timeMs: 100, speedPxMs: 0.02 });
  buffer.addSample({ angleDeg: 45.0, timeMs: 115, speedPxMs: 0.02 });
  buffer.addSample({ angleDeg: 45.0, timeMs: 130, speedPxMs: 0.02 });

  // Terminal liftoff frame at t=145ms: finger rolls upon release, introducing a +3.2° jump and speed spike
  buffer.addSample({ angleDeg: 48.2, timeMs: 145, speedPxMs: 0.28 });

  // On pointerup at t=145ms, release angle should clamp to the steady hold angle (45.0°)
  const resolved = buffer.resolveReleaseAngle(48.2, 145);
  assert.equal(
    resolved,
    45.0,
    `Expected release angle clamped to pre-liftoff steady angle 45.0, got ${resolved}`
  );
});

test('7. LiftoffBuffer: steady hold with terminal angle jump without prior move event', () => {
  const buffer = createLiftoffBuffer();

  // Micro-aim samples up to 135ms
  buffer.push(42.5, 100, 0.03);
  buffer.push(42.5, 115, 0.03);
  buffer.push(42.5, 130, 0.03);

  // Terminal pointerup event at 145ms with sudden jump to 46.0°
  const resolved = buffer.resolveReleaseAngle(46.0, 145);
  assert.equal(resolved, 42.5);
});

test('8. LiftoffBuffer: fast intentional swipe allows terminal release angle', () => {
  const buffer = createLiftoffBuffer();

  // Fast intentional swipe: speeds are all well above micro zone (>= 0.12 px/ms)
  buffer.addSample({ angleDeg: 20.0, timeMs: 100, speedPxMs: 0.65 });
  buffer.addSample({ angleDeg: 32.0, timeMs: 115, speedPxMs: 0.72 });
  buffer.addSample({ angleDeg: 45.0, timeMs: 130, speedPxMs: 0.78 });
  buffer.addSample({ angleDeg: 58.0, timeMs: 145, speedPxMs: 0.85 });

  const resolved = buffer.resolveReleaseAngle(58.0, 145);
  assert.equal(
    resolved,
    58.0,
    `Fast swipe must not clamp: expected 58.0, got ${resolved}`
  );
});

test('9. LiftoffBuffer: gentle steady release without terminal roll preserves release angle', () => {
  const buffer = createLiftoffBuffer();

  // Steady aim at 45.00°
  buffer.addSample({ angleDeg: 45.0, timeMs: 100, speedPxMs: 0.02 });
  buffer.addSample({ angleDeg: 45.01, timeMs: 115, speedPxMs: 0.02 });
  buffer.addSample({ angleDeg: 45.02, timeMs: 130, speedPxMs: 0.02 });

  // Clean liftoff with no velocity spike and no jump
  buffer.addSample({ angleDeg: 45.03, timeMs: 145, speedPxMs: 0.02 });

  const resolved = buffer.resolveReleaseAngle(45.03, 145);
  assert.equal(
    resolved,
    45.03,
    `Clean liftoff without roll must preserve release angle, got ${resolved}`
  );
});

test('10. LiftoffBuffer: empty buffer and single sample edge cases', () => {
  const buffer = createLiftoffBuffer();

  // Empty buffer returns given terminal angle
  assert.equal(buffer.resolveReleaseAngle(37.5, 100), 37.5);
  assert.equal(buffer.resolveReleaseAngle(Number.NaN, 100), 0);

  // Single sample in buffer (no preceding window history to establish steady hold)
  buffer.push(37.5, 95, 0.02);
  assert.equal(buffer.length, 1);
  assert.equal(buffer.resolveReleaseAngle(39.0, 100), 39.0);
});

test('11. LiftoffBuffer: sliding window time pruning and clear()', () => {
  const buffer = createLiftoffBuffer(45);

  buffer.addSample({ angleDeg: 10.0, timeMs: 100, speedPxMs: 0.05 });
  buffer.addSample({ angleDeg: 12.0, timeMs: 120, speedPxMs: 0.05 });
  assert.equal(buffer.length, 2);

  // Adding sample at t=160ms should prune sample from t=100ms (160 - 45 = 115 > 100)
  buffer.addSample({ angleDeg: 15.0, timeMs: 160, speedPxMs: 0.05 });
  assert.equal(buffer.length, 2); // 120ms and 160ms remain

  const samples: readonly LiftoffSample[] = buffer.getSamples();
  assert.equal(samples[0].timeMs, 120);
  assert.equal(samples[1].timeMs, 160);

  buffer.clear();
  assert.equal(buffer.length, 0);
  assert.equal(buffer.getSamples().length, 0);
});

test('12. LiftoffBuffer: selects steady sample closest to ~35ms prior', () => {
  const buffer = createLiftoffBuffer(45);

  // t=100 (45ms prior): 40.0°
  // t=110 (35ms prior, exact target): 41.0°
  // t=120 (25ms prior): 42.0°
  buffer.push(40.0, 100, 0.02);
  buffer.push(41.0, 110, 0.02);
  buffer.push(42.0, 120, 0.02);

  // Terminal roll at t=145ms
  buffer.push(46.0, 145, 0.25);

  // Clamps to sample closest to 35ms prior (t=110ms -> 41.0°)
  assert.equal(buffer.resolveReleaseAngle(46.0, 145), 41.0);
});

test('13. computeDirectAimAngle: calculates 1:1 vector angle toward pointer position and clamps properly', () => {
  const launcher = { x: 180, y: 520 };

  // Directly vertical up
  assert.equal(computeDirectAimAngle({ x: 180, y: 200 }, launcher), -90);

  // 45 degrees up and right (dx = 100, dy = -100)
  assert.equal(computeDirectAimAngle({ x: 280, y: 420 }, launcher), -45);

  // 45 degrees up and left (dx = -100, dy = -100)
  assert.equal(computeDirectAimAngle({ x: 80, y: 420 }, launcher), -135);

  // Far right horizon clamp (below -10° is clamped to -10°)
  assert.equal(computeDirectAimAngle({ x: 350, y: 510 }, launcher), -10);

  // Far left horizon clamp (below -170° is clamped to -170°)
  assert.equal(computeDirectAimAngle({ x: 10, y: 510 }, launcher), -170);

  // Pointing straight down or below launcher clamps to nearest boundary
  const downRight = computeDirectAimAngle({ x: 280, y: 600 }, launcher);
  assert.ok(downRight >= -170 && downRight <= -10);

  // Identical point fallback
  assert.equal(computeDirectAimAngle(launcher, launcher), -90);
});

test('14. stepExponentialAngleGlide: 60Hz vs 120Hz convergence parity and 0.02° snap', () => {
  const start = -90;
  const target = -135;
  const rate = 28;

  // Simulate 100ms at 60Hz (6 frames of 1/60s)
  let angle60 = start;
  for (let i = 0; i < 6; i++) {
    angle60 = stepExponentialAngleGlide(angle60, target, 1 / 60, rate);
  }

  // Simulate 100ms at 120Hz (12 frames of 1/120s)
  let angle120 = start;
  for (let i = 0; i < 12; i++) {
    angle120 = stepExponentialAngleGlide(angle120, target, 1 / 120, rate);
  }

  // Frame-rate-independent exponential smoothing converges identically across 60Hz & 120Hz
  assert.ok(Math.abs(angle60 - angle120) < 1e-9);

  // Snaps cleanly when within 0.02°
  assert.equal(stepExponentialAngleGlide(-134.99, target, 1 / 60, rate), target);
});

test('15. applyNearLauncherCushion & computeAdaptiveGlideRate: near-launcher damping and speed scaling', () => {
  // Outside r=36: no damping
  assert.equal(applyNearLauncherCushion(-90, -120, 40), -120);

  // Inside r=36 (e.g. r=18): softly damped toward previous angle
  const damped = applyNearLauncherCushion(-90, -120, 18);
  assert.equal(damped, -105);

  // Adaptive glide rate scales smoothly between 22 (slow/close) and 42 (fast/far)
  const slowClose = computeAdaptiveGlideRate(0.01, 20);
  const fastFar = computeAdaptiveGlideRate(0.5, 160);
  assert.equal(slowClose, 22);
  assert.equal(fastFar, 42);
});
