import type { Deflector, HitEvent, Portal, Target, Vec2 } from '../types.js';
import { add, dot, lenSq, norm, scale, sub } from './vec2.js';

export const ARENA_WIDTH = 360;
export const ARENA_HEIGHT = 520;
export const LAUNCHER_POS: Vec2 = { x: 180, y: 480 };
export const BALL_RADIUS = 8;
export const BALL_SPEED = 640;
export const RESTITUTION = 1.0;
export const MAX_FLIGHT_SEC = 4.5;
export const DEFAULT_MAX_BOUNCES = 14;
export const PORTAL_COOLDOWN_SEC = 0.06;
export const PREVIEW_POST_BOUNCE_LEN = 110;

export type TraceableTarget = Pick<Target, 'id' | 'pos' | 'radius' | 'shape'> & {
  alive?: boolean | undefined;
};

export type RayImpactHit = {
  dist: number;
  point: Vec2;
  contactPoint: Vec2;
  normal: Vec2;
  kind: HitEvent['kind'];
  targetId?: string | undefined;
  deflectorId?: string | undefined;
  portalMatch?: { entry: Portal; exit: Portal } | undefined;
};

type CircleRayHit = {
  dist: number;
  point: Vec2;
  normal: Vec2;
};

const KIND_PRIORITY: Record<HitEvent['kind'], number> = {
  bounds_fail: 0,
  wall: 1,
  target: 2,
  deflector: 3,
  portal: 4,
};

function isBetterRayHit(
  cand: RayImpactHit,
  best: RayImpactHit | null
): boolean {
  if (!best) return true;
  const diff = cand.dist - best.dist;
  if (diff < -1e-9) return true;
  if (diff > 1e-9) return false;
  return KIND_PRIORITY[cand.kind] < KIND_PRIORITY[best.kind];
}

function resolveMatchingPortal(entry: Portal, portals: Portal[]): Portal | null {
  return portals.find((p) => p.pairId === entry.pairId && p.id !== entry.id) ?? null;
}

/**
 * Generates deterministic world-space polygon vertices for polygonal targets
 * so rendering and collision math share exact edge geometry.
 */
export function getTargetVertices(
  target: Pick<Target, 'pos' | 'radius' | 'shape'>
): Vec2[] {
  const { pos, radius, shape } = target;
  if (shape === 'square') {
    const half = radius * Math.SQRT1_2;
    return [
      { x: pos.x - half, y: pos.y - half },
      { x: pos.x + half, y: pos.y - half },
      { x: pos.x + half, y: pos.y + half },
      { x: pos.x - half, y: pos.y + half },
    ];
  }
  if (shape === 'diamond') {
    return [
      { x: pos.x, y: pos.y - radius },
      { x: pos.x + radius, y: pos.y },
      { x: pos.x, y: pos.y + radius },
      { x: pos.x - radius, y: pos.y },
    ];
  }
  if (shape === 'hexagon') {
    const verts: Vec2[] = [];
    for (let k = 0; k < 6; k++) {
      const theta = k * (Math.PI / 3);
      verts.push({
        x: pos.x + radius * Math.cos(theta),
        y: pos.y + radius * Math.sin(theta),
      });
    }
    return verts;
  }
  return [];
}

/**
 * Computes nearest analytic ray intersection against perimeter walls
 * (x = BALL_RADIUS, x = ARENA_WIDTH - BALL_RADIUS, y = BALL_RADIUS) and
 * bottom hazard (y = ARENA_HEIGHT - BALL_RADIUS), recovering at dist = 0
 * if already at or past a boundary while heading further outward.
 */
