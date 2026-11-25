import type { CutStroke, Point2D } from '../types.js';
import {
  ActiveBox,
  GRID_SIZE,
  gridToNorm,
  normToGrid,
} from './mask.js';

export interface ConnectedComponent {
  id: number;
  pixelIndices: number[];
  touchesCrease: boolean;
  centroidGrid: Point2D;
  centroidNorm: Point2D;
  side: 'left' | 'right';
  pixelCount: number;
}

/**
 * Evaluates points along a quadratic bezier curve B(t) = (1-t)^2 P0 + 2(1-t)t Pc + t^2 P1
 */
export function sampleQuadraticBezier(
  p0: Point2D,
  pc: Point2D,
  p1: Point2D,
  steps: number = 40
): Point2D[] {
  const points: Point2D[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * p0.x + 2 * inv * t * pc.x + t * t * p1.x;
    const y = inv * inv * p0.y + 2 * inv * t * pc.y + t * t * p1.y;
    points.push({ x, y });
  }
  return points;
}

/**
 * Determines whether a 2D point (in normalized coordinates) lies to the
 * 'left' or 'right' of a directed CutStroke.
 */
export function getStrokeSideForPoint(stroke: CutStroke, pt: Point2D): 'left' | 'right' {
  if (stroke.kind === 'curve' && stroke.control) {
    const p0 = stroke.start;
    const pc = stroke.control;
    const p1 = stroke.end;

    // Find closest parameter t on curve to pt
    let bestT = 0;
    let bestDistSq = Infinity;
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const inv = 1 - t;
      const x = inv * inv * p0.x + 2 * inv * t * pc.x + t * t * p1.x;
      const y = inv * inv * p0.y + 2 * inv * t * pc.y + t * t * p1.y;
      const d = (pt.x - x) ** 2 + (pt.y - y) ** 2;
      if (d < bestDistSq) {
        bestDistSq = d;
        bestT = t;
      }
    }

    const inv = 1 - bestT;
    const tx = 2 * inv * (pc.x - p0.x) + 2 * bestT * (p1.x - pc.x);
    const ty = 2 * inv * (pc.y - p0.y) + 2 * bestT * (p1.y - pc.y);
    const cx = inv * inv * p0.x + 2 * inv * bestT * pc.x + bestT * bestT * p1.x;
    const cy = inv * inv * p0.y + 2 * inv * bestT * pc.y + bestT * bestT * p1.y;

    const cross = tx * (pt.y - cy) - ty * (pt.x - cx);
    return cross > 0 ? 'left' : 'right';
  } else {
    const cross =
      (stroke.end.x - stroke.start.x) * (pt.y - stroke.start.y) -
      (stroke.end.y - stroke.start.y) * (pt.x - stroke.start.x);
    return cross > 0 ? 'left' : 'right';
  }
}

/**
 * Extends a straight line segment along its ray to intersect the active box boundary
 * if it doesn't already reach an edge.
 */
function extendSegmentToBoundary(
  p0: Point2D,
  p1: Point2D,
  box: ActiveBox
): { p0: Point2D; p1: Point2D } {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
    return { p0, p1 };
  }

  // Check if p1 needs extension to boundary
  const candidatesForward: number[] = [];
  if (dx > 0) candidatesForward.push((box.maxX - p0.x) / dx);
  if (dx < 0) candidatesForward.push((box.minX - p0.x) / dx);
  if (dy > 0) candidatesForward.push((box.maxY - p0.y) / dy);
  if (dy < 0) candidatesForward.push((box.minY - p0.y) / dy);

  const forwardValid = candidatesForward.filter((t) => t >= 0.99);
  let extP1 = p1;
  if (forwardValid.length > 0) {
    const t = Math.min(...forwardValid);
    extP1 = {
      x: Math.round(p0.x + t * dx),
      y: Math.round(p0.y + t * dy),
    };
  }

  return { p0, p1: extP1 };
}

