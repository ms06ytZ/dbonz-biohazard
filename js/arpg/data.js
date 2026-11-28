'use strict';
// ============================================================
//  データ定義: 下水道の区画・ネズミ・ボス・仲間・装備・接辞・ユニーク・技
// ============================================================

// ---- 下水道の8区画(配列名は昔の名残で HELLS) ----
// lv: 第1層の敵レベル。層が下がるごとに +2、ボスはさらに +3
// gen: 'rooms'(部屋と通路) / 'caves'(洞窟)
// sin: 区画のひとこと説明(案内に出る)
// theme: 床・壁・明かり・環境光・液体(汚水など)の色
const HELLS = [
  {
    id: 'dobu', name: 'ドブ川口', sin: 'ネズミ軍の見張り場', lv: 1, floors: 3, gen: 'rooms',
    desc: '街のドブ川が下水道へ流れこむ入口。ネズミー大王の手下たちが見張りに立ち、街の食べ物をこっそり運びこんでいる。',
    theme: { floor: 0x4a4438, wall: 0x5e4c3a, light: 0xffc880, amb: 0x2a2620, liq: 0x3a4a20, liqE: 0x121c00, liqName: '汚水' },
    mons: ['dobu', 'kone', 'nezuhei', 'pachinko'], boss: ['b_dobumaru'],
  },
  {
    id: 'hedoro', name: 'ヘドロ沼', sin: 'くさい・きたない・おなかがすく', lv: 7, floors: 3, gen: 'caves',
    desc: 'ゴミとヘドロがたまった暗い沼。腹ペコのネズミとゴキブリがうようよしている。においで鼻が曲がりそうだ。',
    theme: { floor: 0x2e3428, wall: 0x1e2418, light: 0xb0ff90, amb: 0x1a2418, liq: 0x2a4010, liqE: 0x0a2000, liqName: 'ヘドロ' },
    mons: ['hedoro_nezu', 'harapeko', 'gokiburi', 'himo_nezu'], boss: ['b_gajigaji'],
  },
  {
    id: 'pipe', name: '排水管の迷路', sin: '冷たい水と魔法', lv: 13, floors: 3, gen: 'rooms',
    desc: '太い鉄の排水管がどこまでも続く迷路。魔法をあやつるネズミが住みつき、冷たい風がふきぬける。',
    theme: { floor: 0x3a3c42, wall: 0x4a5260, light: 0xa0d0ff, amb: 0x202838, liq: 0x203850, liqE: 0x081828, liqName: '冷たい排水' },
    mons: ['koumori', 'majo_nezu', 'oodobu', 'kabuto_nezu'], boss: ['b_chuchurina'],
  },
  {
    id: 'kinoko', name: '毒キノコの洞', sin: '胞子とねむけ', lv: 19, floors: 3, gen: 'caves',
    desc: '光る毒キノコが生いしげる洞穴。胞子を吸うとねむくなり、力じまんのネズミたちが待ちかまえる。',
    theme: { floor: 0x3a3a2c, wall: 0x2a2a1c, light: 0xc8ff90, amb: 0x2a3020, liq: 0x405010, liqE: 0x1a2a00, liqName: '毒の水たまり' },
    mons: ['kinoko_nezu', 'gas_obake', 'chikara_nezu', 'abare_nezu'], boss: ['b_nemuchu'],
  },
  {
    id: 'kagami', name: '鏡の貯水槽', sin: 'うそつきとニセモノ', lv: 25, floors: 3, gen: 'rooms',
    desc: '水面が鏡のように光る巨大な貯水槽。ニセモノに化けるネズミがいて、どれが本物かわからない。',
    theme: { floor: 0x30303a, wall: 0x2c3450, light: 0xc0a0ff, amb: 0x201830, liq: 0x203060, liqE: 0x081030, liqName: '貯水' },
    mons: ['kamitsuki', 'itachi', 'harinezumi', 'dai_nezuhei'], boss: ['b_usochu'],
  },
  {
    id: 'shoukyaku', name: '焼却炉の裏', sin: 'あつい・あつい・あつい', lv: 31, floors: 3, gen: 'caves',
    desc: '街のゴミを燃やす焼却炉の裏側。煮えたぎる廃油の池があり、火を吹くネズミがあばれている。',
    theme: { floor: 0x3a2418, wall: 0x2a1408, light: 0xff8030, amb: 0x402010, liq: 0xff4400, liqE: 0xc02000, liqName: '燃える廃油' },
    mons: ['hinoko_nezu', 'hifuki_nezu', 'kushi_nezu', 'higuruma'], boss: ['b_kaenchu'],
  },
  {
    id: 'joka', name: 'ネズミー城 城下', sin: '大王の親衛隊', lv: 37, floors: 3, gen: 'rooms',
    desc: '下水の底に築かれたネズミー城の城下町。盗んだ金ぴかの宝で飾られ、大王の親衛隊と三姉妹が守っている。',
    theme: { floor: 0x40301c, wall: 0x503018, light: 0xffc040, amb: 0x502010, liq: 0xff6000, liqE: 0xe03000, liqName: '溶けた黄金' },
    mons: ['shinei_nezu', 'kiba_nezu', 'kyutei_majo', 'hidama_koumori'], boss: ['b_benichu', 'b_aochu', 'b_kichu'],
  },
  {
    id: 'gyokuza', name: 'ネズミー城 玉座の間', sin: 'ネズミー大王', lv: 43, floors: 3, gen: 'rooms',
    desc: 'ネズミー城の最深部。街じゅうから盗んだ宝の山の上に、ネズミー大王の玉座がある。',
    theme: { floor: 0x201018, wall: 0x300818, light: 0xff4060, amb: 0x200818, liq: 0x900020, liqE: 0x500010, liqName: '紅い汚水' },
    mons: ['konoe_nezu', 'yari_nezu', 'ninja_nezu', 'yumi_nezu', 'oounagi'], boss: ['b_daiou'],
  },
];

