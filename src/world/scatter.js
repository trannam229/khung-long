// Vegetation and rock placement per biome. Pure: returns Map(kind -> Float32Array [x, y, z, rotY, scale]*n) plus corridor checks.
import { rng, n2, clamp } from './noise.js';
import { towerRadius, wallFace, plantMask } from './layout.js';

export const KIND_SIZE = { tree_jungle_a: [6, 28], tree_jungle_b: [5, 22], banyan: [12, 22], palm: [4, 13], tree_fern: [3, 6], cycad: [1.8, 2.5], conifer: [4, 24], acacia: [6, 9], fern: [0.9, 0.8], broadleaf: [0.9, 1.2], shrub: [1, 1.2], shrub_dry: [0.9, 1], grass: [0.5, 0.5], grass_dry: [0.5, 0.8], rock_a: [1, 0.8], rock_b: [1, 0.8], rock_c: [1, 0.8], rock_d: [1, 0.8], boulder: [2, 2], boulder_dry: [2, 2], log_a: [3, 1], log_b: [3, 1], stump: [0.8, 1], root: [2, 0.8], vine: [1, 6], snag: [4, 28], snag_b: [7, 17], banyan_arch: [18, 24], aerial: [2.4, 13], snake_root: [4.3, 0.25], kelp: [2.6, 14.3], crinoid: [1.4, 2.2], sea_fan: [1.3, 1.6], sea_grass: [0.8, 0.9], alga: [0.9, 0.85], coral_stag: [1.2, 1.1], coral_brain: [1.1, 0.9], coral_table: [1.9, 1.15], sponge: [0.9, 1.5], rudist: [1.15, 1] };
const TREES = new Set(['tree_jungle_a', 'tree_jungle_b', 'banyan', 'banyan_arch', 'palm', 'conifer', 'acacia', 'tree_fern', 'snag', 'snag_b']);

