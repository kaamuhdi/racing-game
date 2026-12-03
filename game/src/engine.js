// Senja Rush — the engine: one world object and one fixed step that moves it.
// The live loop and the screenshot stager both step through here, so a staged
// frame is a real race played forward, never a posed picture.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createCars } from './car.js';
import { advanceLap, createRace, racePositions, EVENT_FINISH, EVENT_LAP } from './race.js';
import { collideCars, updateCar } from './physics.js';
import { driveAI } from './ai.js';

export function createWorld(seed, playerChoiceIndex) {
  const random = createRandom(seed);
  const track = createTrack();
  const cars = createCars(track, playerChoiceIndex);
  for (const car of cars) car.prevIndex = 0;
  const race = createRace(0);
  return {
    random,
    track,
    cars,
    player: cars[0],
    race,
    particles: [],
    tyreMarks: [],
    clockMs: 0,
    message: '',
    messageUntil: 0,
    over: false,
  };
}

/** One fixed step of the race. `playerDrive` is the player's input, or null. */
export function stepWorld(world, playerDrive, dt) {
  world.clockMs += dt * 1000;
  world.race.clockMs = world.clockMs;
  const { track, cars, random } = world;
  let events = 0;

  for (const car of cars) {
    const drive = car.isPlayer
      ? playerDrive || { steer: 0, throttle: 0, nitro: false }
      : driveAI(car, track, dt, car.skill, car.lineOffset, car.aggression, random);
    const wasNitro = car.nitroActive > 0;
    const drifting = updateCar(car, drive, track, dt);
    if (car.nitroActive > 0 && !wasNitro && world.onNitro) world.onNitro(car);
    if (drifting) {
      // Rear-axle tyre marks and a puff of smoke while the car slides.
      const rearX = car.x - Math.cos(car.angle) * 16;
      const rearY = car.y - Math.sin(car.angle) * 16;
      const prev = car.prevRear || { x: rearX, y: rearY };
      world.tyreMarks.push({ x1: prev.x, y1: prev.y, x2: rearX, y2: rearY, life: 1 });
      if (world.tyreMarks.length > 500) world.tyreMarks.shift();
      if (random() < 0.5) {
        world.particles.push({ x: rearX, y: rearY, size: 7 + random() * 8, life: 1 });
      }
    }
    car.prevRear = { x: car.x - Math.cos(car.angle) * 16, y: car.y - Math.sin(car.angle) * 16 };
  }

  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      if (collideCars(cars[i], cars[j]) && world.onBump) world.onBump();
    }
  }

  for (const car of cars) {
    const carEvents = advanceLap(car, track, world.race);
    events |= carEvents;
    if (carEvents & EVENT_LAP) {
      world.message = car.isPlayer ? `LAP ${car.lap}!` : `${car.name.toUpperCase()} LAP ${car.lap}`;
      world.messageUntil = world.clockMs + 1800;
      if (world.onLap && car.isPlayer) world.onLap(car);
    }
    if (carEvents & EVENT_FINISH) {
      world.message = car.isPlayer ? 'FINISH!' : `${car.name.toUpperCase()} FINISH`;
      world.messageUntil = world.clockMs + 3000;
      if (car.isPlayer) world.over = true;
      if (world.onFinish && car.isPlayer) world.onFinish(car);
    }
  }

  if (world.clockMs > world.messageUntil) world.message = '';
  for (const puff of world.particles) puff.life -= dt * 1.4;
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const mark of world.tyreMarks) mark.life -= dt * 0.08;
  world.tyreMarks = world.tyreMarks.filter((m) => m.life > 0.05);
  return events;
}

/** Positions now, for the HUD and the results screen. */
export function currentPositions(world) {
  return racePositions(world.cars, world.track);
}

export { STEP };