/**
 * Bresenham line rasterizer with 2px barrier thickness to prevent 4-way BFS leakage.
 */
function drawBarrierSegment(
  barrierGrid: Uint8Array,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  box: ActiveBox
): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  let cx = x0;
  let cy = y0;

  const markBarrier = (bx: number, by: number) => {
    if (bx >= box.minX && bx <= box.maxX && by >= box.minY && by <= box.maxY) {
      barrierGrid[by * GRID_SIZE + bx] = 1;
      if (bx + 1 <= box.maxX) barrierGrid[by * GRID_SIZE + (bx + 1)] = 1;
      if (by + 1 <= box.maxY) barrierGrid[(by + 1) * GRID_SIZE + bx] = 1;
      if (bx + 1 <= box.maxX && by + 1 <= box.maxY) {
        barrierGrid[(by + 1) * GRID_SIZE + (bx + 1)] = 1;
      }
    }
  };

  while (true) {
    markBarrier(cx, cy);
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
}

/**
 * Rasterizes a CutStroke as a 2px barrier within the active bounding box.
 */
export function rasterizeCutBarrier(
  stroke: CutStroke,
  box: ActiveBox
): Uint8Array {
  const barrier = new Uint8Array(GRID_SIZE * GRID_SIZE);

  let startGrid: Point2D = {
    x: normToGrid(stroke.start.x),
    y: normToGrid(stroke.start.y),
  };
  let endGrid: Point2D = {
    x: normToGrid(stroke.end.x),
    y: normToGrid(stroke.end.y),
  };

  if (stroke.kind === 'curve' && stroke.control) {
    const ctrlGrid: Point2D = {
      x: normToGrid(stroke.control.x),
      y: normToGrid(stroke.control.y),
    };
    const samples = sampleQuadraticBezier(startGrid, ctrlGrid, endGrid, 50);
    for (let i = 0; i < samples.length - 1; i++) {
      const pA = samples[i]!;
      const pB = samples[i + 1]!;
      drawBarrierSegment(
        barrier,
        Math.round(pA.x),
        Math.round(pA.y),
        Math.round(pB.x),
        Math.round(pB.y),
        box
      );
    }
  } else {
    // Extend straight line to box boundary so cuts completely bisect the paper
    const extended = extendSegmentToBoundary(startGrid, endGrid, box);
    drawBarrierSegment(
      barrier,
      Math.round(extended.p0.x),
      Math.round(extended.p0.y),
      Math.round(extended.p1.x),
      Math.round(extended.p1.y),
      box
    );
  }

  return barrier;
}

/**
 * 4-Way BFS Connected Component analysis inside the active bounding box.
 */
