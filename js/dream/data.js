'use strict';
// ============================================================
//  データ定義: 八大地獄・敵・ボス・装備・接辞・ユニーク・技
// ============================================================

// ---- 八大地獄 ----
// lv: 第1層の敵レベル。層が下がるごとに +2、ボスはさらに +3
// gen: 'rooms'(部屋と通路) / 'caves'(洞窟)
// theme: 床・壁・明かり・環境光・液体(血の池/溶岩など)の色
const HELLS = [
  {
    id: 'toukatsu', name: '夢の地獄', sin: '井戸の底', lv: 1, floors: 3, gen: 'rooms',
    desc: '黒百合館の井戸の底に広がる、夢とも現ともつかない地獄。最下層には第六天魔王 波旬が待つ。',
    theme: { floor: 0x3c3448, wall: 0x4a2c5c, light: 0xc0a0ff, amb: 0x2a2038, liq: 0x500878, liqE: 0x200030, liqName: '夢の池' },
    mons: ['mouja', 'tetsusou', 'gokusotsu', 'hone_yumi'], boss: ['b_hajun'],
  },
];

// ---- 敵 ----
// hp/dmg は基準値に対する倍率。spd は 1秒に進むマス数、cd は攻撃間隔(秒)
// shape: hum(人型) / beast(四つ足) / fly(飛ぶ) / bug(虫) / ghost(霊) / snake(蛇)
// ai: melee / ranged(弓など・距離を取る) / caster(術の弾) / charger(突進) / boss
// opt: 見た目(horns 角, club 金棒, claw 爪, bow 弓, staff 杖, thin 痩せ, hunch 前かがみ, belly 太鼓腹, eyes 目の光)
const MONS = {
  // 等活地獄
  mouja: { n: '亡者', shape: 'hum', col: 0x8a9478, sz: 1.0, hp: 1.0, dmg: 1.0, spd: 1.3, ai: 'melee', opt: { hunch: 1 } },
  tetsusou: { n: '鉄爪の亡者', shape: 'hum', col: 0x9a8070, sz: 0.95, hp: 0.8, dmg: 1.0, spd: 2.5, ai: 'melee', cd: 0.9, opt: { claw: 1, thin: 1 } },
  gokusotsu: { n: '獄卒鬼', shape: 'hum', col: 0xb03020, sz: 1.35, hp: 2.2, dmg: 1.6, spd: 1.5, ai: 'melee', cd: 1.8, xp: 2, opt: { horns: 1, club: 1, belly: 1 } },
  hone_yumi: { n: '骸の弓兵', shape: 'hum', col: 0xd8d0b8, sz: 0.95, hp: 0.7, dmg: 0.9, spd: 1.8, ai: 'ranged', rng: 7, proj: 0xddddaa, opt: { bow: 1, thin: 1 } },
  // 黒縄地獄
  kokujou_mouja: { n: '黒縄の亡者', shape: 'hum', col: 0x3a3a44, sz: 1.0, hp: 1.1, dmg: 1.0, spd: 1.5, ai: 'melee', opt: { hunch: 1 } },
  gaki: { n: '餓鬼', shape: 'hum', col: 0x9a8a6a, sz: 0.75, hp: 0.5, dmg: 0.7, spd: 2.8, ai: 'melee', cd: 0.8, xp: 0.6, pack: 2, opt: { thin: 1, belly: 1 } },
  kokuken: { n: '黒狗', shape: 'beast', col: 0x202024, sz: 0.9, hp: 0.8, dmg: 1.1, spd: 3.2, ai: 'melee', cd: 1.0, opt: { eyes: 0xff2000 } },
  nawa_gokusotsu: { n: '縄打ちの獄卒', shape: 'hum', col: 0x404070, sz: 1.3, hp: 1.6, dmg: 1.2, spd: 1.6, ai: 'ranged', rng: 6, proj: 0x202020, xp: 1.5, opt: { horns: 1 } },
  // 衆合地獄
  tecchou: { n: '鉄嘴鳥', shape: 'fly', col: 0x707880, sz: 0.9, hp: 0.6, dmg: 0.9, spd: 3.0, ai: 'melee', cd: 1.0, opt: {} },
  touyou_nyokai: { n: '刀葉の女怪', shape: 'hum', col: 0xd0a0c0, sz: 1.0, hp: 0.9, dmg: 1.2, spd: 1.6, ai: 'caster', rng: 7, el: 'cold', proj: 0x90c0ff, opt: { staff: 1, thin: 1 } },
  zouzu: { n: '象頭鬼', shape: 'beast', col: 0x606070, sz: 1.5, hp: 2.6, dmg: 1.7, spd: 1.4, ai: 'charger', cd: 2.0, xp: 2.2, opt: { tusk: 1 } },
  tessan_gokusotsu: { n: '鉄山の獄卒', shape: 'hum', col: 0x6a5a80, sz: 1.35, hp: 2.0, dmg: 1.5, spd: 1.5, ai: 'melee', cd: 1.6, xp: 1.8, opt: { horns: 1, club: 1 } },
  // 叫喚地獄
  nie_mouja: { n: '煮え亡者', shape: 'hum', col: 0xc07050, sz: 1.0, hp: 1.1, dmg: 1.1, spd: 1.6, ai: 'melee', el: 'fire', opt: { hunch: 1 } },
  enki: { n: '煙鬼', shape: 'ghost', col: 0x90a080, sz: 1.1, hp: 0.8, dmg: 1.2, spd: 1.8, ai: 'caster', rng: 7, el: 'poison', proj: 0x80ff40, opt: {} },
  kongouki: { n: '金剛鬼', shape: 'hum', col: 0xa09040, sz: 1.45, hp: 2.8, dmg: 1.6, spd: 1.3, ai: 'melee', cd: 1.8, xp: 2.2, dfm: 1.6, opt: { horns: 1, club: 1, belly: 1 } },
  kyoukanki: { n: '叫喚鬼', shape: 'hum', col: 0x7a3030, sz: 1.2, hp: 1.4, dmg: 1.3, spd: 2.0, ai: 'charger', cd: 1.6, xp: 1.4, opt: { horns: 1, claw: 1 } },
  // 大叫喚地獄
  batsuzetsu: { n: '抜舌鬼', shape: 'hum', col: 0x9a2040, sz: 1.25, hp: 1.6, dmg: 1.4, spd: 1.8, ai: 'melee', cd: 1.3, xp: 1.5, opt: { horns: 1, claw: 1 } },
  itsuwari_kitsune: { n: '偽り狐', shape: 'beast', col: 0xe0b060, sz: 0.85, hp: 0.8, dmg: 1.1, spd: 2.6, ai: 'caster', rng: 6, el: 'fire', proj: 0x60a0ff, opt: { tail: 1 } },
  harimushi: { n: '針虫', shape: 'bug', col: 0x604020, sz: 0.9, hp: 0.9, dmg: 1.0, spd: 1.6, ai: 'ranged', rng: 6, el: 'poison', proj: 0x90ff40, opt: {} },
  dai_gokusotsu: { n: '大獄卒', shape: 'hum', col: 0x802030, sz: 1.55, hp: 3.0, dmg: 1.8, spd: 1.4, ai: 'melee', cd: 1.9, xp: 2.5, opt: { horns: 1, club: 1, belly: 1 } },
  // 焦熱地獄
  kaen_mouja: { n: '火焔亡者', shape: 'hum', col: 0xff6020, sz: 1.0, hp: 1.1, dmg: 1.1, spd: 1.7, ai: 'melee', el: 'fire', res: { fire: 50 }, opt: { hunch: 1, eyes: 0xffff00 } },
  honoo_oni: { n: '炎鬼', shape: 'hum', col: 0xd04010, sz: 1.2, hp: 1.3, dmg: 1.3, spd: 1.6, ai: 'caster', rng: 7, el: 'fire', proj: 0xff8020, res: { fire: 75 }, xp: 1.4, opt: { horns: 1, staff: 1 } },
  tekkushi: { n: '鉄串鬼', shape: 'hum', col: 0x605050, sz: 1.4, hp: 2.4, dmg: 1.7, spd: 1.6, ai: 'charger', cd: 1.7, xp: 2, dfm: 1.3, opt: { horns: 1, spear: 1 } },
  kasha: { n: '火車', shape: 'beast', col: 0x401010, sz: 1.0, hp: 1.0, dmg: 1.2, spd: 3.2, ai: 'melee', cd: 1.0, el: 'fire', res: { fire: 50 }, opt: { eyes: 0xff8000, tail: 1 } },
  // 大焦熱地獄
  homura_daiki: { n: '焔の大鬼', shape: 'hum', col: 0xe05010, sz: 1.6, hp: 3.0, dmg: 1.9, spd: 1.5, ai: 'melee', cd: 1.8, el: 'fire', res: { fire: 75 }, xp: 2.5, opt: { horns: 1, club: 1, belly: 1, eyes: 0xffff40 } },
  youganjuu: { n: '溶岩獣', shape: 'beast', col: 0x502010, sz: 1.3, hp: 2.0, dmg: 1.5, spd: 2.2, ai: 'charger', cd: 1.6, el: 'fire', res: { fire: 75 }, xp: 1.8, opt: { eyes: 0xff6000 } },
  gouka_majo: { n: '業火の魔女', shape: 'hum', col: 0x802040, sz: 1.0, hp: 1.0, dmg: 1.5, spd: 1.7, ai: 'caster', rng: 8, el: 'fire', proj: 0xff4000, res: { fire: 50 }, xp: 1.5, opt: { staff: 1, thin: 1 } },
  karyuushi: { n: '火竜の子', shape: 'fly', col: 0xc04010, sz: 1.0, hp: 1.0, dmg: 1.2, spd: 2.8, ai: 'ranged', rng: 6, el: 'fire', proj: 0xff6020, res: { fire: 75 }, opt: {} },
  // 阿鼻地獄
  abi_rasetsu: { n: '阿鼻の羅刹', shape: 'hum', col: 0x401020, sz: 1.3, hp: 2.0, dmg: 1.7, spd: 2.2, ai: 'melee', cd: 1.2, xp: 1.8, opt: { horns: 1, claw: 1, eyes: 0xff0040 } },
  magun_hei: { n: '魔軍兵', shape: 'hum', col: 0x302040, sz: 1.15, hp: 1.6, dmg: 1.5, spd: 1.8, ai: 'melee', cd: 1.3, xp: 1.5, dfm: 1.3, opt: { horns: 1, spear: 1 } },
  yasha: { n: '夜叉', shape: 'hum', col: 0x205040, sz: 1.1, hp: 1.3, dmg: 1.5, spd: 3.0, ai: 'melee', cd: 0.9, xp: 1.5, opt: { horns: 1, claw: 1, thin: 1 } },
  magun_yumi: { n: '魔軍弓兵', shape: 'hum', col: 0x403050, sz: 1.05, hp: 1.1, dmg: 1.4, spd: 1.9, ai: 'ranged', rng: 8, el: 'cold', proj: 0xa0c0ff, xp: 1.3, opt: { bow: 1, horns: 1 } },
  tetsu_orochi: { n: '鉄の大蛇', shape: 'snake', col: 0x506050, sz: 1.3, hp: 2.6, dmg: 1.7, spd: 1.8, ai: 'caster', rng: 6, el: 'poison', proj: 0x80ff40, xp: 2.2, dfm: 1.4, opt: { eyes: 0xffff00 } },

  // 鬼娘(プレイヤーのモデルを複製して角と金棒をつけたもの。全地獄にまれに出る)
  oni_aka: { n: '赤鬼娘', shape: 'model', variant: 'red', col: 0xc03030, sz: 1.0, msz: 1.0, hp: 1.7, dmg: 1.5, spd: 2.0, ai: 'melee', cd: 1.3, xp: 1.8, opt: { horns: 1, club: 1 } },
  oni_ao: { n: '青鬼娘', shape: 'model', variant: 'blue', col: 0x3050c0, sz: 1.0, msz: 1.0, hp: 1.3, dmg: 1.2, spd: 2.6, ai: 'melee', cd: 1.0, xp: 1.6, el: 'cold', opt: { horns: 1, club: 1 } },

  // ---- ボス(第六天魔王 波旬と、その「魔の十軍」の将・三人の娘) ----
  b_bhiru: {
    n: '怖畏魔将 ビールー', title: '魔の十軍・第六軍「恐怖」', shape: 'hum', col: 0x6a1010, sz: 2.3, hp: 28, dmg: 2.4, spd: 1.7, ai: 'boss', cd: 1.6, boss: 1,
    abil: ['slam', 'summon', 'charge'], summon: 'mouja', opt: { horns: 1, club: 1, belly: 1, eyes: 0xff3000 },
    intro: '怖れよ、人の子。殺し殺される恐怖こそ、この地獄の糧なり。',
  },
  b_kuppipasa: {
    n: '飢渇魔将 クッピパーサ', title: '魔の十軍・第三軍「飢えと渇き」', shape: 'hum', col: 0x8a7a50, sz: 2.4, hp: 30, dmg: 2.4, spd: 2.0, ai: 'boss', cd: 1.3, boss: 1,
    abil: ['charge', 'summon', 'bolt'], summon: 'gaki', el: 'poison', proj: 0xa0ff60, opt: { thin: 1, belly: 1, claw: 1, eyes: 0xffff00 },
    intro: '腹が減った……喉が渇いた……お前の血肉で満たしてくれよう。',
  },
  b_kama: {
    n: '欲貪魔将 カーマ', title: '魔の十軍・第一軍「欲望」', shape: 'hum', col: 0xc04080, sz: 2.2, hp: 30, dmg: 2.4, spd: 1.8, ai: 'boss', cd: 1.5, boss: 1,
    abil: ['nova', 'teleport', 'bolt'], el: 'cold', proj: 0xff80c0, opt: { staff: 1, thin: 1, eyes: 0xff80ff },
    intro: '欲しいものはなんでもあげる。だから、こちらへいらっしゃい……。',
  },
  b_tina: {
    n: '惛眠魔将 ティーナミッダ', title: '魔の十軍・第五軍「惛沈と睡眠」', shape: 'hum', col: 0x507040, sz: 2.6, hp: 34, dmg: 2.6, spd: 1.4, ai: 'boss', cd: 1.8, boss: 1,
    abil: ['poisonfield', 'summon', 'slam'], summon: 'enki', el: 'poison', proj: 0x80ff40, opt: { horns: 1, belly: 1, club: 1, eyes: 0xc0ff40 },
    intro: 'ふぁ……眠れ……酒に酔い、まどろみのうちに煮え湯で溶けてしまえ……。',
  },
  b_makka: {
    n: '偽善魔将 マッカ', title: '魔の十軍・第八軍「偽善と強情」', shape: 'hum', col: 0x6040a0, sz: 2.2, hp: 32, dmg: 2.6, spd: 1.9, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['clones', 'teleport', 'bolt', 'nova'], el: 'light', proj: 0xc0a0ff, opt: { horns: 1, staff: 1, eyes: 0xffffff },
    intro: 'わたしは嘘などつかぬ。……さて、本物のわたしはどれでしょう？',
  },
  b_vicikiccha: {
    n: '疑惑魔将 ヴィチキッチャー', title: '魔の十軍・第七軍「疑い」', shape: 'hum', col: 0xa03010, sz: 2.5, hp: 36, dmg: 2.8, spd: 1.8, ai: 'boss', cd: 1.5, boss: 1,
    abil: ['firefield', 'nova', 'charge'], el: 'fire', proj: 0xff6020, res: { fire: 75 }, opt: { horns: 1, club: 1, eyes: 0xffaa00 },
    intro: '仏など居らぬ。救いなど無い。疑え、疑え、すべてを疑え！',
  },
  b_tanha: {
    n: '魔王の娘 タンハー', title: '第六天魔王の長女「渇愛」', shape: 'hum', col: 0xd02050, sz: 1.9, hp: 16, dmg: 2.6, spd: 2.2, ai: 'boss', cd: 1.3, boss: 1,
    abil: ['bolt', 'teleport', 'charge'], el: 'fire', proj: 0xff3060, res: { fire: 50 }, opt: { staff: 1, thin: 1, eyes: 0xff60a0 },
    intro: '父上の御許には行かせない。わたしたち三人が、あなたを愛してあげる。',
  },
  b_arati: {
    n: '魔王の娘 アラティ', title: '第六天魔王の次女「嫌悪」', shape: 'hum', col: 0x3050c0, sz: 1.9, hp: 16, dmg: 2.6, spd: 2.0, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['nova', 'bolt'], el: 'cold', proj: 0x80c0ff, res: { cold: 50 }, opt: { staff: 1, thin: 1, eyes: 0x80c0ff },
  },
  b_raga: {
    n: '魔王の娘 ラガー', title: '第六天魔王の三女「貪欲」', shape: 'hum', col: 0xc0a020, sz: 1.9, hp: 16, dmg: 2.6, spd: 2.0, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['firefield', 'bolt', 'teleport'], el: 'light', proj: 0xffff60, res: { light: 50 }, opt: { staff: 1, thin: 1, eyes: 0xffff80 },
  },
  b_hajun: {
    n: '第六天魔王 波旬', title: '他化自在天の主・魔羅', shape: 'hum', col: 0x200010, sz: 3.2, hp: 70, dmg: 3.2, spd: 1.9, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['nova', 'summon', 'slam', 'firefield', 'teleport', 'bolt'], summon: 'magun_hei', el: 'fire', proj: 0xff2040, res: { fire: 40, cold: 40, light: 40, poison: 40 },
    opt: { horns: 1, club: 1, eyes: 0xff0030, crown: 1 },
    intro: '我は第六天魔王 波旬。欲界の頂に坐し、衆生の煩悩を喰らう者。小さき剣士よ、汝の煩悩もまた美味であろう。',
  },
};

