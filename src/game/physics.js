// Pure player physics in leg space: s = distance along the leg, u = lateral offset, y = absolute height.
// No three imports: test/game.test.js runs this in node.
export const RUN_SPEED = 14.5, RUN_SPEED_END = 18, FLY_SPEED = 22, FLY_MIN = 16.5, FLY_MAX = 36;
export const SWIM = 0.74; // under water, as a share of the speed in the air
export const SLIDE_SPEED = 31; // down an ice slide
// Speed at a gallop, s metres into a leg. env.quick: some animals are faster.
export const pace = (env, s) => lerp(RUN_SPEED, RUN_SPEED_END, clamp(s / 700, 0, 1)) + 1.6 * clamp((s - 700) / 1100, 0, 1) + (env.quick ?? 0);
export const JUMP_V = 10.4, GRAVITY = 21.5;
export const JUMP_BUFFER = 0.28, COYOTE = 0.14, GRACE = 0.17, MERCY = 1.5, DUCK_HOLD = 0.35;
const STAND = 12;   // metres between a wall that holds and the rider it has thrown back
export const FLOAT = 2;     // a jump up to this many seconds early is still carried over the obstacle
const REST = 2;     // resting height above the lowest flight level
const EDGE = 0.9;   // keep the body this far inside the corridor

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const sectionAt = (sections, s) => sections.find((x) => s < x.to) ?? sections.at(-1);

export function createPlayer() {
  return {
    s: 0, u: 0, y: 0, vu: 0, vy: 0, speed: 12, mode: 'fly', grounded: false, ground: 0,
    bank: 0, pitch: 0, steer: 0, duck: 0, ducking: false, duckHold: 0,
    jumpBuf: 0, coyote: 0, air: 0, floatTo: -1, boost: 0, flapV: 0, flapAge: 9, launch: 0,
    mercy: 0, stagger: 0, rush: 0, pull: 0, pending: 0, pendingBox: null, squash: 0, slide: 0, slope: 0, inUpdraft: 0, phase: 0, wall: null, go: 1,
  };
}

// Put the player at the start of a leg (or anywhere: warp). Run sections begin with a short glide down to a landing.
export function place(p, env, s) {
  const c = env.corridor(s);
  Object.assign(p, createPlayer(), { s, mode: sectionAt(env.sections, s).mode });
  p.ground = env.groundY(env.cx(s), -s);
  if (p.mode === 'run') { p.y = p.ground + (s < 5 ? 5 : 0); p.vy = s < 5 ? -1 : 0; p.speed = pace(env, 0); p.grounded = s >= 5; } else { p.y = lerp(c.minY + 1.3, c.maxY - 1.8, env.cruise ?? 0.45); p.speed = FLY_SPEED; }
}

