// Keyboard, mouse and touch, all speaking one shape the world understands:
// { mx, my, gather, attack, attackAngle, eatBerry, eatMushroom, craft }.
// Eat and craft are edge actions: each key press fires once, then clears.
import { RECIPES } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

/** Attach listeners to `canvas` and the window; returns the live input state. */
export function createInput(canvas) {
  const held = new Set();
  const queue = { eatBerry: false, eatMushroom: false, craft: null };
  const mouse = { x: 0, y: 0, down: false };
  let touchMove = null;
  let touchAttack = null;
  const listeners = { confirm: [], pause: [] };

  function onKeyDown(event) {
    if (event.repeat) return;
    if (event.code === 'Enter' || event.code === 'Space') {
      if (event.code === 'Enter') {
        listeners.confirm.forEach((fn) => fn());
        event.preventDefault();
      }
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      listeners.pause.forEach((fn) => fn());
    }
    if (event.code === 'KeyQ') queue.eatBerry = true;
    if (event.code === 'KeyF') queue.eatMushroom = true;
    const recipe = RECIPES.find((r) => `Digit${r.key}` === event.code || `Numpad${r.key}` === event.code);
    if (recipe) queue.craft = recipe.id;
    held.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }
  function onTouchStart(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    for (const t of event.changedTouches) {
      const x = t.clientX - rect.left;
      const y = t.clientY - rect.top;
      if (x < rect.width / 2) touchMove = { x, y, id: t.identifier };
      else touchAttack = { x, y, id: t.identifier };
    }
  }
  function onTouchMove(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    for (const t of event.changedTouches) {
      const x = t.clientX - rect.left;
      const y = t.clientY - rect.top;
      if (touchMove && t.identifier === touchMove.id) touchMove = { x, y, id: t.identifier };
      if (touchAttack && t.identifier === touchAttack.id) touchAttack = { x, y, id: t.identifier };
    }
  }
  function onTouchEnd(event) {
    for (const t of event.changedTouches) {
      if (touchMove && t.identifier === touchMove.id) touchMove = null;
      if (touchAttack && t.identifier === touchAttack.id) touchAttack = null;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);
  canvas.addEventListener('touchcancel', onTouchEnd);

  return {
    /** Subscribe to a confirm (Enter / click) or pause (P / Esc) action. */
    on(action, fn) {
      listeners[action].push(fn);
    },
    /** The mouse position in canvas pixels, for aiming and menus. */
    mouse,
    /**
     * One frame of input, in world coordinates. `toWorldAngle` turns a canvas
     * point into a world angle from the player. Edge actions clear on read.
     */
    snapshot(toWorldAngle) {
      let mx = 0;
      let my = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          mx += dir[0];
          my += dir[1];
        }
      }
      // Touch: drag on the left half steers, a tap on the right half attacks.
      if (touchMove) {
        const cx = canvas.clientWidth / 2;
        const cy = canvas.clientHeight / 2;
        mx = (touchMove.x - cx) / 120;
        my = (touchMove.y - cy) / 120;
        const len = Math.hypot(mx, my);
        if (len > 1) {
          mx /= len;
          my /= len;
        }
      }
      const attack = held.has('Space') || mouse.down || touchAttack !== null;
      let attackAngle;
      if (mouse.down || touchAttack) {
        const point = touchAttack ?? mouse;
        attackAngle = toWorldAngle(point.x, point.y);
      }
      const out = {
        mx,
        my,
        gather: held.has('KeyE'),
        attack,
        attackAngle,
        eatBerry: queue.eatBerry,
        eatMushroom: queue.eatMushroom,
        craft: queue.craft,
      };
      queue.eatBerry = false;
      queue.eatMushroom = false;
      queue.craft = null;
      return out;
    },
  };
}
