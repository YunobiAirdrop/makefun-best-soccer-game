// Keyboard and mouse, read as state rather than events: the match asks each step which way
// the player leans, whether they sprint, and whether a kick button was pressed since the
// last step. Menus ask the mouse where it clicked.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyL: 'sprint',
  KeyJ: 'pass', KeyZ: 'pass',
  KeyK: 'shoot', KeyX: 'shoot',
  Space: 'confirm',
  KeyP: 'pause', Escape: 'pause',
};

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false, sprint: false };
  const button = { pass: false, shoot: false };
  let pressedActions = 0;
  let chargeHeld = false;
  const clicks = [];

  function toStage(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    event.preventDefault();
    if (name === 'pass' || name === 'shoot') {
      if (!event.repeat) {
        if (name === 'pass') pressedActions |= ACTION_PASS;
        else {
          pressedActions |= ACTION_SHOOT;
          chargeHeld = true;
        }
      }
      button[name] = true;
      return;
    }
    if (name === 'confirm') {
      if (!event.repeat) pressedActions |= ACTION_CONFIRM;
      return;
    }
    if (name === 'pause') {
      if (!event.repeat) pressedActions |= ACTION_PAUSE;
      return;
    }
    held[name] = true;
  });

  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    if (name === 'pass' || name === 'shoot') {
      button[name] = false;
      if (name === 'shoot') chargeHeld = false;
      return;
    }
    if (name in held) held[name] = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toStage(event);
    clicks.push(point);
    pressedActions |= ACTION_CONFIRM;
  });

  return {
    /** The unit direction the player leans, before the match scales it by speed. */
    direction() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return held.sprint;
    },
    /** True while the shoot key is held down, so a shot can be charged. */
    charging() {
      return chargeHeld;
    },
    /** The pass/shoot/confirm/pause presses since the last call; reading clears them. */
    takeActions() {
      const actions = pressedActions;
      pressedActions = 0;
      return actions;
    },
    /** Mouse clicks since the last call, in stage coordinates; reading clears them. */
    takeClicks() {
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
    /** The pointer's stage position right now, for menu hover. */
    pointer: { x: -1, y: -1 },
    trackPointer(event) {
      const point = toStage(event);
      this.pointer.x = point.x;
      this.pointer.y = point.y;
    },
  };
}
