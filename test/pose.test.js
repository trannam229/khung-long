// Synthetic 33-landmark players: a small kinematic body seen by a pinhole camera, with noise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer, createPicker } from '../src/pose/gestures.js';
import { createKeyboard } from '../src/pose/keyboard.js';

const ASPECT = 4 / 3;
// metres: half shoulder width, torso, upper arm, forearm, shoulder-to-nose, hip height
const ADULT = { sh: 0.175, torso: 0.5, ua: 0.28, fa: 0.25, nose: 0.24, hip: 0.92 };
const CHILD = { sh: 0.12, torso: 0.33, ua: 0.18, fa: 0.16, nose: 0.2, hip: 0.55 };
const REST = -78;

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r()); }

// s: lean (rad, + = player's left = image right), x, rise, crouch, armL/armR (degrees above horizontal; L = player's left),
// elbowL/R (degrees added to the forearm), front (0..1 arms swung in front instead of sideways), dip, shrug (m), dist (m)
function body(s, who, { seated, noise, r }) {
  const p = Array.from({ length: 33 }, () => [0, 0, 0, 0.95]);
  const lean = s.lean ?? 0, up = [Math.sin(lean), Math.cos(lean)], side = [Math.cos(lean), -Math.sin(lean)];
  const hip = [s.x ?? 0, (seated ? 0.45 : who.hip) + (s.rise ?? 0) - (s.crouch ?? 0)];
  const on = (o, a, b) => [o[0] + side[0] * a + up[0] * b, o[1] + side[1] * a + up[1] * b];
  const chest = on(hip, 0, who.torso + (s.shrug ?? 0));
  const set = (i, q) => { p[i][0] = q[0]; p[i][1] = q[1]; };
  const nose = on(hip, 0, who.torso + who.nose - (s.dip ?? 0));
  for (let i = 0; i <= 10; i++) set(i, on(nose, (i % 2 ? 1 : -1) * 0.03, 0.02));
  set(0, nose);
  for (const [k, sh, el, wr, arm, bend] of [[1, 11, 13, 15, s.armL ?? REST, s.elbowL ?? 0], [-1, 12, 14, 16, s.armR ?? REST, s.elbowR ?? 0]]) {
    const S = on(chest, k * who.sh, 0), a = arm * Math.PI / 180, f = (arm + bend) * Math.PI / 180, w = 1 - (s.front ?? 0);
    const E = on(S, k * Math.cos(a) * who.ua * w, Math.sin(a) * who.ua), W = on(E, k * Math.cos(f) * who.fa * w, Math.sin(f) * who.fa);
    set(sh, S); set(el, E); for (const i of [wr, wr + 2, wr + 4, wr + 6]) set(i, W);
    set(k > 0 ? 23 : 24, on(hip, k * who.sh * 0.55, 0));
    set(k > 0 ? 25 : 26, [hip[0] + k * 0.1, hip[1] * 0.5]);
    for (const i of k > 0 ? [27, 29, 31] : [28, 30, 32]) set(i, [k * 0.1, 0.05]);
  }
  const d = s.dist ?? (seated ? 1.1 : 2.8), F = 0.9, camY = seated ? 0.45 + who.torso : 1.0; // F: focal length in image heights
  const out = new Float32Array(132);
  p.forEach(([x, y, , v], i) => {
    if (s.cover !== undefined && Math.abs(x / d - s.cover) < 0.09 && i > 12) { v = 0.2; y = 1.1 + 0.2 * r(); } // somebody stands in front of this joint
    const ix = (0.5 * ASPECT + F * x / d) / ASPECT + gauss(r) * noise / ASPECT, iy = 0.5 - F * (y - camY) / d + gauss(r) * noise;
    if (seated && i >= 23) v = 0.15;
    if (ix < 0 || ix > 1 || iy < 0 || iy > 1) v = Math.min(v, 0.2);
    out.set([ix, iy, 0, v], i * 4);
  });
  return out;
}