// ---- 中ボス(各地獄の第2層。捕まったあやかしの牢番) ----
Object.assign(MONS, {
  m_gozu: { n: '牛頭鬼', title: '等活地獄の牢番', shape: 'hum', col: 0x6a3a20, sz: 1.8, hp: 10, dmg: 2.0, spd: 1.6, ai: 'boss', cd: 1.6, mid: 1, abil: ['slam', 'charge'], opt: { horns: 1, club: 1, belly: 1, eyes: 0xff4000 }, intro: 'ぶもぉ……あやかしの羽根は高く売れるのだ。邪魔をするな、人間！' },
  m_mezu: { n: '馬頭鬼', title: '黒縄地獄の牢番', shape: 'hum', col: 0x50402a, sz: 1.8, hp: 10, dmg: 2.0, spd: 2.0, ai: 'boss', cd: 1.4, mid: 1, abil: ['charge', 'summon'], summon: 'kokuken', opt: { horns: 1, spear: 1, eyes: 0xffaa00 }, intro: 'ひひぃん！ 縄で縛ったあやかしを取り返しに来たか。お前も縛ってやる！' },
  m_abou: { n: '阿傍羅刹', title: '衆合地獄の牢番', shape: 'hum', col: 0x704070, sz: 1.7, hp: 10, dmg: 2.0, spd: 1.9, ai: 'boss', cd: 1.4, mid: 1, abil: ['bolt', 'teleport'], el: 'cold', proj: 0xc080ff, opt: { horns: 1, staff: 1, eyes: 0xff80ff }, intro: '美しいものは、閉じこめて眺めるに限る。お前もそう思わぬか？' },
  m_kamaban: { n: '釜番の大鬼', title: '叫喚地獄の牢番', shape: 'hum', col: 0x806030, sz: 1.9, hp: 11, dmg: 2.1, spd: 1.4, ai: 'boss', cd: 1.7, mid: 1, abil: ['poisonfield', 'slam'], el: 'poison', proj: 0x80ff40, opt: { horns: 1, club: 1, belly: 1, eyes: 0xc0ff40 }, intro: 'ぐふふ、あやかしの煮込みはさぞ酒に合うだろうなぁ……ひっく。' },
  m_zetsu: { n: '舌抜き鬼王', title: '大叫喚地獄の牢番', shape: 'hum', col: 0x902040, sz: 1.8, hp: 11, dmg: 2.2, spd: 1.8, ai: 'boss', cd: 1.4, mid: 1, abil: ['nova', 'bolt'], el: 'light', proj: 0xffc0ff, opt: { horns: 1, claw: 1, eyes: 0xffffff }, intro: 'このあやかしは嘘をつかぬと言い張る。ならば舌はいらぬなぁ？' },
  m_tetsujou: { n: '鉄城の獄長', title: '焦熱地獄の牢番', shape: 'hum', col: 0x504040, sz: 1.9, hp: 12, dmg: 2.3, spd: 1.6, ai: 'boss', cd: 1.6, mid: 1, abil: ['firefield', 'charge'], el: 'fire', proj: 0xff6020, res: { fire: 50 }, dfm: 1.4, opt: { horns: 1, spear: 1, eyes: 0xffaa00 }, intro: '鉄の城から逃げられた者はおらぬ。あやかしも、お前もだ。' },
  m_kasha: { n: '火車の頭領', title: '大焦熱地獄の牢番', shape: 'beast', col: 0x401010, sz: 1.8, hp: 12, dmg: 2.3, spd: 2.4, ai: 'boss', cd: 1.4, mid: 1, abil: ['charge', 'firefield'], el: 'fire', res: { fire: 75 }, opt: { eyes: 0xff6000, tail: 1 }, intro: 'ニャアアア……亡骸を運ぶついでに、光る小さいのも拾っておいたのさ。' },
  m_yashaou: { n: '夜叉王', title: '阿鼻地獄の牢番', shape: 'hum', col: 0x104030, sz: 1.8, hp: 13, dmg: 2.4, spd: 2.4, ai: 'boss', cd: 1.2, mid: 1, abil: ['teleport', 'summon', 'slam'], summon: 'yasha', opt: { horns: 1, claw: 1, eyes: 0x40ffa0 }, intro: '月のあやかしは波旬さまへの献上品よ。返してほしくば、この夜叉王を越えてゆけ！' },
});
// 中ボス・ボスは鬼娘のモデルで描く(読み込めなかったときは opt の手作り人形)
// msz: モデルの大きさ。look: 肌・髪・目・服・スカートの色、角(oni/big/one/long/bull/horse/cat)、武器(club/staff/spear/sword/none)
const MODEL_LOOKS = {
  m_gozu: { msz: 1.35, look: { skin: 0xc08860, hair: 0x3a2010, eye: 0xff6000, cloth: 0x603020, skirt: 0xc08040, horn: 'bull', hornCol: 0xe8dcc0, weapon: 'club' } },
  m_mezu: { msz: 1.35, look: { skin: 0xd8b088, hair: 0x2a1a10, eye: 0xffaa00, cloth: 0x403020, skirt: 0x806040, horn: 'horse', hornCol: 0x8a6040, weapon: 'spear' } },
  m_abou: { msz: 1.3, look: { skin: 0xd0a0e0, hair: 0x602070, eye: 0xff80ff, cloth: 0x602070, skirt: 0xc080ff, horn: 'long', weapon: 'staff' } },
  m_kamaban: { msz: 1.4, look: { skin: 0xc8c870, hair: 0x606020, eye: 0xc0ff40, cloth: 0x705020, skirt: 0xa0a040, horn: 'oni', weapon: 'club' } },
  m_zetsu: { msz: 1.35, look: { skin: 0xe05070, hair: 0xffffff, eye: 0xffffff, cloth: 0x802040, skirt: 0xff80a0, horn: 'one', weapon: 'staff' } },
  m_tetsujou: { msz: 1.4, look: { skin: 0xa0a0b0, hair: 0x303030, eye: 0xffaa00, cloth: 0x404050, skirt: 0x808090, horn: 'long', hornCol: 0x606068, weapon: 'spear' } },
  m_kasha: { msz: 1.35, look: { skin: 0x904030, hair: 0x201010, eye: 0xff6000, cloth: 0x301010, skirt: 0xff5020, horn: 'cat', hornCol: 0x301010, weapon: 'club', wcol: 0x601808 } },
  m_yashaou: { msz: 1.4, look: { skin: 0x50b090, hair: 0x103020, eye: 0x40ffa0, cloth: 0x104030, skirt: 0x40c080, horn: 'long', weapon: 'spear' } },
  b_bhiru: { msz: 1.6, look: { skin: 0xd83020, hair: 0x100000, eye: 0xff3000, cloth: 0x400808, skirt: 0xff3020, horn: 'big', weapon: 'club' } },
  b_kuppipasa: { msz: 1.6, look: { skin: 0xb8a878, hair: 0x606040, eye: 0xffff00, cloth: 0x404020, skirt: 0x908050, horn: 'one', weapon: 'club' } },
  b_kama: { msz: 1.55, look: { skin: 0xffb0c8, hair: 0xff60a0, eye: 0xff80ff, cloth: 0xc04080, skirt: 0xff80c0, horn: 'long', hornCol: 0xffe0f0, weapon: 'staff' } },
  b_tina: { msz: 1.65, look: { skin: 0x90c070, hair: 0x406030, eye: 0xc0ff40, cloth: 0x405020, skirt: 0x80c040, horn: 'bull', weapon: 'club' } },
  b_makka: { msz: 1.55, look: { skin: 0xa080f0, hair: 0xffffff, eye: 0xffffff, cloth: 0x503090, skirt: 0xc0a0ff, horn: 'long', weapon: 'staff' } },
  b_vicikiccha: { msz: 1.65, look: { skin: 0xff8040, hair: 0x601000, eye: 0xffaa00, cloth: 0x601000, skirt: 0xff6020, horn: 'big', weapon: 'spear' } },
  b_tanha: { msz: 1.35, look: { skin: 0xff8098, hair: 0xff3060, eye: 0xff60a0, cloth: 0xa01840, skirt: 0xff4070, horn: 'long', weapon: 'staff' } },
  b_arati: { msz: 1.35, look: { skin: 0x90b0ff, hair: 0x3050c0, eye: 0x80c0ff, cloth: 0x203080, skirt: 0x6090ff, horn: 'long', weapon: 'staff' } },
  b_raga: { msz: 1.35, look: { skin: 0xffe090, hair: 0xd0a020, eye: 0xffff80, cloth: 0x806010, skirt: 0xffd040, horn: 'long', weapon: 'staff' } },
  b_hajun: { msz: 1.95, look: { skin: 0x806070, hair: 0x100008, eye: 0xff0030, cloth: 0x200008, skirt: 0x800020, horn: 'big', hornCol: 0x200810, crown: 1, halo: 0x400010, weapon: 'sword' } },
};
for (const k in MODEL_LOOKS) Object.assign(MONS[k], { shape: 'model' }, MODEL_LOOKS[k]);