export function intersectRayWalls(
  origin: Vec2,
  dir: Vec2
): RayImpactHit | null {
  const specs: Array<{
    axis: 'x' | 'y';
    limit: number;
    sign: 1 | -1;
    normal: Vec2;
    kind: 'wall' | 'bounds_fail';
  }> = [
    { axis: 'x', limit: BALL_RADIUS, sign: 1, normal: { x: 1, y: 0 }, kind: 'wall' },
    {
      axis: 'x',
      limit: ARENA_WIDTH - BALL_RADIUS,
      sign: -1,
      normal: { x: -1, y: 0 },
      kind: 'wall',
    },
    { axis: 'y', limit: BALL_RADIUS, sign: 1, normal: { x: 0, y: 1 }, kind: 'wall' },
    {
      axis: 'y',
      limit: ARENA_HEIGHT - BALL_RADIUS,
      sign: -1,
      normal: { x: 0, y: -1 },
      kind: 'bounds_fail',
    },
  ];

  let best: RayImpactHit | null = null;
  for (const s of specs) {
    const posCoord = s.axis === 'x' ? origin.x : origin.y;
    const dirCoord = s.axis === 'x' ? dir.x : dir.y;
    // Outward speed against inward normal s.normal: dirCoord * s.sign < -1e-9
    const inwardProj = dirCoord * s.sign;
    if (inwardProj >= -1e-9) continue;

    // Already on or past the boundary heading outward
    if (posCoord * s.sign <= s.limit * s.sign) {
      const pt = { x: origin.x, y: origin.y };
      const cand: RayImpactHit = {
        dist: 0,
        point: pt,
        contactPoint: { x: pt.x, y: pt.y },
        normal: s.normal,
        kind: s.kind,
      };
      if (isBetterRayHit(cand, best)) best = cand;
      continue;
    }

    const t = (s.limit - posCoord) / dirCoord;
    if (t >= 0) {
      const pt = add(origin, scale(dir, t));
      const cand: RayImpactHit = {
        dist: t,
        point: pt,
        contactPoint: { x: pt.x, y: pt.y },
        normal: s.normal,
        kind: s.kind,
      };
      if (isBetterRayHit(cand, best)) best = cand;
    }
  }

  return best;
}

/**
 * Computes analytic ray-circle TOI for unit ray direction dir against a circle
 * of expanded radius. Recovers interior overlaps (c <= 0) at dist = 0 only
 * when moving inward against outwardNormal.
 */
export function intersectRayCircle(
  origin: Vec2,
  dir: Vec2,
  center: Vec2,
  radius: number
): CircleRayHit | null {
  const oc = sub(origin, center);
  const ocLenSq = lenSq(oc);
  const c = ocLenSq - radius * radius;

  if (c <= 0) {
    const ocLen = Math.sqrt(ocLenSq);
    const outwardNormal =
      ocLen > 1e-9
        ? { x: oc.x / ocLen, y: oc.y / ocLen }
        : { x: -dir.x, y: -dir.y };
    if (dot(dir, outwardNormal) < -1e-9) {
      return {
        dist: 0,
        point: { x: origin.x, y: origin.y },
        normal: outwardNormal,
      };
    }
    return null;
  }

  const bHalf = dot(oc, dir);
  if (bHalf >= 0) return null;

  const disc = bHalf * bHalf - c;
  if (disc < 0) return null;

  const t = Math.max(0, -bHalf - Math.sqrt(disc));
  const point = add(origin, scale(dir, t));
  return {
    dist: t,
    point,
    normal: norm(sub(point, center)),
  };
}

/**
 * Computes symmetric two-sided analytic ray-capsule TOI against segment [p1, p2]
 * with Minkowski radius. Guards interior straight-body origins and restricts
 * offset planes to exterior approach to avoid internal re-collisions near endcaps.
 */
