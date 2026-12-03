// Senja Rush — the screenshot scenes behind ?shot=start|race|nitro|finish.
// Each one plays the real rules forward from a fresh world for a fixed time,
// steered by the autopilot, so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { createWorld, stepWorld } from './engine.js';
import { autopilotDrive } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const RACE_SECONDS = 29;
// 29 s, not 26 s: at 26 s the player is on the right-hand curve, so the road
// is only a strip on the frame's right edge and ~70% of the cover is empty
// grass. At 29 s the player is on the bottom straight heading west, the road
// runs horizontally across the whole frame, the field is still tight and the
// HUD still reads LAP 2/3.
const NITRO_SECONDS = 21;
const FINISH_LIMIT_SECONDS = 300;

/** Step the world forward `seconds`, the player driven by the autopilot. */
function playForward(world, seconds, forceNitroAtEnd) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const drive = autopilotDrive(world.player, world.track, world.random);
    if (forceNitroAtEnd && i > steps - 90) {
      // A full tank for the final stretch, so the flame is lit in the frame.
      if (i === steps - 89) world.player.nitro = 1;
      drive.nitro = true;
      drive.throttle = 1;
    }
    stepWorld(world, drive, STEP);
    if (world.over) break;
  }
}

/**
 * Set up the named scene (start, race, nitro or finish; any other name is
 * start) and return the world, the screen to draw over it and the best time
 * to show.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed ?? SHOT_SEED, 0);
  if (name === 'race') {
    playForward(world, RACE_SECONDS, false);
    return { world, screen: SCREEN_PLAY, bestMs: null };
  }
  if (name === 'nitro') {
    playForward(world, NITRO_SECONDS, true);
    return { world, screen: SCREEN_PLAY, bestMs: null };
  }
  if (name === 'finish') {
    playForward(world, FINISH_LIMIT_SECONDS, false);
    if (!world.over) {
      // The autopilot should finish a 3-lap race; if it somehow has not, the
      // scene is staged at the line with real lap times rather than faked.
      world.player.lap = 3;
      world.player.finished = true;
      world.player.finishMs = world.clockMs;
      world.over = true;
    }
    return { world, screen: SCREEN_OVER, bestMs: world.player.bestLapMs };
  }
  // Start: the grid, the title, the countdown about to begin.
  return { world, screen: SCREEN_TITLE, bestMs: null };
}

