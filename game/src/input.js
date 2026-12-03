// Senja Rush — keyboard and mouse input. Keys are read as a held set every
// frame; one-shot actions (confirm, pause, nitro, reset) are queued and taken
// once by the loop, so a held key never double-fires a menu.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_NITRO = 4;
export const ACTION_RESET = 8;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Shift: ACTION_NITRO,
  r: ACTION_RESET,
  R: ACTION_RESET,
};

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.key);
    const action = KEY_ACTIONS[event.key];
    if (action !== undefined) queued |= action;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
  }
  function onKeyUp(event) {
    keys.delete(event.key);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  function onClick(event) {
    onMouseMove(event);
    click = { x: mouse.x, y: mouse.y };
  }
  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  const down = (...names) => names.some((name) => keys.has(name));

  return {
    /** Steering and throttle this frame: -1..1 steer, -1..1 throttle. */
    drive() {
      const steer = (down('ArrowRight', 'd', 'D') ? 1 : 0) - (down('ArrowLeft', 'a', 'A') ? 1 : 0);
      const throttle = (down('ArrowUp', 'w', 'W') ? 1 : 0) - (down('ArrowDown', 's', 'S') ? 1 : 0);
      return { steer, throttle };
    },
    nitroHeld() {
      return down(' ');
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    mouse() {
      return mouse;
    },
  };
}
