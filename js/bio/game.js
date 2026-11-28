'use strict';
// ============================================================
//  演出: 死体をむさぼるゾンビが振り返る
//  0〜2.7秒: 画面がゾンビへ寄っていく(むさぼる → 手が止まる → 顔を上げる)
//  2.7秒〜: 低い位置からの大写し。ゆっくり振り返り、こちらを見た瞬間に「ジャーン」
// ============================================================
const CINE_LEN = 4.7;
function startCine(m) {
  G.flags.cine1 = true;
  const cam = G.cam || { x: P.x, z: P.z };
  G.cine = { m, t: 0, from: { x: cam.x, z: cam.z, v: R.getView() }, face0: m.face, faceP: Math.atan2(P.x - m.x, P.z - m.z), stung: false, beat: 0 };
  P.act = null; G.mouse.l = G.mouse.r = false;
  P.face = Math.atan2(m.x - P.x, m.z - P.z);
  UI.cine(true);
  BGM.play(null);
}
function endCine() {
  const c = G.cine; if (!c) return;
  if (c.kind === 'boss') { endBossCine(c); return; }
  G.cine = null;
  const m = c.m, u = m.mesh.userData;
  u.chew = true; u.headLift = 0; u.headTilt = null; u.headTurn = 0; u.headPitch = null;
  if (u.eyes) u.eyes.forEach(e => e.scale.set(0.055, 0.055, 0.02));
  R.setView(c.from.v);
  G.cam = { x: P.x, z: P.z };
  UI.cine(false);
  if (!m.dead) {
    m.face = c.faceP; m.mesh.rotation.y = c.faceP;
    m.state = 'hunt'; m.stT = 0; m.lostT = 0; m.cd = 0.7;
    SFX.play('groan');
  }
  const z = curZone(); BGM.play(z.bgm);
  UI.msg('……こっちを見た!', 'warn');
}
// ============================================================
//  演出: ベヒモス登場。足元 → 胴体 → 頭 の順に大写しにして大きさを見せ、「ビモーーーッ!!」と叫ぶ
// ============================================================
// t0〜t1: その場面の時間 / y: 狙う高さ(頭の高さに対する割合。負の数はそのままの高さ) / v: 見える高さ(はじめ→おわり)
// el: カメラの上下(負 = 下から見上げる) / turn: 正面からずらす角度
const BOSS_SHOTS = [
  { t0: 0.0, t1: 1.6, y0: -0.3, y1: -0.45, v0: 1.8, v1: 1.55, el: 0.12, turn: 0.55 },   // 足元(2回踏みしめる)
  { t0: 1.6, t1: 2.7, y0: 0.55, y1: 0.66, v0: 2.2, v1: 1.95, el: 0.04, turn: -0.35 },   // 胴体(むきだしの心臓)
  { t0: 2.7, t1: 3.7, y0: 0.94, y1: 1.0, v0: 1.8, v1: 1.55, el: -0.2, turn: 0.15 },     // 頭(見上げる)
  { t0: 3.7, t1: 5.1, y0: 1.0, y1: 1.0, v0: 1.25, v1: 1.5, el: -0.2, turn: 0.0 },       // 叫ぶ
  { t0: 5.1, t1: 6.6, y0: 0.5, y1: 0.55, v0: 7.0, v1: 5.6, el: -0.07, turn: 0.3 },      // 全身(名前)
];
const BOSS_CINE_LEN = 6.6;
function startBossCine(m) {
  const cam = G.cam || { x: P.x, z: P.z };
  m.face = Math.atan2(P.x - m.x, P.z - m.z);
  m.mesh.rotation.y = m.face;
  m.state = 'cine';
  G.cine = { kind: 'boss', m, t: 0, from: { x: cam.x, z: cam.z, v: R.getView() }, fired: {} };
  P.act = null; G.mouse.l = G.mouse.r = false;
  UI.cine(true);
  BGM.play(null);
}
function endBossCine(c) {
  G.cine = null;
  const m = c.m;
  R.setView(c.from.v);
  G.cam = { x: P.x, z: P.z };
  UI.cine(false);
  UI.caption(null);
  m.mesh.position.y = 0;
  if (!m.dead) { m.state = 'hunt'; m.cd = 1.5; UI.bossBar(m); }
  BGM.play('boss');
  UI.msg('実験体 ベヒモスが襲いかかってきた!', 'warn');
}
function updateBossCine(dt) {
  const c = G.cine, m = c.m, u = m.mesh.userData, t = (c.t += dt);
  const once = (k, at) => { if (t >= at && !c.fired[k]) { c.fired[k] = true; return true; } return false; };
  m.animT += dt; P.animT += dt;
  // プレイヤーは見上げて立ちすくむ(懐中電灯でボスを照らす)
  P.face = Math.atan2(m.x - P.x, m.z - P.z);
  P.mesh.rotation.y = P.face;
  R.animate(P.mesh, 'idle', P.animT, 0);
  R.setLaser(false);
  R.setFlashlight(P.x, P.z, Math.sin(P.face), Math.cos(P.face), true, 1);
  m.mesh.visible = true;
  m.mesh.position.set(m.x, 0, m.z);
  m.mesh.rotation.y = m.face;
  const s = BOSS_SHOTS.find(x => t < x.t1) || BOSS_SHOTS[BOSS_SHOTS.length - 1];
  const k = Math.min(1, (t - s.t0) / (s.t1 - s.t0));
  // 音と動き
  let anim = 'idle', ap = 0;
  if (s === BOSS_SHOTS[0]) { anim = 'walk'; for (const at of [0.45, 1.15]) if (once('stomp' + at, at)) { SFX.play('slam'); shake(0.35); sparksAt(m.x, 0.1, m.z, 0x707078, 8); } }
  if (once('heart1', 1.7)) SFX.play('heart');
  if (once('heart2', 2.2)) SFX.play('heart');
  if (once('growl', 2.8)) SFX.play('groan');
  if (s === BOSS_SHOTS[3]) { anim = 'attack'; ap = Math.min(0.5, k * 1.5); }
  if (once('roar', 3.75)) {
    SFX.play('roar'); SFX.play('sting'); SFX.play('screech');
    shake(1.0); UI.hurt(20);
    UI.caption('ビモーーーッ!!', 'roar');
  }
  if (once('name', 5.15)) UI.caption('実験体 B-07<br><b>ベヒモス</b>', 'name');
  R.animate(m.mesh, anim, m.animT, ap);
  // カメラ: ボスからプレイヤーのほうへ、場面ごとに少し角度を変えて
  const hp = new THREE.Vector3(); u.head.getWorldPosition(hp);
  const hy = hp.y;
  const ty = (s.y0 < 0 ? -(s.y0 + (s.y1 - s.y0) * k) : (s.y0 + (s.y1 - s.y0) * k) * hy);
  let view = s.v0 + (s.v1 - s.v0) * k;
  if (s === BOSS_SHOTS[3] && t > 3.75) view = 1.0 + Math.min(1, (t - 3.75) / 1.2) * 0.5;   // 叫んだ瞬間にぐっと寄る
  R.setView(view);
  const base = Math.atan2(P.x - m.x, P.z - m.z) + s.turn;
  const v = new THREE.Vector3(Math.sin(base), s.el, Math.cos(base)).normalize();
  let sx = 0, sy = 0;
  if (G.shake > 0) { G.shake -= dt; sx = rnd(-1, 1) * G.shake * 0.12; sy = rnd(-1, 1) * G.shake * 0.12; }
  const D0 = 20;
  R.camLook(m.x + v.x * D0 + sx, ty + v.y * D0 + sy, m.z + v.z * D0, m.x + sx, ty + sy, m.z, D0 - 4);
  if (t >= BOSS_CINE_LEN) endCine();
}

const easeIO = k => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
function updateCine(dt) {
  if (G.cine.kind === 'boss') { updateBossCine(dt); return; }
  const c = G.cine, m = c.m, u = m.mesh.userData, t = (c.t += dt);
  m.animT += dt; P.animT += dt;
  // プレイヤーはゾンビへ懐中電灯を向けて立ちすくむ
  P.face = Math.atan2(m.x - P.x, m.z - P.z);
  P.mesh.rotation.y = P.face;
  R.animate(P.mesh, 'idle', P.animT, 0);
  R.setLaser(false);
  const flick = t > 1.9 && t < 2.7 && Math.random() < 0.15 ? 0.25 : 1;
  R.setFlashlight(P.x, P.z, Math.sin(P.face), Math.cos(P.face), true, flick);
  m.mesh.visible = true;
  m.mesh.position.set(m.x, 0, m.z);
  if (t < 2.7) {
    // 寄っていく
    const k = easeIO(Math.min(1, t / 1.8));
    R.setCamera(c.from.x + (m.x - c.from.x) * k, c.from.z + (m.z - c.from.z) * k);
    R.setView(c.from.v + (5.2 - c.from.v) * k);
    u.chew = t < 1.9;
    if (u.chew) { m.chewT = (m.chewT || 0) - dt; if (m.chewT <= 0) { m.chewT = rnd(0.3, 0.5); SFX.play('chew'); } }
    else if (c.beat <= 0) { c.beat = 0.55; SFX.play('heart'); }
    c.beat -= dt;
    u.headLift = t > 1.9 ? -Math.min(1, (t - 1.9) / 0.6) * 0.55 : 0;
    m.mesh.rotation.y = c.face0;
    R.animate(m.mesh, 'eat', m.animT, 1);
    return;
  }
  // 大写し(手前の物は near で切り落とす)
  const tt = t - 2.7;
  const turn = Math.min(1, tt / 0.8), turnK = turn * turn * turn;   // はじめはゆっくり、最後はぐるっと
  const face = c.face0 + angDiff(c.faceP, c.face0) * turnK;
  m.mesh.rotation.y = face;
  const rise = 1 - Math.min(1, Math.max(0, (tt - 0.35) / 0.5)) * 0.45;
  u.chew = false;
  // 頭: 下を向いたまま → こちらをまっすぐ見上げる(体の前かがみを打ち消す)
  u.headPitch = (0.45 - 0.55) * (1 - turnK) + (-0.6 * rise - 0.3) * turnK;
  u.headTilt = 0.15 + 0.2 * turnK;
  R.animate(m.mesh, 'eat', m.animT, rise);
  const hp = new THREE.Vector3(); u.head.getWorldPosition(hp);
  if (tt >= 0.8 && !c.stung) {
    c.stung = true;
    SFX.play('sting'); SFX.play('screech'); SFX.play('groan');
    UI.hurt(30);
    shake(0.5);
  }
  if (u.eyes) { const e = c.stung ? 1.8 + Math.sin(t * 30) * 0.3 : 1; u.eyes.forEach(x => x.scale.set(0.055 * e, 0.055 * e, 0.02)); }
  const dx = P.x - m.x, dz = P.z - m.z, l = Math.hypot(dx, dz) || 1;
  const v = new THREE.Vector3(dx / l * 0.85, 0.38, dz / l * 0.85).normalize();
  const hy = hp.y - 0.05;
  let view = c.stung ? 1.75 + Math.min(1, (tt - 0.8) / 1.2) * 0.35 : 2.7 - turn * 0.4;
  R.setView(view);
  let sx = 0, sy = 0;
  if (G.shake > 0) { G.shake -= dt; sx = rnd(-1, 1) * G.shake * 0.15; sy = rnd(-1, 1) * G.shake * 0.15; }
  const D0 = 20;
  R.camLook(hp.x + v.x * D0 + sx, hy + v.y * D0 + sy, hp.z + v.z * D0, hp.x + sx, hy + sy, hp.z, D0 - 3);
  if (t >= CINE_LEN) endCine();
}

// ============================================================
//  だんじょんぼんず ばいおはざーど — ゲーム本体
//  ワールド座標: x = マップの x、z = マップの y、1マス = 1
// ============================================================
const SAVE_KEY = 'dbonz_bio_save_v1';
const INV_MAX = 10;
const ESCAPE_TIME = 150;
const DIFF = {
  easy: { n: 'やさしい', dmgIn: 0.6, dmgOut: 1.35, ammo: 1.5 },
  normal: { n: 'ふつう', dmgIn: 1, dmgOut: 1, ammo: 1 },
};
const G = {
  state: 'title', t: 0, playT: 0,
  mouse: { x: 0, y: 0, l: false, r: false }, keys: {},
  map: null, roomGrid: null, safeGrid: null, doorGrid: null,
  doors: [], props: [], pickups: [], mons: [], fx: [], projs: [], blood: [], floaters: [],
  flags: {}, files: [], box: [], explored: {}, msgT: {},
  flow: null, flowT: 0, flowKey: -1,
  diff: 'normal', stats: null, escapeT: null, shake: 0,
};
let P = null;

const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const dist = (a, b) => Math.sqrt(dist2(a, b));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const D = () => DIFF[G.diff] || DIFF.normal;

