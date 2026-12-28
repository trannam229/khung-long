// What the body of a mount does when the rider claps: one move for each species, poses only, on top of whatever clip is playing. No three imports: tested in node.
//
// strike(u, P, s): one blow. u runs 0..1 over `secs` and the blow lands at u = hit; s = 1 | -1 is the side it comes from.
// hold(w, t, P, a): the stance between blows for as long as the skill lasts. w = 0..1 eases in and out, t = seconds, a = whole turns done at `rate` a second (it ends on a full turn).
// P.turn(part, x, y, z, only): degrees over all bones of a part; + x nose down (a leg swings back, the tail rises, a jaw opens), + y to the left, + z left side up. Pairs mirror y and z; only = 1 left, -1 right.
// P.body(x, y, z, rx, ry, rz): the whole animal moves by shares of its length and turns by degrees about its middle; seen from outside only. P.sink(share): hips down by a share of its height. P.grip: something is in its jaws.
const { sin, cos, PI } = Math, TAU = PI * 2;
export const ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** 0 before a, up to 1 at b, holds to c, back to 0 at d. */
export const pulse = (x, a, b, c, d) => ramp(a, b, x) * (1 - ramp(c, d, x));

/** The front of a legged animal goes up by deg (down if negative) about the hips; feet and tail stay where they are. */
const rear = (P, deg) => { P.turn('hips', -deg, 0, 0); P.turn('thigh', deg, 0, 0); P.turn('tail', 1.1 * deg, 0, 0); };
/** Wings folded back along the body: the arm sweeps back, the elbow shuts, the long finger lies along the tail. */
const fold = (P, w) => { P.turn('arm', 0, 62 * w, -6 * w); P.turn('elbow', 0, -96 * w, 0); P.turn('wrist', 0, 28 * w, 0); P.turn('finger', 0, 92 * w, 0); };