HELLS.forEach((h, i) => h.mid =['m_gozu', 'm_mezu', 'm_abou', 'm_kamaban', 'm_zetsu', 'm_tetsujou', 'm_kasha', 'm_yashaou'][i]);

// ---- あやかし(中ボスを倒して助けると仲間になる) ----
// role: atk(魔法弾で攻撃) / slow(足止め) / speed(追い風) / earth(大地の加護) / heal(回復) / mana(マナ)
// hp: あやかしの体力の倍率。mp: 1回の行動で使うマナ
const FAIRIES = [
  {
    id: 'homura', n: 'ホムラ', kind: '炎のあやかし', hell: 0, col: 0xff6030, role: 'atk', el: 'fire', cd: 1.2, mult: 1.0, mp: 3, hp: 1, d: '炎の魔法弾で近くの敵を撃つ(魔法攻撃)',
    capt: 'くっ……殺せ！ 鬼なんかに、炎のあやかしが屈すると思ったら大間違いよ！',
    free: '……え、あんた鬼じゃないの？ た、助けてなんて頼んでないんだからね！ ……でも、借りは返す主義なの。しかたないから、ついてってあげる。',
  },
  {
    id: 'minamo', n: 'ミナモ', kind: '水のあやかし', hell: 1, col: 0x40a0ff, role: 'slow', el: 'water', cd: 1.5, mult: 0.4, mp: 3, hp: 1, d: '水の泡で撃ち、敵の足を止める(大きく鈍らせ、一瞬ひるませる)',
    capt: 'くっ……殺しなさい。縄に縛られたこの姿を、これ以上さらすくらいなら……！',
    free: 'まあ……本当に助けてくださったのですね。疑ってごめんなさい。このご恩、癒しの水でお返しいたします。',
  },
  {
    id: 'yuki', n: 'ユキ', kind: '氷のあやかし', hell: 2, col: 0xb0e8ff, role: 'atk', el: 'cold', cd: 1.4, mult: 0.9, mp: 3, hp: 0.9, d: '氷の魔法弾で撃ち、敵の動きを鈍らせる',
    capt: '……殺せば。……泣いてない。これは、溶けた氷。',
    free: '……ありがと。……べつに、うれしくない。……ちょっとだけ、うれしい。',
  },
  {
    id: 'hayate', n: 'ハヤテ', kind: '風のあやかし', hell: 3, col: 0x80ff90, role: 'speed', hp: 0.9, d: '追い風: 移動速度 +15%・攻撃速度 +15%・命中 +25%',
    capt: 'くっ、殺せーっ！ ……いや待って、やっぱ今のナシ！ 殺さないで！ 風は自由じゃなきゃダメなの！',
    free: 'ひゃっほーう、外だー！ あんたいいヤツじゃん！ よーし、追い風びゅんびゅん吹かせてあげる！',
  },
  {
    id: 'inabi', n: 'イナビ', kind: '雷のあやかし', hell: 4, col: 0xffff60, role: 'atk', el: 'light', cd: 1.8, mult: 0.8, chain: 3, mp: 6, hp: 1, d: '雷の魔法で近くの敵3体を同時に撃つ',
    capt: 'くっ……殺すがいい！ だがこのイナビ、嘘だけはつかぬ！ 舌を抜かれようとも！',
    free: '……礼を言う。そなたの剣、まことの剣と見た。我が雷、そなたのために振るおう。',
  },
  {
    id: 'kanae', n: 'カナエ', kind: '岩のあやかし', hell: 5, col: 0xd0a060, role: 'earth', hp: 1.8, d: '大地の加護: 防御 +40%・生命 +15%(このあやかし自身も頑丈)',
    capt: 'くっ、殺せ。……岩は、熱くても、溶けても、泣かない。',
    free: 'うん。……助けてくれて、ありがとう。カナエ、かたい。だから、守る。',
  },
  {
    id: 'hikari', n: 'ヒカリ', kind: '光のあやかし', hell: 6, col: 0xfff0b0, role: 'heal', cd: 4, mp: 12, hp: 1, d: '傷ついたとき、光で生命を回復してくれる(ほかのあやかしも少し回復)',
    capt: 'くっ……殺しなさい！ 光は、どんな炎にも穢されたりしませんっ！',
    free: 'あなたが……わたしの光を、闇の中から見つけてくれたのですね。もう、ひとりにはしません。',
  },
  {
    id: 'tsukuyo', n: 'ツクヨ', kind: '月のあやかし', hell: 7, col: 0xa080ff, role: 'mana', hp: 0.9, d: 'マナの回復 +100%・会心率 +5%',
    capt: 'くっ……殺しなさいな。波旬への献上品になるくらいなら、ここで散るほうがましよ。',
    free: 'ふふ、物好きな剣士さん。月は気まぐれだけれど……あなたの夜くらいは、照らしてあげてもいいわ。',
  },
];
const FAIRY = {}; FAIRIES.forEach(f => FAIRY[f.id] = f);
const FAIRY_MAX = 4;

