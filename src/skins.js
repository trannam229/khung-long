// Coats for every animal that can be ridden. Plain data (menu and tests read it too); src/dino/index.js draws them in the skin shader.
// pattern: 0 baked look, 1 stripes, 2 rosettes, 3 blotches, 4 crust with glowing cracks, 5 metal, 6 iridescent. fine: marks per body length. a, b, c: colours (ground or belly, main, marking).
import { tr } from './lang.js';
export const SKINS = {
  natural: { name: tr('Natural', 'Tự Nhiên'), price: 0, pattern: 0 },
  tiger: { name: tr('Fire Stripes', 'Vằn Lửa'), price: 120, pattern: 1, fine: 1, rough: 0.62, metal: 0, a: '#d9c8a6', b: '#a9581c', c: '#15100c' },
  snow: { name: tr('Snow Spots', 'Đốm Tuyết'), price: 200, pattern: 2, fine: 1, rough: 0.68, metal: 0, a: '#d6d1c6', b: '#96908a', c: '#26221f' },
  frog: { name: tr('Poison Blue', 'Lam Độc'), price: 320, pattern: 3, fine: 1, rough: 0.27, metal: 0, a: '#36b4ef', b: '#0a43b8', c: '#07080d' },
  lava: { name: tr('Lava', 'Dung Nham'), price: 480, pattern: 4, fine: 1, rough: 0.86, metal: 0, a: '#4a3c36', b: '#171312', c: '#ff4a0a' },
  gold: { name: tr('Gold', 'Hoàng Kim'), price: 700, pattern: 5, fine: 1, rough: 0.30, metal: 1, a: '#ffd277', b: '#d98a1f', c: '#4a2208' },
  aurora: { name: tr('Aurora', 'Cực Quang'), price: 900, pattern: 6, fine: 1, rough: 0.30, metal: 0.75, a: '#0b1a2c', b: '#35f0b0', c: '#6a35e0' },
};
