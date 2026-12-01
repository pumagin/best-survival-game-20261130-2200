// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the valley, the weather and the wolves. ?shot=start|day|
// night|end (with &seed=N) stages that scene instead of running the loop,
// paints it once and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sounds } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);

let screen = 'title';
let best = readBest();
let lastTime = performance.now();
// Debug handle for live play-testing: screen + world state, read-only use.
window.__emberfall = { world, get screen() { return screen; } };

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function scoreOfNow() {
  const s = world.stats;
  return (world.day - 1) * 100 + s.gathered * 5 + s.kills * 15 + s.crafted * 10 + Math.floor(world.elapsed);
}

function announce(text) {
  status.textContent = text;
}

function startGame() {
  const fresh = createWorld(seed);
  Object.assign(world, fresh);
  screen = 'play';
  announce(`Day 1. Gather wood and stone before nightfall.`);
}

function togglePause() {
  if (screen === 'play') {
    screen = 'paused';
    announce('Paused.');
  } else if (screen === 'paused') {
    screen = 'play';
    announce('Back to the Hollow.');
  }
}

input.on('confirm', () => {
  if (screen === 'title' || screen === 'over') startGame();
});
input.on('pause', togglePause);
canvas.addEventListener('mousedown', () => {
  if (screen === 'title' || screen === 'over') startGame();
});

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - lastTime) / 1000);
  lastTime = now;
  if (screen === 'play') {
    const toWorldAngle = (sx, sy) => {
      const viewW = canvas.clientWidth || window.innerWidth;
      const viewH = canvas.clientHeight || window.innerHeight;
      const camX = Math.min(Math.max(world.player.x - viewW / 2, 0), Math.max(0, 1800 - viewW));
      const camY = Math.min(Math.max(world.player.y - viewH / 2, 0), Math.max(0, 1200 - viewH));
      return Math.atan2(sy + camY - world.player.y, sx + camX - world.player.x);
    };
    let acc = dt;
    while (acc >= STEP) {
      const before = {
        health: world.player.health,
        gathered: world.stats.gathered,
        kills: world.stats.kills,
        crafted: world.stats.crafted,
        wolves: world.wolves.length,
      };
      const snap = input.snapshot(toWorldAngle);
      const events = stepWorld(world, snap, STEP);
      // A sudden health drop is a wolf bite: starvation and cold creep slowly.
      if (before.health - world.player.health > 1) sounds.hurt();
      if (world.stats.gathered > before.gathered) sounds.pickup();
      if (world.stats.kills > before.kills) sounds.wolfDown();
      if (world.stats.crafted > before.crafted) sounds.craft();
      if (events & 2) {
        sounds.howl();
        announce(`Night ${world.day}. The wolves are out — stay near the fire.`);
      }
      if (events & 4) {
        sounds.dawn();
        announce(`Day ${world.day}. The pack has fled. Gather, build, eat.`);
      }
      if (events & 1) {
        sounds.gameOver();
        screen = 'over';
        const score = scoreOfNow();
        if (score > best) {
          best = score;
          saveBest(best);
        }
        announce(`The Hollow claims you. You survived ${world.day - 1} days, score ${score}.`);
      }
      acc -= STEP;
      if (world.over) break;
    }
  }
  renderer.render(world, screen, best);
  requestAnimationFrame(frame);
}

if (shot) {
  // A screenshot scene: stage it now, paint it once, and say it is ready.
  screen = stageShot(shot, world);
  if (screen === 'over') {
    const score = scoreOfNow();
    if (score > best) best = score;
  }
  renderer.render(world, screen, best);
  window.__shotReady = true;
} else {
  renderer.render(world, screen, best);
  requestAnimationFrame(frame);
}
