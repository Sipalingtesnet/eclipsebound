// Eclipsebound: all tuned numbers and colours in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 20;

export const WORLD_W = 220;
export const WORLD_H = 110;

// The eternal eclipse. This teal darkness is never fully lifted.
export const AMBIENT = '#0d1723';
export const AMBIENT_ALPHA = 0.945;

export const COLORS = {
  skyTop: '#08121c',
  skyBottom: '#132a36',
  eclipse: '#2b6c78',
  star: '#8fd8d4',
  grass: '#3d6653',
  grassTop: '#5f9678',
  dirt: '#4a3f36',
  dirtDark: '#332c27',
  stone: '#3c4650',
  stoneDark: '#2a323b',
  stoneLight: '#54606b',
  ember: '#ffb45e',
  emberCore: '#ffe2a8',
  emberDeep: '#c46a2b',
  torch: '#ffd9a0',
  wisp: '#7fa6a8',
  wispDark: '#254044',
  playerCloak: '#7d4b3a',
  playerCloakDark: '#573326',
  playerSkin: '#d9a97e',
  hud: '#d8e6df',
  hudDim: '#7e9a96',
  safe: '#ffca8a',
  danger: '#ff7b5c'
};

export const PLAYER = {
  width: 14,
  height: 27,
  speed: 185,
  accel: 1400,
  gravity: 1550,
  jump: 515,
  reach: 7.5 * TILE
};

export const TORCH = {
  minRadius: 62,
  maxRadius: 232,
  drain: 0.85,
  refill: 11,
  flickerSpeed: 1
};

export const EMBER_LIGHT = {
  radius: 158,
  safeRadius: 170,
  warm: '#ffb45e'
};

export const WISP_COUNT = 14;
