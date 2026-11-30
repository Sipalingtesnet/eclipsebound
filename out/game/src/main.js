// Eclipsebound: state, game loop and the torch-life rule.
// The world is dark, your torch burns down, and ember outcrops are the only warm places.

import {
  VIEW_W,
  VIEW_H,
  TILE,
  PLAYER,
  TORCH,
  EMBER_LIGHT,
  WISP_COUNT,
  COLORS
} from './config.js';
import {
  createWorld,
  world,
  tileAt,
  isSolid,
  setTile,
  surfaceOf,
  nearestEmber,
  AIR,
  GRASS,
  DIRT,
  STONE,
  EMBER
} from './world.js';
import { render } from './render.js';
import { input, attachInput, endFrame } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Math.max(1, Number(params.get('seed')) || 7);

createWorld(seed);

const game = {
  state: shot && shot !== 'play' && shot !== 'ember' ? 'title' : 'playing',
  time: 0,
  player: {
    x: world.spawnX * TILE + 3,
    y: 0,
    vx: 0,
    vy: 0,
    width: PLAYER.width,
    height: PLAYER.height,
    onGround: false,
    lookX: 1
  },
  camera: { x: 0, y: 0 },
  torchFuel: 100,
  torchRadius: TORCH.maxRadius,
  flicker: 1,
  safeZone: false,
  wasSafe: false,
  inventory: { stone: 12, ember: 0 },
  selected: 'stone',
  aim: null,
  wisps: [],
  toast: '',
  toastTimer: 0,
  shot
};

game.player.y = surfaceOf(world.spawnX) * TILE - game.player.height - 1;

const rng = (() => {
  let a = seed * 9301 + 49297;
  return () => {
    a = (a * 9301 + 49297) % 233280;
    return a / 233280;
  };
})();

for (let i = 0; i < WISP_COUNT; i++) {
  game.wisps.push({
    angle: rng() * Math.PI * 2,
    spin: (0.04 + rng() * 0.09) * (rng() > 0.5 ? 1 : -1),
    radial: 0.78 + rng() * 0.6,
    jitter: rng() * 40,
    size: 11 + rng() * 10,
    phase: rng() * Math.PI * 2,
    dist: 220
  });
}

function cameraTarget() {
  const p = game.player;
  return {
    x: p.x + p.width / 2 - VIEW_W / 2,
    y: p.y + p.height / 2 - VIEW_H * 0.57
  };
}

function snapCamera() {
  const t = cameraTarget();
  game.camera.x = Math.max(0, Math.min(world.width * TILE - VIEW_W, t.x));
  game.camera.y = Math.max(0, Math.min(world.height * TILE - VIEW_H, t.y));
}

function begin() {
  if (game.state === 'playing') return;
  game.state = 'playing';
  game.toast = 'Keep the torch fed. Embers are warm places.';
  game.toastTimer = 5;
  input.left = false;
  input.right = false;
}

function say(text, seconds = 3) {
  game.toast = text;
  game.toastTimer = seconds;
}

function playerTileRange() {
  const p = game.player;
  return {
    x0: Math.floor(p.x / TILE),
    x1: Math.floor((p.x + p.width - 1) / TILE),
    y0: Math.floor(p.y / TILE),
    y1: Math.floor((p.y + p.height - 1) / TILE)
  };
}

function overlapsPlayer(tx, ty) {
  const r = playerTileRange();
  return tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1;
}