// ---- 敵 ----
// hp/dmg は基準値に対する倍率。spd は 1秒に進むマス数、cd は攻撃間隔(秒)
// shape: hum(二本足のネズミ) / beast(四つ足) / fly(飛ぶ) / bug(虫・ハリネズミ) / ghost(おばけ) / snake(ウナギ)
// ai: melee / ranged(パチンコ・弓など・距離を取る) / caster(術の弾) / charger(突進) / boss
// opt: 見た目(rat ネズミの頭と尻尾, club こん棒, claw 爪, bow 弓, staff 杖, spear 槍, thin 痩せ, hunch 前かがみ, belly 太鼓腹, eyes 目の光, crown 冠, cape マント)
// 二本足(hum)と四つ足(beast)の敵は、描くときに自動でネズミの頭と尻尾がつく(norat: 1 でつけない)
const MONS = {
  // ドブ川口
  dobu: { n: 'ドブネズミ', shape: 'hum', col: 0x7a6a5a, sz: 0.9, hp: 1.0, dmg: 1.0, spd: 1.4, ai: 'melee', opt: { hunch: 1 } },
  kone: { n: '子ネズミ', shape: 'beast', col: 0x8a7a6a, sz: 0.6, hp: 0.45, dmg: 0.7, spd: 3.0, ai: 'melee', cd: 0.8, xp: 0.6, pack: 2, opt: {} },
  nezuhei: { n: 'ネズミ兵', shape: 'hum', col: 0x6a5848, sz: 1.3, hp: 2.2, dmg: 1.6, spd: 1.5, ai: 'melee', cd: 1.8, xp: 2, opt: { club: 1, belly: 1 } },
  pachinko: { n: 'パチンコネズミ', shape: 'hum', col: 0x9a8a70, sz: 0.9, hp: 0.7, dmg: 0.9, spd: 1.8, ai: 'ranged', rng: 7, proj: 0xb0a090, opt: { bow: 1, thin: 1 } },
  // ヘドロ沼
  hedoro_nezu: { n: 'ヘドロネズミ', shape: 'hum', col: 0x4a5a3a, sz: 1.0, hp: 1.1, dmg: 1.0, spd: 1.5, ai: 'melee', el: 'poison', opt: { hunch: 1 } },
  harapeko: { n: '腹ペコ子ネズミ', shape: 'hum', col: 0x9a8a6a, sz: 0.7, hp: 0.5, dmg: 0.7, spd: 2.8, ai: 'melee', cd: 0.8, xp: 0.6, pack: 2, opt: { thin: 1, belly: 1 } },
  gokiburi: { n: '大ゴキブリ', shape: 'bug', col: 0x4a2a10, sz: 0.8, hp: 0.8, dmg: 1.1, spd: 3.2, ai: 'melee', cd: 1.0, opt: {} },
  himo_nezu: { n: 'ひも投げネズミ', shape: 'hum', col: 0x505a40, sz: 1.2, hp: 1.6, dmg: 1.2, spd: 1.6, ai: 'ranged', rng: 6, proj: 0x606040, xp: 1.5, opt: {} },
  // 排水管の迷路
  koumori: { n: '下水コウモリ', shape: 'fly', col: 0x504858, sz: 0.9, hp: 0.6, dmg: 0.9, spd: 3.0, ai: 'melee', cd: 1.0, opt: {} },
  majo_nezu: { n: '魔女ネズミ', shape: 'hum', col: 0xa090b0, sz: 1.0, hp: 0.9, dmg: 1.2, spd: 1.6, ai: 'caster', rng: 7, el: 'cold', proj: 0x90c0ff, opt: { staff: 1, thin: 1, cape: 0x403070 } },
  oodobu: { n: '大ドブネズミ', shape: 'beast', col: 0x5a5048, sz: 1.5, hp: 2.6, dmg: 1.7, spd: 1.4, ai: 'charger', cd: 2.0, xp: 2.2, opt: { eyes: 0xff4020 } },
  kabuto_nezu: { n: '鉄かぶとネズミ', shape: 'hum', col: 0x6a6070, sz: 1.35, hp: 2.0, dmg: 1.5, spd: 1.5, ai: 'melee', cd: 1.6, xp: 1.8, dfm: 1.3, opt: { club: 1, helm: 1 } },
  // 毒キノコの洞
  kinoko_nezu: { n: 'キノコ頭ネズミ', shape: 'hum', col: 0xa08060, sz: 1.0, hp: 1.1, dmg: 1.1, spd: 1.6, ai: 'melee', el: 'poison', opt: { hunch: 1, shroom: 0xc03030 } },
  gas_obake: { n: '下水ガスおばけ', shape: 'ghost', col: 0x90a080, sz: 1.1, hp: 0.8, dmg: 1.2, spd: 1.8, ai: 'caster', rng: 7, el: 'poison', proj: 0x80ff40, opt: {} },
  chikara_nezu: { n: '力じまんネズミ', shape: 'hum', col: 0x8a7040, sz: 1.45, hp: 2.8, dmg: 1.6, spd: 1.3, ai: 'melee', cd: 1.8, xp: 2.2, dfm: 1.6, opt: { club: 1, belly: 1 } },
  abare_nezu: { n: 'あばれネズミ', shape: 'hum', col: 0x7a4030, sz: 1.2, hp: 1.4, dmg: 1.3, spd: 2.0, ai: 'charger', cd: 1.6, xp: 1.4, opt: { claw: 1 } },
  // 鏡の貯水槽
  kamitsuki: { n: 'かみつきネズミ', shape: 'hum', col: 0x6a5060, sz: 1.25, hp: 1.6, dmg: 1.4, spd: 1.8, ai: 'melee', cd: 1.3, xp: 1.5, opt: { claw: 1 } },
  itachi: { n: 'ずる賢いイタチ', shape: 'beast', col: 0xc09050, sz: 0.85, hp: 0.8, dmg: 1.1, spd: 2.6, ai: 'caster', rng: 6, el: 'fire', proj: 0x60a0ff, opt: { tail: 1, norat: 1 } },
  harinezumi: { n: 'トゲトゲハリネズミ', shape: 'bug', col: 0x705030, sz: 0.9, hp: 0.9, dmg: 1.0, spd: 1.6, ai: 'ranged', rng: 6, el: 'poison', proj: 0xd0c090, opt: {} },
  dai_nezuhei: { n: '大ネズミ兵', shape: 'hum', col: 0x704040, sz: 1.55, hp: 3.0, dmg: 1.8, spd: 1.4, ai: 'melee', cd: 1.9, xp: 2.5, opt: { club: 1, belly: 1 } },
  // 焼却炉の裏
  hinoko_nezu: { n: '火の粉ネズミ', shape: 'hum', col: 0xd06030, sz: 1.0, hp: 1.1, dmg: 1.1, spd: 1.7, ai: 'melee', el: 'fire', res: { fire: 50 }, opt: { hunch: 1, eyes: 0xffff00 } },
  hifuki_nezu: { n: '火吹きネズミ', shape: 'hum', col: 0xb04018, sz: 1.2, hp: 1.3, dmg: 1.3, spd: 1.6, ai: 'caster', rng: 7, el: 'fire', proj: 0xff8020, res: { fire: 75 }, xp: 1.4, opt: { staff: 1 } },
  kushi_nezu: { n: '串ざしネズミ', shape: 'hum', col: 0x605050, sz: 1.4, hp: 2.4, dmg: 1.7, spd: 1.6, ai: 'charger', cd: 1.7, xp: 2, dfm: 1.3, opt: { spear: 1 } },
  higuruma: { n: '火の車ネズミ', shape: 'beast', col: 0x502010, sz: 1.0, hp: 1.0, dmg: 1.2, spd: 3.2, ai: 'melee', cd: 1.0, el: 'fire', res: { fire: 50 }, opt: { eyes: 0xff8000 } },
  // ネズミー城 城下
  shinei_nezu: { n: '親衛隊ネズミ', shape: 'hum', col: 0x705030, sz: 1.6, hp: 3.0, dmg: 1.9, spd: 1.5, ai: 'melee', cd: 1.8, el: 'fire', res: { fire: 75 }, xp: 2.5, opt: { club: 1, belly: 1, helm: 1, eyes: 0xffff40 } },
  kiba_nezu: { n: 'ネズミ騎兵', shape: 'beast', col: 0x4a3020, sz: 1.3, hp: 2.0, dmg: 1.5, spd: 2.2, ai: 'charger', cd: 1.6, el: 'fire', res: { fire: 75 }, xp: 1.8, opt: { eyes: 0xff6000 } },
  kyutei_majo: { n: '宮廷魔女ネズミ', shape: 'hum', col: 0x906080, sz: 1.0, hp: 1.0, dmg: 1.5, spd: 1.7, ai: 'caster', rng: 8, el: 'fire', proj: 0xff4000, res: { fire: 50 }, xp: 1.5, opt: { staff: 1, thin: 1, cape: 0x801040 } },
  hidama_koumori: { n: '火の玉コウモリ', shape: 'fly', col: 0xa04010, sz: 1.0, hp: 1.0, dmg: 1.2, spd: 2.8, ai: 'ranged', rng: 6, el: 'fire', proj: 0xff6020, res: { fire: 75 }, opt: {} },
  // ネズミー城 玉座の間
  konoe_nezu: { n: '近衛ネズミ', shape: 'hum', col: 0x503040, sz: 1.3, hp: 2.0, dmg: 1.7, spd: 2.2, ai: 'melee', cd: 1.2, xp: 1.8, opt: { claw: 1, eyes: 0xff0040, cape: 0x400818 } },
  yari_nezu: { n: '大王軍の槍ネズミ', shape: 'hum', col: 0x403848, sz: 1.15, hp: 1.6, dmg: 1.5, spd: 1.8, ai: 'melee', cd: 1.3, xp: 1.5, dfm: 1.3, opt: { spear: 1, helm: 1 } },
  ninja_nezu: { n: '忍者ネズミ', shape: 'hum', col: 0x282830, sz: 1.1, hp: 1.3, dmg: 1.5, spd: 3.0, ai: 'melee', cd: 0.9, xp: 1.5, opt: { claw: 1, thin: 1 } },
  yumi_nezu: { n: '大王軍の弓ネズミ', shape: 'hum', col: 0x504060, sz: 1.05, hp: 1.1, dmg: 1.4, spd: 1.9, ai: 'ranged', rng: 8, el: 'cold', proj: 0xa0c0ff, xp: 1.3, opt: { bow: 1 } },
  oounagi: { n: '下水の大ウナギ', shape: 'snake', col: 0x405050, sz: 1.3, hp: 2.6, dmg: 1.7, spd: 1.8, ai: 'caster', rng: 6, el: 'poison', proj: 0x80ff40, xp: 2.2, dfm: 1.4, opt: { eyes: 0xffff00 } },

  // チュー娘(大王の親衛隊。プレイヤーのモデルを複製してネズミの耳と尻尾をつけたもの。どの区画にもまれに出る)
  oni_aka: { n: '紅のチュー娘', shape: 'model', variant: 'red', col: 0xc03030, sz: 1.0, msz: 1.0, hp: 1.7, dmg: 1.5, spd: 2.0, ai: 'melee', cd: 1.3, xp: 1.8, opt: { club: 1 } },
  oni_ao: { n: '蒼のチュー娘', shape: 'model', variant: 'blue', col: 0x3050c0, sz: 1.0, msz: 1.0, hp: 1.3, dmg: 1.2, spd: 2.6, ai: 'melee', cd: 1.0, xp: 1.6, el: 'cold', opt: { club: 1 } },

  // ---- ボス(ネズミー大王と、その幹部たち) ----
  b_dobumaru: {
    n: 'ネズミ親分 ドブ丸', title: '大王軍・ドブ川の番長', shape: 'hum', col: 0x6a5040, sz: 2.3, hp: 28, dmg: 2.4, spd: 1.7, ai: 'boss', cd: 1.6, boss: 1,
    abil: ['slam', 'summon', 'charge'], summon: 'dobu', opt: { club: 1, belly: 1, eyes: 0xff3000 },
    intro: 'チューッ！ ここから先はネズミー大王さまの縄張りだ。ネコなんぞ、こん棒でぺしゃんこにしてやるチュー！',
  },
  b_gajigaji: {
    n: '腹ペコ大ネズミ ガジガジ', title: '大王軍・なんでもかじる大食らい', shape: 'hum', col: 0x8a7a50, sz: 2.4, hp: 30, dmg: 2.4, spd: 2.0, ai: 'boss', cd: 1.3, boss: 1,
    abil: ['charge', 'summon', 'bolt'], summon: 'harapeko', el: 'poison', proj: 0xa0ff60, opt: { thin: 1, belly: 1, claw: 1, eyes: 0xffff00 },
    intro: '腹へった……腹へったチュー……。ネコの干物って、うまいのかなぁ……？',
  },
  b_chuchurina: {
    n: '魔ネズミ術師 チュチュリーナ', title: '大王軍・氷の魔法使い', shape: 'hum', col: 0xc0a0c8, sz: 2.2, hp: 30, dmg: 2.4, spd: 1.8, ai: 'boss', cd: 1.5, boss: 1,
    abil: ['nova', 'teleport', 'bolt'], el: 'cold', proj: 0x90d0ff, opt: { staff: 1, thin: 1, eyes: 0x80e0ff, cape: 0x304080 },
    intro: 'あらあら、かわいいネコちゃん。わたくしの氷の魔法で、カチコチの置き物にしてさしあげますわ。',
  },
  b_nemuchu: {
    n: '眠りネズミ ネムチュー', title: '大王軍・毒キノコの番人', shape: 'hum', col: 0x708050, sz: 2.6, hp: 34, dmg: 2.6, spd: 1.4, ai: 'boss', cd: 1.8, boss: 1,
    abil: ['poisonfield', 'summon', 'slam'], summon: 'gas_obake', el: 'poison', proj: 0x80ff40, opt: { belly: 1, club: 1, eyes: 0xc0ff40, shroom: 0x8040c0 },
    intro: 'ふぁ〜あ……。胞子をすって……おまえも……ずっと……ねむってしまえ……ぐう。',
  },
  b_usochu: {
    n: 'ニセモノネズミ ウソチュー', title: '大王軍・化けの名人', shape: 'hum', col: 0x7050a0, sz: 2.2, hp: 32, dmg: 2.6, spd: 1.9, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['clones', 'teleport', 'bolt', 'nova'], el: 'light', proj: 0xc0a0ff, opt: { staff: 1, eyes: 0xffffff, cape: 0x302060 },
    intro: 'ボクはウソなんかつかないチュー。……さて、ホンモノのボクはどーれだ？',
  },
  b_kaenchu: {
    n: '火吹き大ネズミ カエンチュー', title: '大王軍・焼却炉の暴れんぼう', shape: 'hum', col: 0xa03010, sz: 2.5, hp: 36, dmg: 2.8, spd: 1.8, ai: 'boss', cd: 1.5, boss: 1,
    abil: ['firefield', 'nova', 'charge'], el: 'fire', proj: 0xff6020, res: { fire: 75 }, opt: { club: 1, eyes: 0xffaa00 },
    intro: 'ボォォッ！ ネコは水がきらいなんだってなぁ？ なら火はどうだ、火は！ 丸焼きにしてやるチュー！',
  },
  b_benichu: {
    n: '大王の長女 ベニチュー', title: 'ネズミー三姉妹・紅', shape: 'hum', col: 0xd06070, sz: 1.9, hp: 16, dmg: 2.6, spd: 2.2, ai: 'boss', cd: 1.3, boss: 1,
    abil: ['bolt', 'teleport', 'charge'], el: 'fire', proj: 0xff3060, res: { fire: 50 }, opt: { staff: 1, thin: 1, eyes: 0xff60a0, cape: 0xa01840 },
    intro: 'パパのところへは行かせないチュー。わたしたち三姉妹が、たっぷり遊んであげる！',
  },
  b_aochu: {
    n: '大王の次女 アオチュー', title: 'ネズミー三姉妹・蒼', shape: 'hum', col: 0x7090d0, sz: 1.9, hp: 16, dmg: 2.6, spd: 2.0, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['nova', 'bolt'], el: 'cold', proj: 0x80c0ff, res: { cold: 50 }, opt: { staff: 1, thin: 1, eyes: 0x80c0ff, cape: 0x203080 },
  },
  b_kichu: {
    n: '大王の三女 キチュー', title: 'ネズミー三姉妹・黄', shape: 'hum', col: 0xd0b050, sz: 1.9, hp: 16, dmg: 2.6, spd: 2.0, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['firefield', 'bolt', 'teleport'], el: 'light', proj: 0xffff60, res: { light: 50 }, opt: { staff: 1, thin: 1, eyes: 0xffff80, cape: 0x806010 },
  },
  b_daiou: {
    n: 'ネズミー大王', title: '下水王国の支配者', shape: 'hum', col: 0x5a4a50, sz: 3.2, hp: 70, dmg: 3.2, spd: 1.9, ai: 'boss', cd: 1.4, boss: 1,
    abil: ['nova', 'summon', 'slam', 'firefield', 'teleport', 'bolt'], summon: 'yari_nezu', el: 'fire', proj: 0xff2040, res: { fire: 40, cold: 40, light: 40, poison: 40 },
    opt: { staff: 1, belly: 1, eyes: 0xffd000, crown: 1, cape: 0x601070 },
    intro: 'チュッチュッチュ……よくぞ来たな、ちっぽけなネコよ。街の食べ物も、ネコどもの縄張りも、ワンコの骨も、ぜーんぶワシのものになるのだ！',
  },
};