// ============================================================
//  マップ
// ============================================================
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) & 1023) / 1023; }
function shadeHex(hex, k) { const r = Math.min(255, ((hex >> 16) & 255) * k) | 0, g = Math.min(255, ((hex >> 8) & 255) * k) | 0, b = Math.min(255, (hex & 255) * k) | 0; return (r << 16) | (g << 8) | b; }

function buildMap() {
  const m = makeGrid(MAP_W, MAP_H, T_WALL);
  const roomGrid = new Int16Array(MAP_W * MAP_H).fill(-1);
  const safeGrid = new Uint8Array(MAP_W * MAP_H);
  ROOMS.forEach((r, i) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      gset(m, x, y, T_FLOOR);
      roomGrid[y * MAP_W + x] = i;
      safeGrid[y * MAP_W + x] = r.safe ? 1 : 0;
    }
  });
  // 小屋の壁(外周)。中は小屋の部屋として作り直す
  for (const w of EXTRA_WALLS) {
    for (let x = w.x; x < w.x + w.w; x++) { gset(m, x, w.y, T_WALL); gset(m, x, w.y + w.h - 1, T_WALL); }
    for (let y = w.y; y < w.y + w.h; y++) { gset(m, w.x, y, T_WALL); gset(m, w.x + w.w - 1, y, T_WALL); }
  }
  ROOMS.forEach((r, i) => { if (r.inner) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { roomGrid[y * MAP_W + x] = i; safeGrid[y * MAP_W + x] = r.safe ? 1 : 0; } });
  // 池
  for (let y = 45; y <= 51; y++) for (let x = 51; x <= 57; x++) if (((x - 54) / 2.6) ** 2 + ((y - 48) / 2.1) ** 2 <= 1) gset(m, x, y, T_LIQ);
  // 扉のマスは床にする(部屋は手前の部屋の番号をもらう)
  for (const d of DOORS) for (let k = 0; k < (d.w || 1); k++) {
    const x = d.axis === 'x' ? d.x + k : d.x, y = d.axis === 'x' ? d.y : d.y + k;
    gset(m, x, y, T_FLOOR);
  }
  // 置き物
  for (const p of PROPS) {
    if (p.walk) continue;
    for (let y = p.y; y < p.y + (p.sy || 1); y++) for (let x = p.x; x < p.x + (p.sx || 1); x++) gset(m, x, y, T_PROP);
  }
  G.map = m; G.roomGrid = roomGrid; G.safeGrid = safeGrid;
}
function roomIdxAt(x, z) { const tx = Math.floor(x), ty = Math.floor(z); if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return -1; return G.roomGrid[ty * MAP_W + tx]; }
function roomAt(x, z) { const i = roomIdxAt(x, z); return i >= 0 ? ROOMS[i] : null; }
function zoneOfTile(x, y) {
  let ri = G.roomGrid[y * MAP_W + x];
  if (ri < 0) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
    const r = G.roomGrid[ny * MAP_W + nx]; if (r >= 0) { ri = r; if (ROOMS[r].zone === 'mansion' || ROOMS[r].zone === 'lab') break; }
  }
  return ri >= 0 ? ROOMS[ri] : null;
}
function floorColor(x, y) {
  const r = zoneOfTile(x, y), n = hash2(x, y), f = r ? r.floor : 'stone';
  if (gget(G.map, x, y) === T_LIQ) return 0x1a2a20;
  switch (f) {
    case 'marble': return ((x + y) & 1) ? shadeHex(0x6a6862, 0.9 + n * 0.15) : shadeHex(0x26242a, 0.9 + n * 0.2);
    case 'wood': return shadeHex(0x4a3020, (x % 3 === 0 ? 0.82 : 1) * (0.85 + n * 0.25));
    case 'carpet': return r && r.safe ? shadeHex(0x4a3a24, 0.9 + n * 0.15) : shadeHex(0x4a1a20, 0.85 + n * 0.2);
    case 'tile': return r && r.zone === 'lab' ? (((x + y) & 1) ? shadeHex(0x6a7478, 0.95 + n * 0.1) : shadeHex(0x5a6268, 0.95 + n * 0.1)) : (((x + y) & 1) ? 0x80807a : 0x5a5a56);
    case 'grass': return shadeHex(0x24341c, 0.75 + n * 0.5);
    case 'metal': return shadeHex(0x4a5258, (x % 4 === 0 || y % 4 === 0 ? 0.8 : 1) * (0.92 + n * 0.12));
    default: return shadeHex(0x484440, 0.8 + n * 0.3);
  }
}
function wallInfo(x, y) {
  for (const w of EXTRA_WALLS) if (x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h) return { col: 0x4a3426, h: 1.9 };
  const r = zoneOfTile(x, y);
  if (!r) return { col: 0x3a3030, h: 2.0 };
  if (r.outdoor) return { col: 0x5a6066, h: 1.3 };
  const z = ZONES[r.zone];
  return { col: z.wall, h: z.wallH };
}

// ---- 通れるか ----
// who: 動くもの(プレイヤー / 敵)。敵はセーフルームに入らない。飛ぶ敵は池・置き物をこえる
function passable(tx, ty, who) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
  const t = G.map.t[ty * MAP_W + tx];
  if (t !== T_FLOOR && !(who && who.fly && (t === T_LIQ || t === T_PROP))) return false;
  const d = G.doorGrid[ty * MAP_W + tx];
  if (d && d.locked) return false;
  if (who && who.mon && G.safeGrid[ty * MAP_W + tx]) return false;
  return true;
}
function blockedAt(x, z, r, who) {
  return !passable(Math.floor(x - r), Math.floor(z - r), who) || !passable(Math.floor(x + r), Math.floor(z - r), who) ||
    !passable(Math.floor(x - r), Math.floor(z + r), who) || !passable(Math.floor(x + r), Math.floor(z + r), who);
}
function moveEnt(e, dx, dz) {
  let hit = false;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.2));
  dx /= steps; dz /= steps;
  // すでに何かにめりこんでいるとき(扉と機材のすき間など)は、中心のマスが通れる方へなら動ける
  // (中心まで入りこんでいたら、どの向きへでも出られるまで動ける)
  const ok = (x, z) => !blockedAt(x, z, e.r, e) || (blockedAt(e.x, e.z, e.r, e) && (!passable(Math.floor(e.x), Math.floor(e.z), e) || passable(Math.floor(x), Math.floor(z), e)));
  for (let i = 0; i < steps; i++) {
    if (ok(e.x + dx, e.z)) e.x += dx; else hit = true;
    if (ok(e.x, e.z + dz)) e.z += dz; else hit = true;
  }
  return hit;
}
// 見通し(壁と閉じた扉はさえぎる)
function los(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.25);
  for (let i = 1; i < n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
    const tx = Math.floor(x), ty = Math.floor(z);
    if (gget(G.map, tx, ty) === T_WALL) return false;
    const dr = G.doorGrid[ty * MAP_W + tx];
    if (dr && dr.open < 0.45) return false;
  }
  return true;
}
// 敵の道しるべ: プレイヤーからの歩数(8方向へ進むので斜めも見る)
function updateFlow() {
  const px = Math.floor(P.x), py = Math.floor(P.z), key = py * MAP_W + px;
  if (key === G.flowKey && G.flowT > 0) return;
  G.flowKey = key; G.flowT = 0.3;
  const d = G.flow || (G.flow = new Int16Array(MAP_W * MAP_H));
  d.fill(-1);
  const q = [key]; d[key] = 0;
  const probe = { mon: true };
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % MAP_W, y = (c / MAP_W) | 0;
    if (d[c] > 60) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, n = ny * MAP_W + nx;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || d[n] >= 0) continue;
      if (!passable(nx, ny, probe)) continue;
      d[n] = d[c] + 1; q.push(n);
    }
  }
}
function flowDir(m) {
  const tx = Math.floor(m.x), ty = Math.floor(m.z), f = G.flow;
  const cur = f[ty * MAP_W + tx];
  let best = null, bv = cur < 0 ? 9999 : cur;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nx = tx + dx, ny = ty + dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
    const v = f[ny * MAP_W + nx];
    if (v < 0 || v >= bv) continue;
    if (dx && dy && (f[ty * MAP_W + nx] < 0 || f[ny * MAP_W + tx] < 0)) continue;   // 角を斜めにすり抜けない
    bv = v; best = { x: nx + 0.5 - m.x, z: ny + 0.5 - m.z };
  }
  if (!best) return null;
  const l = Math.hypot(best.x, best.z) || 1;
  return { x: best.x / l, z: best.z / l, steps: bv };
}

// ============================================================
//  世界を作る(はじめから / 記録から)
// ============================================================
function newPlayer() {
  return {
    x: 27.5, z: 47.5, r: 0.3, hp: 100, maxHp: 100,
    aim: { x: -0.7, z: -0.7 }, face: Math.PI * 1.25,
    weapon: 'handgun', mag: { handgun: 12, shotgun: 0, magnum: 0 },
    inv: [{ id: 'handgun' }, { id: 'ammoH', n: 15 }, { id: 'herbG' }],
    act: null, cd: 0, steady: 0, iframes: 0, faceAimT: 0, grab: null, hurtT: 0, animT: 0, moving: false, running: false,
  };
}
function clearWorld() {
  R.clearLevel();
  G.doors = []; G.props = []; G.pickups = []; G.mons = []; G.fx = []; G.projs = []; G.blood = []; G.floaters = [];
  G.flow = null; G.flowKey = -1;
  G.heli = null; G.ending = null;
  if (G.cine) { R.setView(G.cine.from.v); G.cine = null; UI.cine(false); UI.caption(null); }

  UI.clearFloaters();
}
// save: 記録のデータ(なければはじめから)
function startWorld(save) {
  clearWorld();
  buildMap();
  G.flags = save ? Object.assign({}, save.flags) : {};
  G.files = save ? save.files.slice() : [];
  G.box = save ? save.box.map(i => Object.assign({}, i)) : [];
  G.explored = save ? Object.assign({}, save.explored) : {};
  G.diff = save ? save.diff : G.diff;
  G.stats = save ? Object.assign({}, save.stats) : { time: 0, kills: 0, saves: 0, shots: 0, hits: 0, heals: 0 };
  G.escapeT = save && save.escapeT != null ? save.escapeT : null;
  G.taken = new Set(save ? save.taken : []);
  G.killed = new Set(save ? save.killed : []);
  P = newPlayer();
  normItems(P.inv);
  if (save) Object.assign(P, { x: save.p.x, z: save.p.z, hp: save.p.hp, weapon: save.p.weapon, mag: Object.assign({}, save.p.mag), inv: save.p.inv.map(i => Object.assign({}, i)), necro: save.p.necro ? JSON.parse(JSON.stringify(save.p.necro)) : null });
  // 床と壁
  normItems(P.inv); normItems(G.box);
  R.buildLevel({ map: G.map, floorAt: floorColor, wallAt: wallInfo, liq: 0x10241c, liqE: 0x020806 });
  // 扉
  G.doorGrid = new Array(MAP_W * MAP_H).fill(null);
  for (const d0 of DOORS) {
    const w = d0.w || 1;
    const d = Object.assign({}, d0, { w, open: 0, near: 0, key: d0.x + '_' + d0.y });
    d.cx = d.axis === 'x' ? d.x + w / 2 : d.x + 0.5;
    d.cz = d.axis === 'x' ? d.y + 0.5 : d.y + w / 2;
    d.locked = !!d.lock && !G.flags['door_' + d.key];
    const li = d.lock && LOCK_INFO[d.lock];
    d.mesh = R.makeObject({ kind: 'door', w, axis: d.axis, gate: d.gate, lab: d.lab, out: d.out, lockCol: d.locked && li ? li.col : null });
    d.mesh.position.set(d.cx, 0, d.cz);
    R.addToLevel(d.mesh);
    for (let k = 0; k < w; k++) { const x = d.axis === 'x' ? d.x + k : d.x, y = d.axis === 'x' ? d.y : d.y + k; G.doorGrid[y * MAP_W + x] = d; }
    G.doors.push(d);
  }
  // 置き物
  for (const p0 of PROPS) {
    const p = Object.assign({}, p0);
    p.cx = p.x + (p.sx || 1) / 2; p.cz = p.y + (p.sy || 1) / 2;
    p.mesh = R.makeObject(p);
    p.mesh.position.set(p.cx, 0, p.cz);
    R.addToLevel(p.mesh);
    G.props.push(p);
  }
  updateStatueLook();
  // アイテム
  for (const it of PICKUPS) {
    if (G.taken.has(it.id)) continue;
    addPickup(it);
  }
  // 敵
  for (const s of SPAWNS) {
    if (G.killed.has(s.id)) continue;
    if (s.ev && !G.flags['ev_' + s.ev]) continue;
    if (s.ev === 'boss' && G.flags.bossDead) continue;
    spawnMon(s);
  }
  // ボス戦の途中で記録はできないので、ボスは記録から再開するとき出し直す
  if (G.flags.ev_boss && !G.flags.bossDead) { G.flags.ev_boss = false; G.mons = G.mons.filter(m => { if (m.def.boss) { R.removeObj(m.mesh); return false; } return true; }); }
  // プレイヤー
  P.mesh = R.makePlayer();
  R.addToLevel(P.mesh);
  P.mesh.position.set(P.x, 0, P.z);
  R.showWeapon(P.mesh, P.weapon || 'knife');
  Necro.onWorld();
  if (G.escapeT != null && G.flags.bossDead) { spawnHeli(); G.heli.y = 0; }
  P.room = null;
  G.flowKey = -1;
  updateFlow();
  G.state = 'play';
  G.t = 0;
  // どの入口(タイトル・死亡画面)から始めても、遊ぶ画面(HUD)に戻す
  ['dead', 'ending', 'title'].forEach(id => document.getElementById(id).hidden = true);
  UI.startPlay();
  enterRoomCheck(true);
  R.setCamera(P.x, P.z);
}
function addPickup(it) {
  const o = Object.assign({}, it);
  o.cx = it.x + 0.5; o.cz = it.y + 0.5;
  const def = ITEMS[it.item];
  o.mesh = R.makeObject({ kind: 'item', item: it.item === 'file' ? 'memo' : it.item, col: def && def.col });
  o.mesh.position.set(o.cx, 0, o.cz);
  R.addToLevel(o.mesh);
  G.pickups.push(o);
  return o;
}
function spawnMon(s) {
  const def = MONS[s.t];
  const m = {
    id: s.id, def, mon: true, fly: !!def.fly, x: s.x + (s.fx != null ? s.fx : 0.5), z: s.y + (s.fz != null ? s.fz : 0.5), r: def.r,

    hp: Math.round(def.hp), maxHp: Math.round(def.hp), state: s.eating ? 'eat' : 'idle', stT: 0,
    face: Math.random() * Math.PI * 2, animT: Math.random() * 10, seen: 0, lostT: 0, cd: rnd(0.5, 1.5),
    stagger: 0, down: 0, wander: null, groanT: rnd(2, 8),
  };
  m.mesh = R.makeMonster(def);
  m.mesh.rotation.order = 'YXZ';
  // 死体をむさぼるゾンビは、いちばん近い死体のほうを向く
  if (s.eating) {
    const c = PROPS.filter(p => p.kind === 'corpse').map(p => ({ x: p.x + 0.55, z: p.y + 0.55 })).sort((a, b) => dist2(a, m) - dist2(b, m))[0];
    if (c) m.face = Math.atan2(c.x - m.x, c.z - m.z);
    m.mesh.rotation.y = m.face;
  }

  m.mesh.position.set(m.x, 0, m.z);
  m.mesh.visible = false;
  R.addToLevel(m.mesh);
  G.mons.push(m);
  return m;
}