function movePlayer(dt) {
  const p = game.player;
  let dir = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) dir -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) dir += 1;

  if (dir !== 0) {
    p.vx += dir * PLAYER.accel * dt;
    p.lookX = dir;
  } else {
    const friction = Math.min(1, 12 * dt);
    p.vx -= p.vx * friction;
  }
  p.vx = Math.max(-PLAYER.speed, Math.min(PLAYER.speed, p.vx));

  const jump = input.keys.has('w') || input.keys.has(' ') || input.keys.has('arrowup');
  if (jump && p.onGround) {
    p.vy = -PLAYER.jump;
    p.onGround = false;
  }

  p.vy = Math.min(1200, p.vy + PLAYER.gravity * dt);

  // Horizontal collision, checked at the leading edge.
  p.x += p.vx * dt;
  if (p.vx > 0) {
    const tx = Math.floor((p.x + p.width - 1) / TILE);
    const y0 = Math.floor(p.y / TILE);
    const y1 = Math.floor((p.y + p.height - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolid(tx, ty)) {
        p.x = tx * TILE - p.width;
        p.vx = 0;
        break;
      }
    }
  } else if (p.vx < 0) {
    const tx = Math.floor(p.x / TILE);
    const y0 = Math.floor(p.y / TILE);
    const y1 = Math.floor((p.y + p.height - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolid(tx, ty)) {
        p.x = (tx + 1) * TILE;
        p.vx = 0;
        break;
      }
    }
  }
  p.x = Math.max(0, Math.min(world.width * TILE - p.width, p.x));

  // Vertical collision.
  p.onGround = false;
  p.y += p.vy * dt;
  if (p.vy > 0) {
    const ty = Math.floor((p.y + p.height - 1) / TILE);
    const x0 = Math.floor(p.x / TILE);
    const x1 = Math.floor((p.x + p.width - 1) / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (isSolid(tx, ty)) {
        p.y = ty * TILE - p.height;
        p.vy = 0;
        p.onGround = true;
        break;
      }
    }
  } else if (p.vy < 0) {
    const ty = Math.floor(p.y / TILE);
    const x0 = Math.floor(p.x / TILE);
    const x1 = Math.floor((p.x + p.width - 1) / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (isSolid(tx, ty)) {
        p.y = (ty + 1) * TILE;
        p.vy = 0;
        break;
      }
    }
  }

  if (p.y > world.height * TILE + 200) {
    p.x = world.spawnX * TILE + 3;
    p.y = surfaceOf(world.spawnX) * TILE - p.height - 1;
    p.vx = 0;
    p.vy = 0;
    say('The dark returns you to the ridge.');
  }
}

function aimAtMouse() {
  const wx = input.mouse.x + game.camera.x;
  const wy = input.mouse.y + game.camera.y;
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);
  const p = game.player;
  const dx = tx * TILE + TILE / 2 - (p.x + p.width / 2);
  const dy = ty * TILE + TILE / 2 - (p.y + p.height / 2);
  const dist = Math.hypot(dx, dy);
  game.aim = {
    x: tx,
    y: ty,
    valid: dist <= PLAYER.reach && tx >= 0 && tx < world.width && ty >= 0 && ty < world.height,
    place: input.right
  };
}

let mineCooldown = 0;
let placeCooldown = 0;

function mine() {
  const a = game.aim;
  if (!a || !a.valid) return;
  const block = tileAt(a.x, a.y);
  if (block === AIR) return;
  setTile(a.x, a.y, AIR);
  const gain = block === GRASS ? 'dirt' : block === DIRT ? 'dirt' : block === STONE ? 'stone' : 'ember';
  game.inventory[gain] = (game.inventory[gain] ?? 0) + 1;
  if (block === EMBER) say('Ember gathered. Carry a little warmth.');
}

function place() {
  const a = game.aim;
  if (!a || !a.valid) return;
  if (game.inventory[game.selected] <= 0) {
    say('No ' + game.selected + ' left. Mine some first.', 2);
    return;
  }
  if (tileAt(a.x, a.y) !== AIR || overlapsPlayer(a.x, a.y)) return;

  const supported =
    isSolid(a.x - 1, a.y) || isSolid(a.x + 1, a.y) || isSolid(a.x, a.y - 1) || isSolid(a.x, a.y + 1);
  if (!supported) return;

  const block = game.selected === 'ember' ? EMBER : STONE;
  setTile(a.x, a.y, block);
  game.inventory[game.selected] -= 1;
  if (block === EMBER) say('Emberlight blooms. The wisps keep their distance.');
}

