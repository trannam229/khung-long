// Rider's view: places the mount under the camera and gives both of them weight. While a skill is on, the camera leaves the saddle and films the whole animal.
import * as THREE from 'three';
import { clamp, damp, lerp } from './physics.js';

export function createRig(scene, camera, sun) {
  const holder = new THREE.Group(), flip = new THREE.Group(); // GLB faces +Z, travel is -Z
  flip.rotation.y = Math.PI; holder.add(flip); scene.add(holder); let mount = null, kind = {};
  const own = (object) => object.traverse((o) => {
    o.frustumCulled = false; if (!o.isMesh) return;
    // The far shadow cascade starts 50 m ahead: the mount is never in it.
    o.onBeforeShadow = (r, m, c, shadowCamera) => { if (shadowCamera === sun?.shadow._cameras?.[1]) o.geometry.setDrawRange(0, 0); }; o.onAfterShadow = () => o.geometry.setDrawRange(0, Infinity);
  });
  let pov = new THREE.Vector3(); const povs = new Map(), eye = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), qm = new THREE.Quaternion(), off = new THREE.Vector3(), st = { bank: 0, pitch: 0, flap: 0, lean: 0 };
  let povY = 0, rise = 0, reach = 0, fresh = 0; // reach: height the head of a mount that carries the rider there has gained or lost, fresh: frames since the ride was put somewhere else
  let shot = 0, out = 0, from = 1, round = 0; const cam = new THREE.Vector3(), aimAt = new THREE.Vector3(), qo = new THREE.Quaternion(), look4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0); // shot: seconds left outside, out: 0..1 on the way there, from: side it looks from
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.35 : 1;
  let clip = '', yaw = null, fly = 0, trauma = 0, fov = 68, bobY = 0, roll = 0, pitch = 0, dip = 0, dipV = 0, beats = 0, idle = 0, effort = 0, wing = 0, lastAge = 9, rollV = 0, pitchV = 0, sag = 0, lastVy = 0, surge = 0, lastSpeed = 0, t = 0;
  const rig = {
    holder, get mount() { return mount; },
    // Puts another animal under the rider. swoop: it comes up from below while the ride goes on.
    get quick() { return kind.quick > 0; },
    seat(m, swoop, k = {}) {
      kind = k; if (m === mount) return; mount?.object.removeFromParent(); mount = m; if (!povs.has(m)) own(m.object); m.object.position.set(0, 0, 0); m.object.visible = true; flip.add(m.object); clip = ''; beats = 0; rise = swoop ? 1 : 0;
      // Rest position of the rider's eye relative to the mount's feet, measured once: an animated POV would shake the view.
      if (!povs.has(m)) { const v = new THREE.Vector3(); holder.updateMatrixWorld(true); m.pov.getWorldPosition(v); povs.set(m, holder.worldToLocal(v)); }
      pov = povs.get(m); if (!swoop) povY = pov.y;
    },
    drop(m) { povs.delete(m); },
    /** Films the mount from outside for this many seconds. Whoever asked for less motion stays in the saddle. */
    film(secs, side) { if (reduced < 1) return; if (!shot && !out) { from = side; round = 0; } shot = Math.max(shot, secs); }, cut() { shot = 0; }, get filmed() { return out; },
    shake(a) { trauma = Math.min(1, trauma + a); },
    snap() { yaw = null; dip = dipV = rollV = pitchV = sag = beats = fresh = shot = out = 0; clip = ''; },
    kick(v) { dipV += v; }, // + down, - up
    update(p, inp, env, dt) {
      t += dt;
      const air = p.mode === 'fly', x = env.cx(p.s) + p.u;
      fly += ((air ? 1 : 0) - fly) * damp(2.2, dt);
      // Heading: the path ahead plus the sideways drift.
      const look = p.speed * 0.55 + 4, slope = (env.cx(p.s + look) - env.cx(p.s)) / look, side = p.vu / Math.max(p.speed, 12);
      const want = -Math.atan(slope) - clamp(side, -0.7, 0.7) * (air ? 0.45 : 0.32);
      if (yaw === null) { yaw = want; fly = air ? 1 : 0; }
      yaw += (want - yaw) * damp(4.5, dt);
      // Gallop / wing-beat bob, in step with the clip.
      const stride = kind.giant ? 11 : 5.2, top = kind.giant ? 1 - fly : 0, big = kind.giant ? 1.5 : 1, fast = !air && (kind.quick > 0 || p.slide > 0.5); p.phase += dt * (air ? 1.15 : p.speed / stride);
      const g = p.phase * Math.PI * 2, run = !air && p.grounded ? 1 - p.slide : 0;
      // Each downstroke heaves the body up; the clip starts with the wings at the top.
      const flying = mount.actions?.fly, w = flying ? flying.time / flying.getClip().duration : g / 6.283; effort += ((air && clip === 'fly' ? 1 : 0) - effort) * damp(4, dt);
      const heave = -Math.cos((w - 0.07) * Math.PI * 2) * 0.17 * effort + Math.sin(t * 1.9) * 0.03 * (1 - effort);
      bobY += ((run ? (Math.sin(g) * 0.075 + Math.sin(g * 2 + 0.6) * 0.022) * big : air ? heave : 0) * reduced - bobY) * damp(18, dt);
      // The rider is pressed into the saddle when the animal pulls up and lifted when it drops.
      const pull = air ? clamp((p.vy - lastVy) / Math.max(dt, 1e-3), -16, 16) : 0; lastVy = p.vy; sag += (pull * 0.012 * reduced - sag) * damp(5, dt);
      // Spring for landings, take-offs and hits.
      dipV += (-dip * 130 - dipV * 15) * dt; dip += dipV * dt;
      surge += ((clamp((p.speed - lastSpeed) / Math.max(dt, 1e-3), -14, 14) * 0.008) - surge) * damp(3, dt); lastSpeed = p.speed;
      trauma = Math.max(0, trauma - dt * 1.5); const sh = trauma * trauma * reduced + (fast && p.grounded ? 0.035 * reduced : 0);
      povY += (pov.y - povY) * damp(3, dt); rise = Math.max(0, rise - dt * 1.6);
      const drop = lerp(p.duck * (kind.giant ? 0 : 0.62), p.duck * 0.18, fly); // a long neck takes the rider down with it, all of the way when it ducks and part of it in its gait
      const low = mount.bow ?? 0; reach += ((mount.perch ? (mount.perch.y + low) * 0.45 * reduced - low : 0) - reach) * (fresh++ < 3 ? 1 : damp(9, dt)); const sway = top * run * Math.sin(g / 2) * reduced; // the neck swings once in two strides, to the side of the foot that carries
      eye.set(x + sway * 0.16, p.y + lerp(povY + reach, 0.55, fly) + bobY - dip * 0.55 - drop - sag, -p.s);

      const terrain = air ? 0 : clamp((env.groundY(env.cx(p.s + 5) + p.u, -p.s - 5) - p.ground) / 5, -0.5, 0.5) * lerp(0.35, 0.95, p.slide);
      // Springs with a little overshoot: the head follows the heavy body, it is not bolted to it.
      const h = Math.min(dt, 1 / 30); pitchV += (((air ? p.pitch * 0.62 - 0.045 : p.pitch * 0.5 - 0.05 - top * 0.17 + terrain) - pitch) * 60 - pitchV * 11) * h; pitch += pitchV * h;
      rollV += ((p.bank * (air ? 0.52 : lerp(0.4, 0.75, p.slide)) * reduced - roll) * 46 - rollV * 9) * h; roll += rollV * h;
      const gallopPitch = run * Math.sin(g + 1.1) * 0.011 * reduced;
      e.set(pitch + gallopPitch - dip * 0.12 - p.duck * 0.05 + sh * 0.05 * Math.sin(t * 47), yaw + sh * 0.035 * Math.sin(t * 39 + 1), roll - sway * 0.009 + sh * 0.06 * Math.sin(t * 43 + 2));
      camera.position.copy(eye); camera.quaternion.setFromEuler(e);
      const f = 68 + clamp((p.speed - 14) / 20, 0, 1) * 15 * (0.5 + 0.5 * reduced) + (fast ? 9 * reduced : 0) + top * 8;
      fov += (f - fov) * damp(2.5, dt); if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();

      // The body moves more than the head: it banks deeper, pitches harder and turns first.
      e.set(lerp(terrain * 1.6 + p.pitch * 0.9, p.pitch * 0.85, fly) - surge - gallopPitch * 1.6, yaw - p.steer * 0.035, lerp(p.bank * 0.7, p.bank * 0.8, fly));
      qm.setFromEuler(e); holder.quaternion.copy(qm);
      off.copy(pov); off.y += rise * rise * 7; off.z -= rise * rise * 5; off.y += dip * 0.25 - bobY * 0.55 + p.duck * 0.12; off.applyQuaternion(qm); holder.position.copy(eye).sub(off);
      shot = Math.max(0, shot - dt); out = clamp(out + (shot > 0 ? dt / 0.42 : -dt / 0.5), 0, 1); const k = out * out * (3 - 2 * out); mount.film = k;
      if (k > 0) {
        if (!air) { holder.position.y = lerp(holder.position.y, p.y, k); holder.quaternion.slerp(qo.setFromEuler(e.set(Math.atan(clamp(env.groundY(env.cx(p.s + 5) + p.u, -p.s - 5) - p.ground, -3, 3) / 5) * 0.8, yaw, 0)), k); } // feet on the ground, whatever the head was doing
        round += dt; const L = mount.meta.length, H = mount.meta.height, a = (0.86 + 0.09 * Math.min(round, 5)) * from, D = Math.max(6, L * 0.6 + 4, H * 2), half = env.corridor(clamp(p.s, 0, env.length)).half, cs = Math.cos(yaw), sn = Math.sin(yaw), mid = air ? 0 : H * 0.5;
        const u = clamp(p.u + D * Math.sin(a), -half - 4, half + 4) - p.u, b = Math.sqrt(Math.max(D * D * 0.3, D * D - u * u)); cam.set(x + u * cs + b * sn, 0, -p.s - u * sn + b * cs);
        cam.y = Math.max(holder.position.y + mid + D * 0.27 + (air ? 0.6 : 0), env.groundY(cam.x, cam.z) + 1.1, env.waterY == null ? -1e9 : env.waterY + 0.8); if (env.surfaceY != null) cam.y = Math.min(cam.y, env.surfaceY - 1);
        aimAt.set(x - sn * L * 0.42, holder.position.y + mid * 0.95, -p.s - cs * L * 0.42); look4.lookAt(cam, aimAt, UP); qo.setFromRotationMatrix(look4).multiply(qm.setFromEuler(e.set(sh * 0.035 * Math.sin(t * 47), sh * 0.03 * Math.sin(t * 39 + 1), sh * 0.05 * Math.sin(t * 43 + 2))));
        camera.position.lerp(cam, k); camera.position.y += Math.sin(Math.PI * k) * 0.9; camera.quaternion.slerp(qo, k); if (camera.fov !== lerp(fov, 58, k)) { camera.fov = lerp(fov, 58, k); camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
      }
      holder.updateMatrixWorld(true);

      // Clips
      let next, rate = 1; const beat = p.flapAge < lastAge && p.flapAge < 0.1; lastAge = p.flapAge;
      if (air) { // a wing beat of the player is answered by two full strokes, then the wings spread and the animal glides
        if (beat) beats = Math.min(3, Math.max(beats, 0) + 2); else if (clip !== 'fly' && clip !== 'glide') beats = 3; // launch
        if (clip === 'fly' && w < wing - 0.5) beats--; wing = w;
        if (beats <= 0 && (p.vy > 2.4 && !p.inUpdraft || p.speed < 18.5)) beats = 1;
        idle = beats > 0 ? 0 : idle + dt; if (idle > 7) beats = 2; // long level flight needs a stroke now and then
        next = beats > 0 ? 'fly' : 'glide';
      }
      else if (!p.grounded) next = 'jump'; else if (p.ducking || p.slide > 0.5) next = 'duck'; else if (p.wall && p.speed < 5) next = 'idle'; else { next = 'run'; rate = Math.min(1.7, p.speed / (mount.meta?.runSpeed ?? 15)); /* a giant's legs do not whirl */ }
      if (next !== clip) { mount.play(next, { fade: next === 'jump' || next === 'duck' ? 0.12 : next === 'glide' ? 0.55 : 0.28, rate }); if (next === 'fly') wing = 0; clip = next; }
      st.bank = -p.bank; /* mount module: + = right */ st.pitch = p.pitch; st.flap = Math.max(0, 1 - p.flapAge * 1.6); st.lean = p.steer; st.bow = kind.tall - env.tall + (air ? 0 : env.cover?.(p.s, Math.max(0, p.y - p.ground + p.vy * 0.25)) ?? 0); /* a low roof, see BIOMES; the neck is slower than the jump, so it starts early */
      mount.update(dt, st);
    },
  };
  return rig;
}