// 魔将(エリート)の名前
const ELITE_PRE = ['血塗れの', '狂乱の', '冥府の', '不浄の', '百眼の', '鉄面の', '業火の', '無間の', '飢えた', '呪われた', '千手の', '骸の'];
const ELITE_SUF = ['黒丸', '鬼哭', '腐れ爪', '骨砕き', '首狩り', '赤目', '大口', '屍喰らい', '鉄牙', '針山'];
// エリートの特性
const ELITE_MODS = {
  strong: { n: '剛力' },
  fast: { n: '俊足' },
  fire: { n: '炎の加護' },
  cold: { n: '冷気の加護' },
  light: { n: '雷の加護' },
  stone: { n: '石肌' },
  vamp: { n: '吸血' },
};

// ---- 装備のベース ----
// slot: weapon / shield / helm / armor / gloves / boots / belt / amulet / ring
// q: 出現レベル。dmg: 武器の基礎ダメージ。spd: 1回振る秒数。th: 両手持ち(盾が持てない)
// def: 防御 [最小,最大]。blk: 盾の防御率(%)。rs/rd: 必要筋力・敏捷
const BASES = {};
function _b(id, o) { BASES[id] = Object.assign({ id }, o); }
// 片手剣
_b('short_sword', { n: 'ショートソード', slot: 'weapon', wt: 'sword', dmg: [2, 7], spd: 0.55, q: 1, rs: 0, rd: 0 });
_b('scimitar', { n: 'シミター', slot: 'weapon', wt: 'sword', dmg: [2, 9], spd: 0.5, q: 4, rs: 0, rd: 21 });
_b('sabre', { n: 'サーベル', slot: 'weapon', wt: 'sword', dmg: [3, 10], spd: 0.5, q: 8, rs: 25, rd: 25 });
_b('falchion', { n: 'ファルシオン', slot: 'weapon', wt: 'sword', dmg: [8, 16], spd: 0.6, q: 12, rs: 42, rd: 0 });
_b('broad_sword', { n: 'ブロードソード', slot: 'weapon', wt: 'sword', dmg: [7, 14], spd: 0.55, q: 15, rs: 48, rd: 0 });
_b('long_sword', { n: 'ロングソード', slot: 'weapon', wt: 'sword', dmg: [4, 20], spd: 0.55, q: 19, rs: 55, rd: 39 });
_b('war_sword', { n: 'ウォーソード', slot: 'weapon', wt: 'sword', dmg: [9, 22], spd: 0.55, q: 25, rs: 71, rd: 45 });
_b('rune_sword', { n: 'ルーンソード', slot: 'weapon', wt: 'sword', dmg: [14, 30], spd: 0.55, q: 32, rs: 85, rd: 55 });
_b('elder_sword', { n: 'エルダーソード', slot: 'weapon', wt: 'sword', dmg: [20, 40], spd: 0.52, q: 39, rs: 100, rd: 65 });
_b('phantom_blade', { n: 'ファントムブレード', slot: 'weapon', wt: 'sword', dmg: [26, 55], spd: 0.5, q: 46, rs: 115, rd: 80 });
// 両手剣
_b('two_hand_sword', { n: 'ツーハンデッドソード', slot: 'weapon', wt: 'sword', th: 1, dmg: [8, 17], spd: 0.7, q: 9, rs: 35, rd: 27 });
_b('claymore', { n: 'クレイモア', slot: 'weapon', wt: 'sword', th: 1, dmg: [13, 30], spd: 0.7, q: 17, rs: 47, rd: 0 });
_b('giant_sword', { n: 'ジャイアントソード', slot: 'weapon', wt: 'sword', th: 1, dmg: [19, 45], spd: 0.72, q: 27, rs: 75, rd: 46 });
_b('flamberge', { n: 'フランベルジュ', slot: 'weapon', wt: 'sword', th: 1, dmg: [27, 62], spd: 0.72, q: 36, rs: 95, rd: 60 });
_b('great_blade', { n: 'グレートブレード', slot: 'weapon', wt: 'sword', th: 1, dmg: [40, 92], spd: 0.75, q: 46, rs: 125, rd: 70 });
// ワンド・杖(ネクロマンサー向け。誰でも持てる)
_b('wand', { n: 'ワンド', slot: 'weapon', wt: 'wand', dmg: [2, 4], spd: 0.5, q: 1, rs: 0, rd: 0 });
_b('yew_wand', { n: 'イチイのワンド', slot: 'weapon', wt: 'wand', dmg: [2, 8], spd: 0.5, q: 8, rs: 0, rd: 0 });
_b('bone_wand', { n: 'ボーンワンド', slot: 'weapon', wt: 'wand', dmg: [3, 9], spd: 0.5, q: 15, rs: 0, rd: 0 });
_b('grim_wand', { n: 'グリムワンド', slot: 'weapon', wt: 'wand', dmg: [5, 13], spd: 0.5, q: 26, rs: 0, rd: 0 });
_b('lich_wand', { n: 'リッチワンド', slot: 'weapon', wt: 'wand', dmg: [10, 24], spd: 0.48, q: 40, rs: 0, rd: 0 });
_b('short_staff', { n: 'ショートスタッフ', slot: 'weapon', wt: 'staff', th: 1, dmg: [2, 6], spd: 0.6, q: 1, rs: 0, rd: 0 });
_b('war_staff', { n: 'ウォースタッフ', slot: 'weapon', wt: 'staff', th: 1, dmg: [12, 28], spd: 0.62, q: 22, rs: 25, rd: 0 });
_b('elder_staff', { n: 'エルダースタッフ', slot: 'weapon', wt: 'staff', th: 1, dmg: [22, 48], spd: 0.62, q: 40, rs: 44, rd: 0 });
// 斧・鈍器
_b('hand_axe', { n: 'ハンドアックス', slot: 'weapon', wt: 'axe', dmg: [3, 6], spd: 0.5, q: 3, rs: 0, rd: 0 });
_b('axe', { n: 'アックス', slot: 'weapon', wt: 'axe', dmg: [4, 11], spd: 0.6, q: 7, rs: 32, rd: 0 });
_b('war_axe', { n: 'ウォーアックス', slot: 'weapon', wt: 'axe', dmg: [10, 18], spd: 0.6, q: 22, rs: 67, rd: 0 });
_b('great_axe', { n: 'グレートアックス', slot: 'weapon', wt: 'axe', th: 1, dmg: [24, 58], spd: 0.75, q: 34, rs: 105, rd: 0 });
_b('club', { n: 'クラブ', slot: 'weapon', wt: 'mace', dmg: [1, 6], spd: 0.55, q: 1, rs: 0, rd: 0 });
_b('mace', { n: 'メイス', slot: 'weapon', wt: 'mace', dmg: [3, 10], spd: 0.6, q: 8, rs: 27, rd: 0 });
_b('morning_star', { n: 'モーニングスター', slot: 'weapon', wt: 'mace', dmg: [7, 16], spd: 0.6, q: 15, rs: 36, rd: 0 });
_b('flail', { n: 'フレイル', slot: 'weapon', wt: 'mace', dmg: [1, 28], spd: 0.62, q: 21, rs: 41, rd: 35 });
_b('war_hammer', { n: 'ウォーハンマー', slot: 'weapon', wt: 'mace', dmg: [19, 29], spd: 0.65, q: 30, rs: 83, rd: 0 });
// 盾
_b('buckler', { n: 'バックラー', slot: 'shield', def: [4, 6], blk: 20, q: 1, rs: 12 });
_b('small_shield', { n: 'スモールシールド', slot: 'shield', def: [8, 10], blk: 25, q: 5, rs: 22 });
_b('large_shield', { n: 'ラージシールド', slot: 'shield', def: [12, 14], blk: 32, q: 11, rs: 34 });
_b('kite_shield', { n: 'カイトシールド', slot: 'shield', def: [16, 18], blk: 35, q: 15, rs: 47 });
_b('tower_shield', { n: 'タワーシールド', slot: 'shield', def: [22, 25], blk: 42, q: 22, rs: 75 });
_b('gothic_shield', { n: 'ゴシックシールド', slot: 'shield', def: [30, 35], blk: 40, q: 30, rs: 60 });
_b('dragon_shield', { n: 'ドラゴンシールド', slot: 'shield', def: [44, 51], blk: 42, q: 40, rs: 91 });
_b('aegis', { n: 'イージス', slot: 'shield', def: [60, 72], blk: 45, q: 48, rs: 120 });
// 兜
_b('cap', { n: 'キャップ', slot: 'helm', def: [3, 5], q: 1, rs: 0 });
_b('skull_cap', { n: 'スカルキャップ', slot: 'helm', def: [8, 11], q: 5, rs: 15 });
_b('helm', { n: 'ヘルム', slot: 'helm', def: [15, 18], q: 11, rs: 26 });
_b('full_helm', { n: 'フルヘルム', slot: 'helm', def: [23, 26], q: 15, rs: 41 });
_b('great_helm', { n: 'グレートヘルム', slot: 'helm', def: [30, 35], q: 23, rs: 63 });
_b('crown', { n: 'クラウン', slot: 'helm', def: [25, 45], q: 29, rs: 55 });
_b('bone_visage', { n: 'ボーンヴァイザー', slot: 'helm', def: [45, 58], q: 38, rs: 90 });
_b('demon_helm', { n: 'デーモンヘルム', slot: 'helm', def: [60, 75], q: 47, rs: 110 });
// 鎧
_b('quilted', { n: 'キルトアーマー', slot: 'armor', def: [8, 11], q: 1, rs: 12 });
_b('leather', { n: 'レザーアーマー', slot: 'armor', def: [14, 17], q: 3, rs: 15 });
_b('studded', { n: 'スタデッドレザー', slot: 'armor', def: [32, 35], q: 8, rs: 27 });
_b('ring_mail', { n: 'リングメイル', slot: 'armor', def: [45, 48], q: 11, rs: 36 });
_b('chain_mail', { n: 'チェインメイル', slot: 'armor', def: [72, 75], q: 15, rs: 48 });
_b('splint_mail', { n: 'スプリントメイル', slot: 'armor', def: [90, 95], q: 20, rs: 51 });
_b('plate_mail', { n: 'プレートメイル', slot: 'armor', def: [108, 116], q: 24, rs: 65 });
_b('gothic_plate', { n: 'ゴシックプレート', slot: 'armor', def: [128, 135], q: 32, rs: 70 });
_b('full_plate', { n: 'フルプレート', slot: 'armor', def: [150, 161], q: 37, rs: 80 });
_b('ancient_armor', { n: 'エンシェントアーマー', slot: 'armor', def: [218, 233], q: 45, rs: 100 });
// 手袋・靴・帯
_b('leather_gloves', { n: 'レザーグローブ', slot: 'gloves', def: [2, 3], q: 1, rs: 0 });
_b('heavy_gloves', { n: 'ヘビーグローブ', slot: 'gloves', def: [3, 5], q: 7, rs: 0 });
_b('chain_gloves', { n: 'チェーングローブ', slot: 'gloves', def: [8, 9], q: 12, rs: 25 });
_b('light_gauntlets', { n: 'ライトガントレット', slot: 'gloves', def: [9, 11], q: 20, rs: 45 });
_b('gauntlets', { n: 'ガントレット', slot: 'gloves', def: [12, 15], q: 27, rs: 60 });
_b('war_gauntlets', { n: 'ウォーガントレット', slot: 'gloves', def: [22, 28], q: 42, rs: 90 });
_b('boots', { n: 'ブーツ', slot: 'boots', def: [2, 3], q: 1, rs: 0 });
_b('heavy_boots', { n: 'ヘビーブーツ', slot: 'boots', def: [5, 6], q: 7, rs: 18 });
_b('chain_boots', { n: 'チェーンブーツ', slot: 'boots', def: [8, 9], q: 12, rs: 30 });
_b('light_plated', { n: 'ライトプレートブーツ', slot: 'boots', def: [9, 11], q: 20, rs: 50 });
_b('greaves', { n: 'グリーヴ', slot: 'boots', def: [12, 15], q: 27, rs: 70 });
_b('war_boots', { n: 'ウォーブーツ', slot: 'boots', def: [22, 28], q: 42, rs: 95 });
_b('sash', { n: 'サッシュ', slot: 'belt', def: [2, 2], q: 1, rs: 0 });
_b('light_belt', { n: 'ライトベルト', slot: 'belt', def: [3, 3], q: 7, rs: 0 });
_b('belt', { n: 'ベルト', slot: 'belt', def: [5, 5], q: 12, rs: 25 });
_b('heavy_belt', { n: 'ヘビーベルト', slot: 'belt', def: [6, 6], q: 20, rs: 45 });
_b('plated_belt', { n: 'プレートベルト', slot: 'belt', def: [8, 11], q: 27, rs: 60 });
_b('war_belt', { n: 'ウォーベルト', slot: 'belt', def: [15, 20], q: 42, rs: 90 });
// 装身具(必ず魔法以上)
_b('amulet', { n: 'アミュレット', slot: 'amulet', q: 1, rs: 0, jewel: 1 });
_b('ring', { n: 'リング', slot: 'ring', q: 1, rs: 0, jewel: 1 });