// inp: { steer, lift, jump, flap (edges, booleans), power (0..1, strength of the wing beat), duck, glide }. aim: next row's fair line { u, y, ds, w, over } or null. ev(type, value) receives events.
export function step(p, inp, env, dt, aim, assist, ev) {
  const cor = env.corridor(p.s), sec = sectionAt(env.sections, p.s);
  const a = Math.abs(inp.steer), steer = a < 0.07 ? 0 : Math.sign(inp.steer) * Math.pow((a - 0.07) / 0.93, 1.25);
  p.steer += (steer - p.steer) * damp(14, dt);
  p.mercy = Math.max(0, p.mercy - dt); p.stagger = Math.max(0, p.stagger - dt); p.boost = Math.max(0, p.boost - dt);
  p.squash += (0 - p.squash) * damp(7, dt); p.flapAge += dt;

  // --- lateral: lean sets a sideways speed, with inertia. Never leaves the corridor.
  const fly = p.mode === 'fly', ice = !fly && !!env.slides?.some((q) => p.s > q.s0 && p.s < q.s1), side = fly ? 14.5 : 9;
  p.slide += ((ice && p.grounded ? 1 : 0) - p.slide) * damp(ice ? 5 : 2.5, dt); // 0 gallop .. 1 sliding on its belly and claws: fast, and it drifts
  let want = p.steer * side;
  if (aim && assist > 0 && aim.ds > 2 && aim.ds < p.speed * 2.2) {
    // Aim assist: full (endless ride) works unless the player clearly steers the other way, less (adventure) only helps a player who already steers.
    const miss = aim.u - (p.u + p.vu * 0.25), t = aim.ds / p.speed;
    if (Math.abs(miss) > aim.w * 0.6 && p.steer * miss > (assist < 1 ? 0.04 : -0.25)) want += clamp(miss / Math.max(0.5, t), -1, 1) * assist * (fly ? 6 : 4);
  }
  const lim = Math.max(1, cor.half - EDGE);
  want = clamp(want, (-lim - p.u) * 3, (lim - p.u) * 3);
  p.vu += (want - p.vu) * damp(fly ? 3.6 : lerp(6.5, 2.6, p.slide), dt);
  p.u = clamp(p.u + p.vu * dt, -cor.half, cor.half);

  // --- duck, with hold so that a flickering pose still counts
  p.duckHold = inp.duck ? DUCK_HOLD : Math.max(0, p.duckHold - dt);
  p.ducking = p.duckHold > 0;
  p.duck += ((p.ducking ? 1 : 0) - p.duck) * damp(13, dt);

  p.jumpBuf = inp.jump ? JUMP_BUFFER : Math.max(0, p.jumpBuf - dt);
  p.ground = env.groundY(env.cx(p.s) + p.u, -p.s);

  if (!fly) {
    const target = (ice ? SLIDE_SPEED + p.duck * 4 : pace(env, p.s)) * (p.stagger > 0 ? 0.55 : 1) + (p.boost > 0 ? 4 : 0) + p.rush;
    p.speed += (target - p.speed) * damp(p.stagger > 0 ? 6 : p.rush ? 5 : ice ? 1.9 : 1.4, dt);
    p.slope += (Math.atan((env.groundY(env.cx(p.s + 6) + p.u, -p.s - 6) - p.ground) / 6) * p.slide - p.slope) * damp(5, dt);
    p.coyote = p.grounded ? COYOTE : Math.max(0, p.coyote - dt);
    // A wing beat works as a jump too: children mix them up.
    if ((p.jumpBuf > 0 || inp.flap) && p.coyote > 0) {
      p.vy = JUMP_V; p.grounded = false; p.coyote = 0; p.jumpBuf = 0; p.air = 0; p.squash = -0.6;
      p.floatTo = aim && aim.over && aim.ds < p.speed * FLOAT ? p.s + aim.ds + aim.over : -1;
      ev?.('jump');
    }
    if (p.grounded) {
      const dy = p.ground - p.y;
      p.vy = dy / Math.max(dt, 1e-3);
      p.y = dy < -0.6 - p.slide ? p.y : p.ground;
      if (dy < -0.6 - p.slide) { p.grounded = false; p.vy = 0; } // ran off a lip
    } else {
      p.air += dt;
      // Opens the wings to float over the obstacle when the jump came early.
      const floating = p.floatTo > p.s && p.vy < 0 && p.air < FLOAT + 0.6 && p.y - p.ground < 2.3;
      p.vy = floating ? Math.max(p.vy - GRAVITY * 0.1 * dt, -0.35) : p.vy - GRAVITY * (Math.abs(p.vy) < 2 ? 0.75 : 1) * dt;
      p.y += p.vy * dt;
      if (p.y <= p.ground) {
        const v = -p.vy; p.y = p.ground; p.grounded = true; p.floatTo = -1; p.vy = 0; p.squash = clamp(v / 11, 0.25, 1);
        ev?.('land', p.squash);
      }
    }
    // Take-off: the player's own flap/jump in the last metres is "perfect", otherwise the mount launches by itself.
    const edge = sec.to < env.length ? sec.to - p.s : Infinity;
    if (edge < p.speed * 0.9 && (inp.flap || inp.jump)) p.launch = 1;
    if (edge <= 0.5) {
      const own = p.launch === 1;
      p.mode = 'fly'; p.grounded = false; p.vy = own ? 8 : 3.5; p.flapV = own ? 3 : 0; p.speed += own ? 5 : 2; p.boost = own ? 1.6 : 0.4; p.launch = 0; p.flapAge = own ? 0 : 9; p.air = 0;
      ev?.('takeoff', own);
    }
  } else {
    p.air += dt;
    // Look a second ahead so that a rising floor or a lowering roof is met with a smooth curve.
    const c2 = env.corridor(Math.min(env.length, p.s + p.speed * 0.9));
    const floor = Math.max(cor.minY, c2.minY) + 1.3, ceil = Math.max(floor + 1.5, Math.min(cor.maxY, c2.maxY) - 1.8);
    // Without a gesture the mount sinks slowly, but it does not go to the very floor by itself: one beat must be enough to clear what lies there.
    let vy = (inp.lift > 0 ? inp.lift * 7.5 : inp.lift * 11) - (inp.glide || inp.lift > 0.1 ? 0.1 : 0.55 * smooth(floor + REST - 0.6, floor + REST + 0.6, p.y));
    if (inp.duck) vy = Math.min(vy, -8); // ducking in the air tucks the wings
    if (aim && assist > 0 && aim.y != null && aim.ds > 2 && aim.ds < p.speed * 2.2) {
      const miss = aim.y - p.y;
      if (Math.abs(miss) > aim.h * 0.6 && (inp.lift * miss > (assist < 1 ? 0.04 : -0.2) || (miss > 0 && p.flapAge < 1.1))) vy += clamp(miss / Math.max(0.5, aim.ds / p.speed), -1, 1) * assist * 4;
    }
    if (p.inUpdraft) vy = Math.max(vy, 0) + 7;
    if (inp.flap && p.flapAge > 0.18) { p.flapV = Math.min(p.flapV + 2.6 + 2.2 * (inp.power ?? 0.4), 6); p.speed += 1.1; p.flapAge = 0; ev?.('flap'); }
    p.flapV *= Math.exp(-1.9 * dt);
    vy = clamp(vy + p.flapV, (floor - p.y) * 1.7, (ceil - p.y) * 1.7);
    p.vy += (vy - p.vy) * damp(p.launch || p.air < 1.2 ? 2 : 3.4, dt);
    p.y += p.vy * dt;
    if (p.y < cor.minY + 0.5) { p.y = cor.minY + 0.5; p.vy = Math.max(p.vy, 0); }
    if (p.y > cor.maxY) p.y += (cor.maxY - p.y) * damp(3, dt);
    // Energy: height becomes speed and back, pulled to cruise by drag. No stall.
    const cruise = FLY_SPEED * (env.swim ? SWIM : 1) + (p.boost > 0 ? 8 : 0) + (inp.glide ? 1.5 : 0) + p.rush;
    p.speed += (-p.vy * 0.42 + (cruise - p.speed) * (p.rush ? 4 : p.boost > 0 ? 1.6 : 0.42)) * dt;
    if (p.stagger > 0) p.speed += (15 - p.speed) * damp(4, dt);
    p.speed = clamp(p.speed, p.stagger > 0 ? 12 : FLY_MIN * (env.swim ? SWIM : 1), FLY_MAX + p.rush);
  }
  // A wall that nobody has rammed holds: the mount is thrown back and stands in front of it. Told to ram, it takes a run-up.
  if (p.wall && (p.wall.ready || p.wall.done)) p.wall = null;
  p.go += ((p.wall ? 0 : 1) - p.go) * damp(p.wall ? 9 : 2, dt); if (!p.wall && p.go > 0.98) p.go = 1;
  if (p.go < 1) p.speed = Math.min(p.speed, Math.max(1, p.go * (fly ? FLY_SPEED * (env.swim ? SWIM : 1) : pace(env, p.s))));
  p.s += p.wall ? (p.wall.s0 - STAND - p.s) * damp(4.5, dt) : p.speed * dt;
  // Attitude for camera and mount.
  p.bank += (clamp(-p.vu / side, -1, 1) * (fly ? 0.75 : 0.26) - p.bank) * damp(fly ? 4 : 6, dt);
  p.pitch += ((fly ? Math.atan2(p.vy, Math.max(p.speed, 12)) : p.grounded ? 0 : p.vy * 0.018) - p.pitch) * damp(4.5, dt);
}

