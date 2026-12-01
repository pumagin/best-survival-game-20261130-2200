// Emberfall — tuning numbers for the whole game. One place, one job: every
// rate, cost and size the world, the player and the wolves play by.
export const WORLD = {
  width: 1800,
  height: 1200,
  /** Seconds of daylight in one day, then night begins. */
  dayLength: 75,
  /** Seconds of night before the next dawn. */
  nightLength: 45,
  /** Rain chance rolled each dawn (0..1). */
  rainChance: 0.3,
};

export const PLAYER = {
  radius: 16,
  speed: 185,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Hunger drained every second, day or night. */
  hungerDrain: 0.55,
  /** Warmth drained every second of night. Rain multiplies it. */
  nightWarmthDrain: 1.6,
  rainWarmthMultiplier: 1.5,
  /** Warmth regained per second in daylight. */
  dayWarmthRegen: 2,
  /** Warmth regained per second standing by a lit campfire. */
  fireWarmthRegen: 8,
  /** Warmth regained per second resting by a lean-to. */
  shelterWarmthRegen: 3,
  /** Health lost per second while starving / freezing. */
  starveDamage: 3,
  freezeDamage: 4,
  /** Health regained per second while fed and warm. */
  regenRate: 1.2,
  /** Seconds one gather action takes while the key is held. */
  gatherTime: 0.7,
  /** Reach, in pixels, for gathering a node. */
  gatherReach: 78,
  /** Seconds between attacks. */
  attackCooldown: 0.38,
  /** Fist reach and damage; a spear improves both. */
  fistRange: 62,
  fistDamage: 1,
  spearRange: 96,
  spearDamage: 2,
  /** Torch burn time in seconds once crafted. */
  torchDuration: 60,
};

/** What each kind of node gives per gather, and how many gathers it holds. */
export const NODES = {
  tree: { yield: { wood: 2 }, charges: 3, label: 'Chop pine', verb: 'Chopped' },
  rock: { yield: { stone: 2 }, charges: 2, label: 'Mine stone', verb: 'Mined' },
  bush: { yield: { berry: 3 }, charges: 2, label: 'Pick berries', verb: 'Picked' },
  mushroom: { yield: { mushroom: 2 }, charges: 1, label: 'Gather mushrooms', verb: 'Gathered' },
  fiber: { yield: { fiber: 2 }, charges: 2, label: 'Pull fiber grass', verb: 'Pulled' },
};

/** Crafting recipes: key, name, cost, and a one-line description. */
export const RECIPES = [
  { key: '1', id: 'fire', name: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Light and warmth; wolves keep their distance' },
  { key: '2', id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, blurb: 'Carried light for 60s; slows the cold' },
  { key: '3', id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 }, blurb: 'Longer reach, harder hits' },
  { key: '4', id: 'wall', name: 'Spike wall', cost: { wood: 4 }, blurb: 'Blocks wolves; they chew through it' },
  { key: '5', id: 'shelter', name: 'Lean-to', cost: { wood: 8, fiber: 4 }, blurb: 'Rest beside it to mend wounds' },
];

export const WOLF = {
  radius: 15,
  speed: 132,
  /** Extra speed on later nights. */
  speedPerNight: 8,
  biteDamage: 12,
  biteCooldown: 1.0,
  /** How close a wolf gets before it bites. */
  biteRange: 36,
  /** Distance a lit campfire keeps a wolf at bay (early nights). */
  fireFearRadius: 150,
  /** From this day on, half the wolves ignore the fire. */
  fearlessFromDay: 3,
  wallDamage: 10,
  wallHp: 30,
};

/** Points: a day survived is worth the most, then kills, crafts and gathers. */
export const SCORE = { perDay: 100, perKill: 15, perCraft: 10, perGather: 5 };

/** Fixed step the simulation advances in, seconds. */
export const STEP = 1 / 60;

/** localStorage key for the best score. */
export const BEST_KEY = 'emberfall-best';
