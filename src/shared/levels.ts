import type { DailyRun, Deflector, PaletteTheme } from './types.js';
import { norm } from './physics/vec2.js';

const DEFAULT_PALETTE: PaletteTheme = {
  name: 'Obsidian & Amber',
  bg: '#0E1116',
  wall: '#2B3442',
  target: '#FFB703',
  targetArmored: '#FB8500',
  deflector: '#8ECAE6',
  portalA: '#00F5D4',
  portalB: '#FF4D8D',
  ball: '#FFF8EB',
  laser: '#FFB703',
  accent: '#FFB703',
};

export const PALETTES: PaletteTheme[] = [
  DEFAULT_PALETTE,
  {
    name: 'Midnight Teal & Coral',
    bg: '#0B1921',
    wall: '#3D6B75',
    target: '#FF5E5B',
    targetArmored: '#FF9F1C',
    deflector: '#A8DADC',
    portalA: '#4CC9F0',
    portalB: '#F72585',
    ball: '#FFF8EB',
    laser: '#FF5E5B',
    accent: '#FF5E5B',
  },
  {
    name: 'Deep Indigo & Acid Lime',
    bg: '#101326',
    wall: '#2E3458',
    target: '#C2F970',
    targetArmored: '#FACC15',
    deflector: '#818CF8',
    portalA: '#38BDF8',
    portalB: '#E879F9',
    ball: '#F8FAFC',
    laser: '#C2F970',
    accent: '#C2F970',
  },
  {
    name: 'Espresso & Vermilion',
    bg: '#161110',
    wall: '#3D2F2D',
    target: '#F25F4C',
    targetArmored: '#FF8906',
    deflector: '#A78BFA',
    portalA: '#2EC4B6',
    portalB: '#E71D36',
    ball: '#FFF8EB',
    laser: '#FF8906',
    accent: '#F25F4C',
  },
  {
    name: 'Graphite & Electric Cyan',
    bg: '#121417',
    wall: '#2C333F',
    target: '#00F5D4',
    targetArmored: '#F59E0B',
    deflector: '#60A5FA',
    portalA: '#00BBF9',
    portalB: '#FF4D8D',
    ball: '#FFFFFF',
    laser: '#00F5D4',
    accent: '#00F5D4',
  },
];

function getPalette(index: number): PaletteTheme {
  return PALETTES[index] ?? DEFAULT_PALETTE;
}

function defl(id: string, x1: number, y1: number, x2: number, y2: number): Deflector {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return {
    id,
    p1: { x: x1, y: y1 },
    p2: { x: x2, y: y2 },
    normal: norm({ x: -dy, y: dx }),
  };
}