// ============================================================
//  持ち物
// ============================================================
function normItems(list) {
  for (const i of list) if (ITEMS[i.id] && ITEMS[i.id].stack && i.n == null) i.n = 1;
  // 同じ物はまとめる(重ねられる数まで)
  for (let k = 0; k < list.length; k++) {
    const a = list[k], st = ITEMS[a.id] && ITEMS[a.id].stack; if (!st) continue;
    for (let j = list.length - 1; j > k && a.n < st; j--) {
      const b = list[j]; if (b.id !== a.id) continue;
      const t = Math.min(st - a.n, b.n); a.n += t; b.n -= t; if (b.n <= 0) list.splice(j, 1);
    }
  }
  return list;
}
// idx の物を1つ減らす(なくなったら枠ごと消す)
function invTakeAt(idx) { const i = P.inv[idx]; if (!i) return; if (i.n != null && i.n > 1) i.n--; else P.inv.splice(idx, 1); }
function invCount(id) { return P.inv.reduce((n, i) => n + (i.id === id ? (i.n || 1) : 0), 0); }
function hasItem(id) { return P.inv.some(i => i.id === id); }
// 入るか(n 個)。入る分を返す
function invRoomFor(id, n) {
  const def = ITEMS[id];
  if (def.stack) {
    let room = 0;
    for (const i of P.inv) if (i.id === id) room += def.stack - i.n;
    room += (INV_MAX - P.inv.length) * def.stack;
    return Math.min(n, room);
  }
  return P.inv.length < INV_MAX ? n : 0;
}
function invAdd(id, n) {
  const def = ITEMS[id];
  n = n || 1;
  if (def.stack) {
    for (const i of P.inv) if (i.id === id && i.n < def.stack) { const k = Math.min(n, def.stack - i.n); i.n += k; n -= k; }
    while (n > 0 && P.inv.length < INV_MAX) { const k = Math.min(n, def.stack); P.inv.push({ id, n: k }); n -= k; }
    return n;   // 入らなかった数
  }
  if (P.inv.length >= INV_MAX) return n;
  P.inv.push({ id });
  return 0;
}
function invTake(id, n) {
  for (let k = P.inv.length - 1; k >= 0 && n > 0; k--) {
    const i = P.inv[k]; if (i.id !== id) continue;
    if (i.n != null) { const t = Math.min(n, i.n); i.n -= t; n -= t; if (i.n <= 0) P.inv.splice(k, 1); }
    else { P.inv.splice(k, 1); n--; }
  }
}
function ammoFor(w) { const W = WEAPONS[w]; return W && W.ammo ? invCount(W.ammo) : 0; }
// もう使わない鍵を捨てる
function keyStillNeeded(id) {
  if (/^medal/.test(id)) return !G.flags.gateOpen;
  return G.doors.some(d => d.locked && d.lock === id);
}

// ============================================================
//  入力
// ============================================================
const KEYMAP = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
function onKeyDown(e) {
  const k = e.key.toLowerCase();
  if (k === 'tab') e.preventDefault();
  if (G.state === 'ending' && G.ending && !G.ending.done) { if (k === ' ' || k === 'enter' || k === 'escape') { e.preventDefault(); skipEnding(); } return; }
  if (G.state !== 'play') { UI.onKey(k, e); return; }
  if (G.cine) {
    if (KEYMAP[k]) G.keys[KEYMAP[k]] = true;
    if ((k === ' ' || k === 'escape' || k === 'enter') && G.cine.t > 0.6) endCine();
    e.preventDefault();
    return;
  }
  if (UI.onKey(k, e)) return;      // 窓が開いていればそちらが使う

  if (KEYMAP[k]) { G.keys[KEYMAP[k]] = true; if (P.grab) struggle(); return; }
  if (P.grab) { struggle(); return; }
  if (e.repeat) return;
  if (Necro.onKey(k)) return;
  switch (k) {
    case 'shift': G.keys.run = true; break;
    case 'r': startReload(); break;
    case 'f': case 'v': startKnife(); break;
    case ' ': startRoll(); e.preventDefault(); break;
    case 'e': interact(); break;
    case 'q': case '4': quickHeal(); break;
    case '1': equipWeapon('handgun'); break;
    case '2': equipWeapon('shotgun'); break;
    case '3': equipWeapon('magnum'); break;
    case 'i': UI.openInv(); break;
    case 'tab': case 'm': UI.openMap(); break;
    case 'escape': UI.openMenu(); break;
  }
}
function onKeyUp(e) {
  const k = e.key.toLowerCase();
  if (KEYMAP[k]) G.keys[KEYMAP[k]] = false;
  if (k === 'shift') G.keys.run = false;
}
function onMouseDown(e) {
  if (G.state === 'ending' && G.ending && !G.ending.done) { skipEnding(); return; }
  if (G.state !== 'play' || UI.paused()) return;
  if (G.cine) { if (G.cine.t > 0.6) endCine(); return; }
  if (e.button === 0) { G.mouse.l = true; if (P.grab) struggle(); else tryFire(true); }
  if (e.button === 2) G.mouse.r = true;
}
function onMouseUp(e) { if (e.button === 0) G.mouse.l = false; if (e.button === 2) G.mouse.r = false; }

// ============================================================
//  プレイヤーの行動
// ============================================================
function busy() { return P.act && (P.act.type === 'roll' || P.act.type === 'knife'); }
function equipWeapon(w) {
  if (!hasItem(w)) { if (w !== 'handgun' || P.weapon) UI.msg(WEAPONS[w].n + 'を持っていない。', 'dim'); return; }
  if (P.weapon === w) return;
  if (P.act && P.act.type === 'reload') P.act = null;
  P.weapon = w; P.cd = Math.max(P.cd, 0.25);
  R.showWeapon(P.mesh, w);
  SFX.play('reload');
  UI.msg(WEAPONS[w].n + 'に持ちかえた。', 'dim');
}
function cycleWeapon(dir) {
  const have = WEAPON_ORDER.filter(w => hasItem(w));
  if (!have.length) return;
  let i = have.indexOf(P.weapon);
  i = (i + dir + have.length) % have.length;
  equipWeapon(have[i]);
}
function startReload() {
  const w = P.weapon, W = WEAPONS[w];
  if (!W || busy() || (P.act && P.act.type === 'reload')) return false;
  if (P.mag[w] >= W.mag) return false;
  if (ammoFor(w) <= 0) { throttledMsg('noammo', W.n + 'の弾がない!', 'warn'); SFX.play('empty'); return false; }
  P.act = { type: 'reload', t: 0, dur: W.reload, w };
  SFX.play('reload');
  return true;
}
function finishReload(w) {
  const W = WEAPONS[w];
  const need = W.mag - P.mag[w], have = ammoFor(w), k = Math.min(need, have);
  invTake(W.ammo, k); P.mag[w] += k;
}
function startKnife() {
  if (busy()) return;
  P.act = { type: 'knife', t: 0, dur: 0.42, hit: false };
  R.showWeapon(P.mesh, 'knife');
  P.faceAimT = 0.5;
  SFX.play('knife');
}
function startRoll() {
  if (P.act && P.act.type === 'roll') return;
  if (P.rollCd > 0) return;
  let dx = 0, dz = 0;
  const mv = moveInput();
  if (mv) { dx = mv.x; dz = mv.z; } else { dx = Math.sin(P.face); dz = Math.cos(P.face); }
  P.act = { type: 'roll', t: 0, dur: 0.38, dx, dz };
  P.iframes = 0.42; P.rollCd = 0.75;
  P.face = Math.atan2(dx, dz);
  SFX.play('roll');
}
function struggle() {
  if (!P.grab) return;
  P.grab.t -= 0.11;
  P.grab.shake = 0.1;
}
function throttledMsg(key, text, cls) { if ((G.msgT[key] || 0) > G.t) return; G.msgT[key] = G.t + 1.5; UI.msg(text, cls); }

// 撃つ
function tryFire(click) {
  if (G.state !== 'play' || UI.paused() || P.grab) return;
  if (busy()) return;
  const w = P.weapon, W = WEAPONS[w];
  if (!W) { startKnife(); return; }
  if (P.act && P.act.type === 'reload') return;
  if (P.cd > 0) return;
  if (P.mag[w] <= 0) {
    if (!startReload() && click) SFX.play('empty');
    P.cd = 0.25;
    return;
  }
  P.mag[w]--;
  P.cd = W.rate;
  P.recoil = 1;
  P.faceAimT = 0.7;
  G.stats.shots++;
  const aimAng = Math.atan2(P.aim.x, P.aim.z);
  P.face = aimAng;
  const st = clamp(P.steady, 0, 1);
  const spread = W.spread + (W.steady - W.spread) * st;
  const critC = W.crit + (W.critAim - W.crit) * st;
  const mx = P.x + P.aim.x * 0.55, mz = P.z + P.aim.z * 0.55;
  const pellets = W.pellets || 1;
  let anyHit = false;
  for (let i = 0; i < pellets; i++) {
    const a = aimAng + (Math.random() + Math.random() - 1) * spread;
    if (shootRay(P.x, P.z, Math.sin(a), Math.cos(a), W, critC, mx, mz)) anyHit = true;
  }
  if (anyHit) G.stats.hits++;
  R.muzzleFlash(mx, 1.25, mz, w !== 'handgun');
  SFX.play(W.snd);
  if (w === 'shotgun') setTimeout(() => SFX.play('shell'), 420);
  shake(w === 'magnum' ? 0.35 : w === 'shotgun' ? 0.25 : 0.07);
  makeNoise(W.noise);
}
// 弾をまっすぐ飛ばして最初に当たった敵(マグナムは貫通)にダメージ
function shootRay(sx, sz, dx, dz, W, critC, tx0, tz0) {
  const step = 0.12, n = Math.ceil(W.range / step);
  const hitSet = new Set();
  let pierce = W.pierce || 1, ex = sx + dx * W.range, ez = sz + dz * W.range, hit = false;
  for (let i = 1; i <= n; i++) {
    const x = sx + dx * step * i, z = sz + dz * step * i;
    const tx = Math.floor(x), ty = Math.floor(z);
    const t = gget(G.map, tx, ty), dr = G.doorGrid[ty * MAP_W + tx];
    if (t === T_WALL || (dr && dr.open < 0.45)) {
      ex = x; ez = z;
      sparksAt(x - dx * 0.1, 1.1, z - dz * 0.1, 0xffd080, 3);
      if (Math.random() < 0.3) SFX.play('ric');
      break;
    }
    for (const m of G.mons) {
      if (m.dead || hitSet.has(m)) continue;
      const rr = m.r + (m.def.fly ? 0.15 : 0.08);
      if ((m.x - x) ** 2 + (m.z - z) ** 2 > rr * rr) continue;
      hitSet.add(m);
      const d = Math.hypot(x - sx, z - sz);
      let dmg = W.dmg * rnd(0.9, 1.1) * D().dmgOut;
      if (W.pellets) dmg *= clamp(1.45 - d / W.range * 1.2, 0.35, 1.45);
      let crit = Math.random() < critC * (m.def.boss ? 1.3 : 1);
      if (crit) dmg *= m.def.boss ? 2 : 3;
      damageMon(m, dmg, { dx, dz, kb: W.kb, crit, w: W });
      hit = true;
      if (--pierce <= 0) { ex = x; ez = z; i = n + 1; break; }
    }
  }
  const tr = R.fxTracer(tx0 != null ? tx0 : sx, tz0 != null ? tz0 : sz, ex, ez, W.pellets ? 0xffc080 : 0xfff0c0, 1.2);
  G.fx.push({ mesh: tr, t: 0, dur: 0.07, fade: true });
  return hit;
}
function makeNoise(r) {
  for (const m of G.mons) {
    if (m.dead || m.state === 'hunt') continue;
    if (dist2(m, P) >= r * r) continue;
    // 壁の向こうは、歩いてたどり着ける近さのときだけ聞こえる
    const f = G.flow && G.flow[Math.floor(m.z) * MAP_W + Math.floor(m.x)];
    if (los(P.x, P.z, m.x, m.z) || (f >= 0 && f < r * 0.9)) wake(m);
  }
}
function wake(m) {
  if (m.dead || m.def.boss) return;
  if (m.state === 'idle' || m.state === 'eat') { m.state = 'hunt'; m.stT = 0; m.lostT = 0; if (m.def.bark) SFX.play('dog'); if (m.def.screech) SFX.play('screech'); }
}

