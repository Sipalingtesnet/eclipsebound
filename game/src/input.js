// Eclipsebound: keyboard and mouse state. Mouse positions are in the canvas' logical pixels.

import { VIEW_W, VIEW_H } from './config.js';

export const input = {
  keys: new Set(),
  pressed: new Set(),
  released: new Set(),
  mouse: { x: VIEW_W / 2, y: VIEW_H / 2, inside: false },
  left: false,
  right: false,
  wheel: 0,
  started: false
};

export function attachInput(canvas) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
    input.mouse.inside = true;
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(key)) {
      event.preventDefault();
    }
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
    input.started = true;
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    input.keys.delete(key);
    input.released.add(key);
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
    input.left = false;
    input.right = false;
  });

  canvas.addEventListener('mousemove', toLogical);
  canvas.addEventListener('mouseenter', toLogical);
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    toLogical(event);
    event.preventDefault();
    if (event.button === 0) input.left = true;
    if (event.button === 2) input.right = true;
    input.started = true;
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.left = false;
    if (event.button === 2) input.right = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      input.wheel += Math.sign(event.deltaY);
    },
    { passive: false }
  );
}

export function endFrame() {
  input.pressed.clear();
  input.released.clear();
  input.wheel = 0;
}
