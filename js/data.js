/* DEPTHBOUND — данные: блоки, предметы, рецепты, существа */
'use strict';
const TS = 16;
const WORLD_W = 800, WORLD_H = 300;
const B = {
  AIR: 0, DIRT: 1, GRASS: 2, STONE: 3, WOOD: 4, LEAVES: 5, SAND: 6, SNOW: 7, COAL: 8, COPPER: 9, IRON: 10,
  SILVER: 11, GOLD: 12, OBSIDIAN: 13, CRYSTAL: 14, ETHER: 15, WATER: 16, TORCH: 17, BENCH: 18, FURNACE: 19,
  CHEST: 20, BED: 21, DOOR: 22, GLASS: 23, LADDER: 24, PLATFORM: 25, PLANKS: 26, MUSHB: 27, LAVA: 28, BRICK: 29,
  ALTAR_F: 30, TABLE: 31, SANDSTONE: 32, ICE: 33, BASALT: 34, FLOWER: 35, TUFT: 36, ALTAR_A: 37, CACTUS: 38,
  MUSHROOM: 39, CRYSTALDECO: 40, LAMP: 41, BOOKSHELF: 42, DOOR_OPEN: 43,
  CRUCIBLE: 44, GENERATOR: 45, MACERATOR: 46
};
const BLOCKS = [];
function defB(id, n, h, t, o) { BLOCKS[id] = Object.assign({ id, n, h, t, solid: true }, o || {}); }
defB(0, 'Воздух', 0, 0, { solid: false });
defB(1, 'Земля', 1, 0, {});
defB(2, 'Трава', 1, 0, { drop: 1 });
defB(3, 'Камень', 3, 1, {});
defB(4, 'Древесина', 2, 0, {});
defB(5, 'Листва', 0.3, 0, { drop: 0, light: 0 });
defB(6, 'Песок', 0.8, 0, {});
defB(7, 'Снег', 0.8, 0, {});
defB(8, 'Уголь', 3.5, 1, {});
defB(9, 'Медная руда', 4, 1, {});
defB(10, 'Железная руда', 5, 2, {});
defB(11, 'Серебряная руда', 6, 3, {});
defB(12, 'Золотая руда', 6.5, 3, {});
defB(13, 'Обсидиан', 12, 4, {});
defB(14, 'Магический кристалл', 7, 3, { light: 0.85, lc: [120, 150, 255] });
defB(15, 'Эфирит', 11, 4, { light: 0.9, lc: [90, 255, 220] });
defB(16, 'Вода', 0, 0, { solid: false, liq: true, nodrop: true, noitem: true });
defB(17, 'Факел', 0, 0, { solid: false, light: 1, lc: [255, 170, 70], decor: true });
defB(18, 'Верстак', 2, 0, { solid: false, station: 'bench' });
defB(19, 'Печь', 3, 1, { solid: false, station: 'furnace', light: 0.45, lc: [255, 120, 40] });
defB(20, 'Сундук', 2, 0, { solid: false, chest: true });
defB(21, 'Кровать', 2, 0, { solid: false, bed: true });
defB(22, 'Дверь', 2, 0, { solid: true, door: true });
defB(23, 'Стекло', 0.5, 0, { glass: true });
defB(24, 'Лестница', 0.4, 0, { solid: false, ladder: true });
defB(25, 'Платформа', 0.4, 0, { solid: false, plat: true });
defB(26, 'Доски', 2, 0, {});
defB(27, 'Грибной блок', 1.5, 0, { light: 0.35, lc: [90, 140, 255] });
defB(28, 'Лава', 0, 0, { solid: false, liq: true, light: 1, lc: [255, 110, 30], nodrop: true, noitem: true });
defB(29, 'Каменный кирпич', 4, 2, {});
defB(30, 'Лесной алтарь', 5, 9, { solid: false, altar: 'forest', light: 0.5, lc: [120, 255, 120] });
defB(31, 'Стол', 1, 0, { solid: false, decor2: true });
defB(32, 'Песчаник', 2.5, 1, {});
defB(33, 'Лёд', 1.5, 1, {});
defB(34, 'Базальт', 5, 3, {});
defB(35, 'Цветок', 0, 0, { solid: false, decor: true, instant: true, drop: 0 });
defB(36, 'Трава (пучок)', 0, 0, { solid: false, decor: true, instant: true, drop: 0 });
defB(37, 'Алтарь бездны', 5, 9, { solid: false, altar: 'abyss', light: 0.7, lc: [170, 90, 255] });
defB(38, 'Кактус', 1, 0, { solid: false, cactus: true });
defB(39, 'Гриб', 0, 0, { solid: false, decor: true, instant: true, light: 0.3, lc: [110, 150, 255] });
defB(40, 'Кристальный росток', 0.5, 0, { solid: false, decor: true, instant: true, light: 0.7, lc: [130, 160, 255], drop: 14 });
defB(41, 'Лампа', 1, 0, { solid: false, light: 1, lc: [255, 230, 150], decor: true });
defB(42, 'Книжный шкаф', 2, 0, { solid: false, decor2: true });
defB(43, 'Дверь (открыта)', 2, 0, { solid: false, door: true, open: true, drop: 22, noitem: true });
defB(44, 'Магический тигель', 3, 1, { solid: false, crucible: true, light: 0.65, lc: [170, 95, 255] });
defB(45, 'Угольный генератор', 4, 2, { solid: false, generator: true, light: 0.55, lc: [255, 145, 50] });
defB(46, 'Дробитель руд (×2)', 4, 2, { solid: false, macerator: true, light: 0.45, lc: [80, 210, 255] });
const WALLS = [null, { n: 'Земляная стена', c: [90, 62, 42] }, { n: 'Каменная стена', c: [66, 66, 78] }, { n: 'Дощатая стена', c: [120, 84, 50] }, { n: 'Кирпичная стена', c: [90, 70, 80] }];