// Author 7 static Daily Runs (21 levels). Solutions validated for continuous TOI with 3-stage progressive difficulty.
export const ALL_DAILY_RUNS: DailyRun[] = [
  // RUN 1: Obsidian & Amber
  {
    id: 'run-1',
    dayIndex: 1,
    parTimeMs: 42000,
    palette: getPalette(0),
    stages: [
      {
        id: 'd1-s1',
        stage: 1,
        title: 'Corner Bank',
        targets: [
          { id: 't1', pos: { x: 110, y: 190 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 255, y: 120 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -107.6 },
      },
      {
        id: 'd1-s2',
        stage: 2,
        title: 'Guiding Prisms',
        targets: [
          { id: 't1', pos: { x: 180, y: 150 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 280, y: 240 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 100, y: 260 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 60, 120, 140, 40),
          defl('d2', 220, 40, 300, 120),
        ],
        portals: [],
        maxBounces: 10,
        solution: { angleDeg: -138 },
      },
      {
        id: 'd1-s3',
        stage: 3,
        title: 'Portal Armor Circuit',
        targets: [
          { id: 't1', pos: { x: 260, y: 150 }, radius: 24, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 100, y: 140 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 140, 220, 220, 220),
        ],
        portals: [
          { id: 'p1', pairId: 'alpha', pos: { x: 75, y: 310 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'alpha', pos: { x: 280, y: 80 }, radius: 18, exitDir: { x: -0.7, y: 0.7 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -163.7 },
      },
    ],
  },

  // RUN 2: Midnight Teal & Coral
  {
    id: 'run-2',
    dayIndex: 2,
    parTimeMs: 44000,
    palette: getPalette(1),
    stages: [
      {
        id: 'd2-s1',
        stage: 1,
        title: 'Left Wall Kiss',
        targets: [
          { id: 't1', pos: { x: 60, y: 270 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 180, y: 120 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -44.2 },
      },
      {
        id: 'd2-s2',
        stage: 2,
        title: 'Guiding Chevron',
        targets: [
          { id: 't1', pos: { x: 80, y: 140 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 280, y: 140 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 180, y: 90 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 110, 230, 180, 170),
          defl('d2', 180, 170, 250, 230),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -124.7 },
      },
      {
        id: 'd2-s3',
        stage: 3,
        title: 'Cross Vault',
        targets: [
          { id: 't1', pos: { x: 180, y: 100 }, radius: 25, shape: 'square', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 80, y: 220 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 280, y: 220 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 125, 175, 235, 175),
        ],
        portals: [
          { id: 'p1', pairId: 'beta', pos: { x: 290, y: 340 }, radius: 18, exitDir: { x: -1, y: 0 }, colorKey: 'portalB' },
          { id: 'p2', pairId: 'beta', pos: { x: 70, y: 100 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalB' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -141.9 },
      },
    ],
  },

  // RUN 3: Deep Indigo & Acid Lime
  {
    id: 'run-3',
    dayIndex: 3,
    parTimeMs: 40000,
    palette: getPalette(2),
    stages: [
      {
        id: 'd3-s1',
        stage: 1,
        title: 'Ceiling Sweep',
        targets: [
          { id: 't1', pos: { x: 230, y: 180 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 100, y: 180 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -128.8 },
      },
      {
        id: 'd3-s2',
        stage: 2,
        title: 'The Chute',
        targets: [
          { id: 't1', pos: { x: 260, y: 120 }, radius: 22, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 150, y: 200 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 260, y: 280 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 70, 90, 70, 290),
          defl('d2', 190, 50, 290, 50),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -147.4 },
      },
      {
        id: 'd3-s3',
        stage: 3,
        title: 'Portal Pinball',
        targets: [
          { id: 't1', pos: { x: 180, y: 210 }, radius: 24, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 75, y: 95 }, radius: 20, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 285, y: 95 }, radius: 20, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 120, 290, 240, 290),
        ],
        portals: [
          { id: 'p1', pairId: 'g1', pos: { x: 70, y: 330 }, radius: 18, exitDir: { x: 0, y: -1 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'g1', pos: { x: 180, y: 65 }, radius: 18, exitDir: { x: 0, y: 1 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -157.5 },
      },
    ],
  },

  // RUN 4: Espresso & Vermilion
  {
    id: 'run-4',
    dayIndex: 4,
    parTimeMs: 44000,
    palette: getPalette(3),
    stages: [
      {
        id: 'd4-s1',
        stage: 1,
        title: 'Twin Pillars',
        targets: [
          { id: 't1', pos: { x: 280, y: 240 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 220, y: 110 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -82.3 },
      },
      {
        id: 'd4-s2',
        stage: 2,
        title: 'Portal Bypass',
        targets: [
          { id: 't1', pos: { x: 180, y: 100 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 280, y: 140 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 90, 190, 270, 190),
        ],
        portals: [
          { id: 'p1', pairId: 'v1', pos: { x: 70, y: 280 }, radius: 20, exitDir: { x: 0, y: -1 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'v1', pos: { x: 70, y: 100 }, radius: 20, exitDir: { x: 1, y: 0 }, colorKey: 'portalA' },
        ],
        maxBounces: 12,
        solution: { angleDeg: -70.1 },
      },
      {
        id: 'd4-s3',
        stage: 3,
        title: 'Armor Breaker',
        targets: [
          { id: 't1', pos: { x: 180, y: 160 }, radius: 26, shape: 'diamond', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 80, y: 110 }, radius: 25, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 280, y: 240 }, radius: 25, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 60, 180, 140, 230),
          defl('d2', 300, 170, 220, 110),
        ],
        portals: [],
        maxBounces: 14,
        solution: { angleDeg: -93.1 },
      },
    ],
  },

  // RUN 5: Graphite & Electric Cyan
  {
    id: 'run-5',
    dayIndex: 5,
    parTimeMs: 42000,
    palette: getPalette(4),
    stages: [
      {
        id: 'd5-s1',
        stage: 1,
        title: 'Diagonal Arc',
        targets: [
          { id: 't1', pos: { x: 100, y: 220 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 260, y: 140 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -102.6 },
      },
      {
        id: 'd5-s2',
        stage: 2,
        title: 'Roof Deflector',
        targets: [
          { id: 't1', pos: { x: 180, y: 190 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 280, y: 120 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 110, 80, 240, 140),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -150.3 },
      },
      {
        id: 'd5-s3',
        stage: 3,
        title: 'Warp Cascade',
        targets: [
          { id: 't1', pos: { x: 260, y: 180 }, radius: 24, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 100, y: 120 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 140, 250, 220, 250),
          defl('d2', 180, 70, 260, 130),
        ],
        portals: [
          { id: 'p1', pairId: 'c1', pos: { x: 80, y: 320 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalB' },
          { id: 'p2', pairId: 'c1', pos: { x: 280, y: 320 }, radius: 18, exitDir: { x: -1, y: 0 }, colorKey: 'portalB' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -49.4 },
      },
    ],
  },

  // RUN 6: Obsidian & Amber
  {
    id: 'run-6',
    dayIndex: 6,
    parTimeMs: 46000,
    palette: getPalette(0),
    stages: [
      {
        id: 'd6-s1',
        stage: 1,
        title: 'Side Pocket',
        targets: [
          { id: 't1', pos: { x: 290, y: 180 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 120, y: 90 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -145.2 },
      },
      {
        id: 'd6-s2',
        stage: 2,
        title: 'Funnel Gate',
        targets: [
          { id: 't1', pos: { x: 100, y: 130 }, radius: 22, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 260, y: 130 }, radius: 22, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 180, y: 70 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 50, 220, 130, 270),
          defl('d2', 310, 220, 230, 270),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -121.4 },
      },
      {
        id: 'd6-s3',
        stage: 3,
        title: 'Grand Ricochet',
        targets: [
          { id: 't1', pos: { x: 180, y: 130 }, radius: 24, shape: 'square', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 80, y: 220 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 280, y: 220 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 70, 90, 140, 40),
          defl('d2', 220, 40, 290, 90),
        ],
        portals: [
          { id: 'p1', pairId: 'g6', pos: { x: 280, y: 340 }, radius: 18, exitDir: { x: -1, y: 0 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'g6', pos: { x: 180, y: 260 }, radius: 18, exitDir: { x: 0, y: -1 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -131.1 },
      },
    ],
  },

  // RUN 7: Deep Indigo & Acid Lime
  {
    id: 'run-7',
    dayIndex: 7,
    parTimeMs: 48000,
    palette: getPalette(1),
    stages: [
      {
        id: 'd7-s1',
        stage: 1,
        title: 'Mirror Line',
        targets: [
          { id: 't1', pos: { x: 90, y: 150 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 270, y: 150 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -150 },
      },
      {
        id: 'd7-s2',
        stage: 2,
        title: 'Portal Pinwheel',
        targets: [
          { id: 't1', pos: { x: 90, y: 140 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 270, y: 220 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 120, 220, 240, 220),
        ],
        portals: [
          { id: 'p1', pairId: 'p7', pos: { x: 80, y: 310 }, radius: 20, exitDir: { x: 1, y: 0 }, colorKey: 'portalB' },
          { id: 'p2', pairId: 'p7', pos: { x: 280, y: 90 }, radius: 20, exitDir: { x: -1, y: 0 }, colorKey: 'portalB' },
        ],
        maxBounces: 12,
        solution: { angleDeg: -108.4 },
      },
      {
        id: 'd7-s3',
        stage: 3,
        title: 'Finale Prism Vault',
        targets: [
          { id: 't1', pos: { x: 120, y: 140 }, radius: 25, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 240, y: 140 }, radius: 25, shape: 'hexagon', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 60, 90, 130, 40),
          defl('d2', 230, 40, 300, 90),
        ],
        portals: [
          { id: 'p1', pairId: 'f7', pos: { x: 80, y: 320 }, radius: 20, exitDir: { x: 1, y: 0 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'f7', pos: { x: 180, y: 230 }, radius: 20, exitDir: { x: 0.6, y: -0.8 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -136.1 },
      },
    ],
  },

  // RUN 8: Midnight Teal & Coral
  {
    id: 'run-8',
    dayIndex: 8,
    parTimeMs: 42000,
    palette: getPalette(2),
    stages: [
      {
        id: 'd8-s1',
        stage: 1,
        title: 'Right Wall Kiss',
        targets: [
          { id: 't1', pos: { x: 300, y: 260 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 180, y: 115 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -120.6 },
      },
      {
        id: 'd8-s2',
        stage: 2,
        title: 'Split Funnel',
        targets: [
          { id: 't1', pos: { x: 95, y: 130 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 265, y: 130 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 180, y: 210 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 70, 260, 145, 290),
          defl('d2', 290, 260, 215, 290),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -124.4 },
      },
      {
        id: 'd8-s3',
        stage: 3,
        title: 'Coral Citadel',
        targets: [
          { id: 't1', pos: { x: 180, y: 120 }, radius: 25, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 85, y: 210 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 275, y: 210 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 110, 180, 165, 180),
          defl('d2', 195, 180, 250, 180),
        ],
        portals: [
          { id: 'p1', pairId: 'r8', pos: { x: 70, y: 330 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'r8', pos: { x: 180, y: 60 }, radius: 18, exitDir: { x: 0, y: 1 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -154.8 },
      },
    ],
  },

  // RUN 9: Espresso & Vermilion
  {
    id: 'run-9',
    dayIndex: 9,
    parTimeMs: 44000,
    palette: getPalette(3),
    stages: [
      {
        id: 'd9-s1',
        stage: 1,
        title: 'High Bank',
        targets: [
          { id: 't1', pos: { x: 85, y: 150 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 265, y: 150 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -30 },
      },
      {
        id: 'd9-s2',
        stage: 2,
        title: 'Angled Mirrors',
        targets: [
          { id: 't1', pos: { x: 180, y: 105 }, radius: 22, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 90, y: 240 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 270, y: 240 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 55, 110, 120, 50),
          defl('d2', 305, 110, 240, 50),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -142.8 },
      },
      {
        id: 'd9-s3',
        stage: 3,
        title: 'Vermilion Vault',
        targets: [
          { id: 't1', pos: { x: 180, y: 185 }, radius: 25, shape: 'diamond', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 85, y: 90 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 275, y: 90 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 120, 255, 240, 255),
        ],
        portals: [
          { id: 'p1', pairId: 'r9', pos: { x: 290, y: 315 }, radius: 18, exitDir: { x: -1, y: 0 }, colorKey: 'portalB' },
          { id: 'p2', pairId: 'r9', pos: { x: 70, y: 170 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalB' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -152.2 },
      },
    ],
  },

  // RUN 10: Graphite & Electric Cyan
  {
    id: 'run-10',
    dayIndex: 10,
    parTimeMs: 43000,
    palette: getPalette(4),
    stages: [
      {
        id: 'd10-s1',
        stage: 1,
        title: 'Cyan Sweep',
        targets: [
          { id: 't1', pos: { x: 245, y: 225 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 105, y: 125 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -125.6 },
      },
      {
        id: 'd10-s2',
        stage: 2,
        title: 'Twin Rails',
        targets: [
          { id: 't1', pos: { x: 180, y: 130 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 180, y: 245 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 80, 95, 80, 265),
          defl('d2', 280, 95, 280, 265),
        ],
        portals: [],
        maxBounces: 10,
        solution: { angleDeg: -143.8 },
      },
      {
        id: 'd10-s3',
        stage: 3,
        title: 'Phase Relay',
        targets: [
          { id: 't1', pos: { x: 265, y: 145 }, radius: 24, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 95, y: 145 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 135, 225, 225, 225),
        ],
        portals: [
          { id: 'p1', pairId: 'r10', pos: { x: 80, y: 315 }, radius: 18, exitDir: { x: 0, y: -1 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'r10', pos: { x: 265, y: 70 }, radius: 18, exitDir: { x: 0, y: 1 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -112.2 },
      },
    ],
  },

  // RUN 11: Obsidian & Amber
  {
    id: 'run-11',
    dayIndex: 11,
    parTimeMs: 45000,
    palette: getPalette(0),
    stages: [
      {
        id: 'd11-s1',
        stage: 1,
        title: 'Amber Diagonal',
        targets: [
          { id: 't1', pos: { x: 115, y: 240 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 255, y: 120 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -110.2 },
      },
      {
        id: 'd11-s2',
        stage: 2,
        title: 'Crown Deflector',
        targets: [
          { id: 't1', pos: { x: 90, y: 175 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 270, y: 175 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 180, y: 95 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 120, 250, 180, 200),
          defl('d2', 180, 200, 240, 250),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -124.6 },
      },
      {
        id: 'd11-s3',
        stage: 3,
        title: 'Obsidian Core',
        targets: [
          { id: 't1', pos: { x: 180, y: 145 }, radius: 26, shape: 'square', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 80, y: 245 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 280, y: 245 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 80, 80, 145, 45),
          defl('d2', 280, 80, 215, 45),
        ],
        portals: [],
        maxBounces: 14,
        solution: { angleDeg: -142.8 },
      },
    ],
  },

  // RUN 12: Midnight Teal & Coral
  {
    id: 'run-12',
    dayIndex: 12,
    parTimeMs: 42000,
    palette: getPalette(1),
    stages: [
      {
        id: 'd12-s1',
        stage: 1,
        title: 'Teal Ricochet',
        targets: [
          { id: 't1', pos: { x: 75, y: 195 }, radius: 24, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 240, y: 110 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -106.4 },
      },
      {
        id: 'd12-s2',
        stage: 2,
        title: 'Center Bridge',
        targets: [
          { id: 't1', pos: { x: 95, y: 115 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 265, y: 115 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 120, 185, 240, 185),
        ],
        portals: [],
        maxBounces: 10,
        solution: { angleDeg: -147.8 },
      },
      {
        id: 'd12-s3',
        stage: 3,
        title: 'Coral Loop',
        targets: [
          { id: 't1', pos: { x: 180, y: 115 }, radius: 25, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 95, y: 225 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 265, y: 225 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 135, 175, 225, 175),
        ],
        portals: [
          { id: 'p1', pairId: 'r12', pos: { x: 285, y: 335 }, radius: 18, exitDir: { x: -1, y: 0 }, colorKey: 'portalB' },
          { id: 'p2', pairId: 'r12', pos: { x: 75, y: 110 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalB' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -131.8 },
      },
    ],
  },

  // RUN 13: Deep Indigo & Acid Lime
  {
    id: 'run-13',
    dayIndex: 13,
    parTimeMs: 46000,
    palette: getPalette(2),
    stages: [
      {
        id: 'd13-s1',
        stage: 1,
        title: 'Lime Bounce',
        targets: [
          { id: 't1', pos: { x: 285, y: 210 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 135, y: 105 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -64.2 },
      },
      {
        id: 'd13-s2',
        stage: 2,
        title: 'Indigo Wedge',
        targets: [
          { id: 't1', pos: { x: 100, y: 135 }, radius: 22, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 260, y: 135 }, radius: 22, shape: 'hexagon', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 180, y: 225 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 75, 290, 145, 250),
          defl('d2', 285, 290, 215, 250),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -130.2 },
      },
      {
        id: 'd13-s3',
        stage: 3,
        title: 'Acid Matrix',
        targets: [
          { id: 't1', pos: { x: 135, y: 155 }, radius: 24, shape: 'square', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 225, y: 155 }, radius: 24, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 70, 90, 130, 45),
          defl('d2', 230, 45, 290, 90),
        ],
        portals: [
          { id: 'p1', pairId: 'r13', pos: { x: 80, y: 315 }, radius: 18, exitDir: { x: 1, y: 0 }, colorKey: 'portalA' },
          { id: 'p2', pairId: 'r13', pos: { x: 180, y: 240 }, radius: 18, exitDir: { x: 0, y: -1 }, colorKey: 'portalA' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -42.4 },
      },
    ],
  },

  // RUN 14: Espresso & Vermilion
  {
    id: 'run-14',
    dayIndex: 14,
    parTimeMs: 47000,
    palette: getPalette(3),
    stages: [
      {
        id: 'd14-s1',
        stage: 1,
        title: 'Double Corner',
        targets: [
          { id: 't1', pos: { x: 90, y: 130 }, radius: 24, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 270, y: 130 }, radius: 24, shape: 'square', hp: 1, maxHp: 1 },
        ],
        deflectors: [],
        portals: [],
        maxBounces: 8,
        solution: { angleDeg: -140 },
      },
      {
        id: 'd14-s2',
        stage: 2,
        title: 'Prism Gateway',
        targets: [
          { id: 't1', pos: { x: 180, y: 120 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
          { id: 't2', pos: { x: 85, y: 210 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 275, y: 210 }, radius: 22, shape: 'circle', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 120, 65, 240, 65),
        ],
        portals: [],
        maxBounces: 12,
        solution: { angleDeg: -129 },
      },
      {
        id: 'd14-s3',
        stage: 3,
        title: 'Grand Finale',
        targets: [
          { id: 't1', pos: { x: 180, y: 135 }, radius: 25, shape: 'hexagon', hp: 2, maxHp: 2 },
          { id: 't2', pos: { x: 85, y: 230 }, radius: 22, shape: 'square', hp: 1, maxHp: 1 },
          { id: 't3', pos: { x: 275, y: 230 }, radius: 22, shape: 'diamond', hp: 1, maxHp: 1 },
        ],
        deflectors: [
          defl('d1', 65, 110, 125, 55),
          defl('d2', 295, 110, 235, 55),
        ],
        portals: [
          { id: 'p1', pairId: 'r14', pos: { x: 280, y: 330 }, radius: 18, exitDir: { x: -1, y: 0 }, colorKey: 'portalB' },
          { id: 'p2', pairId: 'r14', pos: { x: 180, y: 265 }, radius: 18, exitDir: { x: 0, y: -1 }, colorKey: 'portalB' },
        ],
        maxBounces: 14,
        solution: { angleDeg: -102.2 },
      },
    ],
  },

];

// Hackathon launch epoch: Nov 24, 2026 UTC
const LAUNCH_EPOCH_DAY = 20781;

export function getEditionNumber(timestampMs: number): number {
  const epochDay = Math.floor(timestampMs / 86400000);
  return Math.max(1, epochDay - LAUNCH_EPOCH_DAY + 1);
}

export function getDailyRunByTimestamp(timestampMs: number): DailyRun {
  const epochDay = Math.floor(timestampMs / 86400000);
  const idx =
    ((epochDay % ALL_DAILY_RUNS.length) + ALL_DAILY_RUNS.length) %
    ALL_DAILY_RUNS.length;
  const baseRun = ALL_DAILY_RUNS[idx] ?? ALL_DAILY_RUNS[0];
  if (!baseRun) {
    throw new Error('ALL_DAILY_RUNS cannot be empty');
  }
  return {
    ...baseRun,
    dayIndex: getEditionNumber(timestampMs),
  };
}

export function getYesterdayRunByTimestamp(timestampMs: number): DailyRun {
  return getDailyRunByTimestamp(timestampMs - 86400000);
}

export function getUtcDayKey(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

export function getNextUtcMidnightIso(timestampMs: number): string {
  const nextEpochDay = Math.floor(timestampMs / 86400000) + 1;
  return new Date(nextEpochDay * 86400000).toISOString();
}