function update(dt) {
  game.time += dt;
  if (game.toastTimer > 0) game.toastTimer -= dt;

  const p = game.player;
  const moving = game.state === 'playing';
  if (moving) movePlayer(dt);

  const near = nearestEmber(p.x + p.width / 2, p.y + p.height / 2);
  const inEmber = near !== null && near.dist < EMBER_LIGHT.safeRadius;
  game.safeZone = moving && inEmber;

  if (game.safeZone && !game.wasSafe) say('Emberlight. The dark keeps its distance.', 4);
  game.wasSafe = game.safeZone;

  if (moving) {
    if (game.safeZone) game.torchFuel += TORCH.refill * dt;
    else game.torchFuel -= TORCH.drain * dt;
    game.torchFuel = Math.max(0, Math.min(100, game.torchFuel));
  }

  // Layered sine flicker: a slow breath, a second breath, a fine tremble.
  const t = game.time;
  game.flicker =
    1 + 0.07 * Math.sin(t * 2.2) + 0.035 * Math.sin(t * 5.7 + 1.3) + 0.018 * Math.sin(t * 13.1 + 0.7);
  const baseRadius = TORCH.minRadius + (TORCH.maxRadius - TORCH.minRadius) * (game.torchFuel / 100);
  game.torchRadius = baseRadius * game.flicker;

  // Wisps orbit the edge of whatever light is around, and only ever drift.
  const lightEdge = game.safeZone ? Math.max(game.torchRadius, EMBER_LIGHT.radius) : game.torchRadius;
  for (const w of game.wisps) {
    w.angle += w.spin * dt;
    const target = lightEdge * w.radial + w.jitter;
    w.dist += (target - w.dist) * Math.min(1, dt * 2.5);
    w.alpha = (game.safeZone ? 0.5 : 0.8) * (game.state === 'title' ? 0.55 : 1);
  }

  if (moving) {
    if (input.mouse.inside) aimAtMouse();
    else game.aim = null;
    mineCooldown -= dt;
    placeCooldown -= dt;
    if (input.left && mineCooldown <= 0 && game.aim && game.aim.valid) {
      mine();
      mineCooldown = 0.14;
    }
    if (input.right && placeCooldown <= 0 && game.aim && game.aim.valid) {
      place();
      placeCooldown = 0.18;
    }

    if (input.pressed.has('1')) game.selected = 'stone';
    if (input.pressed.has('2')) game.selected = 'ember';
    if (input.wheel !== 0) game.selected = game.selected === 'stone' ? 'ember' : 'stone';
  } else if (input.started) {
    begin();
  }

  if (input.pressed.has('escape') && game.state === 'playing') {
    // Escape is a quiet pause: the torch stops burning while you sit with it.
    game.state = 'title';
  }

  const target = cameraTarget();
  const k = 1 - Math.exp(-7 * dt);
  game.camera.x += (target.x - game.camera.x) * k;
  game.camera.y += (target.y - game.camera.y) * k;
  game.camera.x = Math.max(0, Math.min(world.width * TILE - VIEW_W, game.camera.x));
  game.camera.y = Math.max(0, Math.min(world.height * TILE - VIEW_H, game.camera.y));

  if (input.mouse.inside && game.state === 'playing') {
    const p2 = game.player;
    p2.lookX = input.mouse.x + game.camera.x > p2.x + p2.width / 2 ? 1 : -1;
  }

  endFrame();
}

function stageShot() {
  const p = game.player;
  if (shot === 'play') {
    snapCamera();
    game.torchFuel = 78;
    game.inventory.stone = 9;
    game.inventory.ember = 2;
    // A small half-built shelter, so the scene shows building as well as mining.
    const sx = world.spawnX + 4;
    const top = surfaceOf(sx);
    for (let i = 0; i < 3; i++) {
      setTile(sx + i, top - 1, STONE);
      if (i > 0) setTile(sx + i, top - 2, STONE);
    }
    setTile(sx + 1, top - 3, STONE);
    setTile(world.spawnX + 2, top + 1, AIR);
    setTile(world.spawnX + 3, top + 1, AIR);
    say('A half-built shelter. The eclipse does not care.', 30);
  } else if (shot === 'ember') {
    const ex = world.spawnX + 13;
    game.player.x = (ex - 2) * TILE + 3;
    game.player.y = surfaceOf(ex - 2) * TILE - game.player.height - 1;
    snapCamera();
    game.torchFuel = 34;
    game.inventory.stone = 7;
    game.inventory.ember = 3;
    game.safeZone = true;
    game.wasSafe = true;
    say('EMBERLIGHT · the dark keeps its distance', 30);
  } else {
    // Title: stand on the ridge between two ember outcrops.
    snapCamera();
    game.torchFuel = 86;
  }
}

stageShot();

let last = performance.now();
let frameCount = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, game);
  frameCount++;
  if (frameCount === 8) window.__shotReady = true;
  requestAnimationFrame(frame);
}

attachInput(canvas);
requestAnimationFrame(frame);

// A first gesture anywhere starts the game; clicking the canvas is the obvious one.
canvas.addEventListener('mousedown', () => {
  if (game.state === 'title') begin();
});

window.addEventListener('keydown', () => {
  if (game.state === 'title') begin();
});

window.__game = game;
