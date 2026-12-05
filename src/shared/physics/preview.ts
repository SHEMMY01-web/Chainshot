import type { FirstBouncePreview, Level, ShotConfig, Vec2 } from '../types.js';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BALL_RADIUS,
  BALL_SPEED,
  LAUNCHER_POS,
  PORTAL_COOLDOWN_SEC,
  PREVIEW_POST_BOUNCE_LEN,
  traceFirstImpact,
} from './collision.js';
import { add, dist, fromAngleDeg, norm, reflect, scale } from './vec2.js';

function tracePerimeterExit(origin: Vec2, dir: Vec2): Vec2 {
  const bounds: number[] = [];
  if (dir.x < -1e-9) bounds.push((BALL_RADIUS - origin.x) / dir.x);
  if (dir.x > 1e-9) bounds.push((ARENA_WIDTH - BALL_RADIUS - origin.x) / dir.x);
  if (dir.y < -1e-9) bounds.push((BALL_RADIUS - origin.y) / dir.y);
  if (dir.y > 1e-9) bounds.push((ARENA_HEIGHT - BALL_RADIUS - origin.y) / dir.y);

  let tMin = Infinity;
  for (const t of bounds) {
    if (t > 0 && t < tMin) {
      tMin = t;
    }
  }
  return Number.isFinite(tMin)
    ? add(origin, scale(dir, tMin))
    : { x: origin.x, y: origin.y };
}

/**
 * Computes the laser sightline preview up to the 1st impact (solid surface or portal)
 * plus PREVIEW_POST_BOUNCE_LEN (110 logical units) post-impact via analytic TOI.
 * Bounces 2+ are intentionally omitted.
 */
export function computeFirstBouncePreview(
  level: Level,
  shot: ShotConfig
): FirstBouncePreview {
  const dir1 = norm(fromAngleDeg(shot.angleDeg));
  const impact1 = traceFirstImpact(
    LAUNCHER_POS,
    dir1,
    level.targets,
    level.deflectors,
    level.portals,
    level.portals.length > 0
  );

  if (impact1 === null) {
    return {
      segments: [[{ x: LAUNCHER_POS.x, y: LAUNCHER_POS.y }, tracePerimeterExit(LAUNCHER_POS, dir1)]],
      firstImpact: null,
      hitPortal: false,
    };
  }

  const seg1: [Vec2, Vec2] = [
    { x: LAUNCHER_POS.x, y: LAUNCHER_POS.y },
    { x: impact1.point.x, y: impact1.point.y },
  ];
  const firstImpact: Vec2 = { x: impact1.point.x, y: impact1.point.y };
  const hitPortal = impact1.kind === 'portal';

  if (impact1.kind === 'bounds_fail') {
    return {
      segments: [seg1],
      firstImpact,
      hitPortal: false,
    };
  }

  if (hitPortal && impact1.portalMatch) {
    const { exit } = impact1.portalMatch;
    const exitNormal = norm(exit.exitDir);
    const exitPos = add(
      exit.pos,
      scale(exitNormal, exit.radius + BALL_RADIUS + 2)
    );
    const cooldownDist = PORTAL_COOLDOWN_SEC * BALL_SPEED;

    const h1 = traceFirstImpact(
      exitPos,
      exitNormal,
      level.targets,
      level.deflectors,
      level.portals,
      false
    );
    if (h1 !== null && h1.dist <= cooldownDist) {
      return {
        segments: [seg1, [exitPos, { x: h1.point.x, y: h1.point.y }]],
        firstImpact,
        hitPortal: true,
      };
    }

    const mid = add(exitPos, scale(exitNormal, cooldownDist));
    const h2 = traceFirstImpact(
      mid,
      exitNormal,
      level.targets,
      level.deflectors,
      level.portals,
      true
    );
    const seg2End =
      h2 !== null && h2.dist <= PREVIEW_POST_BOUNCE_LEN - cooldownDist
        ? { x: h2.point.x, y: h2.point.y }
        : add(exitPos, scale(exitNormal, PREVIEW_POST_BOUNCE_LEN));

    return {
      segments: [seg1, [exitPos, seg2End]],
      firstImpact,
      hitPortal: true,
    };
  }

  const dir2 = norm(reflect(dir1, impact1.normal));
  const origin2 = add(impact1.point, scale(impact1.normal, 1e-4));
  const impact2 = traceFirstImpact(
    origin2,
    dir2,
    level.targets,
    level.deflectors,
    level.portals,
    true
  );

  const seg2End =
    impact2 !== null &&
    dist(impact1.point, impact2.point) < PREVIEW_POST_BOUNCE_LEN
      ? { x: impact2.point.x, y: impact2.point.y }
      : add(impact1.point, scale(dir2, PREVIEW_POST_BOUNCE_LEN));

  return {
    segments: [seg1, [{ x: impact1.point.x, y: impact1.point.y }, seg2End]],
    firstImpact,
    hitPortal: false,
  };
}
