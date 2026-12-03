// Senja Rush — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between five screens: title, countdown, race, paused and results.
//
// ?shot=start|race|nitro|finish (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, COUNTDOWN_SECONDS, SHOT_SEED, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, currentPositions, stepWorld } from './engine.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESET, createInput } from './input.js';
import { resetCarToTrack } from './physics.js';
import { createRenderer, resultsHitAreas, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, titleHitAreas } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const staged = stageShot(name, seed);
  const world = staged.world;
  renderer.buildPalms(world.track, createRandom(seed));
  // Debug handle for automated QA (headless shot checks read the live state).
  Object.defineProperty(window, '__senja', {
    get: () => ({ world, screen: staged.screen, selectedCar: 0 }),
  });
  const view = {
    track: world.track,
    cars: world.cars,
    player: world.player,
    particles: world.particles,
    tyreMarks: world.tyreMarks,
    race: { message: world.message },
    positions: currentPositions(world),
    screen: staged.screen,
    countdown: 0,
    clockMs: world.clockMs,
    carChoices: [],
    selectedCar: 0,
    bestMs: staged.bestMs,
  };
  // The title shot needs the car cards; the others need their own world.
  if (staged.screen === SCREEN_TITLE) {
    import('./config.js').then((config) => {
      view.carChoices = config.CAR_CHOICES;
      paint();
    });
  }
  let painted = 0;
  function paint() {
    view.clockMs = world.clockMs;
    view.race.message = world.message;
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  if (staged.screen !== SCREEN_TITLE) requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let world = createWorld(seed, 0);
  renderer.buildPalms(world.track, createRandom(seed));
  let screen = SCREEN_TITLE;
  let selectedCar = 0;
  let best = readBest();
  let countdown = 0;
  let countdownBeeped = 0;
  let accumulator = 0;
  let last = performance.now();

  world.onNitro = () => audio.nitro();
  world.onBump = () => audio.bump();
  world.onLap = () => audio.lap();
  world.onFinish = (car) => {
    audio.fanfare();
    audio.stopEngine();
    if (car.finishMs > 0 && (best === 0 || car.finishMs < best)) {
      best = car.finishMs;
      saveBest(best);
    }
  };

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    world = createWorld(seed, selectedCar);
    renderer.buildPalms(world.track, createRandom(seed));
    world.onNitro = () => audio.nitro();
    world.onBump = () => audio.bump();
    world.onLap = () => audio.lap();
    world.onFinish = (car) => {
      audio.fanfare();
      audio.stopEngine();
      if (car.finishMs > 0 && (best === 0 || car.finishMs < best)) {
        best = car.finishMs;
        saveBest(best);
      }
    };
    audio.unlock();
    countdown = COUNTDOWN_SECONDS;
    countdownBeeped = 0;
    screen = SCREEN_COUNTDOWN;
    announce('Siap... 3, 2, 1, GO!');
  }

  function hitArea(areas, click) {
    if (!click) return null;
    for (const area of areas) {
      if (click.x >= area.x && click.x <= area.x + area.w && click.y >= area.y && click.y <= area.y + area.h) return area.id;
    }
    return null;
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_TITLE) {
      const hit = hitArea(titleHitAreas(selectedCar), click);
      if (hit && hit.startsWith('car-')) selectedCar = Number(hit.slice(4));
      else if (hit === 'start' || actions & ACTION_CONFIRM) startRace();
    } else if (screen === SCREEN_OVER) {
      if (hitArea(resultsHitAreas(), click) === 'again' || actions & ACTION_CONFIRM) {
        screen = SCREEN_TITLE;
        announce('Senja Rush. Pilih mobil, lalu mulai balapan.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (actions & ACTION_RESET) {
        resetCarToTrack(world.player, world.track);
        announce('Mobil kembali ke trek.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM) || click) {
        screen = SCREEN_PLAY;
        announce('Lanjut balapan.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      return;
    }
    const drive = input.drive();
    stepWorld(world, { steer: drive.steer, throttle: drive.throttle, nitro: input.nitroHeld() }, STEP);
    audio.setEngine(world.player.speed, true);
    if (world.over) {
      screen = SCREEN_OVER;
      announce(`Finish! Posisi ${currentPositions(world).indexOf(world.player) + 1}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN) {
      countdown -= Math.min(accumulator, MAX_FRAME);
      accumulator = 0;
      const whole = Math.ceil(countdown);
      if (whole !== countdownBeeped && whole > 0) {
        countdownBeeped = whole;
        audio.countdown(false);
      }
      if (countdown <= 0) {
        screen = SCREEN_PLAY;
        audio.countdown(true);
        announce('GO! Balapan dimulai.');
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
      audio.setEngine(0, false);
    }
    renderer.draw({
      track: world.track,
      cars: world.cars,
      player: world.player,
      particles: world.particles,
      tyreMarks: world.tyreMarks,
      race: { message: world.message },
      positions: currentPositions(world),
      screen,
      countdown: Math.max(0, countdown),
      clockMs: world.clockMs,
      carChoices: [],
      selectedCar,
      bestMs: best,
    });
  }

  // Debug handle for automated QA (headless playtests read the live state).
  Object.defineProperty(window, '__senja', {
    get: () => ({ world, screen, selectedCar }),
  });

  // The title needs the car list; import it once and start the loop.
  import('./config.js').then((config) => {
    const originalDraw = renderer.draw.bind(renderer);
    renderer.draw = (view) => {
      view.carChoices = config.CAR_CHOICES;
      originalDraw(view);
    };
    announce('Senja Rush. Pilih mobil, lalu mulai balapan.');
    requestAnimationFrame(frame);
  });
}

if (shot) runShot(shot);
else runGame();
