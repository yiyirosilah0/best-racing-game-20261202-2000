// Ember Circuit — the track.
// One job: build the circuit centreline from control points, sample it
// into an even polyline, and answer every geometric question the game
// asks: nearest point on the line, distance from it, lap progress, the
// start/finish line and the checkpoints that stop corner-cutting.

// Control points of the loop, clockwise, in world coordinates. The
// first point is the start/finish line, placed mid-way along the long
// bottom straight so the grid launches onto a straight, not a corner.
const CONTROL_POINTS = [
  [1240, 1400], [1750, 1420], [2160, 1300],
  [2360, 1050], [2320, 760], [2140, 560], [2220, 330], [1960, 190],
  [1520, 210], [1180, 300], [1020, 520], [760, 470], [520, 560],
  [380, 820], [420, 1080], [320, 1320], [760, 1420],
];

// One Catmull-Rom segment between p1 and p2, guided by p0 and p3.
function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline into evenly spaced points with headings.
function buildTrackSamples() {
  const n = CONTROL_POINTS.length;
  const dense = [];
  const steps = 24;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < steps; s++) {
      dense.push(catmullRomPoint(p0, p1, p2, p3, s / steps));
    }
  }
  // Resample to an even step so progress is uniform along the loop.
  const samples = [];
  let carried = 0;
  let prev = dense[0];
  for (let i = 1; i <= dense.length; i++) {
    const p = dense[i % dense.length];
    let d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    while (carried + d >= TRACK.sampleStep) {
      const need = TRACK.sampleStep - carried;
      const t = need / d;
      const q = [prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t];
      samples.push(q);
      prev = q;
      d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      carried = 0;
    }
    carried += d;
    prev = p;
  }
  // Heading of each sample from its neighbours.
  const count = samples.length;
  const withHeading = samples.map((p, i) => {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    return { x: p[0], y: p[1], heading: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  });
  // Curvature per sample, for kerbs and AI braking.
  for (let i = 0; i < count; i++) {
    const h0 = withHeading[(i - 4 + count) % count].heading;
    const h1 = withHeading[(i + 4) % count].heading;
    let dh = h1 - h0;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    withHeading[i].curve = Math.abs(dh);
  }
  return withHeading;
}

const TRACK_SAMPLES = buildTrackSamples();
const TRACK_LENGTH = TRACK_SAMPLES.length * TRACK.sampleStep;
const TRACK_COUNT = TRACK_SAMPLES.length;

// Checkpoints at quarter marks of the loop; a lap only counts after
// all three have been passed in order.
const CHECKPOINTS = [
  Math.floor(TRACK_COUNT * 0.25),
  Math.floor(TRACK_COUNT * 0.5),
  Math.floor(TRACK_COUNT * 0.75),
];

// Index of the closest sample to a world point (brute force is fine:
// ~1000 samples, 4 cars, 60 times a second).
function nearestSampleIndex(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < TRACK_COUNT; i++) {
    const s = TRACK_SAMPLES[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Normalised distance along the loop, 0..1, for a sample index.
function sampleProgress(index) {
  return index / TRACK_COUNT;
}

// World position of a point on the centreline, with a lateral offset.
function pointOnTrack(index, lateral) {
  const s = TRACK_SAMPLES[((index % TRACK_COUNT) + TRACK_COUNT) % TRACK_COUNT];
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, heading: s.heading };
}

// Is a world point on the asphalt (within half width plus a margin)?
function isOnTrack(x, y, margin) {
  return nearestSampleIndex(x, y).dist <= TRACK.halfWidth + (margin || 0);
}