// Plays script(t seconds) after 2 s of neutral stance and records what the recogniser reports.
function play(script, seconds, { who = ADULT, fps = 30, seated = false, noise = 0.0025, seed = 7, mirrored = false, jitter = 0.2, dist, extra } = {}) {
  const rec = createRecognizer({ seated, mirrored }), pick = createPicker(), r = rng(seed);
  const log = []; let calibrated = null;
  rec.calibrate().then((v) => { calibrated = v; });
  let t = 1000; const t0 = 3000;
  for (; t < t0 + seconds * 1000; t += 1000 / fps * (1 + (r() - 0.5) * jitter)) {
    const ts = (t - t0) / 1000, s = ts < 0 ? {} : script(ts);
    const people = [];
    if (s) people.push(body({ dist, ...s }, who, { seated, noise, r }));
    const other = extra?.(ts); if (other) people.push(body(other, ADULT, { seated: false, noise, r }));
    const flat = new Float32Array(people.length * 132); people.forEach((p, i) => flat.set(p, i * 132));
    const i = pick(flat, t, ASPECT);
    rec.update(i < 0 ? null : flat, t, ASPECT, Math.max(i, 0) * 132);
    for (const k of ['steer', 'lift', 'flapPower', 'confidence']) assert.ok(Number.isFinite(rec.input[k]), k);
    assert.ok(Math.abs(rec.input.steer) <= 1 && Math.abs(rec.input.lift) <= 1);
    log.push({ t: ts, ...rec.input });
  }
  return { log, rec, end: log.at(-1), at: (x) => log.find((e) => e.t >= x), any: (k) => log.some((e) => e.t > 0 && e[k]), first: (k) => log.find((e) => e.t > 0 && e[k])?.t, calibrated: () => calibrated };
}

const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const hold = (t, a, b, r = 0.3) => ease((t - a) / r) * ease((b - t) / r);
const lerp = (a, b, k) => a + (b - a) * k;
const jumpAt = (t, t0, h, dip = 0.08) => { // ballistic jump with a counter-movement
  const d = t - t0, T = 2 * Math.sqrt(2 * h / 9.81);
  return { rise: d > 0 && d < T ? 9.81 / 2 * d * (T - d) : 0, crouch: d > -0.35 && d < 0 ? dip * Math.sin((d + 0.35) / 0.35 * Math.PI) : 0 };
};
const flapArms = (t, hz, lo = -55, hi = 38) => { const a = lerp(lo, hi, 0.5 + 0.5 * Math.sin(2 * Math.PI * hz * t)); return { armL: a, armR: a }; };
const quiet = (p, ...allowed) => {
  if (!allowed.includes('jump')) assert.equal(p.end.jump, 0, 'no jump');
  if (!allowed.includes('flap')) assert.equal(p.end.flap, 0, 'no flap');
  for (const k of ['duck', 'glide', 'handsUp', 'point']) if (!allowed.includes(k)) assert.ok(!p.any(k), 'no ' + k);
};

// Every case runs for adult and child, at 30 and 15 fps, with three noise seeds.
function each(name, opts, fn) {
  test(name, () => {
    for (const [w, who] of [['adult', ADULT], ['child', CHILD]]) for (const fps of [30, 15]) for (const seed of [7, 21, 99]) {
      try { fn({ who, fps, seed, ...opts }, who.sh / ADULT.sh); } catch (e) { e.message = `[${w} ${fps} fps seed ${seed}] ${e.message}`; throw e; }
    }
  });
}

