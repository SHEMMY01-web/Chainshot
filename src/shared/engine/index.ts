import type { CutStroke, FoldAxis, PuzzleRecipe, RankTier } from '../types.js';
import {
  ActiveBox,
  createInitialPaperMask,
  initialActiveBox,
} from './mask.js';
import {
  FoldStepRecord,
  applyFold,
  reverseUnfold,
} from './folding.js';
import { applyCutStroke } from './rasterizer.js';
import {
  computeSymmetryAwareIoU,
  getRankTier,
  scaleIoUToScore,
} from './scoring.js';

export * from './mask.js';
export * from './folding.js';
export * from './rasterizer.js';
export * from './scoring.js';
export * from './compactMask.js';
export * from './asciiPreview.js';

export interface KirigamiExecutionResult {
  foldedMask: Uint8Array;
  unfoldedMask: Uint8Array;
  activeBox: ActiveBox;
  foldRecords: FoldStepRecord[];
}

/**
 * Executes the full kirigami pipeline:
 * 1. Starts with filled 256x256 paper
 * 2. Applies each fold sequentially to clip the active region and accumulate creases
 * 3. Applies each cut stroke with connected-component retention
 * 4. Unfolds via reverse-axis mirror transposition
 */
export function executeKirigami(
  folds: FoldAxis[],
  cuts: CutStroke[],
  overrideKeepComponentId?: number
): KirigamiExecutionResult {
  const mask = createInitialPaperMask();
  let box = initialActiveBox();
  const foldRecords: FoldStepRecord[] = [];
  const accumulatedCreases = new Set<number>();

  for (const axis of folds) {
    const record = applyFold(mask, box, axis);
    foldRecords.push(record);
    box = record.boxAfter;
    for (const idx of record.creasePixelIndices) {
      accumulatedCreases.add(idx);
    }
  }

  for (const stroke of cuts) {
    applyCutStroke(mask, box, stroke, accumulatedCreases, overrideKeepComponentId);
  }

  const unfoldedMask = reverseUnfold(mask, foldRecords);

  return {
    foldedMask: mask,
    unfoldedMask,
    activeBox: box,
    foldRecords,
  };
}

/**
 * Generates the canonical target silhouette mask for any puzzle recipe.
 * Mathematically guarantees 100% solvability by using the identical unfold engine.
 */
export function unfoldRecipe(recipe: PuzzleRecipe): Uint8Array {
  const result = executeKirigami(recipe.solutionFolds, recipe.solutionCuts);
  return result.unfoldedMask;
}

/**
 * Evaluates a player attempt against a target recipe.
 * Returns the final score (0..100), rawIoU, rank tier, and both masks.
 */
export function evaluatePlayerAttempt(
  recipe: PuzzleRecipe,
  playerFolds: FoldAxis[],
  playerCuts: CutStroke[],
  overrideKeepComponentId?: number
): {
  score: number;
  rawIoU: number;
  rankTier: RankTier;
  playerMask: Uint8Array;
  targetMask: Uint8Array;
} {
  const targetMask = unfoldRecipe(recipe);
  const playerResult = executeKirigami(
    playerFolds,
    playerCuts,
    overrideKeepComponentId
  );
  const rawIoU = computeSymmetryAwareIoU(
    playerResult.unfoldedMask,
    targetMask
  );
  const score = scaleIoUToScore(rawIoU);
  const rankTier = getRankTier(score);

  return {
    score,
    rawIoU,
    rankTier,
    playerMask: playerResult.unfoldedMask,
    targetMask,
  };
}