// ---- 中ボス(各区画の第2層。捕まった仲間の牢番) ----
Object.assign(MONS, {
  m_gabu: { n: '番ネズミ ガブ', title: 'ドブ川口の牢番', shape: 'hum', col: 0x6a4a30, sz: 1.8, hp: 10, dmg: 2.0, spd: 1.6, ai: 'boss', cd: 1.6, mid: 1, abil: ['slam', 'charge'], opt: { club: 1, belly: 1, eyes: 0xff4000 }, intro: 'チュッ！ この犬っころは大王さまへのおみやげだ。じゃまするならおまえもしばりあげるチュー！' },
  m_hedoron: { n: '檻番 ヘドロン', title: 'ヘドロ沼の牢番', shape: 'hum', col: 0x50603a, sz: 1.8, hp: 10, dmg: 2.0, spd: 2.0, ai: 'boss', cd: 1.4, mid: 1, abil: ['charge', 'summon'], summon: 'gokiburi', opt: { spear: 1, eyes: 0xffaa00 }, intro: 'くっさいヘドロの檻に、三毛ネコを閉じこめてやったチュー。おまえもいっしょにどうだ？' },
  m_gangan: { n: 'パイプ番 ガンガン', title: '排水管の迷路の牢番', shape: 'hum', col: 0x706080, sz: 1.7, hp: 10, dmg: 2.0, spd: 1.9, ai: 'boss', cd: 1.4, mid: 1, abil: ['bolt', 'teleport'], el: 'cold', proj: 0xc0e0ff, opt: { staff: 1, eyes: 0x80e0ff, helm: 1 }, intro: 'ふわふわの白い犬は、冷やしておくと長持ちするチュー。カンカンカン！' },
  m_pofupofu: { n: '胞子番 ポフポフ', title: '毒キノコの洞の牢番', shape: 'hum', col: 0x807040, sz: 1.9, hp: 11, dmg: 2.1, spd: 1.4, ai: 'boss', cd: 1.7, mid: 1, abil: ['poisonfield', 'slam'], el: 'poison', proj: 0x80ff40, opt: { club: 1, belly: 1, eyes: 0xc0ff40, shroom: 0xe04040 }, intro: 'ポフッ……黒ネコは、胞子でぐっすり……。おまえも……ポフッ……ねむれ……。' },
  m_mirachu: { n: '鏡番 ミラチュー', title: '鏡の貯水槽の牢番', shape: 'hum', col: 0x904060, sz: 1.8, hp: 11, dmg: 2.2, spd: 1.8, ai: 'boss', cd: 1.4, mid: 1, abil: ['nova', 'bolt'], el: 'light', proj: 0xffc0ff, opt: { claw: 1, eyes: 0xffffff }, intro: 'このトラネコ、自分はウソをつかないって言いはるチュー。鏡にうつして、ほんとうかどうか確かめてやる！' },
  m_boiler: { n: 'かまど番 ボイラー', title: '焼却炉の裏の牢番', shape: 'hum', col: 0x504040, sz: 1.9, hp: 12, dmg: 2.3, spd: 1.6, ai: 'boss', cd: 1.6, mid: 1, abil: ['firefield', 'charge'], el: 'fire', proj: 0xff6020, res: { fire: 50 }, dfm: 1.4, opt: { spear: 1, eyes: 0xffaa00, helm: 1 }, intro: 'でっかい犬は、焼却炉の重しにちょうどいいチュー。ここから逃げられたやつはいないぞ！' },
  m_donchu: { n: '城門番 ドンチュー', title: 'ネズミー城 城下の牢番', shape: 'beast', col: 0x402010, sz: 1.8, hp: 12, dmg: 2.3, spd: 2.4, ai: 'boss', cd: 1.4, mid: 1, abil: ['charge', 'firefield'], el: 'fire', res: { fire: 75 }, opt: { eyes: 0xff6000 }, intro: 'ドドドン！ 白ネコの子守唄は、大王さまのお気に入りなんだチュー。返すもんか！' },
  m_kagechu: { n: '忍びネズミ頭領 カゲチュー', title: 'ネズミー城 玉座の間の牢番', shape: 'hum', col: 0x203030, sz: 1.8, hp: 13, dmg: 2.4, spd: 2.4, ai: 'boss', cd: 1.2, mid: 1, abil: ['teleport', 'summon', 'slam'], summon: 'ninja_nezu', opt: { claw: 1, eyes: 0x40ffa0, cape: 0x102020 }, intro: 'シュバッ……。かしこい犬は、大王さまの番犬にしつけ直すでござるチュー。返してほしくば、拙者を越えてゆけ！' },
});
// 見た目の指定(モデルで描く敵だけ)。いまはチュー娘だけがモデル(render.js の ONI_LOOK)
const MODEL_LOOKS = {};
for (const k in MODEL_LOOKS) Object.assign(MONS[k], { shape: 'model' }, MODEL_LOOKS[k]);

