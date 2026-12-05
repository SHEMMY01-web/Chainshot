/**
 * Sub-degree precision aim steering with C^1 continuous smoothstep velocity
 * sensitivity and rolling time-window pre-liftoff capacitive stabilization.
 */

export const STEERING_THRESHOLDS = {
  MIN_SPEED_PX_MS: 0.12,
  MAX_SPEED_PX_MS: 0.85,
  TOUCH_MIN_GAIN_DEG_PX: 0.04,
  TOUCH_MAX_GAIN_DEG_PX: 0.95,
  MOUSE_MIN_GAIN_DEG_PX: 0.12,
  MOUSE_MAX_GAIN_DEG_PX: 0.85,
  MIN_DT_SEC: 0.008,
  FALLBACK_DT_SEC: 0.016,
  LIFTOFF_WINDOW_MS: 45,
  STEADY_LOOKBACK_MIN_MS: 16,
  STEADY_LOOKBACK_TARGET_MS: 35,
  TERMINAL_JUMP_DEG: 0.1,
} as const;

/**
 * Computes direct aim angle in degrees from launcher origin toward
 * target logical pointer position (px, py).
 * Clamps result to valid arena launch range [-170, -10].
 *
 * In standard screen coordinates (y increases downward), launcher is at (180, 520).
 * Touching directly above (180, 200) -> dy = -320, dx = 0 -> atan2(-320, 0) = -90° (straight up).
 * Touching top-right (260, 440) -> dy = -80, dx = 80 -> -45°.
 * Touching top-left (100, 440) -> dy = -80, dx = -80 -> -135°.
 */
export const GLIDE_CONFIG = {
  MIN_RATE: 22,
  MAX_RATE: 42,
  SNAP_EPSILON_DEG: 0.02,
  NEAR_LAUNCHER_RADIUS: 36,
  MIN_CUSHION_FACTOR: 0.22,
} as const;

export function computeAdaptiveGlideRate(
  speedPxMs: number,
  pointerDistLogical: number
): number {
  const safeSpeed = Number.isFinite(speedPxMs) ? Math.max(0, speedPxMs) : 0;
  const safeDist = Number.isFinite(pointerDistLogical)
    ? Math.max(0, pointerDistLogical)
    : 120;
  const speedBlend = smoothstep(0.04, 0.35, safeSpeed);
  const distBlend = smoothstep(24, 140, safeDist);
  const blend = Math.max(speedBlend, distBlend * 0.7);
  return (
    GLIDE_CONFIG.MIN_RATE +
    blend * (GLIDE_CONFIG.MAX_RATE - GLIDE_CONFIG.MIN_RATE)
  );
}

export function stepExponentialAngleGlide(
  currentAngleDeg: number,
  targetAngleDeg: number,
  dtSec: number,
  glideRate: number
): number {
  const diff = targetAngleDeg - currentAngleDeg;
  if (Math.abs(diff) < GLIDE_CONFIG.SNAP_EPSILON_DEG) {
    return targetAngleDeg;
  }
  const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? Math.min(0.05, dtSec) : 0;
  const safeRate = Number.isFinite(glideRate) && glideRate > 0 ? glideRate : GLIDE_CONFIG.MIN_RATE;
  const alpha = 1 - Math.exp(-safeRate * safeDt);
  const next = currentAngleDeg + diff * alpha;
  if (Math.abs(targetAngleDeg - next) < GLIDE_CONFIG.SNAP_EPSILON_DEG) {
    return targetAngleDeg;
  }
  return next;
}

export function applyNearLauncherCushion(
  prevTargetAngleDeg: number,
  rawTargetAngleDeg: number,
  pointerDistLogical: number
): number {
  if (
    !Number.isFinite(pointerDistLogical) ||
    pointerDistLogical >= GLIDE_CONFIG.NEAR_LAUNCHER_RADIUS
  ) {
    return rawTargetAngleDeg;
  }
  const factor = Math.max(
    GLIDE_CONFIG.MIN_CUSHION_FACTOR,
    pointerDistLogical / GLIDE_CONFIG.NEAR_LAUNCHER_RADIUS
  );
  return prevTargetAngleDeg + (rawTargetAngleDeg - prevTargetAngleDeg) * factor;
}

export function computeDirectAimAngle(
  pointerPos: { x: number; y: number },
  launcherPos: { x: number; y: number } = { x: 180, y: 520 }
): number {
  const dx = pointerPos.x - launcherPos.x;
  const dy = pointerPos.y - launcherPos.y;
  if (dx === 0 && dy === 0) return -90;
  const rad = Math.atan2(dy, dx);
  const deg = (rad * 180) / Math.PI;
  return Math.max(-170, Math.min(-10, deg));
}