// [kind, instances per metre, r0, r1 (from the centre line), density falloff power, scale0, scale1, options]
// options: y [min,max] above water/ground datum, s [from,to], slope max, clump noise size, on: 'tower' | 'rim'
const SEA = { y: [-70, 60], slope: 1.1 }, SNOW = { s: [-60, 1852], y: [15, 200] };
const T = {
  jungle_river: [
    ['tree_jungle_a', 0.34, 15, 90, 1.5, 0.75, 1.2, { y: [1.2, 90] }], ['tree_jungle_b', 0.5, 14, 90, 1.5, 0.7, 1.25, { y: [1.1, 90] }], ['palm', 0.2, 12.5, 50, 1.6, 0.7, 1.15, { y: [0.7, 30] }],
    ['tree_jungle_a', 3.3, 60, 460, 1.15, 0.7, 1.15, { y: [1.2, 260], slope: 1.3 }], ['tree_jungle_b', 2.6, 50, 400, 1.15, 0.8, 1.4, { y: [1.2, 260], slope: 1.3 }], ['conifer', 0.5, 110, 460, 1, 0.7, 1.15, { y: [12, 260], slope: 1.3, clump: 70 }],
    ['tree_fern', 1.5, 12.5, 80, 1.5, 0.7, 1.5, { y: [0.7, 60] }], ['broadleaf', 8, 11.5, 60, 1.9, 0.8, 2.1, { y: [0.35, 40] }], ['fern', 13, 11, 44, 2, 0.9, 2.4, { y: [0.3, 30] }], ['shrub', 5, 12, 100, 1.5, 0.9, 2.5, { y: [0.5, 60] }], ['grass', 20, 11, 40, 1.8, 0.9, 1.9, { y: [0.2, 20], clump: 8, fill: -0.5 }],
    ['rock_a', 0.3, 8.6, 19, 1.3, 0.7, 2.6, { y: [-1.9, 3] }], ['rock_b', 0.28, 8.6, 19, 1.3, 0.7, 2.4, { y: [-1.9, 3] }], ['rock_d', 0.26, 8.6, 19, 1.3, 0.6, 2.6, { y: [-1.9, 3] }], ['boulder', 0.1, 9, 20, 1.2, 1.2, 3.2, { y: [-1.9, 3] }], ['log_a', 0.05, 10, 22, 1, 0.8, 1.4, { y: [-0.9, 3] }], ['root', 0.16, 10.5, 24, 1.2, 0.8, 1.6, { y: [-0.4, 5] }], ['stump', 0.03, 12, 26, 1.2, 0.8, 1.6, { y: [0.1, 5] }],
    ['shrub', 22, 0, 0, 1, 1, 2.4, { on: 'tower' }], ['fern', 26, 0, 0, 1, 1.4, 2.8, { on: 'tower' }], ['tree_fern', 6, 0, 0, 1, 0.6, 1, { on: 'tower' }], ['vine', 10, 0, 0, 1, 0.9, 1.8, { on: 'tower', hang: 1 }],
  ],
  banyan: [
    ['banyan', 0.22, 24, 80, 1.2, 0.9, 1.45, { s: [-40, 1832] }], ['tree_jungle_a', 0.24, 16, 110, 1.5, 0.75, 1.25, {}], ['tree_jungle_b', 0.34, 14, 110, 1.5, 0.7, 1.25, {}],
    ['tree_fern', 0.42, 6.5, 45, 1.8, 0.6, 1.2, {}], ['fern', 10, 4.9, 30, 2, 0.8, 1.9, { clump: 9, fill: -0.3 }], ['broadleaf', 2.6, 5.2, 28, 2.1, 0.7, 1.5, { clump: 11 }], ['cycad', 0.22, 6, 30, 1.5, 0.7, 1.3, {}], ['grass', 9, 4.7, 24, 2, 0.8, 1.6, { clump: 7 }], ['shrub', 0.6, 7, 40, 1.6, 0.8, 1.6, {}],
    ['fern', 9, 2.4, 9, 0.7, 0.24, 0.46, { s: [-40, 1835], clump: 4 }], ['grass', 16, 1.9, 9, 0.7, 0.3, 0.62, { s: [-40, 1835], clump: 3 }], ['broadleaf', 2, 5.4, 12, 1, 0.5, 1.1, { s: [-40, 1835], clump: 5 }], ['root', 0.2, 5.6, 22, 1.4, 0.8, 1.6, { s: [0, 1835] }], ['rock_a', 0.16, 5.6, 24, 1.5, 0.6, 2.2, {}], ['rock_c', 0.16, 5.6, 24, 1.5, 0.6, 2.2, {}], ['log_a', 0.09, 7.5, 28, 1.2, 0.8, 1.3, {}],
    ['shrub', 20, 0, 0, 1, 1, 2, { on: 'tower' }], 
  ],
  karst_lagoon: [
    ['palm', 2.6, 20, 420, 1.1, 0.7, 1.2, { y: [0.8, 9] }], ['shrub', 3, 18, 260, 1.2, 0.8, 1.8, { y: [1.0, 9] }], ['broadleaf', 2.4, 18, 200, 1.2, 0.8, 1.8, { y: [1.0, 9] }], ['rock_a', 0.9, 18, 160, 1.2, 0.8, 3, { y: [-1.8, 1.6] }], ['rock_b', 0.9, 18, 160, 1.2, 0.8, 3, { y: [-1.8, 1.6] }],
    ['tree_jungle_b', 4, 0, 0, 1, 0.25, 0.45, { on: 'tower' }], ['shrub', 150, 0, 0, 1, 1.4, 3.8, { on: 'tower' }], ['broadleaf', 30, 0, 0, 1, 1.4, 2.8, { on: 'tower' }], ['vine', 10, 0, 0, 1, 1, 2, { on: 'tower', hang: 1 }],
  ],
  red_canyon: [
    ['shrub_dry', 0.8, 5.6, 26, 1.3, 0.7, 1.6, { clump: 13 }], ['grass_dry', 5, 5.2, 24, 1.5, 0.7, 1.4, { clump: 9 }], ['boulder', 0.3, 6.2, 24, 0.8, 0.4, 2.5, {}], ['rock_a', 0.18, 5.6, 24, 0.9, 0.3, 1.2, {}], ['rock_b', 0.17, 5.6, 24, 0.9, 0.3, 1.2, {}], ['cycad', 0.05, 7, 20, 1, 0.7, 1.2, {}],
    ['shrub_dry', 0.5, 0, 80, 1.6, 0.9, 2, { on: 'rim' }], ['conifer', 0.08, 0, 90, 1.2, 0.3, 0.6, { on: 'rim' }], ['palm', 0.22, 7, 26, 1.4, 0.6, 1, { s: [1600, 2700] }], ['shrub', 1.4, 7, 26, 1.6, 0.8, 1.7, { s: [1590, 2700] }], ['grass', 7, 6, 22, 1.6, 0.9, 1.7, { s: [1590, 2700] }], ['log_b', 0.02, 8, 20, 1, 0.8, 1.2, {}],
  ],
  savanna: [
    ['grass_dry', 95, 5.6, 42, 1.3, 0.9, 2.3, { clump: 17, fill: -0.95, y: [1.1, 60] }], ['grass_dry', 34, 32, 100, 1, 1.4, 2.6, { clump: 40, fill: -0.6, y: [1.1, 60] }], ['grass_dry', 20, 3.6, 6.3, 0.75, 0.3, 0.56, { y: [1.1, 60], clump: 5, fill: -0.2 }],
    ['acacia', 0.09, 13, 60, 1.1, 0.8, 1.5, { y: [1.5, 90] }], ['acacia', 0.42, 45, 420, 1.2, 0.7, 1.7, { y: [1.5, 90], clump: 90, fill: -0.35 }], ['shrub_dry', 1.7, 7.2, 110, 1.4, 0.8, 2.2, { y: [1.3, 60] }], ['shrub', 0.5, 9, 110, 1.3, 0.7, 1.5, { y: [1.3, 60], clump: 30 }], ['cycad', 0.09, 8, 70, 1.4, 0.7, 1.4, { y: [1.3, 60] }],
    ['snag_b', 0.012, 16, 150, 1.2, 0.4, 0.6, { y: [1.5, 60] }], ['boulder', 0.08, 9, 110, 1.3, 0.5, 2.2, {}], ['rock_b', 0.12, 9, 110, 1.3, 0.5, 2, {}], ['stump', 0.02, 8, 60, 1.3, 0.8, 1.3, {}], ['log_b', 0.03, 9, 60, 1.3, 0.8, 1.3, {}],
  ],
  cliff_caves: [
    ['tree_jungle_b', 0.4, 0, 60, 1.7, 0.35, 0.8, { on: 'rim' }], ['shrub', 1.6, 0, 26, 2, 1, 2.6, { on: 'rim' }], ['palm', 0.08, 0, 40, 1.2, 0.6, 0.9, { on: 'rim' }],
    ['shrub', 3.2, 0, 0, 1, 1, 2.6, { on: 'face' }], ['vine', 0.8, 0, 0, 1, 1, 2, { on: 'face', hang: 1 }], ['fern', 1.6, 0, 0, 1, 1.4, 2.8, { on: 'face' }], ['tree_jungle_b', 0.12, 0, 0, 1, 0.22, 0.42, { on: 'face' }],
    ['rock_b', 0.5, 18, 44, 0.9, 0.9, 4, { y: [-3, 3] }], ['rock_a', 0.5, 18, 44, 0.9, 0.9, 4, { y: [-3, 3] }], ['shrub', 34, 0, 0, 1, 1.2, 2.6, { on: 'tower' }], ['vine', 12, 0, 0, 1, 1, 2, { on: 'tower', hang: 1 }],
  ],
  cloud_valley: [
    ['conifer', 5.5, 22, 480, 0.9, 0.6, 1.25, { y: [1.6, 330], slope: 1.7, clump: 60, fill: -0.25 }], ['tree_jungle_a', 2.6, 18, 420, 0.9, 0.7, 1.2, { y: [1.4, 190], slope: 1.4 }], ['tree_jungle_b', 2.8, 14, 420, 0.9, 0.7, 1.3, { y: [1.4, 190], slope: 1.4 }],
    ['shrub', 9, 5, 120, 1, 0.8, 2.6, { s: [930, 1500], y: [60, 190], clump: 22 }], ['conifer', 3, 0, 0, 1, 0.2, 0.4, { on: 'tower' }], ['shrub', 60, 0, 0, 1, 1.4, 3, { on: 'tower' }], ['vine', 9, 0, 0, 1, 1.2, 2.2, { on: 'tower', hang: 1 }],
  ],
  volcano: [
    ['boulder', 0.5, 6, 60, 1.6, 0.4, 2.8, {}], ['rock_d', 0.5, 5.6, 40, 1.6, 0.3, 1.8, {}], ['rock_a', 1.6, 5.4, 26, 1.8, 0.15, 0.7, {}], ['snag', 0.2, 9, 130, 1.4, 0.28, 0.6, { s: [-40, 1490] }], ['snag_b', 0.16, 8, 110, 1.4, 0.35, 0.65, { s: [-40, 1490] }], ['stump', 0.1, 6.5, 70, 1.4, 0.8, 1.7, { s: [0, 1500] }], ['log_b', 0.06, 7.5, 60, 1.4, 0.8, 1.4, { s: [0, 1500] }], ['shrub_dry', 0.25, 5.8, 40, 1.5, 0.5, 1.2, { s: [0, 1500], clump: 15 }], ['grass_dry', 1.2, 5.4, 30, 1.5, 0.5, 1, { s: [0, 1500], clump: 11 }],
  ],
  deep_sea: [
    ['kelp', 3, 21, 80, 1.2, 0.7, 1.4, { ...SEA, clump: 48, fill: 0.12 }], ['sea_grass', 12, 3, 60, 1.1, 0.8, 1.7, { ...SEA, clump: 19, fill: 0.06 }], ['alga', 3.2, 5, 60, 1.3, 0.8, 1.8, { ...SEA, clump: 14, fill: 0.05 }], ['crinoid', 1.5, 6, 70, 1.3, 0.7, 1.5, { ...SEA, clump: 33, fill: 0.02 }],
    ['coral_stag', 3.1, 4, 60, 1.2, 0.9, 2.3, { ...SEA, clump: 26, fill: 0.03 }], ['coral_brain', 1.9, 3, 60, 1.1, 0.5, 2.1, { ...SEA, clump: 26, fill: -0.05 }], ['coral_table', 1.6, 6, 60, 1.2, 0.8, 2, { ...SEA, clump: 26, fill: 0.05 }], ['sponge', 1.8, 5, 60, 1.2, 0.7, 1.9, { ...SEA, clump: 26, fill: 0 }],
    ['rudist', 1.6, 4, 60, 1.3, 0.6, 1.8, { ...SEA, clump: 22, fill: 0.04 }], ['sea_fan', 1.9, 5, 60, 1.2, 0.8, 2, { ...SEA, clump: 26, fill: 0.02 }], ['rock_b', 0.5, 5, 70, 1.2, 0.3, 2.6, SEA], ['rock_a', 0.5, 5, 70, 1.2, 0.3, 2.6, SEA], ['boulder', 0.16, 9, 70, 1.2, 0.5, 2.6, SEA],
    ['coral_stag', 19, 0, 0, 1, 0.7, 1.9, { on: 'tower' }], ['sea_fan', 34, 0, 0, 1, 0.7, 2, { on: 'tower' }], ['alga', 30, 0, 0, 1, 0.8, 2, { on: 'tower' }], ['sponge', 22, 0, 0, 1, 0.7, 1.7, { on: 'tower' }], ['coral_brain', 16, 0, 0, 1, 0.5, 1.3, { on: 'tower' }], ['coral_table', 14, 0, 0, 1, 0.6, 1.5, { on: 'tower' }],
  ],
  polar_night: [
    ['conifer', 0.62, 11, 60, 1.25, 0.32, 0.8, SNOW], ['conifer', 2.6, 40, 420, 1.15, 0.4, 0.95, { ...SNOW, slope: 1, clump: 75, fill: -0.3 }], ['snag', 0.05, 10, 70, 1.2, 0.3, 0.6, SNOW], ['snag_b', 0.05, 10, 60, 1.2, 0.35, 0.6, SNOW],
    ['shrub_dry', 0.9, 6.5, 42, 1.4, 0.5, 1.3, { ...SNOW, clump: 17 }], ['grass_dry', 3, 5.8, 30, 1.4, 0.5, 1.1, { ...SNOW, clump: 12, fill: 0.05 }], ['rock_a', 0.2, 6.5, 50, 1.2, 0.5, 2.2, SNOW], ['boulder', 0.12, 8, 60, 1.2, 0.6, 2.3, SNOW], ['log_b', 0.05, 8, 40, 1.2, 0.8, 1.3, SNOW], ['stump', 0.03, 8, 40, 1.2, 0.8, 1.4, SNOW],
  ],
  garden: [ // r = distance from the middle of the lake sideways; L.free() keeps the meadow open
    ['tree_jungle_a', 0.9, 0, 250, 0.8, 0.8, 1.3, { y: [1, 90], s: [-90, 420] }], ['tree_jungle_b', 1.2, 0, 250, 0.8, 0.8, 1.35, { y: [1, 90], s: [-90, 420] }], ['conifer', 1.6, 60, 330, 0.8, 0.5, 1.1, { y: [5, 160], s: [-140, 520], clump: 60 }],
    ['grass', 820, 0, 118, 1, 0.24, 0.72, { y: [0.45, 14], s: [42, 278], clump: 15, fill: -0.75 }], ['fern', 9, 0, 130, 1, 0.6, 1.6, { y: [0.8, 30], s: [30, 290], clump: 14, fill: 0.1 }], ['shrub', 6, 0, 150, 1, 0.6, 1.9, { y: [0.8, 30], s: [10, 310], clump: 22, fill: 0.08 }], ['broadleaf', 5, 0, 120, 1, 0.7, 1.6, { y: [0.6, 14], s: [40, 280], clump: 13, fill: 0.12 }],
    ['tree_fern', 0.5, 0, 150, 1, 0.7, 1.4, { y: [1, 30], s: [20, 300] }], ['rock_b', 1.1, 0, 90, 1, 0.3, 1.5, { y: [-0.8, 1], s: [60, 260] }], ['rock_a', 1.4, 0, 90, 1, 0.3, 1.4, { y: [-0.8, 1], s: [60, 260] }], ['boulder', 0.2, 0, 120, 1, 0.4, 1.4, { y: [-0.5, 12], s: [40, 280] }],
    ['tree_jungle_b', 0.3, 0, 40, 1.5, 0.45, 0.9, { on: 'rim' }], ['shrub', 2.2, 0, 24, 2, 1, 2.4, { on: 'rim' }], ['shrub', 2, 0, 0, 1, 0.8, 2, { on: 'face' }], ['fern', 1.6, 0, 0, 1, 1.2, 2.4, { on: 'face' }], ['vine', 0.5, 0, 0, 1, 0.8, 1.6, { on: 'face', hang: 1 }],
    ['shrub', 26, 0, 0, 1, 0.7, 1.6, { on: 'tower' }], ['fern', 24, 0, 0, 1, 0.9, 1.8, { on: 'tower' }], ['vine', 6, 0, 0, 1, 0.6, 1.2, { on: 'tower', hang: 1 }],
  ],
  meteor_day: [
    ['snag', 0.28, 10, 130, 1.3, 0.3, 0.7, {}], ['snag_b', 0.24, 9, 120, 1.3, 0.35, 0.75, {}], ['conifer', 0.42, 17, 230, 1.2, 0.45, 0.95, { s: [-40, 1950], clump: 50 }], ['palm', 0.14, 12, 110, 1.3, 0.6, 1, { s: [-40, 1950] }], ['cycad', 0.16, 8.5, 60, 1.4, 0.7, 1.4, { s: [-40, 1950] }],
    ['stump', 0.1, 8, 70, 1.4, 0.8, 1.7, {}], ['log_b', 0.09, 8.5, 60, 1.4, 0.8, 1.5, {}], ['shrub_dry', 1.1, 7.2, 60, 1.5, 0.7, 1.7, { clump: 15 }], ['grass_dry', 22, 6.6, 40, 1.4, 0.7, 1.6, { clump: 13, fill: -0.4 }],
    ['boulder', 0.32, 8, 70, 1.5, 0.4, 2.6, {}], ['rock_d', 0.5, 7, 45, 1.6, 0.3, 1.8, {}], ['rock_a', 1.5, 6.8, 28, 1.8, 0.15, 0.7, {}],
  ],
};