HELLS.forEach((h, i) => h.mid = ['m_gabu', 'm_hedoron', 'm_gangan', 'm_pofupofu', 'm_mirachu', 'm_boiler', 'm_donchu', 'm_kagechu'][i]);

// ---- 仲間(中ボスを倒して助けると仲間になる、にゃんことワンちゃん。配列名は昔の名残で FAIRIES) ----
// kind: 'cat' | 'dog'。fur: 毛の色、spot: ぶち・しま模様の色、col: 首輪と技の色
// role: atk(弾で攻撃) / slow(足止め) / speed(追い風) / earth(守り) / heal(回復) / mana(マナ)
// hp: 仲間の体力の倍率。mp: 1回の行動で使うマナ
const FAIRIES = [
  {
    id: 'pochi', n: 'ポチ', kind: '柴犬', animal: 'dog', ears: 'up', tailCurl: 1, fur: 0xd08840, spot: 0xf8ecd8, hell: 0, col: 0xff8040, role: 'atk', el: 'phys', cd: 1.2, mult: 1.1, mp: 3, hp: 1.1, d: 'ワン！と吠えて、衝撃波で近くの敵を撃つ。ライダーの相棒にもなる',
    capt: 'くぅ〜ん……。くっ……か、かむぞ！ ほんとにかむからな！ ネズミなんかにしっぽは振らないワン！',
    free: '……え？ ネコなのに、ボクを助けてくれたの？ わーい！ ありがとワン！ 恩返しに、どこまでもついていくワン！ ボクの背中、乗ってもいいよ！',
  },
  {
    id: 'mike', n: 'ミケ', kind: '三毛猫', animal: 'cat', fur: 0xf4ece0, spot: 0xd07830, spot2: 0x302820, hell: 1, col: 0x40a0ff, role: 'slow', el: 'water', cd: 1.5, mult: 0.4, mp: 3, hp: 1, d: '水鉄砲で撃ち、敵の足を止める(大きく鈍らせ、一瞬ひるませる)',
    capt: 'くっ……殺すがいいニャ。ヘドロまみれのこんな姿、これ以上見られるくらいなら……！',
    free: 'まあ……ほんとうに助けてくれたのね。うたがってごめんなさいニャ。このご恩、水鉄砲でお返しするわ。',
  },
  {
    id: 'shiro', n: 'シロ', kind: 'サモエド', animal: 'dog', ears: 'up', tailCurl: 1, fur: 0xf8f8f8, spot: 0xe8e8f0, hell: 2, col: 0xb0e8ff, role: 'atk', el: 'cold', cd: 1.4, mult: 0.9, mp: 3, hp: 1, d: '冷たい息で撃ち、敵の動きを鈍らせる',
    capt: '……さむくない。……ふるえてない。これは、しっぽを振ってるだけ。……ワン。',
    free: '……ありがと。……べつに、うれしくない。……しっぽが勝手に動いてるだけ。……ちょっとだけ、うれしいワン。',
  },
  {
    id: 'kuro', n: 'クロ', kind: '黒猫', animal: 'cat', fur: 0x24242a, spot: 0x24242a, hell: 3, col: 0x80ff90, role: 'speed', hp: 0.9, d: '追い風: 移動速度 +15%・攻撃速度 +15%・命中 +25%',
    capt: 'くっ、殺せニャーっ！ ……いや待って、やっぱ今のナシ！ 殺さないで！ ネコは自由じゃなきゃダメなのニャ！',
    free: 'ひゃっほーう、外だニャー！ おまえいいヤツじゃん！ よーし、しっぽで追い風びゅんびゅん吹かせてやるニャ！',
  },
  {
    id: 'tora', n: 'トラ', kind: 'トラ猫', animal: 'cat', fur: 0xe0a050, spot: 0x905020, stripes: 1, hell: 4, col: 0xffff60, role: 'atk', el: 'light', cd: 1.8, mult: 0.8, chain: 3, mp: 6, hp: 1, d: '毛を逆立てた静電気で、近くの敵3体を同時に撃つ',
    capt: 'くっ……殺すがいいニャ！ だがこのトラ、ウソだけはつかぬ！ ヒゲを抜かれようとも！',
    free: '……礼を言うニャ。おぬしの剣、まことの剣と見た。我が雷のヒゲ、おぬしのために逆立てよう。',
  },
  {
    id: 'gon', n: 'ゴン', kind: 'セントバーナード', animal: 'dog', ears: 'down', fur: 0xf0e8e0, spot: 0xa04820, big: 1, hell: 5, col: 0xd0a060, role: 'earth', hp: 1.8, d: '大きな体で守る: 防御 +40%・生命 +15%(ゴン自身も頑丈)',
    capt: 'くっ、殺せ。……ゴンは、あつくても、泣かない。……ワフ。',
    free: 'うん。……助けてくれて、ありがと。ゴン、大きい。だから、守る。……ワフッ。',
  },
  {
    id: 'tama', n: 'タマ', kind: '白猫', animal: 'cat', fur: 0xfcfcfc, spot: 0xfcfcfc, hell: 6, col: 0xfff0b0, role: 'heal', cd: 4, mp: 12, hp: 1, d: '傷ついたとき、ペロペロなめて生命を回復してくれる(ほかの仲間も少し回復)',
    capt: 'くっ……殺しなさいニャ！ 白い毛は、どんなすすにもよごれたりしませんっ！',
    free: 'あなたが……暗いお城の中から、わたしを見つけてくれたのね。もう、ひとりにはしませんニャ。',
  },
  {
    id: 'kotarou', n: 'コタロウ', kind: 'ボーダーコリー', animal: 'dog', ears: 'half', fur: 0x202024, spot: 0xf8f8f8, hell: 7, col: 0xa080ff, role: 'mana', hp: 0.9, d: 'かしこい作戦: マナの回復 +100%・会心率 +5%',
    capt: 'くっ……殺すがいいワン。大王の番犬にされるくらいなら、ここで散るほうがましだ。',
    free: 'ふふ、ものずきなネコさんだ。ぼくはかしこいからね……きみの作戦くらいは、立ててあげてもいいワン。',
  },
];
const FAIRY = {}; FAIRIES.forEach(f => FAIRY[f.id] = f);
const FAIRY_MAX = 4;

