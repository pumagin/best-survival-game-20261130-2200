// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest useful node, gather it, eat when
// hungry, build a fire before dusk, swing at any wolf in reach), so the frame
// is what a short game really looks like and the same seed always gives the
// same frame. The end scene's pilot is deliberately careless: it gathers
// nothing and builds nothing, so the first night finishes it.
import { STEP, WORLD } from './config.js';
import { createWorld, isDay, resetWorld, stepWorld } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Blank input: no keys, no mouse, no craft. */
function idleInput() {
  return { mx: 0, my: 0, gather: false, attack: false, attackAngle: undefined, eatBerry: false, eatMushroom: false, craft: null };
}

function nearestUsefulNode(world, want) {
  const p = world.player;
  let best = null;
  let bestScore = Infinity;
  for (const node of world.nodes) {
    if (node.charges <= 0) continue;
    if (want && !want.includes(node.kind)) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    const score = d + (node.kind === 'tree' ? 0 : node.kind === 'rock' ? 10 : 25);
    if (score < bestScore) {
      bestScore = score;
      best = node;
    }
  }
  return best;
}

function nearestWolf(world) {
  const p = world.player;
  let best = null;
  let bestDist = Infinity;
  for (const wolf of world.wolves) {
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  return best;
}

/**
 * One step of the autopilot. `plan` says what this scene is after: gather
 * wood and stone and build a fire before dusk, or nothing at all.
 */
function autopilot(world, plan) {
  const input = idleInput();
  const p = world.player;
  if (plan === 'idle') return input;

  // A wolf in reach gets a swing first — survival before chores.
  const wolf = nearestWolf(world);
  if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 110) {
    input.attack = true;
    input.attackAngle = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    return input;
  }
  if (p.hunger < 45 && world.inventory.berry > 0) {
    input.eatBerry = true;
    return input;
  }
  if (p.health < 45 && world.inventory.mushroom > 0) {
    input.eatMushroom = true;
    return input;
  }
  // At night, hold by the fire: the wolves come to you, and the light is
  // where the screenshot wants them — circling just outside it.
  if (!isDay(world)) {
    const fire = world.structures.find((s) => s.kind === 'fire');
    if (fire) {
      const d = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (d > 80) {
        input.mx = (fire.x - p.x) / d;
        input.my = (fire.y - p.y) / d;
      }
      return input;
    }
  }
  // Fire before dusk: the first thing a careful player builds.
  const hasFire = world.structures.some((s) => s.kind === 'fire');
  if (!hasFire && world.clock > 45 && world.inventory.wood >= 5 && world.inventory.stone >= 3) {
    input.craft = 'fire';
    return input;
  }
  const hasWall = world.structures.some((s) => s.kind === 'wall');
  if (hasFire && !hasWall && world.inventory.wood >= 4 && world.clock > 58) {
    input.craft = 'wall';
    return input;
  }
  if (!p.hasSpear && world.inventory.wood >= 3 && world.inventory.stone >= 2 && world.clock > 30) {
    input.craft = 'spear';
    return input;
  }
  // Walk to the nearest useful node and gather it.
  const want = plan === 'gather' ? ['tree', 'rock', 'bush', 'fiber', 'mushroom'] : ['tree', 'rock'];
  const node = nearestUsefulNode(world, want);
  if (!node) return input;
  const d = Math.hypot(node.x - p.x, node.y - p.y);
  if (d < 60) {
    input.gather = true;
    return input;
  }
  input.mx = (node.x - p.x) / d;
  input.my = (node.y - p.y) / d;
  return input;
}

function runSteps(world, seconds, plan) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.over) break;
    stepWorld(world, autopilot(world, plan), STEP);
  }
}

/**
 * Set `world` to the named scene (start, day, night or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'day') {
    runSteps(world, 46, 'gather');
    return SCREEN_PLAY;
  }
  if (name === 'night') {
    // Five seconds into the night: the fire is lit, the wall is up, and the
    // whole pack is closing in — before the autopilot has swung at any of it.
    runSteps(world, WORLD.dayLength + 5, 'gather');
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    runSteps(world, 400, 'idle');
    if (!world.over) {
      // A stubborn run: put the player on death's door and let the night in.
      world.player.health = 4;
      world.clock = WORLD.dayLength + 2;
      world.nightSpawned = true;
      for (let i = 0; i < 3; i += 1) {
        world.wolves.push({
          x: world.player.x + 60 + i * 30,
          y: world.player.y - 40 + i * 25,
          hp: 3, maxHp: 3, state: 'hunt', fearless: true, attackCooldown: 0, howl: 0,
        });
      }
      runSteps(world, 30, 'idle');
    }
    return world.over ? SCREEN_OVER : SCREEN_PLAY;
  }
  // start: five quiet seconds of dawn, under the title.
  runSteps(world, 5, 'idle');
  return SCREEN_TITLE;
}

/** A fresh world for one seed, for the boot code. */
export function freshWorld(seed) {
  return createWorld(seed);
}