export type LiftoffSample = {
  angleDeg: number;
  timeMs: number;
  speedPxMs: number;
};

export type LiftoffBuffer = {
  addSample: (
    sampleOrAngle: LiftoffSample | number,
    timeMs?: number,
    speedPxMs?: number
  ) => void;
  push: (
    sampleOrAngle: LiftoffSample | number,
    timeMs?: number,
    speedPxMs?: number
  ) => void;
  resolveReleaseAngle: (
    terminalAngleDeg: number,
    releaseTimeMs?: number
  ) => number;
  getSamples: () => readonly LiftoffSample[];
  clear: () => void;
  readonly length: number;
};

/**
 * Standard cubic smoothstep on t in [0, 1]: 3t^2 - 2t^3.
 * C^1 continuous with zero first derivatives at t = 0 and t = 1.
 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes smoothstep-blended gain between minGain and maxGain based on velocity in px/ms.
 */
export function computeSmoothstepGain(
  speedPxMs: number,
  minSpeedPxMs: number,
  maxSpeedPxMs: number,
  minGain: number,
  maxGain: number
): number {
  if (speedPxMs <= minSpeedPxMs) return minGain;
  if (speedPxMs >= maxSpeedPxMs) return maxGain;
  const blend = smoothstep(minSpeedPxMs, maxSpeedPxMs, speedPxMs);
  return minGain + blend * (maxGain - minGain);
}

/**
 * Computes incremental aim-angle delta in degrees from horizontal pointer travel
 * in CSS pixels, applying C^1 continuous smoothstep velocity sensitivity curves.
 *
 * @param dxCssPx Horizontal pointer travel in CSS pixels
 * @param dtSec Time delta in seconds
 * @param pointerType Pointer modality ('mouse', 'touch', 'pen', etc.)
 * @returns Incremental angle delta in degrees (sub-degree precision, sign preserved)
 */
export function computeAdaptiveAngleDelta(
  dxCssPx: number,
  dtSec: number,
  pointerType: string
): number {
  if (!Number.isFinite(dxCssPx) || dxCssPx === 0) return 0;

  const safeDt =
    Number.isFinite(dtSec) && dtSec > 0
      ? dtSec
      : STEERING_THRESHOLDS.FALLBACK_DT_SEC;
  const dt = Math.max(STEERING_THRESHOLDS.MIN_DT_SEC, safeDt);
  const dtMs = dt * 1000;
  const speedPxMs = Math.abs(dxCssPx) / dtMs;

  const isMouse = pointerType === 'mouse';
  const minGain = isMouse
    ? STEERING_THRESHOLDS.MOUSE_MIN_GAIN_DEG_PX
    : STEERING_THRESHOLDS.TOUCH_MIN_GAIN_DEG_PX;
  const maxGain = isMouse
    ? STEERING_THRESHOLDS.MOUSE_MAX_GAIN_DEG_PX
    : STEERING_THRESHOLDS.TOUCH_MAX_GAIN_DEG_PX;

  const gain = computeSmoothstepGain(
    speedPxMs,
    STEERING_THRESHOLDS.MIN_SPEED_PX_MS,
    STEERING_THRESHOLDS.MAX_SPEED_PX_MS,
    minGain,
    maxGain
  );

  return dxCssPx * gain;
}

/**
 * Creates a sliding buffer of recent pointer aim samples bounded by a rolling
 * time window (default 45ms). When liftoff (pointerup) occurs, if prior samples
 * were in the micro-precision zone and the terminal frame exhibited a release roll/jump,
 * it locks the release angle to the pre-liftoff steady angle from ~30-40ms prior.
 */
