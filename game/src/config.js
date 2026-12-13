// Hook & Line - Game Configuration
// All tuning numbers, colors, and constants in one place.

export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;  // Fixed simulation step (60 Hz)

export const ROD = {
  x: 1100,           // Rod base X position (on shore)
  y: 580,            // Rod base Y position
  length: 320,       // Rod length
  tipOffset: 20,     // Line attachment point from tip
  castPower: 18,     // Max cast velocity multiplier
  castAngleMin: -1.2, // Min cast angle (radians, toward water)
  castAngleMax: -0.3, // Max cast angle
};

export const LINE = {
  segments: 24,      // Number of line segments for physics
  segmentLength: 14, // Length of each segment
  stiffness: 0.92,   // Line stiffness (0-1)
  damping: 0.98,     // Damping per segment
  gravity: 0.45,     // Gravity on line segments
  waterDrag: 0.92,   // Drag when in water
  airDrag: 0.995,    // Drag in air
};

export const FISH = {
  species: [
    { id: 'minnow', name: 'Minnow', baseWeight: 0.05, rarity: 0.35, color: '#8ecae6', speed: 1.2, fight: 0.3, value: 2, depth: { min: 0.15, max: 0.45 }, behavior: 'school' },
    { id: 'perch', name: 'Yellow Perch', baseWeight: 0.3, rarity: 0.25, color: '#ffd60a', speed: 1.0, fight: 0.5, value: 8, depth: { min: 0.25, max: 0.6 }, behavior: 'ambush' },
    { id: 'bass', name: 'Largemouth Bass', baseWeight: 1.8, rarity: 0.18, color: '#2d6a4f', speed: 1.3, fight: 0.8, value: 25, depth: { min: 0.3, max: 0.7 }, behavior: 'lure' },
    { id: 'trout', name: 'Rainbow Trout', baseWeight: 0.8, rarity: 0.12, color: '#e63946', speed: 1.5, fight: 0.9, value: 40, depth: { min: 0.2, max: 0.55 }, behavior: 'drift' },
    { id: 'pike', name: 'Northern Pike', baseWeight: 3.5, rarity: 0.07, color: '#1b4332', speed: 1.8, fight: 0.95, value: 80, depth: { min: 0.35, max: 0.8 }, behavior: 'ambush' },
    { id: 'salmon', name: 'Chinook Salmon', baseWeight: 8.0, rarity: 0.03, color: '#d4a373', speed: 2.0, fight: 1.0, value: 150, depth: { min: 0.4, max: 0.85 }, behavior: 'run' },
  ],
  maxActive: 12,
  spawnInterval: 3.5,
  biteChanceBase: 0.008,
  biteChanceLure: 0.025,
};

export const REEL = {
  dragMax: 0.15,       // Max drag force
  dragUpgrade: 0.03,   // Per upgrade level
  retrieveSpeed: 8.0,  // Base retrieve speed (units/sec)
  speedUpgrade: 1.5,   // Per upgrade level
  lineCapacity: 200,   // Max line length
  capacityUpgrade: 30, // Per upgrade level
};

export const PLAYER = {
  money: 50,
  xp: 0,
  level: 1,
  xpPerLevel: 100,
};

export const SHOP = {
  items: [
    { id: 'drag', name: 'Smooth Drag', desc: 'Reduces line tension when fighting fish', maxLevel: 5, baseCost: 30, costScale: 1.8 },
    { id: 'speed', name: 'Quick Retrieve', desc: 'Faster line retrieval', maxLevel: 5, baseCost: 25, costScale: 1.7 },
    { id: 'capacity', name: 'Long Line', desc: 'Increases maximum casting distance', maxLevel: 4, baseCost: 20, costScale: 1.6 },
    { id: 'lure_basic', name: 'Spinnerbait', desc: 'Attracts predatory fish', maxLevel: 1, baseCost: 40, costScale: 1 },
    { id: 'lure_adv', name: 'Crankbait', desc: 'Dives deep, triggers reaction strikes', maxLevel: 1, baseCost: 80, costScale: 1 },
    { id: 'lure_pro', name: 'Swimbait', desc: 'Realistic action for trophy fish', maxLevel: 1, baseCost: 150, costScale: 1 },
  ],
};

export const WATER = {
  surfaceY: 420,
  depth: 300,
  waveAmplitude: 8,
  waveFrequency: 0.008,
  waveSpeed: 0.7,
  causticSpeed: 0.3,
  colorDeep: '#0d1b2a',
  colorShallow: '#1b2a4a',
  surfaceColor: '#1a3a5c',
  foamColor: '#e0e8f0',
};

export const SKY = {
  dayColors: ['#0a0f1a', '#1a2a4a', '#2d4a6b'],
  dawnColors: ['#2d1b3d', '#8b4a6b', '#d4a373'],
  nightColors: ['#050812', '#0a1220', '#151f3a'],
  starCount: 120,
  sunRadius: 60,
  moonRadius: 40,
};

export const PALETTE = {
  // UI
  panel: '#141d2e',
  panelBorder: '#2a3f5e',
  text: '#e8f0f8',
  textMuted: '#8b9cb5',
  accent: '#ffd60a',
  accentDim: '#b8a000',
  danger: '#e63946',
  success: '#2ecc71',
  // Rod
  rodBlank: '#2d1b0e',
  rodWrap: '#8b4513',
  rodGuide: '#6b5b4a',
  handle: '#3d2817',
  // Line
  lineColor: '#e8e8e8',
  lineWet: '#a8c8e8',
  // Fish
  hook: '#8b7a6a',
  bobber: '#ff3333',
  // Water
  waterEdge: '#0f1a2a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const SAVE_KEY = 'hook-and-line.save.v1';

export const SCREEN = { TITLE: 0, PLAY: 1, PAUSED: 2, SHOP: 3, LOG: 4, SETTINGS: 5 };

export const INPUT_ACTION = { CAST: 1, REEL: 2, PAUSE: 4, MENU: 8, CONFIRM: 16, BACK: 32 };