// ナイフ
function knifeHit() {
  const W = WEAPONS.knife, a0 = P.face;
  for (const m of G.mons) {
    if (m.dead) continue;
    const dx = m.x - P.x, dz = m.z - P.z, d = Math.hypot(dx, dz);
    if (d > W.range + m.r) continue;
    if (Math.abs(angDiff(Math.atan2(dx, dz), a0)) > W.arc / 2 && d > m.r + 0.3) continue;
    damageMon(m, W.dmg * rnd(0.9, 1.1) * D().dmgOut, { dx: dx / (d || 1), dz: dz / (d || 1), kb: 0.25, knife: true });
  }
}

// 調べる・拾う
function nearestInteract() {
  let best = null, bd = 1e9;
  const consider = (o, x, z, r, kind) => { const d = Math.hypot(x - P.x, z - P.z); if (d < r && d < bd) { bd = d; best = { o, kind }; } };
  for (const it of G.pickups) consider(it, it.cx, it.cz, 1.25, 'pickup');
  for (const p of G.props) if (p.interact) consider(p, p.cx, p.cz, 1.6, p.interact);
  for (const d of G.doors) if (d.locked) consider(d, d.cx, d.cz, 1.5 + (d.w - 1) * 0.5, 'door');
  if (!best) for (const ex of EXAMINE) consider(ex, ex.x + 0.5, ex.y + 0.5, ex.r, 'examine');
  return best;
}
function interactLabel(n) {
  if (!n) return null;
  switch (n.kind) {
    case 'pickup': return n.o.item === 'file' ? '読む' : '拾う';
    case 'save': return '記録する';
    case 'box': return 'アイテムボックス';
    case 'statue': return '像を調べる';
    case 'well': return '井戸をのぞく';
    case 'door': return '扉を調べる';
    default: return '調べる';
  }
}
function interact() {
  if (busy()) return;
  const n = nearestInteract();
  if (!n) return;
  const o = n.o;
  switch (n.kind) {
    case 'pickup': pickUp(o); break;
    case 'save': UI.askSave(); break;
    case 'box': UI.openBox(); break;
    case 'statue': useStatue(); break;
    case 'well': useWell(); break;
    case 'door': tryUnlock(o); break;
    case 'examine': UI.msg(o.t); break;
  }
}
function pickUp(o) {
  if (o.item === 'file') {
    G.taken.add(o.id); removePickup(o);
    if (!G.files.includes(o.file)) G.files.push(o.file);
    SFX.play('pick');
    UI.readFile(o.file);
    return;
  }
  const def = ITEMS[o.item];
  let n = o.n || 1;
  if (def.type === 'weapon') {
    if (P.inv.length >= INV_MAX) { UI.msg('持ち物がいっぱいだ。', 'warn'); SFX.play('nope'); return; }
    invAdd(o.item, 1);
    P.mag[o.item] = (P.mag[o.item] || 0) + n;
    G.taken.add(o.id); removePickup(o);
    SFX.play('reload');
    UI.msg(def.n + 'を手に入れた。(' + (WEAPON_ORDER.indexOf(o.item) + 1) + 'キーで持ちかえ)', 'item');
    if (o.item === 'shotgun') fireEvent('shotgun');
    return;
  }
  if (def.type === 'ammo') n = Math.round(n * D().ammo);
  const room = invRoomFor(o.item, n);
  if (room <= 0) { UI.msg('持ち物がいっぱいだ。' + def.n + 'を持てない。', 'warn'); SFX.play('nope'); return; }
  invAdd(o.item, room);
  if (room < n) { o.n = n - room; UI.msg(def.n + 'を ' + room + ' 発 手に入れた。(持ちきれない分は残した)', 'item'); SFX.play('pick'); return; }
  G.taken.add(o.id); removePickup(o);
  SFX.play(def.type === 'key' ? 'key' : 'pick');
  UI.msg(def.n + (def.stack ? ' (' + room + ')' : '') + 'を手に入れた。', 'item');
  if (o.item === 'keyPaw') fireEvent('pawKey');
}
function removePickup(o) { R.removeObj(o.mesh); const i = G.pickups.indexOf(o); if (i >= 0) G.pickups.splice(i, 1); }
function tryUnlock(d) {
  const li = LOCK_INFO[d.lock] || {};
  if (d.lock === 'medal') { UI.msg('頑丈な鉄格子が下りている。ホールの猫の像と関係がありそうだ。'); SFX.play('locked'); return; }
  if (d.lock === 'escape') { UI.msg(d.tmpLock ? '扉が閉ざされている!' : '非常扉だ。緊急時にしか開かないようだ。'); SFX.play('locked'); return; }
  if (d.lock === 'arena') { UI.msg('扉が閉ざされている! 逃げられない!', 'warn'); SFX.play('locked'); return; }
  if (!hasItem(d.lock)) { UI.msg('鍵がかかっている。' + li.mark + 'がある。'); SFX.play('locked'); return; }
  unlockDoor(d);
  const kn = ITEMS[d.lock].n;
  UI.msg(kn + 'を使った。', 'item');
  SFX.play('unlock');
  if (!keyStillNeeded(d.lock)) { invTake(d.lock, 1); setTimeout(() => UI.msg(kn + 'はもう必要ない。捨てた。', 'dim'), 1400); }
}
function unlockDoor(d) {
  d.locked = false;
  G.flags['door_' + d.key] = true;
  if (d.mesh.userData.emblem) d.mesh.userData.emblem.visible = false;
}
function useStatue() {
  const have = ['medalSun', 'medalMoon', 'medalStar'].filter(id => hasItem(id));
  const placed = G.flags.medals || [];
  if (G.flags.gateOpen) { UI.msg('猫の像は横へずれ、鉄格子は上がっている。'); return; }
  if (!have.length) {
    UI.msg('猫の像の台座に、メダルをはめるくぼみが3つある。(' + placed.length + '/3)');
    return;
  }
  for (const id of have) { invTake(id, 1); placed.push(id); }
  G.flags.medals = placed;
  SFX.play('medal');
  updateStatueLook();
  if (placed.length >= 3) {
    G.flags.gateOpen = true;
    for (const d of G.doors) if (d.lock === 'medal') unlockDoor(d);
    UI.msg('3つのメダルをはめた……。重い音とともに、鉄格子が上がっていく!', 'item');
    setTimeout(() => SFX.play('gate'), 400);
    shake(0.4);
  } else UI.msg('メダルをはめた。(' + placed.length + '/3)', 'item');
}
// ============================================================
//  井戸 → 夢の地獄(dream.html) → 目覚め
//  入るときに今の状態を「夢の入口」として残し、夢の結果(dbonz_dream_result)を持って戻ってくる
// ============================================================
const HAND_KEY = 'dbonz_bio_dream_hand';
function useWell() {
  if (G.flags.dreamCleared) { UI.msg('古い井戸。底はもう静かで、なにも聞こえない。'); return; }
  if (G.escapeT != null) { UI.msg('今は井戸をのぞいている場合ではない!', 'warn'); return; }
  UI.confirm('古い井戸だ。底のほうで紫の光がゆらめき、誰かが呼んでいる気がする……。\nのぞきこみますか?(夢の中へ落ちていく。夢の中ではセーブできる)', enterDream);
}
function enterDream() {
  const hand = saveData();
  hand.p.x = 57.5; hand.p.z = 42.7;   // 目覚めるのは井戸の前
  try { localStorage.setItem(HAND_KEY, JSON.stringify(hand)); localStorage.removeItem('dbonz_dream_result'); }
  catch (e) { UI.msg('夢に入れなかった(保存できない)', 'warn'); return; }
  G.state = 'leaving';
  BGM.play(null);
  SFX.play('screech');
  UI.fade('#ffffff', '……体が井戸に吸いこまれていく……');
  setTimeout(() => { location.href = 'dream.html'; }, 1900);
}
function loadJSON(k) { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function inDream() { return !!loadJSON(HAND_KEY); }
// 夢から戻ってきた
function doWake(res, hand) {
  try { localStorage.removeItem('dbonz_dream_result'); localStorage.removeItem(HAND_KEY); } catch (e) { }
  startWorld(hand);
  UI.fadeIn();
  if (res.kind === 'clear') {
    G.flags.dreamCleared = true;
    Necro.fromDream(res);
    Necro.onWorld();
    BGM.play('field');
    const L = Necro.learned();
    const fn = Necro.fairyName();
    const keys = L.map(s => (Necro.keyOf(s.id) || '-') + 'キー: ' + s.n).join('、');
    const n = P.necro;
    setTimeout(() => UI.talk([
      [fn, 'おかえり! ……ふふっ、君は中二病かな? 異世界に行って戻ってきたみたいだね。'],
      ['ナノカ', 'い、今のは……夢? 井戸の底で、骸骨を従えて……魔王と戦って……。'],
      [fn, '夢だけど、夢じゃなかったみたい。ほら、手を見てごらんよ。'],
      [fn, '現世でネクロマンサーのスキルが使えるようになっている!'],
      [fn, keys + '。照準のほうへ術が飛ぶよ。術を使うと気力(青いゲージ)が減るけど、時間がたてば戻るからね。'],
      [fn, '夢で身につけていた装備の力も残ってる。体力 +' + n.hpBonus + '、受けるダメージ -' + n.def + '%。持ち物の画面で確かめてみて。'],
      ['ナノカ', '……タイプライターで記録しておかないと、また夢だったことになりそう。'],
      [fn, 'ボクもついていくよ。ゾンビなんて、みーんな骨にしちゃえ!'],
    ]), 900);
  } else {
    BGM.play('field');
    setTimeout(() => UI.msg('……井戸のそばで目が覚めた。ひどい夢を見ていた気がする。', 'dim'), 600);
    setTimeout(() => UI.msg('夢の中で倒れてしまったので、なにも持ち帰れなかった。(井戸からもう一度、夢に入れる)', 'warn'), 2600);
  }
}
function updateStatueLook() {
  const st = G.props.find(p => p.kind === 'statue'); if (!st) return;
  const n = (G.flags.medals || []).length;
  st.mesh.userData.sockets.forEach((s, i) => s.material.color.setHex(i < n ? 0xffc040 : 0x101010));
  if (G.flags.gateOpen) st.mesh.position.x = st.cx - 1.0;
}
function useItem(idx) {
  const it = P.inv[idx]; if (!it) return;
  const def = ITEMS[it.id];
  if (def.type === 'weapon') { equipWeapon(it.id); return; }
  if (def.type === 'herb' || def.type === 'heal') {
    if (!def.heal) { UI.msg('それだけでは効き目がない。緑ハーブと調合しよう。', 'dim'); return; }
    if (P.hp >= P.maxHp) { UI.msg('今は必要ない。', 'dim'); return; }
    P.hp = Math.min(P.maxHp, P.hp + def.heal);
    invTakeAt(idx);
    G.stats.heals++;
    SFX.play('heal');
    UI.msg(def.n + 'を使った。', 'item');
    return;
  }
  if (def.type === 'key') {
    // 近くの扉に使う
    const n = nearestInteract();
    if (n && n.kind === 'door' && n.o.lock === it.id) { UI.closeAll(); tryUnlock(n.o); return; }
    if (n && n.kind === 'statue' && /^medal/.test(it.id)) { UI.closeAll(); useStatue(); return; }
    UI.msg('ここでは使えない。', 'dim');
    return;
  }
  UI.msg('ここでは使えない。', 'dim');
}
// 調合: 緑+緑 / 緑+赤 / 緑緑+緑
const MIX = { 'herbG+herbG': 'herbGG', 'herbG+herbR': 'herbGR', 'herbGG+herbG': 'herbGGG' };
function combine(a, b) {
  const A = P.inv[a], B = P.inv[b];
  if (!A || !B) return false;
  if (a === b && !(A.n >= 2)) { UI.msg('組み合わせるには、もう1つ必要だ。', 'dim'); return false; }
  const key1 = A.id + '+' + B.id, key2 = B.id + '+' + A.id;
  const out = MIX[key1] || MIX[key2];
  if (out) {
    const before = P.inv.map(i => Object.assign({}, i));
    // 大きい番号から減らす(枠が消えても番号がずれないように)
    if (a === b) invTakeAt(a), invTakeAt(a);
    else { invTakeAt(Math.max(a, b)); invTakeAt(Math.min(a, b)); }
    if (invAdd(out, 1) > 0) { P.inv = before; UI.msg('持ち物がいっぱいで調合できない。', 'warn'); SFX.play('nope'); return false; }
    SFX.play('heal');
    UI.msg(ITEMS[out].n + 'ができた。', 'item');
    return true;
  }
  // 弾を銃に込める
  const wpn = WEAPONS[A.id] ? A.id : WEAPONS[B.id] ? B.id : null, am = ITEMS[A.id].type === 'ammo' ? A : ITEMS[B.id].type === 'ammo' ? B : null;
  if (wpn && am && WEAPONS[wpn].ammo === am.id) {
    const need = WEAPONS[wpn].mag - P.mag[wpn];
    if (need <= 0) { UI.msg('弾はいっぱいだ。', 'dim'); return false; }
    const k = Math.min(need, am.n); am.n -= k; P.mag[wpn] += k;
    if (am.n <= 0) P.inv.splice(P.inv.indexOf(am), 1);
    SFX.play('reload');
    UI.msg(WEAPONS[wpn].n + 'に弾をこめた。', 'item');
    return true;
  }
  UI.msg('組み合わせられない。', 'dim');
  SFX.play('nope');
  return false;
}
// 回復に使うアイテム(持ち物の番号)。いま減っている分にちょうど足りる、いちばん小さいもの。なければ -1
function pickHeal() {
  const lost = P.maxHp - P.hp;
  const cands = P.inv.map((i, k) => ({ k, def: ITEMS[i.id] })).filter(c => (c.def.type === 'herb' || c.def.type === 'heal') && c.def.heal > 0);
  if (!cands.length) return -1;
  const enough = cands.filter(c => c.def.heal >= lost).sort((a, b) => a.def.heal - b.def.heal);
  return (enough[0] || cands.sort((a, b) => b.def.heal - a.def.heal)[0]).k;
}
function healCount() { return P.inv.reduce((n, i) => { const d = ITEMS[i.id]; return n + ((d.type === 'herb' || d.type === 'heal') && d.heal > 0 ? (i.n || 1) : 0); }, 0); }
// 回復のショートカット(4 / Q / 画面右下の回復の枠)
function quickHeal() {
  if (G.state !== 'play' || P.dead || P.grab) return;
  if (P.hp >= P.maxHp) { throttledMsg('qh', '今は回復の必要はない。', 'dim'); return; }
  const k = pickHeal();
  if (k < 0) { throttledMsg('qh', '回復アイテムがない!', 'warn'); SFX.play('nope'); return; }
  useItem(k);
}
// 持ち物 ↔ ボックス
function toBox(idx) {
  const it = P.inv[idx]; if (!it) return;
  if (WEAPONS[it.id] && P.weapon === it.id) { P.weapon = null; R.showWeapon(P.mesh, 'knife'); }
  P.inv.splice(idx, 1);
  const def = ITEMS[it.id];
  if (def.stack) { const s = G.box.find(b => b.id === it.id); if (s) { s.n += it.n; SFX.play('click'); return; } }
  G.box.push(it);
  SFX.play('click');
}
function fromBox(idx) {
  const it = G.box[idx]; if (!it) return;
  const def = ITEMS[it.id];
  if (def.stack) {
    const room = invRoomFor(it.id, it.n);
    if (room <= 0) { UI.msg('持ち物がいっぱいだ。', 'warn'); SFX.play('nope'); return; }
    invAdd(it.id, room); it.n -= room; if (it.n <= 0) G.box.splice(idx, 1);
  } else {
    if (P.inv.length >= INV_MAX) { UI.msg('持ち物がいっぱいだ。', 'warn'); SFX.play('nope'); return; }
    P.inv.push(it); G.box.splice(idx, 1);
    if (WEAPONS[it.id] && !P.weapon) equipWeapon(it.id);
  }
  SFX.play('click');
}
function discard(idx) {
  const it = P.inv[idx]; if (!it) return;
  if (ITEMS[it.id].type === 'key' || ITEMS[it.id].type === 'weapon') { UI.msg('これは捨てられない。', 'dim'); return; }
  P.inv.splice(idx, 1);
}

// ============================================================
//  イベント
// ============================================================
function fireEvent(ev) {
  if (G.flags['ev_' + ev]) return;
  G.flags['ev_' + ev] = true;
  for (const s of SPAWNS) if (s.ev === ev && !G.killed.has(s.id)) { const m = spawnMon(s); if (ev !== 'boss') m.state = 'hunt'; }
  switch (ev) {
    case 'pawKey': setTimeout(() => { SFX.play('glass'); UI.msg('……どこかでガラスの割れる音がした。', 'warn'); }, 900); break;
    case 'ecorr': SFX.play('glass'); shake(0.3); UI.msg('窓を突き破って、何かが飛びこんできた!', 'warn'); break;
    case 'shotgun': setTimeout(() => { SFX.play('groan'); UI.msg('背後でうめき声が……!', 'warn'); }, 600); break;
    case 'boss': {
      const b = G.mons.find(m => m.def.boss && !m.dead);
      if (b) startBossCine(b);
      break;
    }
    case 'escape': {
      G.escapeT = ESCAPE_TIME;
      SFX.play('alarm');
      UI.msg('「自爆装置が作動しました。職員はただちに退避してください」', 'warn');
      for (const d of G.doors) if (d.lock === 'escape' || d.lock === 'arena') unlockDoor(d);
      BGM.play('battle');
      spawnHeli();
      break;
    }
  }
}
// ---- 音楽: スロー・ダーク(曲を遅く・低くする + 暗いドローン)----
const DARK_RATES = { dungeon: 0.72, field: 0.68, battle: 0.86, boss: 0.82 };
function darkMusicOn() { try { return localStorage.getItem('bio_dark_music') !== '0'; } catch (e) { return true; } }
function applyDarkMusic() { BGM.setRates(darkMusicOn() ? DARK_RATES : {}); }
function setDarkMusic(b) { try { localStorage.setItem('bio_dark_music', b ? '1' : '0'); } catch (e) { } applyDarkMusic(); }
// ドローンの大きさ: 屋敷・研究所は大きめ、中庭は小さめ、セーフルーム・ボス戦・脱出中は鳴らさない
function droneLevel() {
  if (!darkMusicOn() || G.state !== 'play' || !P || !P.room) return 0;
  if (P.room.safe || G.escapeT != null || (G.flags.ev_boss && !G.flags.bossDead) || G.cine) return 0;
  return P.room.zone === 'court' ? 0.5 : 1;
}
function enterRoomCheck(first) {
  const r = roomAt(P.x, P.z);
  if (!r || r === P.room) return;
  P.room = r;
  if (!G.explored[r.id]) G.explored[r.id] = true;
  const z = r.safe ? ZONES.safe : r.outdoor ? ZONES.court : ZONES[r.zone];
  R.setAmbience(z);
  if (G.escapeT == null && !(G.flags.ev_boss && !G.flags.bossDead)) BGM.play(z.bgm);
  UI.roomName(r.name, r.safe);
  if (r.id === 'ecorr') fireEvent('ecorr');
  if (r.id === 'arena' && !G.flags.bossDead) fireEvent('boss');
  if (r.id === 'heli' && G.flags.bossDead) { /* ヘリポートの中央で脱出 */ }
}

// ============================================================
//  ダメージ
// ============================================================
function damageMon(m, dmg, o) {
  if (m.dead) return;
  if (m.cursedT > 0) dmg *= 1.5;
  m.hp -= dmg;
  m.flash = 0.1;
  const bx = m.x - o.dx * 0.1, bz = m.z - o.dz * 0.1;
  bloodSpray(bx, m.def.fly ? 1.3 : 1.1, bz, o.crit ? 10 : 4);
  SFX.play(o.crit ? 'head' : 'hit');
  if (o.crit) UI.floater(m.x, 2.1, m.z, m.def.boss ? 'WEAK POINT!' : 'HEADSHOT!', 'crit');
  if (m.hp <= 0) { killMon(m, o); return; }
  // ひるむ・倒れる
  const heavy = m.def.boss ? 0.4 : m.def.hp > 150 ? 1.3 : 1;
  if (!m.def.boss || o.kb >= 1) {
    const kb = o.kb * (m.def.boss ? 0.1 : 1) / heavy;
    moveEnt(m, o.dx * kb, o.dz * kb);
  }
  if (m.state !== 'down') {
    if (!m.def.boss && o.kb >= 0.85 && Math.random() < (m.def.shape === 'zombie' || m.def.shape === 'girl' ? 0.7 : 0.35)) { m.state = 'down'; m.down = rnd(1.8, 2.6); m.stT = 0; if (m.def.grab && P.grab && P.grab.m === m) releaseGrab(); }
    else if (!m.def.boss || o.crit) m.stagger = Math.max(m.stagger, (o.knife ? 0.35 : 0.18 + o.kb * 0.35) / heavy);
    if (m.state === 'attack' && !m.def.boss) m.state = 'hunt';
  }
  if (P.grab && P.grab.m === m && dmg > 30) releaseGrab();
  wake(m);
  if (m.state === 'idle' || m.state === 'eat') m.state = 'hunt';
}
function killMon(m, o) {
  m.dead = true; m.deadT = 0; m.hp = 0;
  G.killed.add(m.id);
  G.stats.kills++;
  if (P.grab && P.grab.m === m) releaseGrab();
  SFX.play(m.def.boss ? 'roar' : 'die');
  const b = R.fxBlood(m.x, m.z, m.def.boss ? 1.6 : 0.6 + Math.random() * 0.3);
  G.blood.push(b);
  if (G.blood.length > 120) R.removeObj(G.blood.shift());
  m.mesh.visible = true;
  if (m.def.boss) {
    G.flags.bossDead = true;
    G.flags.bossAt = { x: m.x, z: m.z, face: m.mesh.rotation.y };
    UI.bossBar(null);
    shake(0.8);
    setTimeout(() => fireEvent('escape'), 2500);
    UI.msg('実験体が崩れ落ちた……!', 'item');
  }
}
function bloodSpray(x, y, z, n) {
  for (let i = 0; i < n; i++) {
    const s = R.fxSpark(i % 3 ? 0x8a0a0a : 0x5a0404);
    s.position.set(x, y, z);
    G.fx.push({ mesh: s, t: 0, dur: 0.45, vx: rnd(-2.5, 2.5), vy: rnd(0.5, 3), vz: rnd(-2.5, 2.5), grav: true });
  }
  if (Math.random() < 0.5) { const b = R.fxBlood(x + rnd(-0.4, 0.4), z + rnd(-0.4, 0.4), rnd(0.15, 0.35)); G.blood.push(b); if (G.blood.length > 120) R.removeObj(G.blood.shift()); }
}
function sparksAt(x, y, z, col, n) {
  for (let i = 0; i < n; i++) {
    const s = R.fxSpark(col); s.position.set(x, y, z); s.scale.setScalar(0.5);
    G.fx.push({ mesh: s, t: 0, dur: 0.25, vx: rnd(-2, 2), vy: rnd(0, 2.5), vz: rnd(-2, 2), grav: true });
  }
}
function hitPlayer(dmg, src, o) {
  if (P.dead || G.state !== 'play') return false;
  if (P.iframes > 0) return false;
  dmg *= D().dmgIn;
  dmg = Necro.absorb(dmg);
  if (dmg < 0.5) { P.iframes = Math.max(P.iframes, 0.4); return true; }
  P.hp -= dmg;
  P.hurtT = 0.3;
  P.iframes = Math.max(P.iframes, o && o.iframes || 0.5);
  SFX.play('hurt');
  UI.hurt(dmg);
  shake(0.25);
  bloodSpray(P.x, 1.1, P.z, 5);
  if (o && o.kb && src) { const dx = P.x - src.x, dz = P.z - src.z, d = Math.hypot(dx, dz) || 1; moveEnt(P, dx / d * o.kb, dz / d * o.kb); }
  if (P.act && P.act.type === 'reload') P.act = null;
  if (P.hp <= 0) playerDie(o && o.cause);
  return true;
}
function startGrab(m) {
  if (P.grab || P.iframes > 0 || P.dead) return false;
  P.grab = { m, t: 1.4, dmg: m.def.bite, shake: 0 };
  P.act = null;
  m.state = 'grab'; m.stT = 0;
  SFX.play('bite');
  UI.msg('つかまれた! 連打でふりほどけ!', 'warn');
  return true;
}
function releaseGrab(bitten) {
  const g = P.grab; if (!g) return;
  P.grab = null;
  const m = g.m;
  if (bitten) hitPlayer(g.dmg, m, { iframes: 1.0, kb: 0.6 });
  else { P.iframes = 0.8; }
  if (!m.dead) {
    m.state = 'hunt'; m.cd = 1.4;
    // 押しのける
    const dx = m.x - P.x, dz = m.z - P.z, d = Math.hypot(dx, dz) || 1;
    moveEnt(m, dx / d * 0.9, dz / d * 0.9);
    m.stagger = 0.6;
  }
}
function playerDie(cause) {
  if (P.dead) return;
  P.dead = true; P.hp = 0; P.grab = null;
  SFX.play('death');
  BGM.play(null);
  G.state = 'dead';
  setTimeout(() => UI.showDead(cause), 1600);
}
function shake(t) { G.shake = Math.max(G.shake || 0, t); }

// ============================================================
//  毎フレーム
// ============================================================
function moveInput() {
  // 画面の上 = ワールドの (-1,-1) 方向、右 = (1,-1)
  let sx = 0, sy = 0;
  if (G.keys.up) sy -= 1; if (G.keys.down) sy += 1; if (G.keys.left) sx -= 1; if (G.keys.right) sx += 1;
  if (UI.touch && UI.touch.move) { sx = UI.touch.move.x; sy = UI.touch.move.y; }
  if (!sx && !sy) return null;
  const x = (sx + sy) * Math.SQRT1_2, z = (-sx + sy) * Math.SQRT1_2;
  const l = Math.hypot(x, z) || 1, k = Math.min(1, Math.hypot(sx, sy));
  return { x: x / l, z: z / l, k };
}
function update(dt) {
  G.t += dt; G.playT += dt; G.stats.time += dt;
  if (G.cine) { updateCine(dt); updateDoors(dt); updateFx(dt); updateProps(dt); return; }

  updatePlayer(dt);
  updateFlow(); G.flowT -= dt;
  for (const m of G.mons) updateMon(m, dt);
  Necro.update(dt);
  separate();
  updateDoors(dt);
  updateProjs(dt);
  updateFx(dt);
  updateProps(dt);
  enterRoomCheck();
  G.droneT = (G.droneT || 0) - dt;
  if (G.droneT <= 0) { G.droneT = 0.5; SFX.setDrone(droneLevel()); }
  SFX.tickDrone(dt);
  // 自爆までの時間
  if (G.escapeT != null && !P.dead) {
    G.escapeT -= dt;
    G.alarmT = (G.alarmT || 0) - dt;
    if (G.alarmT <= 0) { G.alarmT = G.escapeT < 30 ? 2 : 6; SFX.play('alarm'); }
    if (G.escapeT <= 0) { G.escapeT = 0; playerDie('爆発に巻き込まれた……'); }
  }
  // 脱出
  updateHeli(dt);
  if (G.flags.bossDead && !G.flags.won && G.heli && G.heli.y <= 0 && !P.dead) {
    const dd = heliDoor();
    if (Math.hypot(P.x - dd.x, P.z - dd.z) < 2.3) { startEnding(); return; }
  }
  // カメラ(少し照準の方へずらす)と画面のゆれ
  const look = G.mouse.r ? 2.2 : 1.0;
  let cx = P.x + P.aim.x * look, cz = P.z + P.aim.z * look;
  if (G.shake > 0) { G.shake -= dt; cx += rnd(-1, 1) * G.shake * 0.4; cz += rnd(-1, 1) * G.shake * 0.4; }
  G.cam = G.cam || { x: cx, z: cz };
  const k = Math.min(1, dt * 6);
  G.cam.x += (cx - G.cam.x) * k; G.cam.z += (cz - G.cam.z) * k;
  R.setCamera(G.cam.x, G.cam.z);
  R.updateWalls(P.x, P.z);
}

function updatePlayer(dt) {
  if (P.dead) {
    P.deadT = (P.deadT || 0) + dt;
    P.mesh.rotation.order = 'YXZ';
    P.mesh.rotation.x = -Math.min(1, P.deadT * 2) * Math.PI / 2;
    R.animate(P.mesh, 'dead', P.animT, 0);
    R.setLaser(false);
    return;
  }
  P.cd -= dt; P.iframes -= dt; P.hurtT -= dt; P.faceAimT -= dt; P.rollCd = (P.rollCd || 0) - dt;
  P.recoil = Math.max(0, (P.recoil || 0) - dt * 6);
  P.animT += dt;
  // 照準(マウスの地面上の位置。タッチなら右スティック)
  if (UI.touch && UI.touch.aim) { P.aim = UI.touch.aim; }
  else {
    const g = R.groundAt(G.mouse.x, G.mouse.y, 1.1);   // 胸の高さで狙う
    if (g) { const dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz); if (d > 0.3) P.aim = { x: dx / d, z: dz / d }; G.aimPt = g; }
  }
  const aiming = (G.mouse.r || (UI.touch && UI.touch.aim)) && !P.grab && !busy();
  // つかまれている
  if (P.grab) {
    const g = P.grab;
    g.t -= dt;
    if (g.m.dead) { releaseGrab(); }
    else {
      const m = g.m; m.face = Math.atan2(P.x - m.x, P.z - m.z);
      P.face = Math.atan2(m.x - P.x, m.z - P.z);
      if (g.t <= 0) releaseGrab(true);
    }
    P.mesh.rotation.y = P.face;
    R.animate(P.mesh, 'grabbed', P.animT, 0);
    P.mesh.position.set(P.x, 0, P.z);
    R.setLaser(false);
    R.setFlashlight(P.x, P.z, Math.sin(P.face), Math.cos(P.face), true, 0.6 + Math.random() * 0.4);
    return;
  }
  // 行動
  let animSt = null, animP = 0;
  const a = P.act;
  if (a) {
    a.t += dt;
    const p = Math.min(1, a.t / a.dur);
    if (a.type === 'roll') {
      const sp = 8.5 * (1 - p * 0.6);
      moveEnt(P, a.dx * sp * dt, a.dz * sp * dt);
      animSt = 'roll';
    } else if (a.type === 'knife') {
      if (!a.hit && p > 0.35) { a.hit = true; knifeHit(); }
      animSt = 'knife'; animP = p;
      P.face = Math.atan2(P.aim.x, P.aim.z);
    } else if (a.type === 'reload') {
      animSt = 'reload'; animP = p;
      if (a.w !== P.weapon) P.act = null;
    }
    if (a.t >= a.dur) {
      if (a.type === 'reload') { finishReload(a.w); }
      if (a.type === 'knife') R.showWeapon(P.mesh, P.weapon || 'knife');
      P.act = null;
    }
  }
  // 移動
  const mv = moveInput();
  P.moving = false; P.running = false;
  if (mv && (!P.act || P.act.type === 'reload')) {
    const run = G.keys.run && !aiming && !(P.act && P.act.type === 'reload');
    let sp = aiming ? 1.5 : run ? 4.6 : 3.0;
    if (P.hp < 25) sp *= 0.8;
    sp *= mv.k;
    moveEnt(P, mv.x * sp * dt, mv.z * sp * dt);
    P.moving = true; P.running = run;
    if (!aiming && P.faceAimT <= 0) P.face = Math.atan2(mv.x, mv.z);
  }
  // 構え(じっとしているほど狙いが安定する)
  if (aiming) {
    P.face = Math.atan2(P.aim.x, P.aim.z);
    P.steady = Math.min(1, P.steady + dt * (P.moving ? 0.9 : 2.0));
  } else P.steady = Math.max(0, P.steady - dt * 4);
  if (P.faceAimT > 0 && !aiming && !busy()) P.face = Math.atan2(P.aim.x, P.aim.z);
  // 撃ちつづける(押しっぱなし)
  if (G.mouse.l || (UI.touch && UI.touch.fire)) tryFire(false);
  // 弾が切れたら自動でこめる
  if (P.weapon && P.mag[P.weapon] <= 0 && !P.act && P.cd <= 0 && ammoFor(P.weapon) > 0) startReload();
  // 向き
  let cur = P.mesh.rotation.y, df = angDiff(P.face, cur);
  P.mesh.rotation.y = cur + df * Math.min(1, dt * 16);
  P.mesh.position.set(P.x, 0, P.z);
  const ud = P.mesh.userData;
  ud.moving = P.moving; ud.running = P.running;
  if (!animSt) {
    if (aiming || P.faceAimT > 0) { animSt = 'aim'; animP = P.recoil; }
    else animSt = P.moving ? (P.running ? 'run' : 'walk') : 'idle';
  }
  R.animate(P.mesh, animSt, P.animT, animP);
  // 懐中電灯(体の向き)とレーザー(構えたとき)
  const fd = { x: Math.sin(P.mesh.rotation.y), z: Math.cos(P.mesh.rotation.y) };
  const flick = P.hp < 25 && Math.random() < 0.06 ? 0.2 : 1;
  R.setFlashlight(P.x, P.z, fd.x, fd.z, true, flick);
  if (aiming && P.weapon) {
    const end = rayEnd(P.x + P.aim.x * 0.5, P.z + P.aim.z * 0.5, P.aim.x, P.aim.z, WEAPONS[P.weapon].range);
    R.setLaser(true, P.x + P.aim.x * 0.5, P.z + P.aim.z * 0.5, end.x, end.z, 1.25);
  } else R.setLaser(false);
}
// 壁か敵に当たるところまで
function rayEnd(sx, sz, dx, dz, range) {
  for (let s = 0.15; s < range; s += 0.15) {
    const x = sx + dx * s, z = sz + dz * s;
    const tx = Math.floor(x), ty = Math.floor(z), dr = G.doorGrid[ty * MAP_W + tx];
    if (gget(G.map, tx, ty) === T_WALL || (dr && dr.open < 0.45)) return { x, z };
    for (const m of G.mons) if (!m.dead && m.mesh.visible && (m.x - x) ** 2 + (m.z - z) ** 2 < m.r * m.r) return { x, z };
  }
  return { x: sx + dx * range, z: sz + dz * range };
}

