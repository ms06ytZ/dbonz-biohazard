'use strict';
// ============================================================
//  ゲーム本体: 状態・移動・戦闘・敵の動き・技・ドロップ・階層・セーブ
// ============================================================
const SAVE_KEY = 'nezumi_arpg_save_v1';
const BAG_MAX = 40, STASH_MAX = 60;
const TOWN_THEME = { floor: 0x5a5a60, wall: 0x9a9488, light: 0xffe0b0, amb: 0x707488, liq: 0x3a4a30, liqE: 0x101808, liqName: 'どぶ川' };

const G = {
  state: 'title', t: 0, level: null, cache: {}, P: null,
  mouse: { x: 0, y: 0, l: false, r: false, gx: 0, gz: 0 }, keyHeld: {},
  hover: { mon: null, obj: null, drop: null },
  fx: [], hazards: [], projs: [], flow: null, flowTile: -1,
  portal: null, vendorStock: null, lastTarget: null, lastTargetT: 0,
  msgT: {},
};
let P = null;

// ---------- 小道具 ----------
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const dist = (a, b) => Math.sqrt(dist2(a, b));
function tileAt(x, z) { const m = G.level.map; return gget(m, Math.floor(x), Math.floor(z)); }
function walkable(x, z) { return tileAt(x, z) === T_FLOOR; }
function walkableCircle(x, z, r) {
  if (!walkable(x, z)) return false;
  const k = r * 0.72;
  return walkable(x + r, z) && walkable(x - r, z) && walkable(x, z + r) && walkable(x, z - r) &&
    walkable(x + k, z + k) && walkable(x - k, z + k) && walkable(x + k, z - k) && walkable(x - k, z - k);
}
function los(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.3);
  for (let i = 1; i < n; i++) { const t = i / n; if (tileAt(ax + (bx - ax) * t, az + (bz - az) * t) === T_WALL) return false; }
  return true;
}
function canWalkLine(ax, az, bx, bz, r) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.25);
  for (let i = 1; i <= n; i++) { const t = i / n; if (!walkableCircle(ax + (bx - ax) * t, az + (bz - az) * t, r)) return false; }
  return true;
}
function findFree(x, z, r, minD) {
  r = r || 0.4; minD = minD || 0;
  for (let rad = minD; rad < 12; rad += 0.5) {
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2 + rad;
      const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
      if (walkableCircle(px, pz, r)) return { x: px, z: pz };
    }
  }
  return { x, z };
}
// 当たり判定つき移動(軸ごと)
function moveEnt(e, dx, dz, solidMons) {
  let moved = false;
  const tryPos = (nx, nz) => {
    if (!walkableCircle(nx, nz, e.r)) return false;
    if (solidMons) for (const m of G.level.mons) {
      if (m.dead || m === e) continue;
      const rr = (m.r + e.r) * 0.75;
      const d2n = (m.x - nx) ** 2 + (m.z - nz) ** 2;
      if (d2n < rr * rr && d2n < (m.x - e.x) ** 2 + (m.z - e.z) ** 2) return false;
    }
    return true;
  };
  if (dx && tryPos(e.x + dx, e.z)) { e.x += dx; moved = true; }
  if (dz && tryPos(e.x, e.z + dz)) { e.z += dz; moved = true; }
  return moved;
}

// ---------- 経路探索(A*、8方向) ----------
function findPath(sx, sz, tx, tz) {
  const m = G.level.map, W = m.w;
  let gx = Math.floor(tx), gy = Math.floor(tz);
  if (gget(m, gx, gy) !== T_FLOOR) {
    const f = findFree(tx, tz, 0.3); gx = Math.floor(f.x); gy = Math.floor(f.z);
  }
  const s = Math.floor(sx) + Math.floor(sz) * W, goal = gx + gy * W;
  if (s === goal) return [{ x: tx, z: tz }];
  const gS = new Map([[s, 0]]), from = new Map(), closed = new Set();
  const h = (i) => { const dx = Math.abs(i % W - gx), dy = Math.abs(((i / W) | 0) - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const open = [[h(s), s]];
  const push = (it) => { open.push(it); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break;[open[p], open[i]] = [open[i], open[p]]; i = p; } };
  const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (; ;) { const l = i * 2 + 1, r = l + 1; let mi = i; if (l < open.length && open[l][0] < open[mi][0]) mi = l; if (r < open.length && open[r][0] < open[mi][0]) mi = r; if (mi === i) break;[open[mi], open[i]] = [open[i], open[mi]]; i = mi; } } return top; };
  let iter = 0, found = false;
  while (open.length && iter++ < 8000) {
    const [, c] = pop();
    if (c === goal) { found = true; break; }
    if (closed.has(c)) continue;
    closed.add(c);
    const cx = c % W, cy = (c / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (gget(m, nx, ny) !== T_FLOOR) continue;
      if (dx && dy && (gget(m, cx + dx, cy) !== T_FLOOR || gget(m, cx, cy + dy) !== T_FLOOR)) continue;
      const n = nx + ny * W, g = gS.get(c) + (dx && dy ? 1.414 : 1);
      if (g < (gS.has(n) ? gS.get(n) : 1e9)) { gS.set(n, g); from.set(n, c); push([g + h(n), n]); }
    }
  }
  if (!found) return null;
  const pts = [];
  for (let c = goal; c !== s; c = from.get(c)) pts.push({ x: c % W + 0.5, z: ((c / W) | 0) + 0.5 });
  pts.reverse();
  if (gget(m, Math.floor(tx), Math.floor(tz)) === T_FLOOR) pts[pts.length - 1] = { x: tx, z: tz };
  // 見通せる所は飛ばす
  const out = [];
  let cur = { x: sx, z: sz }, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !canWalkLine(cur.x, cur.z, pts[j].x, pts[j].z, 0.3)) j--;
    out.push(pts[j]); cur = pts[j]; i = j + 1;
  }
  return out;
}

// 敵が自分へ向かうための距離地図
function updateFlow() {
  const m = G.level.map, W = m.w;
  const t = Math.floor(P.x) + Math.floor(P.z) * W;
  if (t === G.flowTile && G.flow) return;
  G.flowTile = t;
  const d = G.flow && G.flow.length === m.t.length ? G.flow.fill(-1) : new Int16Array(m.t.length).fill(-1);
  const q = [t]; d[t] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i]; if (d[c] > 40) continue;
    const x = c % W, y = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = (x + dx) + (y + dy) * W;
      if (gget(m, x + dx, y + dy) === T_FLOOR && d[n] < 0) { d[n] = d[c] + 1; q.push(n); }
    }
  }
  G.flow = d;
}
function flowStep(e) {
  const m = G.level.map, W = m.w, x = Math.floor(e.x), y = Math.floor(e.z);
  const cur = G.flow[x + y * W];
  if (cur < 0) return null;
  let best = null, bd = cur;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    if (gget(m, x + dx, y + dy) !== T_FLOOR) continue;
    if (dx && dy && (gget(m, x + dx, y) !== T_FLOOR || gget(m, x, y + dy) !== T_FLOOR)) continue;
    const v = G.flow[(x + dx) + (y + dy) * W];
    if (v >= 0 && v < bd) { bd = v; best = { x: x + dx + 0.5, z: y + dy + 0.5 }; }
  }
  return best;
}

// ============================================================
//  プレイヤー
// ============================================================
function newPlayer(cls) {
  const C = CLASSES[cls || 'sword'];
  const p = Object.assign({
    cls: C.id, name: C.n, level: 1, xp: 0, statPts: 0, skillPts: 0,
    skills: Object.assign({}, C.skills), hot: Object.assign({}, C.hot),
    gold: 80, potH: 4, potM: 3, potB: 1, scrolls: 3, eq: {}, bag: [], stash: [],
    wp: { 0: true }, cleared: {}, maxHell: 0, kills: 0, deaths: 0, fairies: C.mount ? [C.mount] : [], fairyActive: [], mount: C.mount || null,
  }, C.stats);
  for (const k in C.gear) p.eq[k] = genItem(1, { base: C.gear[k], rarity: 0 });
  return p;
}
const CLS = () => CLASSES[(P && P.cls) || 'sword'];
const isNecro = () => false;   // 昔の職業(ネクロマンサー)の名残
const isRider = () => !!P && P.cls === 'rider';
const isTrap = () => !!P && P.cls === 'trap';
function fairyCap() { return CLS().fairyMax; }
function initRuntime() {
  Object.assign(P, { x: 0, z: 0, r: 0.35, dir: { x: 0, z: 1 }, act: null, order: null, path: null, pathT: 0, repeat: null,
    buffs: P.buffs || [], healQ: 0, manaQ: 0, potCd: 0, invuln: 0, slowT: 0, poison: null, dead: false, flash: 0, walking: false, animT: 0, mesh: null });
  calcStats();
  if (P.hp == null || P.hp <= 0) P.hp = P.s.maxHp;
  if (P.mp == null) P.mp = P.s.maxMp;
}
function skLv(id) { const b = P.skills[id] || 0; return b ? b + (P.s ? P.s.skillAll : 0) : 0; }

function calcStats() {
  const sum = {};
  const add = (k, v) => { sum[k] = (sum[k] || 0) + v; };
  let armorDef = 0;
  for (const k of EQUIP_SLOTS) {
    const it = P.eq[k]; if (!it) continue;
    const b = BASES[it.base];
    for (const a in it.aff) {
      if (b.slot === 'weapon' && (a === 'dmgPct' || a === 'dmgMin' || a === 'dmgMax')) continue;
      if (it.baseDef != null && (a === 'defPct' || a === 'def')) continue;
      add(a, it.aff[a]);
    }
    armorDef += itemDef(it);
  }
  for (const bf of P.buffs) for (const a in bf.eff) add(a, bf.eff[a]);
  // 仲間の常時効果
  for (const id of P.fairyActive || []) {
    if (P.fairyDown && P.fairyDown[id]) continue;
    const f = FAIRY[id];
    if (f.role === 'speed') { add('frw', 15); add('ias', 15); add('arPctB', 25); }
    if (f.role === 'earth') { add('defPctB', 40); add('lifePctB', 15); }
    if (f.role === 'mana') { add('mpRegenPct', 100); add('crit', 5); }
  }
  const all = sum.allAttr || 0;
  const s = {};
  s.skillAll = sum.skillAll || 0;
  P.s = s; // skLv が使う
  s.str = P.str + (sum.str || 0) + all; s.dex = P.dex + (sum.dex || 0) + all;
  s.vit = P.vit + (sum.vit || 0) + all; s.ene = P.ene + (sum.ene || 0) + all;
  let defPct = 0, lifePct = 0, resAll = (sum.resAll || 0), arPct = 0, dmgPct = (sum.dmgPct || 0), crit = (sum.crit || 0);
  const rs = skLv('resolve'); if (rs) { defPct += 15 + 5 * rs; lifePct += 4 + 2 * rs; resAll += 2 * rs; }
  const ms = skLv('mastery'); if (ms) { arPct += 20 + 8 * ms; dmgPct += 10 + 6 * ms; crit += 2 + ms; }
  let frwB = 0, trapPct = sum.trapPct || 0;
  const rd = skLv('riding'); if (rd) { frwB += 5 + 2 * rd; lifePct += 4 + 2 * rd; defPct += 10 + 5 * rd; }
  const lm = skLv('lmastery'); if (lm) { arPct += 20 + 8 * lm; dmgPct += 10 + 6 * lm; crit += 2 + lm; }
  const tm = skLv('tmastery'); if (tm) { trapPct += 15 + 10 * tm; lifePct += 3 + 2 * tm; sum.mpRegenPct = (sum.mpRegenPct || 0) + 10 * tm; }
  const wc = P.buffs.find(b => b.id === 'warcry');
  if (wc) { defPct += 30 + 8 * wc.lv; dmgPct += 10 + 4 * wc.lv; }
  defPct += sum.defPctB || 0; lifePct += sum.lifePctB || 0; arPct += sum.arPctB || 0;
  const C = CLS();
  s.maxHp = Math.round((20 + s.vit * C.life + P.level * C.lvLife + (sum.life || 0)) * (1 + lifePct / 100));
  s.maxMp = Math.round(10 + s.ene * C.mana + P.level * C.lvMana + (sum.mana || 0));
  // しもべの強さ(死霊術の極意 + 装備の「しもべ強化」)
  const nm = skLv('nmastery');
  s.minionHp = (nm ? 20 + 8 * nm : 0) + (sum.minionPct || 0);
  s.minionDmg = (nm ? 15 + 7 * nm : 0) + (sum.minionPct || 0);
  const w = P.eq.weapon;
  const wb = w ? BASES[w.base] : null;
  const bd = w ? itemDmg(w) : [1, 3];
  const fine = wb && (wb.wt === 'sword' || wb.wt === 'lance');   // 剣とランスは敏捷も効く
  const strK = fine ? 0.75 : 1, dexK = fine ? 0.5 : 0;
  const mul = 1 + (s.str * strK + s.dex * dexK) / 100 + dmgPct / 100;
  s.dmg = [Math.max(1, Math.floor((bd[0] + (sum.dmgMin || 0)) * mul)), Math.max(1, Math.floor((bd[1] + (sum.dmgMax || 0)) * mul))];
  if (s.dmg[1] < s.dmg[0]) s.dmg[1] = s.dmg[0];
  s.ar = Math.round((s.dex * 5 + P.level * 4 + 10 + (sum.ar || 0)) * (1 + arPct / 100));
  s.def = Math.round((armorDef + s.dex / 4) * (1 + defPct / 100));
  const sh = P.eq.shield;
  s.block = sh ? Math.min(65, BASES[sh.base].blk + (sum.block || 0)) : 0;
  s.res = {
    fire: Math.min(75, resAll + (sum.resF || 0)), cold: Math.min(75, resAll + (sum.resC || 0)),
    light: Math.min(75, resAll + (sum.resL || 0)), poison: Math.min(75, resAll + (sum.resP || 0)),
  };
  s.ias = sum.ias || 0;
  s.swing = (wb ? wb.spd : 0.5) / (1 + s.ias / 100);
  s.frw = (sum.frw || 0) + frwB;
  s.speed = 4.3 * (C.speedMul || 1) * (1 + s.frw / 100);
  s.trapPct = trapPct;
  s.reach = C.reach || 0;
  s.crit = Math.min(75, crit);
  s.elem = { fire: sum.fireDmg || 0, cold: sum.coldDmg || 0, light: sum.lightDmg || 0, poison: sum.poisonDmg || 0 };
  s.ls = sum.ls || 0; s.ms = sum.ms || 0; s.mf = sum.mf || 0; s.gf = sum.gf || 0; s.regen = sum.regen || 0;
  s.thorns = sum.thorns || 0; s.lok = sum.lok || 0; s.mok = sum.mok || 0; s.dr = sum.dr || 0;
  s.demonDmg = sum.demonDmg || 0; s.stun = sum.stunChance || 0; s.xpPct = sum.xpPct || 0; s.mpRegenPct = sum.mpRegenPct || 0;
  s.dmgPct = dmgPct; s.defPct = defPct;
  if (P.hp != null) P.hp = Math.min(P.hp, s.maxHp);
  if (P.mp != null) P.mp = Math.min(P.mp, s.maxMp);
  if (P.mesh) applyGearLook();
}
function reqView() { return { level: P.level, str: P.s.str, dex: P.s.dex }; }

function applyGearLook() {
  const u = P.mesh.userData;
  const w = P.eq.weapon, wb = w ? BASES[w.base] : null;
  for (const k in u.weapons) u.weapons[k].visible = !!wb && wb.wt === k;
  u.wt = wb ? wb.wt : null;
  if (wb) {
    const big = wb.th && wb.wt !== 'staff' ? 1.35 : 1;
    u.weapons[wb.wt].scale.set(big, big, big);
    const col = [0xd8dde8, 0xa8c0ff, 0xffffa0, 0xffc860][w.r];
    if (u.lanceTip) u.lanceTip.material.color.setHex(col);
    if (u.blade) { u.blade.material.color.setHex(col); u.blade.material.emissive.setHex(w.r >= 2 ? 0x302810 : 0x101418); }
  }
  u.shield.visible = !!P.eq.shield;
  if (P.eq.shield) u.shield.material.color.setHex([0x6a5030, 0x405080, 0x807020, 0x906020][P.eq.shield.r]);
  // 読み込んだモデルは自前の髪型・服なので、兜と鎧の色替えは手作りモデルのときだけ
  if (u.helm) u.helm.visible = !!P.eq.helm;
  const a = P.eq.armor;
  if (u.torso) u.torso.material.color.setHex(a ? [0x6a7080, 0x506090, 0x8a7a40, 0x8a5a30][a.r] : 0x6a5040);
}

// ============================================================
//  敵
// ============================================================
function makeMon(key, lvl, tier, x, z, o) {
  o = o || {};
  const def = MONS[key];
  const m = {
    key, def, lvl, tier, x, z, home: { x, z }, r: 0.35 * def.sz * (tier === 2 ? 1.15 : 1), mods: o.mods || [],
    aggro: false, cdT: Math.random(), state: 'idle', stateT: 0, stateDur: 1, slowT: 0, stunT: 0, flash: 0, poison: null,
    dead: false, deadT: 0, abilCd: {}, pack: o.pack, minion: !!o.minion, boss: !!def.boss, mid: !!def.mid, animT: Math.random() * 10, walking: false, mesh: null,
  };
  const tmul = tier === 1 ? 3 : tier === 2 ? 4 : 1;
  m.maxHp = Math.round(12 * def.hp * lvHP(lvl) * tmul * (o.minion ? 1.5 : 1));
  m.hp = m.maxHp;
  let dm = def.dmg * lvDmg(lvl) * (tier === 1 ? 1.4 : tier === 2 ? 1.6 : 1);
  if (m.mods.includes('strong')) dm *= 1.4;
  m.dmg = [2 * dm, 4 * dm];
  m.defense = Math.round((8 + lvl * 7) * (def.dfm || 1) * (m.mods.includes('stone') ? 1.6 : 1));
  m.ar = 15 + lvl * 12;
  m.spd = def.spd * (m.mods.includes('fast') ? 1.4 : 1) * (tier ? 1.05 : 1);
  m.cd = (def.cd || 1.4) * (m.mods.includes('fast') ? 0.7 : 1);
  m.res = Object.assign({ fire: 0, cold: 0, light: 0, poison: 0 }, def.res || {});
  m.physRes = m.mods.includes('stone') ? 0.3 : 0;
  m.xp = 6 * Math.pow(lvl, 1.5) * (def.xp || 1) * (tier === 1 ? 3 : tier === 2 ? 5 : 1) * (def.boss ? def.hp * 0.8 : def.mid ? 12 : 1);
  m.name = o.name || def.n;
  m.height = def.shape === 'fly' ? 1.8 : def.shape === 'bug' || def.shape === 'snake' ? 0.9 : def.shape === 'beast' ? 1.2 : 1.8;
  m.height *= def.sz;
  if (def.shape === 'model') { const s = def.msz || def.sz; m.height = 1.75 * s; m.r = 0.36 * s * (tier === 2 ? 1.12 : 1); }
  return m;
}
function spawnPack(lv, key, cx, cz, count, tier) {
  const def = MONS[key];
  const packId = Math.random();
  const mods = [];
  let name = null;
  if (tier) {
    const n = tier === 2 ? irnd(1, 3) : irnd(1, 2);
    const ks = shuffle(Object.keys(ELITE_MODS));
    for (let i = 0; i < n; i++) mods.push(ks[i]);
    if (tier === 2) name = pick(ELITE_PRE) + pick(ELITE_SUF);
    else name = '猛き' + def.n;
  }
  const out = [];
  const total = tier === 2 ? count : count;
  for (let i = 0; i < total; i++) {
    const p = findFree(cx + rnd(-2, 2), cz + rnd(-2, 2), 0.4 * def.sz);
    let t = tier, nm = name;
    let minion = false;
    if (tier === 2 && i > 0) { t = 0; nm = def.n; minion = true; }
    const m = makeMon(key, lv.mlvl + (tier ? 2 : 0), t, p.x, p.z, { mods: tier ? mods : [], pack: packId, name: nm, minion });
    lv.mons.push(m); out.push(m);
  }
  return out;
}