const STAND = {}, SEAT = { seated: true };
for (const [pose, o] of [['standing', STAND], ['seated', SEAT]]) {
  each(`${pose}: still player gives neutral input`, o, (c) => {
    const p = play((t) => ({ x: 0.006 * Math.sin(t) }), 8, c);
    quiet(p); assert.ok(p.end.present);
    assert.ok(p.log.filter((e) => e.t > 0).every((e) => Math.abs(e.steer) < 0.15), 'steer stays near 0');
  });
  each(`${pose}: leaning steers to the player's side, fast enough`, o, (c) => {
    const p = play((t) => ({ lean: 0.4 * (hold(t, 1, 3) - hold(t, 4, 6)) }), 7, c);
    assert.ok(p.at(2).steer < -0.6, 'left ' + p.at(2).steer); assert.ok(p.at(5).steer > 0.6, 'right ' + p.at(5).steer);
    assert.ok(Math.abs(p.end.steer) < 0.2, 'centre ' + p.end.steer);
    quiet(p);
  });
  each(`${pose}: wing beats are counted, nothing else fires`, o, (c) => {
    for (const hz of [0.8, 1.4, 2]) {
      const p = play((t) => t > 1 && t < 6 ? flapArms(t - 1, hz) : {}, 7, c), n = Math.round(5 * hz);
      assert.ok(Math.abs(p.end.flap - n) <= 1, `${hz} Hz: ${p.end.flap} of ${n}`);
      quiet(p, 'flap', 'glide');
      assert.ok(Math.max(...p.log.map((e) => e.flapPower)) > 0.3);
    }
  });
  each(`${pose}: a long lean keeps steering, a neutral taken while leaning heals`, o, (c) => {
    const w = (t) => 0.35 + 0.05 * Math.sin(t * 4);
    assert.ok(play((t) => ({ lean: w(t) * ease(t / 0.4) }), 6, c).end.steer < -0.45, 'held');
    const p = play((t) => t < 2.5 ? null : t < 4.5 ? { lean: 0.35 } : {}, 16, c); // away, comes back leaning, then upright
    assert.ok(p.at(5.5).steer > 0.3); assert.ok(Math.abs(p.end.steer) < 0.15, 'healed ' + p.end.steer);
  });
  each(`${pose}: glide, arm height is lift, arm tilt banks`, o, (c) => {
    const p = play((t) => { const g = hold(t, 1, 9, 0.7), up = 22 * hold(t, 3, 5) - 25 * hold(t, 5.5, 7.5); return { armL: lerp(REST, up, g), armR: lerp(REST, up, g) }; }, 10.5, c);
    assert.ok(p.at(2.5).glide && Math.abs(p.at(2.5).lift) < 0.3, 'level ' + p.at(2.5).lift);
    assert.ok(p.at(4.5).lift > 0.4, 'climb ' + p.at(4.5).lift); assert.ok(p.at(7).lift < -0.4, 'dive ' + p.at(7).lift);
    assert.ok(!p.end.glide && Math.abs(p.end.lift) < 0.05);
    quiet(p, 'glide', 'flap'); assert.ok(p.end.flap <= 1);
    const b = play((t) => { const g = hold(t, 1, 9, 0.7), k = 22 * hold(t, 3, 5); return { armL: lerp(REST, -k, g), armR: lerp(REST, k, g) }; }, 6, c);
    assert.ok(b.at(4.5).glide && b.at(4.5).steer < -0.4, 'bank left ' + b.at(4.5).steer);
  });
  each(`${pose}: duck`, o, (c, k) => {
    const p = play((t) => c.seated ? { dip: 0.16 * k * hold(t, 1, 2.5, 0.2), crouch: 0.05 * k * hold(t, 1, 2.5, 0.2) } : { crouch: 0.32 * k * hold(t, 1, 2.5, 0.25) }, 4, c);
    assert.ok(p.first('duck') < 1.35, 'at ' + p.first('duck')); assert.ok(p.at(2.1).duck); assert.ok(!p.end.duck);
    quiet(p, 'duck');
  });
  each(`${pose}: hands up confirms after 0.8 s, one arm points`, o, (c) => {
    const p = play((t) => { const a = lerp(REST, 82, hold(t, 1, 3.5, 0.5)); return { armL: a, armR: a }; }, 5, c);
    assert.ok(p.first('handsUp') > 1.7 && p.first('handsUp') < 2.6, 'at ' + p.first('handsUp')); assert.ok(!p.end.handsUp);
    const q = play((t) => ({ armL: lerp(REST, 0, hold(t, 1, 3)), armR: lerp(REST, 0, hold(t, 4, 6)) }), 7, c);
    assert.equal(q.at(2.4).point, -1); assert.equal(q.at(5.4).point, 1); assert.equal(q.end.point, 0); assert.equal(q.end.flap, 0); assert.equal(q.end.jump, 0);
  });
  each(`${pose}: scratching the head or waving one hand is nothing`, o, (c) => {
    quiet(play((t) => ({ armR: lerp(REST, 35, hold(t, 1, 4)), elbowR: 95 * hold(t, 1, 4), dip: 0.02 * hold(t, 1, 4) }), 5, c));
    quiet(play((t) => t > 1 && t < 5 ? { armL: 30, elbowL: 60 + 30 * Math.sin(t * 14) } : {}, 6, c));
  });
  each(`${pose}: losing the player eases to neutral, coming back works`, o, (c) => {
    const p = play((t) => t < 2 ? { lean: 0.4 * ease(t / 0.4) } : t < 6 ? null : {}, 8.5, c);
    assert.ok(p.at(1.9).steer < -0.6); assert.ok(p.at(2.2).steer < -0.5, 'short dropout holds');
    const drop = p.log.filter((e) => e.t > 2 && e.t < 4); for (let i = 1; i < drop.length; i++) assert.ok(Math.abs(drop[i].steer - drop[i - 1].steer) < 0.35, 'no snap');
    assert.ok(!p.at(3).present && Math.abs(p.at(4.5).steer) < 0.05);
    assert.ok(p.end.present && Math.abs(p.end.steer) < 0.15); quiet(p);
  });
}

