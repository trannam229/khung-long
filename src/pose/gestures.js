// Pure gesture recogniser: 33 pose landmarks per frame in, game input out. No DOM, tested in node.
//
// Units: every length is divided by U, the player's shoulder width in the image, so thresholds hold for
// any camera distance and body size. Heights are positive upward. Sides are taken from image position and
// never from MediaPipe's left/right labels: in a raw (unmirrored) camera image the player's left is at
// image right. setMirrored(true) is for cameras that already deliver a flipped picture.

const NOSE = 0, L_SH = 11, R_SH = 12, L_EL = 13, R_EL = 14, L_WR = 15, R_WR = 16, L_HIP = 23, R_HIP = 24;
const HIST = 64; // ring buffer length, > 1 s at 60 fps
const clamp = (v, lo = -1, hi = 1) => v < lo ? lo : v > hi ? hi : v;
const approach = (v, target, dt, tau) => v + (target - v) * (1 - Math.exp(-dt / tau));
const deadzone = (v, d) => Math.abs(v) <= d ? 0 : (v - Math.sign(v) * d) / (1 - d);

export const createInput = () => ({
  present: false, confidence: 0, steer: 0, lift: 0, jump: 0, duck: false,
  flap: 0, flapPower: 0, glide: false, point: 0, handsUp: false,
  clasp: 0, // counts: both hands brought together in front of the chest
  close: false, // too near the camera: spread hands would leave the picture
});

// Counters stay: consumers compare them with the last value they saw.
export function neutralise(input) {
  input.present = input.duck = input.glide = input.handsUp = input.close = false;
  input.confidence = input.steer = input.lift = input.flapPower = input.point = 0;
}

// people: flat array n * 33 * [x, y, z, visibility]. Follows one person for as long as that person is seen: a parent beside
// a child never takes over. After three seconds without the player somebody else may step in. `choosing` (while the stance is
// being recorded): both hands above the head, or else the place nearest the middle of the picture, decides who plays.
export function createPicker() {
  let x = 0, y = 0, size = 0, seen = -1e9;       // the player
  let nx = 0, ny = 0, nSince = 0, nSeen = -1e9;  // a newcomer and since when that person stands there
  return function pick(people, t, aspect, choosing = false) {
    const n = people.length / 132;
    let best = -1, bestSize = 0, bestV = Infinity, same = -1, sameD = Infinity, sameSize = 0, sameV = Infinity;
    let bx = 0, by = 0, sx = 0, sy = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 132, a = o + L_SH * 4, b = o + R_SH * 4, h = o + L_HIP * 4, k = o + R_HIP * 4;
      const cx = (people[a] + people[b]) / 2 * aspect, cy = (people[a + 1] + people[b + 1]) / 2;
      const hx = (people[h] + people[k]) / 2 * aspect, hy = (people[h + 1] + people[k + 1]) / 2;
      const s = Math.max(Math.hypot((people[a] - people[b]) * aspect, people[a + 1] - people[b + 1]), 0.7 * Math.hypot(cx - hx, cy - hy));
      const nose = people[o + NOSE * 4 + 1], up = people[o + L_WR * 4 + 1] < nose && people[o + R_WR * 4 + 1] < nose && Math.min(people[o + L_WR * 4 + 3], people[o + R_WR * 4 + 3]) > 0.4;
      const v = (up ? -9 : 0) + Math.abs(cx / aspect - 0.5) + (s < 0.06 ? 1 : 0); // smaller = more likely the player; a tiny figure is somebody in the background
      if (v < bestV) { best = i; bestV = v; bestSize = s; bx = cx; by = cy; }
      // Nobody grows by a third between two frames: that is somebody else in front of the player.
      const d = Math.hypot(cx - x, cy - y);
      if (d < sameD && d < 1.1 * size && s > 0.55 * size && s < 1.35 * size) { same = i; sameD = d; sameSize = s; sameV = v; sx = cx; sy = cy; }
    }
    if (best < 0) return -1;
    const known = t - seen < 20000 && !(choosing && best !== same && bestV < sameV - 0.12);
    if (known && same < 0) {
      if (t - nSeen > 300 || Math.hypot(bx - nx, by - ny) > 0.4 * bestSize) { nx = bx; ny = by; nSince = t; }
      nSeen = t;
    } else nSeen = -1e9;
    if (known && same >= 0) { x = sx; y = sy; size += (sameSize - size) * 0.2; seen = t; return same; }
    if (known && t - nSince <= 3000) return -1; // wait for the player to come back
    x = bx; y = by; size = bestSize; seen = t; nSeen = -1e9;
    return best;
  };
}

