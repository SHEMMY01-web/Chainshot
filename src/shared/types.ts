export type Vec2 = { x: number; y: number };

export type LineSegment = { p1: Vec2; p2: Vec2 };

export type TargetShape = 'circle' | 'square' | 'diamond' | 'hexagon';

export type Target = {
  id: string;
  pos: Vec2;
  radius: number;
  shape: TargetShape;
  hp: 1 | 2;
  maxHp: 1 | 2;
};

export type Deflector = {
  id: string;
  p1: Vec2;
  p2: Vec2;
  normal: Vec2;
};

export type Portal = {
  id: string;
  pairId: string;
  pos: Vec2;
  radius: number;
  exitDir: Vec2;
  colorKey: 'portalA' | 'portalB';
};

export type Level = {
  id: string;
  stage: 1 | 2 | 3;
  title: string;
  targets: Target[];
  deflectors: Deflector[];
  portals: Portal[];
  maxBounces: number;
  solution: { angleDeg: number };
};

export type PaletteTheme = {
  name: string;
  bg: string;
  wall: string;
  target: string;
  targetArmored: string;
  deflector: string;
  portalA: string;
  portalB: string;
  ball: string;
  laser: string;
  accent: string;
};

export type DailyRun = {
  id: string;
  dayIndex: number;
  parTimeMs: number;
  palette: PaletteTheme;
  stages: [Level, Level, Level];
};

export type ShotConfig = {
  angleDeg: number;
};

export type HitEvent = {
  timeSec: number;
  kind: 'wall' | 'deflector' | 'target' | 'portal' | 'bounds_fail';
  pos: Vec2;
  portalExitPos?: Vec2 | undefined;
  targetId?: string | undefined;
  targetDestroyed?: boolean | undefined;
};

export type SimulationResult = {
  cleared: boolean;
  targetsHit: number;
  totalTargets: number;
  bounces: number;
  endReason: 'cleared' | 'max_bounces' | 'out_of_bounds' | 'timeout';
  hitTimeline: HitEvent[];
  trajectory: Vec2[];
};

export type FirstBouncePreview = {
  segments: [Vec2, Vec2][];
  firstImpact: Vec2 | null;
  hitPortal: boolean;
};

export type StreakData = {
  current: number;
  best: number;
  lastPlayedDayIndex: number;
};

export type CommunityStats = {
  totalPlayers: number;
  histogramBuckets: number[];
  recordShots: number | null;
};

export type SpeedLeaderboardEntry = {
  username: string;
  elapsedMs: number;
  rank: number;
};

export type SpeedStats = {
  topFastest: SpeedLeaderboardEntry[];
  userRank?: number | undefined;
  totalFinishers: number;
  medianTimeMs: number | null;
  percentile?: number | undefined;
};

export type ArchiveStageBest = {
  bestShots: number;
  bestMs?: number | undefined;
};

export type ArchiveProgress = Record<string, ArchiveStageBest>;

export type RunMode = 'daily' | 'yesterday' | 'archive';

export type SubmitRunPayload = {
  runId: string;
  mode: RunMode;
  stageShots: [number, number, number];
  totalShots: number;
  pureAim: boolean;
  elapsedMs: number;
};

export type SubmitRunResponse = {
  success: boolean;
  streak: { current: number; best: number };
  flairAwarded?: string | undefined;
  isNewRecord: boolean;
  swiftClear: boolean;
  stats: CommunityStats;
  speedStats: SpeedStats;
  archiveProgress: ArchiveProgress;
};

export type DailyRunResponse = {
  username: string;
  dayIndex: number;
  dayKey: string;
  nextResetUtcIso: string;
  today: DailyRun;
  yesterday: DailyRun;
  streak: { current: number; best: number };
  todayAttempt: {
    stageShots: [number, number, number];
    totalShots: number;
    pureAim: boolean;
    elapsedMs: number;
    swiftClear: boolean;
  } | null;
  stats: CommunityStats;
  speedStats: SpeedStats;
  archiveProgress: ArchiveProgress;
};

export type ShareCommentPayload = {
  runId: string;
  dayIndex: number;
  stageShots: [number, number, number];
  stageBounces: [number, number, number];
  totalShots: number;
  pureAim: boolean;
  streak: number;
  elapsedMs: number;
  swiftClear: boolean;
  percentile?: number | undefined;
  speedRank?: number | undefined;
};

export type ShareCommentResponse = {
  success: boolean;
  commentId?: string | undefined;
  message: string;
};
