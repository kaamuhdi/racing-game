// Senja Rush — Balap Senja Nusantara: every constant the game tunes from.
// One place for the canvas size, the track, the car physics, the race rules and
// the HUD, so a balance change never means hunting through the game code.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 118;
export const CAR_LENGTH = 46;
export const CAR_WIDTH = 24;
export const SECTORS = 8;

// Arcade car physics, tuned so a lap takes about 22 seconds at full pace.
export const CAR_PHYSICS = {
  accel: 430,
  brake: 760,
  reverseAccel: 260,
  maxSpeed: 470,
  maxReverse: 150,
  nitroMaxSpeed: 640,
  nitroAccel: 780,
  nitroSeconds: 2.6,
  grip: 7.5,
  driftGrip: 3.2,
  steerRate: 2.9,
  offTrackGrip: 0.45,
  offTrackDrag: 0.94,
  wallBounce: 0.55,
};

// The four cars on the grid: the player picks one, the other three race as AI.
export const CAR_CHOICES = [
  { name: 'Senja', color: '#ff7a1a', dark: '#c24e00', number: 7, topSpeed: 1.0, accel: 1.0, grip: 1.0 },
  { name: 'Ombak', color: '#1fa8e0', dark: '#0d6d96', number: 12, topSpeed: 1.02, accel: 0.96, grip: 1.04 },
  { name: 'Kelapa', color: '#37c978', dark: '#1d8a4a', number: 23, topSpeed: 0.98, accel: 1.05, grip: 0.98 },
  { name: 'Merapi', color: '#e33e5f', dark: '#9c1f38', number: 88, topSpeed: 1.03, accel: 0.98, grip: 0.95 },
];

// AI personalities: same cars, different racing lines and pace, so the field
// stays close instead of spreading out into a procession.
export const AI_DRIVERS = [
  { choice: 1, skill: 0.99, aggression: 0.55, lineOffset: -14 },
  { choice: 2, skill: 0.98, aggression: 0.75, lineOffset: 16 },
  { choice: 3, skill: 0.97, aggression: 0.9, lineOffset: 0 },
];

export const COUNTDOWN_SECONDS = 3;
export const BEST_KEY = 'senja-rush-best-ms';
export const SHOT_SEED = 20261203;
