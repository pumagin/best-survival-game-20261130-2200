// Emberfall's world: the valley, its resources, the day-night clock, the
// wolves, and everything the player builds. Pure simulation — no drawing
// here, no input here. One fixed step at a time.
import { NODES, PLAYER, RECIPES, SCORE, STEP, WOLF, WORLD } from './config.js';
import { createRandom, randomInt } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_NIGHT = 2;
export const EVENT_DAWN = 4;

/** How many of each node a fresh valley grows. */
const NODE_COUNTS = { tree: 26, rock: 14, bush: 12, mushroom: 10, fiber: 14 };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Scatter nodes across the valley, keeping the spawn clearing open. */
function growNodes(random) {
  const nodes = [];
  const centre = { x: WORLD.width / 2, y: WORLD.height / 2 };
  for (const [kind, count] of Object.entries(NODE_COUNTS)) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = 60 + random() * (WORLD.width - 120);
        y = 60 + random() * (WORLD.height - 120);
        tries += 1;
      } while (tries < 24 && (distance(x, y, centre.x, centre.y) < 130
        || nodes.some((n) => distance(x, y, n.x, n.y) < 64)));
      const charges = NODES[kind].charges;
      nodes.push({ kind, x, y, charges, maxCharges: charges, sway: random() * Math.PI * 2 });
    }
  }
  return nodes;
}

function freshPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    facing: -Math.PI / 2,
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    attackCooldown: 0,
    swing: 0,
    hurtFlash: 0,
    gatherTarget: null,
    gatherProgress: 0,
    torchTime: 0,
    hasSpear: false,
  };
}

/** A new world from `seed`: the same seed, the same valley. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const world = {
    seed,
    random,
    day: 1,
    /** Seconds into the current day (0..dayLength+nightLength). */
    clock: 0,
    weather: 'clear',
    rain: 0,
    player: freshPlayer(),
    inventory: { wood: 2, stone: 1, berry: 2, mushroom: 0, fiber: 0 },
    nodes: growNodes(random),
    structures: [],
    wolves: [],
    floaters: [],
    stats: { gathered: 0, crafted: 0, kills: 0, repelled: 0 },
    over: false,
    overReason: '',
    nightSpawned: false,
    elapsed: 0,
  };
  return world;
}

/** The world as it was at the start of the current day: used by screenshots. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
}

/** True while the sun is up. */
export function isDay(world) {
  return world.clock < WORLD.dayLength;
}

/** 0..1 daylight: 1 at noon, ~0.22 at deep night, ramping at dusk and dawn. */
export function daylight(world) {
  const { dayLength, nightLength } = WORLD;
  const cycle = dayLength + nightLength;
  const t = world.clock;
  const dusk = 8;
  const dawn = 8;
  if (t < dayLength - dusk) return 1;
  if (t < dayLength) return 1 - (0.72 * (t - (dayLength - dusk))) / dusk;
  if (t < cycle - dawn) return 0.28;
  return 0.28 + (0.72 * (t - (cycle - dawn))) / dawn;
}

/** Points earned so far. */
export function scoreOf(world) {
  const s = world.stats;
  return (world.day - 1) * SCORE.perDay + s.gathered * SCORE.perGather
    + s.kills * SCORE.perKill + s.crafted * SCORE.perCraft
    + Math.floor(world.elapsed);
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, age: 0 });
  if (world.floaters.length > 24) world.floaters.shift();
}