export function intersectRayCapsule(
  origin: Vec2,
  dir: Vec2,
  p1: Vec2,
  p2: Vec2,
  radius: number
): CircleRayHit | null {
  const seg = sub(p2, p1);
  const segLenSq = lenSq(seg);
  if (segLenSq <= 1e-9) {
    return intersectRayCircle(origin, dir, p1, radius);
  }

  const segLen = Math.sqrt(segLenSq);
  const u = { x: seg.x / segLen, y: seg.y / segLen };
  const nLeft: Vec2 = { x: -u.y, y: u.x };
  const rel = sub(origin, p1);
  const s = dot(rel, u);
  const sideDist = dot(rel, nLeft);
  const dirN = dot(dir, nLeft);

  if (s >= 0 && s <= segLen && Math.abs(sideDist) <= radius) {
    const outwardNormal =
      sideDist >= 0 ? nLeft : { x: -nLeft.x, y: -nLeft.y };
    if (dot(dir, outwardNormal) < -1e-9) {
      return {
        dist: 0,
        point: { x: origin.x, y: origin.y },
        normal: outwardNormal,
      };
    }
    return null;
  }

  let best: CircleRayHit | null = null;

  for (const sideSign of [1, -1] as const) {
    const planeOffset = sideSign * radius;
    const planeDirProj = dirN * sideSign;
    if (sideDist * sideSign >= radius && planeDirProj < -1e-9) {
      const t = (planeOffset - sideDist) / dirN;
      if (t >= 0) {
        const hitPoint = add(origin, scale(dir, t));
        const sHit = dot(sub(hitPoint, p1), u);
        if (sHit >= 0 && sHit <= segLen && (!best || t < best.dist)) {
          best = {
            dist: t,
            point: hitPoint,
            normal: { x: nLeft.x * sideSign, y: nLeft.y * sideSign },
          };
        }
      }
    }
  }

  const cap1 = intersectRayCircle(origin, dir, p1, radius);
  if (cap1 && (!best || cap1.dist < best.dist)) {
    best = cap1;
  }
  const cap2 = intersectRayCircle(origin, dir, p2, radius);
  if (cap2 && (!best || cap2.dist < best.dist)) {
    best = cap2;
  }

  return best;
}

/**
 * Shared closed-form analytic ray solver across perimeter bounds, living targets,
 * deflectors, and paired portals used by both preview rendering and live physics.
 */
export function traceFirstImpact(
  origin: Vec2,
  dir: Vec2,
  targets: TraceableTarget[],
  deflectors: Deflector[],
  portals: Portal[],
  portalActive: boolean
): RayImpactHit | null {
  const unitDir = norm(dir);
  let best = intersectRayWalls(origin, unitDir);

  for (const target of targets) {
    if (target.alive === false) continue;

    if (target.shape === 'circle') {
      const hit = intersectRayCircle(
        origin,
        unitDir,
        target.pos,
        target.radius + BALL_RADIUS
      );
      if (hit) {
        const cand: RayImpactHit = {
          dist: hit.dist,
          point: hit.point,
          contactPoint: { x: target.pos.x, y: target.pos.y },
          normal: hit.normal,
          kind: 'target',
          targetId: target.id,
        };
        if (isBetterRayHit(cand, best)) best = cand;
      }
      continue;
    }

    const verts = getTargetVertices(target);
    for (let i = 0; i < verts.length; i++) {
      const v1 = verts[i];
      const v2 = verts[(i + 1) % verts.length];
      if (!v1 || !v2) continue;

      const hit = intersectRayCapsule(origin, unitDir, v1, v2, BALL_RADIUS);
      if (hit) {
        const cand: RayImpactHit = {
          dist: hit.dist,
          point: hit.point,
          contactPoint: { x: target.pos.x, y: target.pos.y },
          normal: hit.normal,
          kind: 'target',
          targetId: target.id,
        };
        if (isBetterRayHit(cand, best)) best = cand;
      }
    }
  }

  for (const d of deflectors) {
    const hit = intersectRayCapsule(origin, unitDir, d.p1, d.p2, BALL_RADIUS);
    if (hit) {
      const cand: RayImpactHit = {
        dist: hit.dist,
        point: hit.point,
        contactPoint: sub(hit.point, scale(hit.normal, BALL_RADIUS)),
        normal: hit.normal,
        kind: 'deflector',
        deflectorId: d.id,
      };
      if (isBetterRayHit(cand, best)) best = cand;
    }
  }

  if (portalActive) {
    for (const entry of portals) {
      const exit = resolveMatchingPortal(entry, portals);
      if (!exit) continue;

      const hit = intersectRayCircle(
        origin,
        unitDir,
        entry.pos,
        entry.radius + BALL_RADIUS
      );
      if (hit) {
        const cand: RayImpactHit = {
          dist: hit.dist,
          point: hit.point,
          contactPoint: { x: entry.pos.x, y: entry.pos.y },
          normal: hit.normal,
          kind: 'portal',
          portalMatch: { entry, exit },
        };
        if (isBetterRayHit(cand, best)) best = cand;
      }
    }
  }

  return best;
}