export function createLiftoffBuffer(
  windowMs: number = STEERING_THRESHOLDS.LIFTOFF_WINDOW_MS
): LiftoffBuffer {
  let samples: LiftoffSample[] = [];

  const prune = (currentTimeMs: number): void => {
    const cutoff = currentTimeMs - windowMs;
    let firstKeepIndex = 0;
    while (firstKeepIndex < samples.length) {
      const s = samples[firstKeepIndex];
      if (s !== undefined && s.timeMs < cutoff) {
        firstKeepIndex++;
      } else {
        break;
      }
    }
    if (firstKeepIndex > 0) {
      samples = samples.slice(firstKeepIndex);
    }
  };

  const addSample = (
    sampleOrAngle: LiftoffSample | number,
    timeMs?: number,
    speedPxMs?: number
  ): void => {
    let sample: LiftoffSample;
    if (typeof sampleOrAngle === 'object' && sampleOrAngle !== null) {
      sample = {
        angleDeg: Number.isFinite(sampleOrAngle.angleDeg)
          ? sampleOrAngle.angleDeg
          : 0,
        timeMs: Number.isFinite(sampleOrAngle.timeMs)
          ? sampleOrAngle.timeMs
          : 0,
        speedPxMs: Number.isFinite(sampleOrAngle.speedPxMs)
          ? sampleOrAngle.speedPxMs
          : 0,
      };
    } else {
      sample = {
        angleDeg: Number.isFinite(sampleOrAngle) ? sampleOrAngle : 0,
        timeMs:
          typeof timeMs === 'number' && Number.isFinite(timeMs) ? timeMs : 0,
        speedPxMs:
          typeof speedPxMs === 'number' && Number.isFinite(speedPxMs)
            ? speedPxMs
            : 0,
      };
    }

    prune(sample.timeMs);
    samples.push(sample);
  };

  const resolveReleaseAngle = (
    terminalAngleDeg: number,
    releaseTimeMs?: number
  ): number => {
    const fallbackAngle = Number.isFinite(terminalAngleDeg)
      ? terminalAngleDeg
      : 0;

    if (samples.length === 0) {
      return fallbackAngle;
    }

    const lastSample = samples[samples.length - 1];
    if (lastSample === undefined) {
      return fallbackAngle;
    }

    const now =
      typeof releaseTimeMs === 'number' && Number.isFinite(releaseTimeMs)
        ? releaseTimeMs
        : lastSample.timeMs;

    prune(now);

    if (samples.length === 0) {
      return fallbackAngle;
    }

    // Samples preceding the terminal liftoff window (>= 16ms prior to release)
    const precedingSamples = samples.filter((s) => {
      const age = now - s.timeMs;
      return (
        age >= STEERING_THRESHOLDS.STEADY_LOOKBACK_MIN_MS && age <= windowMs
      );
    });

    if (precedingSamples.length === 0) {
      return fallbackAngle;
    }

    // Must have been in micro-precision zone (< 0.12 px/ms) during preceding steady window
    const wasMicroAiming = precedingSamples.every(
      (s) => s.speedPxMs < STEERING_THRESHOLDS.MIN_SPEED_PX_MS
    );
    if (!wasMicroAiming) {
      // Intentional fast swipe or rapid movement: allow committed terminal release angle
      return fallbackAngle;
    }

    // Locate pre-liftoff steady sample closest to ~35ms prior (target: 30-40ms prior)
    const firstSteady = precedingSamples[0];
    if (firstSteady === undefined) {
      return fallbackAngle;
    }

    let steadySample = firstSteady;
    let minDiff = Math.abs(
      now -
        firstSteady.timeMs -
        STEERING_THRESHOLDS.STEADY_LOOKBACK_TARGET_MS
    );

    for (let i = 1; i < precedingSamples.length; i++) {
      const candidate = precedingSamples[i];
      if (candidate !== undefined) {
        const diff = Math.abs(
          now -
            candidate.timeMs -
            STEERING_THRESHOLDS.STEADY_LOOKBACK_TARGET_MS
        );
        if (diff < minDiff) {
          minDiff = diff;
          steadySample = candidate;
        }
      }
    }

    const steadyAngle = steadySample.angleDeg;

    // Detect terminal release jump:
    // 1. Any terminal frame (< 16ms) exhibited a speed spike >= 0.12 px/ms
    // 2. Terminal angle jumped >= 0.1° from the last recorded sample or steady angle
    const terminalSamples = samples.filter(
      (s) => now - s.timeMs < STEERING_THRESHOLDS.STEADY_LOOKBACK_MIN_MS
    );
    const hasSpeedSpike = terminalSamples.some(
      (s) => s.speedPxMs >= STEERING_THRESHOLDS.MIN_SPEED_PX_MS
    );
    const terminalSampleJump = terminalSamples.some(
      (s) =>
        Math.abs(s.angleDeg - steadyAngle) >=
        STEERING_THRESHOLDS.TERMINAL_JUMP_DEG
    );
    const terminalAngleJump =
      Math.abs(fallbackAngle - steadyAngle) >=
      STEERING_THRESHOLDS.TERMINAL_JUMP_DEG;

    const hasSuddenReleaseJump =
      hasSpeedSpike || terminalSampleJump || terminalAngleJump;

    if (hasSuddenReleaseJump) {
      return steadyAngle;
    }

    return fallbackAngle;
  };

  return {
    addSample,
    push: addSample,
    resolveReleaseAngle,
    getSamples: () => [...samples],
    clear: () => {
      samples = [];
    },
    get length() {
      return samples.length;
    },
  };
}
