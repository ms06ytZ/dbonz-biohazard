'use strict';
// ============================================================
//  装備の生成・名前・説明文・値段
// ============================================================
const RARITY = ['普通', '魔法', 'レア', 'ユニーク'];
const RARITY_CLASS = ['r0', 'r1', 'r2', 'r3'];

function rnd(a, b) { return a + Math.random() * (b - a); }
function irnd(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function newUid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

// ilvl 以下のベースから選ぶ(ilvl に近い物ほど出やすい)
function pickBase(ilvl, slot) {
  const list = Object.values(BASES).filter(b => b.q <= ilvl && (!slot || b.slot === slot));
  if (!list.length) return BASES[slot === 'weapon' ? 'short_sword' : 'cap'];
  let tot = 0;
  const ws = list.map(b => { const w = 1 + 3 * (b.q / ilvl) * (b.q / ilvl) + (b.jewel ? 1.5 : 0); tot += w; return w; });
  let r = Math.random() * tot;
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

// 接辞をひとつ振る
function rollAffix(slot, ilvl, type, used) {
  const cands = AFFIXES.filter(a => a.t === type && a.sl.includes(slot) && a.tr[0][0] <= ilvl && !used.has(a.st));
  if (!cands.length) return null;
  const a = pick(cands);
  const tiers = a.tr.map((t, i) => i).filter(i => a.tr[i][0] <= ilvl);
  // 上のランクほど少し出にくい
  let ti = tiers[tiers.length - 1];
  while (ti > 0 && Math.random() < 0.35) ti--;
  const [, mn, mx] = a.tr[ti];
  used.add(a.st);
  return { st: a.st, v: irnd(mn, mx), nm: a.nm[Math.min(ti, a.nm.length - 1)], t: a.t };
}

// 品物を作る。opts: { rarity, slot, base, mf, ubonus(ユニーク率の倍率), minRarity }
function genItem(ilvl, opts) {
  opts = opts || {};
  ilvl = Math.max(1, Math.round(ilvl));
  let base = opts.base ? BASES[opts.base] : pickBase(ilvl, opts.slot);
  let r = opts.rarity;
  if (r == null) {
    const mf = opts.mf || 0;
    const emfU = mf * 250 / (mf + 250), emfR = mf * 600 / (mf + 600);
    const ub = opts.ubonus || 1;
    if (Math.random() < 0.012 * ub * (1 + emfU / 100)) r = 3;
    else if (Math.random() < 0.07 * ub * (1 + emfR / 100)) r = 2;
    else if (Math.random() < 0.3 * (1 + mf / 100)) r = 1;
    else r = 0;
  }
  if (opts.minRarity != null) r = Math.max(r, opts.minRarity);
  if (base.jewel && r === 0) r = 1;

  const it = { uid: newUid(), base: base.id, r, ilvl, aff: {}, names: {} };
  if (r === 3) {
    const cand = UNIQUES.filter(u => u.q <= ilvl && (!opts.slot || BASES[u.base].slot === opts.slot));
    if (cand.length) {
      const u = pick(cand);
      base = BASES[u.base]; it.base = u.base; it.uname = u.n; it.lore = u.lore;
      for (const k in u.a) { const v = u.a[k]; it.aff[k] = Array.isArray(v) ? irnd(v[0], v[1]) : v; }
      it.req = u.q;
    } else r = it.r = 2;
  }
  if (r === 1 || r === 2) {
    const used = new Set();
    const list = [];
    if (r === 1) {
      const hasP = Math.random() < 0.7, hasS = !hasP || Math.random() < 0.5;
      if (hasP) list.push(rollAffix(base.slot, ilvl, 'p', used));
      if (hasS) list.push(rollAffix(base.slot, ilvl, 's', used));
    } else {
      const n = irnd(3, 6);
      let np = 0, ns = 0;
      for (let i = 0; i < n * 2 && list.length < n; i++) {
        const t = Math.random() < 0.5 ? 'p' : 's';
        if ((t === 'p' && np >= 3) || (t === 's' && ns >= 3)) continue;
        const a = rollAffix(base.slot, ilvl, t, used);
        if (a) { list.push(a); if (t === 'p') np++; else ns++; }
      }
    }
    for (const a of list) if (a) { it.aff[a.st] = (it.aff[a.st] || 0) + a.v; if (r === 1) it.names[a.t] = a.nm; }
    if (r === 2) it.rname = pick(RARE_A) + pick(RARE_B[base.slot]);
  }
  // 防御・ダメージ(防御%とダメージ%は品物そのものに掛かる)
  if (base.def) it.baseDef = irnd(base.def[0], base.def[1]);
  if (!it.req) it.req = r === 0 ? Math.max(1, Math.floor(base.q * 0.5)) : r === 1 ? Math.max(1, Math.floor(ilvl * 0.6), Math.floor(base.q * 0.5)) : Math.max(1, Math.floor(ilvl * 0.7), Math.floor(base.q * 0.5));
  it.req = Math.min(it.req, 90);
  return it;
}

// 名前
function itemName(it) {
  const b = BASES[it.base];
  if (it.r === 3) return it.uname;
  if (it.r === 2) return it.rname;
  if (it.r === 1) return (it.names.p || '') + b.n + (it.names.s || '');
  return b.n;
}

// 品物そのものの防御・ダメージ
function itemDef(it) {
  if (it.baseDef == null) return 0;
  return Math.floor(it.baseDef * (1 + (it.aff.defPct || 0) / 100)) + (it.aff.def || 0);
}
function itemDmg(it) {
  const b = BASES[it.base];
  if (!b.dmg) return null;
  const m = 1 + (it.aff.dmgPct || 0) / 100;
  return [Math.floor((b.dmg[0] + (it.aff.dmgMin || 0)) * m), Math.floor((b.dmg[1] + (it.aff.dmgMax || 0)) * m)];
}
function itemReq(it) {
  const b = BASES[it.base];
  return { lvl: it.req || 1, str: b.rs || 0, dex: b.rd || 0 };
}
function canEquip(it, P) {
  const q = itemReq(it);
  return P.level >= q.lvl && P.str + (P.eq_str || 0) >= q.str && P.dex + (P.eq_dex || 0) >= q.dex;
}
function itemValue(it) {
  const b = BASES[it.base];
  let v = 12 + b.q * b.q * 0.5 + b.q * 5;
  v *= [1, 2.5, 5, 12][it.r];
  v += Object.keys(it.aff).length * (8 + it.ilvl * 4);
  return Math.round(v);
}
function itemIcon(it) {
  const b = BASES[it.base];
  return b.slot === 'weapon' ? WT_ICON[b.wt] : SLOT_ICON[b.slot];
}

// 説明文(HTML)
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function itemTip(it, P, opt) {
  opt = opt || {};
  const b = BASES[it.base];
  const h = [];
  h.push(`<div class="tn ${RARITY_CLASS[it.r]}">${esc(itemName(it))}</div>`);
  if (it.r >= 2) h.push(`<div class="${RARITY_CLASS[it.r]}">${esc(b.n)}</div>`);
  h.push(`<div class="tsub">${SLOT_NAMES[b.slot]}${b.th ? '(両手持ち)' : ''} ・ ${RARITY[it.r]}</div>`);
  const dmg = itemDmg(it);
  if (dmg) {
    const mod = it.aff.dmgPct || it.aff.dmgMin || it.aff.dmgMax;
    h.push(`<div>ダメージ: <span class="${mod ? 'r1' : ''}">${dmg[0]}〜${dmg[1]}</span></div>`);
    h.push(`<div>攻撃速度: ${b.spd <= 0.5 ? '速い' : b.spd <= 0.6 ? '普通' : '遅い'}</div>`);
  }
  if (it.baseDef != null) {
    const mod = it.aff.defPct || it.aff.def;
    h.push(`<div>防御: <span class="${mod ? 'r1' : ''}">${itemDef(it)}</span></div>`);
  }
  if (b.blk) h.push(`<div>防御率: ${b.blk}%</div>`);
  const q = itemReq(it);
  const bad = (ok) => ok ? '' : ' class="bad"';
  if (P) {
    if (q.lvl > 1) h.push(`<div${bad(P.level >= q.lvl)}>必要レベル: ${q.lvl}</div>`);
    if (q.str) h.push(`<div${bad(P.str + (P.eq_str || 0) >= q.str)}>必要筋力: ${q.str}</div>`);
    if (q.dex) h.push(`<div${bad(P.dex + (P.eq_dex || 0) >= q.dex)}>必要敏捷: ${q.dex}</div>`);
  }
  const keys = Object.keys(it.aff).filter(k => !(dmg && (k === 'dmgPct' || k === 'dmgMin' || k === 'dmgMax')) && !(it.baseDef != null && (k === 'defPct' || k === 'def')));
  if (dmg && it.aff.dmgPct) keys.unshift('dmgPct');
  if (it.baseDef != null && it.aff.defPct) keys.unshift('defPct');
  for (const k of keys) if (STAT_TXT[k]) h.push(`<div class="r1">${STAT_TXT[k](it.aff[k])}</div>`);
  if (it.lore) h.push(`<div class="lore">${esc(it.lore)}</div>`);
  if (opt.price != null) h.push(`<div class="price">${opt.priceLabel || '値段'}: ${opt.price} G</div>`);
  else h.push(`<div class="price">売値: ${Math.floor(itemValue(it) / 4)} G</div>`);
  if (opt.hint) h.push(`<div class="hint">${opt.hint}</div>`);
  return h.join('');
}
