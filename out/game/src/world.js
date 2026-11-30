// Eclipsebound: deterministic voxel terrain, block types and ember-light sources.

import { WORLD_W, WORLD_H, TILE } from './config.js';

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const EMBER = 4;

export const BLOCK_NAMES = { [DIRT]: 'soil', [STONE]: 'stone', [EMBER]: 'ember' };

// A small, fast seeded generator so every seed gives the same ridge line.
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y, seed) {
  let h = x * 374761393 + y * 668265263 + seed * 1442695041;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const world = {
  width: WORLD_W,
  height: WORLD_H,
  tiles: new Uint8Array(WORLD_W * WORLD_H),
  seed: 1,
  spawnX: 52,
  surface: new Int16Array(WORLD_W),
  embers: []
};

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const phaseA = rng() * Math.PI * 2;
  const phaseB = rng() * Math.PI * 2;
  const phaseC = rng() * Math.PI * 2;
  world.seed = seed;
  world.spawnX = 52;
  world.tiles.fill(AIR);

  for (let x = 0; x < WORLD_W; x++) {
    const roll = (hash2(x >> 2, 7, seed) - 0.5) * 2.4;
    let top = Math.round(
      64 +
        Math.sin(x * 0.056 + phaseA) * 4.2 +
        Math.sin(x * 0.019 + phaseB) * 6.5 +
        Math.sin(x * 0.13 + phaseC) * 1.3 +
        roll
    );
    // A gentle shelf where the player begins.
    if (x >= world.spawnX - 5 && x <= world.spawnX + 6) top = 64;
    world.surface[x] = top;
    for (let y = top; y < WORLD_H; y++) {
      let block = STONE;
      if (y === top) block = GRASS;
      else if (y < top + 5) block = DIRT;
      else if (y < top + 9 && hash2(x, y, seed) > 0.72) block = DIRT;
      world.tiles[y * WORLD_W + x] = block;
    }
  }

  // Ember outcrops: permanent warm light, and the only safe places under the eclipse.
  const clusters = [
    world.spawnX + 13,
    world.spawnX + 31,
    world.spawnX - 18,
    world.spawnX + 52,
    world.spawnX + 76,
    world.spawnX + 104,
    world.spawnX + 136,
    world.spawnX + 168
  ];
  for (const cx of clusters) {
    if (cx <= 2 || cx >= WORLD_W - 3) continue;
    const top = world.surface[cx];
    world.tiles[top * WORLD_W + cx] = EMBER;
    world.tiles[top * WORLD_W + cx + 1] = EMBER;
    if (hash2(cx, top, seed + 3) > 0.45) world.tiles[(top + 1) * WORLD_W + cx] = EMBER;
  }

  refreshEmbers();
  return world;
}

export function refreshEmbers() {
  const out = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if (world.tiles[y * WORLD_W + x] === EMBER) out.push({ x, y, px: x * TILE + TILE / 2, py: y * TILE + TILE / 2 });
    }
  }
  world.embers = out;
  return out;
}

export function tileAt(x, y) {
  if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H) return y >= WORLD_H ? STONE : AIR;
  return world.tiles[y * WORLD_W + x];
}

export function isSolid(x, y) {
  if (x < 0 || x >= WORLD_W) return true;
  if (y < 0) return false;
  if (y >= WORLD_H) return true;
  return world.tiles[y * WORLD_W + x] !== AIR;
}

export function setTile(x, y, block) {
  if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H) return false;
  const i = y * WORLD_W + x;
  if (world.tiles[i] === block) return false;
  world.tiles[i] = block;
  if (block === EMBER || world.embers.some((e) => e.x === x && e.y === y)) refreshEmbers();
  return true;
}

// The surface of a column, for spawning and for the ambience layer.
export function surfaceOf(x) {
  const clamped = Math.max(0, Math.min(WORLD_W - 1, x));
  for (let y = 0; y < WORLD_H; y++) {
    if (world.tiles[y * WORLD_W + clamped] !== AIR) return y;
  }
  return WORLD_H - 1;
}

export function nearestEmber(px, py) {
  let best = null;
  let bestD = Infinity;
  for (const e of world.embers) {
    const dx = e.px - px;
    const dy = e.py - py;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best === null ? null : { ...best, dist: bestD };
}

export function blockColor(block, x, y) {
  return block;
}
