import type {
  HitEvent,
  Level,
  ShotConfig,
  SimulationResult,
  Target,
  Vec2,
} from '../types.js';
import {
  BALL_RADIUS,
  BALL_SPEED,
  LAUNCHER_POS,
  MAX_FLIGHT_SEC,
  PORTAL_COOLDOWN_SEC,
  traceFirstImpact,
} from './collision.js';
import { add, fromAngleDeg, norm, reflect, scale } from './vec2.js';

export type SimTargetState = Omit<Target, 'hp'> & {
  hp: 0 | 1 | 2;
  alive: boolean;
};

export type SimState = {
  pos: Vec2;
  vel: Vec2;
  timeSec: number;
  bounces: number;
  portalCooldown: number;
  targets: SimTargetState[];
  hitTimeline: HitEvent[];
  trajectory: Vec2[];
  ended: boolean;
  endReason: 'cleared' | 'max_bounces' | 'out_of_bounds' | 'timeout';
};

const MAX_IMPACTS_PER_STEP = 32;

export function createSimState(level: Level, shot: ShotConfig): SimState {
  const dir = fromAngleDeg(shot.angleDeg);
  return {
    pos: { x: LAUNCHER_POS.x, y: LAUNCHER_POS.y },
    vel: scale(norm(dir), BALL_SPEED),
    timeSec: 0,
    bounces: 0,
    portalCooldown: 0,
    targets: level.targets.map((t) => ({
      ...t,
      pos: { x: t.pos.x, y: t.pos.y },
      alive: t.hp > 0,
    })),
    hitTimeline: [],
    trajectory: [{ x: LAUNCHER_POS.x, y: LAUNCHER_POS.y }],
    ended: false,
    endReason: 'timeout',
  };
}

/**
 * Advances simulation state over dt seconds via event-driven analytic TOI physics.
 * Returns newly emitted HitEvents during this interval for audio/particle hooks.
 */
export function advancePhysics(
  state: SimState,
  level: Level,
  dt: number
): HitEvent[] {
  if (state.ended || dt <= 0) return [];

  const stepEvents: HitEvent[] = [];
  let dRemaining = Math.max(0, dt) * BALL_SPEED;
  let impacts = 0;

  while (dRemaining > 1e-9 && !state.ended && impacts < MAX_IMPACTS_PER_STEP) {
    const portalActive = state.portalCooldown <= 0;
    const maxSegDist = portalActive
      ? dRemaining
      : Math.min(dRemaining, state.portalCooldown * BALL_SPEED);
    const dir = norm(state.vel);

    const hit = traceFirstImpact(
      state.pos,
      dir,
      state.targets,
      level.deflectors,
      level.portals,
      portalActive
    );

    const traveledDist =
      hit !== null && hit.dist <= maxSegDist ? hit.dist : maxSegDist;
    const elapsedSec = traveledDist / BALL_SPEED;

    state.timeSec += elapsedSec;
    if (state.portalCooldown > 0) {
      const nextCooldown = Math.max(0, state.portalCooldown - elapsedSec);
      state.portalCooldown = nextCooldown < 1e-9 ? 0 : nextCooldown;
    }
    dRemaining -= traveledDist;

    if (hit === null || hit.dist > maxSegDist) {
      state.pos = add(state.pos, scale(dir, traveledDist));
      continue;
    }

    impacts += 1;

    if (hit.kind === 'bounds_fail') {
      state.pos = { x: hit.point.x, y: hit.point.y };
      const evt: HitEvent = {
        timeSec: state.timeSec,
        kind: 'bounds_fail',
        pos: { x: hit.contactPoint.x, y: hit.contactPoint.y },
      };
      stepEvents.push(evt);
      state.hitTimeline.push(evt);
      state.trajectory.push({ x: hit.point.x, y: hit.point.y });
      state.ended = true;
      state.endReason = 'out_of_bounds';
      break;
    }

    if (hit.kind === 'portal' && hit.portalMatch) {
      const { exit } = hit.portalMatch;
      const exitNormal = norm(exit.exitDir);
      const exitPos = add(
        exit.pos,
        scale(exitNormal, exit.radius + BALL_RADIUS + 2)
      );

      const entryEvt: HitEvent = {
        timeSec: state.timeSec,
        kind: 'portal',
        pos: { x: hit.contactPoint.x, y: hit.contactPoint.y },
        portalExitPos: { x: exit.pos.x, y: exit.pos.y },
      };
      stepEvents.push(entryEvt);
      state.hitTimeline.push(entryEvt);
      state.trajectory.push({ x: hit.point.x, y: hit.point.y });
      state.trajectory.push({ x: exitPos.x, y: exitPos.y });

      state.pos = exitPos;
      state.vel = scale(exitNormal, BALL_SPEED);
      state.portalCooldown = PORTAL_COOLDOWN_SEC;
      continue;
    }

    // Solid impact (wall, deflector, target)
    const escapeDist = hit.dist < 1e-5 ? 1e-3 : 1e-4;
    state.pos = add(hit.point, scale(hit.normal, escapeDist));
    state.vel = scale(norm(reflect(state.vel, hit.normal)), BALL_SPEED);
    state.bounces += 1;
    state.trajectory.push({ x: hit.point.x, y: hit.point.y });

    if (hit.kind === 'target' && hit.targetId) {
      const target = state.targets.find((t) => t.id === hit.targetId);
      let destroyed = false;
      if (target) {
        target.hp = target.hp === 2 ? 1 : 0;
        target.alive = target.hp > 0;
        destroyed = !target.alive;
      }
      const evt: HitEvent = {
        timeSec: state.timeSec,
        kind: 'target',
        pos: { x: hit.contactPoint.x, y: hit.contactPoint.y },
        targetId: hit.targetId,
        targetDestroyed: destroyed,
      };
      stepEvents.push(evt);
      state.hitTimeline.push(evt);
    } else {
      const evt: HitEvent = {
        timeSec: state.timeSec,
        kind: hit.kind,
        pos: { x: hit.contactPoint.x, y: hit.contactPoint.y },
      };
      stepEvents.push(evt);
      state.hitTimeline.push(evt);
    }

    // Immediate termination precedence per impact: cleared -> max_bounces -> timeout
    const remaining = state.targets.some((t) => t.alive);
    if (!remaining && state.targets.length > 0) {
      state.ended = true;
      state.endReason = 'cleared';
    } else if (state.bounces > level.maxBounces) {
      state.ended = true;
      state.endReason = 'max_bounces';
    } else if (state.timeSec >= MAX_FLIGHT_SEC) {
      state.ended = true;
      state.endReason = 'timeout';
    }
  }

  if (!state.ended && state.timeSec >= MAX_FLIGHT_SEC) {
    state.ended = true;
    state.endReason = 'timeout';
    state.trajectory.push({ x: state.pos.x, y: state.pos.y });
  }

  return stepEvents;
}

/**
 * Executes a full deterministic shot simulation headlessly.
 */
export function simulateShot(level: Level, shot: ShotConfig): SimulationResult {
  const state = createSimState(level, shot);

  while (!state.ended) {
    advancePhysics(state, level, 1 / 60);
  }

  const targetsHit = state.targets.filter((t) => !t.alive).length;
  return {
    cleared: state.endReason === 'cleared',
    targetsHit,
    totalTargets: state.targets.length,
    bounces: state.bounces,
    endReason: state.endReason,
    hitTimeline: state.hitTimeline,
    trajectory: state.trajectory,
  };
}
