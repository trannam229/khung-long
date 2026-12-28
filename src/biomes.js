import { VI, tr } from './lang.js';
// Shared route data: the regions the player explores. Distances in metres along the leg (s).
// mode 'run' = mount gallops on the ground, 'fly' = airborne. A fly section after a run section starts at a cliff/ramp.
// cruise: resting flight height as a share of the corridor.
// cast: who stands on the leg's stages, by stage size: [species, count, act]. T* = tables of rock in the air, W = open water. Acts are played in game/herd.js.
// roof: metres over the ground that the eyes of a rider may reach under leaves and arches of rock. Only the Brachiosaurus comes near it and carries its neck lower there.
// packs: [species, count] groups that gallop beside the player in turn; air: number of pteranodons that fly along, rest: seconds one stays away; chase: who hunts the player (plan.js BEATS); far: [species, count] in the distance; swarm: [species, count, metres to the next] insects in the air beside the way.
// block: big animals that stand in the way until the skill drives them off, on foot (run) and in the air or water (fly), in turn (plan.js).
// A region holds six or seven species at most: each one is some 60 MB of skin on the graphics card.
export const START = 'jungle_river';
export const LEGS = 4; // regions in one ride; each fork offers two random ones the ride has not been to
export const BIOMES = {
  jungle_river: {
    name: 'Sông Rừng Rậm', sub: 'Jungle River', length: 2800, sky: 'kloofendal_48d_partly_cloudy_puresky',
    sections: [{ to: 2800, mode: 'fly' }],
    obstacles: ['log_low', 'branch_high', 'rock_pillar', 'vine'],
    cruise: 0.24, air: 4, rest: 2.5,
    cast: { L: [['brachiosaurus', 2, 'sweep'], ['parasaurolophus', 4, 'drink'], ['brachiosaurus', 1, 'sweep'], ['brachiosaurus', 2, 'sweep']], M: [['spinosaurus', 1, 'walk'], ['deinosuchus', 1, 'walk'], ['parasaurolophus', 3, 'drink'], ['spinosaurus', 1, 'drink'], ['deinosuchus', 2, 'aside'], ['parasaurolophus', 3, 'aside']], S: [['deinosuchus', 1, 'aside'], ['parasaurolophus', 1, 'drink']] },
    packs: [], far: [['brachiosaurus', 2]], swarm: [['meganeura', 5, 420]], block: { fly: ['pteranodon'] },
  },
  banyan: {
    name: 'Rừng Đa Cổ Thụ', sub: 'Banyan Forest', length: 2400, roof: 10, sky: 'kloofendal_28d_misty_puresky',
    sections: [{ to: 1840, mode: 'run' }, { to: 2400, mode: 'fly' }],
    obstacles: ['log', 'root', 'branch_low', 'rock', 'stump', 'vine', 'log_low', 'branch_high'],
    cruise: 0.3, air: 4, rest: 3,
    cast: { L: [['stegosaurus', 2, 'spar']], M: [['therizinosaurus', 1, 'walk'], ['parasaurolophus', 3, 'join'], ['stegosaurus', 2, 'aside'], ['therizinosaurus', 2, 'aside']], S: [['smilodon', 2, 'join'], ['parasaurolophus', 1, 'drink'], ['deinosuchus', 1, 'aside']] },
    packs: [['smilodon', 3], ['parasaurolophus', 3]], far: [], swarm: [['meganeura', 5, 380]], block: { run: ['therizinosaurus', 'deinosuchus', 'stegosaurus'] },
  },
  karst_lagoon: {
    name: 'Vịnh Đá Vôi', sub: 'Karst Lagoon', length: 3000, sky: 'kloofendal_48d_partly_cloudy_puresky',
    sections: [{ to: 3000, mode: 'fly' }],
    obstacles: ['rock_pillar', 'arch', 'flock'],
    cruise: 0.24, air: 6, rest: 2.5,
    cast: { W: [['elasmosaurus', 2, 'rise'], ['cretoxyrhina', 1, 'fin']], L: [['brachiosaurus', 2, 'sweep'], ['deinosuchus', 2, 'aside'], ['spinosaurus', 1, 'drink']], TM: [['pteranodon', 4, 'perch']], TS: [['pteranodon', 3, 'perch']] },
    packs: [], far: [['brachiosaurus', 2]], block: { fly: ['pteranodon'] },
  },
  red_canyon: {
    name: 'Hẻm Núi Đỏ', sub: 'Red Canyon', length: 2600, roof: 13.2, sky: 'kloofendal_48d_partly_cloudy_puresky',
    sections: [{ to: 1560, mode: 'run' }, { to: 2600, mode: 'fly' }],
    obstacles: ['log', 'rock', 'branch_low', 'rockfall', 'arch', 'rock_pillar'],
    cruise: 0.25, air: 5, rest: 2.5,
    cast: { L: [['parasaurolophus', 4, 'join'], ['ankylosaurus', 3, 'aside']], M: [['ankylosaurus', 2, 'spar'], ['parasaurolophus', 3, 'join'], ['ankylosaurus', 2, 'aside'], ['parasaurolophus', 3, 'drink']], S: [['dimetrodon', 2, 'aside'], ['ankylosaurus', 2, 'aside'], ['gallimimus', 4, 'join']], TS: [['pteranodon', 3, 'perch']] },
    chase: 'tyrannosaurus', packs: [['gallimimus', 6], ['parasaurolophus', 4]], far: [], block: { run: ['carnotaurus', 'ankylosaurus'], fly: ['pteranodon'] },
  },
  savanna: {
    name: 'Thảo Nguyên Đại Đàn', sub: 'Great Herd Savanna', length: 2800, sky: 'qwantani_sunset_puresky',
    sections: [{ to: 1900, mode: 'run' }, { to: 2800, mode: 'fly' }],
    obstacles: ['rock', 'log', 'stump', 'dino_crossing', 'rock_pillar', 'flock'],
    cruise: 0.22, air: 4, rest: 3,
    cast: { L: [['brachiosaurus', 2, 'sweep'], ['triceratops', 4, 'spar'], ['gallimimus', 5, 'join'], ['brachiosaurus', 1, 'sweep']], M: [['triceratops', 2, 'spar'], ['gallimimus', 4, 'join'], ['deinosuchus', 2, 'aside'], ['triceratops', 2, 'aside']], S: [['smilodon', 3, 'join'], ['triceratops', 1, 'walk'], ['gallimimus', 2, 'join']] },
    chase: 'tyrannosaurus', packs: [['gallimimus', 7], ['smilodon', 4], ['triceratops', 6]], far: [['brachiosaurus', 3], ['triceratops', 4]], block: { run: ['triceratops', 'deinosuchus'], fly: ['pteranodon'] },
  },
  cliff_caves: {
    name: 'Vách Hang Dực Long', sub: 'Pterosaur Cliffs', length: 2800, sky: 'kloofendal_28d_misty_puresky',
    sections: [{ to: 2800, mode: 'fly' }],
    obstacles: ['rock_pillar', 'arch', 'flock', 'stalactite'],
    cruise: 0.24, air: 6, rest: 2,
    cast: { W: [['elasmosaurus', 2, 'rise'], ['cretoxyrhina', 1, 'fin']], TM: [['pteranodon', 4, 'perch']], TS: [['pteranodon', 3, 'perch']], TL: [['pteranodon', 5, 'perch']] },
    packs: [], far: [], block: { fly: ['pteranodon'] },
  },
  cloud_valley: {
    name: 'Thung Lũng Mây', sub: 'Valley of Clouds', length: 3000, sky: 'kloofendal_28d_misty_puresky',
    sections: [{ to: 3000, mode: 'fly' }],
    obstacles: ['rock_pillar', 'flock', 'arch'],
    cruise: 0.28, air: 6, rest: 2.5,
    cast: { TL: [['brachiosaurus', 2, 'sweep'], ['triceratops', 3, 'spar'], ['brachiosaurus', 1, 'sweep'], ['stegosaurus', 3, 'aside']], TM: [['pachycephalosaurus', 2, 'spar'], ['therizinosaurus', 2, 'spar'], ['stegosaurus', 2, 'spar']], TS: [['pteranodon', 3, 'perch'], ['pachycephalosaurus', 2, 'spar'], ['therizinosaurus', 1, 'walk']] },
    packs: [], far: [['triceratops', 3], ['brachiosaurus', 3]], block: { fly: ['pteranodon'] },
  },
  volcano: {
    name: 'Miệng Núi Lửa', sub: 'The Last Volcano', length: 2800, sky: 'qwantani_dusk_2_puresky',
    sections: [{ to: 1500, mode: 'run' }, { to: 2800, mode: 'fly' }],
    obstacles: ['rock', 'log', 'lava_crack', 'lava_bomb', 'rock_pillar', 'arch'],
    cruise: 0.22, air: 5, rest: 2.5,
    cast: { L: [['triceratops', 3, 'join'], ['tyrannosaurus', 1, 'walk'], ['triceratops', 2, 'spar']], M: [['triceratops', 2, 'spar'], ['carnotaurus', 1, 'walk'], ['triceratops', 2, 'join']], S: [['dimetrodon', 2, 'aside'], ['velociraptor', 4, 'join'], ['triceratops', 1, 'aside']], TS: [['pteranodon', 3, 'perch']] },
    chase: 'tyrannosaurus', packs: [['triceratops', 4], ['velociraptor', 6]], far: [], block: { run: ['carnotaurus', 'triceratops'], fly: ['pteranodon'] },
  },
  deep_sea: { // under water: flying is swimming. swim: water rules, flyer: who keeps the rider company
    name: 'Đáy Biển Cổ Đại', sub: 'Ancient Sea', length: 2800, sky: 'kloofendal_28d_misty_puresky', swim: true, flyer: 'ophthalmosaurus',
    sections: [{ to: 2800, mode: 'fly' }],
    obstacles: ['rock_pillar', 'arch', 'vine', 'flock'],
    cruise: 0.26, air: 4, rest: 3,
    cast: { L: [['mosasaurus', 1, 'cruise'], ['cretoxyrhina', 2, 'cruise'], ['elasmosaurus', 2, 'cruise'], ['archelon', 2, 'cruise']], M: [['archelon', 1, 'cruise'], ['cretoxyrhina', 1, 'cruise'], ['parapuzosia', 4, 'cruise'], ['elasmosaurus', 1, 'cruise']], S: [['parapuzosia', 3, 'cruise'], ['archelon', 1, 'cruise']] },
    packs: [], far: [['elasmosaurus', 2], ['cretoxyrhina', 2], ['mosasaurus', 1]], block: { fly: ['mosasaurus', 'cretoxyrhina'] },
  },
  polar_night: {
    name: 'Xứ Băng Cực Quang', sub: 'Polar Night', length: 2800, sky: 'qwantani_dusk_2_puresky',
    sections: [{ to: 1860, mode: 'run' }, { to: 2800, mode: 'fly' }],
    obstacles: ['log', 'rock', 'branch_low', 'stump', 'rock_pillar', 'arch'],
    cruise: 0.24, air: 4, rest: 3,
    cast: { L: [['mammoth', 3, 'join'], ['edmontosaurus', 4, 'join'], ['pachyrhinosaurus', 3, 'spar'], ['mammoth', 3, 'aside'], ['edmontosaurus', 3, 'aside']], M: [['pachyrhinosaurus', 2, 'spar'], ['mammoth', 2, 'aside'], ['edmontosaurus', 3, 'join'], ['pachyrhinosaurus', 2, 'aside']], S: [['troodon', 4, 'join'], ['pachyrhinosaurus', 1, 'walk']] },
    chase: 'nanuqsaurus', packs: [['edmontosaurus', 4], ['troodon', 5], ['mammoth', 4]], far: [['mammoth', 4], ['edmontosaurus', 3], ['pachyrhinosaurus', 3]], block: { run: ['mammoth', 'pachyrhinosaurus'], fly: ['pteranodon'] },
  },
  meteor_day: { // panic: every animal flees and rocks fall from the sky, see game/doom.js
    name: 'Ngày Thiên Thạch', sub: 'Day of the Impact', length: 2800, sky: 'qwantani_dusk_2_puresky', panic: true,
    sections: [{ to: 1950, mode: 'run' }, { to: 2800, mode: 'fly' }],
    obstacles: ['chasm', 'meteor', 'chasm', 'log', 'rock', 'branch_low', 'rock_pillar', 'flock'],
    cruise: 0.24, air: 5, rest: 2,
    cast: { L: [['triceratops', 4, 'flee'], ['parasaurolophus', 4, 'flee'], ['brachiosaurus', 2, 'flee']], M: [['parasaurolophus', 3, 'flee'], ['triceratops', 2, 'flee'], ['tyrannosaurus', 1, 'flee']], S: [['pachycephalosaurus', 3, 'flee'], ['triceratops', 1, 'flee']] },
    packs: [['pachycephalosaurus', 5], ['parasaurolophus', 4], ['triceratops', 6]], far: [['brachiosaurus', 2]],
  },
};
if (!VI) for (const b of Object.values(BIOMES)) b.name = b.sub; // sub: the English name
export const SPECIES = {
  pteranodon: { name: tr('Pteranodon', 'Dực Long Không Răng'), sub: tr('Pteranodon longiceps', 'Pteranodon'), fact: tr('Wingspan of 6 to 7 meters, no teeth at all, lived on fish.', 'Sải cánh tới 6-7 mét, không có răng, ăn cá.'), size: tr('Wingspan 6 m', 'Sải cánh 6 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  brachiosaurus: { name: tr('Brachiosaurus', 'Thằn Lằn Tay Dài'), sub: tr('Brachiosaurus altithorax', 'Brachiosaurus'), fact: tr('Front legs longer than the back ones, head as high as a four-story house.', 'Chân trước dài hơn chân sau, đầu cao ngang toà nhà bốn tầng.'), size: tr('22 m long', 'Dài 22 m'), period: tr('Late Jurassic', 'Jura muộn') },
  triceratops: { name: tr('Triceratops', 'Khủng Long Ba Sừng'), sub: tr('Triceratops horridus', 'Triceratops'), fact: tr('Its skull was over 2 meters long, among the largest of any land animal.', 'Hộp sọ dài hơn 2 mét, thuộc loại lớn nhất trong các loài trên cạn.'), size: tr('8.5 m long', 'Dài 8,5 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  tyrannosaurus: { name: tr('T. rex', 'Khủng Long Bạo Chúa'), sub: tr('Tyrannosaurus rex', 'Tyrannosaurus rex'), fact: tr('One of the strongest bites of any land animal.', 'Lực cắn mạnh bậc nhất trong các loài động vật trên cạn.'), size: tr('12.5 m long', 'Dài 12,5 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  velociraptor: { name: tr('Velociraptor', 'Khủng Long Ăn Thịt Nhanh'), sub: tr('Velociraptor mongoliensis', 'Velociraptor'), fact: tr('Had feathers and was only as big as a large turkey.', 'Có lông vũ, chỉ to bằng một con gà tây lớn.'), size: tr('2 m long', 'Dài 2 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  stegosaurus: { name: tr('Stegosaurus', 'Khủng Long Phiến Sừng'), sub: tr('Stegosaurus stenops', 'Stegosaurus'), fact: tr('Four long spikes on the tail kept attackers away.', 'Đuôi mang bốn gai dài để tự vệ.'), size: tr('8 m long', 'Dài 8 m'), period: tr('Late Jurassic', 'Jura muộn') },
  parasaurolophus: { name: tr('Parasaurolophus', 'Khủng Long Mào Ống'), sub: tr('Parasaurolophus walkeri', 'Parasaurolophus'), fact: tr('The hollow crest could make its call louder, like a horn.', 'Mào rỗng có thể khuếch đại tiếng gọi như kèn.'), size: tr('9 m long', 'Dài 9 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  ankylosaurus: { name: tr('Ankylosaurus', 'Khủng Long Bọc Giáp'), sub: tr('Ankylosaurus magniventris', 'Ankylosaurus'), fact: tr('A blow of its tail club could break bones.', 'Chuỳ đuôi có thể đập gãy xương đối thủ.'), size: tr('7 m long', 'Dài 7 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  spinosaurus: { name: tr('Spinosaurus', 'Thằn Lằn Gai'), sub: tr('Spinosaurus aegyptiacus', 'Spinosaurus'), fact: tr('A sail over 1.5 meters high. It lived near water and hunted fish.', 'Buồm lưng cao hơn 1,5 mét, sống gần nước và săn cá.'), size: tr('14 m long', 'Dài 14 m'), period: tr('Cretaceous', 'Phấn Trắng') },
  elasmosaurus: { name: tr('Elasmosaurus', 'Thằn Lằn Cổ Rắn'), sub: tr('Elasmosaurus platyurus', 'Elasmosaurus'), fact: tr('A marine reptile, not a dinosaur. Its neck had more than 70 vertebrae.', 'Bò sát biển, không phải khủng long. Cổ có hơn 70 đốt sống.'), size: tr('10 m long', 'Dài 10 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  mosasaurus: { name: tr('Mosasaurus', 'Thương Long'), sub: tr('Mosasaurus hoffmannii', 'Mosasaurus'), fact: tr('A marine reptile related to lizards and snakes. Its tail had a fin like a shark.', 'Bò sát biển, họ hàng của thằn lằn và rắn. Đuôi có vây như đuôi cá mập.'), size: tr('13 m long', 'Dài 13 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  ophthalmosaurus: { name: tr('Ophthalmosaurus', 'Ngư Long Mắt To'), sub: tr('Ophthalmosaurus icenicus', 'Ophthalmosaurus'), fact: tr('Eyes over 20 cm wide for hunting in dark water.', 'Mắt rộng hơn 20 cm để săn mồi ở vùng nước tối.'), size: tr('5 m long', 'Dài 5 m'), period: tr('Jurassic', 'Jura') },
  archelon: { name: tr('Archelon', 'Rùa Biển Khổng Lồ'), sub: tr('Archelon ischyros', 'Archelon'), fact: tr('The largest turtle known. Leathery skin covered its shell instead of hard plates.', 'Loài rùa lớn nhất từng biết, mai phủ da dai thay vì vảy cứng.'), size: tr('4.5 m long', 'Dài 4,5 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  parapuzosia: { name: tr('Parapuzosia', 'Cúc Đá Khổng Lồ'), sub: tr('Parapuzosia seppenradensis', 'Parapuzosia'), fact: tr('A relative of squid that lived in a coiled shell almost 2 meters wide.', 'Họ hàng của mực, sống trong vỏ xoắn rộng gần 2 mét.'), size: tr('Shell 1.8 m wide', 'Vỏ rộng 1,8 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  nanuqsaurus: { name: tr('Nanuqsaurus', 'Bạo Chúa Bắc Cực'), sub: tr('Nanuqsaurus hoglundi', 'Nanuqsaurus'), fact: tr('A relative of T. rex from Alaska, where winter stays dark for months. Its coat of feathers is a guess.', 'Họ hàng của T. rex, sống ở Alaska nơi mùa đông tối hàng tháng. Bộ lông là phỏng đoán.'), size: tr('8 m long', 'Dài 8 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  pachyrhinosaurus: { name: tr('Pachyrhinosaurus', 'Khủng Long Mũi Dày'), sub: tr('Pachyrhinosaurus canadensis', 'Pachyrhinosaurus'), fact: tr('A thick mass of bone sat on its nose instead of a horn.', 'Trên mũi là một khối xương dày thay cho sừng.'), size: tr('6 m long', 'Dài 6 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  edmontosaurus: { name: tr('Edmontosaurus', 'Khủng Long Mỏ Vịt'), sub: tr('Edmontosaurus regalis', 'Edmontosaurus'), fact: tr('Lived in large herds and may have stayed in the Arctic all winter.', 'Sống thành đàn lớn, có thể ở lại Bắc Cực cả mùa đông.'), size: tr('9 m long', 'Dài 9 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  troodon: { name: tr('Troodon', 'Thợ Săn Đêm'), sub: tr('Troodon formosus', 'Troodon'), fact: tr('Big eyes and a large brain for its size, good for long polar nights.', 'Mắt to và não lớn so với cơ thể, hợp với đêm dài vùng cực.'), size: tr('2.5 m long', 'Dài 2,5 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  deinosuchus: { name: tr('Deinosuchus', 'Cá Sấu Khổng Lồ'), sub: tr('Deinosuchus riograndensis', 'Deinosuchus'), fact: tr('A giant relative of crocodiles, not a dinosaur. Its bite marks were found on dinosaur bones.', 'Họ hàng khổng lồ của cá sấu, không phải khủng long. Vết răng của nó còn in trên xương khủng long.'), size: tr('10 m long', 'Dài 10 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  dimetrodon: { name: tr('Dimetrodon', 'Thú Buồm Cổ Đại'), sub: tr('Dimetrodon limbatus', 'Dimetrodon'), fact: tr('Nearer to mammals than to dinosaurs, and gone long before the first dinosaur.', 'Gần với thú hơn là khủng long, biến mất từ lâu trước khi có con khủng long đầu tiên.'), size: tr('3 m long', 'Dài 3 m'), period: tr('Early Permian', 'Permi sớm') },
  mammoth: { name: tr('Woolly Mammoth', 'Voi Ma Mút'), sub: tr('Mammuthus primigenius', 'Mammuthus primigenius'), fact: tr('A mammal related to elephants. Long hair over thick wool kept out the cold.', 'Động vật có vú, họ hàng của voi. Lông dài phủ ngoài lớp len dày để chống rét.'), size: tr('3 m tall', 'Cao 3 m'), period: tr('Ice Age', 'Kỷ Băng Hà') },
  smilodon: { name: tr('Smilodon', 'Hổ Răng Kiếm'), sub: tr('Smilodon populator', 'Smilodon'), fact: tr('A cat, but not a tiger. Its canine teeth were up to 28 cm long, root included.', 'Thuộc họ mèo nhưng không phải hổ. Răng nanh dài tới 28 cm, tính cả chân răng.'), size: tr('2 m long', 'Dài 2 m'), period: tr('Ice Age', 'Kỷ Băng Hà') },
  cretoxyrhina: { name: tr('Cretoxyrhina', 'Cá Mập Phấn Trắng'), sub: tr('Cretoxyrhina mantelli', 'Cretoxyrhina'), fact: tr('A shark. One of its teeth was found stuck in the neck bone of a Pteranodon.', 'Một loài cá mập. Người ta tìm thấy răng của nó cắm trong xương cổ một con Pteranodon.'), size: tr('7 m long', 'Dài 7 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  meganeura: { name: tr('Meganeura', 'Chuồn Chuồn Khổng Lồ'), sub: tr('Meganeura monyi', 'Meganeura'), fact: tr('A relative of dragonflies with the wingspan of a pigeon. It lived long before the dinosaurs.', 'Họ hàng của chuồn chuồn, sải cánh bằng một con bồ câu, sống từ rất lâu trước khủng long.'), size: tr('Wingspan 65 cm', 'Sải cánh 65 cm'), period: tr('Late Carboniferous', 'Than Đá muộn') },
  therizinosaurus: { name: tr('Therizinosaurus', 'Khủng Long Lưỡi Hái'), sub: tr('Therizinosaurus cheloniformis', 'Therizinosaurus'), fact: tr('Claws of half a meter or more, the longest known. It most likely ate plants.', 'Vuốt dài hơn nửa mét, dài nhất từng biết. Nhiều khả năng nó ăn cây lá.'), size: tr('9 m long', 'Dài 9 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  gallimimus: { name: tr('Gallimimus', 'Khủng Long Đà Điểu'), sub: tr('Gallimimus bullatus', 'Gallimimus'), fact: tr('Built like an ostrich, with a toothless beak, and among the fastest dinosaurs.', 'Dáng như đà điểu, mỏ không răng, thuộc nhóm khủng long chạy nhanh nhất.'), size: tr('6 m long', 'Dài 6 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  carnotaurus: { name: tr('Carnotaurus', 'Bò Tót Ăn Thịt'), sub: tr('Carnotaurus sastrei', 'Carnotaurus'), fact: tr('Its name means meat-eating bull. Two horns over the eyes, and arms even shorter than those of T. rex.', 'Tên nghĩa là "bò tót ăn thịt". Có hai sừng trên mắt, tay còn ngắn hơn cả T. rex.'), size: tr('8 m long', 'Dài 8 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
  pachycephalosaurus: { name: tr('Pachycephalosaurus', 'Khủng Long Đầu Vòm'), sub: tr('Pachycephalosaurus wyomingensis', 'Pachycephalosaurus'), fact: tr('The bone dome on its skull was over 20 cm thick.', 'Vòm xương trên sọ dày hơn 20 cm.'), size: tr('4.5 m long', 'Dài 4,5 m'), period: tr('Late Cretaceous', 'Phấn Trắng muộn') },
};
