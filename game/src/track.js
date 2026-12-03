// Senja Rush — the track: a sunset coastal circuit, "Sirkuit Pantai Senja".
// A closed Catmull-Rom loop through thirteen control points, sampled into a
// dense centreline the physics, the AI and the minimap all read from. The loop
// runs clockwise, hugs the beach on the outside, and has one hairpin, one fast
// sweeper and a chicane, so braking early is rewarded and the shape is
// recognisable from a single screenshot.
import { SECTORS, TRACK_WIDTH } from './config.js';

const CONTROL_POINTS = [
  [420, 1420], [620, 920], [1120, 620], [1820, 560], [2520, 660],
  [3020, 1020], [3220, 1520], [2900, 1920], [2400, 2120], [1820, 1960],
  [1520, 2260], [920, 2220], [520, 1920],
];
const SAMPLES = 480;

// Boost pads sit on the straights, nitro pickups just off the racing line.
const BOOST_SAMPLES = [70, 215, 355];
const PICKUP_SAMPLES = [40, 150, 260, 400];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const points = [];
  const n = CONTROL_POINTS.length;
  const perSegment = SAMPLES / n;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < perSegment; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / perSegment));
    }
  }
  return points.map(([x, y], i) => {
    const next = points[(i + 1) % points.length];
    const prev = points[(i - 1 + points.length) % points.length];
    const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    return { x, y, angle, nx: Math.cos(angle + Math.PI / 2), ny: Math.sin(angle + Math.PI / 2) };
  });
}

export function createTrack() {
  const samples = buildSamples();
  const count = samples.length;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  const bounds = { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  const boostPads = BOOST_SAMPLES.map((i) => ({ index: i, x: samples[i].x, y: samples[i].y, angle: samples[i].angle }));
  const pickups = PICKUP_SAMPLES.map((i, k) => ({
    index: i,
    x: samples[i].x + samples[i].nx * (k % 2 === 0 ? 34 : -34),
    y: samples[i].y + samples[i].ny * (k % 2 === 0 ? 34 : -34),
    taken: false,
  }));
  return { samples, count, bounds, boostPads, pickups, halfWidth: TRACK_WIDTH / 2 };
}

/** Nearest centreline sample to (x, y), searching a window around `hint`. */
export function nearestSample(track, x, y, hint) {
  let best = hint;
  let bestDist = Infinity;
  for (let d = -28; d <= 28; d += 1) {
    const i = (hint + d + track.count) % track.count;
    const s = track.samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestDist) };
}

/** Signed distance from the centreline: negative is inside the loop. */
export function trackOffset(track, x, y, index) {
  const s = track.samples[index];
  const dx = x - s.x;
  const dy = y - s.y;
  return dx * s.nx + dy * s.ny;
}

export function sectorOf(track, index) {
  return Math.floor((index / track.count) * SECTORS);
}

export function startPose(track) {
  const s = track.samples[0];
  return { x: s.x, y: s.y, angle: s.angle };
}

/** A point on the racing line `ahead` samples past `index`, offset across the track. */
export function racingLinePoint(track, index, ahead, offset) {
  const i = (index + ahead + track.count) % track.count;
  const s = track.samples[i];
  return { x: s.x + s.nx * offset, y: s.y + s.ny * offset, angle: s.angle };
}

/** Total centreline length, for lap-time estimates. */
export function trackLength(track) {
  let length = 0;
  for (let i = 0; i < track.count; i += 1) {
    const a = track.samples[i];
    const b = track.samples[(i + 1) % track.count];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return length;
}
