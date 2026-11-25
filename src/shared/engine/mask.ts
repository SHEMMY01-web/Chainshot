export const GRID_SIZE = 256;
export const TOTAL_PIXELS = GRID_SIZE * GRID_SIZE; // 65,536

export interface ActiveBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Creates a blank Uint8Array of size 65,536 (256x256).
 * 0 = empty/void, 1 = paper.
 */
export function createMask(fillValue: number = 0): Uint8Array {
  const mask = new Uint8Array(TOTAL_PIXELS);
  if (fillValue !== 0) {
    mask.fill(fillValue);
  }
  return mask;
}

/**
 * Creates an initial fully-filled 256x256 square paper mask.
 */
export function createInitialPaperMask(): Uint8Array {
  return createMask(1);
}

/**
 * Clones a mask.
 */
export function cloneMask(source: Uint8Array): Uint8Array {
  const copy = new Uint8Array(TOTAL_PIXELS);
  copy.set(source);
  return copy;
}

/**
 * Returns initial full-square active bounding box [0..255] x [0..255].
 */
export function initialActiveBox(): ActiveBox {
  return {
    minX: 0,
    maxX: GRID_SIZE - 1,
    minY: 0,
    maxY: GRID_SIZE - 1,
  };
}

/**
 * Clones an ActiveBox.
 */
export function cloneActiveBox(box: ActiveBox): ActiveBox {
  return { ...box };
}

/**
 * Helper to get pixel value at (x, y). Returns 0 if out of bounds.
 */
export function getPixel(mask: Uint8Array, x: number, y: number): number {
  if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) {
    return 0;
  }
  return mask[y * GRID_SIZE + x] ?? 0;
}

/**
 * Helper to set pixel value at (x, y). Safe boundary check.
 */
export function setPixel(mask: Uint8Array, x: number, y: number, value: number): void {
  if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
    mask[y * GRID_SIZE + x] = value;
  }
}

/**
 * Counts total filled paper pixels (value > 0).
 */
export function countFilledPixels(mask: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < TOTAL_PIXELS; i++) {
    if (mask[i]! > 0) {
      count++;
    }
  }
  return count;
}

/**
 * Returns filled coverage as a fraction of total canvas (0.0 .. 1.0).
 */
export function getCoverageRatio(mask: Uint8Array): number {
  return countFilledPixels(mask) / TOTAL_PIXELS;
}

/**
 * Converts normalized coordinate (0..1) to integer index (0..255).
 */
export function normToGrid(coord: number): number {
  return Math.max(0, Math.min(GRID_SIZE - 1, Math.round(coord * (GRID_SIZE - 1))));
}

/**
 * Converts integer index (0..255) to normalized coordinate (0..1).
 */
export function gridToNorm(index: number): number {
  return index / (GRID_SIZE - 1);
}
