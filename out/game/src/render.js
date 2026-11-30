// Eclipsebound: pure canvas 2D rendering. The world is drawn in flat voxel blocks, then a teal
// darkness layer is punched through by the breathing torch and the embers' permanent warm light.

import {
  VIEW_W,
  VIEW_H,
  TILE,
  AMBIENT,
  AMBIENT_ALPHA,
  COLORS,
  TORCH,
  EMBER_LIGHT,
  WORLD_H
} from './config.js';
import { AIR, GRASS, DIRT, STONE, EMBER, tileAt, world } from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

const hash = (x, y) => {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// Fixed stars, in screen space with a little parallax.
const stars = [];
for (let i = 0; i < 120; i++) {
  stars.push({
    x: hash(i, 3) * VIEW_W,
    y: hash(i, 9) * 360,
    r: 0.5 + hash(i, 17) * 1.3,
    a: 0.15 + hash(i, 27) * 0.5,
    tw: hash(i, 31) * 6.28
  });
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.62, '#0c1c27');
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const drift = game.camera.x * 0.012;

  // The eclipse itself: a black sun ringed with borrowed teal light.
  const ex = VIEW_W * 0.69 - drift;
  const ey = 138;
  const halo = ctx.createRadialGradient(ex, ey, 45, ex, ey, 280);
  halo.addColorStop(0, 'rgba(101, 206, 203, 0.30)');
  halo.addColorStop(0.32, 'rgba(63, 147, 152, 0.16)');
  halo.addColorStop(1, 'rgba(20, 48, 60, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(ex - 260, ey - 260, 520, 520);

  ctx.strokeStyle = 'rgba(124, 218, 214, 0.20)';
  ctx.lineWidth = 1;
  for (let r = 112; r <= 190; r += 26) {
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.shadowColor = 'rgba(114, 226, 220, 0.95)';
  ctx.shadowBlur = 52;
  ctx.strokeStyle = 'rgba(176, 248, 238, 0.88)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(ex, ey, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(108, 205, 205, 0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ex, ey, 104, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const sun = ctx.createRadialGradient(ex - 18, ey - 20, 8, ex, ey, 92);
  sun.addColorStop(0, '#0a1018');
  sun.addColorStop(0.75, '#060e15');
  sun.addColorStop(1, '#132430');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(ex, ey, 89, 0, Math.PI * 2);
  ctx.fill();

  // Sparse cold stars.
  for (const s of stars) {
    const x = (s.x - drift * 2.4 + VIEW_W) % VIEW_W;
    const twinkle = 0.65 + 0.35 * Math.sin(game.time * 1.4 + s.tw);
    ctx.globalAlpha = s.a * twinkle;
    ctx.fillStyle = COLORS.star;
    ctx.fillRect(x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Two ridges of black-teal hills, slower than the ground.
  drawRidge(ctx, game.camera.x * 0.05, 428, 54, 0.006, '#0b1b25', 0.9);
  drawRidge(ctx, game.camera.x * 0.12, 474, 34, 0.011, '#0e222c', 1);
}

function drawRidge(ctx, offset, baseY, amp, freq, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 16) {
    const wx = x + offset;
    const y = baseY + Math.sin(wx * freq) * amp + Math.sin(wx * freq * 3.1 + 1.4) * amp * 0.26;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWorld(ctx, game) {
  const cam = game.camera;
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(world.width - 1, Math.ceil((cam.x + VIEW_W) / TILE) + 1);
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE) + 1);

  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const block = tileAt(x, y);
      if (block === AIR) continue;
      const px = x * TILE;
      const py = y * TILE;
      const above = tileAt(x, y - 1);

      if (block === GRASS) {
        drawDirt(ctx, px, py, x, y);
        ctx.fillStyle = above === AIR ? COLORS.grassTop : COLORS.grass;
        ctx.fillRect(px, py, TILE, 6);
        if (above === AIR) {
          const n = 1 + Math.floor(hash(x, y) * 3);
          for (let i = 0; i < n; i++) {
            const bx = px + 3 + ((hash(x * 5 + i, y) * (TILE - 6)) | 0);
            ctx.fillRect(bx, py - 2 - (i % 2), 2, 3);
          }
        }
      } else if (block === DIRT) {
        drawDirt(ctx, px, py, x, y);
      } else if (block === STONE) {
        drawStone(ctx, px, py, x, y);
      } else if (block === EMBER) {
        drawEmber(ctx, px, py, x, y, game.time);
      }
    }
  }
  ctx.restore();
}

function drawDirt(ctx, px, py, x, y) {
  ctx.fillStyle = COLORS.dirt;
  ctx.fillRect(px, py, TILE, TILE);
  const v = hash(x, y);
  ctx.fillStyle = v > 0.5 ? COLORS.dirtDark : '#55473c';
  ctx.fillRect(px + 3 + ((v * 9) | 0), py + 5 + ((hash(y, x) * 8) | 0), 3, 3);
  ctx.fillRect(px + 12, py + 13, 2, 2);
  ctx.fillStyle = 'rgba(22, 18, 15, 0.28)';
  ctx.fillRect(px, py + TILE - 2, TILE, 2);
  ctx.fillRect(px + TILE - 2, py, 2, TILE);
}

function drawStone(ctx, px, py, x, y) {
  const v = hash(x, y);
  ctx.fillStyle = v > 0.8 ? COLORS.stoneLight : COLORS.stone;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = COLORS.stoneDark;
  if (v > 0.35) {
    ctx.fillRect(px + 3, py + 7, 5, 2);
    ctx.fillRect(px + 7, py + 9, 2, 4);
  }
  if (hash(x + 7, y) > 0.55) {
    ctx.fillRect(px + 12, py + 12, 4, 2);
    ctx.fillRect(px + 13, py + 14, 2, 3);
  }
  ctx.fillStyle = COLORS.stoneLight;
  ctx.fillRect(px, py, TILE, 2);
  ctx.fillRect(px, py, 2, TILE);
  ctx.fillStyle = 'rgba(12, 18, 24, 0.35)';
  ctx.fillRect(px, py + TILE - 2, TILE, 2);
  ctx.fillRect(px + TILE - 2, py, 2, TILE);
}

function drawEmber(ctx, px, py, x, y, time) {
  const pulse = 0.86 + 0.14 * Math.sin(time * 1.6 + x * 0.7 + y * 0.3);
  const core = ctx.createRadialGradient(px + 10, py + 9, 1, px + 10, py + 11, 17);
  core.addColorStop(0, COLORS.emberCore);
  core.addColorStop(0.45, COLORS.ember);
  core.addColorStop(1, COLORS.emberDeep);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = core;
  ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 226, 168, 0.85)';
  ctx.fillRect(px + 5, py + 5, 4, 3);
  ctx.fillRect(px + 11, py + 11, 3, 2);
  ctx.fillStyle = 'rgba(255, 180, 94, 0.35)';
  ctx.fillRect(px + 2, py + 2, 3, 2);
  ctx.fillStyle = 'rgba(118, 55, 22, 0.5)';
  ctx.fillRect(px, py + TILE - 2, TILE, 2);
  ctx.fillRect(px + TILE - 2, py, 2, TILE);
}