export function findConnectedComponents(
  mask: Uint8Array,
  barrier: Uint8Array,
  box: ActiveBox,
  creaseIndices: Set<number>,
  stroke: CutStroke
): ConnectedComponent[] {
  const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const components: ConnectedComponent[] = [];
  let nextComponentId = 1;

  for (let y = box.minY; y <= box.maxY; y++) {
    for (let x = box.minX; x <= box.maxX; x++) {
      const idx = y * GRID_SIZE + x;
      if (mask[idx] === 0 || visited[idx] === 1 || barrier[idx] === 1) {
        continue;
      }

      const queue = [idx];
      visited[idx] = 1;
      const pixelIndices: number[] = [];
      let sumX = 0;
      let sumY = 0;
      let touchesCrease = false;

      let head = 0;
      while (head < queue.length) {
        const curIdx = queue[head++]!;
        pixelIndices.push(curIdx);

        const cy = Math.floor(curIdx / GRID_SIZE);
        const cx = curIdx % GRID_SIZE;
        sumX += cx;
        sumY += cy;

        if (creaseIndices.has(curIdx)) {
          touchesCrease = true;
        }

        const neighbors = [
          { nx: cx + 1, ny: cy },
          { nx: cx - 1, ny: cy },
          { nx: cx, ny: cy + 1 },
          { nx: cx, ny: cy - 1 },
        ];

        for (const { nx, ny } of neighbors) {
          if (nx >= box.minX && nx <= box.maxX && ny >= box.minY && ny <= box.maxY) {
            const nIdx = ny * GRID_SIZE + nx;
            if (mask[nIdx]! > 0 && visited[nIdx] === 0 && barrier[nIdx] === 0) {
              visited[nIdx] = 1;
              queue.push(nIdx);
            }
          }
        }
      }

      if (pixelIndices.length > 0) {
        const centroidGrid: Point2D = {
          x: sumX / pixelIndices.length,
          y: sumY / pixelIndices.length,
        };
        const centroidNorm: Point2D = {
          x: gridToNorm(centroidGrid.x),
          y: gridToNorm(centroidGrid.y),
        };
        const side = getStrokeSideForPoint(stroke, centroidNorm);

        components.push({
          id: nextComponentId++,
          pixelIndices,
          touchesCrease,
          centroidGrid,
          centroidNorm,
          side,
          pixelCount: pixelIndices.length,
        });
      }
    }
  }

  return components;
}

/**
 * Applies a CutStroke to the active folded mask using connected component retention:
 * - Rasterizes 2px cut barrier
 * - Identifies all connected components via BFS
 * - Discards components matching stroke.discardSide while ensuring crease retention
 */
export function applyCutStroke(
  mask: Uint8Array,
  box: ActiveBox,
  stroke: CutStroke,
  creaseIndices: Set<number>,
  overrideKeepComponentId?: number
): { components: ConnectedComponent[]; keptComponentId: number } {
  const barrier = rasterizeCutBarrier(stroke, box);
  const components = findConnectedComponents(
    mask,
    barrier,
    box,
    creaseIndices,
    stroke
  );

  if (components.length === 0) {
    return { components: [], keptComponentId: 0 };
  }

  let keptId: number;

  if (overrideKeepComponentId !== undefined) {
    keptId = overrideKeepComponentId;
  } else {
    // Determine target side to keep (opposite of stroke.discardSide)
    const targetKeepSide = stroke.discardSide === 'left' ? 'right' : 'left';

    // 1. Find components that lie on the target keep side
    const keepCandidates = components.filter((c) => c.side === targetKeepSide);

    if (keepCandidates.length > 0) {
      // Prioritize keep candidate that touches crease, or pick largest
      const anchoredKeep = keepCandidates.filter((c) => c.touchesCrease);
      if (anchoredKeep.length > 0) {
        anchoredKeep.sort((a, b) => b.pixelCount - a.pixelCount);
        keptId = anchoredKeep[0]!.id;
      } else {
        keepCandidates.sort((a, b) => b.pixelCount - a.pixelCount);
        keptId = keepCandidates[0]!.id;
      }
    } else {
      // Fallback: Default to largest component touching an active crease
      const anchored = components.filter((c) => c.touchesCrease);
      if (anchored.length > 0) {
        anchored.sort((a, b) => b.pixelCount - a.pixelCount);
        keptId = anchored[0]!.id;
      } else {
        components.sort((a, b) => b.pixelCount - a.pixelCount);
        keptId = components[0]!.id;
      }
    }
  }

  // Clear all pixels of discarded components
  for (const comp of components) {
    if (comp.id !== keptId) {
      for (const idx of comp.pixelIndices) {
        mask[idx] = 0;
      }
    }
  }

  // Clear barrier pixels so cut leaves a clean edge
  for (let y = box.minY; y <= box.maxY; y++) {
    for (let x = box.minX; x <= box.maxX; x++) {
      const idx = y * GRID_SIZE + x;
      if (barrier[idx] === 1) {
        mask[idx] = 0;
      }
    }
  }

  return { components, keptComponentId: keptId };
}