// ============================================================
//  階層を作る・入る
// ============================================================
function levelKey(h, f) { return h < 0 ? 'town' : h + '_' + f; }
function getLevel(h, f) {
  const k = levelKey(h, f);
  if (!G.cache[k]) G.cache[k] = h < 0 ? createTown() : createDungeon(h, f);
  return G.cache[k];
}
function createTown() {
  const t = genTown();
  const lv = { key: 'town', kind: 'town', h: -1, f: 0, map: t.map, theme: TOWN_THEME, name: '街角', sub: 'にゃんこ横丁', mlvl: 1, mons: [], drops: [], objs: [], explored: new Uint8Array(t.map.w * t.map.h) };
  lv.start = { x: t.start.cx + 0.5, z: t.start.cy + 0.5 };
  for (const n of t.npcs) lv.objs.push({ kind: 'npc', npc: n, x: n.x, z: n.y, name: n.n + '(' + n.role + ')' });
  lv.objs.push({ kind: 'waypoint', x: t.waypoint.x + 0.5, z: t.waypoint.y + 0.5, name: 'ねこの抜け道(ワープ)' });
  lv.objs.push({ kind: 'gate', x: t.gate.x + 0.5, z: t.gate.y + 0.5, name: 'マンホール → ' + HELLS[0].name });
  for (const p of t.props) lv.objs.push({ kind: p.kind, x: p.x, z: p.y, small: p.small, deco: true });
  return lv;
}
function createDungeon(h, f) {
  const hell = HELLS[h];
  const g = genHellFloor(hell, f);
  const lv = {
    key: levelKey(h, f), kind: 'dungeon', h, f, map: g.map, theme: hell.theme, name: hell.name, sub: `第${f + 1}層` + (f === hell.floors - 1 ? '(ボスの間)' : ''),
    mlvl: hell.lv + f * 2, mons: [], drops: [], objs: [], explored: new Uint8Array(g.map.w * g.map.h), bossIntro: false,
  };
  const prevLevel = G.level;
  G.level = lv; // findFree などが使う(最後に戻す)
  const s = g.start;
  lv.start = { x: s.cx + 0.5, z: s.cy + 0.5 };
  lv.objs.push({ kind: 'stairsUp', x: s.cx + 0.5, z: s.cy + 0.5, name: f === 0 ? 'はしご → 街角' : `はしご → 第${f}層` });
  if (f === 0) { const p = findFree(s.cx + 0.5, s.cy + 0.5, 1.0, 2.5); lv.objs.push({ kind: 'waypoint', x: p.x, z: p.z, name: 'ねこの抜け道(ワープ)' }); }
  if (f < hell.floors - 1) {
    lv.objs.push({ kind: 'stairsDown', x: g.end.cx + 0.5, z: g.end.cy + 0.5, name: `下への穴 → 第${f + 2}層` });
    lv.down = { x: g.end.cx + 0.5, z: g.end.cy + 0.5 };
  }
  // 敵の群れ
  const dS = bfs(g.map, s.cx, s.cy);
  for (const r of g.rooms) {
    if (r === s || r.boss) continue;
    const d = dS[r.cx + r.cy * g.map.w];
    if (d >= 0 && d < 9) continue;
    const packs = (r.w * r.h > 80 ? 2 : 1) + (Math.random() < 0.3 ? 1 : 0);
    for (let i = 0; i < packs; i++) {
      const key = pick(hell.mons);
      const roll = Math.random();
      const tier = roll < 0.06 ? 2 : roll < 0.16 ? 1 : 0;
      const n = tier === 1 ? irnd(3, 4) : tier === 2 ? irnd(3, 5) : irnd(2, 5) + (MONS[key].pack || 0);
      spawnPack(lv, key, r.cx + 0.5 + rnd(-r.w / 4, r.w / 4), r.cy + 0.5 + rnd(-r.h / 4, r.h / 4), n, tier);
    }
    // チュー娘(重いモデルなので、まれに少しだけ)
    if (Math.random() < 0.13) {
      const hot = hell.theme.liq >= 0xff0000 || /焦熱/.test(hell.name);
      const key = hot ? 'oni_aka' : Math.random() < 0.5 ? 'oni_aka' : 'oni_ao';
      const tier = Math.random() < 0.12 ? 1 : 0;
      spawnPack(lv, key, r.cx + 0.5 + rnd(-1.5, 1.5), r.cy + 0.5 + rnd(-1.5, 1.5), tier ? 2 : irnd(1, 2), tier);
    }
    // 骨壺・宝箱・祠
    const nj = irnd(0, 3);
    for (let i = 0; i < nj; i++) { const p = findFree(r.x + 1 + Math.random() * (r.w - 2), r.y + 1 + Math.random() * (r.h - 2), 0.4); lv.objs.push({ kind: 'jar', x: p.x, z: p.z, name: 'ポリバケツ' }); }
    if (Math.random() < 0.18) { const p = findFree(r.cx + 0.5, r.cy + 0.5, 0.5, 1.5); lv.objs.push({ kind: 'chest', x: p.x, z: p.z, name: '宝箱' }); }
    if (Math.random() < 0.08) { const p = findFree(r.cx + 0.5, r.cy + 0.5, 0.7, 2); const sk = pick(SHRINES); lv.objs.push({ kind: 'shrine', x: p.x, z: p.z, name: sk.n, shrine: sk.id }); }
  }
  // 中ボスと捕まった仲間
  if (g.bossRoom && f !== hell.floors - 1) {
    const br = g.bossRoom;
    const c = { x: br.cx + 0.5, z: br.cy + 0.5 };
    lv.midRoom = c;
    const fairy = FAIRIES.find(fa => fa.hell === h);
    if (fairy && !(P.fairies || []).includes(fairy.id)) {
      lv.objs.push({ kind: 'cage', x: c.x, z: c.z, name: `檻の中の${fairy.kind}の${fairy.n}`, fairy: fairy.id });
      lv.captive = fairy.id;
    }
    const p = findFree(c.x + 3, c.z + 3, 0.8);
    const mb = makeMon(hell.mid, lv.mlvl + 2, 3, p.x, p.z, { pack: 'mid' });
    lv.mons.push(mb);
    for (let i = 0; i < 2; i++) spawnPack(lv, pick(hell.mons), c.x + rnd(-4, 4), c.z + rnd(-4, 4), 3, 0);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const tp = findFree(c.x + Math.cos(a) * 5, c.z + Math.sin(a) * 5, 0.3); lv.objs.push({ kind: 'torch', x: tp.x, z: tp.z, deco: true }); }
  }
  // ボス
  if (g.bossRoom && f === hell.floors - 1) {
    const br = g.bossRoom;
    lv.bossRoom = { x: br.cx + 0.5, z: br.cy + 0.5 };
    const bl = lv.mlvl + 3;
    hell.boss.forEach((bk, i) => {
      const a = i / hell.boss.length * Math.PI * 2;
      const off = hell.boss.length > 1 ? 3 : 0;
      const p = findFree(br.cx + 0.5 + Math.cos(a) * off, br.cy + 0.5 + Math.sin(a) * off, 0.9);
      const b = makeMon(bk, bl, 3, p.x, p.z, { pack: 'boss' });
      lv.mons.push(b);
    });
    // 玉座の前の護衛
    for (let i = 0; i < 2; i++) spawnPack(lv, pick(hell.mons), br.cx + 0.5 + rnd(-4, 4), br.cy + 0.5 + rnd(-4, 4), 3, 0);
    // 魔将の間の明かり
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const p = findFree(br.cx + 0.5 + Math.cos(a) * 6, br.cy + 0.5 + Math.sin(a) * 6, 0.3); lv.objs.push({ kind: 'torch', x: p.x, z: p.z, deco: true }); }
  }
  G.level = prevLevel;
  return lv;
}
const SHRINES = [
  { id: 'atk', n: '爪とぎの祠', d: '60秒間 攻撃力 +60%', t: 60, eff: { dmgPct: 60 } },
  { id: 'def', n: '毛づくろいの祠', d: '60秒間 防御 +100%', t: 60, eff: { defPctB: 100 } },
  { id: 'speed', n: '猫じゃらしの祠', d: '60秒間 移動・攻撃速度 +30%', t: 60, eff: { frw: 30, ias: 30 } },
  { id: 'xp', n: '招き猫の祠', d: '90秒間 経験値 +50%', t: 90, eff: { xpPct: 50 } },
  { id: 'fortune', n: '小判の祠', d: '90秒間 魔法の品の出現 +100%', t: 90, eff: { mf: 100 } },
  { id: 'well', n: 'きれいな水飲み場', d: '生命とマナが全回復する', t: 0 },
];

function enterLevel(lv, pos) {
  if (G.level && G.level !== lv) for (const d of G.level.drops) if (d.label) { d.label.remove(); d.label = null; }
  G.level = lv;
  R.buildLevel(lv);
  for (const m of lv.mons) { m.mesh = null; if (!m.dead) { m.mesh = R.makeMonster(m.def, m.boss ? 3 : m.tier); R.addToLevel(m.mesh); } m.aggro = false; m.state = 'idle'; }
  lv.mons = lv.mons.filter(m => !m.dead);
  for (const o of lv.objs) { o.mesh = o.kind === 'npc' ? R.makeNpc(o.npc) : R.makeObject(o, lv.theme); R.addToLevel(o.mesh); o.mesh.position.set(o.x, 0, o.z); if (o.kind === 'chest' && o.used) o.mesh.userData.lid.rotation.x = -1.6; if (o.kind === 'npc') o.mesh.rotation.y = 0.8; }
  for (const d of lv.drops) makeDropMesh(d);
  // 帰還の門
  if (lv.kind === 'town' && G.portal) addTownPortal(lv);
  P.mesh = R.makePlayer(); R.addToLevel(P.mesh); applyGearLook();
  const p = findFree(pos.x, pos.z, P.r);
  P.x = p.x; P.z = p.z;
  buildFairies();
  rebuildMinions(); P.act = null; P.order = null; P.path = null; P.repeat = null;
  G.projs.forEach(pr => pr.mesh = null); G.projs = []; G.fx = []; G.hazards = []; G.traps = [];
  G.flow = null; G.flowTile = -1;
  G.lastTarget = null;
  R.setCamera(P.x, P.z);
  BGM.play(lv.kind === 'town' ? 'field' : 'dungeon');
  UI.hideSpeech();
  UI.banner(lv.name, lv.sub);
  if (lv.kind === 'dungeon' && lv.f === 0 && !P.wp[lv.h]) { P.wp[lv.h] = true; UI.msg(`ねこの抜け道が「${lv.name}」につながった`, 'info'); }
  if (lv.kind === 'dungeon') P.maxHell = Math.max(P.maxHell, lv.h);
  if (lv.kind === 'town') { refreshVendor(); saveGame(true); }
  UI.closeLeft(); UI.refresh();
}
function addTownPortal(lv) {
  if (lv.objs.some(o => o.kind === 'portal')) return;
  const o = { kind: 'portal', x: 22.5, z: 21.5, name: '下水道へもどる → ' + G.portal.name, back: true };
  lv.objs.push(o);
  o.mesh = R.makeObject(o); o.mesh.position.set(o.x, 0, o.z); R.addToLevel(o.mesh);
}
function goTown(pos) {
  const t = getLevel(-1, 0);
  enterLevel(t, pos || t.start);
}
function goFloor(h, f, where) {
  const lv = getLevel(h, f);
  const pos = where === 'down' && lv.down ? lv.down : lv.start;
  enterLevel(lv, pos);
}

// ============================================================
//  仲間
// ============================================================
function fairyMax(def) { return { hp: Math.round((25 + P.level * 9) * (def.hp || 1)), mp: 30 + P.level * 2 }; }
function fairyStat(id) {
  P.fstat = P.fstat || {};
  const mx = fairyMax(FAIRY[id]);
  if (!P.fstat[id]) P.fstat[id] = { hp: mx.hp, mp: mx.mp };
  const s = P.fstat[id];
  s.maxHp = mx.hp; s.maxMp = mx.mp;
  s.hp = Math.min(s.hp, mx.hp); s.mp = Math.min(s.mp, mx.mp);
  return s;
}
function buildFairies() {
  (G.fairies || []).forEach(f => R.removeObj(f.mesh));
  P.fairyDown = P.fairyDown || {};
  const ids = (P.fairyActive || []).filter(id => !P.fairyDown[id]);
  G.fairies = ids.map((id, i) => {
    const def = FAIRY[id];
    const mesh = R.makePet(def);
    if (def.big) mesh.scale.setScalar(1.15);
    R.addToLevel(mesh);
    const a = i / ids.length * Math.PI * 2 + 2.4;
    const p = findFree(P.x + Math.cos(a) * 1.4, P.z + Math.sin(a) * 1.4, 0.3);
    return { id, def, st: fairyStat(id), mesh, ang: a, x: p.x, z: p.z, y: 0.55, r: 0.3, cd: 1 + i * 0.4, t: Math.random() * 10, flash: 0, face: 0, stuckT: 0 };
  });
}
// 仲間がダメージを受ける
function hitFairy(f, pkt) {
  if (f.dead) return;
  const total = Math.max(1, Math.round((pkt.phys || 0) + (pkt.fire || 0) * 0.8 + (pkt.cold || 0) * 0.8 + (pkt.light || 0) * 0.8 + (pkt.poison || 0) * 0.5));
  f.st.hp -= total; f.flash = 0.15;
  UI.floater(f.x, f.y + 0.4, f.z, String(total), 'fhurt');
  if (f.st.hp <= 0) fairyDie(f);
}
function fairyDie(f) {
  f.dead = true; f.st.hp = 0;
  P.fairyDown[f.id] = true;
  sparksAt(f.x, f.y, f.z, f.def.col, 14);
  R.removeObj(f.mesh);
  G.fairies = G.fairies.filter(x => x !== f);
  UI.msg(`${f.def.n}はへとへとになって、街角へ帰ってしまった……(長老猫ふくじいに話しかけると元気になる)`, 'warn');
  SFX.play('die');
  calcStats(); UI.refresh();
}
function reviveFairies() {
  let n = 0;
  for (const id of P.fairies || []) {
    if (P.fairyDown && P.fairyDown[id]) { delete P.fairyDown[id]; n++; }
    const s = fairyStat(id); s.hp = s.maxHp; s.mp = s.maxMp;
  }
  if (n) { calcStats(); buildFairies(); }
  return n;
}
// 敵の攻撃の近くにいる仲間
function fairiesNear(x, z, r) { return (G.fairies || []).filter(f => !f.dead && Math.hypot(f.x - x, f.z - z) < r + f.r); }
function setFairyActive(id, on) {
  const a = P.fairyActive;
  if (on && id === P.mount) return;
  if (on && !a.includes(id)) { if (a.length >= fairyCap()) { UI.msg(`連れて行ける仲間は ${fairyCap()} 匹まで`, 'warn'); return; } a.push(id); }
  if (!on) P.fairyActive = a.filter(x => x !== id);
  calcStats(); buildFairies(); UI.refresh();
}
function fairyPower(f) { return (3 + P.level * 2.6) * (f.mult || 1); }
function updateFairies(dt) {
  const lv = G.level, n = G.fairies.length;
  const town = lv.kind === 'town';
  for (let i = 0; i < n; i++) {
    const f = G.fairies[i], def = f.def;
    f.t += dt;
    // 主のまわりの自分の場所へ歩いてついていく(うしろ寄りに並ぶ)
    f.ang += dt * 0.25;
    const back = Math.atan2(-P.dir.z, -P.dir.x);
    const a = back + Math.sin(f.ang + i * 2.1) * 1.3 + (i - (n - 1) / 2) * 0.9;
    const r = 1.5 + Math.sin(f.t * 0.7 + i) * 0.2;
    const tx = P.x + Math.cos(a) * r, tz = P.z + Math.sin(a) * r;
    const dx = tx - f.x, dz = tz - f.z, dd = Math.hypot(dx, dz);
    let moving = false;
    if (dd > 0.25) {
      const v = Math.min(dd, (P.s.speed * 1.25 + dd) * dt);
      moving = moveEnt(f, dx / dd * v, dz / dd * v);
      if (moving) f.face = Math.atan2(dx, dz);
    }
    const dP = Math.hypot(P.x - f.x, P.z - f.z);
    if (dd > 0.6 && !moving) f.stuckT += dt; else f.stuckT = 0;
    if (dP > 7 || f.stuckT > 0.8) { const q = findFree(tx, tz, 0.3); f.x = q.x; f.z = q.z; f.stuckT = 0; }
    if (!moving && dP < 3) { const tgt = lv.mons.find(m => !m.dead && m.aggro && dist(m, f) < 6); f.face = tgt ? Math.atan2(tgt.x - f.x, tgt.z - f.z) : f.face; }
    f.mesh.position.set(f.x, 0, f.z);
    let df = f.face - f.mesh.rotation.y; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    f.mesh.rotation.y += df * Math.min(1, dt * 10);
    R.animPet(f.mesh, f.t, moving ? 1.2 : 0);
    if (f.flash > 0) { f.flash -= dt; R.setEm(f.mesh, 0x802020); } else R.setEm(f.mesh, 0);
    // 自然回復(町ではすぐ全快)
    const st = f.st;
    if (town) { st.hp = st.maxHp; st.mp = st.maxMp; continue; }
    st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.01 * dt);
    st.mp = Math.min(st.maxMp, st.mp + (3 + P.level * 0.1) * dt);
    if (P.dead) continue;
    f.cd -= dt;
    if (f.cd > 0) continue;
    if (def.role === 'atk' || def.role === 'slow') {
      if (st.mp < def.mp) { f.cd = 0.3; continue; }
      // 近い敵を撃つ(足止めは、まだ鈍っていない敵を優先)
      let cand = lv.mons.filter(m => !m.dead && dist(m, P) < 8 && los(f.x, f.z, m.x, m.z));
      if (def.role === 'slow') cand.sort((a, b) => ((a.slowT > 0.5) - (b.slowT > 0.5)) || dist(a, P) - dist(b, P));
      else cand.sort((a, b) => dist(a, P) - dist(b, P));
      const targets = cand.slice(0, def.chain || 1);
      if (!targets.length) { f.cd = 0.2; continue; }
      st.mp -= def.mp;
      for (const m of targets) fairyShoot(f, m);
      f.cd = def.cd;
    } else if (def.role === 'heal') {
      const hurtF = G.fairies.find(o => o.st.hp < o.st.maxHp * 0.5);
      if ((P.hp < P.s.maxHp * 0.75 || hurtF) && st.mp >= def.mp) {
        st.mp -= def.mp;
        const h = Math.round(P.s.maxHp * 0.12 + P.level * 2);
        P.hp = Math.min(P.s.maxHp, P.hp + h);
        UI.floater(P.x, 2.1, P.z, '+' + h, 'heal');
        for (const o of G.fairies) o.st.hp = Math.min(o.st.maxHp, o.st.hp + o.st.maxHp * 0.3);
        G.fx.push({ t: 0, dur: 0.6, mesh: R.fxRing(P.x, P.z, def.col, 0.6), grow: 1.8 });
        sparksAt(P.x, 1.2, P.z, def.col, 8);
        SFX.play('drink');
        f.cd = def.cd;
      } else f.cd = 0.5;
    } else f.cd = 1;
  }
}
function fairyShoot(f, m) {
  const def = f.def;
  const a = Math.atan2(m.z - f.z, m.x - f.x);
  const mesh = R.fxBall(def.col, 0.13);
  const pw = fairyPower(def) * rnd(0.8, 1.2);
  const pkt = { phys: 0, fire: 0, cold: 0, light: 0, poison: 0, crit: false };
  if (def.el === 'water') { pkt.phys = pw; pkt.root = true; } else pkt[def.el] = pw;
  G.projs.push({ x: f.x, z: f.z, vx: Math.cos(a) * 13, vz: Math.sin(a) * 13, life: 0.9, r: 0.35, from: 'p', pierce: new Set(), pkt, fairy: true, mesh, y: f.y, single: true });
}
function sparksAt(x, y, z, col, n) {
  for (let i = 0; i < n; i++) {
    const s = R.fxSpark(col); s.position.set(x + rnd(-0.4, 0.4), y, z + rnd(-0.4, 0.4)); s.material.transparent = true;
    G.fx.push({ t: 0, dur: 0.6, mesh: s, vel: { x: rnd(-0.5, 0.5), y: rnd(1.5, 3), z: rnd(-0.5, 0.5) }, op: 1 });
  }
}
function onMidDeath(m) {
  const lv = G.level;
  BGM.play('dungeon');
  const cage = lv.objs.find(o => o.kind === 'cage' && !o.used);
  if (cage) {
    const fd = FAIRY[cage.fairy];
    UI.banner(`${m.name} を倒した`, `檻の鍵が開いた ― ${fd.kind}の${fd.n} を助けよう`);
    UI.speech(fd.n, fd.animal === 'dog' ? 'え……あのネズミを、やっつけたワン……？' : 'え……あのネズミを、やっつけたニャ……？');
  } else UI.banner(`${m.name} を倒した`, '');
}
function rescueFairy(o) {
  if (lvMidAlive()) { throttledMsg('cage', '鍵は牢番のネズミが持っている。先に倒さなければ', 'warn'); return; }
  const fd = FAIRY[o.fairy];
  o.used = true;
  if (o.mesh.userData.inner) { o.mesh.userData.inner.visible = false; o.mesh.userData.bars.slice(0, 3).forEach(b => b.visible = false); }
  if (!P.fairies.includes(fd.id)) P.fairies.push(fd.id);
  const joined = P.fairyActive.length < fairyCap();
  if (joined) P.fairyActive.push(fd.id);
  const newUnlock = fd.animal === 'dog' && !classUnlocked('rider');
  if (fd.animal === 'dog') unlockDogClass();
  calcStats(); buildFairies();
  SFX.play('unique');
  UI.rescueDialog(fd, joined, newUnlock);
  saveGame(true);
}
function lvMidAlive() { return G.level.mons.some(m => m.mid && !m.dead); }

