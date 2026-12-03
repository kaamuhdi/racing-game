// Senja Rush — the AI drivers and the autopilot. Every rival chases a point
// on the racing line ahead of it, brakes for the hairpin, uses its nitro on
// the straights, and wobbles a little, so no two laps look the same. The
// autopilot is the same brain driving the player's car for the screenshots,
// which is why the staged frames are real racing, not posed pictures.
import { racingLinePoint } from './track.js';

function angleDifference(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Drive `car` toward the racing line. `skill` scales its top pace, `lineOffset`
 * its preferred line across the track, `aggression` how early it spends nitro.
 */
export function driveAI(car, track, dt, skill, lineOffset, aggression, random) {
  // Pure pursuit on a short lookahead: a long one cuts every corner across
  // the grass. Twelve samples plus a little speed is enough to track the line.
  const lookAhead = 12 + Math.abs(car.speed) * 0.025;
  const target = racingLinePoint(track, car.sampleIndex, Math.round(lookAhead), lineOffset);
  const targetAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDifference(targetAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  // Brake for the corners ahead: compare the tangent a little way up the road
  // with the tangent further on. A sharp turn coming means lift off early;
  // a gentle one is taken flat.
  const nearPoint = racingLinePoint(track, car.sampleIndex, 12, lineOffset);
  const farPoint = racingLinePoint(track, car.sampleIndex, 34, lineOffset);
  const turnAhead = Math.abs(angleDifference(farPoint.angle, nearPoint.angle));
  let wantSpeed = 470 * skill;
  if (turnAhead > 0.8) wantSpeed = 165;
  else if (turnAhead > 0.45) wantSpeed = 260;
  const throttle = car.speed < wantSpeed ? 1 : 0;

  // Nitro on a straight, when the tank is full and the road ahead is clear.
  const nitro = turnAhead < 0.15 && car.nitro > 0.95 && random() < aggression * 0.06;
  return { steer, throttle, nitro };
}

/** The screenshot autopilot: the player's car, driven like a careful rival. */
export function autopilotDrive(car, track, random) {
  return driveAI(car, track, 1 / 60, 0.99, 0, 0.5, random);
}
