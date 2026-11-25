import type { RankTier } from '../types.js';
import { GRID_SIZE, TOTAL_PIXELS, cloneMask } from './mask.js';

/**
 * 1px seam-seal morphological dilation pass to eliminate any hairline raster gaps.
 * If a void pixel (0) is sandwiched between paper pixels on opposite sides
 * (left+right or top+bottom), it is sealed.
 */
export function sealSeams(mask: Uint8Array): Uint8Array {
  const sealed = cloneMask(mask);

  for (let y = 1; y < GRID_SIZE - 1; y++) {
    for (let x = 1; x < GRID_SIZE - 1; x++) {
      const idx = y * GRID_SIZE + x;
      if (mask[idx] === 0) {
        // Check horizontal bridging
        const left = mask[idx - 1]! > 0;
        const right = mask[idx + 1]! > 0;
        // Check vertical bridging
        const up = mask[(y - 1) * GRID_SIZE + x]! > 0;
        const down = mask[(y + 1) * GRID_SIZE + x]! > 0;

        if ((left && right) || (up && down)) {
          sealed[idx] = 1;
        }
      }
    }
  }

  return sealed;
}

/**
 * Applies an isometric transformation to a 256x256 mask.
 * rot: 0 = 0 deg, 1 = 90 deg cw, 2 = 180 deg, 3 = 270 deg cw
 * flipH: horizontal flip
 */
export function transformMask(
  src: Uint8Array,
  rot: 0 | 1 | 2 | 3,
  flipH: boolean = false
): Uint8Array {
  const out = new Uint8Array(TOTAL_PIXELS);

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (src[y * GRID_SIZE + x]! > 0) {
        let tx = x;
        let ty = y;

        if (flipH) {
          tx = GRID_SIZE - 1 - tx;
        }

        let fx = tx;
        let fy = ty;

        switch (rot) {
          case 0:
            fx = tx;
            fy = ty;
            break;
          case 1: // 90 deg cw: (x, y) -> (255 - y, x)
            fx = GRID_SIZE - 1 - ty;
            fy = tx;
            break;
          case 2: // 180 deg: (x, y) -> (255 - x, 255 - y)
            fx = GRID_SIZE - 1 - tx;
            fy = GRID_SIZE - 1 - ty;
            break;
          case 3: // 270 deg cw: (x, y) -> (y, 255 - x)
            fx = ty;
            fy = GRID_SIZE - 1 - tx;
            break;
        }

        out[fy * GRID_SIZE + fx] = 1;
      }
    }
  }

  return out;
}

/**
 * Calculates raw Intersection over Union (IoU) between two binary masks.
 * Returns float 0.0 .. 1.0.
 */
export function computeRawIoU(maskA: Uint8Array, maskB: Uint8Array): number {
  let intersection = 0;
  let union = 0;

  for (let i = 0; i < TOTAL_PIXELS; i++) {
    const a = maskA[i]! > 0 ? 1 : 0;
    const b = maskB[i]! > 0 ? 1 : 0;

    if (a & b) intersection++;
    if (a | b) union++;
  }

  if (union === 0) return 1.0;
  return intersection / union;
}

/**
 * Computes symmetry-aware maximum IoU across 8 isometric orientations
 * (4 rotations x 2 horizontal flip states) after applying 1px seam sealing.
 */
export function computeSymmetryAwareIoU(
  playerMask: Uint8Array,
  targetMask: Uint8Array
): number {
  const sealedPlayer = sealSeams(playerMask);
  const sealedTarget = sealSeams(targetMask);

  let bestIoU = 0;

  for (const flip of [false, true]) {
    for (const rot of [0, 1, 2, 3] as const) {
      const transformed =
        rot === 0 && !flip
          ? sealedPlayer
          : transformMask(sealedPlayer, rot, flip);
      const iou = computeRawIoU(transformed, sealedTarget);
      if (iou > bestIoU) {
        bestIoU = iou;
        if (bestIoU >= 0.999) return 1.0; // Early exit on match
      }
    }
  }

  return bestIoU;
}

/**
 * Maps raw IoU (0.0 .. 1.0) to human-friendly 0..100 score:
 * - rawIoU >= 0.95 -> 100%
 * - rawIoU >= 0.85 -> smoothly scaled from 85% to 99%
 * - rawIoU < 0.85 -> round(rawIoU * 100)
 */
export function scaleIoUToScore(rawIoU: number): number {
  if (rawIoU >= 0.95) return 100;
  if (rawIoU <= 0.0) return 0;

  if (rawIoU >= 0.85) {
    const t = (rawIoU - 0.85) / 0.1;
    return Math.min(99, Math.round(85 + t * 14));
  }

  return Math.max(0, Math.min(84, Math.round(rawIoU * 100)));
}

/**
 * Returns rank tier for a given score (0..100).
 */
export function getRankTier(score: number): RankTier {
  if (score >= 95) return 'Master Crafter';
  if (score >= 85) return 'Paper Artisan';
  if (score >= 70) return 'Clever Folder';
  if (score >= 50) return 'Quirky Cut';
  return 'Abstract Blooper';
}