// ============================================================
//  ネクロマンサーのしもべ(骸骨の戦士・骸骨魔導師・血のゴーレム)
// ============================================================
G.minions = [];
const FAIRY_SRC = { kind: 'fairy' };    // 仲間の弾(主の吸血を使わないための印)
const MINION_EL = [['fire', 0xff6020], ['cold', 0x80c0ff], ['light', 0xffff60], ['poison', 0x80ff40]];
function minionStats(kind, lv) {
  const L = P.level;
  const hpM = 1 + (P.s.minionHp || 0) / 100, dmM = 1 + (P.s.minionDmg || 0) / 100;
  let hp = (22 + L * 9) * (1 + 0.1 * lv) * hpM;
  let dm = (2 + L * 1.6) * (1 + 0.12 * lv) * dmM;
  const o = { spd: 3.8, cd: 1.0, r: 0.32, rng: 0, def: 10 + L * 6, ar: 30 + L * 14, lvl: L };
  if (kind === 'mage') { hp *= 0.6; dm *= 0.9; o.cd = 1.4; o.rng = 6.5; }
  if (kind === 'golem') { hp *= 3 * (1 + 0.1 * lv); dm *= 2 * (1 + 0.1 * lv); o.cd = 1.2; o.r = 0.5; o.spd = 3.4; }
  o.maxHp = o.hp = Math.round(hp);
  o.dmg = [dm * 0.7, dm * 1.3];
  return o;
}
function summonMinion(kind, gx, gz, lv) {
  // 上限: 骸骨と魔導師で「1+レベル÷5」体、ゴーレムは1体
  if (kind === 'golem') G.minions.filter(m => m.kind === 'golem' && !m.dead).forEach(m => minionDie(m, true));
  else {
    const live = G.minions.filter(m => m.kind !== 'golem' && !m.dead).sort((a, b) => a.born - b.born);
    const cap = minionCap(P.level);
    while (live.length >= cap) minionDie(live.shift(), true);
  }
  let px = gx, pz = gz;
  if (Math.hypot(gx - P.x, gz - P.z) > 6) { px = P.x + P.dir.x * 1.5; pz = P.z + P.dir.z * 1.5; }
  const p = findFree(px, pz, 0.4);
  const mn = Object.assign({ kind, x: p.x, z: p.z, born: G.t, cdT: 0.5, animT: Math.random() * 5, face: Math.atan2(P.dir.x, P.dir.z), dead: false, flash: 0 }, minionStats(kind, lv));
  if (kind === 'mage') { const e = pick(MINION_EL); mn.el = e[0]; mn.col = e[1]; }
  mn.mesh = R.makeMinion(kind, mn.col); R.addToLevel(mn.mesh); mn.mesh.position.set(mn.x, 0, mn.z);
  G.minions.push(mn);
  sparksAt(mn.x, 0.4, mn.z, kind === 'golem' ? 0xff2020 : 0xe8e0c8, 12);
  G.fx.push({ t: 0, dur: 0.6, mesh: R.fxRing(mn.x, mn.z, kind === 'golem' ? 0xff3030 : 0x80ff80, 0.4), grow: 1.4 });
  SFX.play('portal');
  UI.refresh();
}
// 罠師のチーズのおとり(しもべの仕組みを使う。動かない・ネズミが寄ってくる)
function placeLure(gx, gz, lv) {
  G.minions.filter(m => m.kind === 'lure' && !m.dead).forEach(m => minionDie(m, true));
  let px = gx, pz = gz;
  if (Math.hypot(gx - P.x, gz - P.z) > 8) { const d = dirTo(gx, gz); px = P.x + d.x * 8; pz = P.z + d.z * 8; }
  const p = findFree(px, pz, 0.35);
  const hp = Math.round(30 + 10 * lv + P.level * 8);
  const mn = { kind: 'lure', x: p.x, z: p.z, r: 0.35, hp, maxHp: hp, life: 8 + lv, born: G.t, dead: false, flash: 0, def: 0, lvl: P.level, face: 0 };
  mn.mesh = R.makeMinion('lure'); R.addToLevel(mn.mesh); mn.mesh.position.set(mn.x, 0, mn.z);
  G.minions.push(mn);
  sparksAt(mn.x, 0.4, mn.z, 0xffe080, 10);
  G.fx.push({ t: 0, dur: 0.6, mesh: R.fxRing(mn.x, mn.z, 0xffe080, 0.4), grow: 2 });
  SFX.play('pick');
}
function hitMinion(mn, pkt) {
  if (mn.dead) return;
  const raw = (pkt.phys || 0) + (pkt.fire || 0) + (pkt.cold || 0) + (pkt.light || 0) + (pkt.poison || 0) * 0.5;
  const total = Math.max(1, Math.round(raw * (mn.kind === 'golem' ? 0.7 : 1)));
  mn.hp -= total; mn.flash = 0.12;
  UI.floater(mn.x, 1.6, mn.z, String(total), 'fhurt');
  if (mn.hp <= 0) minionDie(mn);
}
function minionDie(mn, quiet) {
  if (mn.dead) return;
  mn.dead = true; mn.deadT = 0; mn.hp = 0;
  sparksAt(mn.x, 0.6, mn.z, mn.kind === 'golem' ? 0xa01010 : 0xe8e0c8, 10);
  if (!quiet) SFX.play('break');
}
function clearMinions() { G.minions.forEach(mn => R.removeObj(mn.mesh)); G.minions = []; }
// 階を移ったら、生きているしもべを主のまわりに呼び直す
function rebuildMinions() {
  G.minions = G.minions.filter(mn => !mn.dead && mn.kind !== 'lure');
  G.minions.forEach((mn, i) => {
    const a = i / Math.max(1, G.minions.length) * Math.PI * 2;
    const p = findFree(P.x + Math.cos(a) * 1.5, P.z + Math.sin(a) * 1.5, mn.r);
    mn.x = p.x; mn.z = p.z; mn.tgt = null; mn.state = null;
    mn.mesh = R.makeMinion(mn.kind, mn.col); R.addToLevel(mn.mesh); mn.mesh.position.set(mn.x, 0, mn.z);
  });
}
function minionMove(mn, tx, tz, dt, mul) {
  const dx = tx - mn.x, dz = tz - mn.z, d = Math.hypot(dx, dz);
  if (d < 0.05) return false;
  const v = Math.min(d, mn.spd * (mul || 1) * dt);
  let moved = moveEnt(mn, dx / d * v, dz / d * v);
  if (!moved) {   // 壁に当たったら、主へ向かう距離地図を使って回りこむ
    const st = G.flow && flowStep(mn);
    if (st) { const ex = st.x - mn.x, ez = st.z - mn.z, el = Math.hypot(ex, ez) || 1; moved = moveEnt(mn, ex / el * v, ez / el * v); }
  }
  mn.face = Math.atan2(dx, dz);
  return moved;
}
function updateMinions(dt) {
  const lv = G.level;
  const alive = G.minions.filter(mn => !mn.dead);
  let slot = 0;
  for (const mn of G.minions.slice()) {
    if (mn.dead) {
      mn.deadT += dt;
      if (mn.mesh) { mn.mesh.rotation.z = Math.min(1.45, mn.deadT * 4); if (mn.deadT > 0.6) R.setOpacity(mn.mesh, Math.max(0, 1 - (mn.deadT - 0.6) / 0.6)); }
      if (mn.deadT > 1.2) { R.removeObj(mn.mesh); G.minions.splice(G.minions.indexOf(mn), 1); }
      continue;
    }
    if (mn.kind === 'lure') {
      mn.life -= dt;
      if (mn.flash > 0) mn.flash -= dt;
      if (mn.life <= 0) { minionDie(mn, true); continue; }
      mn.mesh.rotation.y += dt * 0.8;
      R.setEm(mn.mesh, mn.flash > 0 ? 0x902020 : 0x302000);
      continue;
    }
    mn.animT += dt; mn.cdT -= dt;
    if (mn.flash > 0) mn.flash -= dt;
    let st = 'idle', p = 0;
    const dP = dist(mn, P);
    // 主から離れすぎたら呼び戻す
    if (dP > 15 || (dP > 8 && !los(mn.x, mn.z, P.x, P.z))) { mn.lostT = (mn.lostT || 0) + dt; if (mn.lostT > 2) { const q = findFree(P.x, P.z, mn.r, 1); mn.x = q.x; mn.z = q.z; mn.lostT = 0; mn.tgt = null; } }
    else mn.lostT = 0;
    if (mn.state === 'atk') {
      mn.stateT -= dt; st = 'attack'; p = 1 - mn.stateT / 0.45;
      const t = mn.tgt;
      if (!mn.hitDone && p >= 0.45) {
        mn.hitDone = true;
        if (t && !t.dead) {
          const dm = rnd(mn.dmg[0], mn.dmg[1]);
          if (mn.kind === 'mage') {
            const a = Math.atan2(t.z - mn.z, t.x - mn.x);
            const pkt = { phys: 0, fire: 0, cold: 0, light: 0, poison: 0 }; pkt[mn.el] = dm;
            const mesh = R.fxBall(mn.col, 0.14);
            G.projs.push({ x: mn.x, z: mn.z, vx: Math.cos(a) * 11, vz: Math.sin(a) * 11, life: 0.8, r: 0.35, from: 'p', pierce: new Set(), pkt, minion: mn, mesh, y: 1.1, single: true });
          } else if (dist(mn, t) <= mn.r + t.r + 1.1) {
            damageMon(t, { phys: dm, fire: 0, cold: 0, light: 0, poison: 0 }, { minion: mn, quiet: true });
          }
        }
      }
      if (mn.stateT <= 0) mn.state = null;
    } else {
      // 敵を探す(主の近くの敵だけ)
      if (!mn.tgt || mn.tgt.dead || dist(mn.tgt, P) > 13 || G.t - (mn.seekT || 0) > 0.6) {
        mn.seekT = G.t;
        let best = null, bd = 1e9;
        if (lv.kind !== 'town') for (const m of lv.mons) {
          if (m.dead || dist(m, P) > 12) continue;
          const d = dist(m, mn);
          if (d < 9 && d < bd && los(mn.x, mn.z, m.x, m.z)) { bd = d; best = m; }
        }
        mn.tgt = best;
      }
      const t = mn.tgt;
      if (t) {
        const d = dist(mn, t), reach = mn.rng || (mn.r + t.r + 0.55);
        if (d <= reach) {
          mn.face = Math.atan2(t.x - mn.x, t.z - mn.z);
          if (mn.cdT <= 0) { mn.state = 'atk'; mn.stateT = 0.45; mn.hitDone = false; mn.cdT = mn.cd; t.aggro = true; }
        } else if (minionMove(mn, t.x, t.z, dt)) st = 'walk';
      } else {
        // 主のまわりに並ぶ
        const a = slot / Math.max(1, alive.length) * Math.PI * 2 + G.t * 0.15;
        const rad = mn.kind === 'golem' ? 1.3 : 1.9;
        const tx = P.x + Math.cos(a) * rad, tz = P.z + Math.sin(a) * rad;
        if (Math.hypot(tx - mn.x, tz - mn.z) > 0.6) { if (minionMove(mn, tx, tz, dt, dP > 4 ? 1.5 : 1)) st = 'walk'; }
        else mn.face = Math.atan2(P.dir.x, P.dir.z);
      }
    }
    slot++;
    // 敵どうしと重ならない
    for (const o of alive) if (o !== mn) { const dx = mn.x - o.x, dz = mn.z - o.z, rr = mn.r + o.r, dd = dx * dx + dz * dz; if (dd < rr * rr && dd > 0) { const dl = Math.sqrt(dd), pu = (rr - dl) * 0.3; moveEnt(mn, dx / dl * pu, dz / dl * pu); } }
    mn.mesh.position.set(mn.x, 0, mn.z);
    mn.mesh.rotation.y = mn.face;
    R.animate(mn.mesh, st, mn.animT, p);
    R.setEm(mn.mesh, mn.flash > 0 ? 0x902020 : mn.kind === 'golem' ? 0x200000 : 0x0a1a0a);
  }
}

// ============================================================
//  入力
// ============================================================
function screenHover() {
  const mx = G.mouse.x, my = G.mouse.y, ppu = R.ppu();
  let best = null, bd = 1e9;
  for (const m of G.level.mons) {
    if (m.dead || !m.mesh) continue;
    const foot = R.project(m.x, 0, m.z), head = R.project(m.x, m.height * 0.95, m.z);
    const hw = Math.max(14, m.r * ppu * 1.1);
    if (mx < foot.x - hw || mx > foot.x + hw || my < head.y - 6 || my > foot.y + 8) continue;
    const d = Math.abs(mx - foot.x) + Math.abs(my - (foot.y + head.y) / 2) * 0.5;
    if (d < bd) { bd = d; best = m; }
  }
  G.hover.mon = best;
  G.hover.obj = null;
  if (!best) {
    bd = 1e9;
    for (const o of G.level.objs) {
      if (o.deco || !o.mesh) continue;
      if ((o.kind === 'jar' || o.kind === 'chest' || o.kind === 'shrine' || o.kind === 'cage') && o.used) continue;
      const foot = R.project(o.x, 0, o.z), top = R.project(o.x, o.kind === 'npc' ? 1.8 : o.kind === 'gate' ? 2.4 : 1.0, o.z);
      const hw = o.kind === 'gate' ? 50 : 26;
      if (mx < foot.x - hw || mx > foot.x + hw || my < top.y - 8 || my > foot.y + 14) continue;
      const d = Math.abs(mx - foot.x) + Math.abs(my - foot.y);
      if (d < bd) { bd = d; G.hover.obj = o; }
    }
  }
  const g = R.groundAt(mx, my);
  if (g) { G.mouse.gx = g.x; G.mouse.gz = g.z; }
}
function isHeld(btn) { return btn === 'l' ? G.mouse.l : btn === 'r' ? G.mouse.r : !!G.keyHeld[btn]; }

