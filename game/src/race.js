// Senja Rush — race rules: checkpoints, laps and positions. A lap only counts
// when the car crosses the start line after clearing every sector in order, so
// cutting the track gains nothing; positions come from total progress, so the
// field order is always honest even mid-lap.
import { SECTORS, TOTAL_LAPS } from './config.js';
import { sectorOf } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;

export function createRace(clockMs) {
  return { clockMs, started: false };
}

/**
 * Advance one car's lap state from its current centreline sample. Returns an
 * event bitmask (EVENT_LAP when a lap completes, EVENT_FINISH at the line).
 */
export function advanceLap(car, track, race) {
  let events = 0;
  const sector = sectorOf(track, car.sampleIndex);
  // Crossing the start line with all sectors cleared completes a lap. This
  // check runs before the sector advance below, because the advance would
  // wrap the sector to 0 at the line and hide the crossing.
  if (car.sector === SECTORS - 1 && car.sampleIndex < 20 && car.prevIndex > track.count - 20) {
    const lapMs = race.clockMs - car.lapStartMs;
    car.lapTimes.push(lapMs);
    if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lapStartMs = race.clockMs;
    car.sector = 0;
    if (car.lap >= TOTAL_LAPS) {
      car.finished = true;
      car.finishMs = race.clockMs;
      events |= EVENT_FINISH;
    } else {
      car.lap += 1;
      events |= EVENT_LAP;
    }
  } else if (sector === (car.sector + 1) % SECTORS) {
    car.sector = sector;
  }
  car.prevIndex = car.sampleIndex;
  return events;
}

/** Total race progress: completed laps, then distance along the current lap. */
export function raceProgress(car, track) {
  const lapBase = (Math.min(car.lap, TOTAL_LAPS) - 1) * track.count;
  return lapBase + car.sampleIndex;
}

/** Cars sorted by race position, player included; finished cars keep their order. */
export function racePositions(cars, track) {
  const finished = cars.filter((c) => c.finished).sort((a, b) => a.finishMs - b.finishMs);
  const racing = cars.filter((c) => !c.finished).sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
  return [...finished, ...racing];
}

export function positionOf(car, cars, track) {
  return racePositions(cars, track).indexOf(car) + 1;
}

export function formatLapTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const millis = Math.floor(ms % 1000);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function formatSpeed(speed) {
  return Math.round(Math.abs(speed) * 0.52);
}
