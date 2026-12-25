// WebAudio mix: biome beds (crossfaded), wind that follows speed, water, music, one-shots with pan + distance, ducking under loud calls.
// Files come from src/audio/build.py. Loops are padded with their own ends, so looping PAD..PAD+length is seamless with any codec.
import { on } from '../bus.js';

const BASE = import.meta.env.BASE_URL + 'audio/';
const FADE = 2.8, BED = 0.66;   // beds sit about 8 dB under the things that happen
const TONAL = new Set(['coin', 'coins', 'ring', 'discover', 'fork', 'win', 'ui_ok', 'ui_move']);          // no random pitch
const DUCK = { roar_big: [0.35, 2.6], bellow: [0.5, 2.2], discover: [0.5, 2.2], win: [0.25, 5], rockfall: [0.55, 2.5], hit: [0.55, 0.5], fork: [0.6, 1.2] };  // [bed level, seconds]
// Seconds before the same sound may start again: a herd of ten is a rumble with single calls in it, not a wall of noise.
const GAP = { bellow: 2.4, roar_big: 3, roar_small: 1.4, screech: 1.6, footstep: 0.075, creak: 0.8, splash: 0.15, blast: 0.3, coin: 0.05, coins: 0.2, timber: 0.4, icebreak: 0.4, steam: 0.6, eat: 0.3 };
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createAudio() {
  let ctx = null, output = null, master, bedBus, bedLow, duck, sfx, ear, under = false, wind, water, ice, bed = null, biome = null, wanted = null, volume = 0.8, manifest = null;
  let clock = 0, lastPhase = 0, voices = 0, musicGain = null, musicLevel = 0, duckUntil = 0;
  const buffers = new Map(), files = new Map(), lastTake = {}, lastAt = {};

  const file = (n) => { if (!files.has(n)) files.set(n, fetch(BASE + n + '.m4a', { priority: 'low' }).then((r) => { if (!r.ok) throw new Error(`audio ${n}: ${r.status}`); return r.arrayBuffer(); })); return files.get(n); };
  const manifestReady = fetch(BASE + 'manifest.json').then((r) => r.json()).then((m) => (manifest = m));
  manifestReady.catch((e) => console.warn('audio off:', e.message));
  async function buffer(n) {   // decoded once; the compressed copy is dropped
    if (!buffers.has(n)) buffers.set(n, file(n).then((a) => ctx.decodeAudioData(a)).finally(() => files.delete(n)));
    return buffers.get(n);
  }
  const gainNode = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  async function loop(name, to) {
    const m = await manifestReady, b = await buffer(name), src = ctx.createBufferSource(), g = gainNode(0, to);
    src.buffer = b; src.loop = true; src.loopStart = m.pad; src.loopEnd = m.pad + m.loops[name]; src.connect(g);
    src.start(0, m.pad + Math.random() * (name === 'music' ? 0 : m.loops[name]));
    return { src, g, name };
  }

  function build() {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.18; lim.connect(ctx.destination); output = lim;
    master = gainNode(volume * volume * 1.6, lim);
    duck = gainNode(1, master); bedLow = ctx.createBiquadFilter(); bedLow.type = 'lowpass'; bedLow.frequency.value = 18000; bedLow.connect(duck);
    bedBus = gainNode(BED, bedLow); ear = ctx.createBiquadFilter(); ear.type = 'lowpass'; ear.frequency.value = 20000; ear.connect(master); sfx = gainNode(0.85, ear); musicGain = gainNode(0, duck);
    loop('wind_rush', duck).then((l) => (wind = l)).catch(() => {}); loop('water', bedBus).then((l) => (water = l)).catch(() => {});
    loop('ice_slide', duck).then((l) => (ice = l)).catch(() => {});
    loop('music', musicGain).then((l) => { l.g.gain.value = 1; }).catch(() => {});
    manifestReady.then((m) => { for (const [n, k] of Object.entries(m.shots)) for (let i = 0; i < k; i++) buffer(`${n}_${i}`).catch((e) => console.warn(e.message)); }).catch(() => {});
    musicGain.gain.setTargetAtTime(musicLevel * 0.8, ctx.currentTime, 1.2);
    if (under) ear.frequency.value = 900; if (wanted) crossfade(wanted);
  }

  async function crossfade(id) {
    const next = await loop(id, bedBus).catch((e) => { console.warn(e.message); return null; });
    if (!next) return;
    if (wanted !== id) { next.src.stop(); return; }   // changed again while loading
    const t = ctx.currentTime, old = bed; bed = next; biome = id;
    next.g.gain.setValueCurveAtTime(CURVE_IN, t, FADE);
    if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueCurveAtTime(CURVE_OUT, t, FADE); old.src.stop(t + FADE + 0.1); old.src.onended = () => { old.g.disconnect(); if (old.name !== biome) buffers.delete(old.name); }; }
  }

  const audio = {
    get context() { return ctx; }, get output() { return output; },
    preload() { if (!ctx) manifestReady.then((m) => { for (const [n, k] of Object.entries(m.shots)) for (let i = 0; i < k; i++) file(`${n}_${i}`).catch(() => {}); }).catch(() => {}); }, // once nothing more urgent is loading
    async unlock() { if (!ctx) build(); if (ctx.state !== 'running') await ctx.resume().catch(() => {}); return ctx.state === 'running'; },
    setBiome(id) { if (id === wanted) return; wanted = id; under = id === 'deep_sea'; ear?.frequency.setTargetAtTime(under ? 900 : 20000, ctx.currentTime, 0.6); if (ctx) crossfade(id); },
    setMusic(level) { musicLevel = level; if (ctx) musicGain.gain.setTargetAtTime(level * 0.8, ctx.currentTime, 1.2); },   // 1 menu/results, ~0.35 ride, 0 off
    setVolume(v) { volume = clamp01(v); if (ctx) master.gain.setTargetAtTime(volume * volume * 1.6, ctx.currentTime, 0.05); },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },

    // pan -1..1, gain 0..n, rate; distance in metres softens, darkens and delays the sound.
    play(name, { pan = 0, gain = 1, rate = 1, distance = 0, to = pan, secs = 0 } = {}) {   // to, secs: where an animal that dashes past takes its voice
      if (!ctx || ctx.state !== 'running' || !manifest) return;
      const n = manifest.shots[name], now = ctx.currentTime;
      if (!n) { console.warn('no sound', name); return; }
      if (now - (lastAt[name] ?? -9) < (GAP[name] ?? 0.04) || voices > 28) return;
      lastAt[name] = now;
      let i = Math.floor(Math.random() * n); if (n > 1 && i === lastTake[name]) i = (i + 1) % n; lastTake[name] = i;
      const p = buffers.get(`${name}_${i}`); if (!p) return;
      p.then((b) => {
        const src = ctx.createBufferSource(), g = ctx.createGain(), sp = ctx.createStereoPanner(), near = 1 / (1 + distance / 30);
        src.buffer = b; src.playbackRate.value = rate * (TONAL.has(name) ? 1 : 0.95 + Math.random() * 0.1);
        g.gain.value = gain * near * (name === 'coin' ? 0.6 : 1);   // up to two a second: a glint, not a melody
        sp.pan.value = Math.max(-1, Math.min(1, pan)); if (secs) { sp.pan.setValueAtTime(sp.pan.value, ctx.currentTime); sp.pan.linearRampToValueAtTime(to, ctx.currentTime + secs); }
        if (distance > 15) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(900, 16000 * Math.exp(-distance / 70)); src.connect(f).connect(g); } else src.connect(g);
        g.connect(sp).connect(sfx); voices++; src.onended = () => { voices--; sp.disconnect(); };
        src.start(ctx.currentTime + Math.min(0.5, distance / 343));
        const d = DUCK[name];
        if (d) { const t = ctx.currentTime, deep = 1 - (1 - d[0]) * clamp01(gain * near); if (t + d[1] > duckUntil) { duckUntil = t + d[1]; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(deep, t, 0.06); duck.gain.setTargetAtTime(1, duckUntil, 0.7); } }
      }).catch(() => {});
    },

    // A gust of the wind loop that swells and dies in `secs` while it moves from one ear to the other: something large goes by.
    whoosh(pan, to, secs, gain = 1) {
      if (!ctx || ctx.state !== 'running') return;
      buffers.get('wind_rush')?.then((b) => {
        const t = ctx.currentTime, src = ctx.createBufferSource(), g = ctx.createGain(), sp = ctx.createStereoPanner(); src.buffer = b;
        src.playbackRate.setValueAtTime(1.1, t); src.playbackRate.linearRampToValueAtTime(1.7, t + secs * 0.5); src.playbackRate.linearRampToValueAtTime(0.9, t + secs);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + secs * 0.5); g.gain.linearRampToValueAtTime(0, t + secs);
        sp.pan.setValueAtTime(pan, t); sp.pan.linearRampToValueAtTime(to, t + secs); src.connect(g).connect(sp).connect(sfx);
        src.start(t, Math.random() * Math.max(0, b.duration - secs * 2)); src.stop(t + secs); src.onended = () => sp.disconnect();
      }).catch(() => {});
    },

    // Per frame. wingPhase in beats or radians does not matter: a fall of the value is the start of a new down-stroke.
    update(dt, s) {
      if (!ctx || ctx.state !== 'running') return;
      const ph = s.wingPhase ?? 0;
      if (s.airborne && ph < lastPhase - 0.2) { audio.play('flap', SOFT_FLAP); if (Math.random() < 0.45) audio.play('creak', CREAK); }
      lastPhase = ph;
      if ((clock += dt) < 0.1) return;   // ten parameter updates a second are enough: targets glide
      clock = 0;
      const t = ctx.currentTime, k = clamp01(((s.speed ?? 0) - 7) / 27), h = clamp01((s.altitude ?? 0) / 160);
      if (wind) { wind.g.gain.setTargetAtTime(k ** 1.4 * (under ? 0.1 : s.airborne ? 0.62 : 0.25), t, 0.25); wind.src.playbackRate.setTargetAtTime(0.82 + 0.42 * k, t, 0.3); }
      if (ice) { ice.g.gain.setTargetAtTime(clamp01(s.slide ?? 0) * 0.95, t, 0.12); ice.src.playbackRate.setTargetAtTime(0.75 + 0.35 * k, t, 0.2); }
      if (water) water.g.gain.setTargetAtTime(clamp01(+(s.nearWater ?? 0)) * 1.1, t, 0.35);
      bedLow.frequency.setTargetAtTime(18000 * (1 - h) ** 2 + 2500, t, 0.4);
      bedBus.gain.setTargetAtTime(BED * (1 - 0.45 * h), t, 0.4);
    },
  };
  on('ui:sound', ({ name }) => audio.play(name));   // focus and confirm ticks of the menus
  on('ui:screen', ({ name }) => audio.setMusic(MUSIC[name] ?? 0.8));
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock(), { once: true, capture: true });   // browsers allow sound only after a gesture
  return audio;
}
const MUSIC = { ride: 0.12, pause: 0.12, loading: 0.5 };   // menus, map, album and results: 0.8
const SOFT_FLAP = { gain: 0.32 }, CREAK = { gain: 0.9 };
const curve = (f) => Float32Array.from({ length: 33 }, (_, i) => f((i / 32) * Math.PI / 2));
const CURVE_IN = curve(Math.sin), CURVE_OUT = curve(Math.cos);
