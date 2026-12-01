// Everything the eye sees: the valley, its creatures, the firelight, the
// HUD and the title / pause / game-over screens. All art is drawn in code —
// no image files, no network. One canvas, one camera, one frame at a time.
import { NODES, PLAYER, RECIPES, WOLF, WORLD } from './config.js';
import { daylight, gatherPrompt, isDay, scoreOf } from './world.js';

const INK = '#f2e6c8';
const PANEL = 'rgba(8, 12, 8, 0.72)';
const PANEL_LINE = 'rgba(242, 230, 200, 0.25)';

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x - 6, y - 4, w + 12, h + 8, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(6, w * clamp(frac, 0, 1)), h, 3);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 4, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + w - 4, y + h / 2 + 0.5);
}

function drawPine(ctx, x, y, size, sway, night) {
  const lean = Math.sin(sway) * 0.03;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(-2.5, -2, 5, 12);
  ctx.fillStyle = night ? '#1d3320' : '#2e5a2e';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(-size * 0.52, -size * 0.28);
  ctx.lineTo(size * 0.52, -size * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#24402a' : '#3a6e38';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.78);
  ctx.lineTo(-size * 0.44, -size * 0.1);
  ctx.lineTo(size * 0.44, -size * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#2c4f31' : '#478549';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.56);
  ctx.lineTo(-size * 0.36, 2);
  ctx.lineTo(size * 0.36, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, x, y, size, night) {
  ctx.fillStyle = night ? '#4a4d55' : '#8b8f98';
  ctx.beginPath();
  ctx.moveTo(x - size, y + size * 0.4);
  ctx.lineTo(x - size * 0.5, y - size * 0.7);
  ctx.lineTo(x + size * 0.6, y - size * 0.5);
  ctx.lineTo(x + size, y + size * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#5d6069' : '#a9adb6';
  ctx.beginPath();
  ctx.moveTo(x - size * 0.5, y - size * 0.7);
  ctx.lineTo(x + size * 0.1, y - size * 0.85);
  ctx.lineTo(x + size * 0.6, y - size * 0.5);
  ctx.lineTo(x - size * 0.1, y - size * 0.2);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, x, y, size, night) {
  ctx.fillStyle = night ? '#1e3a22' : '#2f6b2f';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(x + (i - 1) * size * 0.45, y - size * 0.2, size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = night ? '#5e2b33' : '#c0392b';
  for (let i = 0; i < 4; i += 1) {
    const a = i * 1.7;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * size * 0.5, y - size * 0.2 + Math.sin(a) * size * 0.3, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMushroom(ctx, x, y, size, night) {
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(x - 1.5, y - size * 0.4, 3, size * 0.5);
  ctx.fillStyle = night ? '#7a3a3a' : '#c0392b';
  ctx.beginPath();
  ctx.arc(x, y - size * 0.4, size * 0.55, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2e6c8';
  ctx.beginPath();
  ctx.arc(x - size * 0.25, y - size * 0.55, 1.8, 0, Math.PI * 2);
  ctx.arc(x + size * 0.2, y - size * 0.62, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawFiber(ctx, x, y, size, night) {
  ctx.strokeStyle = night ? '#5a6b3a' : '#a8b45a';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 3, y);
    ctx.quadraticCurveTo(x + i * 4, y - size * 0.6, x + i * 6, y - size);
    ctx.stroke();
  }
}

function drawNode(ctx, node, night) {
  if (node.charges <= 0) {
    // A stump or a picked-over bush: the valley remembers what was taken.
    if (node.kind === 'tree') {
      ctx.fillStyle = '#5a3d24';
      ctx.fillRect(node.x - 6, node.y - 6, 12, 8);
      ctx.fillStyle = '#8a6f4d';
      ctx.beginPath();
      ctx.ellipse(node.x, node.y - 6, 6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const size = node.kind === 'tree' ? 34 : node.kind === 'rock' ? 20 : 16;
  if (node.kind === 'tree') drawPine(ctx, node.x, node.y, size, node.sway, night);
  if (node.kind === 'rock') drawRock(ctx, node.x, node.y, size, night);
  if (node.kind === 'bush') drawBush(ctx, node.x, node.y, size, night);
  if (node.kind === 'mushroom') drawMushroom(ctx, node.x, node.y, size, night);
  if (node.kind === 'fiber') drawFiber(ctx, node.x, node.y, size, night);
}

function drawFire(ctx, s, time) {
  const flick = Math.sin(time * 9 + s.x) * 0.5 + Math.sin(time * 23 + s.y) * 0.3;
  ctx.fillStyle = '#4a3421';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 8, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x - 16, s.y + 8);
  ctx.lineTo(s.x + 16, s.y - 2);
  ctx.moveTo(s.x + 16, s.y + 8);
  ctx.lineTo(s.x - 16, s.y - 2);
  ctx.stroke();
  const h = 30 + flick * 4;
  ctx.fillStyle = '#e8641f';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y + 6 - h);
  ctx.quadraticCurveTo(s.x + 13, s.y - 4, s.x + 5, s.y + 6);
  ctx.quadraticCurveTo(s.x - 8, s.y + 2, s.x, s.y + 6 - h);
  ctx.fill();
  ctx.fillStyle = '#ffc23d';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y + 6 - h * 0.55);
  ctx.quadraticCurveTo(s.x + 7, s.y - 2, s.x + 3, s.y + 6);
  ctx.quadraticCurveTo(s.x - 5, s.y + 2, s.x, s.y + 6 - h * 0.55);
  ctx.fill();
}

function drawWall(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle ?? 0);
  ctx.fillStyle = '#6b4a2a';
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 11 - 5, 12);
    ctx.lineTo(i * 11, -14);
    ctx.lineTo(i * 11 + 5, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(-30, 2, 60, 5);
  ctx.restore();
  if (s.hp < WOLF_WALL_HP) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(s.x - 18, s.y - 30, 36, 5);
    ctx.fillStyle = '#d8c49a';
    ctx.fillRect(s.x - 18, s.y - 30, 36 * Math.max(0, s.hp / WOLF_WALL_HP), 5);
  }
}

// Wall hit points, mirrored from the config so the bar reads true.
const WOLF_WALL_HP = WOLF.wallHp;

function drawShelter(ctx, s, time) {
  ctx.fillStyle = '#5a4630';
  ctx.beginPath();
  ctx.moveTo(s.x - 42, s.y + 14);
  ctx.lineTo(s.x - 26, s.y - 26);
  ctx.lineTo(s.x + 34, s.y - 26);
  ctx.lineTo(s.x + 42, s.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a5c38';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(s.x - 38 + i * 16, s.y - 26 + Math.abs(i - 2) * 0, 3, 40 - Math.abs(i - 2) * 6);
  }
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 12, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

function drawWolf(ctx, wolf, time) {
  const moving = wolf.state === 'hunt';
  const bob = moving ? Math.sin(time * 10 + wolf.x) * 1.5 : 0;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob);
  ctx.scale(wolf.facing === -1 ? -1 : 1, 1);
  ctx.fillStyle = '#484e5c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a6172';
  ctx.beginPath();
  ctx.ellipse(-2, 3, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#484e5c';
  ctx.beginPath();
  ctx.moveTo(14, -4);
  ctx.lineTo(26, -8);
  ctx.lineTo(24, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -8);
  ctx.lineTo(30, -14);
  ctx.lineTo(29, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-20, -16);
  ctx.lineTo(-12, -8);
  ctx.closePath();
  ctx.fill();
  // Eyeshine: two amber dots a night hunter is first seen by.
  ctx.fillStyle = 'rgba(255, 194, 61, 0.25)';
  ctx.beginPath();
  ctx.arc(20, -5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffc23d';
  ctx.beginPath();
  ctx.arc(20, -5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#333842';
  ctx.lineWidth = 3;
  const legSwing = moving ? Math.sin(time * 12 + wolf.x) * 4 : 0;
  ctx.beginPath();
  ctx.moveTo(-10, 8);
  ctx.lineTo(-10 + legSwing, 16);
  ctx.moveTo(10, 8);
  ctx.lineTo(10 - legSwing, 16);
  ctx.stroke();
  ctx.restore();
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(wolf.x - 16, wolf.y - 30, 32, 4);
    ctx.fillStyle = '#d84a3a';
    ctx.fillRect(wolf.x - 16, wolf.y - 30, 32 * (wolf.hp / wolf.maxHp), 4);
  }
}

function drawPlayer(ctx, p, time) {
  const walking = p.moving ? Math.sin(time * 11) * 3 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#c96f2e';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(13, -2, 11, 13);
  ctx.lineTo(-11, 13);
  ctx.quadraticCurveTo(-13, -2, 0, -14);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#a85420';
  ctx.beginPath();
  ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.arc(Math.cos(p.facing) * 2, -10 + Math.sin(p.facing) * 1.5, 5, 0, Math.PI * 2);
  ctx.fill();
  // Spear or torch in hand, swinging when attacking.
  const swing = p.swing > 0 ? Math.sin((0.22 - p.swing) / 0.22 * Math.PI) * 0.9 : 0;
  const armAngle = p.facing + swing;
  const hx = Math.cos(armAngle) * 12;
  const hy = Math.sin(armAngle) * 12 - 2;
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(armAngle) * 22, hy + Math.sin(armAngle) * 22);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(armAngle) * 28, hy + Math.sin(armAngle) * 28);
    ctx.lineTo(hx + Math.cos(armAngle) * 20 - Math.sin(armAngle) * 4, hy + Math.sin(armAngle) * 20 + Math.cos(armAngle) * 4);
    ctx.lineTo(hx + Math.cos(armAngle) * 20 + Math.sin(armAngle) * 4, hy + Math.sin(armAngle) * 20 - Math.cos(armAngle) * 4);
    ctx.closePath();
    ctx.fill();
  } else if (p.torchTime > 0) {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(armAngle) * 12, hy + Math.sin(armAngle) * 12 - 6);
    ctx.stroke();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(armAngle) * 13, hy + Math.sin(armAngle) * 13 - 8, 4 + Math.sin(time * 12) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Feet.
  ctx.fillStyle = '#4a2c14';
  ctx.fillRect(-8 + walking, 11, 5, 4);
  ctx.fillRect(3 - walking, 11, 5, 4);
  ctx.restore();
}

function drawGround(ctx, world, view) {
  const { x0, y0, x1, y1 } = view;
  ctx.fillStyle = '#55703d';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Patches of grass and dirt, fixed by a hash of their grid cell.
  const cell = 90;
  for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx += 1) {
    for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy += 1) {
      const h = (Math.abs(Math.sin(gx * 127.1 + gy * 311.7)) * 43758.5453) % 1;
      if (h < 0.3) {
        ctx.fillStyle = h < 0.15 ? '#4c6537' : '#628249';
        ctx.beginPath();
        ctx.ellipse(gx * cell + cell / 2, gy * cell + cell / 2, cell * 0.55, cell * 0.4, h * 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (h > 0.92) {
        ctx.fillStyle = '#7d6547';
        ctx.beginPath();
        ctx.ellipse(gx * cell + cell / 2, gy * cell + cell / 2, cell * 0.4, cell * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // The clearing where the player woke up.
  ctx.fillStyle = 'rgba(125, 101, 71, 0.5)';
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, 110, 80, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A radial hole of light punched into the night overlay. */
function punchLight(lightCtx, x, y, radius, strength) {
  const g = lightCtx.createRadialGradient(x, y, 4, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lightCtx.fillStyle = g;
  lightCtx.beginPath();
  lightCtx.arc(x, y, radius, 0, Math.PI * 2);
  lightCtx.fill();
}

/** The HUD: bars, day and clock, score, inventory and the craft bar. */
function drawHud(ctx, world, view, best) {
  const w = view.width;
  const p = world.player;
  const inv = world.inventory;
  ctx.textBaseline = 'alphabetic';

  // Top-left: the three needs.
  bar(ctx, 18, 20, 210, 13, p.health / PLAYER.maxHealth, '#d84a3a', 'HEALTH', p.health);
  bar(ctx, 18, 42, 210, 13, p.hunger / PLAYER.maxHunger, '#e8963c', 'HUNGER', p.hunger);
  bar(ctx, 18, 64, 210, 13, p.warmth / PLAYER.maxWarmth, '#5aa3d8', 'WARMTH', p.warmth);
  if (p.torchTime > 0) {
    ctx.fillStyle = INK;
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Torch ${Math.ceil(p.torchTime)}s`, 18, 96);
  }
  if (p.hasSpear) {
    ctx.fillStyle = INK;
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Spear ready', 18, p.torchTime > 0 ? 112 : 96);
  }

  // Top-centre: the day and its clock.
  ctx.fillStyle = PANEL;
  roundRect(ctx, w / 2 - 90, 14, 180, 46, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${world.day}`, w / 2 - 28, 35);
  ctx.font = '12px Georgia, serif';
  ctx.fillText(isDay(world) ? 'Daylight' : 'Night', w / 2 - 28, 52);
  if (world.weather === 'rain') {
    ctx.fillStyle = '#8fc3e8';
    ctx.fillText('RAIN', w / 2 + 52, 52);
  }
  // Clock dial: a sun by day, a moon by night, travelling the arc.
  const cx = w / 2 + 56;
  const cy = 37;
  ctx.strokeStyle = 'rgba(242,230,200,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 15, Math.PI, 0);
  ctx.stroke();
  const frac = world.clock / (WORLD.dayLength + WORLD.nightLength);
  const ang = Math.PI + frac * Math.PI;
  const px = cx + Math.cos(ang) * 15;
  const py = cy + Math.sin(ang) * 15;
  ctx.fillStyle = isDay(world) ? '#ffd27a' : '#dfe6ff';
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: score.
  ctx.fillStyle = PANEL;
  roundRect(ctx, w - 178, 14, 164, 46, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`SCORE ${scoreOf(world)}`, w - 26, 35);
  ctx.font = '12px Georgia, serif';
  ctx.fillText(`BEST ${Math.max(best, scoreOf(world))}`, w - 26, 52);

  // Bottom-left: the pack.
  const items = [
    ['WOOD', inv.wood, '#a8763e'],
    ['STONE', inv.stone, '#9aa0ab'],
    ['BERRY', inv.berry, '#c0392b'],
    ['SHRM', inv.mushroom, '#8e6fc0'],
    ['FIBER', inv.fiber, '#a8b45a'],
  ];
  let ix = 18;
  ctx.textAlign = 'left';
  for (const [name, count, color] of items) {
    ctx.fillStyle = PANEL;
    roundRect(ctx, ix, view.height - 40, 80, 26, 6);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ix + 12, view.height - 27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(`${name} ${count}`, ix + 22, view.height - 23);
    ix += 86;
  }

  // Bottom-right: the craft bar, measured to fit and never over the pack.
  ctx.font = 'bold 12px Georgia, serif';
  const labels = RECIPES.map((recipe) => {
    const costText = Object.entries(recipe.cost).map(([item, n]) => `${n}${item === 'wood' ? 'W' : item === 'stone' ? 'S' : item === 'fiber' ? 'F' : ''}`).join(' ');
    return `[${recipe.key}] ${recipe.name} ${costText}`;
  });
  const gaps = 22 * (labels.length - 1);
  const cw = 20 + labels.reduce((sum, label) => sum + ctx.measureText(label).width, 0) + gaps;
  const cx0 = view.width - 18 - cw;
  ctx.fillStyle = PANEL;
  roundRect(ctx, cx0, view.height - 40, cw, 26, 6);
  ctx.fill();
  ctx.textAlign = 'left';
  let bx = cx0 + 10;
  labels.forEach((label, i) => {
    const recipe = RECIPES[i];
    const afford = Object.entries(recipe.cost).every(([item, n]) => (inv[item] ?? 0) >= n);
    ctx.fillStyle = afford ? '#ffd27a' : 'rgba(242,230,200,0.45)';
    ctx.fillText(label, bx, view.height - 23);
    bx += ctx.measureText(label).width + 22;
  });

  // The gather prompt, floating over the player's head.
  const prompt = gatherPrompt(world);
  if (prompt && !world.over) {
    const p = world.player;
    const sx = p.x - view.x0;
    const sy = p.y - view.y0;
    ctx.fillStyle = PANEL;
    const text = `E — ${prompt}`;
    ctx.font = 'bold 13px Georgia, serif';
    const tw = ctx.measureText(text).width;
    roundRect(ctx, sx - tw / 2 - 10, sy - 58, tw + 20, 24, 6);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, sy - 41);
    if (p.gatherProgress > 0) {
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy - 46, 20, -Math.PI / 2, -Math.PI / 2 + (p.gatherProgress / PLAYER.gatherTime) * Math.PI * 2);
      ctx.stroke();
    }
  }

  // Floating combat and gather text.
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px Georgia, serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = 1 - f.age / 1.4;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - view.x0, f.y - view.y0 - f.age * 34);
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, world, view) {
  const streaks = 70;
  ctx.strokeStyle = 'rgba(174, 205, 235, 0.35)';
  ctx.lineWidth = 1.5;
  const t = world.elapsed;
  for (let i = 0; i < streaks; i += 1) {
    const x = ((i * 173.3 + t * 260) % (view.width + 60)) - 30;
    const y = ((i * 97.7 + t * 520) % (view.height + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

function drawScreenOverlay(ctx, world, screen, view, best) {
  const w = view.width;
  const h = view.height;
  const score = scoreOf(world);
  if (screen === 'title') {
    ctx.fillStyle = 'rgba(6, 10, 8, 0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERFALL', w / 2, h / 2 - 96);
    ctx.fillStyle = INK;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Survive the Hollow', w / 2, h / 2 - 62);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = 'rgba(242, 230, 200, 0.9)';
    ctx.fillText('Gather by day. Build by dusk. Survive the night.', w / 2, h / 2 - 28);
    ctx.font = '14px Georgia, serif';
    const lines = [
      'WASD / Arrows — move      E — gather      Space / Click — attack',
      'Q — eat berry      F — eat mushroom      1–5 — craft      P — pause',
      'Fire keeps wolves away. Cold and hunger will kill you just as surely.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + 12 + i * 24));
    if (best > 0) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(`Best score: ${best}`, w / 2, h / 2 + 96);
    }
    ctx.fillStyle = INK;
    ctx.font = 'bold 18px Georgia, serif';
    const pulse = 0.65 + Math.sin(world.elapsed * 3) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press ENTER or click to begin', w / 2, h / 2 + 132);
    ctx.globalAlpha = 1;
  }
  if (screen === 'paused') {
    ctx.fillStyle = 'rgba(6, 10, 8, 0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('PAUSED', w / 2, h / 2 - 10);
    ctx.font = '15px Georgia, serif';
    ctx.fillText('Press P to keep surviving', w / 2, h / 2 + 26);
  }
  if (screen === 'over') {
    ctx.fillStyle = 'rgba(10, 4, 4, 0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('THE HOLLOW CLAIMS YOU', w / 2, h / 2 - 78);
    ctx.fillStyle = INK;
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(world.overReason === 'starved' ? 'Hunger won in the end.'
      : world.overReason === 'froze' ? 'The cold crept in while you slept.'
        : 'The wolves were hungrier than you.', w / 2, h / 2 - 42);
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(`You survived ${world.day - 1} ${world.day - 1 === 1 ? 'day' : 'days'} — score ${score}`, w / 2, h / 2 + 2);
    if (score >= best && score > 0) {
      ctx.fillStyle = '#ffd27a';
      ctx.fillText('A new best!', w / 2, h / 2 + 34);
    } else {
      ctx.fillStyle = INK;
      ctx.fillText(`Best: ${best}`, w / 2, h / 2 + 34);
    }
    ctx.font = '15px Georgia, serif';
    ctx.fillText('Press ENTER to try again', w / 2, h / 2 + 72);
  }
}

/** A renderer bound to one canvas. `render(world, screen, best)` paints a frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };

  function resize() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    light.width = Math.round(w * dpr);
    light.height = Math.round(h * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    /** Paint `world` at `screen` ('title' | 'play' | 'paused' | 'over'). */
    render(world, screen, best) {
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      const p = world.player;
      camera.x = lerp(camera.x, p.x, 0.08);
      camera.y = lerp(camera.y, p.y, 0.08);
      const x0 = clamp(camera.x - width / 2, 0, Math.max(0, WORLD.width - width));
      const y0 = clamp(camera.y - height / 2, 0, Math.max(0, WORLD.height - height));
      const view = { x0, y0, x1: x0 + width, y1: y0 + height, width, height };
      const night = !isDay(world);
      const time = world.elapsed;

      ctx.save();
      ctx.translate(-x0, -y0);
      drawGround(ctx, world, view);
      // Nodes, far ones first so nearer ones overlap them.
      const sorted = [...world.nodes].sort((a, b) => a.y - b.y);
      for (const node of sorted) {
        if (node.x < x0 - 60 || node.x > view.x1 + 60 || node.y < y0 - 80 || node.y > view.y1 + 60) continue;
        drawNode(ctx, node, night);
      }
      for (const s of world.structures) {
        if (s.kind === 'fire') drawFire(ctx, s, time);
        if (s.kind === 'wall') drawWall(ctx, s);
        if (s.kind === 'shelter') drawShelter(ctx, s, time);
      }
      const actors = [
        ...world.wolves.map((w) => ({ y: w.y, draw: () => drawWolf(ctx, w, time) })),
        { y: p.y, draw: () => drawPlayer(ctx, p, time) },
      ].sort((a, b) => a.y - b.y);
      for (const a of actors) a.draw();
      ctx.restore();

      // Weather on top of the world, under the dark.
      if (world.weather === 'rain') drawRain(ctx, world, view);

      // Night darkness, with holes of light around fires, the torch and you.
      const dark = daylight(world);
      const alpha = clamp((1 - dark) * 0.72, 0, 0.72);
      if (alpha > 0.01) {
        lightCtx.setTransform(1, 0, 0, 1, 0, 0);
        lightCtx.clearRect(0, 0, light.width, light.height);
        lightCtx.globalCompositeOperation = 'source-over';
        lightCtx.fillStyle = `rgba(3, 5, 18, ${alpha})`;
        lightCtx.fillRect(0, 0, light.width, light.height);
        lightCtx.globalCompositeOperation = 'destination-out';
        const dpr = Math.min(1.5, window.devicePixelRatio || 1);
        for (const s of world.structures) {
          if (s.kind === 'fire') punchLight(lightCtx, (s.x - x0) * dpr, (s.y - y0) * dpr, 175 * dpr, 0.95);
          if (s.kind === 'shelter') punchLight(lightCtx, (s.x - x0) * dpr, (s.y - y0) * dpr, 70 * dpr, 0.5);
        }
        if (p.torchTime > 0) punchLight(lightCtx, (p.x - x0) * dpr, (p.y - y0) * dpr, 125 * dpr, 0.85);
        punchLight(lightCtx, (p.x - x0) * dpr, (p.y - y0) * dpr, 70 * dpr, 0.45);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(light, 0, 0, width, height);
        ctx.restore();
      }

      // Hurt flash and low-health heartbeat at the frame's edge.
      if (p.hurtFlash > 0) {
        ctx.fillStyle = `rgba(216, 74, 58, ${p.hurtFlash * 0.35})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (p.health > 0 && p.health < 30 && screen === 'play') {
        const pulse = 0.1 + Math.sin(time * 4) * 0.05;
        const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, height * 0.75);
        g.addColorStop(0, 'rgba(120,0,0,0)');
        g.addColorStop(1, `rgba(120,0,0,${pulse})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      if (screen !== 'title') drawHud(ctx, world, view, best);
      if (screen !== 'play') drawScreenOverlay(ctx, world, screen, view, best);
    },
  };
}
