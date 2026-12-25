// Keyboard control with the same input object as the camera.
// Arrows/WASD steer + lift, Space jump and wing beat, Shift or S duck, G glide, Enter confirm (handsUp), E the skill.
import { createInput, neutralise } from './gestures.js';

const USED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyG', 'KeyE', 'Enter']);

export function createKeyboard(target = globalThis) {
  const input = createInput();
  const held = new Set();
  const any = (...codes) => codes.some((c) => held.has(c));
  let raf = 0, last = 0;

  function update(dt) {
    const left = any('ArrowLeft', 'KeyA'), right = any('ArrowRight', 'KeyD'), up = any('ArrowUp', 'KeyW'), down = any('ArrowDown', 'KeyS');
    const steer = right - left, k = 1 - Math.exp(-dt / 0.09);
    input.present = true; input.confidence = 1;
    input.steer += (steer - input.steer) * k;
    input.lift += (up - down - input.lift) * k;
    input.point = steer;
    input.duck = any('ShiftLeft', 'ShiftRight', 'KeyS');
    input.glide = held.has('KeyG');
    input.handsUp = held.has('Enter');
    input.flapPower *= Math.exp(-dt / 0.45);
  }
  const down = (e) => {
    if (!USED.has(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target?.closest?.('input, select, textarea, button, a, [contenteditable]')) return; // menus keep their keys
    e.preventDefault?.();
    if (e.code === 'Space' && !held.has('Space')) { input.jump++; input.flap++; input.flapPower = 1; }
    if (e.code === 'KeyE' && !held.has('KeyE')) input.clasp++;
    held.add(e.code);
  };
  const up = (e) => held.delete(e.code);
  const clear = () => held.clear();
  const tick = (now) => { raf = requestAnimationFrame(tick); update(Math.min((now - last) / 1000, 0.1)); last = now; };

  return {
    input, update,
    start() {
      if (raf) return;
      target.addEventListener('keydown', down); target.addEventListener('keyup', up); target.addEventListener('blur', clear);
      last = performance.now(); input.present = true; raf = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(raf); raf = 0; clear(); neutralise(input);
      target.removeEventListener('keydown', down); target.removeEventListener('keyup', up); target.removeEventListener('blur', clear);
    },
  };
}
