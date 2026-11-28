'use strict';
// ============================================================
//  夢から持ち帰ったネクロマンサーの力(現世で使う)
//  P.necro = { level, skills: {id: lv}, eq: [{slot, n, r}], maxMp, mp, def, hpBonus, ene, minionHp, minionDmg, fairy }
//  ・5〜9 キー(または画面右下の術の枠)で術を使う。術は気力(MP)を使い、時間で戻る
//  ・骸骨のしもべはゾンビと戦う。あやかしがそばを飛ぶ
// ============================================================
const NSKILL = [
  { id: 'spear', n: '骨の槍', g: '槍', mp: 6, d: '骨の槍を撃つ。並んだ敵をまとめて貫く' },
  { id: 'raise', n: '骸骨召喚', g: '骸', mp: 8, d: '剣を持った骸骨の戦士を呼ぶ' },
  { id: 'bonearmor', n: '骨の鎧', g: '鎧', mp: 12, d: '骨の鎧をまとい、ダメージを吸収する' },
  { id: 'curse', n: '衰弱の呪い', g: '呪', mp: 9, d: '照準の場所の敵に呪い。受けるダメージ+50%' },
  { id: 'skmage', n: '骸骨魔導師', g: '魔', mp: 10, d: '弾を撃つ骸骨を呼ぶ' },
  { id: 'bonenova', n: '骨の嵐', g: '嵐', mp: 15, d: '全方位に骨の破片を飛ばす' },
  { id: 'golem', n: '血のゴーレム', g: '血', mp: 25, d: '頑丈なゴーレムを1体呼ぶ。殴るたびに体力が戻る' },
];
const NKEYS = ['5', '6', '7', '8', '9'];

