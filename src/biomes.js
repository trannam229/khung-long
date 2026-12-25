// Shared route data: the graph the player explores. Distances in metres along the leg (s).
// mode 'run' = mount gallops on the ground, 'fly' = airborne. A fly section after a run section starts at a cliff/ramp.
// cruise: resting flight height as a share of the corridor.
// cast: who stands on the leg's stages, by stage size: [species, count, act]. T* = tables of rock in the air, W = open water. Acts are played in game/herd.js.
// packs: [species, count] groups that gallop beside the player in turn; air: number of pteranodons that fly along, rest: seconds one stays away; chase: who hunts the player (plan.js BEATS); far: [species, count] in the distance.
export const START = 'jungle_river';
export const BIOMES = {
  jungle_river: {
    name: 'Sông Rừng Rậm', sub: 'Jungle River', length: 1300, sky: 'kloofendal_48d_partly_cloudy_puresky',
    sections: [{ to: 1300, mode: 'fly' }],
    obstacles: ['log_low', 'branch_high', 'rock_pillar', 'vine'],
    cruise: 0.24, air: 4, rest: 2.5,
    cast: { L: [['brachiosaurus', 2, 'sweep'], ['parasaurolophus', 4, 'drink'], ['brachiosaurus', 1, 'sweep'], ['brachiosaurus', 2, 'sweep']], M: [['spinosaurus', 1, 'walk'], ['parasaurolophus', 3, 'drink'], ['spinosaurus', 1, 'drink'], ['parasaurolophus', 3, 'aside']], S: [['parasaurolophus', 1, 'drink']] },
    packs: [], far: [['brachiosaurus', 2]],
    next: ['banyan', 'karst_lagoon'],
  },
  banyan: {
    name: 'Rừng Đa Cổ Thụ', sub: 'Ancient Banyan Forest', length: 1100, sky: 'kloofendal_28d_misty_puresky',
    sections: [{ to: 820, mode: 'run' }, { to: 1100, mode: 'fly' }],
    obstacles: ['log', 'root', 'branch_low', 'rock', 'stump', 'vine', 'log_low', 'branch_high'],
    cruise: 0.3, air: 4, rest: 3,
    cast: { L: [['stegosaurus', 2, 'spar']], M: [['stegosaurus', 2, 'aside'], ['ankylosaurus', 1, 'walk'], ['parasaurolophus', 3, 'join'], ['stegosaurus', 2, 'spar'], ['ankylosaurus', 2, 'spar']], S: [['velociraptor', 4, 'join'], ['ankylosaurus', 1, 'aside']] },
    packs: [['parasaurolophus', 4], ['velociraptor', 5], ['parasaurolophus', 3], ['velociraptor', 4]], far: [],
    next: ['red_canyon', 'savanna'],
  },
  karst_lagoon: {
    name: 'Vịnh Đá Vôi', sub: 'Karst Lagoon', length: 1500, sky: 'kloofendal_48d_partly_cloudy_puresky',
    sections: [{ to: 1500, mode: 'fly' }],
    obstacles: ['rock_pillar', 'arch', 'flock'],
    cruise: 0.24, air: 6, rest: 2.5,
    cast: { W: [['elasmosaurus', 2, 'rise']], L: [['brachiosaurus', 2, 'sweep'], ['spinosaurus', 1, 'drink']], TM: [['pteranodon', 4, 'perch']], TS: [['pteranodon', 3, 'perch']] },
    packs: [], far: [['brachiosaurus', 2]],
    next: ['cliff_caves', 'savanna'],
  },
  red_canyon: {
    name: 'Hẻm Núi Đỏ', sub: 'Red Canyon', length: 1200, sky: 'kloofendal_48d_partly_cloudy_puresky',
    sections: [{ to: 700, mode: 'run' }, { to: 1200, mode: 'fly' }],
    obstacles: ['log', 'rock', 'branch_low', 'rockfall', 'arch', 'rock_pillar'],
    cruise: 0.25, air: 5, rest: 2.5,
    cast: { L: [['parasaurolophus', 4, 'join'], ['ankylosaurus', 3, 'aside']], M: [['ankylosaurus', 2, 'spar'], ['parasaurolophus', 3, 'join'], ['ankylosaurus', 2, 'aside'], ['parasaurolophus', 3, 'drink']], S: [['ankylosaurus', 2, 'aside'], ['velociraptor', 4, 'join']], TS: [['pteranodon', 3, 'perch']] },
    chase: 'tyrannosaurus', packs: [['parasaurolophus', 4], ['velociraptor', 5]], far: [],
    next: ['cloud_valley', 'volcano'],
  },
  savanna: {
    name: 'Thảo Nguyên Đại Đàn', sub: 'Great Herd Savanna', length: 1300, sky: 'qwantani_sunset_puresky',
    sections: [{ to: 900, mode: 'run' }, { to: 1300, mode: 'fly' }],
    obstacles: ['rock', 'log', 'stump', 'dino_crossing', 'rock_pillar', 'flock'],
    cruise: 0.22, air: 4, rest: 3,
    cast: { L: [['brachiosaurus', 2, 'sweep'], ['triceratops', 4, 'spar'], ['parasaurolophus', 4, 'join'], ['brachiosaurus', 1, 'sweep']], M: [['triceratops', 2, 'spar'], ['parasaurolophus', 3, 'join'], ['triceratops', 2, 'aside']], S: [['triceratops', 1, 'walk'], ['parasaurolophus', 1, 'join']] },
    chase: 'tyrannosaurus', packs: [['triceratops', 6], ['parasaurolophus', 4]], far: [['brachiosaurus', 3], ['triceratops', 4]],
    next: ['cloud_valley', 'volcano'],
  },
  cliff_caves: {
    name: 'Vách Hang Dực Long', sub: 'Pterosaur Cliffs', length: 1300, sky: 'kloofendal_28d_misty_puresky',
    sections: [{ to: 1300, mode: 'fly' }],
    obstacles: ['rock_pillar', 'arch', 'flock', 'stalactite'],
    cruise: 0.24, air: 6, rest: 2,
    cast: { W: [['elasmosaurus', 2, 'rise']], TM: [['pteranodon', 4, 'perch']], TS: [['pteranodon', 3, 'perch']], TL: [['pteranodon', 5, 'perch']] },
    packs: [], far: [],
    next: ['cloud_valley', 'volcano'],
  },
  cloud_valley: {
    name: 'Thung Lũng Mây', sub: 'Valley of Clouds', length: 1500, sky: 'kloofendal_28d_misty_puresky',
    sections: [{ to: 1500, mode: 'fly' }],
    obstacles: ['rock_pillar', 'flock', 'arch'],
    cruise: 0.28, air: 6, rest: 2.5,
    cast: { TL: [['brachiosaurus', 2, 'sweep'], ['triceratops', 3, 'spar'], ['brachiosaurus', 1, 'sweep'], ['stegosaurus', 3, 'aside']], TM: [['triceratops', 2, 'spar'], ['stegosaurus', 2, 'spar']], TS: [['pteranodon', 3, 'perch'], ['stegosaurus', 1, 'walk']] },
    packs: [], far: [['triceratops', 3], ['brachiosaurus', 3]],
    next: [],
  },
  volcano: {
    name: 'Miệng Núi Lửa', sub: 'The Last Volcano', length: 1300, sky: 'qwantani_dusk_2_puresky',
    sections: [{ to: 600, mode: 'run' }, { to: 1300, mode: 'fly' }],
    obstacles: ['rock', 'log', 'lava_crack', 'lava_bomb', 'rock_pillar', 'arch'],
    cruise: 0.22, air: 5, rest: 2.5,
    cast: { L: [['triceratops', 3, 'join'], ['tyrannosaurus', 1, 'walk'], ['triceratops', 2, 'spar']], M: [['triceratops', 2, 'spar'], ['tyrannosaurus', 1, 'walk'], ['triceratops', 2, 'join']], S: [['velociraptor', 4, 'join'], ['triceratops', 1, 'aside']], TS: [['pteranodon', 3, 'perch']] },
    chase: 'tyrannosaurus', packs: [['triceratops', 4], ['velociraptor', 6]], far: [],
    next: [],
  },
};
export const SPECIES = {
  pteranodon: { name: 'Dực Long Không Răng', sub: 'Pteranodon', fact: 'Sải cánh tới 6-7 mét, không có răng, ăn cá.', size: 'Sải cánh 6 m', period: 'Phấn Trắng muộn' },
  brachiosaurus: { name: 'Thằn Lằn Tay Dài', sub: 'Brachiosaurus', fact: 'Chân trước dài hơn chân sau, đầu cao ngang toà nhà bốn tầng.', size: 'Dài 22 m', period: 'Jura muộn' },
  triceratops: { name: 'Khủng Long Ba Sừng', sub: 'Triceratops', fact: 'Hộp sọ dài hơn 2 mét, thuộc loại lớn nhất trong các loài trên cạn.', size: 'Dài 8,5 m', period: 'Phấn Trắng muộn' },
  tyrannosaurus: { name: 'Khủng Long Bạo Chúa', sub: 'Tyrannosaurus rex', fact: 'Lực cắn mạnh bậc nhất trong các loài động vật trên cạn.', size: 'Dài 12,5 m', period: 'Phấn Trắng muộn' },
  velociraptor: { name: 'Khủng Long Ăn Thịt Nhanh', sub: 'Velociraptor', fact: 'Có lông vũ, chỉ to bằng một con gà tây lớn.', size: 'Dài 2 m', period: 'Phấn Trắng muộn' },
  stegosaurus: { name: 'Khủng Long Phiến Sừng', sub: 'Stegosaurus', fact: 'Đuôi mang bốn gai dài để tự vệ.', size: 'Dài 8 m', period: 'Jura muộn' },
  parasaurolophus: { name: 'Khủng Long Mào Ống', sub: 'Parasaurolophus', fact: 'Mào rỗng có thể khuếch đại tiếng gọi như kèn.', size: 'Dài 9 m', period: 'Phấn Trắng muộn' },
  ankylosaurus: { name: 'Khủng Long Bọc Giáp', sub: 'Ankylosaurus', fact: 'Chuỳ đuôi có thể đập gãy xương đối thủ.', size: 'Dài 7 m', period: 'Phấn Trắng muộn' },
  spinosaurus: { name: 'Thằn Lằn Gai', sub: 'Spinosaurus', fact: 'Buồm lưng cao hơn 1,5 mét, sống gần nước và săn cá.', size: 'Dài 14 m', period: 'Phấn Trắng' },
  elasmosaurus: { name: 'Thằn Lằn Cổ Rắn', sub: 'Elasmosaurus', fact: 'Bò sát biển, không phải khủng long. Cổ có hơn 70 đốt sống.', size: 'Dài 10 m', period: 'Phấn Trắng muộn' },
};