export function createRecognizer({ seated = false, mirrored = false } = {}) {
  const input = createInput();
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  const speed = new Float32Array(33 * 3); // one-euro derivative state

  // Neutral stance, image units (y down) except where noted.
  const base = { x: 0, y: 0, hip: 0, lean: 0, tilt: 0, gap: 0, U: 0 };
  let ready = false;       // a neutral stance is known
  let cal = null;          // running calibration { n, sums..., t0, still, hold, resolve[] }
  let progress = 0;

  let tLast = 0, tSeen = -1e9, seenFrames = 0, lostLong = true;
  let U = 0, uFast = 0, uSlow = 0, uAtGlide = 0, hipW = 0;
  let steerRaw = 0, liftRaw = 0;
  let airborne = false, tJump = -1e9, tLand = -1e9;
  let duckSince = 0, duckHeld = 0;
  let tFlap = -1e9, flapArmed = true, troughA = 0, troughB = 0;
  let glideSince = 0, pointSide = 0, pointSince = 0, upSince = 0, upLost = 0, pulseArmed = false, tLowHands = -1e9;
  let quietSince = 0, frozenSince = 0, frozenX = 0;
  let tGlide = -1e9, tGlitch = -1e9, rawX = 0, rawY = 0, rawW = 0, nearSince = 0, farSince = 0, nearOk = false, hipDx = 0, hipDy = 0, woundUp = true;
  let claspSince = 0, claspArmed = true;
  let hipsKnown = false;   // the neutral stance includes the hips

  // History ring: time, shoulder y / U, nose y / U, height and spread of both hands.
  const H = { t: new Float64Array(HIST), s: new Float32Array(HIST), n: new Float32Array(HIST), a: new Float32Array(HIST), b: new Float32Array(HIST), w: new Float32Array(HIST) };
  let head = 0, count = 0;
  const at = (k) => (head - 1 - k + HIST * 2) % HIST; // k frames ago
  // Upward speed (U/s) of a channel over about `ms`. sign: +1 for heights, -1 for image y.
  const rate = (ch, ms, sign) => {
    if (count < 2) return 0;
    let k = 1;
    while (k < count - 1 && H.t[at(0)] - H.t[at(k)] < ms) k++;
    const dt = (H.t[at(0)] - H.t[at(k)]) / 1000;
    return dt > 0 ? sign * (ch[at(0)] - ch[at(k)]) / dt : 0;
  };

  const handA = { h: 0, x: 0, ok: false, from: 0 }, handB = { h: 0, x: 0, ok: false, from: 0 }; // A = image left, B = image right
  function readHand(hand, past, sh, el, wr, sx, sy, aspect) {
    const was = hand.h, from = hand.from;
    const S = landmarks[sh], E = landmarks[el], W = landmarks[wr];
    let x, y;
    if (W.visibility >= 0.4) { x = W.x; y = W.y; hand.from = 1; }
    else if (E.visibility >= 0.4) { x = S.x + (E.x - S.x) * 1.9; y = S.y + (E.y - S.y) * 1.9; hand.from = 2; } // hand out of frame or blurred
    else { hand.ok = false; hand.h = -1.4; hand.x = 0.6; hand.from = 0; }
    if (hand.from) { hand.ok = true; hand.h = (sy - y) / U; hand.x = Math.abs(x * aspect - sx) / U; }
    // An arm that gets covered or leaves the picture changes how it is measured. That step is not a movement.
    if (hand.from !== from) for (let k = 0; k < HIST; k++) past[k] += hand.h - was;
  }

  function smooth(raw, o, dt, aspect, reset) {
    // One-euro filter. Speeds are measured in body units so near and far players get the same feel.
    const unit = U || 0.15;
    const kd = 1 - Math.exp(-dt * 2 * Math.PI * 4);
    for (let i = 0; i < 33; i++) {
      const p = landmarks[i];
      for (let c = 0; c < 3; c++) {
        const v = raw[o + i * 4 + c], key = c === 0 ? 'x' : c === 1 ? 'y' : 'z', j = i * 3 + c;
        if (reset) { p[key] = v; speed[j] = 0; continue; }
        const perUnit = (c === 1 ? 1 : aspect) / unit;
        speed[j] += ((v - p[key]) * perUnit / dt - speed[j]) * kd;
        const cut = 1.6 + 4 * Math.abs(speed[j]);
        p[key] += (v - p[key]) * (1 - Math.exp(-dt * 2 * Math.PI * cut));
      }
      p.visibility = raw[o + i * 4 + 3];
    }
  }

  const aSide = (a, b) => (a.x < b.x ? b.y - a.y : a.y - b.y); // > 0 when the image-right shoulder is lower

  function calibrate() {
    progress = 0;
    return new Promise((resolve) => {
      cal?.resolve.forEach((r) => r(false)); // a newer request replaces the old one
      cal = newCal(1000, [resolve]);
    });
  }
  function newCal(hold, resolve = []) { return { hold, resolve, n: 0, x: 0, y: 0, hip: 0, lean: 0, tilt: 0, gap: 0, U: 0, still: 0, moved: 0, t0: 0 }; }
  function stepCalibration(t, x, y, hip, lean, tilt, gap, u, still) {
    cal.t0 ||= t;
    if (cal.hold >= 1000 && input.close && !nearOk) { cal = newCal(cal.hold, cal.resolve); progress = 0; uSlow = uFast; return; } // wait until the player steps back or says it is fine
    const giveUp = cal.hold >= 1000 && t - cal.t0 > 12000; // fidgety child: use what we have
    if (still) cal.moved = 0; else cal.moved ||= t;
    if (cal.moved && t - cal.moved > 130 && !giveUp) { cal.n = 0; cal.x = cal.y = cal.hip = cal.lean = cal.tilt = cal.gap = cal.U = 0; cal.still = 0; progress = 0; return; }
    cal.still ||= t;
    cal.n++; cal.x += x; cal.y += y; cal.hip += hip; cal.lean += lean; cal.tilt += tilt; cal.gap += gap; cal.U += u;
    progress = clamp((t - cal.still) / cal.hold, 0, 1);
    if (!(giveUp || (progress >= 1 && cal.n >= 5))) return;
    const n = cal.n;
    base.x = cal.x / n; base.y = cal.y / n; base.hip = cal.hip / n; base.lean = cal.lean / n; base.tilt = cal.tilt / n; base.gap = cal.gap / n; base.U = cal.U / n;
    U = uFast = uSlow = base.U;
    hipsKnown = hipW > 0.5; ready = true; progress = 1; count = 0; airborne = false;
    const done = cal.resolve;
    cal = null;
    done.forEach((r) => r(true));
  }

  function fadeOut(t, dt) {
    if (t - tSeen < 350) return; // short dropout: hold the last input
    input.present = input.duck = input.glide = input.handsUp = input.close = false;
    input.point = 0; nearSince = 0; input.confidence = 0;
    steerRaw = liftRaw = 0;
    input.steer = approach(input.steer, 0, dt, 0.25); if (Math.abs(input.steer) < 0.01) input.steer = 0;
    input.lift = approach(input.lift, 0, dt, 0.25); if (Math.abs(input.lift) < 0.01) input.lift = 0;
    input.flapPower = approach(input.flapPower, 0, dt, 0.35);
    seenFrames = 0; count = 0; upSince = glideSince = duckSince = pointSince = 0; airborne = false; flapArmed = false;
    if (t - tSeen > 1500) lostLong = true;
  }

  // raw: 33 * 4 floats at offset o, or null when nobody was found. t in ms. aspect = width / height.
  function update(raw, t, aspect = 4 / 3, o = 0) {
    const gapMs = t - tLast;
    const dt = clamp(gapMs / 1000, 0.001, 0.25);
    tLast = t;
    let conf = 0, glitch = false;
    if (raw) {
      const v = (i) => raw[o + i * 4 + 3];
      conf = (v(NOSE) + v(L_SH) + v(R_SH)) / 3;
      const w = Math.hypot((raw[o + L_SH * 4] - raw[o + R_SH * 4]) * aspect, raw[o + L_SH * 4 + 1] - raw[o + R_SH * 4 + 1]);
      if (conf < (input.present ? 0.4 : 0.55) || w < 0.02) raw = null;
      else {
        // The skeleton jumped to another place or size: somebody crossed the picture. Nothing seen now is a gesture.
        const x = (raw[o + L_SH * 4] + raw[o + R_SH * 4]) / 2 * aspect, y = (raw[o + L_SH * 4 + 1] + raw[o + R_SH * 4 + 1]) / 2;
        glitch = input.present && gapMs < 200 && rawW > 0 && Math.hypot(x - rawX, y - rawY) > (0.45 + 0.009 * gapMs) * Math.max(rawW, 0.6 * U);
        rawX = x; rawY = y; rawW = w;
      }
    }
    if (!raw) { fadeOut(t, dt); return input; }

    if (glitch) { tGlitch = t; count = 0; }
    smooth(raw, o, dt, aspect, glitch || t - tSeen > 350);
    tSeen = t;
    input.confidence = conf;
    if (++seenFrames >= 3) input.present = true;
    if (lostLong) { lostLong = false; if (!cal) { ready = false; cal = newCal(400); } } // new or returning player: quick silent calibration
    if (cal && !ready && cal.hold < 1000 && t - (cal.t0 || t) > 3000) cal.hold = 0;

    // --- body frame ---
    const a = landmarks[L_SH], b = landmarks[R_SH], ha = landmarks[L_HIP], hb = landmarks[R_HIP], nose = landmarks[NOSE];
    const sx = (a.x + b.x) / 2 * aspect, sy = (a.y + b.y) / 2;
    let hx = (ha.x + hb.x) / 2 * aspect, hy = (ha.y + hb.y) / 2;
    const sw = Math.hypot((a.x - b.x) * aspect, a.y - b.y);
    const hipsSeen = Math.min(ha.visibility, hb.visibility) > 0.6 && Math.max(ha.y, hb.y) < 0.99;
    if (hipsSeen) { hipDx = hx - sx; hipDy = hy - sy; } else { hx = sx + hipDx; hy = sy + hipDy; } // covered for a moment: carry them along with the shoulders
    const torso = Math.hypot(sx - hx, sy - hy);
    hipW = approach(hipW, hipsSeen ? 1 : 0, dt, 0.2);
    const hips = hipW > 0.5 && (hipsKnown || !!cal);
    // The torso keeps the scale when the player turns sideways and the shoulders look narrow.
    const u = Math.max(sw, hips ? 0.62 * torso : 0);
    if (!U) U = uFast = uSlow = u;
    uFast = approach(uFast, u, dt, 0.25);
    uSlow = approach(uSlow, u, dt, 0.9);
    const walking = !seated && !input.glide && Math.abs(uFast / uSlow - 1) > 0.05; // toward or away from the camera
    if (!input.glide) U = approach(U, u, dt, walking ? 0.25 : 1.2);
    const lean = hips ? Math.atan2(sx - hx, hy - sy) : base.lean;
    const gap = (sy - nose.y) / U;
    const noseOk = nose.visibility > 0.5;
    const tilt = Math.atan2(aSide(a, b), Math.abs(a.x - b.x) * aspect); // shoulder line, same sign as lean

    // --- too near: a full wing span is about 4 shoulder widths ---
    const reach = 2.1 * U + Math.abs(sx - aspect / 2);
    if (reach > aspect / 2 * (input.close ? 0.97 : 1.02)) { farSince = 0; nearSince ||= t; if (t - nearSince > (cal ? 250 : 2500)) input.close = true; }
    else { nearSince = 0; farSince ||= t; if (t - farSince > 300) input.close = false; }

    const aLeft = a.x < b.x; // image-left shoulder
    readHand(handA, H.a, aLeft ? L_SH : R_SH, aLeft ? L_EL : R_EL, aLeft ? L_WR : R_WR, sx, sy, aspect);
    readHand(handB, H.b, aLeft ? R_SH : L_SH, aLeft ? R_EL : L_EL, aLeft ? R_WR : L_WR, sx, sy, aspect);
    const mean = (handA.h + handB.h) / 2, both = handA.ok && handB.ok;
    const spread = (handA.x + handB.x) / 2, spreadMin = Math.min(handA.x, handB.x);

    H.t[head] = t; H.s[head] = sy / U; H.n[head] = nose.y / U; 
    H.a[head] = handA.h; H.b[head] = handB.h; H.w[head] = spread;
    head = (head + 1) % HIST; count = Math.min(count + 1, HIST);
    const vS = rate(H.s, 80, -1), vN = rate(H.n, 80, -1);
    const vA = rate(H.a, 80, 1), vB = rate(H.b, 80, 1), vHands = (vA + vB) / 2;
    const vSlow = rate(H.s, 350, -1);

    // --- hands held up: works before calibration too, it starts the game ---
    const up = both && handA.h > gap + 0.1 && handB.h > gap + 0.1;
    if (up) { upSince ||= t; upLost = 0; } else { upLost ||= t; if (t - upLost > 150) upSince = 0; }
    input.handsUp = upSince > 0 && t - upSince >= 800;

    // --- both hands together in front of the body: the skill. Hands that hang down or are held up do not count, nor hands that only pass each other. ---
    const lw = landmarks[L_WR], rw = landmarks[R_WR], apart = Math.min(lw.visibility, rw.visibility) < 0.3 ? 9 : Math.hypot((lw.x - rw.x) * aspect, lw.y - rw.y) / U;
    if (apart > 0.95 && apart < 9) claspArmed = true;
    if (claspArmed && apart < 0.55 && mean > -1.15 && mean < 0.45 && Math.abs(vHands) < 2.6) { claspSince ||= t; if (t - claspSince >= 120) { claspArmed = false; input.clasp++; } } else claspSince = 0;

    // --- one arm held out ---
    const outA = handA.ok && Math.abs(handA.h) < 0.65 && handA.x > 1.35, outB = handB.ok && Math.abs(handB.h) < 0.65 && handB.x > 1.35;
    const restA = handA.h < -0.9 || handA.x < 0.95, restB = handB.h < -0.9 || handB.x < 0.95;
    let side = outA && restB && handA.h > handB.h ? 1 : outB && restA && handB.h > handA.h ? -1 : 0;
    if (mirrored) side = -side;
    if (side !== pointSide) { pointSide = side; pointSince = t; }
    input.point = side && t - pointSince >= 250 ? side : 0;

    if (cal) {
      stepCalibration(t, sx, sy, hy, hips ? lean : 0, tilt, gap, u, Math.abs(vSlow) < 0.35 && Math.abs(uFast / uSlow - 1) < 0.06 && !input.handsUp);
      if (!ready) return input;
    }

    const rise = (base.y - sy) / U, hipRise = hips ? (base.hip - hy) / U : rise, noseRise = noseOk ? rise + (gap - base.gap) : rise;

    // --- flap: both hands travel down through a range, away from the body ---
    let dropA = 0, dropB = 0, wide = 0;
    for (let k = 0; k < count && t - H.t[at(k)] <= 700; k++) {
      dropA = Math.max(dropA, H.a[at(k)] - handA.h); dropB = Math.max(dropB, H.b[at(k)] - handB.h); wide = Math.max(wide, H.w[at(k)]);
    }
    // Out of a glide a beat starts with an up-stroke. Without one the player is only letting the arms drop.
    if (input.glide) tGlide = t;
    if (t - tGlide < 500 && flapArmed) {
      let topA = handA.h, topB = handB.h, upA = 0, upB = 0; // largest rise of each hand in the last second, walking back in time
      for (let k = 0; k < count && t - H.t[at(k)] <= 1000; k++) {
        const x = H.a[at(k)], y = H.b[at(k)];
        topA = Math.max(topA, x); topB = Math.max(topB, y); upA = Math.max(upA, topA - x); upB = Math.max(upB, topB - y);
      }
      woundUp = upA > 0.3 && upB > 0.3;
    } else woundUp = true;
    if (t - tGlitch < 500) { flapArmed = false; troughA = handA.h; troughB = handB.h; }
    if (!flapArmed) {
      troughA = Math.min(troughA, handA.h); troughB = Math.min(troughB, handB.h);
      if (handA.h - troughA > 0.4 && handB.h - troughB > 0.4) flapArmed = true;
    }
    const drop = Math.min(dropA, dropB);
    const stroke = both && wide > 1 && vA < -1.5 && vB < -1.5 && vHands < -2.3;
    if (flapArmed && woundUp && stroke && drop > (input.glide ? 0.85 : 0.62) && t - tFlap > 180 && !airborne && t - tLand > 200) {
      flapArmed = false; tFlap = t; troughA = handA.h; troughB = handB.h;
      input.flap++;
    }
    input.flapPower = approach(input.flapPower, 0, dt, 0.45);
    if (stroke && !flapArmed && t - tFlap < 300) input.flapPower = Math.max(input.flapPower, clamp(0.5 * -vHands / 8 + 0.5 * drop / 1.7, 0.15, 1));
    const flapping = t - tFlap < 700 || (both && spread > 1 && Math.abs(vHands) > 2);

    // --- glide: both arms out near shoulder height and steady. Arms may tilt together when banking ---
    const out = both && spreadMin > (input.glide ? 1.1 : 1.3) && Math.abs(mean) < (input.glide ? 0.95 : 0.6) && Math.max(Math.abs(handA.h), Math.abs(handB.h)) < 1.25;
    if (out && tFlap !== t && Math.abs(vHands) < (input.glide ? 4.5 : 1.2)) glideSince ||= t; else glideSince = 0;
    const glide = glideSince > 0 && t - glideSince >= 130;
    if (glide && !input.glide) uAtGlide = U;
    input.glide = glide;

    // --- jump ---
    const fast = Math.max(vS, 0);
    if (airborne) {
      if ((rise < 0.12 && t - tJump > 220) || t - tJump > 1300) { airborne = false; tLand = t; }
    } else if (!walking && t - tLand > 180 && t - tGlitch > 500) {
      // Whole body goes up. During arm strokes the shoulders bob, so more height is asked for.
      const need = flapping ? 0.5 : 0.24;
      const whole = rise > need && noseRise > need * 0.6 && (!hips || seated || hipRise > need * 0.6) && fast > (seated ? 1.5 : 1.8) && vN > 1;
      // Seated: a quick shrug (shoulders toward a still head, hands down) or both hands thrown straight up.
      const shrug = seated && !flapping && rise > 0.11 && base.gap - gap > 0.09 && fast > 0.7 && Math.abs(vN) < 0.6 && mean < -0.5 && Math.max(handA.h, handB.h) < -0.3;
      if (both && mean < -0.2 && spread < 1.2) { pulseArmed = true; tLowHands = t; }
      if (spread > 1.25 && mean > -0.6) pulseArmed = false; // arms went out sideways: wings, not a jump
      const pulse = seated && both && pulseArmed && t - tLowHands < 500 && Math.min(handA.h, handB.h) > gap && t - tFlap > 500;
      if (whole || shrug || pulse) { airborne = true; tJump = t; pulseArmed = false; flapArmed = false; troughA = handA.h; troughB = handB.h; input.jump++; }
    }

    // --- duck: shoulders sink or the head dips ---
    const dip = noseOk ? base.gap - gap : 0;
    const k = input.duck ? 0.62 : 1; // hysteresis
    const low = -rise > (seated ? 0.3 : 0.45) * k || (!input.glide && rise < 0.08 && dip > (seated ? 0.33 : 0.42) * k);
    const allowed = !airborne && t - tGlitch > 500 && t - tLand > 300 && !walking && !(input.glide && -rise < 0.6);
    if (low && allowed) duckSince ||= t; else duckSince = 0;
    input.duck = duckSince > 0 && t - duckSince >= 50;
    duckHeld = input.duck ? duckHeld + dt : 0;

    // --- steer ---
    const shift = (sx - base.x) / U;
    let want = hips ? (lean - base.lean) / (seated ? 0.42 : 0.5) + shift / (seated ? 1.8 : 2.2) : shift / 0.75;
    if (input.glide) want += clamp((handA.h - handB.h) / 1.6, -0.7, 0.7); // airplane arms: the low wing leads the turn
    want = clamp(deadzone(want, 0.1));
    if (t - tGlitch > 400) steerRaw = approach(steerRaw, want, dt, 0.045); // else keep the course until the picture is trusted again
    input.steer = mirrored ? steerRaw : -steerRaw;
    if (Math.abs(input.steer) < 0.005) input.steer = 0;

    // --- lift: arm height while gliding, plus leaning forward (head comes down and closer) or back ---
    let climb = 0;
    if (input.glide) {
      const forward = noseOk ? clamp(deadzone((base.gap - gap) / 0.5 + (uFast / uAtGlide - 1) / 0.35, 0.2)) : 0;
      climb = clamp(deadzone((mean + 0.05) / 0.65, 0.15) - 0.7 * forward);
    }
    liftRaw = approach(liftRaw, climb, dt, input.glide ? 0.07 : 0.25);
    input.lift = Math.abs(liftRaw) < 0.005 ? 0 : liftRaw;

    // --- slow drift of the neutral stance ---
    const armsRest = mean < -0.6;
    const calm = Math.abs(vSlow) < 0.3 && !airborne && !flapping && !input.glide;
    if (calm) quietSince ||= t; else quietSince = 0;
    // A stance that does not move at all for 6 s may be a wrong neutral (calibrated while leaning), not steering.
    if (airborne || flapping || input.glide || !frozenSince || Math.abs(sx - frozenX) > 0.16 * U) { frozenSince = t; frozenX = sx; }
    if (!hipsKnown && hipW > 0.95 && calm && Math.abs(input.steer) < 0.15) { hipsKnown = true; base.hip = hy + base.y - sy; base.lean = Math.atan2(sx - hx, hy - sy); }
    if (walking) { base.y = approach(base.y, sy, dt, 0.12); base.hip = approach(base.hip, hy, dt, 0.12); base.x = approach(base.x, sx, dt, 0.4); base.gap = approach(base.gap, gap, dt, 0.4); }
    else if (quietSince && t - quietSince > 600) {
      const tau = Math.abs(rise) < 0.2 ? 5 : rise >= 0.2 ? 0.5 : duckHeld > 6 ? 1 : 0; // 0 = a real duck, leave it alone
      if (tau) { base.y = approach(base.y, sy, dt, tau); base.hip = approach(base.hip, hy, dt, tau); if (armsRest) base.gap = approach(base.gap, gap, dt, tau * 1.5); }
      // Standing upright but off to one side: the new place slowly becomes the centre.
      if (hips && Math.abs(lean - base.lean) < 0.1) base.x = approach(base.x, sx, dt, 6);
      else if (Math.abs(shift) < 0.12) base.x = approach(base.x, sx, dt, 6);
      // Only toward a more upright body: somebody who leans further than the neutral stance is still turning, however long.
      const now = Math.abs(hips ? lean : tilt), then = Math.abs(hips ? base.lean : base.tilt);
      if (t - frozenSince > 6000 && now < Math.max(0.1, then * 0.8)) { base.x = approach(base.x, sx, dt, 1.5); base.tilt = approach(base.tilt, tilt, dt, 1.5); if (hips) base.lean = approach(base.lean, lean, dt, 1.5); }
      if (hips && Math.abs(lean - base.lean) < 0.07) base.lean = approach(base.lean, lean, dt, 10);
    }
    return input;
  }

  return {
    input, landmarks, update, calibrate,
    cancel() { const r = cal?.resolve ?? []; cal = null; ready = false; lostLong = true; tSeen = -1e9; seenFrames = 0; nearOk = false; nearSince = 0; input.close = false; r.forEach((f) => f(false)); },
    setSeated(v) { if (seated !== !!v) { seated = !!v; airborne = false; input.duck = false; } },
    setMirrored(v) { mirrored = !!v; },
    acceptNear() { nearOk = true; }, // the player cannot step back: calibrate anyway
    get ready() { return ready && !cal; },
    get progress() { return cal ? progress : ready ? 1 : 0; },
    get debug() { return { U, base, handA, handB, hipW, airborne, steerRaw }; },
  };
}