// ---- 敵 ----
function curZone() { const r = P.room; return r ? (r.safe ? ZONES.safe : r.outdoor ? ZONES.court : ZONES[r.zone]) : ZONES.mansion; }
function canSee(m) {
  const d = dist(m, P), z = curZone();
  if (d < z.vis) return los(P.x, P.z, m.x, m.z);
  if (d < z.cone) {
    const a = Math.atan2(m.x - P.x, m.z - P.z);
    if (Math.abs(angDiff(a, P.mesh.rotation.y)) < 0.5) return los(P.x, P.z, m.x, m.z);
  }
  return false;
}
function updateMon(m, dt) {
  const def = m.def, mesh = m.mesh;
  m.animT += dt;
  if (m.dead) {
    m.deadT += dt;
    if (def.fly) { mesh.position.y = Math.max(-0.9, mesh.position.y - dt * 4); mesh.rotation.z = Math.min(Math.PI / 2, m.deadT * 5); }
    else { mesh.rotation.x = -Math.min(1, m.deadT * 2.5) * Math.PI / 2 * 0.95; mesh.position.y = 0.05; }
    if (mesh.userData.kind === 'model') R.animate(mesh, 'dead', m.animT, 0);
    if (m.deadT > 25) { mesh.visible = false; }
    return;
  }
  m.flash = Math.max(0, (m.flash || 0) - dt);
  R.setEm(mesh, m.flash > 0 ? 0x601010 : 0);
  // 見える?(少しのあいだは見えたままにする)
  m.seenT = canSee(m) ? 0.35 : (m.seenT || 0) - dt;
  mesh.visible = m.seenT > 0 || m.state === 'grab';
  const d = dist(m, P);
  const reach = m.r + P.r + (def.boss ? 0.9 : 0.35);
  let animSt = 'idle', animP = 0, moving = false;
  m.cd -= dt;
  // うめき声
  m.groanT -= dt;
  if (m.groanT <= 0) { m.groanT = rnd(4, 10); if (def.groan && d < 10) SFX.play('groan'); if (def.fly && d < 9 && m.state === 'hunt') SFX.play('crow'); }
  if (m.stagger > 0) { m.stagger -= dt; animSt = 'idle'; finishMon(m, dt, animSt, 0, false); return; }
  switch (m.state) {
    case 'eat': {
      // 死体をむさぼっている(近づくか、音で気づく)。くちゃくちゃという音
      animSt = 'eat'; animP = 1;
      mesh.userData.chew = true;
      m.chewT = (m.chewT || 0) - dt;
      if (m.chewT <= 0 && d < 12) { m.chewT = rnd(0.35, 0.6); SFX.play('chew'); }
      // 最初のゾンビ: 見つけたら振り返る演出
      if (m.def.opt && m.def.opt.blockHead && !G.flags.cine1 && !P.grab && ((mesh.visible && d < 10) || d < 3.5 || (d < 6.5 && los(P.x, P.z, m.x, m.z)))) { startCine(m); return; }
      if (d < 3.2 && los(m.x, m.z, P.x, P.z)) wake(m);
      break;
    }
    case 'idle': {
      // ふらふら歩く
      if (d < def.sense && los(m.x, m.z, P.x, P.z) && !P.dead && !G.safeGrid[Math.floor(P.z) * MAP_W + Math.floor(P.x)]) { wake(m); break; }
      m.stT -= dt;
      if (m.stT <= 0) { m.stT = rnd(2, 5); m.wander = Math.random() < 0.5 ? null : rnd(0, Math.PI * 2); }
      if (m.wander != null) {
        const sp = def.spd * 0.5 * dt;
        if (moveEnt(m, Math.sin(m.wander) * sp, Math.cos(m.wander) * sp)) m.wander = rnd(0, Math.PI * 2);
        m.face = m.wander; moving = true;
      }
      break;
    }
    case 'hunt': {
      if (P.dead) { m.state = 'idle'; break; }
      const see = los(m.x, m.z, P.x, P.z);
      const inSafe = G.safeGrid[Math.floor(P.z) * MAP_W + Math.floor(P.x)];
      if (see) m.lostT = 0; else m.lostT += dt;
      if (m.lostT > 14 || (inSafe && d > 3)) { if (m.lostT > 14 || Math.random() < dt * 0.3) { m.state = 'idle'; m.stT = 0; } }
      // 攻撃
      if (def.boss) { if (bossAI(m, dt, d, see)) { animSt = m.anim || 'walk'; animP = m.animP || 0; moving = m.animMoving; break; } }
      else if (d < reach && m.cd <= 0 && see) { m.state = 'attack'; m.stT = 0; m.atkDur = def.grab ? 0.55 : def.fly ? 0.35 : 0.4; break; }
      else if (def.lunge && see && d < 3.6 && d > 1.2 && m.cd <= 0) { m.state = 'lunge'; m.stT = 0; m.ld = { x: (P.x - m.x) / d, z: (P.z - m.z) / d }; SFX.play('dog'); break; }
      else if (def.leap && see && d < 6.5 && d > 2.2 && m.cd <= 0 && Math.random() < dt * 1.5) { m.state = 'leapWind'; m.stT = 0; SFX.play('screech'); break; }
      // 追う
      let dir = null;
      if (see || d < 1.5 || def.fly) dir = { x: (P.x - m.x) / (d || 1), z: (P.z - m.z) / (d || 1) };
      else dir = flowDir(m);
      if (dir && d > reach * 0.8) {
        let sp = def.chase;
        if (def.fly) { const w = Math.sin(m.animT * 3) * 0.6; const ox = dir.x, oz = dir.z; dir = { x: ox * Math.cos(w) - oz * Math.sin(w), z: ox * Math.sin(w) + oz * Math.cos(w) }; }
        moveEnt(m, dir.x * sp * dt, dir.z * sp * dt);
        m.face = Math.atan2(dir.x, dir.z); moving = true;
      } else m.face = Math.atan2(P.x - m.x, P.z - m.z);
      animSt = moving ? (def.chase > 2 ? 'run' : 'walk') : 'idle';
      break;
    }
    case 'attack': {
      m.stT += dt;
      m.face = Math.atan2(P.x - m.x, P.z - m.z);
      animSt = 'attack'; animP = m.stT / (m.atkDur + 0.3);
      if (m.stT >= m.atkDur && !m.struck) {
        m.struck = true;
        if (d < reach + 0.35 && !P.dead) {
          if (def.grab && !P.grab && P.iframes <= 0) startGrab(m);
          else if (!def.grab) hitPlayer(def.bite, m, { kb: 0.3, iframes: 0.6 });
        }
      }
      if (m.stT >= m.atkDur + 0.3) { if (m.state === 'attack') m.state = 'hunt'; m.struck = false; m.cd = def.fly ? 1.2 : 1.0; }
      break;
    }
    case 'grab': {
      animSt = 'attack'; animP = 0.5;
      // 相手の正面にくっつく
      const want = { x: P.x - Math.sin(m.face) * (m.r + P.r + 0.05), z: P.z - Math.cos(m.face) * (m.r + P.r + 0.05) };
      m.x += (want.x - m.x) * Math.min(1, dt * 10); m.z += (want.z - m.z) * Math.min(1, dt * 10);
      if (!P.grab || P.grab.m !== m) m.state = 'hunt';
      break;
    }
    case 'lunge': {
      m.stT += dt;
      animSt = 'attack'; animP = Math.min(1, m.stT / 0.45);
      if (m.stT < 0.15) break;   // ためる
      moveEnt(m, m.ld.x * 7 * dt, m.ld.z * 7 * dt);
      m.face = Math.atan2(m.ld.x, m.ld.z);
      if (!m.struck && d < reach + 0.2) { m.struck = true; hitPlayer(def.bite, m, { kb: 0.5, iframes: 0.6 }); }
      if (m.stT > 0.5) { m.state = 'hunt'; m.cd = 1.4; m.struck = false; }
      break;
    }
    case 'leapWind': {
      m.stT += dt; animSt = 'attack'; animP = 0.2;
      m.face = Math.atan2(P.x - m.x, P.z - m.z);
      if (m.stT > 0.45) { m.state = 'leap'; m.stT = 0; m.ld = { x: Math.sin(m.face), z: Math.cos(m.face) }; }
      break;
    }
    case 'leap': {
      m.stT += dt; animSt = 'attack'; animP = 0.6;
      const hit = moveEnt(m, m.ld.x * 10 * dt, m.ld.z * 10 * dt);
      mesh.position.y = Math.sin(Math.min(1, m.stT / 0.45) * Math.PI) * 0.8;
      if (!m.struck && d < reach + 0.3) { m.struck = true; hitPlayer(26, m, { kb: 1.0, iframes: 0.8 }); }
      if (m.stT > 0.45 || hit) { m.state = 'hunt'; m.cd = 2.0; m.struck = false; mesh.position.y = 0; m.stagger = 0.4; }
      break;
    }
    case 'down': {
      // 倒れている → 起き上がる
      m.down -= dt;
      const k = m.down > 0.5 ? Math.min(1, (m.stT += dt) * 4) : Math.max(0, m.down / 0.5);
      mesh.rotation.x = -k * Math.PI / 2 * 0.9;
      mesh.position.set(m.x, 0.05, m.z);
      if (m.down <= 0) { m.state = 'hunt'; mesh.rotation.x = 0; m.cd = 0.8; }
      if (mesh.userData.kind === 'model') R.animate(mesh, 'idle', m.animT, 0);
      else R.animate(mesh, 'idle', m.animT, 0);
      mesh.rotation.y = m.face;
      return;
    }
  }
  finishMon(m, dt, animSt, animP, moving);
}
function finishMon(m, dt, animSt, animP, moving) {
  const mesh = m.mesh;
  mesh.position.x = m.x; mesh.position.z = m.z;
  if (m.state !== 'leap') mesh.position.y = 0;
  let df = angDiff(m.face, mesh.rotation.y);
  mesh.rotation.y += df * Math.min(1, dt * (m.def.boss ? 4 : 8));
  if (mesh.visible) R.animate(mesh, animSt, m.animT, animP);
}

