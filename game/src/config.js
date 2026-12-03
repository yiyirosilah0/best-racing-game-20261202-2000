// Ember Circuit — shared constants for the racing game.
// One job: every tunable number lives here so the other modules stay
// free of magic numbers. Classic scripts: these top-level constants are
// shared with every script loaded after this one.

const WORLD = { width: 2600, height: 1700 };

// Canvas the game draws into (desktop 16:9).
const VIEW = { width: 1280, height: 720 };

// The race: laps to win, cars on the grid.
const RACE = {
  laps: 3,
  cars: 4,
  countdownStepMs: 750,
};

// Track shape: half the asphalt width, and the kerb / wall margins.
const TRACK = {
  halfWidth: 62,
  wallMargin: 46,
  offTrackSlowdown: 0.42,
  sampleStep: 8,
};

// Car physics, tuned for a top-down arcade feel.
const CAR = {
  length: 46,
  width: 24,
  accel: 430,
  brake: 760,
  reverseMax: 190,
  topSpeed: 640,
  grip: 2.7,
  offTrackGrip: 1.4,
  drag: 0.35,
};

// Displayed speed: pixels per second -> km/h.
const SPEED_SCALE = 0.32;

// The four cars: the player plus three rivals.
const DRIVERS = [
  { name: 'YOU', color: '#e8491d', dark: '#8f2708', isPlayer: true },
  { name: 'AZURE', color: '#2470e0', dark: '#123a75', isPlayer: false },
  { name: 'VOLT', color: '#f2c200', dark: '#8a6d00', isPlayer: false },
  { name: 'ORCHID', color: '#8e44ad', dark: '#4d235e', isPlayer: false },
];

// Sunset palette for the world around the circuit.
const PALETTE = {
  grassA: '#7fae56',
  grassB: '#6b9a48',
  sand: '#d9b380',
  asphalt: '#3c3f46',
  asphaltEdge: '#2b2e34',
  kerbRed: '#d23b2e',
  kerbWhite: '#f2ede2',
  lineWhite: '#f5f2e8',
  hudBg: 'rgba(12, 14, 20, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffb02e',
};
