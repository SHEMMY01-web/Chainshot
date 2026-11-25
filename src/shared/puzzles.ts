import type { PuzzleRecipe } from './types.js';

export const WARMUP_PUZZLE: PuzzleRecipe = {
  id: 'warmup-diamond',
  dayIndex: 0,
  title: 'Diamond Warm-Up',
  difficulty: 'simple',
  paperTheme: 'terracotta',
  maxFolds: 1,
  maxCuts: 1,
  solutionFolds: ['vertical'],
  solutionCuts: [
    {
      kind: 'curve',
      start: { x: 0.5, y: 0.15 },
      end: { x: 0.5, y: 0.85 },
      control: { x: 0.15, y: 0.5 },
      discardSide: 'left',
    },
  ],
};

export const CANONICAL_PUZZLES: PuzzleRecipe[] = [
  // ---------------- Simple (1 fold, 1 cut) ----------------
  {
    id: 'day-1-diamond',
    dayIndex: 1,
    title: 'Diamond Gem',
    difficulty: 'simple',
    paperTheme: 'terracotta',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.15 },
        end: { x: 0.5, y: 0.85 },
        control: { x: 0.15, y: 0.5 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-2-heart',
    dayIndex: 2,
    title: 'Origami Heart',
    difficulty: 'simple',
    paperTheme: 'terracotta',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.28 },
        end: { x: 0.5, y: 0.85 },
        control: { x: 0.08, y: 0.25 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-3-house',
    dayIndex: 3,
    title: 'Paper House',
    difficulty: 'simple',
    paperTheme: 'ochre',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.18 },
        end: { x: 0.15, y: 0.45 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-4-pine-tree',
    dayIndex: 4,
    title: 'Pine Tree',
    difficulty: 'simple',
    paperTheme: 'sage',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.15 },
        end: { x: 0.12, y: 0.82 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-5-paper-boat',
    dayIndex: 5,
    title: 'Paper Boat',
    difficulty: 'simple',
    paperTheme: 'indigo',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.0, y: 0.65 },
        end: { x: 0.5, y: 0.9 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-6-bowtie',
    dayIndex: 6,
    title: 'Classic Bowtie',
    difficulty: 'simple',
    paperTheme: 'indigo',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.08, y: 0.5 },
        end: { x: 0.92, y: 0.5 },
        control: { x: 0.5, y: 0.22 },
        discardSide: 'left',
      },
    ],
  },

  // ---------------- Medium (2 folds, 1-2 cuts) ----------------
  {
    id: 'day-7-butterfly',
    dayIndex: 7,
    title: 'Monarch Butterfly',
    difficulty: 'medium',
    paperTheme: 'ochre',
    maxFolds: 2,
    maxCuts: 1,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.12 },
        end: { x: 0.42, y: 0.5 },
        control: { x: 0.1, y: 0.2 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-8-crown',
    dayIndex: 8,
    title: 'Imperial Crown',
    difficulty: 'medium',
    paperTheme: 'ochre',
    maxFolds: 2,
    maxCuts: 1,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.15 },
        end: { x: 0.2, y: 0.45 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-9-paper-lantern',
    dayIndex: 9,
    title: 'Paper Lantern',
    difficulty: 'medium',
    paperTheme: 'terracotta',
    maxFolds: 2,
    maxCuts: 1,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.18 },
        end: { x: 0.22, y: 0.5 },
        control: { x: 0.18, y: 0.22 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-10-four-leaf-clover',
    dayIndex: 10,
    title: 'Four-Leaf Clover',
    difficulty: 'medium',
    paperTheme: 'sage',
    maxFolds: 2,
    maxCuts: 1,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.22 },
        end: { x: 0.22, y: 0.5 },
        control: { x: 0.12, y: 0.12 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-11-tulip',
    dayIndex: 11,
    title: 'Spring Tulip',
    difficulty: 'medium',
    paperTheme: 'terracotta',
    maxFolds: 2,
    maxCuts: 1,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.12 },
        end: { x: 0.18, y: 0.5 },
        control: { x: 0.25, y: 0.18 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-12-bat',
    dayIndex: 12,
    title: 'Midnight Bat',
    difficulty: 'medium',
    paperTheme: 'indigo',
    maxFolds: 2,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.2 },
        end: { x: 0.1, y: 0.35 },
        control: { x: 0.3, y: 0.15 },
        discardSide: 'left',
      },
      {
        kind: 'line',
        start: { x: 0.1, y: 0.35 },
        end: { x: 0.45, y: 0.5 },
        discardSide: 'left',
      },
    ],
  },

  // ---------------- Tricky (3 folds, 2 cuts) ----------------
  {
    id: 'day-13-snowflake',
    dayIndex: 13,
    title: 'Winter Snowflake',
    difficulty: 'tricky',
    paperTheme: 'indigo',
    maxFolds: 3,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal', 'diag_tl_br'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.1 },
        end: { x: 0.26, y: 0.26 },
        discardSide: 'left',
      },
      {
        kind: 'curve',
        start: { x: 0.26, y: 0.26 },
        end: { x: 0.12, y: 0.5 },
        control: { x: 0.22, y: 0.35 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-14-starburst',
    dayIndex: 14,
    title: 'Cosmic Starburst',
    difficulty: 'tricky',
    paperTheme: 'ochre',
    maxFolds: 3,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal', 'diag_tl_br'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.18 },
        end: { x: 0.35, y: 0.35 },
        discardSide: 'left',
      },
      {
        kind: 'curve',
        start: { x: 0.35, y: 0.35 },
        end: { x: 0.18, y: 0.5 },
        control: { x: 0.28, y: 0.48 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-15-origami-fox',
    dayIndex: 15,
    title: 'Origami Fox',
    difficulty: 'tricky',
    paperTheme: 'terracotta',
    maxFolds: 3,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal', 'diag_tl_br'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.12 },
        end: { x: 0.28, y: 0.28 },
        discardSide: 'left',
      },
      {
        kind: 'line',
        start: { x: 0.28, y: 0.28 },
        end: { x: 0.15, y: 0.5 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-16-sunburst',
    dayIndex: 16,
    title: 'Golden Sunburst',
    difficulty: 'tricky',
    paperTheme: 'ochre',
    maxFolds: 3,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal', 'diag_tl_br'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.2 },
        end: { x: 0.35, y: 0.35 },
        control: { x: 0.45, y: 0.25 },
        discardSide: 'left',
      },
      {
        kind: 'line',
        start: { x: 0.35, y: 0.35 },
        end: { x: 0.2, y: 0.5 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-17-compass-rose',
    dayIndex: 17,
    title: 'Compass Rose',
    difficulty: 'tricky',
    paperTheme: 'indigo',
    maxFolds: 3,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal', 'diag_tl_br'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.12 },
        end: { x: 0.24, y: 0.24 },
        discardSide: 'left',
      },
      {
        kind: 'line',
        start: { x: 0.24, y: 0.24 },
        end: { x: 0.12, y: 0.5 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'day-18-paper-mandala',
    dayIndex: 18,
    title: 'Paper Mandala',
    difficulty: 'tricky',
    paperTheme: 'sage',
    maxFolds: 3,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal', 'diag_tl_br'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.18 },
        end: { x: 0.32, y: 0.32 },
        control: { x: 0.42, y: 0.2 },
        discardSide: 'left',
      },
      {
        kind: 'curve',
        start: { x: 0.32, y: 0.32 },
        end: { x: 0.18, y: 0.5 },
        control: { x: 0.2, y: 0.42 },
        discardSide: 'left',
      },
    ],
  },
];

// ---------------- Bonus Practice Pack (5 Puzzles) ----------------
export const PRACTICE_PUZZLES: PuzzleRecipe[] = [
  {
    id: 'practice-arrow',
    dayIndex: 101,
    title: 'Directional Arrow',
    difficulty: 'simple',
    paperTheme: 'indigo',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.2 },
        end: { x: 0.15, y: 0.6 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'practice-envelope',
    dayIndex: 102,
    title: 'Letter Envelope',
    difficulty: 'simple',
    paperTheme: 'ochre',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['horizontal'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.15, y: 0.5 },
        end: { x: 0.5, y: 0.2 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'practice-ginkgo',
    dayIndex: 103,
    title: 'Ginkgo Leaf',
    difficulty: 'simple',
    paperTheme: 'sage',
    maxFolds: 1,
    maxCuts: 1,
    solutionFolds: ['vertical'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.15 },
        end: { x: 0.5, y: 0.8 },
        control: { x: 0.08, y: 0.35 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'practice-pinwheel',
    dayIndex: 104,
    title: 'Garden Pinwheel',
    difficulty: 'medium',
    paperTheme: 'terracotta',
    maxFolds: 2,
    maxCuts: 1,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'line',
        start: { x: 0.5, y: 0.2 },
        end: { x: 0.2, y: 0.5 },
        discardSide: 'left',
      },
    ],
  },
  {
    id: 'practice-lotus',
    dayIndex: 105,
    title: 'Sacred Lotus',
    difficulty: 'medium',
    paperTheme: 'sage',
    maxFolds: 2,
    maxCuts: 2,
    solutionFolds: ['vertical', 'horizontal'],
    solutionCuts: [
      {
        kind: 'curve',
        start: { x: 0.5, y: 0.15 },
        end: { x: 0.25, y: 0.35 },
        control: { x: 0.4, y: 0.15 },
        discardSide: 'left',
      },
      {
        kind: 'curve',
        start: { x: 0.25, y: 0.35 },
        end: { x: 0.2, y: 0.5 },
        control: { x: 0.15, y: 0.42 },
        discardSide: 'left',
      },
    ],
  },
];

export const ALL_PUZZLES: PuzzleRecipe[] = [
  ...CANONICAL_PUZZLES,
  ...PRACTICE_PUZZLES,
];

/**
 * Deterministically resolves today's daily puzzle by UTC day timestamp.
 */
export function getPuzzleByDay(epochMs: number = Date.now()): PuzzleRecipe {
  const dayNumber = Math.floor(epochMs / 86400000);
  const index = Math.abs(dayNumber) % CANONICAL_PUZZLES.length;
  const puzzle = CANONICAL_PUZZLES[index];
  if (!puzzle) {
    return CANONICAL_PUZZLES[0]!;
  }
  return puzzle;
}

/**
 * Resolves yesterday's puzzle for instant catch-up / solo-judge verification.
 */
export function getYesterdayPuzzle(epochMs: number = Date.now()): PuzzleRecipe {
  return getPuzzleByDay(epochMs - 86400000);
}

/**
 * Lookup helper by puzzle id.
 */
export function getPuzzleById(id: string): PuzzleRecipe | undefined {
  if (id === WARMUP_PUZZLE.id) return WARMUP_PUZZLE;
  return ALL_PUZZLES.find((p) => p.id === id);
}