// ボス: 歩く / 薙ぎ払い / 突進 / たたきつけ / 酸を吐く
function bossAI(m, dt, d, see) {
  const enr = m.hp < m.maxHp * 0.5;
  if (!m.bst) m.bst = { s: 'walk', t: 0 };
  const b = m.bst;
  b.t += dt;
  m.anim = 'walk'; m.animP = 0; m.animMoving = false;
  const toP = { x: (P.x - m.x) / (d || 1), z: (P.z - m.z) / (d || 1) };
  if (enr && !m.enraged) { m.enraged = true; SFX.play('roar'); UI.msg('実験体の体がふくれあがった……!', 'warn'); shake(0.5); }
  switch (b.s) {
    case 'walk': {
      m.face = Math.atan2(toP.x, toP.z);
      let dir = see ? toP : flowDir(m) || toP;
      if (d > 1.6) { moveEnt(m, dir.x * m.def.chase * (enr ? 1.35 : 1) * dt, dir.z * m.def.chase * (enr ? 1.35 : 1) * dt); m.animMoving = true; }
      m.anim = 'walk';
      if (m.cd <= 0 && see) {
        if (d < 2.4) { b.s = 'swipe'; b.t = 0; }
        else if (d > 5 && Math.random() < 0.5) { b.s = 'chargeWind'; b.t = 0; SFX.play('roar'); }
        else if (Math.random() < 0.45) { b.s = 'slamWind'; b.t = 0; b.ring = R.fxRing(m.x, m.z, 0xff3010, 3.2); G.fx.push({ mesh: b.ring, t: 0, dur: 1.0 }); }
        else { b.s = 'spit'; b.t = 0; }
      }
      break;
    }
    case 'swipe': {
      m.anim = 'attack'; m.animP = Math.min(1, b.t / 0.9);
      m.face = Math.atan2(toP.x, toP.z);
      if (b.t > 0.55 && !b.hit) { b.hit = true; if (d < 3.0) hitPlayer(enr ? 40 : 32, m, { kb: 1.6, iframes: 1.0 }); SFX.play('slam'); }
      if (b.t > 0.95) { b.hit = false; m.cd = enr ? 0.7 : 1.2; bossAfterAttack(m, b, d); }
      break;
    }
    case 'chargeWind': {
      m.anim = 'attack'; m.animP = 0.2; m.face = Math.atan2(toP.x, toP.z);
      if (b.t > (enr ? 0.6 : 0.85)) { b.s = 'charge'; b.t = 0; b.dir = toP; }
      break;
    }
    case 'charge': {
      m.anim = 'walk'; m.animMoving = true; m.face = Math.atan2(b.dir.x, b.dir.z);
      const hit = moveEnt(m, b.dir.x * 9 * dt, b.dir.z * 9 * dt);
      shake(0.08);
      if (!b.hit && d < 1.9) { b.hit = true; hitPlayer(42, m, { kb: 2.2, iframes: 1.0 }); }
      if (hit || b.t > 1.0) {
        b.s = 'stun'; b.t = 0; b.hit = false;
        if (hit) { SFX.play('slam'); shake(0.5); UI.msg('壁に激突した! 今がチャンスだ!', 'item'); }
      }
      break;
    }
    case 'stun': {
      m.anim = 'idle';
      if (b.t > (enr ? 1.2 : 1.8)) { m.cd = 0.6; bossAfterAttack(m, b, d); }
      break;
    }
    case 'slamWind': {
      m.anim = 'attack'; m.animP = Math.min(0.5, b.t / 2);
      if (b.ring) { b.ring.position.set(m.x, 0.08, m.z); b.ring.material.opacity = 0.4 + Math.sin(b.t * 20) * 0.3; }
      if (b.t > 1.0) {
        SFX.play('slam'); shake(0.6);
        if (d < 3.4) hitPlayer(enr ? 34 : 28, m, { kb: 1.8, iframes: 1.0 });
        sparksAt(m.x, 0.2, m.z, 0x806060, 14);
        m.cd = enr ? 0.8 : 1.4; bossAfterAttack(m, b, d);
      }
      break;
    }
    case 'rampage': {
      // 機材のところへ歩いていく(プレイヤーは無視。目の前をふさがれたときだけ払いのける)
      const p = b.target;
      if (!p || p.broken) { bossAfterAttack(m, b, d); break; }
      const dx = p.cx - m.x, dz = p.cz - m.z, pd = Math.hypot(dx, dz) || 1;
      m.face = Math.atan2(dx, dz);
      if (d < 1.5 && m.cd <= 0) { b.s = 'swipe'; b.t = 0; break; }
      const reach = 1.0 + Math.max(p.sx || 1, p.sy || 1) / 2;
      if (pd < reach || b.t > 4.5) { b.s = 'smashWind'; b.t = 0; break; }
      moveEnt(m, dx / pd * m.def.chase * 1.2 * dt, dz / pd * m.def.chase * 1.2 * dt);
      m.anim = 'walk'; m.animMoving = true;
      break;
    }
    case 'smashWind': {
      // ふりかぶって、機材をたたき壊す
      const p = b.target;
      if (p) m.face = Math.atan2(p.cx - m.x, p.cz - m.z);
      m.anim = 'attack'; m.animP = Math.min(1, b.t / 1.0);
      if (b.t > 0.7) { if (p && !p.broken) smashProp(p, m); b.s = 'taunt'; b.t = 0; b.roared = false; }
      break;
    }
    case 'taunt': {
      // 雄たけび(このあいだは攻撃してこない)
      m.anim = 'idle';
      if (!b.roared && b.t > 0.2) { b.roared = true; SFX.play('roar'); }
      if (b.t > (enr ? 1.0 : 1.5)) { b.s = 'walk'; m.cd = 0.5; }
      break;
    }
    case 'spit': {
      m.anim = 'attack'; m.animP = Math.min(1, b.t / 0.6); m.face = Math.atan2(toP.x, toP.z);
      if (b.t > 0.5 && !b.hit) {
        b.hit = true;
        const n = enr ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const a = Math.atan2(toP.x, toP.z) + (i - (n - 1) / 2) * 0.28;
          const ball = R.fxBall(0x80ff30, 0.22);
          ball.position.set(m.x, 1.6, m.z);
          G.projs.push({ mesh: ball, x: m.x, z: m.z, vx: Math.sin(a) * 7, vz: Math.cos(a) * 7, dmg: 18, life: 3, r: 0.35 });
        }
        SFX.play('screech');
      }
      if (b.t > 0.9) { b.hit = false; m.cd = 1.0; bossAfterAttack(m, b, d); }
      break;
    }
  }
  return true;
}
// 攻撃のあと: 壊せる機材が残っていればそこへ向かう。なければ雄たけびだけ(どちらも反撃のチャンス)
function bossAfterAttack(m, b, d) {
  b.t = 0; b.hit = false;
  const room = roomAt(m.x, m.z);
  const left = G.props.filter(p => p.breakable && !p.broken && roomAt(p.cx, p.cz) === room);
  if (!left.length) { b.s = 'taunt'; b.roared = false; return; }
  // ボスに近く、プレイヤーからは少し離れた物を選ぶ
  const score = p => Math.hypot(p.cx - m.x, p.cz - m.z) - Math.min(4, Math.hypot(p.cx - P.x, p.cz - P.z)) * 0.6;
  left.sort((a, c) => score(a) - score(c));
  b.target = left[0];
  b.s = 'rampage';
  if (!G.flags.rampageHint) { G.flags.rampageHint = true; UI.msg('ベヒモスが機材に向かって暴れ出した! 今がチャンスだ!', 'item'); }
}
// 機材が壊れる: がれきに替えて、そのマスは歩けるようにする
function smashProp(p, m) {
  p.broken = true;
  R.removeObj(p.mesh);
  const spill = p.kind === 'tank' ? 0x40c060 : p.kind === 'barrel' ? 0x8a7a20 : null;
  p.mesh = p.kind === 'tank' ? R.makeObject({ kind: 'tank', broken: 1 }) : R.makeObject({ kind: 'debris', col: p.kind === 'desk' ? 0x8a9098 : p.kind === 'crate' ? 0x6a5030 : 0x8a6a20, spill, spark: p.kind === 'desk' });
  p.mesh.position.set(p.cx, 0, p.cz);
  R.addToLevel(p.mesh);
  if (p.kind !== 'tank') for (let y = p.y; y < p.y + (p.sy || 1); y++) for (let x = p.x; x < p.x + (p.sx || 1); x++) gset(G.map, x, y, T_FLOOR);
  SFX.play('slam'); SFX.play(p.kind === 'tank' || p.kind === 'desk' ? 'glass' : 'break');
  shake(0.45);
  sparksAt(p.cx, 0.8, p.cz, p.kind === 'desk' ? 0x80c0ff : p.kind === 'tank' ? 0x60ff90 : 0xa08060, 16);
  if (Math.hypot(P.x - p.cx, P.z - p.cz) < 1.6) hitPlayer(15, { x: p.cx, z: p.cz }, { kb: 1.2, iframes: 0.6 });   // 破片に巻き込まれる
}
function separate() {
  const ms = G.mons;
  for (let i = 0; i < ms.length; i++) {
    const a = ms[i]; if (a.dead || a.state === 'grab') continue;
    for (let j = i + 1; j < ms.length; j++) {
      const b = ms[j]; if (b.dead || b.state === 'grab') continue;
      const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = (rr - d) / 2;
      moveEnt(a, -dx / d * push, -dz / d * push); moveEnt(b, dx / d * push, dz / d * push);
    }
    // プレイヤーと重ならない
    if (!a.def.fly && !P.dead) {
      const dx = P.x - a.x, dz = P.z - a.z, rr = a.r + P.r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), push = rr - d; if (P.act && P.act.type === 'roll') moveEnt(a, -dx / d * push, -dz / d * push); else { moveEnt(P, dx / d * push * 0.5, dz / d * push * 0.5); moveEnt(a, -dx / d * push * 0.5, -dz / d * push * 0.5); } }
    }
  }
}
function updateDoors(dt) {
  for (const d of G.doors) {
    let near = false;
    if (!d.locked) {
      if (Math.hypot(P.x - d.cx, P.z - d.cz) < 1.5 + (d.w - 1) * 0.5) near = true;
      else for (const m of G.mons) if (!m.dead && Math.abs(m.x - d.cx) < 1.6 && Math.abs(m.z - d.cz) < 1.6) { near = true; break; }
    }
    if (d.gate) near = !d.locked;
    if (near) d.near = 1.0; else d.near -= dt;
    const want = d.near > 0 ? 1 : 0;
    if (want && d.open < 0.05 && !d.gate && Math.hypot(P.x - d.cx, P.z - d.cz) < 8) SFX.play('door');
    d.open += (want - d.open) * Math.min(1, dt * (d.gate ? 0.8 : 7));
    const ud = d.mesh.userData;
    if (ud.gate) ud.panel.position.y = d.open * 1.85;
    else ud.panel.rotation.y = -d.open * 1.45;
  }
}
function updateProjs(dt) {
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i];
    p.life -= dt;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.mesh.position.set(p.x, 1.2, p.z);
    let done = p.life <= 0 || gget(G.map, Math.floor(p.x), Math.floor(p.z)) === T_WALL;
    if (!done && Math.hypot(P.x - p.x, P.z - p.z) < p.r + P.r) { hitPlayer(p.dmg, p, { kb: 0.4, iframes: 0.6 }); done = true; }
    if (done) {
      sparksAt(p.x, 1.0, p.z, 0x80ff30, 6);
      const b = R.fxDisc(p.x, p.z, 0x60c020, 0.5, 0.5); G.fx.push({ mesh: b, t: 0, dur: 2.5, fade: true });
      R.removeObj(p.mesh); G.projs.splice(i, 1);
    }
  }
}
function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i];
    f.t += dt;
    if (f.grav) { f.vy -= 12 * dt; f.mesh.position.x += f.vx * dt; f.mesh.position.y = Math.max(0.02, f.mesh.position.y + f.vy * dt); f.mesh.position.z += f.vz * dt; }
    if (f.fade && f.mesh.material) f.mesh.material.opacity = Math.max(0, 0.8 * (1 - f.t / f.dur));
    if (f.t >= f.dur) { R.removeObj(f.mesh); G.fx.splice(i, 1); }
  }
}
function updateProps(dt) {
  const t = G.t;
  for (const p of G.props) {
    const u = p.mesh.userData;
    if (u.pend) u.pend.rotation.z = Math.sin(t * 2.2) * 0.25;
    if (u.flames) u.flames.forEach((f, i) => f.scale.y = 0.1 + Math.sin(t * 13 + i * 2) * 0.03);
    if (u.glow) u.glow.material.opacity = 0.15 + Math.sin(t * 2) * 0.05;
    if (u.fetus) u.fetus.position.y = 1.2 + Math.sin(t * 0.8) * 0.06;
    if (u.screen && Math.random() < 0.02) u.screen.visible = !u.screen.visible || Math.random() < 0.7;
    if (u.glow && p.kind === 'well') u.glow.material.opacity = G.flags.dreamCleared ? 0 : 0.3 + Math.sin(t * 1.7) * 0.2;
    if (u.beacon) u.beacon.material.opacity = G.flags.bossDead ? 0.25 + Math.sin(t * 5) * 0.2 : 0;
  }
  for (const it of G.pickups) {
    const s = it.mesh.userData.sparkle;
    if (s) { const k = (Math.sin(t * 4 + it.cx) + 1) / 2; s.scale.setScalar(0.08 + k * 0.12); s.material.opacity = 0.3 + k * 0.6; }
  }
}

