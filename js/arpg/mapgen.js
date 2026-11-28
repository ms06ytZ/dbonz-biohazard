'use strict';
// ============================================================
//  マップ生成
//  t[y*w+x]: 0=壁 1=床 2=液体(歩けないが、見通し・飛び道具は通る)
// ============================================================
const T_WALL = 0, T_FLOOR = 1, T_LIQ = 2, T_PROP = 3;   // T_PROP: 町の置き物(歩けない・見通せる・壁は描かない)

function makeGrid(w, h, fill) { return { w, h, t: new Uint8Array(w * h).fill(fill) }; }
function gget(m, x, y) { return (x < 0 || y < 0 || x >= m.w || y >= m.h) ? T_WALL : m.t[y * m.w + x]; }
function gset(m, x, y, v) { if (x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1) m.t[y * m.w + x] = v; }

// 床の到達距離(BFS)。from から歩ける所すべて
function bfs(m, sx, sy) {
  const d = new Int32Array(m.w * m.h).fill(-1);
  const q = [sx + sy * m.w]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % m.w, y = (c / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (gget(m, nx, ny) !== T_FLOOR) continue;
      const n = nx + ny * m.w;
      if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); }
    }
  }
  return d;
}
function countFloor(m) { let n = 0; for (let i = 0; i < m.t.length; i++) if (m.t[i] === T_FLOOR) n++; return n; }

function carveRect(m, x0, y0, w, h, v) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) gset(m, x, y, v == null ? T_FLOOR : v); }
function carveCorridor(m, ax, ay, bx, by, wid) {
  const horizFirst = Math.random() < 0.5;
  const hl = (y, x1, x2) => { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) for (let k = 0; k < wid; k++) gset(m, x, y + k, T_FLOOR); };
  const vl = (x, y1, y2) => { for (let y = Math.min(y1, y2); y <= Math.max(y1, y2) + wid - 1; y++) for (let k = 0; k < wid; k++) gset(m, x + k, y, T_FLOOR); };
  if (horizFirst) { hl(ay, ax, bx); vl(bx, ay, by); } else { vl(ax, ay, by); hl(by, ax, bx + wid - 1); }
}

// ---- 部屋と通路 ----
function genRooms(opt) {
  const W = 76, H = 76;
  const m = makeGrid(W, H, T_WALL);
  const rooms = [];
  const overlaps = (r) => rooms.some(o => r.x < o.x + o.w + 3 && r.x + r.w + 3 > o.x && r.y < o.y + o.h + 3 && r.y + r.h + 3 > o.y);
  if (opt.boss) {
    // ボスの間は広く、端のほうに
    const bw = opt.size || 17, bh = opt.size || 17;
    const corner = irnd(0, 3);
    const r = { x: corner & 1 ? W - bw - 3 : 3, y: corner & 2 ? H - bh - 3 : 3, w: bw, h: bh, boss: true };
    rooms.push(r);
  }
  for (let tries = 0; tries < 400 && rooms.length < 17; tries++) {
    const r = { w: irnd(6, 12), h: irnd(6, 12) };
    r.x = irnd(2, W - r.w - 3); r.y = irnd(2, H - r.h - 3);
    if (!overlaps(r)) rooms.push(r);
  }
  rooms.forEach(r => { r.cx = Math.floor(r.x + r.w / 2); r.cy = Math.floor(r.y + r.h / 2); carveRect(m, r.x, r.y, r.w, r.h); });
  // つなぐ: 最小全域木(近い順)+ いくつか輪をつくる
  const conn = new Set([0]);
  while (conn.size < rooms.length) {
    let best = null;
    for (const i of conn) for (let j = 0; j < rooms.length; j++) {
      if (conn.has(j)) continue;
      const d = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy);
      if (!best || d < best.d) best = { i, j, d };
    }
    carveCorridor(m, rooms[best.i].cx, rooms[best.i].cy, rooms[best.j].cx, rooms[best.j].cy, 2);
    conn.add(best.j);
  }
  for (let k = 0; k < 3; k++) {
    const a = pick(rooms), b = pick(rooms);
    if (a !== b && !a.boss && !b.boss) carveCorridor(m, a.cx, a.cy, b.cx, b.cy, 2);
  }
  return { m, rooms };
}