/* ===== ПРЕДМЕТЫ ===== */
const I = {
  PICK_W: 100, PICK_C: 101, PICK_I: 102, PICK_G: 103, PICK_E: 104,
  SW_W: 110, SW_C: 111, SW_I: 112, SW_G: 113, SW_E: 114,
  BAR_C: 120, BAR_I: 121, BAR_S: 122, BAR_G: 123, BAR_E: 124,
  STAFF: 150, POT_H: 151, POT_M: 152,
  GEL: 160, SHELL: 161, WING: 162, SPORE: 163, ECTO: 164, TOOTH: 165, GOLEMCORE: 166, SCALE: 167,
  ABYSS_CORE: 170, ROOT_BLADE: 180, ABYSS_BLADE: 181, WALL_PL: 50, WALL_ST: 51, WALL_DI: 52, WALL_BR: 53,
  BOW_W: 190, BOW_I: 191, ARROW_FIRE: 192, BOMB: 193, DYNAMITE: 194,
  HOOK: 200, CLOUD_BOTTLE: 201, BOOTS: 202, RING_REGEN: 203,
  WAND_LIGHTNING: 210, WAND_EXCAVATE: 211, PIRATE_MAP: 212, CUTLASS: 213, DRILL: 214, JETPACK: 215
};
const ITEMS = [];
function defI(id, n, o) { ITEMS[id] = Object.assign({ id, n, stack: 999, type: 'mat', desc: '' }, o || {}); }
BLOCKS.forEach(b => {
  if (b && b.id && !b.noitem && b.id !== 2 && b.id !== 35 && b.id !== 36 && b.id !== 38 && b.id !== 40)
    defI(b.id, b.n, { type: 'block', place: b.id });
});
defI(35, 'Цветок', { type: 'block', place: 35 });
defI(40, 'Кристальный росток', { type: 'block', place: 40 });
defI(38, 'Кактус', { type: 'block', place: 38 });
defI(2, 'Трава', { type: 'block', place: 2 });
defI(50, 'Дощатая стена', { type: 'wall', wall: 3 });
defI(51, 'Каменная стена', { type: 'wall', wall: 2 });
defI(52, 'Земляная стена', { type: 'wall', wall: 1 });
defI(53, 'Кирпичная стена', { type: 'wall', wall: 4 });
const PT = [['Деревянная', 2, 1, 1], ['Медная', 3, 2, 2], ['Железная', 4.5, 3, 4], ['Золотая', 6, 4, 6], ['Эфиритовая', 9, 5, 9]];
['W', 'C', 'I', 'G', 'E'].forEach((k, i) => {
  defI(100 + i, PT[i][0] + ' кирка', { type: 'tool', power: PT[i][1], tier: PT[i][2], dmg: 3 + i * 2, stack: 1, mat: i, desc: 'Добывает блоки. Уровень ' + PT[i][2] });
});
const SW = [['Деревянный', 9], ['Медный', 14], ['Железный', 21], ['Золотой', 29], ['Эфиритовый', 42]];
SW.forEach((s, i) => defI(110 + i, s[0] + ' меч', { type: 'weapon', dmg: s[1], stack: 1, mat: i, cd: 0.38, desc: 'Ближний бой' }));
['Медный слиток', 'Железный слиток', 'Серебряный слиток', 'Золотой слиток', 'Эфиритовый слиток'].forEach((n, i) => defI(120 + i, n, { type: 'mat', mat: i }));
const AR = [['Медный', 3, 2], ['Железный', 5, 4], ['Золотой', 8, 6], ['Эфиритовый', 12, 9]];
AR.forEach((a, i) => {
  defI(130 + i * 3, a[0] + ' шлем', { type: 'armor', slot: 0, def: a[1] - 1, stack: 1, mat: i });
  defI(131 + i * 3, a[0] + ' нагрудник', { type: 'armor', slot: 1, def: a[1] + 1, stack: 1, mat: i });
  defI(132 + i * 3, a[0] + ' поножи', { type: 'armor', slot: 2, def: a[1], stack: 1, mat: i });
});
defI(150, 'Кристальный посох', { type: 'staff', dmg: 24, mana: 6, stack: 1, desc: 'Магические снаряды. 6 маны' });
defI(151, 'Зелье здоровья', { type: 'consume', heal: 60, stack: 30, desc: 'Восстанавливает 60 здоровья' });
defI(152, 'Зелье маны', { type: 'consume', mana: 50, stack: 30, desc: 'Восстанавливает 50 маны' });
defI(160, 'Слизь', {}); defI(161, 'Панцирь жука', {}); defI(162, 'Крыло летуна', {}); defI(163, 'Споры', {});
defI(164, 'Эктоплазма', {}); defI(165, 'Зуб червя', {}); defI(166, 'Ядро голема', {}); defI(167, 'Чешуя саламандры', {});
defI(170, 'Ядро Бездны', { type: 'summon', stack: 5, desc: 'Используйте у Алтаря бездны (ПКМ)' });
defI(180, 'Корневой клинок', { type: 'weapon', dmg: 38, stack: 1, cd: 0.32, desc: 'Награда Хранителя корней' });
defI(181, 'Клинок Бездны', { type: 'weapon', dmg: 78, stack: 1, cd: 0.28, desc: 'Награда Сердца Бездны' });
defI(190, 'Деревянный лук', { type: 'bow', dmg: 13, cd: 0.42, stack: 1, mat: 0, desc: 'Стреляет огненными стрелами (освещают пещеры)' });
defI(191, 'Железный лук', { type: 'bow', dmg: 24, cd: 0.34, stack: 1, mat: 2, desc: 'Мощный лук дальнего боя' });
defI(192, 'Огненная стрела', { type: 'ammo', stack: 999, desc: 'Освещает пещеры в полёте и поджигает врагов' });
defI(193, 'Бомба', { type: 'bomb', radius: 3, dmg: 45, stack: 99, desc: 'Взрывает блоки в радиусе 3×3' });
defI(194, 'Динамит', { type: 'bomb', radius: 5, dmg: 95, stack: 50, desc: 'Мощный взрыв в радиусе 5×5' });
defI(200, 'Крюк-кошка', { type: 'acc', stack: 1, desc: 'Нажмите Q чтобы зацепиться за стену или потолок' });
defI(201, 'Облако в бутылке', { type: 'acc', stack: 1, desc: 'Позволяет делать двойной прыжок в воздухе' });
defI(202, 'Сапоги странника', { type: 'acc', stack: 1, desc: '+35% к скорости бега' });
defI(203, 'Кольцо регенерации', { type: 'acc', stack: 1, desc: 'Постоянно восстанавливает +3 HP/сек' });
defI(210, 'Жезл молний', { type: 'wand', wand: 'lightning', dmg: 38, mana: 8, stack: 1, desc: '[Arcana] Бьёт цепной молнией по врагам' });
defI(211, 'Жезл копателя', { type: 'wand', wand: 'excavate', mana: 3, stack: 1, desc: '[Arcana] Магический луч добывает блоки на расстоянии' });
defI(212, 'Карта пиратов', { type: 'summon', summon: 'pirates', stack: 5, desc: '[Pirates] ПКМ — начать Пиратское вторжение!' });
defI(213, 'Абордажная сабля', { type: 'weapon', dmg: 48, cd: 0.24, stack: 1, mat: 3, desc: '[Pirates] Сверхбыстрая сабля капитана' });
defI(214, 'Электробур', { type: 'tool', power: 16, tier: 5, dmg: 18, stack: 1, mat: 4, electric: true, desc: '[Industrial] Копает в 3× быстрее за счёт энергии EU' });
defI(215, 'Реактивный ранец', { type: 'acc', stack: 1, desc: '[Industrial] Зажмите Пробел в воздухе для полёта (EU)' });