// ============================================================
//  記録
// ============================================================
function saveData() {
  return {
    v: 1, at: Date.now(), diff: G.diff,
    p: { x: P.x, z: P.z, hp: P.hp, weapon: P.weapon, mag: P.mag, inv: P.inv, necro: P.necro || null },
    flags: G.flags, files: G.files, box: G.box, explored: G.explored, stats: G.stats, escapeT: G.escapeT,
    taken: [...G.taken], killed: [...G.killed], room: P.room ? P.room.name : '',
  };
}
function doSave() {
  if (!hasItem('ink')) { UI.msg('インクリボンがない。', 'warn'); return false; }
  invTake('ink', 1);
  G.stats.saves++;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData())); }
  catch (e) { UI.msg('記録に失敗しました。', 'warn'); return false; }
  SFX.play('type');
  UI.msg('記録した。', 'item');
  return true;
}
function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function newGame(diff) {
  G.diff = diff || 'normal';
  startWorld(null);
  G.flags.intro = true;
  setTimeout(() => UI.readFile('intro'), 400);
  if (!G.files.includes('intro')) G.files.push('intro');
}
function continueGame() {
  const s = loadSave();
  if (!s) { newGame(); return; }
  startWorld(s);
}
function toTitle() {
  G.state = 'title';
  BGM.play(null);
  UI.showTitle();
}

