import type { FoldAxis } from '../types.js';
import {
  ActiveBox,
  GRID_SIZE,
  cloneActiveBox,
  cloneMask,
  setPixel,
} from './mask.js';

export interface FoldStepRecord {
  axis: FoldAxis;
  boxBefore: ActiveBox;
  boxAfter: ActiveBox;
  creasePixelIndices: number[]; // Flat indices (y * 256 + x) of the fold line
}

/**
 * Validates if a diagonal fold is allowed on the current active bounding box.
 * Per the Active Sub-Region Diagonal Rule, diagonal folds are strictly allowed
 * only when the active bounding region is square (e.g. initial 256x256 or 128x128).
 */
export function canFoldDiagonal(box: ActiveBox): boolean {
  const width = box.maxX - box.minX + 1;
  const height = box.maxY - box.minY + 1;
  return width === height && width > 1;
}

/**
 * Applies a single fold to the mask and updates the active bounding box.
 * Clears folded-away pixels in the mask and returns the fold record for unfolding.
 */
export function applyFold(
  mask: Uint8Array,
  box: ActiveBox,
  axis: FoldAxis
): FoldStepRecord {
  const boxBefore = cloneActiveBox(box);
  const width = box.maxX - box.minX + 1;
  const height = box.maxY - box.minY + 1;
  const creaseIndices: number[] = [];

  switch (axis) {
    case 'vertical': {
      if (width < 2) {
        throw new Error(`Cannot vertically fold region of width ${width}`);
      }
      const halfWidth = Math.floor(width / 2);
      const creaseX = box.minX + halfWidth - 1;

      // Crease pixels along the vertical fold
      for (let y = box.minY; y <= box.maxY; y++) {
        creaseIndices.push(y * GRID_SIZE + creaseX);
      }

      // Clear folded-away pixels on the right half
      for (let y = box.minY; y <= box.maxY; y++) {
        for (let x = creaseX + 1; x <= box.maxX; x++) {
          mask[y * GRID_SIZE + x] = 0;
        }
      }

      box.maxX = creaseX;
      break;
    }

    case 'horizontal': {
      if (height < 2) {
        throw new Error(`Cannot horizontally fold region of height ${height}`);
      }
      const halfHeight = Math.floor(height / 2);
      const creaseY = box.minY + halfHeight - 1;

      // Crease pixels along the horizontal fold
      for (let x = box.minX; x <= box.maxX; x++) {
        creaseIndices.push(creaseY * GRID_SIZE + x);
      }

      // Clear folded-away pixels on the bottom half
      for (let y = creaseY + 1; y <= box.maxY; y++) {
        for (let x = box.minX; x <= box.maxX; x++) {
          mask[y * GRID_SIZE + x] = 0;
        }
      }

      box.maxY = creaseY;
      break;
    }

    case 'diag_tl_br': {
      if (!canFoldDiagonal(box)) {
        throw new Error(
          `diag_tl_br fold requires a square sub-region; got ${width}x${height}`
        );
      }
      const size = width;

      // Retain lower triangle (ly >= lx)
      for (let ly = 0; ly < size; ly++) {
        const y = box.minY + ly;
        for (let lx = 0; lx < size; lx++) {
          const x = box.minX + lx;
          if (lx === ly) {
            creaseIndices.push(y * GRID_SIZE + x);
          } else if (ly < lx) {
            // Folded-away upper triangle
            mask[y * GRID_SIZE + x] = 0;
          }
        }
      }
      // Bounding box dimensions remain size x size for the sub-square
      break;
    }

    case 'diag_tr_bl': {
      if (!canFoldDiagonal(box)) {
        throw new Error(
          `diag_tr_bl fold requires a square sub-region; got ${width}x${height}`
        );
      }
      const size = width;

      // Retain top-left triangle (lx + ly <= size - 1)
      for (let ly = 0; ly < size; ly++) {
        const y = box.minY + ly;
        for (let lx = 0; lx < size; lx++) {
          const x = box.minX + lx;
          if (lx + ly === size - 1) {
            creaseIndices.push(y * GRID_SIZE + x);
          } else if (lx + ly > size - 1) {
            // Folded-away bottom-right triangle
            mask[y * GRID_SIZE + x] = 0;
          }
        }
      }
      break;
    }
  }

  return {
    axis,
    boxBefore,
    boxAfter: cloneActiveBox(box),
    creasePixelIndices: creaseIndices,
  };
}

/**
 * Reverse-axis mirror unfold algorithm.
 * Iterates through foldHistory in LIFO (reverse) order and mirrors active pixels
 * across each fold axis onto the opposite half-plane using exact integer index swaps.
 */
export function reverseUnfold(
  cutMask: Uint8Array,
  foldHistory: FoldStepRecord[]
): Uint8Array {
  const unfolded = cloneMask(cutMask);

  // Unfold in reverse order of folds applied
  for (let step = foldHistory.length - 1; step >= 0; step--) {
    const record = foldHistory[step]!;
    const { axis, boxBefore } = record;
    const width = boxBefore.maxX - boxBefore.minX + 1;
    const height = boxBefore.maxY - boxBefore.minY + 1;

    switch (axis) {
      case 'vertical': {
        const halfWidth = Math.floor(width / 2);
        const creaseX = boxBefore.minX + halfWidth - 1;

        for (let y = boxBefore.minY; y <= boxBefore.maxY; y++) {
          for (let x = boxBefore.minX; x <= creaseX; x++) {
            if (unfolded[y * GRID_SIZE + x]! > 0) {
              const oppX = 2 * boxBefore.minX + width - 1 - x;
              setPixel(unfolded, oppX, y, 1);
            }
          }
        }
        break;
      }

      case 'horizontal': {
        const halfHeight = Math.floor(height / 2);
        const creaseY = boxBefore.minY + halfHeight - 1;

        for (let x = boxBefore.minX; x <= boxBefore.maxX; x++) {
          for (let y = boxBefore.minY; y <= creaseY; y++) {
            if (unfolded[y * GRID_SIZE + x]! > 0) {
              const oppY = 2 * boxBefore.minY + height - 1 - y;
              setPixel(unfolded, x, oppY, 1);
            }
          }
        }
        break;
      }

      case 'diag_tl_br': {
        const size = width;
        for (let ly = 0; ly < size; ly++) {
          for (let lx = 0; lx <= ly; lx++) {
            const currentIdx = (boxBefore.minY + ly) * GRID_SIZE + (boxBefore.minX + lx);
            if (unfolded[currentIdx]! > 0) {
              // Integer transpose: (lx, ly) -> (ly, lx)
              const oppIdx = (boxBefore.minY + lx) * GRID_SIZE + (boxBefore.minX + ly);
              unfolded[oppIdx] = 1;
            }
          }
        }
        break;
      }

      case 'diag_tr_bl': {
        const size = width;
        for (let ly = 0; ly < size; ly++) {
          for (let lx = 0; lx < size; lx++) {
            if (lx + ly <= size - 1) {
              const currentIdx = (boxBefore.minY + ly) * GRID_SIZE + (boxBefore.minX + lx);
              if (unfolded[currentIdx]! > 0) {
                // Integer anti-transpose: (lx, ly) -> (size - 1 - ly, size - 1 - lx)
                const oppLx = size - 1 - ly;
                const oppLy = size - 1 - lx;
                const oppIdx = (boxBefore.minY + oppLy) * GRID_SIZE + (boxBefore.minX + oppLx);
                unfolded[oppIdx] = 1;
              }
            }
          }
        }
        break;
      }
    }
  }

  return unfolded;
}