export function sizeOf(kind, kinds) { const k = kinds?.[kind]; return k ? [k.radius, k.height] : KIND_SIZE[kind]; }
// Trees and undergrowth right behind each stage: [kind, count for r = 14, scale0, scale1, spread]
const BACK = {
  jungle_river: [['tree_jungle_a', 7, 0.7, 1.05, 14], ['tree_jungle_b', 8, 0.75, 1.1, 10], ['palm', 5, 0.7, 1.1, 6], ['tree_fern', 9, 0.7, 1.3, 5], ['shrub', 16, 1.1, 2, 5], ['broadleaf', 34, 1, 1.9, 5], ['fern', 40, 1, 2, 5]],
  savanna: [['acacia', 4, 0.8, 1.3, 22], ['shrub_dry', 14, 1.1, 2.2, 9], ['cycad', 5, 0.9, 1.5, 6], ['grass_dry', 130, 1.2, 2.2, 10]],
  red_canyon: [['shrub_dry', 16, 1.1, 2.2, 4], ['cycad', 6, 0.9, 1.5, 4], ['boulder', 7, 1, 1.9, 4], ['palm', 4, 0.6, 0.9, 4]],
  volcano: [['boulder', 14, 1.3, 3.2, 7], ['rock_d', 14, 1.2, 2.6, 6], ['log_b', 5, 0.9, 1.5, 6], ['shrub_dry', 8, 0.9, 1.6, 5]],
};
BACK.meteor_day = [...BACK.volcano, ['snag', 3, 0.35, 0.6, 14], ['grass_dry', 40, 1, 1.8, 8]];
BACK.deep_sea = [['kelp', 7, 0.7, 1.15, 12], ['crinoid', 12, 1, 1.7, 5], ['coral_stag', 12, 1.1, 2, 5], ['coral_table', 6, 1, 1.8, 5], ['sponge', 10, 1, 1.7, 5], ['sea_fan', 12, 1, 1.8, 5], ['coral_brain', 7, 0.8, 1.7, 5]];
BACK.polar_night = [['conifer', 11, 0.3, 0.62, 16], ['shrub_dry', 10, 1.1, 1.8, 6], ['boulder', 5, 0.9, 1.9, 5]];
BACK.floe = [['boulder', 7, 0.6, 1.7, 7], ['rock_a', 6, 0.5, 1.6, 7]]; // stones that the ice carried out
// Groves of the garden: low ones hide a pad from the next, big ones are the old trees at the rim
const GROVE = [[['boulder', 2, 0.9, 1.7, 1.2], ['tree_fern', 2, 0.6, 0.95, 1.6], ['shrub', 6, 0.9, 1.6, 2.2], ['broadleaf', 6, 0.9, 1.5, 2.6], ['fern', 9, 0.9, 1.7, 3]], [['banyan', 1, 1.05, 1.35, 0.1], ['shrub', 9, 1.1, 2.2, 9], ['fern', 14, 1, 2, 10], ['boulder', 2, 0.9, 1.8, 8]]];
BACK.banyan = BACK.karst_lagoon = BACK.jungle_river;
// Closed little forests on rock domes and pillar heads: [kind, count for r = 16, scale0, scale1, clustered, reach in r]
const CROWN = { karst: [['tree_jungle_b', 11, 0.32, 0.6, 1, 0.55], ['tree_jungle_a', 3, 0.28, 0.42, 1, 0.4], ['palm', 4, 0.45, 0.75, 1, 0.65], ['tree_fern', 7, 0.7, 1.2, 0, 0.75], ['shrub', 44, 1.3, 2.9, 0, 0.85], ['broadleaf', 22, 1.3, 2.3, 0, 0.85], ['vine', 9, 0.8, 1.7, 0, 0.95]] };
CROWN.pillar = [['conifer', 8, 0.25, 0.5, 1, 0.7], ['tree_jungle_b', 8, 0.35, 0.6, 1, 0.75], ['shrub', 40, 1.3, 2.8, 0, 0.93], ['broadleaf', 16, 1.3, 2.2, 0, 0.93], ['vine', 12, 0.9, 2, 0, 0.99]];
const REEF = { karst: [['coral_table', 12, 0.8, 1.8, 0, 0.8], ['coral_stag', 26, 0.8, 1.9, 0, 0.9], ['coral_brain', 12, 0.6, 1.6, 0, 0.8], ['sponge', 14, 0.8, 1.7, 0, 0.9], ['sea_fan', 18, 0.9, 1.9, 0, 0.95], ['alga', 22, 0.9, 1.9, 0, 0.9], ['crinoid', 8, 0.9, 1.5, 1, 0.6]] };
const BACK_TABLE = [['tree_jungle_b', 5, 0.3, 0.5, 2], ['palm', 4, 0.4, 0.6, 2], ['shrub', 18, 1, 1.9, 3], ['broadleaf', 16, 1, 1.8, 3], ['fern', 24, 1, 2, 3]]; // on the rock behind the animal
// Whether an instance leaves the corridor volume empty. Trees may roof the path if their crown starts above it.
export function fits(L, kind, x, y, s, scale, kinds, c = {}) {
  const [R0, H0] = sizeOf(kind, kinds), R = R0 * scale, H = H0 * scale, tree = TREES.has(kind);
  if (L.free) return L.free(x, s, R, H, kind === 'banyan');
  for (const q of [s - R, s - R / 2, s, s + R / 2, s + R, clamp(L.drop + 0.1, s - R, s + R)]) { // the corridor jumps in width at the drop
    L.corridor(clamp(q, 0, L.length), c); const w = Math.sqrt(Math.max(0, R * R - (q - s) * (q - s))), gap = Math.abs(x - L.cx(q)) - c.half;
    if (H > 0.6 && L.blocks(x, q, tree && y + H * 0.45 > L.openY(q, x - L.cx(q)) + (kind === 'banyan_arch' ? 9 : 12) ? (kinds?.[kind]?.trunk ?? 0.04 * H0) * scale + 1 : w, y + H)) return false; // hides a stage
    if (y + H < c.minY || y > c.maxY) continue;
    const roof = tree && y + H * 0.5 > c.maxY;
    if (gap < (roof ? Math.min(w, (kinds?.[kind]?.trunk ?? 0.04 * H0) * scale + 0.5) : w)) return false;
  }
  return true;
}