function drawWisps(ctx, game) {
  const player = game.player;
  const baseX = player.x + player.width / 2;
  const baseY = player.y + player.height * 0.5;

  const sway = game.time * 0.9;

  for (const w of game.wisps) {
    const worldX = baseX + Math.cos(w.angle) * w.dist;
    const worldY = baseY + Math.sin(w.angle) * w.dist * 0.56 - 26 + Math.sin(sway + w.phase) * 9;
    const wx = worldX - game.camera.x;
    const wy = worldY - game.camera.y;
    if (wx < -100 || wx > VIEW_W + 100 || wy < -100 || wy > VIEW_H + 100) continue;

    const flicker = 0.78 + 0.22 * Math.sin(game.time * 2.1 + w.phase);
    const size = w.size * (0.92 + 0.08 * Math.sin(game.time * 1.3 + w.phase));
    const tangent = w.spin > 0 ? 1 : -1;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.globalAlpha = w.alpha * flicker;

    // A long, torn tail: the wisp drifts, it never lunges.
    for (let i = 1; i <= 4; i++) {
      const tx = -Math.sin(w.angle) * tangent * size * (0.8 + i * 0.36);
      const ty = Math.cos(w.angle) * tangent * size * 0.26 * i + Math.sin(sway * 1.4 + w.phase + i) * 3;
      const rr = size * (0.9 - i * 0.14);
      const tail = ctx.createRadialGradient(tx, ty, 0, tx, ty, rr);
      tail.addColorStop(0, `rgba(151, 200, 197, ${0.24 - i * 0.035})`);
      tail.addColorStop(1, 'rgba(31, 58, 63, 0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.arc(tx, ty, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 3.3);
    glow.addColorStop(0, 'rgba(141, 200, 196, 0.4)');
    glow.addColorStop(0.45, 'rgba(69, 124, 128, 0.2)');
    glow.addColorStop(1, 'rgba(22, 48, 54, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 3.3, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 5; i++) {
      const t = game.time * (0.4 + i * 0.1) + w.phase + i * 1.7;
      const ox = Math.sin(t) * size * 0.62;
      const oy = Math.cos(t * 1.3 + i) * size * 0.42;
      const rr = size * (1.05 - i * 0.13);
      const blob = ctx.createRadialGradient(ox, oy, 0, ox, oy, rr);
      blob.addColorStop(0, 'rgba(188, 228, 222, 0.34)');
      blob.addColorStop(0.55, 'rgba(91, 141, 143, 0.22)');
      blob.addColorStop(1, 'rgba(34, 61, 66, 0)');
      ctx.fillStyle = blob;
      ctx.beginPath();
      ctx.arc(ox, oy, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Two calm, pale eyes: watchers, never hunters.
    ctx.globalAlpha = w.alpha * flicker * 0.95;
    ctx.fillStyle = 'rgba(219, 247, 239, 0.85)';
    ctx.fillRect(-size * 0.36, -2.5, 2.8, 2.8);
    ctx.fillRect(size * 0.12, -2.5, 2.8, 2.8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawEmberSparks(ctx, game) {
  const cam = game.camera;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of world.embers) {
    const sx = e.px - cam.x;
    const sy = e.py - cam.y;
    if (sx < -60 || sy < -120 || sx > VIEW_W + 60 || sy > VIEW_H + 60) continue;
    for (let i = 0; i < 3; i++) {
      const t = (game.time * (0.16 + i * 0.03) + hash(e.x + i * 13, e.y) * 3) % 1;
      const px = sx + Math.sin((t + i) * 7 + e.x) * 9;
      const py = sy - 4 - t * 74;
      ctx.fillStyle = `rgba(255, 191, 110, ${(1 - t) * 0.55})`;
      ctx.fillRect(px, py, 1.8, 1.8 + (1 - t) * 1.6);
    }
  }
  ctx.restore();
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const cx = p.x + p.width / 2;
  const top = p.y;
  const walk = Math.abs(p.vx) > 20 && p.onGround ? Math.sin(game.time * 15) * 2 : 0;

  ctx.save();
  ctx.translate(Math.round(cx - game.camera.x), Math.round(top + walk - game.camera.y));
  ctx.scale(1.2, 1.2);

  // Shadow underfoot.
  ctx.fillStyle = 'rgba(4, 10, 12, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, p.height + 2, 12, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak and shoulders.
  ctx.fillStyle = COLORS.playerCloakDark;
  ctx.beginPath();
  ctx.moveTo(-8, 7);
  ctx.lineTo(8, 7);
  ctx.lineTo(10, 25);
  ctx.lineTo(2, 24);
  ctx.lineTo(-7, 26);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.playerCloak;
  ctx.fillRect(-6, 8, 11, 13);
  ctx.fillStyle = '#945b45';
  ctx.fillRect(-6, 8, 11, 3);

  // Legs.
  ctx.fillStyle = '#2b2b30';
  ctx.fillRect(-5, 23, 4, 5);
  ctx.fillRect(2, 23, 4, 5);
  ctx.fillStyle = '#1e2025';
  ctx.fillRect(-6, 27, 5, 2);
  ctx.fillRect(2, 27, 5, 2);

  // Head and hood.
  ctx.fillStyle = COLORS.playerSkin;
  ctx.fillRect(-4, -2, 8, 9);
  ctx.fillStyle = '#c08f66';
  ctx.fillRect(-4, 5, 8, 2);
  ctx.fillStyle = COLORS.playerCloakDark;
  ctx.beginPath();
  ctx.moveTo(-7, 1);
  ctx.lineTo(-4, -6);
  ctx.lineTo(4, -6);
  ctx.lineTo(7, 1);
  ctx.lineTo(5, 2);
  ctx.lineTo(4, -2);
  ctx.lineTo(-4, -2);
  ctx.lineTo(-5, 2);
  ctx.closePath();
  ctx.fill();

  // Eyes look toward the mouse.
  ctx.fillStyle = '#17211f';
  ctx.fillRect(-3 + p.lookX * 2, 2, 1.5, 2);
  ctx.fillRect(1 + p.lookX * 2, 2, 1.5, 2);

  // The torch hand and its flame.
  const armSwing = Math.sin(game.time * 2.2) * 1.5;
  ctx.fillStyle = COLORS.playerSkin;
  ctx.fillRect(7, 11 + armSwing, 7, 3);
  const fx = 16;
  const fy = 10 + armSwing;
  ctx.fillStyle = '#5b3b25';
  ctx.save();
  ctx.translate(fx, fy + 4);
  ctx.rotate(-0.35);
  ctx.fillRect(-1.5, 0, 3, 15);
  ctx.restore();

  const fl = game.flicker;
  const flame = ctx.createRadialGradient(fx, fy - 4, 1, fx, fy - 1, 13 * fl);
  flame.addColorStop(0, 'rgba(255, 246, 216, 0.98)');
  flame.addColorStop(0.42, 'rgba(255, 189, 105, 0.95)');
  flame.addColorStop(1, 'rgba(255, 120, 45, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(fx, fy - 3, 5 * fl, 10 * fl, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAim(ctx, game) {
  if (!game.aim || !game.aim.valid) return;
  const { x, y } = game.aim;
  ctx.save();
  ctx.strokeStyle = game.aim.place ? 'rgba(255, 202, 138, 0.85)' : 'rgba(133, 215, 208, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x * TILE + 1 - game.camera.x, y * TILE + 1 - game.camera.y, TILE - 2, TILE - 2);
  ctx.restore();
}

function buildLighting(ctx, game) {
  const cam = game.camera;
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalAlpha = AMBIENT_ALPHA;
  lightCtx.fillStyle = AMBIENT;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalAlpha = 1;
  lightCtx.globalCompositeOperation = 'destination-out';

  const punch = (x, y, radius, strength) => {
    const sx = x - cam.x;
    const sy = y - cam.y;
    if (sx < -radius || sy < -radius || sx > VIEW_W + radius || sy > VIEW_H + radius) return;
    const g = lightCtx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    g.addColorStop(0.22, `rgba(0, 0, 0, ${strength * 0.94})`);
    g.addColorStop(0.5, `rgba(0, 0, 0, ${strength * 0.7})`);
    g.addColorStop(0.76, `rgba(0, 0, 0, ${strength * 0.34})`);
    g.addColorStop(0.92, `rgba(0, 0, 0, ${strength * 0.08})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
    lightCtx.fill();
  };

  // The breathing torch: two slow hands and one fast tremble.
  punch(game.player.x + game.player.width / 2 + 10, game.player.y + 12, game.torchRadius, 1);

  for (const e of world.embers) {
    const pulse = 1 + 0.05 * Math.sin(game.time * 1.4 + e.x * 0.6 + e.y);
    punch(e.px, e.py, EMBER_LIGHT.radius * pulse, 0.98);
  }

  ctx.drawImage(lightCanvas, 0, 0);

  // Warm light laid on top of the darkness.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of world.embers) {
    const sx = e.px - cam.x;
    const sy = e.py - cam.y;
    if (sx < -240 || sy < -240 || sx > VIEW_W + 240 || sy > VIEW_H + 240) continue;
    const pulse = 1 + 0.06 * Math.sin(game.time * 1.4 + e.x);
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, 155 * pulse);
    g.addColorStop(0, 'rgba(255, 180, 94, 0.17)');
    g.addColorStop(0.45, 'rgba(255, 159, 74, 0.07)');
    g.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 155 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  const tx = game.player.x + game.player.width / 2 + 10 - cam.x;
  const ty = game.player.y + 10 - cam.y;
  const tg = ctx.createRadialGradient(tx, ty, 2, tx, ty, game.torchRadius * 0.9);
  tg.addColorStop(0, 'rgba(255, 219, 164, 0.18)');
  tg.addColorStop(0.4, 'rgba(255, 199, 137, 0.1)');
  tg.addColorStop(1, 'rgba(255, 160, 80, 0)');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.arc(tx, ty, game.torchRadius * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (typeof drawEmberSparks === 'function') drawEmberSparks(ctx, game);
}

function drawVignette(ctx) {
  const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H * 0.48, VIEW_H * 0.32, VIEW_W / 2, VIEW_H * 0.52, VIEW_W * 0.7);
  v.addColorStop(0, 'rgba(3, 9, 14, 0)');
  v.addColorStop(1, 'rgba(2, 7, 11, 0.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawHud(ctx, game) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Title mark.
  ctx.fillStyle = 'rgba(216, 230, 223, 0.88)';
  ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('E C L I P S E B O U N D', 26, 38);
  ctx.fillStyle = 'rgba(126, 154, 150, 0.9)';
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('the long dark · seed ' + world.seed, 27, 54);
  ctx.strokeStyle = 'rgba(118, 180, 174, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(26, 64);
  ctx.lineTo(236, 64);
  ctx.stroke();

  // Torch gauge.
  const gx = 26;
  const gy = VIEW_H - 96;
  ctx.fillStyle = 'rgba(8, 20, 27, 0.72)';
  roundRect(ctx, gx, gy, 288, 68, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 168, 162, 0.3)';
  roundRect(ctx, gx + 0.5, gy + 0.5, 287, 67, 8);
  ctx.stroke();

  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('TORCHLIGHT', gx + 14, gy + 21);
  const pct = Math.round(game.torchFuel);
  ctx.textAlign = 'right';
  ctx.fillStyle = game.torchFuel < 24 ? COLORS.danger : COLORS.hud;
  ctx.fillText(pct + '%', gx + 273, gy + 21);
  ctx.textAlign = 'left';

  const bx = gx + 14;
  const by = gy + 31;
  const bw = 259;
  const bh = 11;
  ctx.fillStyle = 'rgba(13, 26, 34, 0.9)';
  roundRect(ctx, bx, by, bw, bh, 5);
  ctx.fill();
  const fill = Math.max(0, Math.min(1, game.torchFuel / 100));
  if (fill > 0.005) {
    const fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    fg.addColorStop(0, '#ff9c4d');
    fg.addColorStop(0.6, '#ffc078');
    fg.addColorStop(1, '#ffe0a4');
    ctx.fillStyle = fg;
    roundRect(ctx, bx, by, Math.max(6, bw * fill), bh, 5);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(bx + bw * fill, by + 5, 1, bx + bw * fill, by + 5, 26);
    glow.addColorStop(0, 'rgba(255, 196, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(bx + bw * fill - 26, by - 20, 52, 52);
    ctx.restore();
  }

  ctx.fillStyle = game.safeZone ? COLORS.safe : COLORS.hudDim;
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(game.safeZone ? 'EMBERLIGHT · SAFE · TORCH REFILLING' : 'FEED THE TORCH AT AN EMBER OUTCROP', gx + 14, gy + 59);

  // Hotbar.
  const slots = [
    { key: 'stone', label: 'stone', color: COLORS.stone },
    { key: 'ember', label: 'ember', color: COLORS.ember }
  ];
  const sw = 52;
  const total = slots.length * sw + 12;
  let hx = VIEW_W / 2 - total / 2;
  const hy = VIEW_H - 78;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const selected = game.selected === s.key;
    ctx.fillStyle = selected ? 'rgba(37, 58, 60, 0.92)' : 'rgba(8, 20, 27, 0.72)';
    roundRect(ctx, hx, hy, sw, 52, 7);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.ember : 'rgba(110, 168, 162, 0.28)';
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(ctx, hx + 0.5, hy + 0.5, sw - 1, 51, 7);
    ctx.stroke();

    ctx.fillStyle = s.color;
    ctx.fillRect(hx + 16, hy + 12, 18, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(hx + 16, hy + 12, 18, 3);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(String(game.inventory[s.key] ?? 0), hx + 37, hy + 27);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '9px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(s.label, hx + 8, hy + 45);
    ctx.fillStyle = selected ? COLORS.ember : 'rgba(126, 154, 150, 0.6)';
    ctx.fillText(String(i + 1), hx + 4, hy + 10);
    hx += sw + 6;
  }

  // Controls.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WASD move · SPACE jump', VIEW_W - 26, VIEW_H - 54);
  ctx.fillText('LMB mine · RMB place · 1/2 block', VIEW_W - 26, VIEW_H - 38);
  ctx.fillStyle = 'rgba(126, 154, 150, 0.55)';
  ctx.fillText('wisps only watch', VIEW_W - 26, VIEW_H - 22);
  ctx.textAlign = 'left';

  // Toast.
  if (game.toast && game.toastTimer > 0) {
    const a = Math.min(1, game.toastTimer * 1.6);
    ctx.globalAlpha = a;
    ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
    const tw = ctx.measureText(game.toast).width;
    const tx = VIEW_W / 2 - tw / 2 - 18;
    const ty = 90;
    ctx.fillStyle = 'rgba(10, 24, 30, 0.82)';
    roundRect(ctx, tx, ty - 20, tw + 36, 32, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 94, 0.35)';
    roundRect(ctx, tx + 0.5, ty - 19.5, tw + 35, 31, 16);
    ctx.stroke();
    ctx.fillStyle = COLORS.safe;
    ctx.fillText(game.toast, tx + 18, ty + 1);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function spacedText(ctx, text, centerX, y, spacing) {
  let width = 0;
  for (const ch of text) width += ctx.measureText(ch).width + spacing;
  width -= spacing;
  let x = centerX - width / 2;
  for (const ch of text) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + spacing;
  }
}

function drawTitle(ctx, game) {
  const t = game.time;
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.8);

  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  shade.addColorStop(0, 'rgba(4, 11, 17, 0.56)');
  shade.addColorStop(0.34, 'rgba(4, 12, 18, 0.28)');
  shade.addColorStop(0.72, 'rgba(4, 12, 18, 0.5)');
  shade.addColorStop(1, 'rgba(3, 9, 14, 0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.textAlign = 'center';

  ctx.fillStyle = 'rgba(160, 219, 213, 0.72)';
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  spacedText(ctx, 'A VOXEL TALE OF BORROWED LIGHT', VIEW_W / 2, 196, 4.5);

  ctx.save();
  ctx.shadowColor = 'rgba(86, 206, 199, 0.55)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#f3e7cf';
  ctx.font = '600 78px Georgia, "Times New Roman", serif';
  spacedText(ctx, 'ECLIPSEBOUND', VIEW_W / 2, 286, 7);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 180, 94, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 132, 316);
  ctx.lineTo(VIEW_W / 2 + 132, 316);
  ctx.stroke();
  ctx.fillStyle = COLORS.ember;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 316, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(220, 232, 223, 0.82)';
  ctx.font = '16px Georgia, "Times New Roman", serif';
  ctx.fillText('The sun never returns. Your torch is the only life left.', VIEW_W / 2, 352);
  ctx.fillStyle = 'rgba(150, 178, 172, 0.85)';
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Mine the dark. Build by emberlight. Let the wisps watch.', VIEW_W / 2, 378);

  ctx.globalAlpha = 0.62 + 0.38 * pulse;
  ctx.fillStyle = 'rgba(18, 34, 38, 0.85)';
  roundRect(ctx, VIEW_W / 2 - 123, 422, 246, 46, 23);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 196, 122, 0.75)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW_W / 2 - 122.5, 422.5, 245, 45, 23);
  ctx.stroke();
  ctx.fillStyle = '#ffd7a0';
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  spacedText(ctx, 'CLICK TO IGNITE', VIEW_W / 2, 450, 3);
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(126, 158, 152, 0.8)';
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  spacedText(ctx, 'WASD MOVE   ·   LMB MINE   ·   RMB PLACE   ·   SPACE JUMP', VIEW_W / 2, VIEW_H - 46, 1.4);
  ctx.restore();
}

export function render(ctx, game) {
  drawBackground(ctx, game);
  drawWorld(ctx, game);
  if (game.state === 'playing') drawPlayer(ctx, game);
  drawAim(ctx, game);
  buildLighting(ctx, game);
  drawWisps(ctx, game);
  drawVignette(ctx);

  if (game.state === 'playing') drawHud(ctx, game);
  else drawTitle(ctx, game);
}

export { TORCH };
