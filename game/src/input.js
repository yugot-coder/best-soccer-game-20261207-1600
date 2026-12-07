// input.js — keyboard and mouse state, in one place. The game reads this
// module only; nothing else touches DOM events.

const keys = new Set();
let mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
let canvas = null;

export function initInput(canvasEl) {
  canvas = canvasEl;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => keys.clear());
  canvasEl.addEventListener('mousemove', (e) => {
    const r = canvasEl.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    mouse.y = ((e.clientY - r.top) / r.height) * 720;
  });
  canvasEl.addEventListener('mousedown', (e) => {
    mouse.down = true;
    const r = canvasEl.getBoundingClientRect();
    mouse.clickX = ((e.clientX - r.left) / r.width) * 1280;
    mouse.clickY = ((e.clientY - r.top) / r.height) * 720;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

export function isDown(...names) {
  return names.some((n) => keys.has(n));
}

export function moveVector() {
  let x = 0, y = 0;
  if (isDown('a', 'ArrowLeft')) x -= 1;
  if (isDown('d', 'ArrowRight')) x += 1;
  if (isDown('w', 'ArrowUp')) y -= 1;
  if (isDown('s', 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

export function isSprinting() { return isDown('Shift'); }
export function isShooting() { return isDown(' '); }
export function isPassing() { return isDown('x', 'X'); }

export function consumeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}

export function consumeKey(name) {
  if (!keys.has(name)) return false;
  keys.delete(name);
  return true;
}

export function mousePos() { return { x: mouse.x, y: mouse.y }; }
export function clearTransient() { mouse.clicked = false; }