// The banyan hall: giants on both sides, as close to the lane as the views of the stages allow, so that their crowns meet above it. Curtains of aerial roots hang around them, low roots creep onto the track.
function* colonnade(L, kinds, R, k, out, c) {
  const arch = [], air = [], low = [];
  for (let s = -30, side = 1; s < L.drop - 6; s += 9 + 3 * R(), side = -side) {
    yield; const sc = 0.95 + 0.25 * R(), at = (u) => L.cx(s) + side * u; let u = 8.2 + 1.6 * R();
    while (u < 30 && !fits(L, 'banyan_arch', at(u), L.terrainY(at(u), -s), s, sc, kinds, c)) u += 0.8;
    if (u >= 30 || arch.some((t) => Math.hypot(t[0] - at(u), t[2] + s) < 11)) continue;
    const x = at(u); arch.push([x, L.terrainY(x, -s) - 0.15, -s, R() * 6.283, sc]);
    for (let i = 0; i < 9 * k; i++) {
      const an = R() * 6.283, d = 4.5 + 9 * R(), px = x + Math.cos(an) * d, q = s + Math.sin(an) * d, a = 0.86 + 0.2 * R(), y = L.terrainY(px, -q);
      if (q < L.drop - 8 && Math.abs(px - L.cx(q)) < 26 && fits(L, 'aerial', px, y, q, a, kinds, c)) air.push([px, y, -q, R() * 6.283, a]);
    }
    for (let i = 0; i < 2; i++) { const q = s + (R() - 0.5) * 9, v = Math.min(u - 2, 4.2 + 1.2 * R()), px = L.cx(q) + side * v, a = 0.8 + 0.35 * R(); const y = Math.min(L.terrainY(px, -q) - 0.05, ...[-5, 0, 5].map((d) => L.corridor(clamp(q + d, 0, L.length), c).minY - 0.25 * a - 0.03)); low.push([px, y, -q, (side > 0 ? Math.PI : 0) + (R() - 0.5) * 1.6, a]); }
  }
  out.set('banyan_arch', arch.flat()); out.set('aerial', air.flat()); out.set('snake_root', low.flat());
}