/* ===== КРАФТ (станции: null / bench / furnace) ===== */
const R = (out, n, inp, st) => ({ out, n, inp, st: st || null });
const RECIPES = [
  R(26, 4, [[4, 1]]), R(18, 1, [[26, 10]]), R(17, 3, [[26, 1], [8, 1]]), R(25, 2, [[26, 1]]),
  R(50, 4, [[26, 1]]), R(51, 4, [[3, 1]]), R(52, 4, [[1, 1]]),
  R(100, 1, [[26, 10]], 'bench'), R(110, 1, [[26, 7]], 'bench'), R(22, 1, [[26, 6]], 'bench'), R(31, 1, [[26, 8]], 'bench'),
  R(21, 1, [[26, 10], [5, 6]], 'bench'), R(20, 1, [[26, 10]], 'bench'), R(24, 4, [[26, 4]], 'bench'),
  R(19, 1, [[3, 20]], 'bench'), R(42, 1, [[26, 10], [160, 2]], 'bench'), R(41, 1, [[23, 2], [17, 1]], 'bench'),
  R(29, 2, [[3, 2]], 'furnace'), R(120, 1, [[9, 3]], 'furnace'), R(121, 1, [[10, 3]], 'furnace'),
  R(122, 1, [[11, 3]], 'furnace'), R(123, 1, [[12, 3]], 'furnace'), R(124, 1, [[15, 4]], 'furnace'), R(23, 1, [[6, 3]], 'furnace'),
  R(53, 4, [[29, 1]], 'bench'),
  R(101, 1, [[120, 6], [26, 4]], 'bench'), R(111, 1, [[120, 7], [26, 3]], 'bench'),
  R(102, 1, [[121, 7], [26, 4]], 'bench'), R(112, 1, [[121, 8], [26, 3]], 'bench'),
  R(103, 1, [[123, 8], [26, 4]], 'bench'), R(113, 1, [[123, 9], [26, 3]], 'bench'),
  R(104, 1, [[124, 8], [26, 4]], 'bench'), R(114, 1, [[124, 9], [26, 3]], 'bench'),
  R(130, 1, [[120, 5]], 'bench'), R(131, 1, [[120, 8]], 'bench'), R(132, 1, [[120, 6]], 'bench'),
  R(133, 1, [[121, 5]], 'bench'), R(134, 1, [[121, 8]], 'bench'), R(135, 1, [[121, 6]], 'bench'),
  R(136, 1, [[123, 5]], 'bench'), R(137, 1, [[123, 8]], 'bench'), R(138, 1, [[123, 6]], 'bench'),
  R(139, 1, [[124, 5]], 'bench'), R(140, 1, [[124, 8]], 'bench'), R(141, 1, [[124, 6]], 'bench'),
  R(150, 1, [[14, 8], [123, 3]], 'bench'),
  R(151, 2, [[163, 1], [160, 2]], 'bench'), R(152, 2, [[14, 1], [163, 1]], 'bench'),
  R(170, 1, [[14, 10], [123, 4], [164, 3]], 'bench'),
  R(190, 1, [[26, 8], [160, 2]], 'bench'),
  R(191, 1, [[121, 6], [160, 3]], 'bench'),
  R(192, 15, [[26, 2], [17, 1]], 'bench'),
  R(193, 3, [[121, 1], [8, 2], [160, 2]], 'bench'),
  R(194, 2, [[193, 2], [167, 1]], 'bench'),
  R(200, 1, [[121, 5], [160, 4]], 'bench'),
  R(201, 1, [[23, 3], [164, 3], [14, 2]], 'bench'),
  R(202, 1, [[121, 4], [162, 3]], 'bench'),
  R(203, 1, [[123, 4], [151, 2]], 'bench'),
  R(44, 1, [[121, 6], [14, 4]], 'bench'),
  R(45, 1, [[121, 8], [19, 1], [120, 4]], 'bench'),
  R(46, 1, [[121, 10], [120, 6], [14, 3]], 'bench'),
  R(212, 1, [[26, 6], [123, 2], [164, 2]], 'bench'),
  R(214, 1, [[121, 10], [123, 4], [14, 4]], 'bench'),
  R(215, 1, [[121, 12], [120, 8], [167, 3]], 'bench')
];