each('standing: each jump counts once and quickly', STAND, (c, k) => {
  const p = play((t) => { const a = jumpAt(t, 1.5, 0.2 * k + 0.02), b = jumpAt(t, 3, 0.2 * k + 0.02), d = jumpAt(t, 4.2, 0.3 * k); return { rise: a.rise + b.rise + d.rise, crouch: a.crouch + b.crouch + d.crouch, front: 1 }; }, 6, c);
  assert.equal(p.end.jump, 3); assert.equal(p.end.flap, 0);
  const at = p.log.find((e) => e.jump === 1).t; assert.ok(at > 1.5 && at < 1.5 + 0.14 + 1 / c.fps, 'latency ' + (at - 1.5));
});
each('standing: a jump with a big arm swing in front is no flap', STAND, (c, k) => {
  const p = play((t) => { const j = jumpAt(t, 1.5, 0.25 * k, 0.15), a = lerp(REST, 50, hold(t, 1.4, 2, 0.25)); return { ...j, armL: a, armR: a, front: 0.8 }; }, 3.5, c);
  assert.equal(p.end.jump, 1); assert.equal(p.end.flap, 0);
});
each('standing: rising from a crouch, a shrug, or bobbing while flapping is no jump', STAND, (c, k) => {
  quiet(play((t) => ({ crouch: 0.35 * k * hold(t, 1, 3, 0.35) }), 5, c), 'duck');
  quiet(play((t) => ({ shrug: 0.06 * k * hold(t, 1, 1.5, 0.12) }), 3, c));
  quiet(play((t) => t > 1 && t < 5 ? { ...flapArms(t, 1.5), rise: 0.05 * k * Math.max(0, -Math.sin(2 * Math.PI * 1.5 * t)), shrug: 0.02 * k * Math.sin(2 * Math.PI * 1.5 * t) } : {}, 6, c), 'flap', 'glide');
});
each('standing: walking closer and back is nothing', STAND, (c) => {
  const p = play((t) => ({ dist: 3.2 - 1.3 * hold(t, 1, 5, 1.6), rise: 0.015 * Math.abs(Math.sin(t * 6)) }), 8, c);
  quiet(p); assert.ok(p.log.every((e) => Math.abs(e.steer) < 0.35));
});
each('standing: slow drift is absorbed, a side step steers', STAND, (c, k) => {
  const p = play((t) => ({ x: 0.3 * k * ease(t / 50) }), 58, c);
  assert.ok(Math.abs(p.end.steer) < 0.15, 'drift ' + p.end.steer); quiet(p);
  const q = play((t) => ({ x: 0.7 * k * ease((t - 1) / 0.4) }), 2.2, c);
  assert.ok(q.end.steer < -0.5, 'step ' + q.end.steer);
});
each('standing: people passing behind or beside change nothing', STAND, (c) => {
  const p = play(() => ({}), 6, { ...c, extra: (t) => t > 1 && t < 5 ? { x: -2 + t, dist: 4.6, armL: 0, armR: 0 } : null });
  quiet(p); assert.ok(p.log.filter((e) => e.t > 0).every((e) => e.present && Math.abs(e.steer) < 0.2));
});
each('seated: shrug, chair bounce and hands thrown up jump once', SEAT, (c, k) => {
  assert.equal(play((t) => ({ shrug: 0.065 * k * hold(t, 1, 1.45, 0.14) }), 3, c).end.jump, 1, 'shrug');
  assert.equal(play((t) => ({ rise: 0.14 * k * hold(t, 1, 1.35, 0.15) }), 3, c).end.jump, 1, 'bounce');
  const p = play((t) => { const a = lerp(REST, 84, hold(t, 1, 1.7, 0.25)); return { armL: a, armR: a, front: 0.75 }; }, 3.5, c);
  assert.equal(p.end.jump, 1, 'hands'); assert.equal(p.end.flap, 0);
});
each('seated: slow shrug and nodding are no jump', SEAT, (c, k) => {
  quiet(play((t) => ({ shrug: 0.05 * k * hold(t, 1, 5, 1.2), dip: -0.03 * k * Math.sin(t * 5) }), 6, c));
});