// A vine is a curtain 4 m wide and 8 m long. It hangs clear of the rock below its root, or ledges would cut it into dark squares, and all of its root line stays near the rock, or strands hang in the air beside a corner.
// r(y, l) = reach of the rock at height y, l metres to the side; H = length. Returns [reach, share of the scale]: a small vine where the rock is uneven, null where it is too rough.
const hang = (r, y, H) => { for (const k of [1, 0.6, 0.36]) { let m = -1e9, r0 = 1e9; for (const l of [0, -0.13, 0.13, -0.25, 0.25]) { r0 = Math.min(r0, r(y, l * H * k)); for (let i = 0; i <= 6; i++) m = Math.max(m, r(y - H * k * i / 6, l * H * k)); } if (m - r0 < 1) return [m + 0.2, k]; } return null; };
const beside = (t, an, h, l) => { const a = l / Math.max(1, towerRadius(t, an, h)); return towerRadius(t, (an + a + 6.2832) % 6.2832, h) * Math.cos(a); };

export function* scatterLeg(L, kinds, quality = 'high') {
  const out = new Map(), R = rng(L.seed * 131 + 77), k = quality === 'low' ? 0.5 : quality === 'medium' ? 0.75 : 1, water = L.waterY ?? -1e9, c = {};
  let work = 0;
  if (L.id === 'banyan') yield* colonnade(L, kinds, R, k, out, c);
  for (const t of L.stages) if (!t.water) for (const [kind, num, a, b, spread] of t.table ? BACK_TABLE : (t.s > L.drop && L.id === 'polar_night' ? BACK.floe : BACK[L.id]) ?? BACK_TABLE) {
    const list = out.get(kind) ?? out.set(kind, []).get(kind), [r0, h0] = sizeOf(kind, kinds), rock = t.table && L.towers.find((w) => w.flat === t.y && w.s === t.s);
    for (let i = 0, n = Math.round(num * (0.4 + 0.6 * t.r / 14)), tries = 0; i < n && tries < n * 6; tries++) {
      if (!(++work % 40)) yield;
      const sc = a + (b - a) * R(), an = (R() - 0.5) * 3.3, d = t.r + 1.2 + (h0 * sc > 0.6 ? r0 * sc * 0.8 : 0) * (t.table ? 0.5 : 1) + R() * spread, x = t.x + t.side * Math.cos(an) * d, s = t.s + Math.sin(an) * d;
      if (rock && Math.hypot(x - rock.x, s - rock.s) > rock.r * 0.86) continue;
      const y = t.table ? t.y : L.terrainY(x, -s); if (y < water - 0.1 || !fits(L, kind, x, y, s, sc, kinds, c)) continue;
      if (!t.table && (L.near(x, -s).some((w) => Math.hypot(w.x - x, w.s - s) < w.r) || L.walls.some((w) => w.side === t.side && Math.abs(x - L.cx(s)) > w.off(s) - 1) || (L.lava && s < L.lava.s1 + 2 && Math.abs(Math.abs(x - L.cx(s)) - Math.abs(L.lava.u(s, t.side))) < 4.5))) continue;
      list.push(x, y - 0.06 * sc, -s, R() * 6.283, sc); i++;
    }
  }
  for (const g of L.groves ?? []) for (const [kind, num, a, b, spread] of GROVE[g.big]) {
    const list = out.get(kind) ?? out.set(kind, []).get(kind);
    for (let i = 0, tries = 0; i < num && tries < num * 5; tries++) { const an = R() * 6.283, d = Math.sqrt(R()) * spread, x = g.x + Math.cos(an) * d, s = g.s + Math.sin(an) * d, sc = a + (b - a) * R(), y = L.terrainY(x, -s); if (y > 0.5 && fits(L, kind, x, y, s, sc, kinds, c)) { list.push(x, y - 0.06 * sc, -s, R() * 6.283, sc); i++; } }
    yield;
  }
  for (const t of L.towers) if (t.flat) for (const [kind, num, a, b] of [['grass', 380, 0.6, 1.03], ['fern', 110, 0.3, 0.8], ['shrub', 14, 0.15, 0.34], ['rock_a', 10, 0.12, 0.35]]) { // low cover on rock tables, hanging over the rim
    const list = out.get(kind) ?? out.set(kind, []).get(kind);
    for (let i = 0, n = num * k * (t.r / 21) ** 2; i < n; i++) { const an = R() * 6.283, q = towerRadius(t, an, 1), d = q * (i % 4 ? Math.sqrt(R()) * 0.97 : 0.93 + 0.07 * R()), over = Math.max(0, d / q - 0.93) * 6, x = t.x + Math.cos(an) * d, s = t.s - Math.sin(an) * d, y = t.flat - 0.05 - over, sc = a + (b - a) * R(); if (fits(L, kind, x, y, s, sc, kinds, c)) list.push(x, y, -s, R() * 6.283, sc); }
    yield;
  }
  for (const t of L.towers) { // dome height under a point is found by bisection: the radius only shrinks towards the top
    const far = Math.abs(t.x - L.cx(t.s)) > 110 || t.s > L.length + 150, H = t.y1 - t.y0, hub = [0, 1].map(() => [R() * 6.283, Math.sqrt(R()) * 0.35]);
    for (const [kind, num, a, b, cl, reach] of (L.id === 'red_canyon' ? [] : (L.id === 'deep_sea' ? REEF : CROWN)[t.kind] ?? [])) {
      if (far && (kind === 'broadleaf' || kind === 'vine' || kind === 'tree_fern')) continue;
      const list = out.get(kind) ?? out.set(kind, []).get(kind), vine = kind === 'vine';
      for (let i = 0, n = Math.round(num * t.r / 16 * k * (far ? 0.7 : 1)); i < n; i++) {
        if (!(++work % 20)) yield;
        let an = R() * 6.283, q = vine ? reach : Math.sqrt(R()) * reach; if (cl) { const [ha, hr] = hub[i & 1], x = Math.cos(ha) * hr + (R() + R() - 1) * 0.42, z = Math.sin(ha) * hr + (R() + R() - 1) * 0.42; an = (Math.atan2(z, x) + 6.283) % 6.283; q = Math.min(reach, Math.hypot(x, z)); }
        let lo = 0.55, hi = 1; const want = q * towerRadius(t, an, 0.72); for (let j = 0; j < 9; j++) { const m = (lo + hi) / 2; if (towerRadius(t, an, m) > want) lo = m; else hi = m; }
        let sc = a + (b - a) * R(), d = want; if (vine) { const g = hang((v, l) => beside(t, an, clamp((v - t.y0) / H), l), t.y0 + lo * H, sizeOf(kind, kinds)[1] * sc); if (!g) continue; d = g[0]; sc *= g[1]; }
        const h1 = sizeOf(kind, kinds)[1] * sc, x = t.x + Math.cos(an) * d, s = t.s - Math.sin(an) * d, y = t.y0 + lo * H - (vine ? h1 : 0.3 * sc); if (fits(L, kind, x, y, s, sc, kinds, c)) list.push(x, y, -s, vine ? 1.571 - an : R() * 6.283, sc);
      }
    }
  }
  for (const [kind, dens, r0, r1, pw, a, b, o] of T[L.id]) {
    const list = out.get(kind) ?? out.set(kind, []).get(kind);
    const low = (L.surfaceY ? 1.9 : 0.58) / sizeOf(kind, kinds)[1], add = (x, y, s, sc, rot = R() * 6.283) => {
      if (sc > low && low > 0.3 && !TREES.has(kind) && L.blocks(x, s, 0, y + 1e3)) { if ((kind === 'shrub' || kind === 'broadleaf') && R() < 0.8) return; sc = low * (0.6 + 0.4 * R()); if (o.y && kind.startsWith('grass')) for (let i = 0; i < 2; i++) { const a = x + R() * 2 - 1, b = s + R() * 2 - 1, q = low * (0.5 + 0.4 * R()), g = L.terrainY(a, -b); if (Math.abs(g - y) < 0.4 && fits(L, kind, a, g, b, q, kinds, c)) list.push(a, g - 0.03, -b, R() * 6.283, q); } } if (fits(L, kind, x, y, s, sc, kinds, c)) list.push(x, y - 0.04 * sc, -s, rot, sc); };
    if (o.on === 'tower') {
      for (const t of L.towers) if (t.kind !== 'mesa' && t.kind !== 'basalt' && !(t.flat && TREES.has(kind))) {
        const side = Math.abs(t.x - L.cx(t.s)), near = side < 90 ? 1 : 0.5, n = dens * k * near * (t.r / 16);
        for (let i = 0; i < n; i++) {
          if (!(++work % 40)) yield;
          const h = (t.flat ? 0.97 : 1) - (1 - 0.12) * Math.pow(R(), 1.5) * (o.hang ? 0.6 : 1), an = R() * 6.283, r = towerRadius(t, an, h), r2 = towerRadius(t, an, Math.max(0, h - 1.5 / t.h)), y = t.y0 + h * (t.y1 - t.y0);
          const x = t.x + Math.cos(an) * r, z = t.z + Math.sin(an) * r; if (y - t.y < 3 || plantMask(x, y, z, clamp((r2 - r) / 1.5 * 0.34 + t.green + (h > 0.85 ? 0.25 : 0), -1, 1)) < 0.45) continue;
          let sc = (a + (b - a) * R()) * (h < 0.8 ? 0.8 : 1), d = r - 0.35 * sc; if (o.hang) { const g = hang((v, l) => beside(t, an, clamp((v - t.y0) / (t.y1 - t.y0)), l), y, sizeOf(kind, kinds)[1] * sc); if (!g) continue; d = g[0]; sc *= g[1]; }
          add(t.x + Math.cos(an) * d, y - (o.hang ? sizeOf(kind, kinds)[1] * sc : 0.25 * sc), -t.z - Math.sin(an) * d, sc, o.hang ? 1.571 - an : undefined);
        }
      }
      continue;
    }
    if (o.on === 'face') {
      for (const w of L.walls) for (let i = 0, n = dens * k * (w.s1 - w.s0); i < n; i++) {
        if (!(++work % 40)) yield;
        const s = w.s0 + R() * (w.s1 - w.s0), top = w.top(s), y = top * (0.08 + 0.92 * Math.sqrt(R())), rec = {}, d = wallFace(w, s, y, rec), up = clamp((wallFace(w, s, y + 1.5) - d) / 1.5 * 0.34 - 0.12, -1, 1); if (rec.cave > 0.05) continue;
        const x = L.cx(s) + w.side * d; if (plantMask(x, y, -s, up) < 0.5) continue;
        let sc = a + (b - a) * R(), px = x + w.side * 0.35 * sc; if (o.hang) { const g = hang((v, l) => w.side * (L.cx(s) - L.cx(s + l)) - wallFace(w, s + l, v), y, sizeOf(kind, kinds)[1] * sc); if (!g) continue; px = L.cx(s) - w.side * g[0]; sc *= g[1]; }
        add(px, y - (o.hang ? sizeOf(kind, kinds)[1] * sc : 0.25 * sc), s, sc, o.hang ? -w.side * 1.571 : undefined);
      }
      continue;
    }
    const s0 = o.s?.[0] ?? -40, s1 = o.s?.[1] ?? L.length + 120, n = Math.round(dens * k * (s1 - s0));
    for (let i = 0; i < n; i++) {
      if (!(++work % 40)) yield;
      const s = s0 + R() * (s1 - s0), sc = a + (b - a) * R() * (0.6 + 0.4 * R()); let side = R() < 0.5 ? -1 : 1, x, y;
      if (o.on === 'rim') { const w = L.walls[(R() * L.walls.length) | 0]; if (!w || s < w.s0 || s > w.s1) continue; side = w.side; const q = 1.5 + Math.pow(R(), pw) * (r1 - r0), f = wallFace(w, s, w.top(s)), gy = (d) => L.drawnY(L.cx(s) + side * (f + d), -s); x = L.cx(s) + side * (f + q); y = q < w.back ? w.top(s) + 0.5 + (gy(w.back) - 1 - w.top(s)) * clamp((q - 3.2) / (w.back - 3.2)) : gy(q); add(x, y, s, sc); continue; }
      const extra = s > (L.drop || 1e9) && !o.s ? 5 : 0; x = L.cx(s) + side * (r0 + extra + Math.pow(R(), pw) * (r1 - r0));
      if (o.clump && n2(x / o.clump + 40, s / o.clump) < (o.fill ?? -0.12) + R() * 0.2) continue;
      if (L.meadow && TREES.has(kind) && L.meadow(x, -s) > 0.05 && n2(x / 38, s / 38) < 0.42) continue; // open grassland with a few groves
      y = L.drawnY(x, -s); const wy = L.waterY === null ? y : y - water;
      if (o.y ? wy < o.y[0] || wy > o.y[1] + (L.drop && s < L.drop + 20 ? 60 : 0) : wy < 0.4) continue;
      if (Math.abs(x - L.cx(s)) < 11 + 2 * R() && L.slides.some((d) => s > d.s0 - 30 && s < d.s1 + 30)) continue; // nothing to hit beside a slide
      const e = 1.2, sl = Math.hypot(L.terrainY(x + e, -s) - L.terrainY(x - e, -s), L.terrainY(x, -s + e) - L.terrainY(x, -s - e)) / (2 * e); if (sl > (o.slope ?? 0.75)) continue;
      if (L.near(x, -s).some((t) => Math.hypot(t.x - x, t.s - s) < t.r * 1.02)) continue;
      if (L.walls.some((w) => Math.sign(x - L.cx(s)) === w.side && s > w.s0 && s < w.s1 && Math.abs(x - L.cx(s)) > w.off(s) - 1.5)) continue;
      if (L.lava && s < L.lava.s1 + 2 && Math.abs(Math.abs(x - L.cx(s)) - Math.abs(L.lava.u(s, Math.sign(x - L.cx(s))))) < 4.5) continue;
      add(x, y - sl * Math.min(1, sizeOf(kind, kinds)[0] * sc * 0.35) * (TREES.has(kind) ? 0.3 : 1), s, sc); // sink into the slope
    }
  }
  const res = new Map(); for (const [kind, l] of out) if (l.length) res.set(kind, new Float32Array(l)); return res;
}