/* ===== ПРОТИВНИКИ ===== */
const ENEMIES = {
  jumper: { n: 'Лесной прыгун', hp: 24, dmg: 9, spd: 3.2, w: 1.1, h: 0.9, xp: 8, drops: [[160, 1, 3, 0.9], [1, 1, 2, 0.3]] },
  beetle: { n: 'Каменный жук', hp: 42, dmg: 13, spd: 2.4, w: 1.2, h: 0.8, xp: 14, drops: [[161, 1, 2, 0.8], [8, 1, 3, 0.4], [9, 1, 2, 0.15]] },
  bat: { n: 'Пещерный летун', hp: 18, dmg: 10, spd: 5.5, w: 0.9, h: 0.6, xp: 10, fly: true, drops: [[162, 1, 1, 0.6]] },
  parasite: { n: 'Грибной паразит', hp: 50, dmg: 14, spd: 1.6, w: 0.9, h: 1.0, xp: 18, drops: [[163, 1, 3, 0.9], [39, 1, 2, 0.5]] },
  ghost: { n: 'Ночной призрак', hp: 36, dmg: 16, spd: 2.6, w: 0.9, h: 1.3, xp: 20, fly: true, noclip: true, drops: [[164, 1, 2, 0.7]] },
  sandworm: { n: 'Песчаный червь', hp: 56, dmg: 15, spd: 5, w: 1.0, h: 0.7, xp: 20, drops: [[165, 1, 2, 0.8], [6, 2, 5, 0.6]] },
  golem: { n: 'Кристаллический голем', hp: 160, dmg: 28, spd: 1.5, w: 1.8, h: 2.4, xp: 60, drops: [[166, 1, 1, 0.6], [14, 2, 5, 0.9], [12, 1, 3, 0.3]] },
  salamander: { n: 'Огненная саламандра', hp: 110, dmg: 30, spd: 3, w: 1.6, h: 0.8, xp: 55, drops: [[167, 1, 2, 0.8], [13, 1, 2, 0.5], [15, 1, 1, 0.12]] },
  shard: { n: 'Кристальный осколок', hp: 14, dmg: 14, spd: 6.5, w: 0.7, h: 0.7, xp: 3, fly: true, drops: [[14, 1, 1, 0.5]] },
  root: { n: 'Хранитель корней', hp: 1500, dmg: 26, spd: 3, w: 3.6, h: 4.6, xp: 400, boss: true, drops: [] },
  heart: { n: 'Сердце Бездны', hp: 3200, dmg: 34, spd: 4, w: 2.8, h: 2.8, xp: 900, boss: true, fly: true, noclip: true, drops: [] },
  pirate: { n: 'Пират-матрос', hp: 75, dmg: 20, spd: 4.4, w: 0.9, h: 1.5, xp: 30, pirate: true, drops: [[193, 1, 2, 0.35], [123, 1, 1, 0.25]] },
  pirate_gunner: { n: 'Пират-стрелок', hp: 60, dmg: 18, spd: 3.2, w: 0.9, h: 1.5, xp: 34, pirate: true, drops: [[192, 5, 12, 0.6], [193, 1, 2, 0.3]] },
  pirate_captain: { n: 'Капитан Чёрной Бездны', hp: 1850, dmg: 32, spd: 3.8, w: 1.4, h: 2.1, xp: 600, boss: true, pirate: true, drops: [[213, 1, 1, 1], [194, 4, 8, 1]] }
};
const BIOME_NAMES = { forest: 'Зелёный лес', desert: 'Пустыня', snow: 'Заснеженные горы', mush: 'Грибные пещеры', crystal: 'Кристаллические глубины', volcano: 'Вулканические подземелья', cave: 'Пещеры' };
const DIFFS = { normal: 'Обычный', hard: 'Сложный', hardcore: 'Хардкор', creative: 'Творческий' };