const Necro = (() => {
  let minions = [], fairy = null, armorRing = null, castCd = 0;
  const N = () => P && P.necro;
  const lv = id => (N() && N().skills[id]) || 0;
  // 覚えている術(キーの順)
  function learned() { return N() ? NSKILL.filter(s => lv(s.id) > 0) : []; }
  function keyOf(id) { const i = learned().findIndex(s => s.id === id); return i >= 0 && i < NKEYS.length ? NKEYS[i] : null; }
  const power = () => 1 + ((N() && N().ene) || 0) * 0.6 / 100;

  // ---- 夢の結果を受け取る ----
  function fromDream(res) {
    const eqDef = Math.max(0, res.def || 0);
    P.necro = {
      level: res.level || 1, skills: Object.assign({}, res.skills || {}), eq: (res.eq || []).slice(),
      maxMp: Math.max(30, res.maxMp || 40), mp: Math.max(30, res.maxMp || 40),
      def: Math.min(40, Math.round(eqDef * 0.6)),                 // 受けるダメージ -%
      hpBonus: Math.max(0, Math.round(((res.maxHp || 50) - 50) * 0.6)),
      ene: res.ene || 25, minionHp: res.minionHp || 0, minionDmg: res.minionDmg || 0,
      fairy: res.fairy || null,
    };
    applyStats();
    P.hp = P.maxHp;
  }
  function applyStats() {
    if (!N()) { P.maxHp = 100; return; }
    P.maxHp = 100 + N().hpBonus;
  }
  // 受けるダメージの軽減(装備の守り + 骨の鎧)
  function absorb(dmg) {
    if (!N()) return dmg;
    dmg *= 1 - N().def / 100;
    if (P.shield > 0) { const t = Math.min(P.shield, dmg); P.shield -= t; dmg -= t; if (t > 0) sparksAt(P.x, 1.1, P.z, 0xf0e8d0, 4); }
    return dmg;
  }

  // ---- 術 ----
  function cast(id) {
    if (!N() || G.state !== 'play' || P.dead || P.grab || G.cine) return;
    const s = NSKILL.find(x => x.id === id), L = lv(id);
    if (!s || !L) return;
    if (castCd > 0) return;
    if (N().mp < s.mp) { throttledMsg('nomp', '気力が足りない!', 'warn'); SFX.play('nope'); return; }
    N().mp -= s.mp;
    castCd = 0.35;
    P.faceAimT = 0.5; P.recoil = 0.6;
    const a = Math.atan2(P.aim.x, P.aim.z); P.face = a;
    switch (id) {
      case 'spear': boneSpear(a, L); break;
      case 'bonenova': for (let i = 0; i < 16; i++) boneSpear(i / 16 * Math.PI * 2, L, { nova: true }); break;
      case 'raise': summon('skeleton', L); break;
      case 'skmage': summon('skmage', L); break;
      case 'golem': summon('golem', L); break;
      case 'bonearmor': {
        P.shield = Math.round((20 + 15 * L + N().level * 3) * 0.8);
        SFX.play('medal'); UI.msg('骨の鎧をまとった。(' + P.shield + ' 吸収)', 'item');
        break;
      }
      case 'curse': {
        const pt = G.aimPt || { x: P.x + P.aim.x * 4, z: P.z + P.aim.z * 4 };
        const r = 3 + 0.2 * L, t = 8 + L;
        let n = 0;
        for (const m of G.mons) if (!m.dead && Math.hypot(m.x - pt.x, m.z - pt.z) < r + m.r) { m.cursedT = t; n++; }
        const ring = R.fxRing(pt.x, pt.z, 0xa040ff, r); G.fx.push({ mesh: ring, t: 0, dur: 0.9, fade: true });
        const disc = R.fxDisc(pt.x, pt.z, 0x6020a0, r, 0.35); G.fx.push({ mesh: disc, t: 0, dur: 1.2, fade: true });
        SFX.play('screech');
        if (n) UI.msg(n + '体に衰弱の呪いをかけた。', 'item');
        break;
      }
    }
  }
  function boneSpear(a, L, o) {
    o = o || {};
    const lvB = N().level * 2;
    const dmg = (rnd(8 + 7 * L, 14 + 11 * L) + lvB) * power() * (o.nova ? 0.55 : 1);
    const mesh = R.fxBoneSpear();
    const dx = Math.sin(a), dz = Math.cos(a);
    const p = { kind: 'bone', x: P.x + dx * 0.5, z: P.z + dz * 0.5, vx: dx * 14, vz: dz * 14, life: o.nova ? 0.6 : 1.0, dmg, hit: new Set(), mesh };
    mesh.position.set(p.x, 1.2, p.z); mesh.rotation.y = a;
    shots.push(p);
    if (!o.nova || Math.random() < 0.2) SFX.play('knife');
  }
  const shots = [];
  function updateShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const p = shots[i];
      p.life -= dt;
      const steps = 3;
      let done = p.life <= 0;
      for (let k = 0; k < steps && !done; k++) {
        p.x += p.vx * dt / steps; p.z += p.vz * dt / steps;
        const tx = Math.floor(p.x), ty = Math.floor(p.z), dr = G.doorGrid[ty * MAP_W + tx];
        if (gget(G.map, tx, ty) === T_WALL || (dr && dr.open < 0.45)) { done = true; sparksAt(p.x, 1.1, p.z, 0xf0e8d0, 4); break; }
        for (const m of G.mons) {
          if (m.dead || p.hit.has(m)) continue;
          if ((m.x - p.x) ** 2 + (m.z - p.z) ** 2 > (m.r + 0.2) ** 2) continue;
          p.hit.add(m);
          const l = Math.hypot(p.vx, p.vz) || 1;
          damageMon(m, p.dmg, { dx: p.vx / l, dz: p.vz / l, kb: 0.3, w: { n: 'bone' } });
        }
      }
      p.mesh.position.set(p.x, 1.2, p.z);
      if (done) { R.removeObj(p.mesh); shots.splice(i, 1); }
    }
  }

  // ---- しもべ ----
  const capOf = () => 1 + Math.floor((N() ? N().level : 1) / 5);
  function summon(kind, L) {
    const N0 = N();
    const golem = kind === 'golem';
    if (golem) { const old = minions.find(m => m.kind === 'golem'); if (old) kill(old, true); }
    else {
      const mine = minions.filter(m => m.kind !== 'golem');
      if (mine.length >= capOf()) kill(mine[0], true);
    }
    const base = golem ? 3 : 1;
    const hp = Math.round(40 * base * (1 + N0.level * 0.1) * (1 + (golem ? 0.1 * L : 0.1 * L)) * (1 + N0.minionHp / 100));
    const dmg = (4 + N0.level * 1.5) * (golem ? 2 : 1) * (1 + 0.12 * L) * (1 + N0.minionDmg / 100);
    const orbs = [0xff6020, 0x80c0ff, 0xffff60, 0x80ff40];
    const def = { shape: kind, sz: golem ? 1.25 : 0.9, orb: kind === 'skmage' ? pick(orbs) : null };
    const mesh = R.makeMonster(def);
    let x = P.x + P.aim.x * 1.2, z = P.z + P.aim.z * 1.2;
    if (blockedAt(x, z, 0.3, {})) { x = P.x; z = P.z; }
    mesh.position.set(x, 0, z); mesh.rotation.y = P.face;
    R.addToLevel(mesh);
    const mn = { kind, x, z, r: golem ? 0.45 : 0.32, hp, maxHp: hp, dmg, mesh, cd: 0.5, face: P.face, animT: 0, orb: def.orb, swing: 0 };
    minions.push(mn);
    sparksAt(x, 0.3, z, golem ? 0xc02020 : 0xd0e0ff, 14);
    SFX.play(golem ? 'slam' : 'medal');
  }
  function kill(mn, quiet) {
    R.removeObj(mn.mesh);
    minions.splice(minions.indexOf(mn), 1);
    if (!quiet) { sparksAt(mn.x, 0.6, mn.z, 0xe0d8c0, 10); SFX.play('break'); }
  }
  function clearMinions() { minions.forEach(m => R.removeObj(m.mesh)); minions = []; }
  function hitMinion(mn, dmg) {
    mn.hp -= dmg; mn.flash = 0.12;
    if (mn.hp <= 0) kill(mn);
  }
  function updateMinions(dt) {
    for (const mn of minions.slice()) {
      mn.animT += dt; mn.cd -= dt; mn.flash = Math.max(0, (mn.flash || 0) - dt); mn.swing = Math.max(0, mn.swing - dt);
      const dP = Math.hypot(P.x - mn.x, P.z - mn.z);
      if (dP > 14) { mn.x = P.x - P.aim.x; mn.z = P.z - P.aim.z; }   // はぐれたら主のそばへ
      // 近くの敵(見えるもの)
      let tgt = null, td = 1e9;
      for (const m of G.mons) {
        if (m.dead || m.state === 'cine') continue;
        const d = Math.hypot(m.x - mn.x, m.z - mn.z);
        if (d < 8 && d < td && los(mn.x, mn.z, m.x, m.z)) { td = d; tgt = m; }
      }
      let moving = false;
      const ranged = mn.kind === 'skmage';
      if (tgt && Math.hypot(tgt.x - P.x, tgt.z - P.z) < 11) {
        mn.face = Math.atan2(tgt.x - mn.x, tgt.z - mn.z);
        const reach = ranged ? 6 : mn.r + tgt.r + 0.35;
        if (td > reach) { const k = (mn.kind === 'golem' ? 2.4 : 3.0) * dt; moveEnt(mn, (tgt.x - mn.x) / td * k, (tgt.z - mn.z) / td * k); moving = true; }
        else if (mn.cd <= 0) {
          mn.cd = ranged ? 1.1 : mn.kind === 'golem' ? 1.0 : 0.85;
          mn.swing = 0.35;
          const dx = (tgt.x - mn.x) / (td || 1), dz = (tgt.z - mn.z) / (td || 1);
          if (ranged) {
            const tr = R.fxTracer(mn.x, mn.z, tgt.x, tgt.z, mn.orb || 0xff8040, 1.3); G.fx.push({ mesh: tr, t: 0, dur: 0.15, fade: true });
          }
          damageMon(tgt, mn.dmg * rnd(0.85, 1.15), { dx, dz, kb: mn.kind === 'golem' ? 0.5 : 0.15, w: { n: 'minion' } });
          if (mn.kind === 'golem' && !P.dead) P.hp = Math.min(P.maxHp, P.hp + Math.max(1, Math.round(mn.dmg * 0.25)));
        }
      } else if (dP > 2.2) {
        // 主についていく
        const k = Math.min(dP - 1.8, 3.6 * dt);
        moveEnt(mn, (P.x - mn.x) / dP * k, (P.z - mn.z) / dP * k);
        mn.face = Math.atan2(P.x - mn.x, P.z - mn.z); moving = true;
      }
      // 敵に殴られる(すぐそばの敵は、主よりしもべを殴ることがある)
      for (const m of G.mons) {
        if (m.dead || m.def.boss && m.state !== 'hunt') continue;
        const d = Math.hypot(m.x - mn.x, m.z - mn.z);
        if (d > m.r + mn.r + 0.25) continue;
        m.mnCd = (m.mnCd || rnd(0.3, 1.2)) - dt;
        if (m.mnCd <= 0) { m.mnCd = 1.1; m.face = Math.atan2(mn.x - m.x, mn.z - m.z); hitMinion(mn, (m.def.bite || 10) * 0.8); if (minions.indexOf(mn) < 0) break; }
      }
      if (minions.indexOf(mn) < 0) continue;
      const mesh = mn.mesh;
      mesh.position.set(mn.x, 0, mn.z);
      let df = angDiff(mn.face, mesh.rotation.y); mesh.rotation.y += df * Math.min(1, dt * 10);
      R.setEm(mesh, mn.flash > 0 ? 0x601010 : 0);
      R.animate(mesh, mn.swing > 0 ? 'knife' : moving ? 'walk' : 'idle', mn.animT, 1 - mn.swing / 0.35);
    }
    // しもべどうし・敵と重ならない
    for (const mn of minions) for (const m of G.mons) {
      if (m.dead || m.def.fly) continue;
      const dx = m.x - mn.x, dz = m.z - mn.z, rr = m.r + mn.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = (rr - d) / 2;
      moveEnt(mn, -dx / d * push, -dz / d * push); if (!m.def.boss) moveEnt(m, dx / d * push, dz / d * push);
    }
  }

  // ---- あやかし(そばを飛ぶ) ----
  function makeFairy() {
    if (!N()) return;
    const f = N().fairy;
    const col = f && f.col != null ? f.col : 0x80ffd0;
    fairy = { mesh: R.makeFairy(col), x: P.x, z: P.z, t: 0 };
    fairy.mesh.position.set(P.x, 1.6, P.z);
    R.addToLevel(fairy.mesh);
  }
  function updateFairy(dt) {
    if (!fairy) return;
    fairy.t += dt;
    const a = fairy.t * 1.3, tx = P.x + Math.cos(a) * 0.9 - P.aim.x * 0.3, tz = P.z + Math.sin(a) * 0.9 - P.aim.z * 0.3;
    fairy.x += (tx - fairy.x) * Math.min(1, dt * 3); fairy.z += (tz - fairy.z) * Math.min(1, dt * 3);
    const u = fairy.mesh.userData;
    fairy.mesh.position.set(fairy.x, 1.7 + Math.sin(fairy.t * 3) * 0.12, fairy.z);
    u.wings.forEach((w, i) => w.rotation.y = Math.sin(fairy.t * 30) * 0.6 * (i ? -1 : 1));
    u.glow.scale.setScalar(0.42 + Math.sin(fairy.t * 5) * 0.05);
  }
  function fairyName() { const f = N() && N().fairy; return (f && f.n) || 'あやかし'; }

  // ---- 骨の鎧の見た目 ----
  function updateArmor() {
    if (P.shield > 0) {
      if (!armorRing) { armorRing = R.fxRing(P.x, P.z, 0xf0e8d0, 0.7, 0.5); }
      armorRing.position.set(P.x, 0.5 + Math.sin(G.t * 4) * 0.1, P.z);
      armorRing.rotation.y = G.t * 2;
    } else if (armorRing) { R.removeObj(armorRing); armorRing = null; }
  }

  // ---- 毎フレーム ----
  function update(dt) {
    if (!N()) return;
    castCd -= dt;
    N().mp = Math.min(N().maxMp, N().mp + (0.8 + N().maxMp * 0.012) * dt);
    for (const m of G.mons) if (m.cursedT > 0) { m.cursedT -= dt; if (Math.random() < dt * 4 && m.mesh.visible) sparksAt(m.x, 1.8, m.z, 0xa040ff, 1); }
    updateShots(dt);
    updateMinions(dt);
    updateFairy(dt);
    updateArmor();
  }
  // 世界を作り直したとき(記録から再開など)
  function onWorld() {
    minions = []; shots.length = 0; armorRing = null; fairy = null; P.shield = 0;
    applyStats();
    if (N()) makeFairy();
  }

  // ---- 画面(術の枠と気力) ----
  function hud() {
    const box = document.getElementById('skillBar');
    if (!N()) { box.hidden = true; document.getElementById('mpBar').hidden = true; return; }
    box.hidden = false; document.getElementById('mpBar').hidden = false;
    const L = learned();
    const sig = L.map(s => s.id).join(',');
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = L.slice(0, NKEYS.length).map((s, i) => '<div class="sk" data-id="' + s.id + '" title="' + s.n + ' Lv' + lv(s.id) + ' — ' + s.d + '(気力 ' + s.mp + ')"><b>' + s.g + '</b><kbd>' + NKEYS[i] + '</kbd><i>' + s.mp + '</i></div>').join('');
      box.querySelectorAll('.sk').forEach(el => el.addEventListener('pointerdown', e => { e.stopPropagation(); if (!UI.paused()) cast(el.dataset.id); }));
    }
    box.querySelectorAll('.sk').forEach(el => { const s = NSKILL.find(x => x.id === el.dataset.id); el.classList.toggle('low', N().mp < s.mp); });
    document.getElementById('mpFill').style.width = (N().mp / N().maxMp * 100) + '%';
    document.getElementById('mpTxt').textContent = '気力 ' + Math.floor(N().mp) + ' / ' + N().maxMp + (P.shield > 0 ? ' ・ 骨の鎧 ' + Math.ceil(P.shield) : '') + (minions.length ? ' ・ しもべ ' + minions.length : '');
  }
  function onKey(k) {
    const i = NKEYS.indexOf(k); if (i < 0 || !N()) return false;
    const s = learned()[i]; if (!s) return false;
    cast(s.id);
    return true;
  }
  // 持ち物の画面に出す説明
  function invHtml() {
    if (!N()) return '';
    const n = N();
    const rc = ['', 'r1', 'r2', 'r3'];
    return '<div class="dreamEq"><div class="sub">夢から持ち帰った力(ネクロマンサー Lv' + n.level + ')</div>' +
      '<div>体力 +' + n.hpBonus + ' ・ 受けるダメージ -' + n.def + '% ・ 気力 ' + n.maxMp + '</div>' +
      '<div>術: ' + learned().map(s => s.n + ' Lv' + lv(s.id) + (keyOf(s.id) ? '[' + keyOf(s.id) + ']' : '')).join(' / ') + '</div>' +
      (n.eq.length ? '<div>装備: ' + n.eq.map(e => '<span class="' + rc[e.r || 0] + '">' + e.n + '</span>').join('、') + '</div>' : '') + '</div>';
  }
  return { fromDream, absorb, cast, update, onWorld, hud, onKey, invHtml, learned, keyOf, fairyName, clearMinions, applyStats, get minions() { return minions; } };
})();