const SLOT_NAMES = { weapon: '武器', shield: '盾', helm: '兜', armor: '鎧', gloves: '手袋', boots: '靴', belt: '帯', amulet: '首飾り', ring: '指輪' };
const SLOT_ICON = { weapon: '⚔', shield: '🛡', helm: '⛑', armor: '🥋', gloves: '🧤', boots: '👢', belt: '➰', amulet: '📿', ring: '💍' };
const WT_ICON = { sword: '🗡', axe: '🪓', mace: '🔨', wand: '🦴', staff: '🪄' };
const EQUIP_SLOTS = ['helm', 'amulet', 'weapon', 'armor', 'shield', 'gloves', 'belt', 'boots', 'ring1', 'ring2'];

// ---- 能力値の名前と表示 ----
const STAT_TXT = {
  dmgPct: v => `攻撃力 +${v}%`,
  dmgMin: v => `最小ダメージ +${v}`,
  dmgMax: v => `最大ダメージ +${v}`,
  ar: v => `命中 +${v}`,
  def: v => `防御 +${v}`,
  defPct: v => `防御 +${v}%`,
  str: v => `筋力 +${v}`,
  dex: v => `敏捷 +${v}`,
  vit: v => `体力 +${v}`,
  ene: v => `気力 +${v}`,
  allAttr: v => `全能力値 +${v}`,
  life: v => `生命 +${v}`,
  mana: v => `マナ +${v}`,
  fireDmg: v => `火炎ダメージ +${Math.ceil(v / 3)}〜${v}`,
  coldDmg: v => `冷気ダメージ +${Math.ceil(v / 3)}〜${v}`,
  lightDmg: v => `雷撃ダメージ +1〜${v}`,
  poisonDmg: v => `毒ダメージ +${v} (3秒)`,
  resF: v => `火炎耐性 +${v}%`,
  resC: v => `冷気耐性 +${v}%`,
  resL: v => `雷撃耐性 +${v}%`,
  resP: v => `毒耐性 +${v}%`,
  resAll: v => `全耐性 +${v}%`,
  ls: v => `与えたダメージの ${v}% を生命に吸収`,
  ms: v => `与えたダメージの ${v}% をマナに吸収`,
  ias: v => `攻撃速度 +${v}%`,
  frw: v => `移動速度 +${v}%`,
  crit: v => `会心率 +${v}% (2倍ダメージ)`,
  mf: v => `魔法の品が見つかる確率 +${v}%`,
  gf: v => `拾えるお金 +${v}%`,
  regen: v => `生命の自然回復 +${v}/秒`,
  block: v => `防御率 +${v}%`,
  thorns: v => `近接攻撃してきた敵に ${v} ダメージを返す`,
  lok: v => `敵を倒すと生命 +${v}`,
  mok: v => `敵を倒すとマナ +${v}`,
  dr: v => `受けるダメージ -${v}`,
  skillAll: v => `剣士の技すべて +${v}`,
  demonDmg: v => `魔将・ボスへの攻撃力 +${v}%`,
  stunChance: v => `${v}% の確率で敵をひるませる`,
  minionPct: v => `しもべの体力・攻撃力 +${v}%`,
};

