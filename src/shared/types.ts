export type FoldAxis = 'vertical' | 'horizontal' | 'diag_tl_br' | 'diag_tr_bl';

export interface Point2D {
  x: number;
  y: number;
}

export type CutStrokeKind = 'line' | 'curve';

export interface CutStroke {
  kind: CutStrokeKind;
  /** Normalized [0..1] coordinates on the full paper plane */
  start: Point2D;
  end: Point2D;
  control?: Point2D; // For quadratic curve snips
  discardSide: 'left' | 'right';
}

export type Difficulty = 'simple' | 'medium' | 'tricky';
export type PaperTheme = 'terracotta' | 'indigo' | 'sage' | 'ochre';

export type RankTier =
  | 'Master Crafter'
  | 'Paper Artisan'
  | 'Clever Folder'
  | 'Quirky Cut'
  | 'Abstract Blooper';

export interface PuzzleRecipe {
  id: string;
  dayIndex: number;
  title: string;
  difficulty: Difficulty;
  paperTheme: PaperTheme;
  maxFolds: 1 | 2 | 3;
  maxCuts: 1 | 2;
  solutionFolds: FoldAxis[];
  solutionCuts: CutStroke[];
}

export interface BlooperItem {
  username: string;
  accuracy: number;
  compactMaskBase64: string;
  puzzleId?: string;
  puzzleTitle?: string;
}

export interface SubmitAttemptRequest {
  puzzleId: string;
  mode: 'daily' | 'yesterday' | 'practice' | 'warmup';
  accuracy: number; // 0..100 integer
  foldsUsed: number;
  cutsUsed: number;
  hintsUsed: 0 | 1 | 2;
  /** Compact 32x32 bit-packed base64 silhouette (~128 bytes) for Community Bloopers */
  compactMaskBase64?: string;
}

export interface SubmitAttemptResponse {
  success: boolean;
  accuracy: number;
  rankTier: RankTier;
  streak: { current: number; best: number };
  flairAwarded?: string;
  isBlooper: boolean;
}

export interface DailyStateResponse {
  username: string;
  todayPuzzle: PuzzleRecipe;
  yesterdayPuzzle: PuzzleRecipe;
  hasCompletedWarmup: boolean;
  todayAttempt: null | {
    accuracy: number;
    hintsUsed: 0 | 1 | 2;
    foldsUsed: number;
    cutsUsed: number;
  };
  streak: { current: number; best: number };
  communityStats: {
    totalPlayers: number;
    histogramBuckets: number[]; // 10 buckets: 0-9, 10-19, ..., 90-100
    bloopers: BlooperItem[];
  };
}

export interface ShareCommentRequest {
  puzzleId: string;
  puzzleTitle: string;
  accuracy: number;
  hintsUsed: 0 | 1 | 2;
  foldsUsed: number;
  cutsUsed: number;
  streakCount: number;
}

export interface ShareCommentResponse {
  success: boolean;
  commentId?: string;
  message?: string;
}

export interface WarmupCompleteResponse {
  success: boolean;
  hasCompletedWarmup: boolean;
}

export interface CraftArchiveItem {
  recipe: PuzzleRecipe;
  completed?: boolean;
  bestScore?: number;
}