// ---- 洞窟 ----
function genCaves(opt) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const W = 70, H = 70;
    let m = makeGrid(W, H, T_WALL);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) m.t[y * W + x] = Math.random() < 0.45 ? T_WALL : T_FLOOR;
    for (let it = 0; it < 5; it++) {
      const n = makeGrid(W, H, T_WALL);
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (gget(m, x + dx, y + dy) === T_WALL) c++;
        n.t[y * W + x] = c >= 5 ? T_WALL : T_FLOOR;
      }
      m = n;
    }
    // 狭すぎる通り道を広げる(1マス幅をなくす)
    const n2 = makeGrid(W, H, T_WALL); n2.t.set(m.t);
    for (let y = 1; y < H - 2; y++) for (let x = 1; x < W - 2; x++) if (m.t[y * W + x] === T_FLOOR) { gset(n2, x + 1, y, T_FLOOR); gset(n2, x, y + 1, T_FLOOR); }
    m = n2;
    const rooms = [];
    if (opt.boss) {
      // 円形の闘技場を端に掘り、近くの床と通路でつなぐ
      const corner = irnd(0, 3), R = opt.size ? Math.floor(opt.size / 2) : 8;
      const cx = corner & 1 ? W - R - 4 : R + 3, cy = corner & 2 ? H - R - 4 : R + 3;
      for (let y = cy - R - 1; y <= cy + R + 1; y++) for (let x = cx - R - 1; x <= cx + R + 1; x++) gset(m, x, y, (x - cx) ** 2 + (y - cy) ** 2 <= R * R ? T_FLOOR : T_WALL);
      rooms.push({ x: cx - R, y: cy - R, w: R * 2, h: R * 2, cx, cy, boss: true });
      carveCorridor(m, cx, cy, W >> 1, H >> 1, 3);
    }
    // いちばん大きなつながった床だけ残す
    let bestD = null, bestN = 0;
    const seen = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (m.t[i] !== T_FLOOR || seen[i]) continue;
      const d = bfs(m, i % W, (i / W) | 0);
      let n = 0; for (let k = 0; k < d.length; k++) if (d[k] >= 0) { seen[k] = 1; n++; }
      if (n > bestN) { bestN = n; bestD = d; }
    }
    if (bestN < 1300) continue;
    for (let i = 0; i < W * H; i++) if (m.t[i] === T_FLOOR && bestD[i] < 0) m.t[i] = T_WALL;
    if (opt.boss && bestD[rooms[0].cx + rooms[0].cy * W] < 0) continue;
    // 敵を置く場所として、床の多い所を「部屋」とみなす
    for (let tries = 0; tries < 300 && rooms.length < 16; tries++) {
      const x = irnd(4, W - 5), y = irnd(4, H - 5);
      let c = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (gget(m, x + dx, y + dy) === T_FLOOR) c++;
      if (c < 38) continue;
      if (rooms.some(r => Math.abs(r.cx - x) + Math.abs(r.cy - y) < 12)) continue;
      rooms.push({ x: x - 3, y: y - 3, w: 7, h: 7, cx: x, cy: y });
    }
    return { m, rooms };
  }
  return genRooms(opt);
}

// 液体の池や柱を置く(つながりが切れたら戻す)
function decorate(m, rooms, startRoom, liquidRate) {
  const s = startRoom;
  const total = () => { const d = bfs(m, s.cx, s.cy); let n = 0; for (let i = 0; i < d.length; i++) if (d[i] >= 0) n++; return n; };
  let base = total();
  const tryPlace = (cells, v) => {
    const old = cells.map(([x, y]) => gget(m, x, y));
    if (old.some(o => o !== T_FLOOR)) return;
    cells.forEach(([x, y]) => gset(m, x, y, v));
    const n = total();
    if (n !== base - cells.length) cells.forEach(([x, y], i) => gset(m, x, y, old[i]));
    else base = n;
  };
  for (const r of rooms) {
    if (r === s || r.boss) continue;
    if (Math.random() < liquidRate && r.w >= 8 && r.h >= 8) {
      const cells = [];
      const rx = (r.w - 4) / 2 - 0.5, ry = (r.h - 4) / 2 - 0.5;
      for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) {
        const nx = (x - r.cx) / Math.max(1, rx), ny = (y - r.cy) / Math.max(1, ry);
        if (nx * nx + ny * ny <= 1 + Math.random() * 0.3) cells.push([x, y]);
      }
      if (cells.length) tryPlace(cells, T_LIQ);
    } else if (Math.random() < 0.3 && r.w >= 9 && r.h >= 9) {
      // 柱
      for (let y = r.y + 2; y < r.y + r.h - 2; y += 4) for (let x = r.x + 2; x < r.x + r.w - 2; x += 4) tryPlace([[x, y]], T_WALL);
    }
  }
}

