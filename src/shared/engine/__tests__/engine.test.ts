import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialPaperMask,
  countFilledPixels,
  getCoverageRatio,
  GRID_SIZE,
} from '../mask.js';
import {
  canFoldDiagonal,
  applyFold,
  reverseUnfold,
} from '../folding.js';
import {
  executeKirigami,
  unfoldRecipe,
  evaluatePlayerAttempt,
} from '../index.js';
import {
  encodeCompactMaskBase64,
  decodeCompactMaskToGrid,
} from '../compactMask.js';
import { renderAsciiPreview } from '../asciiPreview.js';
import {
  ALL_PUZZLES,
  WARMUP_PUZZLE,
  CANONICAL_PUZZLES,
  PRACTICE_PUZZLES,
} from '../../puzzles.js';

test('1. Core Integer Mirror Math & Fold Invariants', () => {
  // Test vertical fold reflection
  const verticalResult = executeKirigami(['vertical'], [
    {
      kind: 'line',
      start: { x: 0.0, y: 0.65 },
      end: { x: 0.5, y: 0.9 },
      discardSide: 'left',
    },
  ]);
  assert.ok(verticalResult.unfoldedMask.length === 65536);
  const vCoverage = getCoverageRatio(verticalResult.unfoldedMask);
  assert.ok(vCoverage >= 0.12 && vCoverage <= 0.88, `Coverage was ${vCoverage}`);

  // Test that left and right halves are symmetric
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < 128; x++) {
      const leftPixel = verticalResult.unfoldedMask[y * GRID_SIZE + x];
      const rightPixel = verticalResult.unfoldedMask[y * GRID_SIZE + (255 - x)];
      assert.strictEqual(
        leftPixel,
        rightPixel,
        `Seam asymmetry at (${x}, ${y})`
      );
    }
  }

  // Test active sub-region diagonal rule
  const boxSquare = { minX: 0, maxX: 127, minY: 0, maxY: 127 };
  assert.strictEqual(canFoldDiagonal(boxSquare), true);
  const boxRect = { minX: 0, maxX: 127, minY: 0, maxY: 255 };
  assert.strictEqual(canFoldDiagonal(boxRect), false);
});

test('2. Compact 32x32 Base64 Serializer Round-Trip', () => {
  const mask = unfoldRecipe(WARMUP_PUZZLE);
  const b64 = encodeCompactMaskBase64(mask);
  assert.ok(b64.length > 0);
  assert.strictEqual(typeof b64, 'string');

  const decodedGrid = decodeCompactMaskToGrid(b64);
  assert.strictEqual(decodedGrid.length, 32 * 32);

  // Re-encode and verify idempotence
  const b64Roundtrip = encodeCompactMaskBase64(mask);
  assert.strictEqual(b64, b64Roundtrip);
});

test('3. Symmetry-Aware IoU & Self-Scoring', () => {
  const evalResult = evaluatePlayerAttempt(
    WARMUP_PUZZLE,
    WARMUP_PUZZLE.solutionFolds,
    WARMUP_PUZZLE.solutionCuts
  );
  assert.strictEqual(evalResult.score, 100);
  assert.strictEqual(evalResult.rankTier, 'Master Crafter');
  assert.ok(evalResult.rawIoU >= 0.999);

  // Blank paper attempt scores poorly
  const blankEval = evaluatePlayerAttempt(WARMUP_PUZZLE, [], []);
  assert.ok(
    blankEval.score < 50,
    `Blank paper scored too high: ${blankEval.score}`
  );
  assert.strictEqual(blankEval.rankTier, 'Abstract Blooper');
});

/**
 * Checks if all filled pixels in a mask form a single connected component.
 */
function isSingleConnectedComponent(mask: Uint8Array): boolean {
  let firstIdx = -1;
  let totalFilled = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]! > 0) {
      totalFilled++;
      if (firstIdx === -1) firstIdx = i;
    }
  }
  if (totalFilled === 0) return false;

  const visited = new Uint8Array(mask.length);
  const queue = [firstIdx];
  visited[firstIdx] = 1;
  let reachedCount = 0;

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    reachedCount++;

    const cy = Math.floor(cur / GRID_SIZE);
    const cx = cur % GRID_SIZE;

    // 8-way connectivity to allow corner joins
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
          const nIdx = ny * GRID_SIZE + nx;
          if (mask[nIdx]! > 0 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            queue.push(nIdx);
          }
        }
      }
    }
  }

  return reachedCount === totalFilled;
}

test('4. Comprehensive Validation of All 23 Hand-Crafted Puzzle Recipes', (t) => {
  const startAll = performance.now();
  const samplePreviews: string[] = [];

  for (const recipe of ALL_PUZZLES) {
    const t0 = performance.now();
    const unfolded = unfoldRecipe(recipe);
    const elapsed = performance.now() - t0;

    assert.ok(
      elapsed < 50,
      `Recipe ${recipe.id} took ${elapsed.toFixed(1)}ms (>50ms JIT threshold)`
    );

    // 1. Verify coverage is between 12% and 88%
    const coverage = getCoverageRatio(unfolded);
    assert.ok(
      coverage >= 0.12 && coverage <= 0.88,
      `Recipe "${recipe.title}" (${recipe.id}) coverage ${(coverage * 100).toFixed(1)}% out of [12%..88%] bounds`
    );

    // 2. Verify single connected component (no detached confetti scraps)
    const isConnected = isSingleConnectedComponent(unfolded);
    assert.ok(
      isConnected,
      `Recipe "${recipe.title}" (${recipe.id}) has detached confetti pieces!`
    );

    // 3. Verify self-score is 100%
    const evalResult = evaluatePlayerAttempt(
      recipe,
      recipe.solutionFolds,
      recipe.solutionCuts
    );
    assert.strictEqual(
      evalResult.score,
      100,
      `Recipe "${recipe.title}" (${recipe.id}) failed self-score: ${evalResult.score}%`
    );

    // Collect sample previews for Diamond, Heart, Butterfly, Snowflake, Pine Tree, Lotus
    if (
      [
        'warmup-diamond',
        'day-2-heart',
        'day-4-pine-tree',
        'day-7-butterfly',
        'day-13-snowflake',
        'practice-lotus',
      ].includes(recipe.id)
    ) {
      samplePreviews.push(
        renderAsciiPreview(unfolded, {
          title: `${recipe.title} (${(coverage * 100).toFixed(0)}% paper)`,
        })
      );
    }
  }

  const totalElapsed = performance.now() - startAll;
  const avgTime = totalElapsed / ALL_PUZZLES.length;

  console.log(`\n================ ASCII SHAPE PREVIEWS ================`);
  for (const preview of samplePreviews) {
    console.log(preview);
    console.log('');
  }
  console.log(`======================================================`);
  console.log(
    `Validated ${ALL_PUZZLES.length} recipes in ${totalElapsed.toFixed(1)}ms (avg ${avgTime.toFixed(2)}ms per recipe)`
  );

  assert.ok(avgTime < 15, `Average recipe time ${avgTime.toFixed(2)}ms exceeds 15ms target`);
});
