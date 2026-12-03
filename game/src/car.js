// Senja Rush — the cars: the player's pick and the three AI rivals. Each car
// carries its paint, its number, its pace multipliers and its live race state
// (position on the track, lap, sector, speed, nitro), so the physics, the AI
// and the renderer all read the same object.
import { AI_DRIVERS, CAR_CHOICES, TOTAL_LAPS } from './config.js';
import { startPose } from './track.js';

function makeCar(choice, track, gridSlot, isPlayer) {
  const pose = startPose(track);
  // Grid slots stagger behind the start line, two abreast.
  const back = 70 + Math.floor(gridSlot / 2) * 64;
  const side = gridSlot % 2 === 0 ? -30 : 30;
  const x = pose.x - Math.cos(pose.angle) * back + Math.sin(pose.angle) * side;
  const y = pose.y - Math.sin(pose.angle) * back - Math.cos(pose.angle) * side;
  return {
    name: choice.name,
    color: choice.color,
    dark: choice.dark,
    number: choice.number,
    topSpeed: choice.topSpeed,
    accel: choice.accel,
    grip: choice.grip,
    isPlayer,
    x,
    y,
    angle: pose.angle,
    speed: 0,
    drift: 0,
    nitro: 1,
    nitroActive: 0,
    lap: 1,
    sector: 0,
    sampleIndex: 0,
    offTrack: false,
    finished: false,
    finishMs: null,
    lapStartMs: 0,
    lapTimes: [],
    bestLapMs: null,
    progress: 0,
    smoke: 0,
    bumpCooldown: 0,
  };
}

export function createCars(track, playerChoiceIndex) {
  const player = makeCar(CAR_CHOICES[playerChoiceIndex], track, 0, true);
  const rivals = AI_DRIVERS.map((driver, i) => {
    const car = makeCar(CAR_CHOICES[driver.choice], track, i + 1, false);
    car.skill = driver.skill;
    car.aggression = driver.aggression;
    car.lineOffset = driver.lineOffset;
    return car;
  });
  return [player, ...rivals];
}

/** Total laps the car still owes, for the position order. */
export function lapsRemaining(car) {
  return TOTAL_LAPS - car.lap;
}