function onMouseDown(e) {
  if (G.state !== 'play' || P.dead) return;
  screenHover();
  if (e.button === 0) {
    G.mouse.l = true;
    if (e.shiftKey) { P.repeat = { id: '_basic', btn: 'l' }; P.order = null; P.path = null; if (!P.act) startSwing(null, null, dirTo(G.mouse.gx, G.mouse.gz)); return; }
    if (G.hover.mon) { P.order = { type: 'attack', target: G.hover.mon, skill: null, btn: 'l' }; P.path = null; P.repeat = null; return; }
    if (G.hover.obj) { P.order = { type: 'interact', obj: G.hover.obj }; P.path = null; P.repeat = null; return; }
    P.order = { type: 'move', x: G.mouse.gx, z: G.mouse.gz, btn: 'l' }; P.path = null; P.pathT = 0; P.repeat = null;
  } else if (e.button === 2) {
    G.mouse.r = true;
    if (P.hot.r) useSkill(P.hot.r, 'r');
  }
}
function onMouseUp(e) {
  if (e.button === 0) G.mouse.l = false;
  if (e.button === 2) G.mouse.r = false;
}
function onKeyDown(e) {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key;
  if (G.state === 'title') return;
  if (k === 'Escape') { e.preventDefault(); if (UI.anyOpen()) UI.closeAll(); else UI.toggleMenu(); return; }
  if (G.state !== 'play') return;
  if (k === 'Tab') { e.preventDefault(); UI.toggleMap(); return; }
  if (e.repeat) return;
  const kl = k.toLowerCase();
  if (kl === 'c') UI.togglePanel('char');
  else if (kl === 'i' || kl === 'b') UI.toggleInv();
  else if (kl === 't' || kl === 's') UI.togglePanel('skills');
  else if (kl === 'f') UI.togglePanel('fairy');
  else if (kl === 'q') drinkPotion('H');
  else if (kl === 'w') drinkPotion('M');
  else if (kl === 'e') drinkPotion('B');
  else if (kl === 'r') useScroll();
  else if (k === ' ') { e.preventDefault(); UI.closeAll(); }
  else if (k >= '1' && k <= '5') { G.keyHeld[k] = true; if (P.hot[k]) useSkill(P.hot[k], k); }
  else if (kl === 'h' || k === '?') UI.toggleHelp();
}
function onKeyUp(e) { if (e.key >= '1' && e.key <= '5') G.keyHeld[e.key] = false; }

function dirTo(x, z) { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1; return { x: dx / d, z: dz / d }; }
function face(d) { P.dir = { x: d.x, z: d.z }; }

// ============================================================
//  技
// ============================================================
function spendMp(n) {
  if (P.mp < n) { throttledMsg('mana', 'マナが足りない', 'warn'); SFX.play('nope'); return false; }
  P.mp -= n; return true;
}
function throttledMsg(key, text, cls) { if ((G.msgT[key] || 0) > G.t) return; G.msgT[key] = G.t + 1.5; UI.msg(text, cls); }

function useSkill(id, btn) {
  if (P.dead) return;
  const sk = SKILL[id]; const lv = skLv(id);
  if (!sk || !lv || sk.type !== 'active') return;
  const townOk = ['warcry', 'howl'];
  if (G.level.kind === 'town' && !townOk.includes(id)) { throttledMsg('town', '街角では技を使えない', 'warn'); return; }
  // 置く技・強化は押しっぱなしでくり返さない
  P.repeat = ['warcry', 'howl', 'pit', 'bigpit', 'cheese', 'torimochi'].includes(id) ? null : { id, btn };
  if (P.act) { P.queued = { id, btn, until: G.t + 0.4 }; return; } // 今の動作が終わったら使う
  P.order = null; P.path = null;
  const tgt = G.hover.mon, gx = G.mouse.gx, gz = G.mouse.gz;
  switch (id) {
    // ---- ネクロマンサー ----
    case 'raise': case 'skmage': case 'golem': {
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.5, 0.3, () => summonMinion(id === 'raise' ? 'skel' : id === 'skmage' ? 'mage' : 'golem', gx, gz, lv));
      break;
    }
    case 'spear': case 'bonenova': {
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.35, 0.15, () => {
        const nova = id === 'bonenova';
        const dirs = nova ? Array.from({ length: 16 }, (_, i) => i / 16 * Math.PI * 2) : [Math.atan2(P.dir.z, P.dir.x)];
        for (const a of dirs) {
          const base = nova ? 10 + 6 * lv : rnd(8 + 7 * lv, 14 + 11 * lv);
          const pkt = { phys: 0, fire: 0, cold: 0, light: 0, poison: 0, magic: (base + P.level * 2) * (1 + P.s.dmgPct / 400) };
          const mesh = R.fxBone();
          mesh.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
          G.projs.push({ x: P.x + Math.cos(a) * 0.5, z: P.z + Math.sin(a) * 0.5, vx: Math.cos(a) * 15, vz: Math.sin(a) * 15, life: nova ? 0.55 : 0.85, r: 0.45, from: 'p', pierce: new Set(), pkt, mesh, y: 1.0 });
        }
        SFX.play(nova ? 'nova' : 'wave');
      }, 'cast');
      break;
    }
    case 'bonearmor':
      if (!spendMp(sk.mp)) return;
      startCast(0.45, 0.2, () => {
        P.shield = Math.max(P.shield || 0, Math.round(20 + 15 * lv + P.level * 3));
        P.shieldMax = P.shield;
        G.fx.push({ t: 0, dur: 0.6, mesh: R.fxRing(P.x, P.z, 0xe8e0c8, 0.6), grow: 1.5 });
        sparksAt(P.x, 1.0, P.z, 0xe8e0c8, 10);
        SFX.play('block');
      });
      break;
    case 'curse':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.45, 0.25, () => {
        const rad = 3 + 0.2 * lv;
        G.fx.push({ t: 0, dur: 0.7, mesh: R.fxRing(gx, gz, 0xa040ff, 0.5), grow: rad });
        G.fx.push({ t: 0, dur: 0.6, mesh: R.fxDisc(gx, gz, 0x6020a0, rad, 0.3), fade: true, op: 0.3 });
        for (const m of G.level.mons) if (!m.dead && Math.hypot(m.x - gx, m.z - gz) < rad + m.r) { m.curseT = 8 + lv; m.aggro = true; }
        SFX.play('cry');
      });
      break;
    case 'bash': case 'thrust': case 'scoop':
      if (tgt) { P.order = { type: 'attack', target: tgt, skill: id, btn }; P.repeat = null; }
      else startSwing(null, id, dirTo(gx, gz));
      break;
    // ---- ライダー ----
    case 'lcharge': case 'jousting': {
      if (!spendMp(sk.mp)) return;
      const d = dirTo(gx, gz); face(d);
      const big = id === 'jousting';
      const maxD = big ? 11 : 6 + 0.2 * lv;
      const want = Math.min(maxD, Math.max(big ? 4 : 2.5, Math.hypot(gx - P.x, gz - P.z) + 1.5));
      let tx = P.x, tz = P.z;
      for (let st = 0.15; st <= want; st += 0.15) { const nx = P.x + d.x * st, nz = P.z + d.z * st; if (!walkableCircle(nx, nz, P.r)) break; tx = nx; tz = nz; }
      const len = Math.hypot(tx - P.x, tz - P.z);
      const mult = (big ? 1.5 + 0.25 * lv : 1.2 + 0.25 * lv) * (1 + Math.min(0.6, len / maxD * 0.6));
      const endFn = big ? () => {
        const R3 = 3;
        G.fx.push({ t: 0, dur: 0.5, mesh: R.fxRing(P.x, P.z, 0xffe080, 0.5), grow: R3 * 1.2 });
        for (const m of G.level.mons) if (!m.dead && dist(m, P) < R3 + m.r) { damageMon(m, rollPlayerDmg(1.2 + 0.2 * lv), { noMiss: true, kb: 1.2 }); if (!m.boss) m.stunT = Math.max(m.stunT, 0.8); }
        shake(0.3); SFX.play('slam');
      } : null;
      P.act = { type: 'dash', t: 0, dur: Math.max(0.15, len / (big ? 24 : 18)), fx: P.x, fz: P.z, tx, tz, hit: new Set(), lv, mult, kb: 1.6, hitR: 1.15, col: big ? 0xffe080 : 0xffc0a0, end: endFn };
      P.invuln = P.act.dur + 0.1;
      SFX.play('dash');
      break;
    }
    case 'howl':
      if (!spendMp(sk.mp)) return;
      startCast(0.5, 0.2, () => {
        P.buffs = P.buffs.filter(b => b.id !== 'howl');
        P.buffs.push({ id: 'howl', n: '遠吠え', t: 20 + 3 * lv, eff: { dmgPct: 20 + 5 * lv, defPctB: 20 + 6 * lv } });
        calcStats();
        G.fx.push({ t: 0, dur: 0.7, mesh: R.fxRing(P.x, P.z, 0xffd080, 1), grow: 5.5 });
        for (const m of G.level.mons) if (!m.dead && dist(m, P) < 5 && !m.boss) m.stunT = Math.max(m.stunT, 1.2);
        UI.floater(P.x, 2.4, P.z, 'ワオーン！', 'heal');
        SFX.play('cry');
      });
      break;
    case 'trample':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.5, 0.3, () => {
        const R3 = 2.8;
        G.fx.push({ t: 0, dur: 0.5, mesh: R.fxRing(P.x, P.z, 0xd0a060, 0.5), grow: R3 * 1.2 });
        G.fx.push({ t: 0, dur: 0.35, mesh: R.fxDisc(P.x, P.z, 0xc09050, R3, 0.35), fade: true, op: 0.35 });
        for (const m of G.level.mons) if (!m.dead && dist(m, P) < R3 + m.r) { damageMon(m, rollPlayerDmg(1.3 + 0.2 * lv), { noMiss: true }); if (!m.boss) m.stunT = Math.max(m.stunT, 1.2); }
        shake(0.25); SFX.play('slam');
      }, 'slam');
      break;
    case 'sweep':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      P.mesh.userData.sweep = true;
      startCast(0.42, 0.2, () => {
        const ang = Math.atan2(P.dir.z, P.dir.x);
        G.fx.push({ t: 0, dur: 0.22, mesh: R.fxArc(P.x, P.z, ang, 2.9, 0xffe0a0, 4.2), fade: true });
        for (const m of G.level.mons) {
          if (m.dead) continue;
          const dd = dist(m, P); if (dd > 2.8 + m.r) continue;
          const dot = ((m.x - P.x) * P.dir.x + (m.z - P.z) * P.dir.z) / (dd || 1);
          if (dot < -0.4) continue;
          damageMon(m, rollPlayerDmg(1.1 + 0.18 * lv), { arBonus: 0.3, kb: 1.2 });
        }
        SFX.play('swing');
        setTimeout(() => { if (P.mesh) P.mesh.userData.sweep = false; }, 250);
      }, 'swing');
      break;
    // ---- 罠師 ----
    case 'pit': case 'bigpit': {
      if (!spendMp(sk.mp)) return;
      const d = dirTo(gx, gz); face(d);
      let px = gx, pz = gz;
      if (Math.hypot(gx - P.x, gz - P.z) > 7) { px = P.x + d.x * 7; pz = P.z + d.z * 7; }
      if (!walkable(px, pz)) { const q = findFree(px, pz, 0.3); px = q.x; pz = q.z; }
      startCast(0.5, 0.35, () => {
        const big = id === 'bigpit';
        if (!big) {
          const mine = G.traps.filter(t => t.type === 'pit' && !t.big).sort((a, b) => a.born - b.born);
          const cap = 2 + Math.floor(lv / 5);
          while (mine.length >= cap) removeTrap(mine.shift());
        }
        const r = big ? 2.0 : 0.75;
        const t = { type: 'pit', big, x: px, z: pz, r, life: big ? 20 : 40, born: G.t, left: big ? 6 + Math.floor(lv / 3) : 2 + Math.floor(lv / 4), lv };
        t.mesh = R.fxPit(px, pz, r);
        G.traps.push(t);
        sparks(px, pz, 0x8a6a3a, 10);
        SFX.play('break');
      }, 'slam');
      break;
    }
    case 'cheese':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.35, 0.2, () => placeLure(gx, gz, lv));
      break;
    case 'torimochi': {
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.4, 0.25, () => {
        const r = 2 + 0.1 * lv;
        const t = { type: 'goo', x: gx, z: gz, r, life: 8, born: G.t, lv };
        t.mesh = R.fxDisc(gx, gz, 0xf0f0e0, r, 0.4);
        G.traps.push(t);
        SFX.play('drink');
      });
      break;
    }
    case 'bakuchiku': {
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.35, 0.18, () => {
        const t = { type: 'bomb', x: gx, z: gz, r: 2.4, life: 0.7, born: G.t, lv, fx0: P.x, fz0: P.z };
        t.mesh = R.fxFirework(0xd02020);
        G.traps.push(t);
      }, 'swing');
      break;
    }
    case 'hanabi':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.4, 0.2, () => {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          const pkt = { phys: 0, fire: trapDmg(0.8 + 0.12 * lv), cold: 0, light: 0, poison: 0 };
          const mesh = R.fxFirework([0xd02020, 0x2060d0, 0x20a040, 0xe0a020][i % 4]);
          G.projs.push({ x: P.x + Math.cos(a) * 0.5, z: P.z + Math.sin(a) * 0.5, vx: Math.cos(a) * 6, vz: Math.sin(a) * 6, life: 2.4, r: 0.5, from: 'p', pierce: new Set(), pkt, mesh, y: 0.3, turn: 2.6 * (i % 2 ? 1 : -1) });
        }
        SFX.play('nova');
      });
      break;
    case 'warcry':
      if (!spendMp(sk.mp)) return;
      startCast(0.5, 0.2, () => {
        P.buffs = P.buffs.filter(b => b.id !== 'warcry');
        P.buffs.push({ id: 'warcry', n: '鬨の声', lv, t: 20 + 4 * lv, eff: {} });
        calcStats();
        G.fx.push({ t: 0, dur: 0.6, mesh: R.fxRing(P.x, P.z, 0xffa040, 1), grow: 5 });
        for (const m of G.level.mons) if (!m.dead && dist(m, P) < 4.5 && !m.boss) m.stunT = Math.max(m.stunT, 1.0);
        SFX.play('cry');
      });
      break;
    case 'dash': {
      if (!spendMp(sk.mp)) return;
      const d = dirTo(gx, gz); face(d);
      const maxD = Math.min(7, Math.max(1.5, Math.hypot(gx - P.x, gz - P.z)));
      let tx = P.x, tz = P.z;
      for (let s = 0.15; s <= maxD; s += 0.15) { const nx = P.x + d.x * s, nz = P.z + d.z * s; if (!walkableCircle(nx, nz, P.r)) break; tx = nx; tz = nz; }
      const len = Math.hypot(tx - P.x, tz - P.z);
      P.act = { type: 'dash', t: 0, dur: Math.max(0.12, len / 22), fx: P.x, fz: P.z, tx, tz, hit: new Set(), lv };
      P.invuln = P.act.dur + 0.1;
      SFX.play('dash');
      break;
    }
    case 'spin':
      if (!spendMp(sk.mp)) return;
      P.act = { type: 'spin', t: 0, tick: 0, mpT: 0.5, btn, lv };
      break;
    case 'slam':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.55, 0.32, () => {
        const R3 = 3;
        G.fx.push({ t: 0, dur: 0.5, mesh: R.fxRing(P.x, P.z, 0xffd080, 0.5), grow: R3 * 1.2 });
        G.fx.push({ t: 0, dur: 0.35, mesh: R.fxDisc(P.x, P.z, 0xffc060, R3, 0.35), fade: true, op: 0.35 });
        for (const m of G.level.mons) if (!m.dead && dist(m, P) < R3 + m.r) {
          damageMon(m, rollPlayerDmg(1.5 + 0.25 * lv), { noMiss: true });
          if (!m.boss) m.stunT = Math.max(m.stunT, 1.0);
        }
        shake(0.25);
        SFX.play('slam');
      }, 'slam');
      break;
    case 'wave':
      if (!spendMp(sk.mp)) return;
      face(dirTo(gx, gz));
      startCast(0.35, 0.15, () => {
        const d = P.dir;
        const mesh = R.fxWave();
        G.projs.push({ x: P.x + d.x * 0.6, z: P.z + d.z * 0.6, vx: d.x * 14, vz: d.z * 14, life: 0.9, r: 0.8, from: 'p', pierce: new Set(), mult: 1.2 + 0.2 * lv, mesh, y: 0.8 });
        mesh.rotation.y = -Math.atan2(d.z, d.x);
        SFX.play('wave');
      }, 'swing');
      break;
  }
}
// タッチ画面: 技の棚をタップしたら、近くの敵(いなければ向いている方)へ技を使う
function tapSkill(k) {
  const id = P.hot[k];
  if (!id || G.state !== 'play' || P.dead) return;
  const m = G.level.mons.filter(x => !x.dead && dist(x, P) < 9).sort((a, b) => dist(a, P) - dist(b, P))[0];
  if (m) { G.mouse.gx = m.x; G.mouse.gz = m.z; G.hover.mon = m; }
  else { G.mouse.gx = P.x + P.dir.x * 3; G.mouse.gz = P.z + P.dir.z * 3; G.hover.mon = null; }
  if (id === 'spin') { G.keyHeld.tap = true; clearTimeout(G.tapSpinT); G.tapSpinT = setTimeout(() => { G.keyHeld.tap = false; }, 1200); }
  useSkill(id, 'tap');
  if (id !== 'spin') P.repeat = null;
}
function startSwing(target, skill, d) {
  if (skill && !spendMp(SKILL[skill].mp)) skill = null;
  if (d) face(d);
  P.act = { type: 'swing', t: 0, dur: P.s.swing * (skill ? 1.15 : 1), hitAt: 0.42, target, skill, done: false };
  SFX.play('swing');
}
function startCast(dur, at, fn, anim) { P.act = { type: 'cast', t: 0, dur, at, fn, done: false, anim: anim || 'cast' }; }

