// Senja Rush — arcade car physics: throttle and brake, steering that bites
// harder the faster you go, drift that leaves tyre marks and smoke, sand that
// drags you down off the asphalt, walls that bounce you back, and boost pads
// and nitro pickups that pay for a brave line.
import { CAR_LENGTH, CAR_PHYSICS, CAR_WIDTH } from './config.js';
import { nearestSample, trackOffset } from './track.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Move one car one fixed step. `drive` is { steer: -1..1, throttle: -1..1,
 * nitro: boolean }. Returns true while the car is drifting hard enough to
 * leave marks.
 */
export function updateCar(car, drive, track, dt) {
  const p = CAR_PHYSICS;
  car.bumpCooldown = Math.max(0, (car.bumpCooldown || 0) - dt);
  const nitroOn = drive.nitro && car.nitro > 0 && car.speed > 40;
  if (nitroOn) {
    car.nitro = Math.max(0, car.nitro - dt / p.nitroSeconds);
    car.nitroActive = 0.12;
  } else if (car.nitroActive > 0) {
    car.nitroActive -= dt;
  }

  const maxSpeed = (nitroOn ? p.nitroMaxSpeed : p.maxSpeed) * car.topSpeed;
  const accel = (nitroOn ? p.nitroAccel : p.accel) * car.accel;
  if (drive.throttle > 0) car.speed += accel * dt;
  else if (drive.throttle < 0) {
    car.speed -= (car.speed > 20 ? p.brake : p.reverseAccel) * dt;
  } else {
    car.speed -= car.speed * 0.55 * dt;
  }
  car.speed = clamp(car.speed, -p.maxReverse, maxSpeed);

  // Steering: full lock at crawl, a gentler bite at speed, and a drift slide
  // when you turn hard while fast.
  const speedFactor = clamp(Math.abs(car.speed) / 260, 0, 1);
  const steerAuthority = p.steerRate * (1 - speedFactor * 0.55);
  const steering = drive.steer * steerAuthority * Math.sign(car.speed || 1);
  const drifting = Math.abs(drive.steer) > 0.7 && Math.abs(car.speed) > 240;
  car.angle += steering * dt * (drifting ? 1.25 : 1);
  car.drift = drifting ? car.drift + (drive.steer * 0.35 - car.drift) * dt * 6 : car.drift * (1 - dt * 8);
  car.smoke = drifting ? 1 : Math.max(0, car.smoke - dt * 2);

  // Move, then find where the track is under the car.
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const offset = trackOffset(track, car.x, car.y, near.index);
  car.offTrack = Math.abs(offset) > track.halfWidth;
  if (car.offTrack) {
    // Sand and grass drag the car down and loosen the steering.
    car.speed *= 1 - (1 - p.offTrackDrag) * dt * 8;
    if (Math.abs(offset) > track.halfWidth + CAR_WIDTH) {
      // The wall: push the car back onto the asphalt and bleed its speed.
      const push = Math.abs(offset) - track.halfWidth - CAR_WIDTH * 0.5;
      const s = track.samples[near.index];
      const sign = offset > 0 ? -1 : 1;
      car.x += s.nx * sign * push;
      car.y += s.ny * sign * push;
      car.speed *= p.wallBounce;
    }
  }

  // Boost pads: a short kick when the car rolls over one.
  for (const pad of track.boostPads) {
    const dx = car.x - pad.x;
    const dy = car.y - pad.y;
    if (dx * dx + dy * dy < 70 * 70) car.speed = Math.min(car.speed + 260 * dt, p.nitroMaxSpeed);
  }
  // Nitro pickups refill the tank.
  for (const pickup of track.pickups) {
    if (pickup.taken) continue;
    const dx = car.x - pickup.x;
    const dy = car.y - pickup.y;
    if (dx * dx + dy * dy < 52 * 52) {
      pickup.taken = true;
      car.nitro = 1;
    }
  }
  return drifting;
}

/**
 * Shove two overlapping cars apart. A fresh impact scrubs a little speed from
 * both, once per contact — never every step they overlap, or the pair could
 * never accelerate out of the bump (the old code averaged their speeds each
 * step, which pinned two touching cars at one speed forever).
 * Returns true only on a fresh impact (for the bump sound).
 */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = CAR_LENGTH * 0.85;
  if (dist === 0 || dist >= minDist) return false;
  const push = (minDist - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  if (a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
    a.speed *= 0.94;
    b.speed *= 0.94;
    a.bumpCooldown = 0.5;
    b.bumpCooldown = 0.5;
    return true;
  }
  return false;
}

/** Put a spun-out car back on the centreline, facing the racing direction. */
export function resetCarToTrack(car, track) {
  const s = track.samples[car.sampleIndex];
  car.x = s.x;
  car.y = s.y;
  car.angle = s.angle;
  car.speed = 0;
  car.drift = 0;
}