// ============================================================
//  ループ
// ============================================================
let lastT = 0;
G.errLog = [];
function logError(where, e) {
  const msg = where + ': ' + (e && e.message || e);
  const hit = G.errLog.find(x => x.msg === msg);
  if (hit) { hit.n++; return; }
  G.errLog.push({ msg, n: 1, stack: String(e && e.stack || '').split('\n').slice(0, 4).join(' | ') });
  console.error('[game]', msg, e);
}
function frame(ts) {
  requestAnimationFrame(frame);
  const t = ts / 1000;
  const dt = Math.min(0.05, t - lastT || 0.016);
  lastT = t;
  try { if (G.state === 'ending' && G.ending) updateEnding(dt); else if (G.state === 'play' && !UI.paused()) update(dt); else if (G.state === 'dead') { updatePlayer(dt); for (const m of G.mons) updateMon(m, dt); updateFx(dt); } } catch (e) { logError('update', e); }
  if (G.state !== 'play' && G.droneOn !== false) { G.droneOn = false; SFX.setDrone(0); } else if (G.state === 'play') G.droneOn = true;
  try { UI.frame(dt); } catch (e) { logError('ui', e); }
  try { R.render(G.t, dt); } catch (e) { logError('render', e); }
}
window.addEventListener('error', e => logError('window', e.error || e.message));
window.addEventListener('load', () => {
  const cv = document.getElementById('gl');
  R.init(cv);
  buildMap();
  UI.init();
  cv.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', e => { G.mouse.x = e.clientX; G.mouse.y = e.clientY; });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); if (G.state === 'play' && !UI.paused()) { if (e.ctrlKey) R.zoom(e.deltaY > 0 ? 1 : -1); else cycleWeapon(e.deltaY > 0 ? 1 : -1); } }, { passive: false });
  window.addEventListener('blur', () => { G.mouse.l = G.mouse.r = false; G.keys = {}; });
  applyDarkMusic();
  // タイトルの背景: ホールを薄暗く見せる
  P = newPlayer();
  G.doorGrid = new Array(MAP_W * MAP_H).fill(null);
  R.buildLevel({ map: G.map, floorAt: floorColor, wallAt: wallInfo, liq: 0x10241c, liqE: 0x020806 });
  for (const p0 of PROPS) { const p = Object.assign({}, p0); const mesh = R.makeObject(p); mesh.position.set(p.x + (p.sx || 1) / 2, 0, p.y + (p.sy || 1) / 2); R.addToLevel(mesh); }
  R.setAmbience(ZONES.mansion);
  R.setCamera(27, 41);
  R.setFlashlight(27.5, 47, 0, -1, true, 0.8);
  requestAnimationFrame(frame);
  // 夢から戻ってきたか(dream.html → index.html?wake=1)
  const wakeRes = loadJSON('dbonz_dream_result'), wakeHand = loadJSON(HAND_KEY);
  const waking = /[?&]wake=1/.test(location.search) && wakeRes && wakeHand;
  if (/[?&]wake=1/.test(location.search)) history.replaceState(null, '', location.pathname);
  UI.setLoading(true);
  setTimeout(() => R.loadPlayerModel(ok => {
    if (!ok) console.warn('player model not loaded; using fallback');
    UI.setLoading(false);
    if (waking) doWake(wakeRes, wakeHand);
  }), 30);
  if (waking) UI.fade('#ffffff', '……目が覚めていく……');
  UI.showTitle();
});