function rollPlayerDmg(mult) {
  const s = P.s;
  let phys = irnd(s.dmg[0], s.dmg[1]) * mult;
  const crit = Math.random() * 100 < s.crit;
  if (crit) phys *= 2;
  const e = s.elem;
  return {
    phys, crit, mult,
    fire: e.fire ? irnd(Math.ceil(e.fire / 3), e.fire) * mult : 0,
    cold: e.cold ? irnd(Math.ceil(e.cold / 3), e.cold) * mult : 0,
    light: e.light ? irnd(1, e.light) * mult : 0,
    poison: e.poison * mult,
  };
}
function hitChance(ar, def, al, dl) { return clamp(2 * ar / (ar + def) * al / (al + dl), 0.05, 0.95); }

function damageMon(m, pkt, o) {
  o = o || {};
  if (m.dead) return false;
  m.aggro = true; alertPack(m);
  const mn = o.minion;   // しもべの攻撃なら、命中・吸血は主のものを使わない
  if (!o.noMiss) {
    const ar = mn ? mn.ar : P.s.ar * (1 + (o.arBonus || 0));
    if (Math.random() > hitChance(ar, m.defense, mn ? mn.lvl : P.level, m.lvl)) { floater(m.x, m.height, m.z, 'ミス', 'miss'); return false; }
  }
  let phys = pkt.phys * (1 - m.physRes);
  if (!mn && (m.tier || m.boss)) phys *= 1 + P.s.demonDmg / 100;
  const el = pkt.fire * (1 - m.res.fire / 100) + pkt.cold * (1 - m.res.cold / 100) + pkt.light * (1 - m.res.light / 100) + (pkt.magic || 0);
  let total = (phys + el) * (m.curseT > 0 ? 1.5 : 1);   // 衰弱の呪い
  total = Math.max(1, Math.round(total));
  m.hp -= total;
  m.flash = 0.12;
  if (pkt.cold > 0) m.slowT = Math.max(m.slowT, 2);
  if (pkt.root) { m.slowT = Math.max(m.slowT, 3); m.deepSlowT = m.boss || m.mid ? 0 : 3; if (!m.boss && !m.mid) m.stunT = Math.max(m.stunT, 0.6); sparks(m.x, m.z, 0x40a0ff, 4); }
  if (pkt.poison > 0) m.poison = { dps: pkt.poison * (1 - m.res.poison / 100) / 3, t: 3 };
  if (!mn && P.s.ls) P.hp = Math.min(P.s.maxHp, P.hp + total * P.s.ls / 100 * (m.boss ? 0.5 : 1));
  if (!mn && P.s.ms) P.mp = Math.min(P.s.maxMp, P.mp + total * P.s.ms / 100 * (m.boss ? 0.5 : 1));
  if (mn && mn.kind === 'golem') P.hp = Math.min(P.s.maxHp, P.hp + total * 0.15);   // 血のゴーレム
  if (!mn && P.s.stun && !m.boss && Math.random() * 100 < P.s.stun) m.stunT = Math.max(m.stunT, 0.4);
  if (mn && mn.x != null && !mn.dead && Math.random() < 0.5) { m.tgt = mn; m.tgtT = 1.5; }   // 殴ってきたしもべを狙う
  if (o.kb && !m.boss) knock(m, o.kb);
  floater(m.x, m.height, m.z, String(total), pkt.crit ? 'crit' : 'dmg');
  if (pkt.fire > 0) sparks(m.x, m.z, 0xff6020, 3);
  if (pkt.cold > 0) sparks(m.x, m.z, 0x80c0ff, 3);
  if (pkt.light > 0) sparks(m.x, m.z, 0xffff80, 3);
  if (pkt.magic > 0) sparks(m.x, m.z, 0xe8e0c8, 3);
  sparks(m.x, m.z, pkt.crit ? 0xffff60 : 0xff3030, pkt.crit ? 6 : 3);
  if (!o.quiet) SFX.play(pkt.crit ? 'crit' : 'hit');
  G.lastTarget = m; G.lastTargetT = G.t + 3;
  if (m.hp <= 0) killMon(m);
  return true;
}
function knock(m, d) {
  const dx = m.x - P.x, dz = m.z - P.z, l = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < 6; i++) moveEnt(m, dx / l * d / 6, dz / l * d / 6);
}
function alertPack(m) {
  if (m.pack == null) return;
  for (const o of G.level.mons) if (!o.aggro && o.pack === m.pack && dist2(o, m) < 100) o.aggro = true;
}

function killMon(m) {
  m.dead = true; m.deadT = 0; m.hp = 0;
  P.kills++;
  // 経験値
  let pen = 1;
  if (P.level > m.lvl + 5) pen = Math.max(0.1, 1 - (P.level - m.lvl - 5) * 0.15);
  gainXp(Math.round(m.xp * pen * (1 + P.s.xpPct / 100)));
  if (P.s.lok) P.hp = Math.min(P.s.maxHp, P.hp + P.s.lok);
  if (P.s.mok) P.mp = Math.min(P.s.maxMp, P.mp + P.s.mok);
  dropLoot(m);
  if (m.mods.includes('fire')) {
    // 炎の加護: 死ぬと爆発
    const hz = { x: m.x, z: m.z, r: 1.8, t: 0, delay: 0.5, dur: 0.6, dmg: m.dmg[1] * 0.8, el: 'fire', once: true };
    hz.mesh = R.fxDisc(m.x, m.z, 0xff6000, hz.r, 0.25);
    G.hazards.push(hz);
  }
  SFX.play(m.boss || m.mid ? 'bossdie' : 'die');
  if (m.boss) onBossDeath(m);
  if (m.mid) onMidDeath(m);
}
function onBossDeath(m) {
  const lv = G.level;
  shake(0.6);
  if (lv.mons.some(o => o.boss && !o.dead)) { UI.msg(`${m.name} を倒した！`, 'gold'); return; }
  const h = lv.h, hell = HELLS[h];
  const first = !P.cleared[h];
  P.cleared[h] = true;
  UI.banner(`${hell.boss.map(b => MONS[b].n).join('・')} をやっつけた！`, `${hell.name} を取り戻した`);
  BGM.play('dungeon');
  const c = lv.bossRoom || { x: m.x, z: m.z };
  if (h < HELLS.length - 1) {
    P.wp[h + 1] = true;
    const p = findFree(c.x, c.z, 1.0);
    const o = { kind: 'portal', x: p.x, z: p.z, name: `下水の奥への抜け穴 → ${HELLS[h + 1].name}`, next: h + 1 };
    lv.objs.push(o); o.mesh = R.makeObject(o); o.mesh.position.set(o.x, 0, o.z); R.addToLevel(o.mesh);
    o.mesh.traverse(c2 => { if (c2.isMesh && c2.material.color) c2.material.color.setHex(0xff3040); });
    UI.msg(`奥への抜け穴が開いた。${HELLS[h + 1].name}へ続いている。`, 'info');
  } else {
    if (first) UI.ending();
  }
  const p2 = findFree(c.x + 2, c.z + 2, 1.0);
  const o2 = { kind: 'portal', x: p2.x, z: p2.z, name: '帰り道 → 街角', home: true };
  lv.objs.push(o2); o2.mesh = R.makeObject(o2); o2.mesh.position.set(o2.x, 0, o2.z); R.addToLevel(o2.mesh);
  saveGame(true);
}

function gainXp(x) {
  if (P.level >= 99) return;
  P.xp += x;
  let up = false;
  while (P.level < 99 && P.xp >= xpNeed(P.level)) {
    P.xp -= xpNeed(P.level); P.level++; P.statPts += 5; P.skillPts += 1; up = true;
  }
  if (up) {
    calcStats(); P.hp = P.s.maxHp; P.mp = P.s.maxMp;
    UI.banner(`レベル ${P.level}`, '能力値 +5 ・ 技 +1(C / T で割り振り)');
    G.fx.push({ t: 0, dur: 1.0, mesh: R.fxRing(P.x, P.z, 0xffe080, 0.5), grow: 3 });
    SFX.play('levelup');
    UI.refresh();
  }
}

// ---------- ドロップ ----------
function dropLoot(m) {
  const l = m.lvl;
  const mf = P.s.mf;
  const items = [];
  if (m.mid) {
    items.push({ item: genItem(l, { mf, ubonus: 3, minRarity: 2 }) });
    items.push({ item: genItem(l, { mf, ubonus: 2, minRarity: 1 }) }, { item: genItem(l, { mf, ubonus: 2, minRarity: 1 }) });
    items.push({ gold: goldAmt(l) * 3 }, { pot: 'H' }, { pot: 'M' }, { pot: 'B' });
  } else if (m.boss) {
    const final = m.key === 'b_daiou';
    const n = final ? 7 : m.def.hp >= 20 ? 5 : 3;
    items.push({ item: genItem(l, { mf, ubonus: 4, minRarity: 2 }) });
    for (let i = 1; i < n; i++) items.push({ item: genItem(l, { mf, ubonus: 3, minRarity: 1 }) });
    items.push({ gold: goldAmt(l) * 5 });
    items.push({ pot: 'H' }, { pot: 'H' }, { pot: 'M' });
  } else {
    const rolls = m.tier === 2 ? 3 : m.tier === 1 ? 2 : 1;
    for (let i = 0; i < rolls; i++) {
      const r = Math.random();
      if (m.tier) {
        if (r < 0.5) items.push({ item: genItem(l, { mf, ubonus: 2, minRarity: i === 0 ? 1 : null }) });
        else if (r < 0.75) items.push({ gold: goldAmt(l) * 2 });
        else if (r < 0.9) items.push({ pot: pickPot() });
      } else {
        if (r < 0.12) items.push({ item: genItem(l, { mf }) });
        else if (r < 0.32) items.push({ gold: goldAmt(l) });
        else if (r < 0.44) items.push({ pot: pickPot() });
      }
    }
  }
  items.forEach(d => spawnDrop(d, m.x, m.z));
}
function pickPot() { const r = Math.random(); return r < 0.55 ? 'H' : r < 0.82 ? 'M' : r < 0.92 ? 'B' : 'S'; }
function goldAmt(l) { return Math.max(1, Math.round((4 + l * l * 0.5 + l * 3) * rnd(0.6, 1.4) * (1 + P.s.gf / 100))); }
function spawnDrop(d, x, z) {
  const p = findFree(x + rnd(-1, 1), z + rnd(-1, 1), 0.2);
  const drop = { x: p.x, z: p.z, item: d.item || null, gold: d.gold || 0, pot: d.pot || null, label: null, bornT: G.t };
  G.level.drops.push(drop);
  makeDropMesh(drop);
  if (drop.item && drop.item.r >= 3) SFX.play('unique');
  return drop;
}
const POT_INFO = { H: { n: 'またたびの実', col: 0x60c040 }, M: { n: 'にぼし', col: 0x80a0d0 }, B: { n: 'またたびの粉', col: 0xe060c0 }, S: { n: '帰り鈴', col: 0xe0c040 } };
const POT_KEY = { H: 'potH', M: 'potM', B: 'potB', S: 'scrolls' };
function makeDropMesh(d) {
  if (d.gold) d.mesh = R.makeDrop('gold');
  else if (d.pot) d.mesh = R.makeDrop(d.pot === 'S' ? 'item' : 'potion', POT_INFO[d.pot].col);
  else d.mesh = R.makeDrop('item', [0xb0b0b0, 0x5070ff, 0xe0e040, 0xc08030][d.item.r]);
  d.mesh.position.set(d.x, 0, d.z);
  R.addToLevel(d.mesh);
}
function dropLabel(d) {
  if (d.gold) return { t: `${d.gold} G`, c: 'gold' };
  if (d.pot) return { t: POT_INFO[d.pot].n, c: 'r0' };
  return { t: itemName(d.item), c: RARITY_CLASS[d.item.r] };
}
function pickUp(d) {
  const lv = G.level;
  if (d.gold) { P.gold += d.gold; SFX.play('gold'); }
  else if (d.pot) {
    const k = POT_KEY[d.pot];
    P[k] = P[k] || 0;
    if (P[k] >= 20) { throttledMsg('potfull', `${POT_INFO[d.pot].n}はもう持てない(20個まで)`, 'warn'); return false; }
    P[k]++; SFX.play('pick');
  } else {
    if (P.bag.length >= BAG_MAX) { throttledMsg('bagfull', '持ち物がいっぱいだ', 'warn'); SFX.play('nope'); return false; }
    P.bag.push(d.item); SFX.play('pick');
    if (d.item.r >= 2) UI.msg(`${itemName(d.item)} を手に入れた`, RARITY_CLASS[d.item.r]);
  }
  R.removeObj(d.mesh); d.mesh = null;
  if (d.label) { d.label.remove(); d.label = null; }
  lv.drops.splice(lv.drops.indexOf(d), 1);
  UI.refresh();
  return true;
}
function dropFromBag(idx) {
  const it = P.bag.splice(idx, 1)[0];
  if (!it) return;
  spawnDrop({ item: it }, P.x, P.z);
  UI.refresh();
}

// ---------- 薬・札 ----------
function drinkPotion(k) {
  if (P.dead || P.potCd > 0) return;
  if (k === 'H') {
    if (P.potH <= 0) { throttledMsg('noH', 'またたびの実がない', 'warn'); return; }
    P.potH--; P.healQ += P.s.maxHp * 0.4 + 15; P.poison = null;
  } else if (k === 'B') {
    if (!(P.potB > 0)) { throttledMsg('noB', 'またたびの粉がない', 'warn'); return; }
    // ごろにゃん: 45秒間 攻撃力・攻撃速度・移動速度が上がり、少し回復
    P.potB--; P.healQ += P.s.maxHp * 0.15;
    P.buffs = P.buffs.filter(b => b.id !== 'matatabi');
    P.buffs.push({ id: 'matatabi', n: 'ごろにゃん', t: 45, eff: { dmgPct: 40, ias: 20, frw: 15 } });
    calcStats();
    G.fx.push({ t: 0, dur: 0.8, mesh: R.fxRing(P.x, P.z, 0xff80e0, 0.5), grow: 2.5 });
    sparksAt(P.x, 1.6, P.z, 0xff90e0, 12);
    UI.floater(P.x, 2.3, P.z, 'ごろにゃ〜ん♪', 'heal');
  } else {
    if (P.potM <= 0) { throttledMsg('noM', 'にぼしがない', 'warn'); return; }
    P.potM--; P.manaQ += P.s.maxMp * 0.6 + 10;
  }
  P.potCd = 0.3;
  SFX.play('drink');
  UI.refresh();
}
function useScroll() {
  if (P.dead || P.act) return;
  if (G.level.kind === 'town') { throttledMsg('scrolltown', '街角では使えない', 'warn'); return; }
  if (P.scrolls <= 0) { throttledMsg('noS', '帰り鈴がない(ミケばあの店で買える)', 'warn'); return; }
  P.scrolls--;
  startCast(0.6, 0.5, () => {
    const lv = G.level;
    lv.objs = lv.objs.filter(o => { if (o.kind === 'portal' && o.tp) { R.removeObj(o.mesh); return false; } return true; });
    const t = G.cache.town; if (t) t.objs = t.objs.filter(o => { if (o.kind === 'portal' && o.back) { R.removeObj(o.mesh); return false; } return true; });
    const p = findFree(P.x + P.dir.x * 1.5, P.z + P.dir.z * 1.5, 0.6);
    const o = { kind: 'portal', x: p.x, z: p.z, name: '帰り道 → 街角', tp: true };
    lv.objs.push(o); o.mesh = R.makeObject(o); o.mesh.position.set(o.x, 0, o.z); R.addToLevel(o.mesh);
    G.portal = { key: lv.key, h: lv.h, f: lv.f, x: o.x, z: o.z, name: lv.name + ' ' + lv.sub };
    SFX.play('portal');
  });
  UI.refresh();
}

// ---------- 物を調べる ----------
function interact(o) {
  const lv = G.level;
  switch (o.kind) {
    case 'npc': UI.talk(o.npc); break;
    case 'waypoint': UI.openWaypoint(); break;
    case 'gate': goFloor(0, 0); break;
    case 'stairsDown': goFloor(lv.h, lv.f + 1, 'up'); break;
    case 'stairsUp': if (lv.f === 0) goTown(); else goFloor(lv.h, lv.f - 1, 'down'); break;
    case 'portal':
      if (o.back && G.portal) { const tl = getLevel(G.portal.h, G.portal.f); enterLevel(tl, { x: G.portal.x + 1, z: G.portal.z + 1 }); }
      else if (o.next != null) goFloor(o.next, 0);
      else if (o.tp) { const t = getLevel(-1, 0); enterLevel(t, { x: 22.5, z: 20 }); }
      else goTown();
      break;
    case 'cage': if (!o.used) rescueFairy(o); break;
    case 'chest':
      if (o.used) return; o.used = true;
      o.mesh.userData.lid.rotation.x = -1.6;
      for (let i = 0, n = irnd(1, 3); i < n; i++) spawnDrop({ item: genItem(lv.mlvl + 1, { mf: P.s.mf + 50 }) }, o.x, o.z);
      spawnDrop({ gold: goldAmt(lv.mlvl) * 2 }, o.x, o.z);
      SFX.play('chest');
      break;
    case 'jar': {
      if (o.used) return; o.used = true;
      R.removeObj(o.mesh); o.mesh = null;
      sparks(o.x, o.z, 0xd0c8b0, 8);
      const r = Math.random();
      if (r < 0.3) spawnDrop({ gold: goldAmt(lv.mlvl) }, o.x, o.z);
      else if (r < 0.45) spawnDrop({ pot: pickPot() }, o.x, o.z);
      else if (r < 0.5) spawnDrop({ item: genItem(lv.mlvl, { mf: P.s.mf }) }, o.x, o.z);
      SFX.play('break');
      break;
    }
    case 'shrine': {
      if (o.used) return; o.used = true;
      const sh = SHRINES.find(s => s.id === o.shrine);
      if (sh.id === 'well') { P.hp = P.s.maxHp; P.mp = P.s.maxMp; P.poison = null; }
      else { P.buffs = P.buffs.filter(b => b.id !== sh.id); P.buffs.push({ id: sh.id, n: sh.n, t: sh.t, eff: sh.eff }); calcStats(); }
      o.mesh.userData.lamp.material.color.setHex(0x303030);
      UI.banner(sh.n, sh.d);
      SFX.play('shrine');
      break;
    }
  }
}

