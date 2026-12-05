import type { Vec2 } from '../types.js';

export function vec(x: number, y: number): Vec2 {
  return { x, y };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function lenSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

export function len(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function norm(v: Vec2): Vec2 {
  const l = Math.hypot(v.x, v.y);
  if (l <= 1e-9) return { x: 0, y: -1 };
  return { x: v.x / l, y: v.y / l };
}

export function reflect(v: Vec2, normal: Vec2): Vec2 {
  const n = norm(normal);
  const d = dot(v, n);
  return {
    x: v.x - 2 * d * n.x,
    y: v.y - 2 * d * n.y,
  };
}

export function fromAngleDeg(angleDeg: number): Vec2 {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

/**
 * Clamps a launch angle in degrees to [-170, -10], preserving fractional values.
 */
export function clampAngleDeg(angleDeg: number): number {
  return Number.isFinite(angleDeg)
    ? Math.max(-170, Math.min(-10, angleDeg))
    : -90;
}

/**
 * Computes launcher aim angle in [-170, -10] from logical coordinates (lx, ly)
 * relative to launcher (180, 480), handling bottom-left quadrant branch wrap.
 */
export function clampLauncherAngleDeg(
  lx: number,
  ly: number,
  launcherX = 180,
  launcherY = 480
): number {
  const rawDeg = Math.atan2(ly - launcherY, lx - launcherX) * (180 / Math.PI);
  const unwrapped = rawDeg > 90 ? rawDeg - 360 : rawDeg;
  return clampAngleDeg(unwrapped);
}