// ---- 接辞(魔法・レアの付加効果) ----
// t: p(前置き)/s(後置き)。nm: ランクごとの名前。tr: [出現レベル, 最小, 最大]
const S_W = ['weapon'], S_ARM = ['helm', 'armor', 'shield', 'gloves', 'boots', 'belt'], S_JEW = ['amulet', 'ring'];
const S_ALL = S_W.concat(S_ARM, S_JEW);
const AFFIXES = [
  { t: 'p', st: 'dmgPct', nm: ['頑丈な', '鋭い', '残酷な', '凶悪な', '無慈悲な'], tr: [[1, 10, 20], [8, 21, 40], [17, 41, 65], [29, 66, 100], [41, 101, 150]], sl: S_W },
  { t: 'p', st: 'dmgMax', nm: ['尖った', '研がれた', '刃こぼれなき'], tr: [[1, 1, 3], [12, 4, 8], [30, 9, 18]], sl: S_W.concat(['gloves', 'ring', 'amulet']) },
  { t: 'p', st: 'ar', nm: ['熟練の', '達人の', '剣聖の'], tr: [[1, 10, 30], [12, 31, 80], [28, 81, 180]], sl: S_W.concat(['gloves', 'ring', 'amulet', 'helm']) },
  { t: 'p', st: 'defPct', nm: ['硬い', '強化された', '鉄壁の', '金剛の'], tr: [[1, 10, 25], [10, 26, 50], [22, 51, 80], [36, 81, 120]], sl: S_ARM },
  { t: 'p', st: 'def', nm: ['丈夫な', '堅牢な', '岩のような'], tr: [[1, 3, 10], [12, 11, 30], [28, 31, 70]], sl: S_ARM },
  { t: 'p', st: 'fireDmg', nm: ['熱き', '燃える', '焦熱の'], tr: [[3, 3, 6], [15, 8, 18], [32, 20, 45]], sl: S_W.concat(['ring', 'amulet', 'gloves']) },
  { t: 'p', st: 'coldDmg', nm: ['冷たい', '凍てつく', '紅蓮の'], tr: [[3, 3, 5], [15, 7, 15], [32, 16, 38]], sl: S_W.concat(['ring', 'amulet']) },
  { t: 'p', st: 'lightDmg', nm: ['火花の', '雷鳴の', '霹靂の'], tr: [[3, 6, 10], [15, 14, 28], [32, 30, 70]], sl: S_W.concat(['ring', 'amulet', 'gloves']) },
  { t: 'p', st: 'resAll', nm: ['輝く', '虹色の', '清浄なる'], tr: [[8, 3, 8], [20, 9, 15], [36, 16, 25]], sl: ['shield', 'amulet', 'ring', 'helm', 'armor'] },
  { t: 'p', st: 'mana', nm: ['蒼き', '碧き', '瑠璃色の'], tr: [[1, 5, 15], [14, 16, 30], [30, 31, 60]], sl: ['ring', 'amulet', 'helm', 'shield'] },
  { t: 'p', st: 'skillAll', nm: ['剣鬼の', '剣神の'], tr: [[24, 1, 1], [44, 2, 2]], sl: ['amulet', 'weapon', 'helm'] },
  { t: 'p', st: 'demonDmg', nm: ['破魔の', '降魔の'], tr: [[6, 20, 50], [26, 51, 120]], sl: S_W },
  { t: 'p', st: 'minionPct', nm: ['死霊の', '冥王の'], tr: [[4, 10, 25], [24, 26, 60]], sl: ['weapon', 'helm', 'amulet', 'shield'] },
  { t: 'p', st: 'mf', nm: ['幸運な', '強運の'], tr: [[5, 5, 15], [25, 16, 30]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'life', nm: ['〈狐〉', '〈狼〉', '〈虎〉', '〈獅子〉', '〈象〉'], tr: [[1, 3, 10], [10, 11, 25], [20, 26, 45], [32, 46, 70], [44, 71, 100]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'str', nm: ['〈力〉', '〈怪力〉', '〈金剛力〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ALL },
  { t: 's', st: 'dex', nm: ['〈技〉', '〈技巧〉', '〈神技〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ALL },
  { t: 's', st: 'vit', nm: ['〈活力〉', '〈頑健〉', '〈不死身〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ALL },
  { t: 's', st: 'ene', nm: ['〈集中〉', '〈叡智〉', '〈悟り〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'ls', nm: ['〈蛭〉', '〈吸血〉', '〈吸血鬼〉'], tr: [[4, 2, 3], [16, 4, 6], [34, 7, 9]], sl: S_W.concat(['ring', 'amulet', 'gloves']) },
  { t: 's', st: 'ms', nm: ['〈吸魂〉', '〈魂喰らい〉'], tr: [[6, 2, 3], [22, 4, 6]], sl: S_W.concat(['ring', 'amulet']) },
  { t: 's', st: 'ias', nm: ['〈迅速〉', '〈疾風〉', '〈神速〉'], tr: [[3, 10, 10], [15, 20, 20], [30, 30, 30]], sl: S_W.concat(['gloves']) },
  { t: 's', st: 'frw', nm: ['〈旅人〉', '〈飛脚〉', '〈天狗〉'], tr: [[3, 10, 10], [15, 20, 20], [30, 30, 30]], sl: ['boots'] },
  { t: 's', st: 'crit', nm: ['〈急所〉', '〈必殺〉'], tr: [[8, 3, 6], [26, 7, 12]], sl: S_W.concat(['gloves', 'ring', 'amulet', 'helm']) },
  { t: 's', st: 'gf', nm: ['〈小判〉', '〈千両箱〉'], tr: [[1, 20, 40], [20, 41, 80]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'resF', nm: ['〈耐火〉', '〈防火〉'], tr: [[1, 5, 15], [14, 16, 30]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'resC', nm: ['〈耐寒〉', '〈防寒〉'], tr: [[1, 5, 15], [14, 16, 30]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'resL', nm: ['〈耐雷〉', '〈避雷〉'], tr: [[1, 5, 15], [14, 16, 30]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'resP', nm: ['〈耐毒〉', '〈解毒〉'], tr: [[1, 5, 15], [14, 16, 30]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'regen', nm: ['〈再生〉', '〈蘇生〉'], tr: [[4, 1, 3], [24, 4, 8]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'block', nm: ['〈守護〉', '〈鉄壁〉'], tr: [[1, 5, 10], [18, 11, 20]], sl: ['shield'] },
  { t: 's', st: 'thorns', nm: ['〈棘〉', '〈針山〉'], tr: [[3, 3, 8], [20, 10, 40]], sl: ['armor', 'shield'] },
  { t: 's', st: 'lok', nm: ['〈生命の糧〉'], tr: [[6, 2, 8]], sl: S_W.concat(['helm', 'ring', 'amulet']) },
  { t: 's', st: 'mok', nm: ['〈魂の糧〉'], tr: [[6, 1, 4]], sl: S_W.concat(['helm', 'ring', 'amulet']) },
  { t: 's', st: 'dr', nm: ['〈不動〉', '〈金剛身〉'], tr: [[10, 1, 3], [30, 4, 10]], sl: ['armor', 'shield', 'helm', 'belt'] },
  { t: 's', st: 'stunChance', nm: ['〈衝撃〉'], tr: [[5, 10, 25]], sl: S_W },
];

// レアの名前
const RARE_A = ['血塗れ', '骸', '業', '煉獄', '修羅', '鬼哭', '冥府', '無明', '夜叉', '羅刹', '黄泉', '奈落', '月影', '雷鳴', '紅蓮', '黒鉄'];
const RARE_B = { weapon: ['の牙', 'の刃', 'の爪', 'の断罪', 'の一閃'], shield: ['の壁', 'の守り', 'の門'], helm: ['の冠', 'の面', 'の角'], armor: ['の衣', 'の鎧', 'の殻'], gloves: ['の掌', 'の握り', 'の拳'], boots: ['の歩み', 'の足跡', 'の疾走'], belt: ['の帯', 'の締め', 'の鎖'], amulet: ['の数珠', 'の護符', 'の目'], ring: ['の輪', 'の契り', 'の環'] };

// ---- ユニーク(固有名の品) ----
// a: 付加効果。数値か [最小,最大]
const UNIQUES = [
  { n: '倶利伽羅剣', base: 'long_sword', q: 18, a: { dmgPct: [120, 160], fireDmg: [18, 30], ar: [100, 150], resF: 30, ls: 5 }, lore: '不動明王の右手の剣。黒竜が巻きついている。' },
  { n: '七星剣', base: 'sabre', q: 9, a: { dmgPct: [80, 110], lightDmg: [10, 20], ias: 20, dex: 7, crit: 7 }, lore: '北斗の七つ星が刻まれた古剣。' },
  { n: '童子切', base: 'war_sword', q: 26, a: { dmgPct: [140, 180], demonDmg: 150, str: 15, crit: 10, lok: 8 }, lore: '鬼の首を斬り落としたという名刀。' },
  { n: '鬼丸', base: 'rune_sword', q: 33, a: { dmgPct: [150, 200], demonDmg: 100, ls: 7, stunChance: 25, resAll: 10 }, lore: '夢に出る鬼を、ひとりでに斬り捨てた太刀。' },
  { n: '三日月', base: 'phantom_blade', q: 46, a: { dmgPct: [180, 240], ias: 30, coldDmg: [30, 40], crit: 12, skillAll: 1 }, lore: '天下五剣のうちもっとも美しい。打ち除けの三日月が浮かぶ。' },
  { n: '大般若', base: 'claymore', q: 17, a: { dmgPct: [130, 170], vit: 15, life: 40, ar: 120, stunChance: 20 }, lore: '六百貫の値がついたことから、大般若経六百巻にちなむ。' },
  { n: '降魔の大剣', base: 'flamberge', q: 36, a: { dmgPct: [170, 220], demonDmg: 120, fireDmg: [30, 45], skillAll: 1, ls: 6 }, lore: '魔を降すために鍛えられた波打つ刃。' },
  { n: '金剛杵の戦槌', base: 'war_hammer', q: 30, a: { dmgPct: [150, 190], lightDmg: [40, 60], str: 20, stunChance: 35 }, lore: '煩悩を打ち砕く金剛杵を戦槌に仕立てたもの。' },
  { n: '蓮華の盾', base: 'kite_shield', q: 15, a: { defPct: [80, 120], resAll: [15, 25], block: 15, regen: 5 }, lore: '泥より出でて泥に染まらず。' },
  { n: '持国天の盾', base: 'gothic_shield', q: 30, a: { defPct: [120, 160], block: 20, life: 50, thorns: 30, dr: 6 }, lore: '東方を守護する四天王の盾。' },
  { n: '毘沙門天の鎧', base: 'plate_mail', q: 24, a: { defPct: [120, 160], str: 15, vit: 15, resAll: 15, dr: 7 }, lore: '北方を守る多聞天の甲冑。' },
  { n: '阿修羅の胴丸', base: 'studded', q: 8, a: { defPct: [80, 120], ias: 20, str: 8, dex: 8, thorns: 8 }, lore: '戦い続ける者の鎧。三面六臂でも着られる。' },
  { n: '増長天の兜', base: 'great_helm', q: 23, a: { defPct: [100, 140], life: 40, ar: 100, crit: 6, lok: 5 }, lore: '南方を守護する四天王の兜。' },
  { n: '広目天の眼', base: 'crown', q: 29, a: { defPct: [60, 100], mf: [40, 60], gf: 80, resAll: 15, skillAll: 1 }, lore: 'すべてを見通す西方の守護者の冠。' },
  { n: '金剛力士の籠手', base: 'chain_gloves', q: 12, a: { defPct: [60, 90], str: 15, ias: 20, dmgMax: 6 }, lore: '阿形・吽形の剛力が宿る。' },
  { n: '韋駄天の靴', base: 'heavy_boots', q: 7, a: { defPct: [50, 80], frw: 40, dex: 10, resL: 20 }, lore: '仏舎利を盗んだ鬼を追って一瞬で須弥山を駆けた神の靴。' },
  { n: '不動明王の羂索', base: 'heavy_belt', q: 20, a: { defPct: [60, 100], life: 60, str: 10, dr: 8, resF: 25 }, lore: '煩悩を縛り上げる明王の縄。' },
  { n: '百八の数珠', base: 'amulet', q: 15, a: { allAttr: 8, resAll: 20, mana: 40, regen: 6, mf: 20 }, lore: '百八の煩悩をひとつずつ数える数珠。' },
  { n: '如意宝珠', base: 'amulet', q: 34, a: { skillAll: 2, life: 50, ls: 5, resAll: 15, mf: 35 }, lore: 'あらゆる願いを叶えるという宝の珠。' },
  { n: '黄泉比良坂の杖', base: 'bone_wand', q: 15, a: { minionPct: [50, 80], ene: 15, mana: 40, skillAll: 1, resP: 20 }, lore: '生者と死者の国の境に立つ坂の、千引の岩から削り出したワンド。' },
  { n: '冥府の王笏', base: 'elder_staff', q: 40, a: { minionPct: [90, 130], skillAll: 2, ene: 25, life: 60, resAll: 15 }, lore: '死者の軍勢を従える王の杖。' },
  { n: '舎利の指輪', base: 'ring', q: 10, a: { life: 25, mana: 25, resAll: 10, lok: 5, mok: 3 }, lore: '聖者の遺骨を納めた小さな指輪。' },
  { n: '修羅の指輪', base: 'ring', q: 28, a: { dmgPct: 30, ar: [120, 180], ls: 6, crit: 8, str: 10 }, lore: '戦いをやめられぬ者の指輪。' },
];

// ---- 剣士の技 ----
// req: 覚えられるレベル。max: 最大ランク。mp: 消費マナ
const SKILLS = [
  { id: 'bash', n: '強打', g: '打', type: 'active', req: 1, mp: 2, d: lv => `大きく振りかぶって叩き斬る。攻撃力 +${50 + 15 * lv}%、命中 +${20 + 5 * lv}%。敵を押し返す。` },
  { id: 'warcry', n: '鬨の声', g: '鬨', type: 'active', req: 2, mp: 6, d: lv => `雄叫びをあげ ${20 + 4 * lv}秒間、防御 +${30 + 8 * lv}%・攻撃力 +${10 + 4 * lv}%。近くの敵をひるませる。` },
  { id: 'resolve', n: '不動心', g: '不', type: 'passive', req: 1, d: lv => `[常時] 防御 +${15 + 5 * lv}%、生命 +${4 + 2 * lv}%、全耐性 +${2 * lv}%。` },
  { id: 'mastery', n: '剣の極意', g: '極', type: 'passive', req: 1, d: lv => `[常時] 命中 +${20 + 8 * lv}%、攻撃力 +${10 + 6 * lv}%、会心率 +${2 + lv}%。` },
  { id: 'dash', n: '突進斬', g: '突', type: 'active', req: 6, mp: 5, d: lv => `指した場所まで一気に駆け抜け、通り道の敵すべてを斬る。攻撃力 ${100 + 20 * lv}%。駆けている間は無敵。` },
  { id: 'spin', n: '旋風斬', g: '旋', type: 'active', req: 12, mp: 4, hold: 1, d: lv => `押している間、回転しながら進み周りの敵を斬り続ける。攻撃力 ${70 + 12 * lv}%(0.3秒ごと)。マナ 4/0.5秒。` },
  { id: 'slam', n: '地割り', g: '割', type: 'active', req: 18, mp: 10, d: lv => `剣を地に叩きつけ、半径3マスの敵に攻撃力 ${150 + 25 * lv}% のダメージ。1秒間ひるませる。` },
  { id: 'wave', n: '真空斬', g: '真', type: 'active', req: 24, mp: 8, d: lv => `真空の刃を飛ばし、貫いた敵すべてに攻撃力 ${120 + 20 * lv}% のダメージ。` },
];
SKILLS.forEach(s => s.cls = s.cls || 'sword');
// ---- ネクロマンサーの技 ----
SKILLS.push(
  { cls: 'necro', id: 'raise', n: '骸骨召喚', g: '骸', type: 'active', req: 1, mp: 8, d: lv => `剣を持った骸骨の戦士を呼ぶ。体力 +${10 * lv}%・攻撃力 +${12 * lv}%。しもべは「1+レベル÷5」体まで(骸骨魔導師と合わせて)。上限のときは一番古いしもべと入れ替わる。` },
  { cls: 'necro', id: 'spear', n: '骨の槍', g: '槍', type: 'active', req: 1, mp: 6, d: lv => `骨の槍を飛ばし、貫いた敵すべてに ${Math.round(8 + 7 * lv)}〜${Math.round(14 + 11 * lv)}(+レベル×2)の魔法ダメージ(耐性を無視)。` },
  { cls: 'necro', id: 'nmastery', n: '死霊術の極意', g: '霊', type: 'passive', req: 1, d: lv => `[常時] しもべの体力 +${20 + 8 * lv}%、攻撃力 +${15 + 7 * lv}%。` },
  { cls: 'necro', id: 'bonearmor', n: '骨の鎧', g: '鎧', type: 'active', req: 6, mp: 12, d: lv => `骨の鎧をまとい、${20 + 15 * lv}(+レベル×3)のダメージを吸収する。` },
  { cls: 'necro', id: 'curse', n: '衰弱の呪い', g: '呪', type: 'active', req: 6, mp: 9, d: lv => `指した場所の半径 ${(3 + 0.2 * lv).toFixed(1)} マスの敵に呪いをかける。${8 + lv}秒間、受けるダメージ +50%。` },
  { cls: 'necro', id: 'skmage', n: '骸骨魔導師', g: '魔', type: 'active', req: 12, mp: 10, d: lv => `火・氷・雷・毒のいずれかの弾を撃つ骸骨を呼ぶ。攻撃力 +${12 * lv}%。骸骨の戦士と合わせて上限まで。` },
  { cls: 'necro', id: 'bonenova', n: '骨の嵐', g: '嵐', type: 'active', req: 18, mp: 15, d: lv => `全方位に骨の破片を16本飛ばし、それぞれ ${Math.round(10 + 6 * lv)}(+レベル×2)の魔法ダメージ。` },
  { cls: 'necro', id: 'golem', n: '血のゴーレム', g: '血', type: 'active', req: 24, mp: 25, d: lv => `頑丈な血のゴーレムを1体だけ呼ぶ。体力と攻撃力は骸骨の3倍・2倍(+${10 * lv}%)。殴るたびに主の生命を回復する。` },
);
const SKILL = {}; SKILLS.forEach(s => SKILL[s.id] = s);

// ---- 職業 ----
// life/mana: 体力・気力 1 あたり。lvLife/lvMana: レベル 1 あたり。fairyMax: 同時に連れて行けるあやかし
const CLASSES = {
  necro: {
    id: 'necro', n: 'ネクロマンサー', desc: '骸骨のしもべを従え、骨の術と呪いで戦う。しもべは「1+レベル÷5」体まで。あやかしは1人まで。',
    stats: { str: 15, dex: 25, vit: 15, ene: 25 }, life: 2, mana: 2.5, lvLife: 1.5, lvMana: 2, fairyMax: 1,
    skills: { raise: 1, spear: 1 }, hot: { r: 'spear', 1: 'raise', 2: null, 3: null, 4: null, 5: null },
    gear: { weapon: 'wand', armor: 'quilted' },
  },
};
// しもべ(骸骨・魔導師)の上限
function minionCap(level) { return Math.min(10, 1 + Math.floor(level / 5)); }

// 経験値
function xpNeed(L) { return Math.round(80 * Math.pow(L, 1.85)); }
// 敵のレベルによる強さの倍率
function lvHP(l) { return 1 + (l - 1) * 0.25 + (l - 1) * (l - 1) * 0.012; }
function lvDmg(l) { return 1 + (l - 1) * 0.2 + (l - 1) * (l - 1) * 0.006; }

// ---- 夢編の調整 ----
MONS.b_hajun.hp = 34; MONS.b_hajun.dmg = 2.2;
MONS.b_hajun.intro = 'ほう……夢の底まで落ちてきたか、人の子よ。目覚めたくば、我を討ってみせよ。';