for (const [pose, o] of [['standing', STAND], ['seated', SEAT]]) {
  each(`${pose}: a turn held for 20 s keeps steering`, o, (c) => {
    const p = play((t) => ({ lean: 0.35 * ease((t - 0.5) / 0.4) }), 20, c);
    for (let t = 1.5; t < 20; t += 1) assert.ok(p.at(t).steer < -0.45, `at ${t}: ${p.at(t).steer}`);
    quiet(p);
  });
  each(`${pose}: letting the arms drop out of a glide is no wing beat, beating out of a glide is`, o, (c) => {
    for (const r of [0.2, 0.3, 0.45]) {
      const p = play((t) => { const a = lerp(REST, 0, ease((t - 1) / 0.6) * ease((4 - t) / r)); return { armL: a, armR: a }; }, 6, c);
      assert.ok(p.at(3).glide); assert.equal(p.end.flap, 0, `dropped in ${r} s`); assert.equal(p.end.jump, 0);
    }
    const q = play((t) => { const a = t < 3 ? lerp(REST, 0, ease((t - 1) / 0.6)) : t < 5.25 ? 45 * Math.sin(2 * Math.PI * (t - 3) / 0.75) : 0; return { armL: a, armR: a }; }, 7, c);
    assert.ok(Math.abs(q.end.flap - 3) <= 1, 'beats ' + q.end.flap);
  });
}
// Somebody walks through between the camera and the player. While they overlap the detector returns only the
// nearer person (merge 0), or puts the player's skeleton on them (merge 1), or loses the covered arm (merge 2).
each('standing: somebody crossing in front triggers nothing', STAND, (c) => {
  for (const merge of [0, 1, 2]) {
    const passer = (t) => ({ x: (-1.4 + (t - 1) * 1.1) * 0.62, dist: 1.7, armL: -70 + 25 * Math.sin(t * 6), armR: -70 - 25 * Math.sin(t * 6) });
    const over = (t) => t > 1 && t < 4 && Math.abs(passer(t).x / 1.7) < 0.17;
    const p = play((t) => (over(t) ? (merge === 0 ? null : merge === 1 ? passer(t) : { cover: passer(t).x / 1.7 }) : {}), 6, { ...c, extra: (t) => (t > 1 && t < 4 && !(merge === 1 && over(t)) ? passer(t) : null) });
    try { quiet(p); assert.ok(p.end.present); assert.ok(p.log.filter((e) => e.t > 0).every((e) => Math.abs(e.steer) < 0.35), 'steer ' + Math.max(...p.log.filter((e) => e.t > 0).map((e) => Math.abs(e.steer)))); } catch (e) { e.message = `merge ${merge}: ${e.message}`; throw e; }
  }
});
test('too close: calibration waits until the player steps back or accepts it', async () => {
  const near = play((t) => ({ dist: lerp(0.95, 2.8, ease((t - 2) / 1.5)) }), 8, { dist: 0.95 }); await null;
  assert.ok(near.at(1).close, 'told'); assert.ok(!near.end.close); assert.equal(near.calibrated(), true);
  const stay = play(() => ({ dist: 0.95 }), 4, { dist: 0.95 }); await null; assert.equal(stay.calibrated(), null, 'still waiting');
  stay.rec.acceptNear(); let t = 60000; const r = rng(3); for (let i = 0; i < 60; i++) stay.rec.update(body({ dist: 0.95 }, ADULT, { noise: 0.002, r }), t += 33, ASPECT); await null; assert.equal(stay.calibrated(), true);
  assert.ok(!play(() => ({}), 3).any('close')); assert.ok(!play(() => ({}), 3, { seated: true }).any('close'));
});

each('standing: jump, flap, duck and lean at 1.6 m and 3.6 m', STAND, (c, k) => {
  for (const dist of [1.6, 3.6]) {
    assert.equal(play((t) => jumpAt(t, 1.5, 0.2 * k + 0.02), 3, { ...c, dist }).end.jump, 1, 'jump ' + dist);
    const f = play((t) => t > 1 && t < 6 ? flapArms(t - 1, 1.2) : {}, 7, { ...c, dist }); assert.ok(Math.abs(f.end.flap - 6) <= 1, 'flap ' + f.end.flap); assert.equal(f.end.jump, 0);
    assert.ok(play((t) => ({ crouch: 0.32 * k * ease((t - 1) / 0.3) }), 2, { ...c, dist }).end.duck, 'duck ' + dist);
    assert.ok(play((t) => ({ lean: 0.4 * ease((t - 1) / 0.3) }), 2, { ...c, dist }).end.steer < -0.6, 'steer ' + dist);
  }
});