// Player volume: smaller than the visible body (generous). p.tall: the rider sits this much higher, see mounts.js.
export const BODY = { run: { w: 0.65, l: 0.9, lo: 0.35, hi: 2.35, duckHi: 1.35 }, fly: { w: 1.1, l: 1.2, lo: -0.6, hi: 0.9 } };
export function overlaps(p, b, m = 0) {
  const f = p.mode === 'fly', v = f ? BODY.fly : BODY.run, hi = f ? v.hi : (p.ducking ? v.duckHi : v.hi) + (p.tall ?? 0);
  return p.s + v.l + m > b.s0 && p.s - v.l - m < b.s1 && p.u + v.w + m > b.u0 && p.u - v.w - m < b.u1 && p.y + hi + m > b.y0 && p.y + v.lo - m < b.y1;
}

// Test the player against the obstacles around s. Returns 'hit' | 'near' | 'ram' (a wall that gave way) | 'block' (one that holds, while nothing can hurt the rider) | null and sets p.hitKind, and p.hitBy (the obstacle) when it is touched. rows are sorted by s.
export function collide(p, obstacles, dt, from = 0) {
  let res = null;
  for (let i = from; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.s0 > p.s + 14) break;
    if (o.done) continue;
    if (o.kind === 'barrier' && o.ready) { if (p.s + 2.6 > o.s0) { o.done = true; p.hitKind = o.kind; p.hitBy = o; return 'ram'; } continue; }
    let touching = false;
    for (const b0 of o.boxes) {
      const b = o.move ? o.move(b0, o.s - p.s, tmp) : b0;
      if (overlaps(p, b)) touching = true;
      else if (!o.near && overlaps(p, b, 1.3)) o.near = true;
    }
    if (o.step) { if (p.s > o.s1 + 1.5) o.done = true; continue; } // a giant walks over it
    if (o.kind === 'barrier') { if (touching && p.wall !== o) { p.wall = p.hitBy = o; p.hitKind = o.kind; p.hitU = p.u; return p.mercy > 0 ? 'block' : 'hit'; } continue; }
    if (touching && p.mercy <= 0) {
      // Late jump / duck still counts for a moment: pose input is ~100 ms behind the body.
      o.touch = (o.touch || 0) + dt;
      if (!o.late || p.mode === 'fly' || o.touch > GRACE) { o.done = true; p.hitKind = o.kind; p.hitBy = o; p.hitU = (o.boxes[0].u0 + o.boxes[0].u1) / 2; return 'hit'; }
    }
    if (p.s > o.s1 + 1.5) { o.done = true; if (o.near && !o.late && p.mercy <= 0) { p.hitKind = o.kind; res = 'near'; } }
  }
  return res;
}
const tmp = { u0: 0, u1: 0, y0: 0, y1: 0, s0: 0, s1: 0 };

export function hit(p, soft = false) { // soft: a nudge, for exploring
  p.mercy = MERCY; p.stagger = soft ? 0.25 : 0.55; p.boost = 0; p.squash = 0.8;
  p.vu = clamp((p.u - p.hitU) * 4, -6, 6);
  if (p.mode === 'fly') p.vy = Math.max(p.vy, 2);
}