// ============================================================
//  毎フレーム
// ============================================================
function update(dt) {
  G.t += dt;
  const lv = G.level;
  screenHover();
  updatePlayer(dt);
  updateFairies(dt);
  updateMinions(dt);
  updateFlow();
  for (const m of lv.mons) updateMon(m, dt);
  separate();
  updateProjs(dt);
  updateHazards(dt);
  updateTraps(dt);
  updateFx(dt);
  // 死体を片づける
  for (let i = lv.mons.length - 1; i >= 0; i--) { const m = lv.mons[i]; if (m.dead && m.deadT > 2.5) { R.removeObj(m.mesh); lv.mons.splice(i, 1); } }
  // 地面の物の回転など
  for (const o of lv.objs) {
    if (!o.mesh) continue;
    const u = o.mesh.userData;
    if (u.spin) u.spin.rotation.z = G.t * 1.5;
    if (u.pulse) u.pulse.material.opacity = 0.4 + Math.sin(G.t * 4) * 0.15;
    if (u.flame) u.flame.scale.set(0.25 + Math.sin(G.t * 13 + o.x) * 0.03, 0.45 + Math.sin(G.t * 17 + o.z) * 0.07, 0.25);
    if (o.kind === 'npc') { R.animate(o.mesh, 'idle', G.t + o.x, 0); if (dist2(o, P) < 25) o.mesh.rotation.y = Math.atan2(P.x - o.x, P.z - o.z); }
  }
  // 探索済み
  const m = lv.map, px = Math.floor(P.x), pz = Math.floor(P.z);
  for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) if (dx * dx + dy * dy <= 64) { const x = px + dx, y = pz + dy; if (x >= 0 && y >= 0 && x < m.w && y < m.h) lv.explored[x + y * m.w] = 1; }
  // ボス登場
  if (lv.bossRoom && !lv.bossIntro && dist(P, lv.bossRoom) < 11) {
    lv.bossIntro = true;
    const bosses = lv.mons.filter(b => b.boss && !b.dead);
    if (bosses.length) {
      bosses.forEach(b => b.aggro = true);
      const b0 = bosses[0];
      BGM.play('boss');
      UI.bossIntro(b0);
      SFX.play('boss');
    }
  }
  // 中ボスの間: 捕まった仲間の「くっ、殺せ！」
  if (lv.midRoom && !lv.midIntro && dist(P, lv.midRoom) < 11) {
    lv.midIntro = true;
    const mb = lv.mons.find(o => o.mid && !o.dead);
    if (mb) {
      mb.aggro = true; BGM.play('boss'); SFX.play('boss');
      UI.bossIntro(mb);
      const cage = lv.objs.find(o => o.kind === 'cage' && !o.used);
      if (cage) { const fd = FAIRY[cage.fairy]; setTimeout(() => UI.speech(fd.n, fd.capt), 4500); }
    }
  }
  // 画面
  R.updateWalls(P.x, P.z);
  let cx = P.x, cz = P.z;
  if (G.shake > 0) { G.shake -= dt; cx += rnd(-0.12, 0.12) * G.shake * 4; cz += rnd(-0.12, 0.12) * G.shake * 4; }
  R.setCamera(cx, cz);
}
function shake(t) { G.shake = Math.max(G.shake || 0, t); }

function updatePlayer(dt) {
  const s = P.s;
  if (P.dead) { P.deadT += dt; const k = Math.min(1, P.deadT / 0.5); P.mesh.rotation.z = k * 1.5; P.mesh.position.y = 0; return; }
  // 回復・状態
  if (P.healQ > 0) { const h = Math.min(P.healQ, s.maxHp * 0.4 * dt / 1.2 + 20 * dt); P.healQ -= h; P.hp = Math.min(s.maxHp, P.hp + h); }
  if (P.manaQ > 0) { const h = Math.min(P.manaQ, s.maxMp * 0.6 * dt / 1.2 + 10 * dt); P.manaQ -= h; P.mp = Math.min(s.maxMp, P.mp + h); }
  P.hp = Math.min(s.maxHp, P.hp + s.regen * dt);
  P.mp = Math.min(s.maxMp, P.mp + (s.maxMp * 0.022 + s.ene * 0.02) * (1 + s.mpRegenPct / 100) * dt);
  if (P.potCd > 0) P.potCd -= dt;
  if (P.invuln > 0) P.invuln -= dt;
  if (P.slowT > 0) P.slowT -= dt;
  if (P.flash > 0) P.flash -= dt;
  if (P.poison) { P.hp -= P.poison.dps * dt; P.poison.t -= dt; if (P.poison.t <= 0) P.poison = null; if (P.hp <= 0) { playerDie(); return; } }
  let bchg = false;
  for (const b of P.buffs) { if (b.t > 0) { b.t -= dt; if (b.t <= 0) bchg = true; } }
  if (bchg) { P.buffs = P.buffs.filter(b => b.t > 0); calcStats(); UI.refresh(); }
  const spd = s.speed * (P.slowT > 0 ? 0.6 : 1);
  P.walking = false;
  let animSt = 'idle', animP = 0;

  // 動作中
  const a = P.act;
  if (a) {
    a.t += dt;
    if (a.type === 'swing') {
      const p = a.t / a.dur;
      if (!a.done && p >= a.hitAt) { a.done = true; meleeHit(a); }
      animSt = 'attack'; animP = Math.min(1, p);
      if (p >= 1) P.act = null;
    } else if (a.type === 'cast') {
      const p = a.t / a.dur;
      if (!a.done && a.t >= a.at) { a.done = true; a.fn(); }
      animSt = a.anim === 'swing' ? 'attack' : a.anim === 'slam' ? 'cast' : 'cast'; animP = Math.min(1, p);
      if (p >= 1) P.act = null;
    } else if (a.type === 'dash') {
      const p = Math.min(1, a.t / a.dur);
      P.x = a.fx + (a.tx - a.fx) * p; P.z = a.fz + (a.tz - a.fz) * p;
      for (const m of G.level.mons) if (!m.dead && !a.hit.has(m) && dist(m, P) < P.r + m.r + (a.hitR || 0.9)) { a.hit.add(m); damageMon(m, rollPlayerDmg(a.mult || 1.0 + 0.2 * a.lv), { arBonus: 0.5, kb: a.kb || 0 }); }
      if (Math.random() < 0.6) sparks(P.x, P.z, a.col || 0xc0e0ff, 1);
      animSt = 'attack'; animP = 0.45;
      if (p >= 1) { P.act = null; if (a.end) a.end(); }
    } else if (a.type === 'spin') {
      if (!isHeld(a.btn)) { P.act = null; }
      else {
        a.mpT -= dt;
        if (a.mpT <= 0) { if (P.mp < SKILL.spin.mp) { P.act = null; throttledMsg('mana', 'マナが足りない', 'warn'); } else { P.mp -= SKILL.spin.mp; a.mpT = 0.5; } }
        const gx = G.mouse.gx, gz = G.mouse.gz;
        const dx = gx - P.x, dz = gz - P.z, d = Math.hypot(dx, dz);
        if (d > 0.4) { const v = Math.min(d, 4.6 * dt); moveEnt(P, dx / d * v, dz / d * v, false); }
        a.tick -= dt;
        if (a.tick <= 0) {
          a.tick = 0.3;
          G.fx.push({ t: 0, dur: 0.25, mesh: R.fxRing(P.x, P.z, 0xc0d8ff, 1.9, 0.7), grow: 0 });
          let any = false;
          for (const m of G.level.mons) if (!m.dead && dist(m, P) < 1.9 + m.r) { damageMon(m, rollPlayerDmg(0.7 + 0.12 * a.lv), {}); any = true; }
          SFX.play('swing');
        }
        P.mesh.rotation.y += dt * 22;
        animSt = 'spin';
      }
    }
  }
  if (!P.act && P.queued) {
    const q = P.queued; P.queued = null;
    if (G.t < q.until) useSkill(q.id, q.btn);
  }
  if (!P.act) {
    // くり返し(押しっぱなし)
    if (P.repeat && !P.order) {
      if (!isHeld(P.repeat.btn)) P.repeat = null;
      else if (P.repeat.id === '_basic') startSwing(null, null, dirTo(G.mouse.gx, G.mouse.gz));
      else useSkill(P.repeat.id, P.repeat.btn);
    }
  }
  if (!P.act) {
    const o = P.order;
    if (o) {
      if (o.type === 'move') {
        if (isHeld(o.btn)) { o.x = G.mouse.gx; o.z = G.mouse.gz; }
        if (walkTo(o.x, o.z, dt, spd, 0.15)) { if (!isHeld(o.btn)) P.order = null; }
      } else if (o.type === 'attack') {
        const m = o.target;
        if (!m || m.dead) { P.order = null; P.path = null; }
        else {
          const reach = P.r + m.r + 1.0 + (P.s.reach || 0);   // ライダーのランスは少し遠くまで届く
          if (dist(P, m) <= reach && los(P.x, P.z, m.x, m.z)) {
            P.path = null;
            startSwing(m, o.skill, dirTo(m.x, m.z));
            if (!isHeld(o.btn)) P.order = null;
          } else walkTo(m.x, m.z, dt, spd, reach * 0.8);
        }
      } else if (o.type === 'interact') {
        const t = o.obj;
        if (t.drop) {
          if (walkTo(t.x, t.z, dt, spd, 0.7)) { P.order = null; if (G.level.drops.includes(t.drop)) pickUp(t.drop); }
        } else if (walkTo(t.x, t.z, dt, spd, t.kind === 'npc' ? 1.6 : t.kind === 'gate' ? 1.8 : 1.2)) { P.order = null; P.path = null; interact(t); }
      }
    }
  }
  if (P.walking) animSt = 'walk';
  P.mesh.userData.run = P.walking || !!(P.act && P.act.type === 'dash');
  // 金や薬は踏めば拾う
  for (const d of G.level.drops.slice()) if ((d.gold || d.pot) && G.t - d.bornT > 0.4 && dist2(d, P) < 0.5) pickUp(d);
  // 向きと見た目
  if (!(P.act && P.act.type === 'spin')) {
    const want = Math.atan2(P.dir.x, P.dir.z);
    let cur = P.mesh.rotation.y, df = want - cur;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    P.mesh.rotation.y = cur + df * Math.min(1, dt * 18);
  }
  P.animT += dt;
  P.mesh.position.set(P.x, 0, P.z);
  R.animate(P.mesh, animSt, P.animT, animP);
  R.setEm(P.mesh, P.flash > 0 ? 0x801010 : P.invuln > 0 && P.act && P.act.type === 'dash' ? 0x203050 : 0);
}
// 目的地へ歩く。着いたら true
function walkTo(tx, tz, dt, spd, stopD) {
  const d = Math.hypot(tx - P.x, tz - P.z);
  if (d <= stopD) { P.path = null; return true; }
  P.pathT -= dt;
  const direct = d < 2.5 ? canWalkLine(P.x, P.z, tx, tz, P.r * 0.9) : false;
  if (direct) P.path = [{ x: tx, z: tz }];
  else if (!P.path || P.pathT <= 0 || !P.pathGoal || Math.hypot(P.pathGoal.x - tx, P.pathGoal.z - tz) > 0.8) {
    P.path = findPath(P.x, P.z, tx, tz); P.pathT = 0.25; P.pathGoal = { x: tx, z: tz };
    if (!P.path) { P.order = null; return false; }
  }
  if (!P.path.length) { P.path = null; return d <= stopD + 0.3; }
  const wp = P.path[0];
  const dx = wp.x - P.x, dz = wp.z - P.z, dd = Math.hypot(dx, dz);
  if (dd < 0.12) { P.path.shift(); return P.path.length === 0 && d <= stopD + 0.2; }
  const v = Math.min(dd, spd * dt);
  const mx = dx / dd * v, mz = dz / dd * v;
  const moved = moveEnt(P, mx, mz, true);
  face({ x: dx / dd, z: dz / dd });
  P.walking = moved;
  if (!moved) { P.stuckT = (P.stuckT || 0) + dt; if (P.stuckT > 0.4) { P.stuckT = 0; P.path = null; P.pathT = 0; } } else P.stuckT = 0;
  return false;
}
function meleeHit(a) {
  if (isNecro()) {
    // 杖から魔法弾(1体に当たる)
    const t = a.target && !a.target.dead ? a.target : null;
    const ang = t ? Math.atan2(t.z - P.z, t.x - P.x) : Math.atan2(P.dir.z, P.dir.x);
    const pk = rollPlayerDmg(1);
    const pkt = Object.assign({}, pk, { phys: 0, magic: pk.phys });   // 武器の物理ダメージを魔法として撃つ
    const mesh = R.fxBall(0x80ff90, 0.16);
    G.projs.push({ x: P.x + Math.cos(ang) * 0.5, z: P.z + Math.sin(ang) * 0.5, vx: Math.cos(ang) * 14, vz: Math.sin(ang) * 14, life: 0.6, r: 0.35, from: 'p', pierce: new Set(), pkt, mesh, y: 1.1, single: true });
    return;
  }
  const reach = P.r + 1.15 + (P.s.reach || 0);
  let targets = [];
  if (a.skill === 'thrust') {
    // 突き: まっすぐ前の敵すべて
    const tl = skLv('thrust');
    if (a.target && !a.target.dead) face(dirTo(a.target.x, a.target.z));
    const ang0 = Math.atan2(P.dir.z, P.dir.x);
    G.fx.push({ t: 0, dur: 0.18, mesh: R.fxArc(P.x, P.z, ang0, 3.3, 0xffd0a0, 0.35), fade: true });
    for (const m of G.level.mons) {
      if (m.dead) continue;
      const rx = m.x - P.x, rz = m.z - P.z, along = rx * P.dir.x + rz * P.dir.z, side = Math.abs(rx * P.dir.z - rz * P.dir.x);
      if (along > 0 && along < 3.2 + m.r && side < 0.55 + m.r) damageMon(m, rollPlayerDmg(1.4 + 0.15 * tl), { arBonus: 0.2 + 0.05 * tl, kb: 0.5 });
    }
    return;
  }
  if (a.target && !a.target.dead && dist(P, a.target) <= reach + a.target.r + 0.35) targets = [a.target];
  else {
    let best = null, bd = 1e9;
    for (const m of G.level.mons) {
      if (m.dead) continue;
      const d = dist(P, m);
      if (d > reach + m.r) continue;
      const dot = ((m.x - P.x) * P.dir.x + (m.z - P.z) * P.dir.z) / (d || 1);
      if (dot < 0.35) continue;
      if (d < bd) { bd = d; best = m; }
    }
    if (best) targets = [best];
  }
  const ang = Math.atan2(P.dir.z, P.dir.x);
  const isLance = P.eq.weapon && BASES[P.eq.weapon.base].wt === 'lance';
  G.fx.push({ t: 0, dur: 0.16, mesh: R.fxArc(P.x, P.z, ang, 1.6 + (P.s.reach || 0), a.skill ? 0xffc080 : 0xffffff, isLance ? 0.6 : 2.2), fade: true });
  const lv = a.skill ? skLv(a.skill) : 0;
  const mul = a.skill === 'bash' ? 1.5 + 0.15 * lv : a.skill === 'scoop' ? 1.4 + 0.15 * lv : 1;
  for (const m of targets) {
    damageMon(m, rollPlayerDmg(mul), { arBonus: a.skill ? 0.2 + 0.05 * lv : 0, kb: a.skill ? 0.9 : 0 });
  }
}