test('calibrate resolves, mirrored camera flips sides, picker keeps its player', async () => {
  const p = play((t) => ({ lean: 0.4 * ease(t / 0.3) }), 1.5, { mirrored: true });
  await null; assert.equal(p.calibrated(), true); assert.ok(p.end.steer > 0.6); assert.equal(play(() => ({ armL: 0 }), 1, { mirrored: true }).end.point, 1);
  const pick = createPicker(), o = { seated: false, noise: 0, r: rng(1) };
  const two = new Float32Array(264); two.set(body({ dist: 5, x: 1 }, ADULT, o)); two.set(body({}, ADULT, o), 132);
  assert.equal(pick(two, 0, ASPECT), 1); assert.equal(pick(new Float32Array(0), 10, ASPECT), -1);
  // A big person steps in beside a child and stays: nothing changes. Only when the child has been gone for three seconds does the other one play.
  const duo = (a, b) => { const f = new Float32Array(b ? 264 : 132); f.set(body(a, ADULT, o)); if (b) f.set(body(b, ADULT, o), 132); return f; }, keep = createPicker(), small = { dist: 4 }, big = { dist: 2.2, x: 0.9 };
  assert.equal(keep(duo(small), 0, ASPECT), 0); for (let t = 50; t < 8000; t += 50) assert.equal(keep(duo(small, big), t, ASPECT), 0, 'at ' + t);
  assert.equal(keep(duo(big), 8000, ASPECT), -1); let took = 0; for (let t = 8050; t < 13000 && !took; t += 50) if (keep(duo(big), t, ASPECT) === 0) took = t; assert.ok(took > 10800 && took < 11300, 'took over at ' + took);
  // While the stance is recorded, raised hands claim the ride.
  const claim = createPicker(); assert.equal(claim(duo({}, { x: 1.1 }), 0, ASPECT, true), 0); assert.equal(claim(duo({}, { x: 1.1, armL: 85, armR: 85 }), 50, ASPECT, true), 1);
});

test('hands together set off the skill once; other moves do not', () => {
  // Elbows down, forearms turned in until the hands meet in front of the chest.
  const press = (a, b) => (t) => { const k = hold(t, a, b, 0.25), bend = -125 * k; return { elbowL: bend, elbowR: bend }; };
  for (const o of [{}, { who: CHILD }, { seated: true }]) { const p = play(press(0.5, 1.8), 3, o); assert.equal(p.end.clasp, 1, JSON.stringify(o) + ' ' + p.end.clasp); assert.equal(p.end.flap, 0); assert.equal(p.end.jump, 0); }
  const twice = play((t) => (t < 2 ? press(0.3, 1.2)(t) : press(2.3, 3.2)(t)), 4); assert.equal(twice.end.clasp, 2);
  const beat = (t) => { const a = 40 + 50 * Math.sin(t * 7); return { armL: a, armR: a }; };
  for (const f of [() => ({}), beat, () => ({ armL: 0, armR: 0 }), (t) => ({ lean: 0.4 * Math.sin(t * 2) }), (t) => ({ crouch: 0.35 * hold(t, 1, 2) }), () => ({ armL: 85, armR: 85 })]) assert.equal(play(f, 4).end.clasp, 0, String(f));
});

test('keyboard drives the same input object', () => {
  const on = {}; globalThis.requestAnimationFrame ??= () => 1; globalThis.cancelAnimationFrame ??= () => {};
  const kb = createKeyboard({ addEventListener: (k, f) => { on[k] = f; }, removeEventListener: () => {} });
  kb.start();
  const key = (type, code) => on[type]({ code });
  key('keydown', 'KeyA'); key('keydown', 'Space'); key('keydown', 'Space'); for (let i = 0; i < 30; i++) kb.update(1 / 60);
  assert.ok(kb.input.steer < -0.9); assert.equal(kb.input.jump, 1); assert.equal(kb.input.flap, 1);
  key('keydown', 'KeyE'); key('keydown', 'KeyE'); assert.equal(kb.input.clasp, 1);
  key('keydown', 'ShiftLeft'); key('keydown', 'KeyG'); key('keydown', 'Enter'); kb.update(0.02);
  assert.ok(kb.input.duck && kb.input.glide && kb.input.handsUp);
  on.blur(); kb.update(0.02); assert.ok(!kb.input.duck && !kb.input.glide);
  kb.stop(); assert.equal(kb.input.steer, 0); assert.equal(kb.input.present, false);
});