export const MOVES = {
  // ---- on land
  /** Ankylosaurus: winds up, whirls round once and the club comes past the front at full speed. */
  lash: { secs: 1.35, hit: 0.5,
    hold(w, t, P) { P.sink(0.05 * w); P.turn('neck', 12 * w, 0, 0); P.turn('head', -8 * w, 0, 0); P.turn('tail', 16 * w, 16 * w * sin(t * 6), 0); },
    strike(u, P, s) {
      const wind = pulse(u, 0, 0.18, 0.2, 0.32), turn = ramp(0.2, 0.8, u), lag = pulse(u, 0.2, 0.32, 0.36, 0.46), crack = pulse(u, 0.38, 0.52, 0.58, 0.8), low = pulse(u, 0, 0.15, 0.75, 1);
      P.body(0, 0, 0, 0, s * (360 * turn - 40 * wind), 0); P.turn('hips', 0, 0, -s * 9 * (lag + crack)); P.turn('thigh', 0, 0, 0); P.sink(0.07 * low);
      P.turn('tail', 8 * crack, s * (-55 * lag + 62 * crack + 30 * wind), 0); P.turn('neck', 6 * low, s * (30 * lag + 24 * crack), 0);
    } },
  /** Tyrannosaurus: draws back, throws its whole weight forward with the jaws wide open, shuts them and shakes its head. */
  bite: { secs: 1.3, hit: 0.5,
    hold(w, t, P) { const g = P.grip ? w : 0, v = sin(t * 21); P.turn('neck', -16 * g, 17 * v * g, 0); P.turn('head', -4 * g, 15 * v * g, 14 * v * g); P.turn('jaw', 15 * g, 0, 0); P.turn('tail', 0, -13 * v * g, 0); P.turn('hips', 0, 5 * v * g, 0); },
    strike(u, P, s) {
      const back = pulse(u, 0, 0.2, 0.26, 0.42), out = pulse(u, 0.28, 0.48, 0.6, 1), jaw = pulse(u, 0.12, 0.34, 0.44, 0.51), shake = sin((u - 0.5) * 52) * pulse(u, 0.51, 0.57, 0.76, 0.96), up = pulse(u, 0.6, 0.72, 0.8, 1);
      rear(P, 15 * back - 17 * out); P.body(0, 0, -0.05 * back + 0.13 * out, 0, s * 9 * back, 0); P.sink(0.05 * out);
      P.turn('spine', 5 * out, 0, 0); P.turn('neck', -26 * back + 24 * out - 26 * up, 22 * shake - s * 14 * back, 0); P.turn('head', -30 * jaw + 8 * out - 8 * back, 18 * shake, 16 * shake + s * 14 * jaw); P.turn('jaw', 50 * jaw - 8 * pulse(u, 0.48, 0.52, 0.85, 1), 0, 0); P.turn('tail', 0, -20 * shake + s * 16 * back, 0);
    } },
  /** Triceratops: horns down to the ground, then everything is thrown up and to the side. */
  gore: { secs: 1.15, hit: 0.5,
    hold(w, t, P) { P.turn('neck', 9 * w, 0, 0); P.turn('head', 7 * w, 0, 2 * w * sin(t * 9)); P.turn('tail', 8 * w, 0, 0); },
    strike(u, P, s) {
      const low = pulse(u, 0, 0.24, 0.36, 0.5), toss = pulse(u, 0.4, 0.54, 0.62, 1);
      rear(P, 27 * toss - 2 * low); P.body(0, 0, -0.04 * low + 0.12 * toss, 0, 0, 0);
      P.turn('foreleg', -42 * toss, 0, 0); P.turn('foreshin', 62 * toss, 0, 0); P.turn('spine', 2 * low - 8 * toss, -s * 8 * toss, 0); P.turn('neck', 7 * low - 36 * toss, -s * 24 * toss + s * 12 * low, 0); P.turn('head', 9 * low - 26 * toss, -s * 16 * toss, s * (28 * toss - 16 * low));
    } },
  /** Pachyrhinosaurus: rises on its hind legs and brings the thick forehead down like a hammer. */
  hammer: { secs: 1.45, hit: 0.5,
    hold(w, t, P) { P.turn('neck', 12 * w, 0, 0); P.turn('head', 12 * w, 0, 0); P.sink(0.03 * w); P.turn('tail', 10 * w, 0, 0); },
    strike(u, P) {
      const up = pulse(u, 0, 0.3, 0.37, 0.5), slam = pulse(u, 0.42, 0.51, 0.62, 1), jolt = sin((u - 0.5) * 60) * pulse(u, 0.5, 0.52, 0.54, 0.7);
      rear(P, 40 * up - 3 * slam); P.body(0, 0.02 * up, 0.08 * slam, 0, 0, 0); P.sink(0.03 * slam + 0.015 * jolt);
      P.turn('foreleg', -58 * up + 10 * slam, 0, 0); P.turn('foreshin', 70 * up, 0, 0); P.turn('spine', -12 * up + 4 * slam, 0, 0); P.turn('neck', -36 * up + 5 * slam, 0, 0); P.turn('head', -14 * up + 4 * jolt, 0, 0); P.turn('jaw', 16 * up, 0, 0);
    } },
  /** Brachiosaurus: the front rears up, hangs, and comes down on both forefeet. */
  stomp: { secs: 2.1, hit: 0.5,
    strike(u, P) {
      const up = pulse(u, 0, 0.32, 0.4, 0.5), slam = pulse(u, 0.44, 0.52, 0.6, 1);
      rear(P, 34 * up); P.turn('foreleg', -50 * up, 0, 0); P.turn('foreshin', 78 * up, 0, 0); P.turn('spine', -7 * up, 0, 0); P.turn('neck', -10 * up + 30 * slam, 0, 0); P.turn('jaw', 18 * pulse(u, 0.3, 0.4, 0.7, 0.9), 0, 0); P.turn('tail', -14 * slam, 0, 0);
    } },
  /** Parasaurolophus: stands up on its hind legs, throws the crest back and blows; chest and neck shake with the call. */
  horn: { secs: 2.6, hit: 0.24,
    strike(u, P) {
      const up = pulse(u, 0, 0.22, 0.78, 1), v = sin(u * 190) * pulse(u, 0.2, 0.28, 0.7, 0.8), sweep = sin((u - 0.24) * 11) * pulse(u, 0.24, 0.36, 0.66, 0.82);
      rear(P, 36 * up); P.turn('uparm', 26 * up, 0, 0); P.turn('forearm', -40 * up, 0, 0); P.turn('foreleg', -30 * up, 0, 0); P.turn('foreshin', 40 * up, 0, 0);
      P.turn('spine', -12 * up, 9 * sweep, 1.2 * v); P.turn('neck', -30 * up, 26 * sweep + 1.5 * v, 0); P.turn('head', 6 * up + 1.5 * v, 10 * sweep, 1.5 * v); P.turn('jaw', (26 + 3 * v) * pulse(u, 0.16, 0.24, 0.74, 0.86), 0, 0);
    } },
  /** Nanuqsaurus: one long leap (the wind-up lasts as long as the flight), claws first, a crouch that takes the shock, a roar. */
  pounce: { secs: 1.5, hit: 0.62,
    strike(u, P) {
      const off = pulse(u, 0, 0.1, 0.18, 0.32), tuck = pulse(u, 0.14, 0.28, 0.36, 0.48), claw = pulse(u, 0.36, 0.5, 0.58, 0.64), land = pulse(u, 0.58, 0.65, 0.7, 0.86), roar = pulse(u, 0.72, 0.82, 0.92, 1);
      P.body(0, 0, 0, -30 * off - 8 * tuck - 24 * claw, 0, 0); P.turn('thigh', 40 * off - 38 * tuck - 46 * claw - 12 * land, 0, 0); P.turn('shin', 10 * off + 62 * tuck + 4 * claw + 22 * land, 0, 0); P.turn('foot', 34 * off - 26 * claw - 10 * land, 0, 0);
      P.turn('uparm', -40 * (tuck + claw), 0, 20 * claw); P.turn('neck', 16 * off - 6 * tuck + 26 * claw - 14 * land - 24 * roar, 0, 0); P.turn('head', 8 * off + 10 * claw - 10 * roar, 0, 0); P.turn('jaw', 46 * claw + 42 * roar, 0, 0); P.turn('tail', 14 * off + 22 * tuck + 34 * claw + 16 * land, 0, 0); P.sink(0.1 * land); P.turn('hips', 13 * land, 0, 0); P.turn('thigh', -13 * land, 0, 0);
    } },
  /** Velociraptor: a flat sprint; at every obstacle it springs, wings out, and slashes down with both sickle claws. */
  slash: { secs: 0.95, hit: 0.5,
    hold(w, t, P) { P.sink(0.09 * w); P.turn('spine', 7 * w, 0, 0); P.turn('neck', 34 * w, 0, 0); P.turn('head', -34 * w, 0, 0); P.turn('tail', 3 * w, 5 * w * sin(t * 13), 0); P.turn('uparm', 34 * w, 0, 0); },
    strike(u, P, s) {
      const air = pulse(u, 0.08, 0.36, 0.56, 0.92), kick = pulse(u, 0.14, 0.36, 0.44, 0.54), rip = pulse(u, 0.44, 0.54, 0.6, 0.82), flap = pulse(u, 0.08, 0.26, 0.6, 0.9), beat = sin(u * 30);
      P.body(0, 0.15 * air, 0.06 * air, -30 * air, s * 12 * air, s * 14 * air); P.turn('thigh', -62 * kick - 18 * rip, 0, 0); P.turn('shin', -34 * kick + 34 * rip, 0, 0); P.turn('foot', -30 * kick + 42 * rip, 0, 0);
      P.turn('uparm', -40 * flap, 0, (62 + 26 * beat) * flap); P.turn('forearm', 0, 0, 24 * flap); P.turn('neck', 30 * air, 0, 0); P.turn('head', 12 * air, 0, 0); P.turn('jaw', 34 * pulse(u, 0.2, 0.34, 0.6, 0.76), 0, 0); P.turn('tail', 40 * air, s * 10 * air, 0);
    } },
  /** Spinosaurus: rises with spread arms, rakes with the left claw, then the right, and claps the long jaws shut sideways like a crocodile. */
  snap: { secs: 1.45, hit: 0.5,
    hold(w, t, P) { const g = P.grip ? w : 0, v = sin(t * 17); P.turn('uparm', -24 * w, 0, 22 * w); P.turn('neck', -14 * g, 24 * v * g, 0); P.turn('head', 0, 10 * v * g, 24 * v * g); P.turn('jaw', 13 * g, 0, 0); P.turn('tail', 0, -16 * v * g, 0); },
    strike(u, P, s) {
      const up = pulse(u, 0, 0.16, 0.36, 0.54), one = pulse(u, 0.02, 0.14, 0.18, 0.3), two = pulse(u, 0.16, 0.28, 0.32, 0.44), rip1 = pulse(u, 0.18, 0.3, 0.36, 0.56), rip2 = pulse(u, 0.32, 0.44, 0.52, 0.74), jaw = pulse(u, 0.2, 0.36, 0.45, 0.51), cock = pulse(u, 0.18, 0.36, 0.4, 0.5), clap = pulse(u, 0.42, 0.52, 0.64, 1), shake = sin((u - 0.5) * 48) * pulse(u, 0.52, 0.58, 0.72, 0.92);
      rear(P, 22 * up - 13 * clap); P.body(0, 0, 0.07 * clap, 0, s * (14 * one - 16 * rip1 + 16 * rip2), 0);
      P.turn('uparm', -86 * one + 34 * rip1, 0, 48 * one, s); P.turn('forearm', -36 * one + 26 * rip1, 0, 0, s); P.turn('hand', -40 * one + 34 * rip1, 0, 0, s); P.turn('uparm', -86 * two + 34 * rip2, 0, 48 * two, -s); P.turn('forearm', -36 * two + 26 * rip2, 0, 0, -s); P.turn('hand', -40 * two + 34 * rip2, 0, 0, -s);
      P.turn('spine', 0, s * (8 * cock - 10 * clap), 0); P.turn('neck', -10 * up + 20 * clap, s * (62 * cock - 34 * clap) + 14 * shake, 0); P.turn('head', 6 * clap, s * (18 * cock - 12 * clap), s * 62 * (cock + 0.6 * clap) + 12 * shake); P.turn('jaw', 44 * jaw, 0, 0); P.turn('tail', 0, s * (-30 * cock + 34 * clap), 0);
    } },
  // ---- in the air
  /** Pteranodon: stands on its tail in the air, wings high, and throws one huge stroke forward. */
  gust: { secs: 1.6, hit: 0.5, clip: 'fly',
    strike(u, P) {
      const up = pulse(u, 0, 0.3, 0.38, 0.52), down = pulse(u, 0.4, 0.54, 0.64, 1), rest = pulse(u, 0, 0.2, 0.7, 1);
      P.body(0, 0.16 * rest, -0.1 * up + 0.1 * down, -52 * up - 14 * down, 0, 0); P.turn('arm', 0, 8 * up - 38 * down, 46 * up - 52 * down); P.turn('elbow', 0, -8 * down, 14 * up - 12 * down); P.turn('wrist', 0, 0, 12 * up - 16 * down); P.turn('finger', 0, 0, 10 * up - 14 * down);
      P.turn('neck', 34 * up + 18 * down, 0, 0); P.turn('head', 14 * up - 8 * down, 0, 0); P.turn('jaw', 30 * pulse(u, 0.34, 0.46, 0.66, 0.84), 0, 0); P.turn('thigh', 26 * rest, 0, 0);
    } },
  /** Tropeognathus: wings shut, a living arrow; at every pillar it rolls once about its beak and comes out with the wings flung open. */
  stoop: { secs: 1.05, hit: 0.46,
    hold(w, t, P) { fold(P, w); P.body(0, 0, 0, 5 * w, 0, 7 * w * sin(t * 5)); P.turn('neck', 13 * w, 0, 0); P.turn('head', -11 * w, 0, 0); P.turn('thigh', 12 * w, 0, 0); },
    strike(u, P, s) {
      const roll = ramp(0.08, 0.74, u), jab = pulse(u, 0.2, 0.46, 0.52, 0.8), open = pulse(u, 0.6, 0.76, 0.82, 1);
      P.body(0, 0, 0.16 * jab, 0, 0, s * 360 * roll); fold(P, 0.22 * jab - 0.9 * open); P.turn('arm', 0, 0, 20 * open); P.turn('neck', -8 * open, 0, 0); P.turn('jaw', 20 * open, 0, 0);
    } },
  /** Quetzalcoatlus: circles on one wing round its own way, the eye of a storm, and flings gusts from the outer wing. */
  whirl: { secs: 1.1, hit: 0.5, rate: 0.55,
    hold(w, t, P, a) {
      const c = cos(a * TAU), s = sin(a * TAU); P.body(0.34 * w * s, 0.13 * w * (1 - c), 0, -8 * w * s, -26 * w * c, 56 * w * c); P.turn('arm', 0, -5 * w, 12 * w * sin(t * 5.4)); P.turn('wrist', 0, 0, 10 * w * sin(t * 5.4 - 0.8)); P.turn('neck', -8 * w, -30 * w * c, 0); P.turn('head', 0, -14 * w * c, 0);
    },
    strike(u, P, s) { const up = pulse(u, 0, 0.28, 0.34, 0.5), down = pulse(u, 0.38, 0.52, 0.6, 1); P.turn('arm', 0, 14 * up - 34 * down, 44 * up - 52 * down, s); P.turn('wrist', 0, 0, 16 * up - 20 * down, s); P.body(0, 0, 0, 0, -s * 16 * down, s * (26 * up - 40 * down)); P.turn('jaw', 26 * down, 0, 0); },
  },
  // ---- in the sea
  /** Mosasaurus: comes in on its side with the jaws wide open, bites, and wrenches the prize round in a full roll. */
  maw: { secs: 1.45, hit: 0.46,
    hold(w, t, P) { P.turn('front', 0, 30 * w, -10 * w); P.turn('tail', 0, 18 * w * sin(t * 9), 0); P.turn('jaw', 6 * w, 0, 0); },
    strike(u, P, s) {
      const back = pulse(u, 0, 0.16, 0.2, 0.36), out = pulse(u, 0.22, 0.44, 0.56, 1), jaw = pulse(u, 0.1, 0.3, 0.4, 0.47), shake = sin((u - 0.46) * 44) * pulse(u, 0.47, 0.54, 0.72, 0.9);
      P.body(0, 0, -0.05 * back + 0.15 * out, 0, s * 8 * back, s * (84 * ramp(0.1, 0.42, u) + 276 * ramp(0.52, 0.94, u))); P.turn('spine', 0, s * 14 * back + 12 * shake, 0); P.turn('neck', -14 * jaw + 8 * out, -s * 16 * back + 16 * shake, 0); P.turn('head', -24 * jaw, 14 * shake, 0); P.turn('jaw', 52 * jaw, 0, 0); P.turn('tail', 0, -s * 40 * back - 34 * shake, 0);
    } },
  /** Elasmosaurus: the body winds slowly round, the long neck swings out to one side and cracks across the way like a whip. */
  whip: { secs: 1.25, hit: 0.5, rate: 0.3,
    hold(w, t, P, a) { P.body(0.05 * w * sin(a * TAU), 0.05 * w * cos(a * TAU), 0, 0, 0, w * 22 * sin(a * TAU)); P.turn('neck', 0, 34 * w * sin(t * 2.6), 0); P.turn('front', 0, 12 * w * sin(t * 4), 18 * w * sin(t * 4 + 1)); P.turn('rear', 0, 12 * w * sin(t * 4 + 2), 18 * w * sin(t * 4 + 3)); },
    strike(u, P, s) {
      const cock = pulse(u, 0, 0.28, 0.34, 0.47), crack = pulse(u, 0.38, 0.53, 0.6, 1);
      P.turn('neck', -22 * cock + 8 * crack, s * (150 * cock - 95 * crack), 0); P.turn('head', 0, s * (34 * cock - 40 * crack), 0); P.turn('jaw', 38 * pulse(u, 0.36, 0.48, 0.56, 0.7), 0, 0); P.body(0, 0, 0.08 * crack, 0, s * (-26 * cock + 24 * crack), s * (-34 * cock + 30 * crack)); P.turn('tail', 0, s * (30 * cock - 34 * crack), 0); P.turn('front', 0, 30 * crack, 0);
    } },
  /** Ophthalmosaurus: flippers shut, tail in a blur, it drills through the water; before a blow it draws back and shoots its beak in. */
  drill: { secs: 0.95, hit: 0.5, rate: 1.15,
    hold(w, t, P, a) { P.body(0, 0, 0, 0, 3 * w * sin(t * 19), 360 * a); P.turn('front', 0, 62 * w, 0); P.turn('rear', 0, 48 * w, 0); P.turn('tail', 0, 34 * w * sin(t * 19), 0); },
    strike(u, P) { const back = pulse(u, 0, 0.24, 0.28, 0.42), out = pulse(u, 0.3, 0.5, 0.56, 1); P.body(0, 0, -0.16 * back + 0.3 * out, 0, 0, 0); P.turn('neck', -8 * back, 0, 0); P.turn('jaw', 30 * pulse(u, 0.5, 0.58, 0.66, 0.85), 0, 0); P.turn('tail', 0, 40 * back * sin(u * 60), 0); } },
  /** Archelon: head and flippers pulled in, the shell spins flat like a thrown stone and tips its rim into what it hits. */
  shell: { secs: 1.05, hit: 0.5, rate: 1.05,
    hold(w, t, P, a) { P.body(0, 0, 0, 9 * w * sin(t * 2.6), 360 * a, 9 * w * cos(t * 2.6)); P.turn('front', 0, 76 * w, 6 * w); P.turn('fronttip', 0, 34 * w, 0); P.turn('rear', 0, 58 * w, 0); P.turn('neck', 26 * w, 0, 0); P.turn('head', 22 * w, 0, 0); },
    strike(u, P, s) { const tip = pulse(u, 0.16, 0.46, 0.54, 0.9); P.body(0, 0, 0.16 * tip, 26 * tip, s * 360 * ramp(0.12, 0.88, u), -s * 20 * tip); } },
};