// ---------- 敵の動き ----------
function updateMon(m, dt) {
  const mesh = m.mesh;
  if (!mesh) return;
  if (m.dead) {
    m.deadT += dt;
    if (m.fell) {   // 落とし穴に落ちた: くるくる回りながら沈む
      mesh.position.set(m.fx, -m.deadT * m.deadT * 6, m.fz); mesh.rotation.y += dt * 12;
      if (m.deadT > 0.8) mesh.visible = false;
      return;
    }
    const k = Math.min(1, m.deadT / 0.4);
    mesh.rotation.z = k * 1.45; mesh.position.y = 0;
    if (m.deadT > 1.6) R.setOpacity(mesh, Math.max(0, 1 - (m.deadT - 1.6) / 0.9));
    return;
  }
  const d = dist(m, P);
  m.animT += dt;
  if (m.flash > 0) m.flash -= dt;
  if (m.slowT > 0) m.slowT -= dt;
  if (m.deepSlowT > 0) m.deepSlowT -= dt;
  if (m.poison) { m.hp -= m.poison.dps * dt; m.poison.t -= dt; if (m.poison.t <= 0) m.poison = null; if (m.hp <= 0) { killMon(m); return; } }
  for (const k in m.abilCd) m.abilCd[k] -= dt;
  m.cdT -= dt;
  m.walking = false;
  let animSt = 'idle', animP = 0;
  // 遠くは止めておく(読み込んだモデルの敵は、描くのもやめる)
  if (m.def.shape === 'model') mesh.visible = d < 22;
  if (d > 26 && !m.boss) { mesh.position.set(m.x, 0, m.z); return; }
  if (!m.aggro && G.level.kind !== 'town') {
    if (d < 9.5 && los(m.x, m.z, P.x, P.z) && !P.dead) { m.aggro = true; alertPack(m); }
    else for (const mn of G.minions) if (!mn.dead && ((mn.kind === 'lure' && dist(m, mn) < 10) || (dist(m, mn) < 7 && los(m.x, m.z, mn.x, mn.z)))) { m.aggro = true; alertPack(m); break; }
  }
  if (m.curseT > 0) m.curseT -= dt;
  // 狙う相手: 自分か、自分より近くにいるしもべ
  if (!m.tgt || m.tgt.dead || (m.tgtT = (m.tgtT || 0) - dt) <= 0) { m.tgtT = 0.8 + Math.random() * 0.5; m.tgt = pickTarget(m); }
  const T = m.tgt && !m.tgt.dead ? m.tgt : P;
  m.T = T;
  const dT = dist(m, T);
  const anyTarget = !P.dead || G.minions.some(mn => !mn.dead);
  if (m.stunT > 0) { m.stunT -= dt; m.state = 'idle'; }
  else if (m.aggro && anyTarget && !(T === P && P.dead)) {
    const spd = m.spd * (m.deepSlowT > 0 ? 0.3 : m.slowT > 0 ? 0.5 : 1);
    if (m.state === 'windup') {
      m.stateT -= dt;
      animSt = m.pending && m.pending !== 'melee' ? 'cast' : 'attack'; animP = 1 - m.stateT / m.stateDur;
      if (m.state === 'windup' && m.pending !== 'charge') faceMon(m, T.x, T.z, dt);
      if (m.stateT <= 0) doMonAction(m, m.pending);
    } else if (m.state === 'charge') {
      m.stateT -= dt;
      const v = 11 * dt;
      const ok = moveEnt(m, m.cvx * v, m.cvz * v);
      animSt = 'walk'; m.walking = true;
      if (!m.chargeHit) {
        if (!P.dead && dist(m, P) < m.r + P.r + 0.4) { m.chargeHit = true; hitPlayer(monPkt(m, 1.5), m, true); }
        else { const hm = G.minions.find(mn => !mn.dead && dist(m, mn) < m.r + mn.r + 0.4); if (hm) { m.chargeHit = true; hitMinion(hm, monPkt(m, 1.5)); } }
      }
      if (m.stateT <= 0 || !ok) { m.state = 'recover'; m.stateT = 0.5; m.stateDur = 0.5; }
    } else if (m.state === 'recover') {
      m.stateT -= dt; animSt = 'attack'; animP = 0.6 + 0.4 * (1 - m.stateT / m.stateDur);
      if (m.stateT <= 0) m.state = 'idle';
    } else {
      // 行動を選ぶ(ボスの技は剣士・術者本人をねらう)
      const ai = m.def.ai;
      const reach = m.r + T.r + 0.45 + 0.1 * m.def.sz;
      const see = dT < 14 && los(m.x, m.z, T.x, T.z);
      let acted = false;
      if (ai === 'boss') acted = !P.dead && bossChoose(m, d, d < 14 && los(m.x, m.z, P.x, P.z));
      else if (ai === 'charger' && see && dT > 3 && dT < 8 && (m.abilCd.charge || 0) <= 0) { startMonAction(m, 'charge', 0.55); m.abilCd.charge = 4; acted = true; }
      else if ((ai === 'ranged' || ai === 'caster') && see && dT <= (m.def.rng || 6) && m.cdT <= 0) { startMonAction(m, 'shoot', 0.45); acted = true; }
      if (!acted) {
        if (dT <= reach) {
          faceMon(m, T.x, T.z, dt);
          if (m.cdT <= 0) startMonAction(m, 'melee', m.mods.includes('fast') ? 0.25 : 0.35);
        } else if ((ai === 'ranged' || ai === 'caster') && see && dT < 3.2) {
          // 近すぎる → 下がる
          const dx = m.x - T.x, dz = m.z - T.z;
          if (moveEnt(m, dx / dT * spd * dt, dz / dT * spd * dt)) { m.walking = true; faceMon(m, m.x + dx, m.z + dz, dt); }
        } else if ((ai === 'ranged' || ai === 'caster') && see && dT <= (m.def.rng || 6)) {
          faceMon(m, T.x, T.z, dt);
        } else {
          chase(m, dt, spd, dT, see, T);
        }
      }
      animSt = m.walking ? 'walk' : 'idle';
    }
  } else if (m.state === 'windup' || m.state === 'charge') m.state = 'idle';
  mesh.position.set(m.x, 0, m.z);
  mesh.rotation.y = m.face == null ? mesh.rotation.y : m.face;
  // 読み込んだモデルの敵は、離れているほど動きの計算を間引く
  let doAnim = true;
  if (m.def.shape === 'model' && !m.boss && !m.mid) { m.lod = ((m.lod || 0) + 1) % 3; doAnim = d < 9 || m.lod === 0; }
  if (doAnim && mesh.visible) R.animate(mesh, animSt, m.animT, animP);
  const hov = G.hover.mon === m;
  R.setEm(mesh, m.flash > 0 ? 0x902020 : hov ? 0x404040 : m.curseT > 0 ? 0x381048 : m.slowT > 0 ? 0x103060 : mesh.userData.baseEm);
}
function faceMon(m, x, z, dt) {
  const want = Math.atan2(x - m.x, z - m.z);
  let cur = m.face == null ? want : m.face, df = want - cur;
  while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
  m.face = cur + df * Math.min(1, dt * 12);
}
function pickTarget(m) {
  // チーズのおとりが近ければ、ボス以外はそちらへ
  if (!m.boss && !m.mid) { const lure = G.minions.find(mn => mn.kind === 'lure' && !mn.dead && dist(mn, m) < 10); if (lure) return lure; }
  let best = P.dead ? null : P, bd = P.dead ? 1e9 : dist(m, P);
  for (const mn of G.minions) {
    if (mn.dead) continue;
    const d = dist(m, mn);
    if (d < bd * 0.85 && d < 10) { best = mn; bd = d; }
  }
  return best;
}
function chase(m, dt, spd, d, see, T) {
  T = T || P;
  let tx, tz;
  if (see && d < 7 && canWalkLine(m.x, m.z, T.x, T.z, m.r * 0.9)) { tx = T.x; tz = T.z; }
  else { const st = flowStep(m); if (!st) { if (see) { tx = T.x; tz = T.z; } else return; } else { tx = st.x; tz = st.z; } }
  const dx = tx - m.x, dz = tz - m.z, l = Math.hypot(dx, dz) || 1;
  const v = Math.min(l, spd * dt);
  if (moveEnt(m, dx / l * v, dz / l * v)) m.walking = true;
  faceMon(m, tx, tz, dt);
}
function startMonAction(m, act, dur) { m.state = 'windup'; m.pending = act; m.stateT = dur; m.stateDur = dur; }
function monPkt(m, mult) {
  const base = rnd(m.dmg[0], m.dmg[1]) * (mult || 1);
  const p = { phys: base, fire: 0, cold: 0, light: 0, poison: 0 };
  if (m.mods.includes('fire')) p.fire += base * 0.5;
  if (m.mods.includes('cold')) p.cold += base * 0.4;
  if (m.mods.includes('light')) p.light += rnd(0.1, 1.2) * base * 0.6;
  if (m.def.el && m.def.ai !== 'caster' && m.def.ai !== 'boss' && m.def.ai !== 'ranged') { p[m.def.el] += p.phys * 0.5; p.phys *= 0.5; }
  return p;
}
function monBoltPkt(m, mult) {
  const base = rnd(m.dmg[0], m.dmg[1]) * (mult || 1);
  const p = { phys: 0, fire: 0, cold: 0, light: 0, poison: 0 };
  if (m.def.el) p[m.def.el] = base; else p.phys = base;
  return p;
}
function doMonAction(m, act) {
  m.state = 'recover'; m.stateT = 0.3; m.stateDur = 0.3;
  m.cdT = m.cd * rnd(0.85, 1.2);
  const d = dist(m, P);
  const T = m.T && !m.T.dead ? m.T : P;
  switch (act) {
    case 'melee': {
      const reach = m.r + T.r + 0.45 + 0.1 * m.def.sz;
      // 近くを飛ぶ仲間を叩くこともある
      const nf = fairiesNear(m.x, m.z, reach + 0.3);
      if (nf.length && Math.random() < 0.35) hitFairy(pick(nf), monPkt(m));
      else if (dist(m, T) <= reach + 0.45) { if (T === P) hitPlayer(monPkt(m), m, true); else hitMinion(T, monPkt(m)); }
      break;
    }
    case 'shoot': {
      const isBolt = m.def.ai === 'caster';
      shootAt(m, T.x, T.z, isBolt ? monBoltPkt(m) : (m.def.el ? monBoltPkt(m, 0.9) : monPkt(m)), m.def.proj || 0xffffff, isBolt ? 8 : 12, !isBolt);
      break;
    }
    case 'charge': {
      const dx = T.x - m.x, dz = T.z - m.z, l = Math.hypot(dx, dz) || 1;
      m.cvx = dx / l; m.cvz = dz / l; m.state = 'charge'; m.stateT = Math.min(0.9, (l + 1.5) / 11); m.chargeHit = false;
      m.face = Math.atan2(dx, dz);
      break;
    }
    default: bossAction(m, act, d);
  }
}
function shootAt(m, tx, tz, pkt, col, speed, arrow, ang) {
  const a = ang != null ? ang : Math.atan2(tz - m.z, tx - m.x);
  const mesh = arrow ? R.fxArrow(col) : R.fxBall(col, 0.22);
  const y = Math.min(1.6, m.height * 0.55);
  const pr = { x: m.x + Math.cos(a) * m.r, z: m.z + Math.sin(a) * m.r, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, life: 14 / speed, r: 0.3, from: 'm', pkt, src: m, mesh, y };
  mesh.rotation.y = Math.atan2(pr.vx, pr.vz);
  G.projs.push(pr);
}

// ボス
const ABIL_CD = { slam: 6, summon: 13, charge: 5, nova: 7, bolt: 2.4, teleport: 8, firefield: 9, poisonfield: 9, clones: 16 };
function bossChoose(m, d, see) {
  const list = shuffle(m.def.abil.slice());
  for (const ab of list) {
    if ((m.abilCd[ab] || 0) > 0) continue;
    let ok = false, wind = 0.6;
    switch (ab) {
      case 'slam': ok = d < 3.8; wind = 0.9; break;
      case 'charge': ok = see && d > 3 && d < 10; wind = 0.55; break;
      case 'teleport': ok = d > 7 || Math.random() < 0.01; wind = 0.4; break;
      case 'summon': ok = see && G.level.mons.filter(o => o.summoned && !o.dead).length < 6; wind = 0.8; break;
      case 'clones': ok = see && G.level.mons.filter(o => o.clone && !o.dead).length === 0; wind = 0.8; break;
      case 'nova': ok = d < 9; wind = 0.6; break;
      case 'bolt': ok = see && d < 11; wind = 0.4; break;
      case 'firefield': case 'poisonfield': ok = see && d < 11; wind = 0.5; break;
    }
    if (!ok) continue;
    m.abilCd[ab] = ABIL_CD[ab] * rnd(0.8, 1.2) * (m.hp < m.maxHp * 0.4 ? 0.7 : 1);
    startMonAction(m, ab, wind);
    if (ab === 'slam') { m.tele = R.fxRing(m.x, m.z, 0xff2020, 3.4); G.fx.push({ t: 0, dur: wind, mesh: m.tele, grow: 0 }); G.fx.push({ t: 0, dur: wind, mesh: R.fxDisc(m.x, m.z, 0xff0000, 3.4, 0.15), op: 0.2 }); }
    return true;
  }
  return false;
}
function bossAction(m, act, d) {
  const lv = G.level;
  switch (act) {
    case 'slam':
      G.fx.push({ t: 0, dur: 0.5, mesh: R.fxRing(m.x, m.z, 0xff8040, 0.5), grow: 4 });
      if (d < 3.4 + P.r) hitPlayer(monPkt(m, 1.8), m, false);
      fairiesNear(m.x, m.z, 3.4).forEach(f => hitFairy(f, monPkt(m, 1.2)));
      G.minions.filter(mn => !mn.dead && dist(mn, m) < 3.4 + mn.r).forEach(mn => hitMinion(mn, monPkt(m, 1.8)));
      shake(0.35); SFX.play('slam');
      break;
    case 'nova': {
      const n = m.key === 'b_daiou' ? 20 : 14;
      const off = Math.random();
      for (let i = 0; i < n; i++) shootAt(m, 0, 0, monBoltPkt(m, 0.8), m.def.proj || 0xff4040, 7, false, (i + off) / n * Math.PI * 2);
      SFX.play('nova');
      break;
    }
    case 'bolt': {
      const base = Math.atan2(P.z - m.z, P.x - m.x);
      for (const k of [-0.25, 0, 0.25]) shootAt(m, 0, 0, monBoltPkt(m, 0.9), m.def.proj || 0xff4040, 10, false, base + k);
      break;
    }
    case 'summon': {
      const key = m.def.summon || pick(HELLS[lv.h].mons);
      for (let i = 0; i < 4; i++) {
        const p = findFree(m.x + rnd(-2.5, 2.5), m.z + rnd(-2.5, 2.5), 0.4);
        const s = makeMon(key, lv.mlvl, 0, p.x, p.z, { pack: 'boss' });
        s.aggro = true; s.summoned = true; s.xp *= 0.3;
        lv.mons.push(s); s.mesh = R.makeMonster(s.def, 0); R.addToLevel(s.mesh); s.mesh.position.set(s.x, 0, s.z);
        sparks(p.x, p.z, 0x8000ff, 6);
      }
      UI.msg(`${m.name} が手下を呼び寄せた！`, 'warn');
      break;
    }
    case 'clones': {
      for (let i = 0; i < 3; i++) {
        const p = findFree(m.x + rnd(-4, 4), m.z + rnd(-4, 4), 0.8);
        const c = makeMon(m.key, m.lvl - 2, 0, p.x, p.z, { pack: 'boss', name: m.name });
        c.maxHp = c.hp = Math.round(m.maxHp * 0.08); c.clone = true; c.aggro = true; c.boss = false; c.xp = 0; c.def = Object.assign({}, m.def, { abil: ['bolt'], boss: 0 });
        c.dmg = m.dmg.map(v => v * 0.4);
        lv.mons.push(c); c.mesh = R.makeMonster(c.def, 0); R.addToLevel(c.mesh); c.mesh.position.set(c.x, 0, c.z);
        c.def.ai = 'caster';
      }
      // 本物も移る
      const p = findFree(m.x + rnd(-4, 4), m.z + rnd(-4, 4), 0.8); m.x = p.x; m.z = p.z;
      SFX.play('portal');
      break;
    }
    case 'teleport': {
      const a = Math.random() * Math.PI * 2;
      const p = findFree(P.x + Math.cos(a) * 4.5, P.z + Math.sin(a) * 4.5, m.r);
      sparks(m.x, m.z, 0xa060ff, 8);
      m.x = p.x; m.z = p.z;
      sparks(m.x, m.z, 0xa060ff, 8);
      SFX.play('portal');
      break;
    }
    case 'charge': {
      const dx = P.x - m.x, dz = P.z - m.z, l = Math.hypot(dx, dz) || 1;
      m.cvx = dx / l; m.cvz = dz / l; m.state = 'charge'; m.stateT = Math.min(1.1, (l + 2) / 11); m.chargeHit = false;
      m.face = Math.atan2(dx, dz);
      break;
    }
    case 'firefield': case 'poisonfield': {
      const el = act === 'firefield' ? 'fire' : 'poison';
      const col = el === 'fire' ? 0xff4000 : 0x60ff20;
      const n = m.key === 'b_daiou' ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const x = P.x + (i ? rnd(-3.5, 3.5) : 0), z = P.z + (i ? rnd(-3.5, 3.5) : 0);
        const hz = { x, z, r: 1.3, t: 0, delay: 0.9, dur: 4.5, dps: (m.dmg[0] + m.dmg[1]) * 0.45, el };
        hz.mesh = R.fxDisc(x, z, col, hz.r, 0.18);
        G.hazards.push(hz);
      }
      break;
    }
  }
}

// ---------- 罠師の罠(落とし穴・トリモチ・爆竹) ----------
G.traps = [];
// 罠のダメージ: レベルと気力で強くなる(武器には左右されない)
function trapDmg(mult) { return (6 + P.level * 4) * (1 + P.s.ene / 100) * (1 + (P.s.trapPct || 0) / 100) * mult; }
function removeTrap(t) { R.removeObj(t.mesh); const i = G.traps.indexOf(t); if (i >= 0) G.traps.splice(i, 1); }
function fallInPit(m, t) {
  t.left--;
  const lv = t.lv;
  if (!m.tier && !m.boss && !m.mid) {
    // ふつうのネズミは落ちたらおしまい
    m.fell = true; m.fx = t.x + (m.x - t.x) * 0.3; m.fz = t.z + (m.z - t.z) * 0.3;
    floater(m.x, m.height, m.z, 'ヒューン…', 'crit');
    killMon(m);
  } else {
    const k = m.boss || m.mid ? 0.5 : 1;
    damageMon(m, { phys: trapDmg(2 + 0.3 * lv) * k, fire: 0, cold: 0, light: 0, poison: 0 }, { noMiss: true });
    m.pitCd = G.t + 3;
    if (!m.dead) { m.stunT = Math.max(m.stunT, (m.boss || m.mid) ? 1.0 : 2.5); m.x = t.x; m.z = t.z; }
  }
  sparks(t.x, t.z, 0x8a6a3a, 8);
  SFX.play('break');
  if (t.left <= 0) removeTrap(t);
}
function updateTraps(dt) {
  const lv = G.level;
  for (const t of G.traps.slice()) {
    t.life -= dt;
    if (t.type === 'pit') {
      for (const m of lv.mons) {
        if (m.dead || m.def.shape === 'fly' || m.def.shape === 'ghost') continue;   // 飛ぶ敵・おばけは落ちない
        if ((m.pitCd || 0) > G.t) continue;
        if (Math.hypot(m.x - t.x, m.z - t.z) < t.r + m.r * 0.3) { fallInPit(m, t); if (!G.traps.includes(t)) break; }
      }
      if (t.mesh && t.life < 3) t.mesh.visible = Math.floor(t.life * 6) % 2 === 0;
    } else if (t.type === 'goo') {
      for (const m of lv.mons) if (!m.dead && Math.hypot(m.x - t.x, m.z - t.z) < t.r + m.r * 0.5) {
        if (m.boss || m.mid) m.slowT = Math.max(m.slowT, 0.3); else { m.deepSlowT = Math.max(m.deepSlowT || 0, 0.3); m.slowT = Math.max(m.slowT, 0.3); }
      }
      if (t.mesh) t.mesh.material.opacity = 0.4 * Math.min(1, t.life);
    } else if (t.type === 'bomb') {
      // 投げた爆竹が放物線で飛ぶ
      const k = 1 - t.life / 0.7;
      if (t.mesh) { t.mesh.position.set(t.fx0 + (t.x - t.fx0) * Math.min(1, k * 1.6), 0.3 + Math.sin(Math.min(1, k * 1.6) * Math.PI) * 1.5, t.fz0 + (t.z - t.fz0) * Math.min(1, k * 1.6)); t.mesh.rotation.z += dt * 15; }
      if (t.life <= 0) {
        G.fx.push({ t: 0, dur: 0.4, mesh: R.fxRing(t.x, t.z, 0xffa020, 0.5), grow: t.r * 1.2 });
        G.fx.push({ t: 0, dur: 0.3, mesh: R.fxDisc(t.x, t.z, 0xff6020, t.r, 0.5), fade: true, op: 0.5 });
        sparks(t.x, t.z, 0xffd040, 14);
        for (const m of lv.mons) if (!m.dead && Math.hypot(m.x - t.x, m.z - t.z) < t.r + m.r) {
          damageMon(m, { phys: 0, fire: trapDmg(1.4 + 0.2 * t.lv), cold: 0, light: 0, poison: 0 }, { noMiss: true, quiet: true });
          if (!m.boss && !m.dead) m.stunT = Math.max(m.stunT, 1.0);
        }
        shake(0.15); SFX.play('slam');
      }
    }
    if (t.life <= 0 && G.traps.includes(t)) removeTrap(t);
  }
}

