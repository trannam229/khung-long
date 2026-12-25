// Rider's view: places the mount under the camera and gives both of them weight.
import * as THREE from 'three';
import { clamp, damp, lerp } from './physics.js';

export function createRig(scene, camera, mount, sun) {
  const holder = new THREE.Group(), flip = new THREE.Group(); // GLB faces +Z, travel is -Z
  flip.rotation.y = Math.PI; flip.add(mount.object); holder.add(flip); scene.add(holder);
  mount.object.traverse((o) => {
    o.frustumCulled = false; if (!o.isMesh) return;
    // The far shadow cascade starts 50 m ahead: the mount is never in it.
    o.onBeforeShadow = (r, m, c, shadowCamera) => { if (shadowCamera === sun?.shadow._cameras?.[1]) o.geometry.setDrawRange(0, 0); }; o.onAfterShadow = () => o.geometry.setDrawRange(0, Infinity);
  });
  const pov = new THREE.Vector3(), eye = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), qm = new THREE.Quaternion(), off = new THREE.Vector3(), st = { bank: 0, pitch: 0, flap: 0, lean: 0 };
  // Rest position of the rider's eye relative to the mount's feet, measured once: an animated POV would shake the view.
  mount.object.updateMatrixWorld(true); flip.updateMatrixWorld(true); holder.updateMatrixWorld(true);
  mount.pov.getWorldPosition(pov); holder.worldToLocal(pov);
  const povY = pov.y;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.35 : 1;
  let clip = '', yaw = null, fly = 0, trauma = 0, fov = 68, bobY = 0, roll = 0, pitch = 0, dip = 0, dipV = 0, beats = 0, idle = 0, effort = 0, wing = 0, lastAge = 9, rollV = 0, pitchV = 0, sag = 0, lastVy = 0, surge = 0, lastSpeed = 0, t = 0;
  const rig = {
    holder, povY, mount,
    shake(a) { trauma = Math.min(1, trauma + a); },
    snap() { yaw = null; dip = dipV = rollV = pitchV = sag = beats = 0; clip = ''; },
    kick(v) { dipV += v; }, // + down, - up
    update(p, inp, env, dt) {
      t += dt;
      const air = p.mode === 'fly', x = env.cx(p.s) + p.u;
      fly += ((air ? 1 : 0) - fly) * damp(2.2, dt);
      // Heading: the path ahead plus the sideways drift.
      const look = p.speed * 0.55 + 4, slope = (env.cx(p.s + look) - env.cx(p.s)) / look, side = p.vu / p.speed;
      const want = -Math.atan(slope) - clamp(side, -0.7, 0.7) * (air ? 0.45 : 0.32);
      if (yaw === null) { yaw = want; fly = air ? 1 : 0; }
      yaw += (want - yaw) * damp(4.5, dt);
      // Gallop / wing-beat bob, in step with the clip.
      const stride = air ? 0 : 5.2; p.phase += dt * (air ? 1.15 : p.speed / stride);
      const g = p.phase * Math.PI * 2, run = !air && p.grounded ? 1 : 0;
      // Each downstroke heaves the body up; the clip starts with the wings at the top.
      const flying = mount.actions?.fly, w = flying ? flying.time / flying.getClip().duration : g / 6.283; effort += ((air && clip === 'fly' ? 1 : 0) - effort) * damp(4, dt);
      const heave = -Math.cos((w - 0.07) * Math.PI * 2) * 0.17 * effort + Math.sin(t * 1.9) * 0.03 * (1 - effort);
      bobY += ((run ? Math.sin(g) * 0.075 + Math.sin(g * 2 + 0.6) * 0.022 : air ? heave : 0) * reduced - bobY) * damp(18, dt);
      // The rider is pressed into the saddle when the animal pulls up and lifted when it drops.
      const pull = air ? clamp((p.vy - lastVy) / Math.max(dt, 1e-3), -16, 16) : 0; lastVy = p.vy; sag += (pull * 0.012 * reduced - sag) * damp(5, dt);
      // Spring for landings, take-offs and hits.
      dipV += (-dip * 130 - dipV * 15) * dt; dip += dipV * dt;
      surge += ((clamp((p.speed - lastSpeed) / Math.max(dt, 1e-3), -14, 14) * 0.008) - surge) * damp(3, dt); lastSpeed = p.speed;
      trauma = Math.max(0, trauma - dt * 1.5); const sh = trauma * trauma * reduced;
      const drop = lerp(p.duck * 0.62, p.duck * 0.18, fly);
      eye.set(x, p.y + lerp(povY, 0.55, fly) + bobY - dip * 0.55 - drop - sag, -p.s);

      const terrain = air ? 0 : clamp((env.groundY(env.cx(p.s + 5) + p.u, -p.s - 5) - p.ground) / 5, -0.5, 0.5) * 0.35;
      // Springs with a little overshoot: the head follows the heavy body, it is not bolted to it.
      const h = Math.min(dt, 1 / 30); pitchV += (((air ? p.pitch * 0.62 - 0.045 : p.pitch * 0.5 - 0.05 + terrain) - pitch) * 60 - pitchV * 11) * h; pitch += pitchV * h;
      rollV += ((p.bank * (air ? 0.52 : 0.4) * reduced - roll) * 46 - rollV * 9) * h; roll += rollV * h;
      const gallopPitch = run * Math.sin(g + 1.1) * 0.011 * reduced;
      e.set(pitch + gallopPitch - dip * 0.12 - p.duck * 0.05 + sh * 0.05 * Math.sin(t * 47), yaw + sh * 0.035 * Math.sin(t * 39 + 1), roll + sh * 0.06 * Math.sin(t * 43 + 2));
      camera.position.copy(eye); camera.quaternion.setFromEuler(e);
      const f = 68 + clamp((p.speed - 14) / 20, 0, 1) * 15 * (0.5 + 0.5 * reduced);
      fov += (f - fov) * damp(2.5, dt); if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();

      // The body moves more than the head: it banks deeper, pitches harder and turns first.
      e.set(lerp(terrain * 1.6 + p.pitch * 0.9, p.pitch * 0.85, fly) - surge - gallopPitch * 1.6, yaw - p.steer * 0.035, lerp(p.bank * 0.7, p.bank * 0.8, fly));
      qm.setFromEuler(e); holder.quaternion.copy(qm);
      off.copy(pov); off.y += dip * 0.25 - bobY * 0.55 + p.duck * 0.12; off.applyQuaternion(qm); holder.position.copy(eye).sub(off);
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
      else if (!p.grounded) next = 'jump'; else if (p.ducking) next = 'duck'; else { next = 'run'; rate = p.speed / (mount.meta?.runSpeed ?? 15); }
      if (next !== clip) { mount.play(next, { fade: next === 'jump' || next === 'duck' ? 0.12 : next === 'glide' ? 0.55 : 0.28, rate }); if (next === 'fly') wing = 0; clip = next; }
      st.bank = -p.bank; /* mount module: + = right */ st.pitch = p.pitch; st.flap = Math.max(0, 1 - p.flapAge * 1.6); st.lean = p.steer;
      mount.update(dt, st);
    },
  };
  return rig;
}