// 地獄のフロアを作る
function genHellFloor(hell, floorIdx) {
  const boss = floorIdx === hell.floors - 1;
  const mid = floorIdx === 1 && !boss;   // 第2層は中ボスの間
  const big = boss || mid;
  const o = { boss: big, size: boss ? 17 : 13 };
  const { m, rooms } = hell.gen === 'caves' ? genCaves(o) : genRooms(o);
  // 部屋の中心が床でない(洞窟)なら近くの床へ
  const fix = (r) => { if (gget(m, r.cx, r.cy) === T_FLOOR) return; for (let rad = 1; rad < 10; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (gget(m, r.cx + dx, r.cy + dy) === T_FLOOR) { r.cx += dx; r.cy += dy; return; } };
  rooms.forEach(fix);
  // 始まりの部屋: ボスの間から一番遠い / ふつうは適当
  let start;
  if (big) {
    const d = bfs(m, rooms[0].cx, rooms[0].cy);
    start = rooms.slice(1).reduce((a, r) => (d[r.cx + r.cy * m.w] > d[a.cx + a.cy * m.w] ? r : a), rooms[1] || rooms[0]);
  } else start = pick(rooms);
  decorate(m, rooms, start, hell.gen === 'caves' ? 0.25 : 0.35);
  // 下り階段: 始まりから一番遠い部屋(ボス階はボスの間に、倒すと出る)
  const d = bfs(m, start.cx, start.cy);
  let end = null;
  for (const r of rooms) { if (r === start || r.boss) continue; if (d[r.cx + r.cy * m.w] < 0) continue; if (!end || d[r.cx + r.cy * m.w] > d[end.cx + end.cy * m.w]) end = r; }
  if (!end) {
    let bi = 0; for (let i = 0; i < d.length; i++) if (d[i] > d[bi]) bi = i;
    end = { cx: bi % m.w, cy: (bi / m.w) | 0, x: bi % m.w, y: (bi / m.w) | 0, w: 1, h: 1 };
  }
  const bossRoom = rooms.find(r => r.boss);
  return { map: m, rooms, start, end: boss ? bossRoom : end, bossRoom, dist: d };
}

// 町: 街角(にゃんこ横丁)。props: 置き物(solid のマスは歩けない)。props・npcs の x,y はそのままワールド座標
function genTown() {
  const W = 44, H = 34;
  const m = makeGrid(W, H, T_WALL);
  carveRect(m, 2, 2, W - 4, H - 4);
  // どぶ川(北)
  for (let x = 1; x < W - 1; x++) for (let y = 2; y < 5 + Math.round(Math.sin(x * 0.3) * 0.6); y++) gset(m, x, y, T_LIQ);
  const props = [
    { kind: 'dokan', x: 12.5, y: 11, solid: [[11, 10], [12, 10], [13, 10], [11, 11], [12, 11], [13, 11]] },
    { kind: 'drums', x: 32, y: 11, solid: [[30, 10], [31, 10], [32, 10], [33, 10], [30, 11], [31, 11], [32, 11], [33, 11]] },
    { kind: 'doghouse', x: 9.5, y: 21, solid: [[8, 20], [9, 20], [10, 20], [8, 21], [9, 21], [10, 21]] },
    { kind: 'cardboard', x: 22, y: 7.5, solid: [[21, 7], [22, 7]] },
    { kind: 'pole', x: 18.5, y: 7.5, solid: [[18, 7]] }, { kind: 'pole', x: 36.5, y: 17.5, solid: [[36, 17]] },
    { kind: 'lamp', x: 16.5, y: 15.5, solid: [[16, 15]] }, { kind: 'lamp', x: 28.5, y: 15.5, solid: [[28, 15]] },
    { kind: 'lamp', x: 17.5, y: 27.5, solid: [[17, 27]] }, { kind: 'lamp', x: 30.5, y: 26.5, solid: [[30, 26]] },
    { kind: 'trash', x: 26.5, y: 8.5, solid: [[26, 8]] }, { kind: 'trash', x: 6.5, y: 14.5, solid: [[6, 14]] },
    { kind: 'trash', x: 38.5, y: 28.5, solid: [[38, 28]] },
    { kind: 'cardboard', x: 39.5, y: 9.5, small: 1, solid: [[39, 9]] }, { kind: 'cardboard', x: 5.5, y: 28.5, small: 1, solid: [[5, 28]] },
    { kind: 'drums', x: 40.5, y: 24.5, small: 1, solid: [[40, 24]] },
    { kind: 'dokan', x: 26.5, y: 30.5, small: 1, solid: [[25, 30], [26, 30], [27, 30]] },
  ];
  props.forEach(p => p.solid.forEach(([x, y]) => gset(m, x, y, T_PROP)));
  return {
    map: m,
    start: { cx: 22, cy: 18 },
    props,
    npcs: [
      { id: 'item', x: 12.5, y: 12.6, n: 'ミケばあ', role: 'アイテム屋', fur: 0xf0e8dc, spot: 0xd07830, hat: 0x8060a0 },
      { id: 'gear', x: 32, y: 12.6, n: 'ガンテツ親分', role: '武具屋', fur: 0x707070, spot: 0x404040, hat: 0x303030 },
      { id: 'heal', x: 22, y: 8.6, n: '長老猫ふくじい', role: '癒し', fur: 0xc8b8a0, spot: 0xa08868 },
      { id: 'stash', x: 9.5, y: 22.6, n: 'ノラ吉', role: '預かり屋', fur: 0x9a7048, spot: 0x6a4828, hat: 0xc03030 },
    ],
    waypoint: { x: 22, y: 25 },
    gate: { x: 34, y: 22 },
  };
}