// 敵どうし・自分と重ならないように
function separate() {
  const ms = G.level.mons;
  for (let i = 0; i < ms.length; i++) {
    const a = ms[i]; if (a.dead || !a.aggro) continue;
    for (let j = i + 1; j < ms.length; j++) {
      const b = ms[j]; if (b.dead) continue;
      const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (rr - d) / 2 * 0.5;
      moveEnt(a, -dx / d * push, -dz / d * push); moveEnt(b, dx / d * push, dz / d * push);
    }
    const dx = a.x - P.x, dz = a.z - P.z, rr = a.r + P.r, d2 = dx * dx + dz * dz;
    if (d2 < rr * rr && d2 > 0 && !(a.state === 'charge')) { const d = Math.sqrt(d2), push = (rr - d) * 0.5; moveEnt(a, dx / d * push, dz / d * push); }
  }
}

// ---------- 飛び道具・床の罠 ----------
function updateProjs(dt) {
  const lv = G.level;
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i];
    if (p.turn) { const c = Math.cos(p.turn * dt), sn = Math.sin(p.turn * dt), vx = p.vx * c - p.vz * sn; p.vz = p.vx * sn + p.vz * c; p.vx = vx; if (p.mesh) p.mesh.rotation.y = Math.atan2(-p.vz, p.vx); }
    p.x += p.vx * dt; p.z += p.vz * dt; p.life -= dt;
    let kill = p.life <= 0 || tileAt(p.x, p.z) === T_WALL;
    if (!kill) {
      if (p.from === 'm') {
        if (!P.dead && dist2(p, P) < (p.r + P.r) ** 2) { hitPlayer(p.pkt, p.src, false); kill = true; }
        else {
          const hm = G.minions.find(mn => !mn.dead && dist2(p, mn) < (p.r + mn.r) ** 2);
          if (hm) { hitMinion(hm, p.pkt); kill = true; }
          else { const hf = fairiesNear(p.x, p.z, p.r)[0]; if (hf) { hitFairy(hf, p.pkt); kill = true; } }
        }
      } else {
        for (const m of lv.mons) {
          if (m.dead || p.pierce.has(m)) continue;
          if (dist2(p, m) < (p.r + m.r) ** 2) {
            p.pierce.add(m);
            if (p.pkt) damageMon(m, Object.assign({}, p.pkt), { noMiss: true, quiet: !!(p.fairy || p.minion), minion: p.minion || (p.fairy ? FAIRY_SRC : null) });
            else damageMon(m, rollPlayerDmg(p.mult), { arBonus: 0.3 });
            if (p.single) { kill = true; break; }
          }
        }
      }
    }
    // 真空斬の刃だけ消えていく(仲間の弾は材質を持たない Group なので触らない)
    if (p.mesh) { p.mesh.position.set(p.x, p.y, p.z); if (p.from === 'p' && p.mesh.material) p.mesh.material.opacity = Math.min(0.8, p.life * 2); }
    if (kill) { R.removeObj(p.mesh); G.projs.splice(i, 1); }
  }
}
function updateHazards(dt) {
  for (let i = G.hazards.length - 1; i >= 0; i--) {
    const h = G.hazards[i];
    h.t += dt;
    const active = h.t >= h.delay;
    if (h.mesh) h.mesh.material.opacity = active ? 0.45 + Math.sin(G.t * 10) * 0.1 : 0.12 + h.t / h.delay * 0.15;
    if (active && !h.once) for (const mn of G.minions) if (!mn.dead && dist(mn, h) < h.r) { mn.hp -= h.dps * dt * 0.6; if (mn.hp <= 0) minionDie(mn); }
    if (active && !h.once) for (const f of fairiesNear(h.x, h.z, h.r)) { const pk = { phys: 0, fire: 0, cold: 0, light: 0, poison: 0 }; pk[h.el] = h.dps * dt * 0.6; f.st.hp -= pk[h.el]; if (f.st.hp <= 0) fairyDie(f); }
    if (active && !P.dead && dist(h, P) < h.r + P.r * 0.5) {
      if (h.once) { if (!h.hit) { h.hit = true; const pk = { phys: 0, fire: 0, cold: 0, light: 0, poison: 0 }; pk[h.el] = h.dmg; hitPlayer(pk, null, false, true); } }
      else {
        const res = P.s.res[h.el] || 0;
        if (P.invuln <= 0) { P.hp -= h.dps * dt * (1 - res / 100); if (P.hp <= 0) playerDie(); }
      }
    }
    if (h.t >= h.delay + h.dur) { R.removeObj(h.mesh); G.hazards.splice(i, 1); }
  }
}
function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i];
    f.t += dt;
    const k = f.t / f.dur;
    if (f.vel) { f.mesh.position.x += f.vel.x * dt; f.mesh.position.y += f.vel.y * dt; f.mesh.position.z += f.vel.z * dt; f.vel.y -= 12 * dt; }
    if (f.grow) { const s = 0.5 + f.grow * k; f.mesh.scale.set(s, 1, s); }
    if (f.mesh.material) f.mesh.material.opacity = Math.max(0, (f.fade || f.grow || f.vel ? 1 - k : 1) * (f.op || 0.8));
    if (k >= 1) { R.removeObj(f.mesh); G.fx.splice(i, 1); }
  }
}
function sparks(x, z, col, n) {
  if (G.fx.length > 220) return;
  for (let i = 0; i < n; i++) {
    const s = R.fxSpark(col);
    s.position.set(x, 0.9, z);
    s.material.transparent = true;
    G.fx.push({ t: 0, dur: 0.4 + Math.random() * 0.2, mesh: s, vel: { x: rnd(-3, 3), y: rnd(2, 5), z: rnd(-3, 3) }, op: 1 });
  }
}

// ---------- 自分が攻撃を受ける ----------
function hitPlayer(pkt, src, melee, noMiss) {
  if (P.dead || P.invuln > 0) return;
  const s = P.s;
  const ml = src ? src.lvl : G.level.mlvl;
  if (!noMiss && src) {
    if (Math.random() > hitChance(src.ar, s.def, ml, P.level)) { floater(P.x, 1.9, P.z, '回避', 'miss'); return; }
    if (s.block && Math.random() * 100 < s.block) { floater(P.x, 1.9, P.z, '防御', 'block'); SFX.play('block'); return; }
  }
  let phys = Math.max(pkt.phys > 0 ? 1 : 0, pkt.phys - s.dr);
  const el = pkt.fire * (1 - s.res.fire / 100) + pkt.cold * (1 - s.res.cold / 100) + pkt.light * (1 - s.res.light / 100);
  let total = Math.max(1, Math.round(phys + el));
  // 骨の鎧が先に受け止める
  if (P.shield > 0) {
    const ab = Math.min(P.shield, total);
    P.shield -= ab; total -= ab;
    sparks(P.x, P.z, 0xe8e0c8, 2);
    if (total <= 0) { floater(P.x, 1.9, P.z, '吸収', 'block'); SFX.play('block'); return; }
  }
  P.hp -= total;
  if (pkt.cold > 0) P.slowT = 1.5;
  if (pkt.poison > 0) P.poison = { dps: pkt.poison * (1 - s.res.poison / 100) / 3, t: 3 };
  P.flash = 0.12;
  floater(P.x, 1.9, P.z, String(total), 'hurt');
  SFX.play('hurt');
  if (src && src.mods.includes('vamp')) src.hp = Math.min(src.maxHp, src.hp + total * 0.3);
  if (melee && src && s.thorns && !src.dead) { src.hp -= s.thorns; floater(src.x, src.height, src.z, String(s.thorns), 'dmg'); if (src.hp <= 0) killMon(src); }
  if (P.hp <= 0) playerDie();
}
function playerDie() {
  if (P.dead) return;
  P.dead = true; P.deadT = 0; P.hp = 0; P.act = null; P.order = null; P.deaths++;
  SFX.play('death');
  BGM.play(null);
  setTimeout(() => UI.showDead(), 1200);
}
function respawn() {
  const lost = Math.floor(P.gold * 0.1);
  P.gold -= lost;
  P.dead = false; P.mesh.rotation.z = 0;
  P.poison = null; P.slowT = 0; P.healQ = 0; P.manaQ = 0;
  P.buffs = []; P.shield = 0;
  clearMinions();
  calcStats();
  P.hp = P.s.maxHp; P.mp = P.s.maxMp;
  goTown();
  if (lost) UI.msg(`あわてて逃げる途中で ${lost} G を落としてしまった……`, 'warn');
}

// ---------- 浮かぶ数字 ----------
function floater(x, y, z, text, cls) { UI.floater(x, y, z, text, cls); }

// ============================================================
//  店
// ============================================================
function refreshVendor() {
  const l = Math.max(1, P.level);
  const stock = [];
  const slots = ['weapon', 'weapon', 'weapon', 'shield', 'helm', 'armor', 'armor', 'gloves', 'boots', 'belt', 'weapon', 'helm', 'shield', 'ring', 'amulet', 'boots'];
  for (const sl of slots) stock.push(genItem(l + irnd(-2, 2), { slot: sl, rarity: sl === 'ring' || sl === 'amulet' || Math.random() < 0.4 ? 1 : 0 }));
  G.vendorStock = stock;
}
function potPrice(k) { return k === 'H' ? 10 + P.level * 4 : k === 'M' ? 10 + P.level * 3 : k === 'B' ? 25 + P.level * 4 : 30 + P.level * 2; }
function gamblePrice() { return 150 + P.level * P.level * 4; }
function buyPot(k, n) {
  const key = POT_KEY[k];
  P[key] = P[key] || 0;
  n = Math.min(n, 20 - P[key]);
  if (n <= 0) { UI.msg('もう持てない(20個まで)', 'warn'); return; }
  const cost = potPrice(k) * n;
  if (P.gold < cost) { UI.msg('お金が足りない', 'warn'); SFX.play('nope'); return; }
  P.gold -= cost; P[key] += n; SFX.play('gold'); UI.refresh();
}
function buyItem(i) {
  const it = G.vendorStock[i]; if (!it) return;
  const price = itemValue(it);
  if (P.gold < price) { UI.msg('お金が足りない', 'warn'); SFX.play('nope'); return; }
  if (P.bag.length >= BAG_MAX) { UI.msg('持ち物がいっぱいだ', 'warn'); return; }
  P.gold -= price; P.bag.push(it); G.vendorStock.splice(i, 1); SFX.play('gold'); UI.refresh();
}
function gamble(slot) {
  const price = gamblePrice();
  if (P.gold < price) { UI.msg('お金が足りない', 'warn'); SFX.play('nope'); return; }
  if (P.bag.length >= BAG_MAX) { UI.msg('持ち物がいっぱいだ', 'warn'); return; }
  P.gold -= price;
  const it = genItem(P.level + irnd(-4, 4), { slot, mf: 120, ubonus: 1.6, minRarity: 1 });
  P.bag.push(it);
  UI.msg(`運試し: ${itemName(it)}`, RARITY_CLASS[it.r]);
  SFX.play(it.r >= 3 ? 'unique' : 'gold');
  UI.refresh();
}
function sellItem(idx) {
  const it = P.bag[idx]; if (!it) return;
  const v = Math.floor(itemValue(it) / 4);
  P.bag.splice(idx, 1); P.gold += v; SFX.play('gold');
  UI.msg(`${itemName(it)} を ${v} G で売った`, 'info');
  UI.refresh();
}

// ---------- 装備 ----------
function equipFromBag(idx) {
  const it = P.bag[idx]; if (!it) return;
  const b = BASES[it.base];
  if (!canEquip(it, reqView())) { UI.msg('条件が足りないので装備できない', 'warn'); SFX.play('nope'); return; }
  let slot = b.slot;
  if (slot === 'ring') slot = !P.eq.ring1 ? 'ring1' : !P.eq.ring2 ? 'ring2' : 'ring1';
  const back = [];
  if (P.eq[slot]) back.push(P.eq[slot]);
  if (b.th && P.eq.shield) back.push(P.eq.shield);
  if (slot === 'shield' && P.eq.weapon && BASES[P.eq.weapon.base].th) back.push(P.eq.weapon);
  if (P.bag.length - 1 + back.length > BAG_MAX) { UI.msg('持ち物がいっぱいだ', 'warn'); return; }
  P.bag.splice(idx, 1);
  if (b.th) delete P.eq.shield;
  if (slot === 'shield' && P.eq.weapon && BASES[P.eq.weapon.base].th) delete P.eq.weapon;
  P.eq[slot] = it;
  back.forEach(x => { if (x !== it) P.bag.push(x); });
  calcStats(); SFX.play('equip'); UI.refresh();
}
function unequip(slot) {
  const it = P.eq[slot]; if (!it) return;
  if (P.bag.length >= BAG_MAX) { UI.msg('持ち物がいっぱいだ', 'warn'); return; }
  delete P.eq[slot]; P.bag.push(it); calcStats(); SFX.play('equip'); UI.refresh();
}
function sortBag() {
  const order = ['weapon', 'shield', 'helm', 'armor', 'gloves', 'boots', 'belt', 'amulet', 'ring'];
  P.bag.sort((a, b) => order.indexOf(BASES[a.base].slot) - order.indexOf(BASES[b.base].slot) || b.r - a.r || b.ilvl - a.ilvl);
  UI.refresh();
}

// ============================================================
//  セーブ
// ============================================================
function saveGame(quiet) {
  if (!P) return;
  const keep = ['cls', 'name', 'level', 'xp', 'str', 'dex', 'vit', 'ene', 'statPts', 'skillPts', 'skills', 'hot', 'gold', 'potH', 'potM', 'potB', 'scrolls', 'mount', 'eq', 'bag', 'stash', 'wp', 'cleared', 'maxHell', 'kills', 'deaths', 'fairies', 'fairyActive', 'fairyDown', 'fstat'];
  const o = {}; keep.forEach(k => o[k] = P[k]);
  o.v = 1; o.savedAt = Date.now();
  try { localStorage.setItem(saveKey(P.cls), JSON.stringify(o)); if (!quiet) UI.msg('セーブしました', 'info'); }
  catch (e) { UI.msg('セーブできませんでした', 'warn'); }
}
// 職業ごとに別のセーブ。以前の(職業なしの)セーブは剣士のものとして読む
function saveKey(cls) { return SAVE_KEY + '_' + (cls || 'sword'); }
function loadSave(cls) {
  cls = cls || 'sword';
  try {
    let s = localStorage.getItem(saveKey(cls));
    if (!s && cls === 'sword') s = localStorage.getItem(SAVE_KEY);
    if (!s) return null;
    const o = JSON.parse(s); o.cls = o.cls || cls;
    return o.cls === cls ? o : null;
  } catch (e) { return null; }
}

function startGame(cont, cls) {
  cls = cls || 'sword';
  const sv = cont ? loadSave(cls) : null;
  P = sv ? Object.assign(newPlayerBlank(cls), sv) : newPlayer(cls);
  P.cls = cls; P.name = CLASSES[cls].n;
  // ライダーの相棒(ポチ)は仲間の一覧にいるが、同行の枠は使わない
  const C = CLASSES[cls];
  P.mount = C.mount || null;
  if (P.mount && !P.fairies.includes(P.mount)) P.fairies.unshift(P.mount);
  if (P.mount) P.fairyActive = P.fairyActive.filter(id => id !== P.mount);
  if (P.potB == null) P.potB = 1;
  // 仲間の同行数を職業の上限にそろえる
  if (P.fairyActive && P.fairyActive.length > CLASSES[cls].fairyMax) P.fairyActive = P.fairyActive.slice(0, CLASSES[cls].fairyMax);
  G.P = P; G.cache = {}; G.portal = null;
  clearMinions();
  initRuntime();
  R.setPlayerLook(cls);
  G.state = 'play';
  UI.hideTitle();
  goTown();
  if (!sv) UI.intro();
}
function newPlayerBlank(cls) {
  const C = CLASSES[cls || 'sword'];
  return { cls: C.id, eq: {}, bag: [], stash: [], skills: Object.assign({}, C.skills), hot: Object.assign({}, C.hot), wp: { 0: true }, cleared: {}, fairies: [], fairyActive: [], fairyDown: {}, fstat: {} };
}

// ============================================================
//  起動
// ============================================================
let lastT = 0;
// エラーが起きてもゲームを止めない。内容は G.errLog に残す(同じエラーは数えるだけ)
G.errLog = [];
function logError(where, e) {
  const msg = where + ': ' + (e && e.message || e);
  const hit = G.errLog.find(x => x.msg === msg);
  if (hit) { hit.n++; return; }
  G.errLog.push({ msg, n: 1, stack: String(e && e.stack || '').split('\n').slice(0, 4).join(' | ') });
  console.error('[game]', msg, e);
  if (G.errLog.length <= 3) try { UI.msg('内部エラーが起きましたが、続行します(Esc メニューの「エラー記録」で確認)', 'warn'); } catch (e2) { }
}
function frame(ts) {
  requestAnimationFrame(frame);   // 先に次の予約をしておく(途中でエラーが出ても止まらない)
  const t = ts / 1000;
  let dt = Math.min(0.05, t - lastT || 0.016);
  lastT = t;
  try { if (G.state === 'play' && !UI.paused()) update(dt); } catch (e) { logError('update', e); }
  try { if (G.state === 'play' || G.state === 'dead') UI.frame(dt); } catch (e) { logError('ui', e); }
  try { if (G.state === 'title') R.updateTitle(dt); } catch (e) { logError('title', e); }
  try { R.render(G.t); } catch (e) { logError('render', e); }
}
window.addEventListener('error', e => logError('window', e.error || e.message));
window.addEventListener('load', () => {
  const cv = document.getElementById('gl');
  R.init(cv);
  UI.init();
  cv.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', e => { G.mouse.x = e.clientX; G.mouse.y = e.clientY; });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); R.zoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  window.addEventListener('blur', () => { G.mouse.l = G.mouse.r = false; G.keyHeld = {}; });
  window.addEventListener('beforeunload', () => { if (G.state === 'play' && P && !P.dead) saveGame(true); });
  setInterval(() => { if (G.state === 'play' && P && !P.dead) saveGame(true); }, 30000);
  // タイトル画面の背景として町を見せる
  P = newPlayer(); G.P = P; initRuntime();
  const t = getLevel(-1, 0); G.level = t; R.buildLevel(t);
  for (const o of t.objs) { o.mesh = o.kind === 'npc' ? R.makeNpc(o.npc) : R.makeObject(o, t.theme); R.addToLevel(o.mesh); o.mesh.position.set(o.x, 0, o.z); }
  R.setCamera(22, 18);
  G.cache = {};
  requestAnimationFrame(frame);
  // プレイヤーのモデルを読み込む(失敗したら手作りの人形で遊べる)
  UI.setLoading(true);
  setTimeout(() => R.loadPlayerModel(ok => {
    if (!ok) console.warn('player model not loaded; using fallback');
    else if (G.state === 'title') R.showTitleModels();
    UI.setLoading(false);
  }), 30);
});