function nearestNode(world, maxDist) {
  const p = world.player;
  let best = null;
  let bestDist = maxDist;
  for (const node of world.nodes) {
    if (node.charges <= 0) continue;
    const d = distance(p.x, p.y, node.x, node.y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

function nearestFire(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const s of world.structures) {
    if (s.kind !== 'fire') continue;
    const d = distance(x, y, s.x, s.y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

function nearestShelter(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const s of world.structures) {
    if (s.kind !== 'shelter') continue;
    const d = distance(x, y, s.x, s.y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

function canAfford(world, cost) {
  return Object.entries(cost).every(([item, n]) => (world.inventory[item] ?? 0) >= n);
}

function payCost(world, cost) {
  for (const [item, n] of Object.entries(cost)) world.inventory[item] -= n;
}

function spawnWolves(world) {
  const count = Math.min(2 + world.day, 8);
  const p = world.player;
  for (let i = 0; i < count; i += 1) {
    const edge = Math.floor(world.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = 40 + world.random() * (WORLD.width - 80); y = 40; }
    if (edge === 1) { x = 40 + world.random() * (WORLD.width - 80); y = WORLD.height - 40; }
    if (edge === 2) { x = 40; y = 40 + world.random() * (WORLD.height - 80); }
    if (edge === 3) { x = WORLD.width - 40; y = 40 + world.random() * (WORLD.height - 80); }
    if (distance(x, y, p.x, p.y) < 420) { x = WORLD.width - x; y = WORLD.height - y; }
    const fearless = world.day >= WOLF.fearlessFromDay && world.random() < 0.5;
    world.wolves.push({
      x, y,
      hp: world.day >= 3 ? 4 : 3,
      maxHp: world.day >= 3 ? 4 : 3,
      state: 'hunt',
      fearless,
      facing: 1,
      attackCooldown: 0,
      howl: 0,
    });
  }
}

function stepWolves(world, dt) {
  const p = world.player;
  const speed = WOLF.speed + WOLF.speedPerNight * Math.max(0, world.day - 1);
  for (const wolf of world.wolves) {
    if (wolf.attackCooldown > 0) wolf.attackCooldown -= dt;
    if (wolf.howl > 0) wolf.howl -= dt;
    const d = distance(wolf.x, wolf.y, p.x, p.y);
    if (!isDay(world) && d > 700) {
      // Too far to matter: drift back toward the player instead of teleporting.
    }
    // A lit campfire holds most wolves at bay; the fearless ones press on.
    const fire = nearestFire(world, wolf.x, wolf.y, WOLF.fireFearRadius + 40);
    const heldBack = fire && !wolf.fearless && d > 60;
    if (heldBack && distance(wolf.x, wolf.y, fire.x, fire.y) < WOLF.fireFearRadius) {
      // Circle the firelight, snarling, waiting for an opening.
      const ang = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.5;
      const tx = fire.x + Math.cos(ang) * (WOLF.fireFearRadius + 8);
      const ty = fire.y + Math.sin(ang) * (WOLF.fireFearRadius + 8);
      wolf.x += (tx - wolf.x) * Math.min(1, dt * 2);
      wolf.y += (ty - wolf.y) * Math.min(1, dt * 2);
      wolf.facing = tx >= wolf.x ? 1 : -1;
      wolf.state = 'prowl';
      continue;
    }
    wolf.state = 'hunt';
    // A spike wall in the way gets chewed instead of walked through.
    let blocked = null;
    for (const s of world.structures) {
      if (s.kind !== 'wall') continue;
      if (distance(wolf.x, wolf.y, s.x, s.y) < 46) { blocked = s; break; }
    }
    if (blocked) {
      if (wolf.attackCooldown <= 0) {
        blocked.hp -= WOLF.wallDamage;
        wolf.attackCooldown = WOLF.biteCooldown;
        addFloater(world, blocked.x, blocked.y - 18, 'CRACK', '#d8c49a');
        if (blocked.hp <= 0) {
          world.structures = world.structures.filter((s) => s !== blocked);
          addFloater(world, blocked.x, blocked.y - 18, 'Wall broken!', '#e0705a');
        }
      }
      continue;
    }
    const angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
    wolf.facing = Math.cos(angle) >= 0 ? 1 : -1;
    const step = Math.min(d - WOLF.biteRange + 6, speed * dt);
    if (d > WOLF.biteRange) {
      wolf.x += Math.cos(angle) * Math.max(0, step);
      wolf.y += Math.sin(angle) * Math.max(0, step);
    }
    if (d <= WOLF.biteRange + 4 && wolf.attackCooldown <= 0 && !world.over) {
      wolf.attackCooldown = WOLF.biteCooldown;
      p.health -= WOLF.biteDamage;
      p.hurtFlash = 0.5;
      const kb = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      p.x = Math.min(WORLD.width - 20, Math.max(20, p.x + Math.cos(kb) * 26));
      p.y = Math.min(WORLD.height - 20, Math.max(20, p.y + Math.sin(kb) * 26));
      addFloater(world, p.x, p.y - 26, `-${WOLF.biteDamage}`, '#ff6b5e');
    }
  }
  // Dawn sends the pack running for the treeline.
  if (isDay(world)) {
    for (const wolf of world.wolves) {
      const ang = Math.atan2(wolf.y - WORLD.height / 2, wolf.x - WORLD.width / 2);
      wolf.x += Math.cos(ang) * speed * 1.4 * dt;
      wolf.y += Math.sin(ang) * speed * 1.4 * dt;
    }
    const before = world.wolves.length;
    world.wolves = world.wolves.filter((w) => w.x > -60 && w.x < WORLD.width + 60 && w.y > -60 && w.y < WORLD.height + 60);
    const fled = before - world.wolves.length;
    if (fled > 0) world.stats.repelled += fled;
  }
}

/** Eat from the pack: berries fill hunger, mushrooms also mend. */
function eat(world, kind) {
  const p = world.player;
  if (kind === 'berry' && world.inventory.berry > 0 && p.hunger < PLAYER.maxHunger) {
    world.inventory.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 22);
    addFloater(world, p.x, p.y - 26, '+22', '#ffb347');
    return true;
  }
  if (kind === 'mushroom' && world.inventory.mushroom > 0 && (p.hunger < PLAYER.maxHunger || p.health < PLAYER.maxHealth)) {
    world.inventory.mushroom -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 12);
    p.health = Math.min(PLAYER.maxHealth, p.health + 6);
    addFloater(world, p.x, p.y - 26, '+12  +6', '#c9a7ff');
    return true;
  }
  return false;
}

function craft(world, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canAfford(world, recipe.cost)) return false;
  const p = world.player;
  payCost(world, recipe.cost);
  world.stats.crafted += 1;
  if (recipeId === 'torch') {
    p.torchTime = PLAYER.torchDuration;
    addFloater(world, p.x, p.y - 26, 'Torch lit!', '#ffd27a');
    return true;
  }
  if (recipeId === 'spear') {
    p.hasSpear = true;
    addFloater(world, p.x, p.y - 26, 'Spear crafted!', '#ffd27a');
    return true;
  }
  const angle = p.facing;
  const place = (dx, dy) => ({ x: p.x + dx, y: p.y + dy });
  if (recipeId === 'fire') {
    const at = place(Math.cos(angle) * 34, Math.sin(angle) * 34);
    world.structures.push({ kind: 'fire', x: at.x, y: at.y, hp: Infinity, lit: true });
    addFloater(world, at.x, at.y - 22, 'Campfire built!', '#ffb347');
    return true;
  }
  if (recipeId === 'wall') {
    const at = place(Math.cos(angle) * 52, Math.sin(angle) * 52);
    world.structures.push({ kind: 'wall', x: at.x, y: at.y, hp: WOLF.wallHp, angle });
    addFloater(world, at.x, at.y - 22, 'Spike wall up!', '#d8c49a');
    return true;
  }
  if (recipeId === 'shelter') {
    const at = place(Math.cos(angle) * 60, Math.sin(angle) * 60);
    world.structures.push({ kind: 'shelter', x: at.x, y: at.y, hp: Infinity });
    addFloater(world, at.x, at.y - 22, 'Lean-to built!', '#9fd68a');
    return true;
  }
  return false;
}

/**
 * Advance the world one fixed step. `input` is { mx, my, gather, attack,
 * attackAngle, eatBerry, eatMushroom, craft } — the same shape the keyboard,
 * the mouse and the screenshot autopilot all speak. Returns event flags.
 */
export function stepWorld(world, input, dt = STEP) {
  if (world.over) return 0;
  let events = 0;
  const p = world.player;
  world.elapsed += dt;
  world.clock += dt;

  // --- day / night boundaries -------------------------------------------
  const cycle = WORLD.dayLength + WORLD.nightLength;
  if (world.clock >= WORLD.dayLength && !world.nightSpawned) {
    world.nightSpawned = true;
    spawnWolves(world);
    addFloater(world, p.x, p.y - 30, 'Night falls — the wolves come', '#b9a7ff');
    events |= EVENT_NIGHT;
  }
  if (world.clock >= cycle) {
    world.clock -= cycle;
    world.day += 1;
    world.nightSpawned = false;
    world.weather = world.random() < WORLD.rainChance ? 'rain' : 'clear';
    for (const node of world.nodes) {
      if (node.charges <= 0 && world.random() < 0.6) node.charges = node.maxCharges;
    }
    addFloater(world, p.x, p.y - 30, `Day ${world.day} — dawn breaks`, '#ffd27a');
    events |= EVENT_DAWN;
  }
  world.rain = world.weather === 'rain' ? 1 : 0;

  // --- movement -----------------------------------------------------------
  const moving = input.mx !== 0 || input.my !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(input.mx, input.my) || 1;
    const nx = p.x + (input.mx / len) * PLAYER.speed * dt;
    const ny = p.y + (input.my / len) * PLAYER.speed * dt;
    p.facing = Math.atan2(input.my, input.mx);
    // Walls stop the player too: slide around them instead of passing through.
    let blocked = false;
    for (const s of world.structures) {
      if (s.kind !== 'wall') continue;
      if (distance(nx, ny, s.x, s.y) < 34) { blocked = true; break; }
    }
    if (!blocked) {
      p.x = Math.min(WORLD.width - 20, Math.max(20, nx));
      p.y = Math.min(WORLD.height - 20, Math.max(20, ny));
    }
    p.gatherProgress = 0;
  }

  // --- gathering ----------------------------------------------------------
  const target = nearestNode(world, PLAYER.gatherReach);
  p.gatherTarget = target;
  if (input.gather && target && !moving) {
    p.gatherProgress += dt;
    if (p.gatherProgress >= PLAYER.gatherTime) {
      p.gatherProgress = 0;
      target.charges -= 1;
      for (const [item, n] of Object.entries(NODES[target.kind].yield)) {
        world.inventory[item] = (world.inventory[item] ?? 0) + n;
      }
      world.stats.gathered += 1;
      addFloater(world, target.x, target.y - 24, `+${Object.values(NODES[target.kind].yield).join('')}`, '#ffe9a8');
    }
  } else if (!input.gather) {
    p.gatherProgress = 0;
  }

  // --- eating and crafting (edge actions, applied once per press) --------
  if (input.eatBerry) eat(world, 'berry');
  if (input.eatMushroom) eat(world, 'mushroom');
  if (input.craft) craft(world, input.craft);

  // --- attack ---------------------------------------------------------------
  if (p.attackCooldown > 0) p.attackCooldown -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (input.attack && p.attackCooldown <= 0) {
    p.attackCooldown = PLAYER.attackCooldown;
    p.swing = 0.22;
    const range = p.hasSpear ? PLAYER.spearRange : PLAYER.fistRange;
    const damage = p.hasSpear ? PLAYER.spearDamage : PLAYER.fistDamage;
    const aim = typeof input.attackAngle === 'number' ? input.attackAngle : p.facing;
    p.facing = aim;
    for (const wolf of [...world.wolves]) {
      const d = distance(p.x, p.y, wolf.x, wolf.y);
      if (d > range + WOLF.radius) continue;
      const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      let diff = Math.abs(ang - aim);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.1) continue;
      wolf.hp -= damage;
      const kb = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      wolf.x += Math.cos(kb) * 22;
      wolf.y += Math.sin(kb) * 22;
      addFloater(world, wolf.x, wolf.y - 20, `-${damage}`, '#ffffff');
      if (wolf.hp <= 0) {
        world.wolves = world.wolves.filter((w) => w !== wolf);
        world.stats.kills += 1;
        world.inventory.fiber = (world.inventory.fiber ?? 0) + 1;
        addFloater(world, wolf.x, wolf.y - 20, 'Wolf down! +1 pelt', '#ffd27a');
      }
    }
  }

  // --- needs: hunger, warmth, health ---------------------------------------
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  const night = !isDay(world);
  const fire = nearestFire(world, p.x, p.y, 175);
  const shelter = nearestShelter(world, p.x, p.y, 110);
  if (p.torchTime > 0) p.torchTime -= dt;
  if (night) {
    let drain = PLAYER.nightWarmthDrain * (world.rain ? PLAYER.rainWarmthMultiplier : 1);
    if (p.torchTime > 0) drain *= 0.4;
    if (fire) p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.fireWarmthRegen * dt);
    else if (shelter) p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.shelterWarmthRegen * dt);
    else p.warmth = Math.max(0, p.warmth - drain * dt);
  } else {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.dayWarmthRegen * dt);
  }
  if (shelter && p.health < PLAYER.maxHealth) {
    p.health = Math.min(PLAYER.maxHealth, p.health + 2.5 * dt);
  }
  if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
  if (p.warmth <= 0) p.health -= PLAYER.freezeDamage * dt;
  if (p.hunger > 55 && p.warmth > 25 && p.health > 0) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regenRate * dt);
  }
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // --- wolves ---------------------------------------------------------------
  stepWolves(world, dt);

  // --- floaters -------------------------------------------------------------
  for (const f of world.floaters) f.age += dt;
  world.floaters = world.floaters.filter((f) => f.age < 1.4);

  // --- death ------------------------------------------------------------------
  if (p.health <= 0) {
    p.health = 0;
    world.over = true;
    world.overReason = p.hunger <= 0 ? 'starved' : p.warmth <= 0 ? 'froze' : 'the wolves got you';
    events |= EVENT_OVER;
  }
  return events;
}

/** What the world offers right now: the nearest gatherable node, if any. */
export function gatherPrompt(world) {
  const target = world.player.gatherTarget;
  if (!target) return null;
  return NODES[target.kind].label;
}