// エリートの名前
const ELITE_PRE = ['ドブ臭い', '狂乱の', '病みの', '不潔な', '百匹力の', '鉄歯の', '業火の', '暗闇の', '飢えた', '呪われた', '千本ヒゲの', '骨かじりの'];
const ELITE_SUF = ['チュー吉', 'ガリ歯', '黒ヒゲ', '骨かじり', '尻尾切り', '赤目', '大口', 'ゴミあさり', '鉄前歯', 'チュー兵衛'];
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
// ランス(片手。ライダー向けだが誰でも持てる。突きは少し遠くまで届く)
_b('short_lance', { n: 'ショートランス', slot: 'weapon', wt: 'lance', dmg: [3, 8], spd: 0.62, q: 1, rs: 0, rd: 0 });
_b('pike_lance', { n: 'パイクランス', slot: 'weapon', wt: 'lance', dmg: [5, 13], spd: 0.62, q: 6, rs: 20, rd: 15 });
_b('war_lance', { n: 'ウォーランス', slot: 'weapon', wt: 'lance', dmg: [9, 20], spd: 0.62, q: 13, rs: 40, rd: 20 });
_b('knight_lance', { n: 'ナイトランス', slot: 'weapon', wt: 'lance', dmg: [14, 30], spd: 0.6, q: 21, rs: 60, rd: 30 });
_b('jousting_lance', { n: 'ジョストランス', slot: 'weapon', wt: 'lance', dmg: [20, 42], spd: 0.62, q: 30, rs: 80, rd: 40 });
_b('dragon_lance', { n: 'ドラゴンランス', slot: 'weapon', wt: 'lance', dmg: [28, 60], spd: 0.6, q: 40, rs: 100, rd: 50 });
_b('holy_lance', { n: 'ホーリーランス', slot: 'weapon', wt: 'lance', dmg: [38, 80], spd: 0.6, q: 47, rs: 120, rd: 70 });
// スコップ(罠師向けだが誰でも持てる)
_b('shovel', { n: 'スコップ', slot: 'weapon', wt: 'shovel', dmg: [2, 6], spd: 0.55, q: 1, rs: 0, rd: 0 });
_b('iron_shovel', { n: '鉄のスコップ', slot: 'weapon', wt: 'shovel', dmg: [4, 10], spd: 0.55, q: 8, rs: 15, rd: 0 });
_b('spade', { n: '剣先スコップ', slot: 'weapon', wt: 'shovel', dmg: [7, 16], spd: 0.55, q: 16, rs: 30, rd: 10 });
_b('mattock', { n: 'つるはし', slot: 'weapon', wt: 'shovel', dmg: [10, 24], spd: 0.6, q: 26, rs: 50, rd: 0 });
_b('big_shovel', { n: '大シャベル', slot: 'weapon', wt: 'shovel', th: 1, dmg: [20, 46], spd: 0.68, q: 38, rs: 75, rd: 0 });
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
const WT_ICON = { sword: '🗡', axe: '🪓', mace: '🔨', lance: '🔱', shovel: '⛏' };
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
  skillAll: v => `技すべて +${v}`,
  demonDmg: v => `エリート・ボスへの攻撃力 +${v}%`,
  stunChance: v => `${v}% の確率で敵をひるませる`,
  trapPct: v => `罠のダメージ +${v}%`,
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
  { t: 'p', st: 'skillAll', nm: ['猫又の', '猫神の'], tr: [[24, 1, 1], [44, 2, 2]], sl: ['amulet', 'weapon', 'helm'] },
  { t: 'p', st: 'demonDmg', nm: ['ネズミ退治の', '大王討ちの'], tr: [[6, 20, 50], [26, 51, 120]], sl: S_W },
  { t: 'p', st: 'trapPct', nm: ['仕掛け人の', '罠名人の'], tr: [[4, 10, 25], [24, 26, 60]], sl: ['weapon', 'helm', 'amulet', 'gloves'] },
  { t: 'p', st: 'mf', nm: ['幸運な', '強運の'], tr: [[5, 5, 15], [25, 16, 30]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'life', nm: ['〈子猫〉', '〈野良猫〉', '〈山猫〉', '〈獅子〉', '〈虎〉'], tr: [[1, 3, 10], [10, 11, 25], [20, 26, 45], [32, 46, 70], [44, 71, 100]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'str', nm: ['〈力〉', '〈怪力〉', '〈金剛力〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ALL },
  { t: 's', st: 'dex', nm: ['〈技〉', '〈技巧〉', '〈神技〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ALL },
  { t: 's', st: 'vit', nm: ['〈活力〉', '〈頑健〉', '〈九つの命〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ALL },
  { t: 's', st: 'ene', nm: ['〈集中〉', '〈叡智〉', '〈悟り〉'], tr: [[1, 1, 5], [14, 6, 10], [32, 11, 20]], sl: S_ARM.concat(S_JEW) },
  { t: 's', st: 'ls', nm: ['〈蛭〉', '〈吸血〉', '〈吸血鬼〉'], tr: [[4, 2, 3], [16, 4, 6], [34, 7, 9]], sl: S_W.concat(['ring', 'amulet', 'gloves']) },
  { t: 's', st: 'ms', nm: ['〈吸魂〉', '〈魂喰らい〉'], tr: [[6, 2, 3], [22, 4, 6]], sl: S_W.concat(['ring', 'amulet']) },
  { t: 's', st: 'ias', nm: ['〈迅速〉', '〈疾風〉', '〈神速〉'], tr: [[3, 10, 10], [15, 20, 20], [30, 30, 30]], sl: S_W.concat(['gloves']) },
  { t: 's', st: 'frw', nm: ['〈散歩〉', '〈猫走り〉', '〈韋駄天〉'], tr: [[3, 10, 10], [15, 20, 20], [30, 30, 30]], sl: ['boots'] },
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
  { n: '童子切', base: 'war_sword', q: 26, a: { dmgPct: [140, 180], demonDmg: 150, str: 15, crit: 10, lok: 8 }, lore: '鬼の首を斬り落としたという名刀。ネズミにもよく効く。' },
  { n: '鬼丸', base: 'rune_sword', q: 33, a: { dmgPct: [150, 200], demonDmg: 100, ls: 7, stunChance: 25, resAll: 10 }, lore: '夢に出る鬼を、ひとりでに斬り捨てた太刀。' },
  { n: '三日月', base: 'phantom_blade', q: 46, a: { dmgPct: [180, 240], ias: 30, coldDmg: [30, 40], crit: 12, skillAll: 1 }, lore: '天下五剣のうちもっとも美しい。打ち除けの三日月が浮かぶ。' },
  { n: '大般若', base: 'claymore', q: 17, a: { dmgPct: [130, 170], vit: 15, life: 40, ar: 120, stunChance: 20 }, lore: '六百貫の値がついたことから、大般若経六百巻にちなむ。' },
  { n: '降魔の大剣', base: 'flamberge', q: 36, a: { dmgPct: [170, 220], demonDmg: 120, fireDmg: [30, 45], skillAll: 1, ls: 6 }, lore: '魔を降すために鍛えられた波打つ刃。' },
  { n: '金剛杵の戦槌', base: 'war_hammer', q: 30, a: { dmgPct: [150, 190], lightDmg: [40, 60], str: 20, stunChance: 35 }, lore: '煩悩を打ち砕く金剛杵を戦槌に仕立てたもの。' },
  { n: '忠犬の誓いの槍', base: 'war_lance', q: 13, a: { dmgPct: [110, 150], frw: 15, ar: [80, 120], life: 30, crit: 6 }, lore: '雨の日も雪の日も、主人を待ちつづけた犬の心がこもったランス。' },
  { n: 'わんこ騎士の大ランス', base: 'dragon_lance', q: 40, a: { dmgPct: [170, 220], demonDmg: 100, skillAll: 1, ls: 6, stunChance: 25 }, lore: '伝説のわんこ騎士団の団長が、大ネズミを百匹つらぬいたという。' },
  { n: '猫神さまのスコップ', base: 'iron_shovel', q: 10, a: { trapPct: [50, 80], ene: 12, mana: 30, skillAll: 1, mf: 15 }, lore: '猫神さまがお昼寝用の穴を掘ったという、ありがたいスコップ。' },
  { n: '大地をうがつ大シャベル', base: 'big_shovel', q: 38, a: { trapPct: [90, 130], skillAll: 2, ene: 25, life: 60, resAll: 15 }, lore: 'ひと掘りで下水道の床に底なしの穴をあける。' },
  { n: '蓮華の盾', base: 'kite_shield', q: 15, a: { defPct: [80, 120], resAll: [15, 25], block: 15, regen: 5 }, lore: '泥より出でて泥に染まらず。' },
  { n: '持国天の盾', base: 'gothic_shield', q: 30, a: { defPct: [120, 160], block: 20, life: 50, thorns: 30, dr: 6 }, lore: '東方を守護する四天王の盾。' },
  { n: '毘沙門天の鎧', base: 'plate_mail', q: 24, a: { defPct: [120, 160], str: 15, vit: 15, resAll: 15, dr: 7 }, lore: '北方を守る多聞天の甲冑。' },
  { n: '阿修羅の胴丸', base: 'studded', q: 8, a: { defPct: [80, 120], ias: 20, str: 8, dex: 8, thorns: 8 }, lore: '戦い続ける者の鎧。' },
  { n: '増長天の兜', base: 'great_helm', q: 23, a: { defPct: [100, 140], life: 40, ar: 100, crit: 6, lok: 5 }, lore: '南方を守護する四天王の兜。' },
  { n: '広目天の眼', base: 'crown', q: 29, a: { defPct: [60, 100], mf: [40, 60], gf: 80, resAll: 15, skillAll: 1 }, lore: 'すべてを見通す西方の守護者の冠。' },
  { n: '金剛力士の籠手', base: 'chain_gloves', q: 12, a: { defPct: [60, 90], str: 15, ias: 20, dmgMax: 6 }, lore: '阿形・吽形の剛力が宿る。' },
  { n: '韋駄天の靴', base: 'heavy_boots', q: 7, a: { defPct: [50, 80], frw: 40, dex: 10, resL: 20 }, lore: '盗人を追って一瞬で山を駆けた神の靴。' },
  { n: '不動明王の羂索', base: 'heavy_belt', q: 20, a: { defPct: [60, 100], life: 60, str: 10, dr: 8, resF: 25 }, lore: '煩悩を縛り上げる明王の縄。' },
  { n: '招き猫の鈴', base: 'amulet', q: 15, a: { allAttr: 8, resAll: 20, mana: 40, regen: 6, mf: 20 }, lore: 'ちりん、と鳴るたびに福がまねかれる首輪の鈴。' },
  { n: '如意宝珠', base: 'amulet', q: 34, a: { skillAll: 2, life: 50, ls: 5, resAll: 15, mf: 35 }, lore: 'あらゆる願いを叶えるという宝の珠。' },
  { n: '肉球の指輪', base: 'ring', q: 10, a: { life: 25, mana: 25, resAll: 10, lok: 5, mok: 3 }, lore: 'ぷにぷにの肉球の形をした、やわらかい指輪。' },
  { n: '修羅の指輪', base: 'ring', q: 28, a: { dmgPct: 30, ar: [120, 180], ls: 6, crit: 8, str: 10 }, lore: '戦いをやめられぬ者の指輪。' },
];

// ---- 剣士の技 ----
// req: 覚えられるレベル。max: 最大ランク。mp: 消費マナ
const SKILLS = [
  { id: 'bash', n: '強打', g: '打', type: 'active', req: 1, mp: 2, d: lv => `大きく振りかぶって叩き斬る。攻撃力 +${50 + 15 * lv}%、命中 +${20 + 5 * lv}%。敵を押し返す。` },
  { id: 'warcry', n: '鬨の声', g: '鬨', type: 'active', req: 2, mp: 6, d: lv => `「ニャーッ！」と雄叫びをあげ ${20 + 4 * lv}秒間、防御 +${30 + 8 * lv}%・攻撃力 +${10 + 4 * lv}%。近くの敵をひるませる。` },
  { id: 'resolve', n: '不動心', g: '不', type: 'passive', req: 1, d: lv => `[常時] 防御 +${15 + 5 * lv}%、生命 +${4 + 2 * lv}%、全耐性 +${2 * lv}%。` },
  { id: 'mastery', n: '剣の極意', g: '極', type: 'passive', req: 1, d: lv => `[常時] 命中 +${20 + 8 * lv}%、攻撃力 +${10 + 6 * lv}%、会心率 +${2 + lv}%。` },
  { id: 'dash', n: '突進斬', g: '突', type: 'active', req: 6, mp: 5, d: lv => `指した場所まで一気に駆け抜け、通り道の敵すべてを斬る。攻撃力 ${100 + 20 * lv}%。駆けている間は無敵。` },
  { id: 'spin', n: '旋風斬', g: '旋', type: 'active', req: 12, mp: 4, hold: 1, d: lv => `押している間、回転しながら進み周りの敵を斬り続ける。攻撃力 ${70 + 12 * lv}%(0.3秒ごと)。マナ 4/0.5秒。` },
  { id: 'slam', n: '地割り', g: '割', type: 'active', req: 18, mp: 10, d: lv => `剣を地に叩きつけ、半径3マスの敵に攻撃力 ${150 + 25 * lv}% のダメージ。1秒間ひるませる。` },
  { id: 'wave', n: '真空斬', g: '真', type: 'active', req: 24, mp: 8, d: lv => `爪とぎで鍛えた真空の刃を飛ばし、貫いた敵すべてに攻撃力 ${120 + 20 * lv}% のダメージ。` },
];
SKILLS.forEach(s => s.cls = s.cls || 'sword');
// ---- ライダーの技(ワンちゃんに乗ってランスで戦う) ----
SKILLS.push(
  { cls: 'rider', id: 'lcharge', n: 'ランス突撃', g: '撃', type: 'active', req: 1, mp: 5, d: lv => `ワンちゃんを走らせ、指した方へ最大 ${(6 + 0.2 * lv).toFixed(1)} マス突進する。通り道の敵すべてに攻撃力 ${120 + 25 * lv}%(走った距離が長いほど最大 +60%)。敵をはね飛ばす。走っている間は無敵。` },
  { cls: 'rider', id: 'thrust', n: '突き', g: '突', type: 'active', req: 1, mp: 2, d: lv => `ランスでまっすぐ突き、前方 3マスの敵すべてに攻撃力 +${40 + 15 * lv}%。命中 +${20 + 5 * lv}%。` },
  { cls: 'rider', id: 'riding', n: '人犬一体', g: '騎', type: 'passive', req: 1, d: lv => `[常時] 移動速度 +${5 + 2 * lv}%、生命 +${4 + 2 * lv}%、防御 +${10 + 5 * lv}%。` },
  { cls: 'rider', id: 'lmastery', n: '槍の極意', g: '槍', type: 'passive', req: 1, d: lv => `[常時] 命中 +${20 + 8 * lv}%、攻撃力 +${10 + 6 * lv}%、会心率 +${2 + lv}%。` },
  { cls: 'rider', id: 'howl', n: '遠吠え', g: '吠', type: 'active', req: 6, mp: 6, d: lv => `ワンちゃんが「ワオーン！」と遠吠えし、${20 + 3 * lv}秒間 攻撃力 +${20 + 5 * lv}%・防御 +${20 + 6 * lv}%。近くの敵を1.2秒ひるませる。` },
  { cls: 'rider', id: 'trample', n: '踏みつけ', g: '踏', type: 'active', req: 12, mp: 9, d: lv => `ワンちゃんが前足で地面を踏みならし、半径 2.8マスの敵に攻撃力 ${130 + 20 * lv}%。1.2秒間ひるませる。` },
  { cls: 'rider', id: 'sweep', n: '薙ぎ払い', g: '薙', type: 'active', req: 18, mp: 7, d: lv => `ランスを大きく振りまわし、前方 2.8マスの広い範囲の敵に攻撃力 ${110 + 18 * lv}%。はね飛ばす。` },
  { cls: 'rider', id: 'jousting', n: '流星突撃', g: '星', type: 'active', req: 24, mp: 14, d: lv => `最大 11マスを流れ星のように駆けぬけ、通り道の敵に攻撃力 ${150 + 25 * lv}%。止まった所で衝撃波が起き、半径3マスに攻撃力 ${120 + 20 * lv}%。` },
);
// ---- 罠師の技(穴を掘ってネズミを落とす) ----
SKILLS.push(
  { cls: 'trap', id: 'pit', n: '落とし穴', g: '穴', type: 'active', req: 1, mp: 6, d: lv => `指した場所に落とし穴を掘る(${40}秒)。ふつうのネズミは落ちたらおしまい。強い敵は罠ダメージ ${200 + 30 * lv}% を受けて 2.5秒動けない(ボスは半分)。1つの穴に ${2 + Math.floor(lv / 4)} 匹まで。穴は同時に ${2 + Math.floor(lv / 5)} 個まで。` },
  { cls: 'trap', id: 'scoop', n: 'スコップ打ち', g: '打', type: 'active', req: 1, mp: 2, d: lv => `スコップで思いきりひっぱたく。攻撃力 +${40 + 15 * lv}%、命中 +${20 + 5 * lv}%。敵を押し返す。` },
  { cls: 'trap', id: 'tmastery', n: '罠の極意', g: '極', type: 'passive', req: 1, d: lv => `[常時] 罠のダメージ +${15 + 10 * lv}%、生命 +${3 + 2 * lv}%、マナの回復 +${10 * lv}%。罠のダメージは「気力」でも強くなる。` },
  { cls: 'trap', id: 'cheese', n: 'チーズのおとり', g: '餌', type: 'active', req: 2, mp: 5, d: lv => `指した場所にチーズを置く(${8 + lv}秒・体力 ${30 + 10 * lv}+レベル×8)。まわり10マスのネズミはチーズにむらがる。落とし穴のそばに置くと効果ばつぐん。` },
  { cls: 'trap', id: 'torimochi', n: 'トリモチ', g: '餅', type: 'active', req: 6, mp: 7, d: lv => `指した場所にべたべたのトリモチをまく(半径 ${(2 + 0.1 * lv).toFixed(1)}マス・8秒)。上にいる敵は大きく鈍る(ボスは少し)。` },
  { cls: 'trap', id: 'bakuchiku', n: '爆竹', g: '爆', type: 'active', req: 12, mp: 8, d: lv => `指した場所へ爆竹を投げる。0.7秒後に破裂し、半径 2.4マスの敵に罠ダメージ ${140 + 20 * lv}%(火炎)。1秒ひるませる。` },
  { cls: 'trap', id: 'bigpit', n: '大落とし穴', g: '洞', type: 'active', req: 18, mp: 18, d: lv => `半径 2マスの大きな落とし穴を掘る(20秒)。${6 + Math.floor(lv / 3)} 匹まで落とせる。ルールは落とし穴と同じ。` },
  { cls: 'trap', id: 'hanabi', n: 'ネズミ花火', g: '花', type: 'active', req: 24, mp: 14, d: lv => `ネズミ花火を8本、くるくる回しながらばらまく。当たった敵すべてに罠ダメージ ${80 + 12 * lv}%(火炎・貫通)。` },
);
const SKILL = {}; SKILLS.forEach(s => SKILL[s.id] = s);

// ---- 職業 ----
// life/mana: 体力・気力 1 あたり。lvLife/lvMana: レベル 1 あたり。fairyMax: 同時に連れて行ける仲間
// speedMul: 移動の速さ。reach: 近接攻撃が届く距離の上乗せ。mount: 乗っているワンちゃん。lock: 遊べるようになる条件
const CLASSES = {
  sword: {
    id: 'sword', n: '剣士', desc: 'にゃんこの剣士。剣と盾で正面から斬り込み、旋風斬・地割りで群れをなぎ払う。仲間を4匹まで連れて行ける。',
    stats: { str: 25, dex: 20, vit: 25, ene: 10 }, life: 3, mana: 2, lvLife: 2, lvMana: 1, fairyMax: 4,
    skills: { bash: 1 }, hot: { r: 'bash', 1: null, 2: null, 3: null, 4: null, 5: null },
    gear: { weapon: 'short_sword', shield: 'buckler', armor: 'quilted' },
  },
  rider: {
    id: 'rider', n: 'ライダー', desc: '相棒のワンちゃん(ポチ)の背に乗り、ランスの突進で敵を蹴散らす。足が速い。仲間は3匹まで(ポチは別)。',
    stats: { str: 25, dex: 25, vit: 20, ene: 10 }, life: 3, mana: 2, lvLife: 2, lvMana: 1, fairyMax: 3,
    speedMul: 1.25, reach: 0.6, mount: 'pochi', lock: 'dog',
    skills: { lcharge: 1, thrust: 1 }, hot: { r: 'lcharge', 1: 'thrust', 2: null, 3: null, 4: null, 5: null },
    gear: { weapon: 'short_lance', shield: 'buckler', armor: 'quilted' },
  },
  trap: {
    id: 'trap', n: '罠師', desc: '穴を掘ってネズミを落として退治する。チーズでおびき寄せ、トリモチと爆竹でけちらす。罠は「気力」で強くなる。仲間は2匹まで。',
    stats: { str: 20, dex: 20, vit: 20, ene: 25 }, life: 2.5, mana: 2.5, lvLife: 1.8, lvMana: 1.8, fairyMax: 2,
    skills: { pit: 1, scoop: 1 }, hot: { r: 'pit', 1: 'scoop', 2: null, 3: null, 4: null, 5: null },
    gear: { weapon: 'shovel', armor: 'quilted' },
  },
};
// ライダーが遊べるか(どれかの職業でワンちゃんを仲間にすると解放)
const UNLOCK_KEY = 'nezumi_arpg_unlock_dog';
function classUnlocked(cls) {
  const C = CLASSES[cls];
  if (!C || !C.lock) return true;
  try { return localStorage.getItem(UNLOCK_KEY) === '1'; } catch (e) { return false; }
}
function unlockDogClass() { try { localStorage.setItem(UNLOCK_KEY, '1'); } catch (e) { } }
// しもべの上限(昔の名残。いまは使わない)
function minionCap(level) { return Math.min(10, 1 + Math.floor(level / 5)); }

// 経験値
function xpNeed(L) { return Math.round(80 * Math.pow(L, 1.85)); }
// 敵のレベルによる強さの倍率
function lvHP(l) { return 1 + (l - 1) * 0.25 + (l - 1) * (l - 1) * 0.012; }
function lvDmg(l) { return 1 + (l - 1) * 0.2 + (l - 1) * (l - 1) * 0.006; }
