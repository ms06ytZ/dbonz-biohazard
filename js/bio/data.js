'use strict';
// ============================================================
//  だんじょんぼんず ばいおはざーど — データ(バランス調整はここ)
//  座標はマス(x = 東へ、y = 南へ)。部屋の x,y,w,h は床の範囲
// ============================================================
function rnd(a, b) { return a + Math.random() * (b - a); }
function irnd(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

const MAP_W = 79, MAP_H = 56;

// ---- 場所(明るさ・見える距離・色) ----
// vis: 懐中電灯なしで見える距離 / cone: 懐中電灯の届く距離
const ZONES = {
  mansion: { name: '黒百合館', amb: 0x2a2a36, ambI: 0.6, dir: 0.05, pl: 0.9, vis: 3.2, cone: 13, wall: 0x4a2624, wallH: 2.0, bgm: 'dungeon' },
  court: { name: '中庭', amb: 0x405070, ambI: 0.85, dir: 0.32, pl: 0.4, vis: 6.5, cone: 14, wall: 0x1e3018, wallH: 1.4, bg: 0x04060c, bgm: 'field' },
  lab: { name: '地下研究所', amb: 0x4a5a62, ambI: 0.75, dir: 0.08, pl: 0.5, vis: 5.5, cone: 14, wall: 0x7a848a, wallH: 2.0, bgm: 'dungeon' },
  safe: { name: '', amb: 0x8a6a48, ambI: 0.95, dir: 0.1, pl: 0.6, vis: 9, cone: 14, bgm: 'field' },
};

// ---- 部屋 ----
// floor: 床の模様(wood=板張り / marble=市松 / carpet / grass / tile / metal)
const ROOMS = [
  // 屋敷
  { id: 'hall', name: 'エントランスホール', zone: 'mansion', x: 20, y: 36, w: 15, h: 13, floor: 'marble' },
  { id: 'save1', name: 'セーフルーム(西)', zone: 'mansion', x: 13, y: 43, w: 6, h: 6, floor: 'carpet', safe: true },
  { id: 'dining', name: '食堂', zone: 'mansion', x: 6, y: 33, w: 13, h: 8, floor: 'wood' },
  { id: 'kitchen', name: '厨房', zone: 'mansion', x: 6, y: 24, w: 9, h: 8, floor: 'tile' },
  { id: 'cellar', name: '貯蔵庫', zone: 'mansion', x: 1, y: 24, w: 4, h: 8, floor: 'stone' },
  { id: 'wcorr', name: '西の廊下', zone: 'mansion', x: 16, y: 24, w: 3, h: 8, floor: 'carpet' },
  { id: 'library', name: '書斎', zone: 'mansion', x: 20, y: 24, w: 10, h: 8, floor: 'wood' },
  { id: 'passage', name: '地下への階段', zone: 'mansion', x: 31, y: 18, w: 3, h: 17, floor: 'stone' },
  { id: 'gallery', name: '東の画廊', zone: 'mansion', x: 36, y: 36, w: 12, h: 7, floor: 'wood' },
  { id: 'ecorr', name: '東の廊下', zone: 'mansion', x: 36, y: 44, w: 12, h: 3, floor: 'carpet' },
  { id: 'bedroom', name: '寝室', zone: 'mansion', x: 36, y: 48, w: 7, h: 5, floor: 'carpet' },
  { id: 'gunroom', name: '銃器室', zone: 'mansion', x: 44, y: 48, w: 4, h: 5, floor: 'wood' },
  // 中庭(小屋は後から壁で囲む)
  { id: 'court', name: '中庭', zone: 'court', x: 49, y: 24, w: 28, h: 29, floor: 'grass' },
  { id: 'shed', name: '庭師の小屋', zone: 'court', x: 69, y: 27, w: 6, h: 4, floor: 'wood', safe: true, inner: true },
  // 地下研究所
  { id: 'labhall', name: '研究所ホール', zone: 'lab', x: 26, y: 12, w: 13, h: 6, floor: 'tile' },
  { id: 'labcorr', name: '西通路', zone: 'lab', x: 8, y: 14, w: 17, h: 3, floor: 'metal' },
  { id: 'save2', name: 'セーフルーム(研究所)', zone: 'lab', x: 8, y: 9, w: 6, h: 4, floor: 'carpet', safe: true },
  { id: 'office', name: '主任研究室', zone: 'lab', x: 16, y: 8, w: 8, h: 5, floor: 'tile' },
  { id: 'westlab', name: '実験準備室', zone: 'lab', x: 2, y: 8, w: 5, h: 9, floor: 'tile' },
  { id: 'specimen', name: '標本保管室', zone: 'lab', x: 2, y: 2, w: 12, h: 5, floor: 'metal' },
  { id: 'labeast', name: '東通路', zone: 'lab', x: 40, y: 12, w: 10, h: 6, floor: 'metal' },
  { id: 'arena', name: '第一実験場', zone: 'lab', x: 40, y: 1, w: 18, h: 10, floor: 'metal' },
  { id: 'escA', name: '非常通路', zone: 'lab', x: 59, y: 2, w: 3, h: 17, floor: 'metal' },
  { id: 'escB', name: '非常通路', zone: 'lab', x: 62, y: 16, w: 10, h: 3, floor: 'metal' },
  { id: 'heli', name: 'ヘリポート', zone: 'lab', x: 66, y: 2, w: 11, h: 13, floor: 'metal', outdoor: true },
];
// 中庭の中の小屋の壁(外周)
const EXTRA_WALLS = [{ x: 68, y: 26, w: 8, h: 6 }];

// ---- 扉 ----
// axis: 'z' = 東西に通る(縦の壁にある) / 'x' = 南北に通る(横の壁にある)
// lock: 必要な鍵のアイテム(medal は像の仕掛け、escape はボスを倒すと開く)
const DOORS = [
  { x: 19, y: 46, axis: 'z' },                    // ホール ↔ セーフルーム
  { x: 19, y: 38, axis: 'z' },                    // ホール ↔ 食堂
  { x: 10, y: 32, axis: 'x' },                    // 食堂 ↔ 厨房
  { x: 17, y: 32, axis: 'x' },                    // 食堂 ↔ 西の廊下
  { x: 15, y: 27, axis: 'z' },                    // 厨房 ↔ 西の廊下
  { x: 5, y: 28, axis: 'z', lock: 'keyFish' },    // 厨房 ↔ 貯蔵庫
  { x: 19, y: 28, axis: 'z' },                    // 西の廊下 ↔ 書斎
  { x: 31, y: 35, axis: 'x', w: 3, lock: 'medal', gate: true },   // ホール ↔ 地下への階段(鉄格子)
  { x: 35, y: 42, axis: 'z', lock: 'keyPaw' },    // ホール ↔ 東の画廊
  { x: 40, y: 43, axis: 'x' },                    // 画廊 ↔ 東の廊下
  { x: 39, y: 47, axis: 'x' },                    // 東の廊下 ↔ 寝室
  { x: 45, y: 47, axis: 'x' },                    // 東の廊下 ↔ 銃器室
  { x: 48, y: 39, axis: 'z', out: true },         // 画廊 ↔ 中庭
  { x: 48, y: 45, axis: 'z', out: true },         // 東の廊下 ↔ 中庭
  { x: 71, y: 31, axis: 'x', out: true },         // 中庭 ↔ 小屋
  { x: 25, y: 15, axis: 'z', lab: true },         // 研究所ホール ↔ 西通路
  { x: 10, y: 13, axis: 'x', lab: true },         // 西通路 ↔ セーフルーム
  { x: 20, y: 13, axis: 'x', lab: true, lock: 'keyBell' },   // 西通路 ↔ 主任研究室
  { x: 7, y: 15, axis: 'z', lab: true },          // 西通路 ↔ 実験準備室
  { x: 4, y: 7, axis: 'x', lab: true },           // 実験準備室 ↔ 標本保管室
  { x: 39, y: 15, axis: 'z', lab: true },         // 研究所ホール ↔ 東通路
  { x: 45, y: 11, axis: 'x', lab: true, w: 2, lock: 'card' },     // 東通路 ↔ 実験場
  { x: 58, y: 5, axis: 'z', lab: true, lock: 'escape' },          // 実験場 ↔ 非常通路
  { x: 70, y: 15, axis: 'x', lab: true, w: 2 },   // 非常通路 ↔ ヘリポート
];
const LOCK_INFO = {
  keyPaw: { mark: '肉球のマーク', col: 0xff80a0 },
  keyFish: { mark: '魚のマーク', col: 0x60b0ff },
  keyBell: { mark: '鈴のマーク', col: 0xffd040 },
  card: { mark: 'カードの読み取り機', col: 0x40ff80 },
  medal: { mark: '頑丈な鉄格子', col: null },
  escape: { mark: '非常扉(緊急時のみ開く)', col: 0xff3020 },
};

// ---- 置き物(solid: 歩けないマス) ----
// x,y はマスの左上。見た目は (x + sx/2, y + sy/2) に置く
const PROPS = [
  // セーフルーム(西)
  { kind: 'typewriter', x: 14, y: 43, interact: 'save' },
  { kind: 'itembox', x: 17, y: 43, interact: 'box' },
  // ホール
  { kind: 'statue', x: 28, y: 37, interact: 'statue', rot: 0 },
  { kind: 'clock', x: 21, y: 36, rot: 0 },
  { kind: 'candle', x: 23, y: 45 }, { kind: 'candle', x: 31, y: 45 },
  { kind: 'blood', x: 26, y: 41, r: 0.7, walk: true },
  // 食堂
  { kind: 'table', x: 9, y: 36, sx: 7, sy: 2, w: 6.6, d: 1.6, candle: 1, dishes: 1 },
  { kind: 'corpse', x: 7, y: 34, walk: true, col: 0x504040 },
  { kind: 'clock', x: 17, y: 33, rot: 0 },
  // 厨房
  { kind: 'table', x: 8, y: 27, sx: 4, sy: 1, w: 3.6, d: 0.9 },
  { kind: 'barrel', x: 6, y: 24, col: 0x5a4030 }, { kind: 'barrel', x: 14, y: 31, col: 0x5a4030 },
  { kind: 'crate', x: 13, y: 24 },
  // 貯蔵庫
  { kind: 'crate', x: 1, y: 27, stack: 1 }, { kind: 'barrel', x: 4, y: 31, col: 0x4a3828 },
  // 書斎
  { kind: 'shelf', x: 20, y: 24, sx: 3, sy: 1, w: 2.8 }, { kind: 'shelf', x: 26, y: 24, sx: 3, sy: 1, w: 2.8 },
  { kind: 'table', x: 24, y: 27, sx: 2, sy: 1, w: 1.8, d: 0.9, candle: 1 },
  { kind: 'shelf', x: 29, y: 27, sx: 1, sy: 3, w: 2.8, rot: -Math.PI / 2 },
  // 地下への階段
  { kind: 'stairs', x: 31, y: 21, sx: 3, sy: 1, w: 3, walk: true },
  // 画廊
  { kind: 'candle', x: 37, y: 36 }, { kind: 'candle', x: 46, y: 42 },
  { kind: 'piano', x: 42, y: 36, sx: 2, sy: 1 },
  { kind: 'corpse', x: 44, y: 39, walk: true, col: 0x30402a, rot: 1.2 },
  // 寝室・銃器室
  { kind: 'bed', x: 40, y: 49, sx: 1, sy: 2 },
  { kind: 'shelf', x: 47, y: 49, sx: 1, sy: 2, w: 1.8, rot: -Math.PI / 2 },
  // 中庭
  { kind: 'fountain', x: 61, y: 37, sx: 3, sy: 3 },
  { kind: 'tree', x: 54, y: 30 }, { kind: 'tree', x: 70, y: 44 }, { kind: 'tree', x: 58, y: 49 }, { kind: 'tree', x: 75, y: 37 },
  { kind: 'hedge', x: 52, y: 37, sx: 4, sy: 1, w: 4, d: 1 }, { kind: 'hedge', x: 66, y: 34, sx: 1, sy: 5, w: 1, d: 5 },
  { kind: 'hedge', x: 61, y: 45, sx: 5, sy: 1, w: 5, d: 1 }, { kind: 'hedge', x: 70, y: 39, sx: 4, sy: 1, w: 4, d: 1 },
  // 古井戸(のぞきこむと夢の地獄へ)
  { kind: 'well', x: 57, y: 41, interact: 'well' },
  { kind: 'gardenlamp', x: 57, y: 33 }, { kind: 'gardenlamp', x: 67, y: 41 }, { kind: 'gardenlamp', x: 52, y: 44 },
  // 庭師の小屋
  { kind: 'typewriter', x: 70, y: 27, interact: 'save' },
  { kind: 'itembox', x: 73, y: 27, interact: 'box' },
  // 研究所
  { kind: 'desk', x: 28, y: 12, sx: 2, sy: 1 }, { kind: 'desk', x: 35, y: 12, sx: 2, sy: 1, red: 1 },
  { kind: 'typewriter', x: 9, y: 9, interact: 'save' },
  { kind: 'itembox', x: 12, y: 9, interact: 'box' },
  { kind: 'desk', x: 18, y: 8, sx: 2, sy: 1 }, { kind: 'desk', x: 21, y: 8, sx: 2, sy: 1, red: 1 },
  { kind: 'tank', x: 4, y: 4 }, { kind: 'tank', x: 7, y: 4, broken: 1 }, { kind: 'tank', x: 10, y: 4 },
  // 第一実験場: ベヒモスが出てきた槽(割れている)と、ベヒモスが暴れて壊す機材(breakable)
  { kind: 'tank', x: 49, y: 1, broken: 1 },
  { kind: 'tank', x: 43, y: 2, breakable: 1 }, { kind: 'tank', x: 54, y: 2, breakable: 1 },
  { kind: 'desk', x: 41, y: 5, sx: 2, sy: 1, red: 1, breakable: 1 }, { kind: 'desk', x: 55, y: 5, sx: 2, sy: 1, breakable: 1 },
  { kind: 'crate', x: 41, y: 8, stack: 1, breakable: 1 }, { kind: 'crate', x: 56, y: 8, stack: 1, breakable: 1 },
  { kind: 'barrel', x: 44, y: 9, col: 0x8a6a20, breakable: 1 }, { kind: 'barrel', x: 53, y: 9, col: 0x8a6a20, breakable: 1 },
  { kind: 'crate', x: 47, y: 16 }, { kind: 'barrel', x: 40, y: 16, col: 0x8a6a20 },
  { kind: 'crate', x: 63, y: 18 },
  { kind: 'helipad', x: 70, y: 6, sx: 3, sy: 3, walk: true },
];

// ---- アイテム ----
// type: weapon / ammo / heal / herb / key / ink / file
const ITEMS = {
  handgun: { n: 'ハンドガン', type: 'weapon', d: '9mm の自動拳銃。装弾数12発。たよりになる相棒。' },
  shotgun: { n: 'ショットガン', type: 'weapon', d: '散弾銃。装弾数5発。近くの敵をまとめてなぎ倒す。' },
  magnum: { n: 'マグナム', type: 'weapon', d: '大口径の回転式拳銃。装弾数6発。一撃で敵をつらぬく。' },
  ammoH: { n: 'ハンドガンの弾', type: 'ammo', stack: 60, d: 'ハンドガン用の9mm弾。' },
  ammoS: { n: 'ショットガンの弾', type: 'ammo', stack: 30, d: 'ショットガン用の散弾。' },
  ammoM: { n: 'マグナムの弾', type: 'ammo', stack: 18, d: 'マグナム用の大口径弾。' },
  herbG: { n: '緑ハーブ', type: 'herb', stack: 5, heal: 30, d: '体力を少し回復する薬草。ほかのハーブと調合できる。' },
  herbR: { n: '赤ハーブ', type: 'herb', stack: 5, heal: 0, d: 'それだけでは効き目がない。緑ハーブと調合すると効果が大きくなる。' },
  herbGG: { n: '調合ハーブ(緑緑)', type: 'herb', stack: 5, heal: 65, d: '緑ハーブ2つを調合したもの。体力をかなり回復する。' },
  herbGGG: { n: '調合ハーブ(緑緑緑)', type: 'herb', stack: 5, heal: 999, d: '緑ハーブ3つを調合したもの。体力を全回復する。' },
  herbGR: { n: '調合ハーブ(緑赤)', type: 'herb', stack: 5, heal: 999, d: '緑と赤を調合したもの。体力を全回復する。' },
  spray: { n: '救急スプレー', type: 'heal', stack: 3, heal: 999, d: '傷口に吹きつける応急処置用スプレー。体力を全回復する。' },
  ink: { n: 'インクリボン', type: 'ink', stack: 10, d: 'タイプライター用のインクリボン。1つで1回記録できる。' },
  keyPaw: { n: '肉球のカギ', type: 'key', col: 0xff80a0, d: '持ち手に肉球が刻まれたカギ。' },
  keyFish: { n: '魚のカギ', type: 'key', col: 0x60b0ff, d: '魚の形をした真ちゅうのカギ。' },
  keyBell: { n: '鈴のカギ', type: 'key', col: 0xffd040, d: '小さな鈴のついたカギ。ちりん、と鳴る。' },
  card: { n: '研究所カードキー', type: 'key', col: 0x40ff80, d: '主任研究員のIDカード。「第一実験場」への入室権限がある。' },
  medalSun: { n: '太陽のメダル', type: 'key', col: 0xffa030, d: '太陽が刻まれた金のメダル。' },
  medalMoon: { n: '月のメダル', type: 'key', col: 0xc0d0ff, d: '三日月が刻まれた銀のメダル。' },
  medalStar: { n: '星のメダル', type: 'key', col: 0xfff080, d: '星が刻まれた白金のメダル。' },
};
const WEAPONS = {
  knife: { n: 'ナイフ', dmg: 14, rate: 0.5, range: 1.5, arc: 1.6 },
  handgun: { n: 'ハンドガン', ammo: 'ammoH', mag: 12, dmg: 16, rate: 0.28, spread: 0.11, steady: 0.02, crit: 0.12, critAim: 0.3, range: 17, reload: 1.3, kb: 0.15, snd: 'handgun', noise: 13 },
  shotgun: { n: 'ショットガン', ammo: 'ammoS', mag: 5, dmg: 11, pellets: 8, rate: 0.95, spread: 0.32, steady: 0.22, crit: 0.0, critAim: 0, range: 8, reload: 2.2, kb: 0.9, snd: 'shotgun', noise: 18 },
  magnum: { n: 'マグナム', ammo: 'ammoM', mag: 6, dmg: 140, rate: 0.85, spread: 0.06, steady: 0.0, crit: 0.0, critAim: 0, range: 22, reload: 2.0, kb: 1.2, pierce: 4, snd: 'magnum', noise: 20 },
};
const WEAPON_ORDER = ['handgun', 'shotgun', 'magnum'];

// 床に置いてあるアイテム(id はセーブで「拾った」を覚えるため)
const PICKUPS = [
  { id: 'p1', item: 'ink', n: 3, x: 15, y: 47 }, { id: 'p2', item: 'ammoH', n: 15, x: 13, y: 48 },
  { id: 'p3', item: 'herbG', x: 33, y: 47 },
  { id: 'p4', item: 'herbG', x: 17, y: 35 }, { id: 'f1', item: 'file', file: 'chef', x: 7, y: 39 },
  { id: 'p5', item: 'ammoH', n: 10, x: 12, y: 25 },
  { id: 'p6', item: 'medalStar', x: 2, y: 30 }, { id: 'p7', item: 'ammoS', n: 7, x: 3, y: 25 }, { id: 'p8', item: 'spray', x: 1, y: 31 },
  { id: 'p9', item: 'herbR', x: 18, y: 31 },
  { id: 'p10', item: 'keyPaw', x: 25, y: 28 }, { id: 'f2', item: 'file', file: 'master', x: 21, y: 30 }, { id: 'p11', item: 'ammoH', n: 15, x: 28, y: 31 },
  { id: 'p12', item: 'medalSun', x: 46, y: 37 }, { id: 'p13', item: 'herbG', x: 36, y: 42 },
  { id: 'p14', item: 'herbR', x: 36, y: 52 }, { id: 'p15', item: 'ammoH', n: 15, x: 42, y: 48 }, { id: 'p16', item: 'ink', n: 2, x: 38, y: 52 },
  { id: 'p17', item: 'shotgun', n: 5, x: 45, y: 50 }, { id: 'p18', item: 'ammoS', n: 6, x: 44, y: 52 },
  { id: 'p19', item: 'medalMoon', x: 62, y: 40 },
  { id: 'p20', item: 'herbG', x: 51, y: 51 }, { id: 'p21', item: 'herbG', x: 75, y: 49 }, { id: 'p22', item: 'herbR', x: 64, y: 25 },
  { id: 'p23', item: 'ammoH', n: 15, x: 57, y: 26 }, { id: 'p24', item: 'ammoS', n: 5, x: 74, y: 43 },
  { id: 'p25', item: 'keyFish', x: 72, y: 30 }, { id: 'f3', item: 'file', file: 'gardener', x: 69, y: 30 }, { id: 'p26', item: 'ink', n: 2, x: 74, y: 30 },
  { id: 'p27', item: 'ammoH', n: 15, x: 38, y: 17 }, { id: 'p28', item: 'herbG', x: 26, y: 17 },
  { id: 'p29', item: 'spray', x: 8, y: 12 }, { id: 'p30', item: 'ammoS', n: 6, x: 13, y: 12 }, { id: 'f4', item: 'file', file: 'report', x: 11, y: 12 },
  { id: 'p31', item: 'herbG', x: 24, y: 14 },
  { id: 'p32', item: 'ammoS', n: 6, x: 2, y: 16 }, { id: 'p33', item: 'herbR', x: 6, y: 8 },
  { id: 'p34', item: 'keyBell', x: 2, y: 2 }, { id: 'p35', item: 'herbG', x: 13, y: 6 }, { id: 'p36', item: 'ammoH', n: 15, x: 13, y: 2 },
  { id: 'p37', item: 'magnum', n: 6, x: 19, y: 10 }, { id: 'p38', item: 'ammoM', n: 6, x: 16, y: 8 }, { id: 'p39', item: 'card', x: 23, y: 12 }, { id: 'f5', item: 'file', file: 'manual', x: 17, y: 12 },
  { id: 'p40', item: 'spray', x: 49, y: 17 }, { id: 'p41', item: 'ammoS', n: 6, x: 40, y: 12 }, { id: 'p42', item: 'ammoM', n: 6, x: 49, y: 12 },
  { id: 'p43', item: 'ammoH', n: 15, x: 60, y: 3 }, { id: 'p44', item: 'herbG', x: 71, y: 17 },
  // 第一実験場(ボス戦)の回復
  { id: 'p45', item: 'herbG', x: 40, y: 2 }, { id: 'p46', item: 'herbG', x: 57, y: 9 }, { id: 'p47', item: 'herbR', x: 57, y: 2 }, { id: 'p48', item: 'spray', x: 40, y: 10 },
];

// ---- 敵 ----
// hp: 体力 / spd: 歩く速さ / bite: かみつき / grab: つかみ / sense: 気づく距離
const MONS = {
  zombie: { n: 'ゾンビ', shape: 'zombie', col: 0xa0b090, cloth: 0x4a4a5a, sz: 1, hp: 60, spd: 0.85, chase: 1.05, bite: 16, grab: 1, r: 0.38, sense: 8, xp: 1, groan: 1 },
  zombieCube: { n: 'ゾンビ(?)', shape: 'zombie', col: 0xa0b090, cloth: 0x3a4a6a, sz: 1, hp: 60, spd: 0.85, chase: 1.05, bite: 16, grab: 1, r: 0.38, sense: 8, xp: 1, groan: 1, opt: { blockHead: 1 } },
  zombieB: { n: 'ゾンビ', shape: 'zombie', col: 0xb0a890, cloth: 0x6a5040, sz: 1.05, hp: 70, spd: 0.8, chase: 1.0, bite: 18, grab: 1, r: 0.4, sense: 8, xp: 1, groan: 1, opt: { hair: 0x6a5a40 } },
  labz: { n: 'ゾンビ研究員', shape: 'zombie', col: 0xa8b4a4, cloth: 0xd8d8d0, sz: 1, hp: 75, spd: 0.95, chase: 1.15, bite: 18, grab: 1, r: 0.38, sense: 9, xp: 1, groan: 1 },
  girl: { n: 'ゾンビ娘', shape: 'girl', variant: 'zombie', col: 0x8a9a80, cloth: 0x6a5a58, sz: 1, msz: 1.0, hp: 110, spd: 1.2, chase: 1.6, bite: 22, grab: 1, r: 0.38, sense: 9, xp: 2, groan: 1 },
  nurse: { n: 'ゾンビ看護師', shape: 'girl', variant: 'nurse', col: 0x9aa098, cloth: 0xc0c0b8, sz: 1, msz: 1.0, hp: 120, spd: 1.3, chase: 1.7, bite: 22, grab: 1, r: 0.38, sense: 9, xp: 2, groan: 1 },
  dog: { n: 'ゾンビ犬', shape: 'dog', col: 0x4a3a30, sz: 0.9, hp: 32, spd: 2.2, chase: 5.2, bite: 10, lunge: 1, r: 0.35, sense: 11, xp: 1, bark: 1 },
  crow: { n: 'カラス', shape: 'crow', col: 0x1a1a20, sz: 0.55, hp: 10, spd: 3, chase: 4.0, bite: 5, fly: 1, r: 0.3, sense: 9, xp: 0 },
  mutant: { n: '変異体', shape: 'mutant', col: 0xa05a50, cloth: 0x502824, sz: 1.05, hp: 190, spd: 1.6, chase: 2.6, bite: 22, leap: 1, r: 0.42, sense: 10, xp: 3, screech: 1 },
  boss: { n: '実験体 ベヒモス', shape: 'boss', col: 0x8a6a7a, cloth: 0x3a2a30, sz: 1.75, hp: 2600, spd: 1.4, chase: 1.9, bite: 35, r: 0.85, sense: 30, xp: 20, boss: 1 },
};
// ev: そのイベントで現れる敵(最初はいない)
const SPAWNS = [
  // 屋敷
  // e1: 食堂で死体をむさぼっている(見つけると振り返る演出)。e2 は厨房へ移して、食堂は1対1に
  { id: 'e1', t: 'zombieCube', x: 8, y: 34, fx: 0.35, fz: 0.7, eating: 1 }, { id: 'e2', t: 'zombieB', x: 13, y: 28 },
  { id: 'e3', t: 'zombie', x: 8, y: 26 }, { id: 'e4', t: 'zombieB', x: 12, y: 30 },
  { id: 'e5', t: 'zombie', x: 17, y: 25 },
  { id: 'e6', t: 'zombieB', x: 22, y: 26 }, { id: 'e7', t: 'girl', x: 27, y: 30 },
  { id: 'e8', t: 'zombie', x: 27, y: 47, ev: 'pawKey' }, { id: 'e9', t: 'zombieB', x: 21, y: 40, ev: 'pawKey' },
  { id: 'e10', t: 'mutant', x: 2, y: 25 },
  { id: 'e11', t: 'zombie', x: 38, y: 38 }, { id: 'e12', t: 'zombieB', x: 45, y: 41 }, { id: 'e13', t: 'zombie', x: 41, y: 41 },
  { id: 'e14', t: 'dog', x: 47, y: 44, ev: 'ecorr' }, { id: 'e15', t: 'dog', x: 47, y: 46, ev: 'ecorr' },
  { id: 'e16', t: 'girl', x: 37, y: 50 },
  { id: 'e17', t: 'zombie', x: 37, y: 45, ev: 'shotgun' },
  // 中庭
  { id: 'e18', t: 'dog', x: 58, y: 30 }, { id: 'e19', t: 'dog', x: 70, y: 41 }, { id: 'e20', t: 'dog', x: 66, y: 48 },
  { id: 'e21', t: 'crow', x: 55, y: 34 }, { id: 'e22', t: 'crow', x: 60, y: 43 }, { id: 'e23', t: 'crow', x: 72, y: 36 }, { id: 'e24', t: 'crow', x: 64, y: 28 },
  { id: 'e25', t: 'zombieB', x: 53, y: 27 }, { id: 'e26', t: 'zombie', x: 74, y: 51 },
  // 研究所
  { id: 'e27', t: 'zombie', x: 32, y: 27 }, { id: 'e28', t: 'labz', x: 31, y: 23 },
  { id: 'e29', t: 'mutant', x: 35, y: 14 }, { id: 'e30', t: 'labz', x: 28, y: 14 }, { id: 'e31', t: 'labz', x: 37, y: 16 },
  { id: 'e32', t: 'labz', x: 12, y: 15 }, { id: 'e33', t: 'nurse', x: 20, y: 14 }, { id: 'e34', t: 'labz', x: 23, y: 16 },
  { id: 'e35', t: 'mutant', x: 4, y: 10 },
  { id: 'e36', t: 'labz', x: 6, y: 3 }, { id: 'e37', t: 'labz', x: 11, y: 6 }, { id: 'e38', t: 'nurse', x: 9, y: 2 },
  { id: 'e39', t: 'mutant', x: 44, y: 14 }, { id: 'e40', t: 'mutant', x: 48, y: 15 }, { id: 'e41', t: 'labz', x: 42, y: 13 },
  { id: 'e42', t: 'boss', x: 49, y: 3, ev: 'boss' },
  // 脱出(自爆装置が動いてから)
  { id: 'e43', t: 'mutant', x: 60, y: 12, ev: 'escape' }, { id: 'e44', t: 'mutant', x: 66, y: 17, ev: 'escape' },
  { id: 'e45', t: 'labz', x: 60, y: 7, ev: 'escape' }, { id: 'e46', t: 'nurse', x: 69, y: 17, ev: 'escape' }, { id: 'e47', t: 'labz', x: 64, y: 18, ev: 'escape' },
];

// ---- 調べられる場所のひとこと(x,y のマスの近くで E) ----
const EXAMINE = [
  { x: 21, y: 36, r: 1.6, t: '大きな振り子時計。針は午前0時で止まっている。' },
  { x: 27, y: 49, r: 2.0, t: '正面玄関。外から板が打ちつけられていて、びくともしない。' },
  { x: 7, y: 34, r: 1.3, t: '……館の使用人だったらしい。もう息はない。' },
  { x: 44, y: 39, r: 1.3, t: '仲間の隊員だ……。首すじに、かまれた跡がある。' },
  { x: 42, y: 36, r: 1.6, t: '古いピアノ。鍵盤に血の手形がついている。' },
  { x: 62, y: 38, r: 2.4, t: '猫の形をした噴水。水底で何かが光っている。' },
  { x: 7, y: 4, r: 1.6, t: '割れた培養槽。中身は……どこへ行った?' },
  { x: 49, y: 1, r: 1.6, t: '内側から割られている。「被験体B-07」のラベル……巨大な何かが出ていったようだ。' },
  { x: 54, y: 2, r: 1.4, t: '培養槽。中には何も入っていない。' },
];

// ---- ファイル(拾うと読める。持ち物の枠は使わない) ----
const FILES = {
  chef: {
    n: '料理長の日記',
    t: '9月14日\n主人の客だという白衣の連中が、また地下へ降りていった。\n台所の食材がやたら減る。ネズミのしわざだろうか。\n\n9月16日\n若い給仕のトムが熱を出した。かゆい、かゆいと言って腕をかきむしっている。\n\n9月17日\nトムが厨房の肉をそのまま食っていた。目が白く濁っていた。\n……あれは本当にトムだったのか。',
  },
  master: {
    n: '館の主の手記',
    t: '我が黒百合館の地下には、ネクロス製薬の研究施設がある。\nその入口は、ホールの猫の像が守っている。\n\n「太陽」「月」「星」――三つのメダルを猫の像に捧げよ。\nさすれば鉄の格子は開き、地下への道が現れるであろう。\n\n太陽は東の画廊に、月は庭の噴水に、星は厨房の奥の貯蔵庫に隠した。\n貯蔵庫のカギは、庭師に預けてある。',
  },
  gardener: {
    n: '庭師のメモ',
    t: '番犬たちの様子がおかしい。毛が抜け落ち、骨が見えているのに、まだ動いている。\nもう小屋から出られない。\n\n旦那様から預かった「魚のカギ」はここに置いておく。\n誰か、これを読んだ人がいたら……逃げてくれ。',
  },
  report: {
    n: '研究報告書 No.27',
    t: '【クロユリ・ウイルス感染実験 経過報告】\n被験体B-07(通称ベヒモス)は投与後72時間で体長2.6mに達した。\n心臓の肥大が著しく、胸部から露出。弱点となり得る。\n\n※注意: 漏出事故により研究員の大半が感染。\n感染者は知能を失い、強い飢えにより生きた者を襲う。\n頭部への損傷が、もっとも効果的に活動を止める。',
  },
  manual: {
    n: '緊急対応マニュアル',
    t: '施設内で制御不能な事態が発生した場合、\n最終手段として自爆装置が作動する。\n\n作動後、職員は非常通路を通り、屋上のヘリポートから脱出すること。\n非常扉は自爆装置の作動と同時に開放される。\n\n第一実験場への入室には、主任のカードキーが必要。',
  },
  intro: {
    n: '任務指令書',
    t: '特殊救助チーム「ストレイズ」各員へ\n\n山奥の洋館「黒百合館」で、先行した調査班との通信が途絶えた。\n館の地下には製薬会社の研究施設があるとのうわさがある。\n\n生存者の捜索と、事態の原因の調査を命じる。\n救援ヘリは、合図があればいつでも飛ばせる。\n\n――健闘を祈る。',
  },
};
