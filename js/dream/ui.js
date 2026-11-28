'use strict';
// ============================================================
//  画面の部品: 体力の珠・技の棚・持ち物・能力値・店・倉庫・地図・文字
// ============================================================
const UI = (() => {
  const $ = id => document.getElementById(id);
  let leftMode = null, invOpen = false, menuOpen = false, helpOpen = false, dlgOpen = false;
  let mapMode = 1; // 0: なし 1: 小 2: 大
  let mapT = 0, tipFor = null;
  const floaters = [];
  let msgs = [];
  let bannerT = 0, speechT = 0;

  // タッチ画面(スマートフォンなど)か
  const touchUI = () => window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760;

  // ---------- タッチ画面用: 品物をタップしたときの操作ボタン ----------
  // kind: 'bag' | 'eq' | 'stash' | 'vendor'。key: 番号か装備の場所
  function closeSheet() { $('actSheet').hidden = true; }
  function itemSheet(kind, key) {
    hideTip();
    const it = kind === 'bag' ? P.bag[key] : kind === 'eq' ? P.eq[key] : kind === 'stash' ? P.stash[key] : G.vendorStock[key];
    if (!it) return;
    const shop = leftMode === 'shopItem' || leftMode === 'shopGear';
    const sell = Math.floor(itemValue(it) / 4);
    let tip;
    if (kind === 'eq') tip = `<div class="tipbox">${itemTip(it, reqView())}</div>`;
    else if (kind === 'vendor') tip = compareTip(it, { price: itemValue(it), priceLabel: '値段' });
    else tip = compareTip(it, shop && kind === 'bag' ? { price: sell, priceLabel: '売値' } : {});
    const btns = [];
    const add = (label, fn, cls, off) => btns.push({ label, fn, cls, off });
    if (kind === 'bag') {
      if (canEquip(it, reqView())) add('装備する', () => equipFromBag(key), 'main');
      else add('装備できない(条件不足)', () => { }, '', true);
      if (shop) add(`売る (${sell} G)`, () => { if (it.r >= 2 && !confirm(`${itemName(it)} を売りますか？`)) return; sellItem(key); });
      if (leftMode === 'stash') add('預ける', () => { if (P.stash.length >= STASH_MAX) { msg('倉庫がいっぱいだ', 'warn'); return; } P.stash.push(P.bag.splice(key, 1)[0]); SFX.play('equip'); refresh(); });
      add('捨てる', () => { if (it.r >= 2 && !confirm(`${itemName(it)} を捨てますか？`)) return; dropFromBag(key); }, 'warn');
    } else if (kind === 'eq') {
      add('外す', () => unequip(key), 'main');
    } else if (kind === 'stash') {
      add('取り出す', () => { if (P.bag.length >= BAG_MAX) { msg('持ち物がいっぱいだ', 'warn'); return; } P.bag.push(P.stash.splice(key, 1)[0]); SFX.play('equip'); refresh(); }, 'main');
    } else if (kind === 'vendor') {
      add(`買う (${itemValue(it)} G)`, () => buyItem(key), 'main');
    }
    add('やめる', () => { }, 'cancel');
    $('actTip').innerHTML = tip;
    const box = $('actBtns');
    box.innerHTML = btns.map((b, i) => `<button data-i="${i}" class="${b.cls || ''}"${b.off ? ' disabled' : ''}>${esc(b.label)}</button>`).join('');
    box.querySelectorAll('button').forEach(el => el.onclick = () => { closeSheet(); btns[+el.dataset.i].fn(); });
    $('actSheet').hidden = false;
  }

  // ---------- 初期化 ----------
  function init() {
    buildClassSel();
    $('btnHelpT').onclick = () => toggleHelp();
    $('hbChar').onclick = () => togglePanel('char');
    $('hbInv').onclick = () => toggleInv();
    $('hbSkill').onclick = () => togglePanel('skills');
    $('hbFairy').onclick = () => togglePanel('fairy');
    $('hbMap').onclick = () => toggleMap();
    $('hbMenu').onclick = () => toggleMenu();
    $('potH').onclick = () => drinkPotion('H');
    $('potM').onclick = () => drinkPotion('M');
    $('potS').onclick = () => useScroll();
    $('btnRespawn').onclick = () => { $('dead').hidden = true; G.state = 'play'; respawn(); };
    $('dlgClose').onclick = () => closeDialog();
    // 技の棚
    const hb = $('hotbar');
    hb.innerHTML = ['r', '1', '2', '3', '4', '5'].map(k => `<div class="hslot" data-k="${k}"><span class="hk">${k === 'r' ? '右' : k}</span><span class="hg"></span><span class="hm"></span></div>`).join('');
    // 珠をタップで薬(スマートフォンでは薬のボタンを出さないため)
    $('hpOrb').onclick = () => drinkPotion('H');
    $('mpOrb').onclick = () => drinkPotion('M');
    hb.querySelectorAll('.hslot').forEach(el => {
      // タッチ画面では技を使う(右クリックがないため)。マウスでは技の画面を開く
      el.onclick = () => { if (touchUI() && P && P.hot[el.dataset.k]) tapSkill(el.dataset.k); else togglePanel('skills'); };
      el.onmouseenter = () => { const id = P && P.hot[el.dataset.k]; if (id) showTip(skillTip(id)); };
      el.onmouseleave = hideTip;
    });
    // メニュー
    $('mResume').onclick = () => toggleMenu(false);
    $('mSave').onclick = () => { saveGame(); toggleMenu(false); };
    $('mHelp').onclick = () => { toggleMenu(false); toggleHelp(true); };
    $('mErr').onclick = () => {
      toggleMenu(false);
      const L = G.errLog || [];
      dialog('エラー記録', L.length ? '<p class="small">この内容をそのまま伝えてもらえれば、原因を直せます。</p><pre class="errlog">' + esc(L.map(e => `${e.msg} (×${e.n})\n  ${e.stack}`).join('\n\n')) + '</pre>' : '<p>エラーは起きていません。</p>');
    };
    $('mTitle').onclick =() => { saveGame(true); location.reload(); };
    const bgmOn = $('mBgm'), bgmVol = $('mBgmVol'), sfxOn = $('mSfx'), sfxVol = $('mSfxVol');
    bgmOn.checked = BGM.on; bgmVol.value = Math.round(BGM.volume * 100);
    sfxOn.checked = SFX.on; sfxVol.value = Math.round(SFX.vol * 100);
    bgmOn.onchange = () => BGM.setOn(bgmOn.checked);
    bgmVol.oninput = () => BGM.setVolume(bgmVol.value / 100);
    sfxOn.onchange = () => SFX.setOn(sfxOn.checked);
    sfxVol.oninput = () => SFX.setVol(sfxVol.value / 100);
    $('helpClose').onclick = () => toggleHelp(false);
    window.addEventListener('mousemove', e => { if (!$('tip').hidden) placeTip(e.clientX, e.clientY); });
    document.addEventListener('contextmenu', e => { if (e.target.closest('.panel')) e.preventDefault(); });
  }
  // タイトル: 職業ごとに「続きから / はじめから」
  let loadingNow = true;
  function buildClassSel() {
    const box = $('classSel');
    box.innerHTML = Object.values(CLASSES).map(C => {
      const s = loadSave(C.id);
      const info = s ? `Lv ${s.level} ・ ${HELLS[Math.min(7, s.maxHell || 0)].name}まで ・ 浄化 ${Object.keys(s.cleared || {}).length}/8` : 'セーブなし';
      return `<div class="clsCard" data-c="${C.id}">
        <div class="clsName">${C.n}</div>
        <div class="clsDesc">${C.desc}</div>
        <div class="clsSave">${info}</div>
        <div class="clsBtns"><button data-act="cont" ${s && !loadingNow ? '' : 'disabled'}>続きから</button><button data-act="new" ${loadingNow ? 'disabled' : ''}>はじめから</button></div>
      </div>`;
    }).join('');
    box.querySelectorAll('.clsCard').forEach(card => {
      const cls = card.dataset.c;
      // カードやボタンにフォーカスが当たったら、その職業のモデルに色をつけて回す
      const on = () => { R.titleFocus(cls); box.querySelectorAll('.clsCard').forEach(c => c.classList.toggle('focus', c === card)); };
      const off = () => { if (!card.matches(':hover') && !card.contains(document.activeElement)) { R.titleFocus(null); card.classList.remove('focus'); } };
      card.addEventListener('mouseenter', on);
      card.addEventListener('focusin', on);
      card.addEventListener('touchstart', on, { passive: true });
      card.addEventListener('mouseleave', off);
      card.addEventListener('focusout', () => setTimeout(off, 0));
      card.querySelector('[data-act="cont"]').onclick = () => startGame(true, cls);
      card.querySelector('[data-act="new"]').onclick = () => {
        if (loadSave(cls) && !confirm(`${CLASSES[cls].n}のセーブデータがあります。最初からはじめると上書きされます。よろしいですか？`)) return;
        startGame(false, cls);
      };
    });
  }
  function setLoading(on) {
    loadingNow = on;
    $('loading').hidden = !on;
    buildClassSel();
  }
  function hideTitle() {
    R.hideTitleModels();
    document.body.classList.add('playing'); $('title').hidden = true; $('hud').hidden = false; }
  function paused() { return menuOpen || helpOpen || dlgOpen; }
  function anyOpen() { return !!leftMode || invOpen || menuOpen || helpOpen || dlgOpen; }
  function closeAll() { closeSheet(); closeLeft(); invOpen = false; $('panelR').hidden = true; menuOpen = false; $('menu').hidden = true; helpOpen = false; $('help').hidden = true; if (dlgOpen) closeDialog(); hideTip(); }
  function closeLeft() { closeSheet(); leftMode = null; $('panelL').hidden = true; hideTip(); }

  // ---------- 文字 ----------
  function msg(text, cls) {
    const el = document.createElement('div');
    el.className = 'msg ' + (cls || '');
    el.textContent = text;
    $('msgs').appendChild(el);
    msgs.push({ el, t: 7 });
    while (msgs.length > 7) msgs.shift().el.remove();
  }
  function hideSpeech() { speechT = 0; $('speech').classList.remove('show'); }
  function banner(text, sub) {
    $('bannerMain').textContent = text; $('bannerSub').textContent = sub || '';
    $('banner').classList.add('show'); bannerT = 3;
  }
  function floater(x, y, z, text, cls) {
    if (floaters.length > 60) { const f = floaters.shift(); f.el.remove(); }
    const el = document.createElement('div');
    el.className = 'fl ' + cls; el.textContent = text;
    $('floaters').appendChild(el);
    const p = R.project(x, y, z);
    el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    floaters.push({ el, x, y, z, t: 0, dx: rnd(-10, 10) });
  }
  function bossIntro(b) {
    banner(b.name, b.def.title || '');
    if (b.def.intro) speech(b.name, b.def.intro);
  }
  function speech(name, text, fairy) {
    fairy = fairy || FAIRIES.some(f => f.n === name);
    $('speech').innerHTML = `<b class="${fairy ? 'fy' : ''}">${esc(name)}</b>「${esc(text)}」`;
    $('speech').classList.add('show'); speechT = 6.5;
  }

  // ---------- 毎フレーム ----------
  function frame(dt) {
    if (!P) return;
    const s = P.s;
    // 珠
    $('hpFill').style.height = (Math.max(0, P.hp) / s.maxHp * 100) + '%';
    $('mpFill').style.height = (Math.max(0, P.mp) / s.maxMp * 100) + '%';
    $('hpTxt').textContent = `${Math.ceil(Math.max(0, P.hp))} / ${s.maxHp}`;
    $('mpTxt').textContent = `${Math.floor(P.mp)} / ${s.maxMp}`;
    $('hpOrb').classList.toggle('poison', !!P.poison);
    $('xpFill').style.width = (P.level >= 99 ? 100 : P.xp / xpNeed(P.level) * 100) + '%';
    $('xpTxt').textContent = `Lv ${P.level}  経験値 ${P.xp} / ${xpNeed(P.level)}`;
    $('potH').querySelector('b').textContent = P.potH;
    $('potM').querySelector('b').textContent = P.potM;
    $('potS').querySelector('b').textContent = P.scrolls;
    $('hpCnt').textContent = '薬' + P.potH;
    $('mpCnt').textContent = '薬' + P.potM;
    $('hbChar').classList.toggle('blink', P.statPts > 0);
    $('hbSkill').classList.toggle('blink', P.skillPts > 0);
    // 技の棚
    document.querySelectorAll('#hotbar .hslot').forEach(el => {
      const id = P.hot[el.dataset.k];
      const sk = id && SKILL[id];
      el.querySelector('.hg').textContent = sk ? sk.g : '';
      el.querySelector('.hm').textContent = sk ? sk.mp : '';
      el.classList.toggle('empty', !sk);
      el.classList.toggle('nomp', !!sk && P.mp < sk.mp);
    });
    // 強化
    $('buffs').innerHTML = P.buffs.map(b => `<span class="buff">${esc(b.n)} ${Math.ceil(b.t)}秒</span>`).join('') + (P.poison ? '<span class="buff bad">毒</span>' : '') + (P.slowT > 0 ? '<span class="buff bad">鈍足</span>' : '') + (P.shield > 0 ? `<span class="buff">骨の鎧 ${Math.ceil(P.shield)}</span>` : '') + (isNecro() ? `<span class="buff">しもべ ${G.minions.filter(m => !m.dead && m.kind !== 'golem').length}/${minionCap(P.level)}${G.minions.some(m => !m.dead && m.kind === 'golem') ? ' +ゴーレム' : ''}</span>` : '');
    // 狙っている敵
    let m = G.hover.mon;
    if (!m && G.lastTarget && G.t < G.lastTargetT && !G.lastTarget.dead) m = G.lastTarget;
    const tb = $('targetBar');
    if (m && !m.boss && !m.mid) {
      tb.hidden = false;
      const cls = m.tier === 2 ? 'r3' : m.tier === 1 ? 'r1' : '';
      tb.querySelector('.tname').innerHTML = `<span class="${cls}">${esc(m.name)}</span> <small>Lv${m.lvl}</small>`;
      tb.querySelector('.tmods').textContent = (m.tier === 2 ? 'ユニーク ' : m.tier === 1 ? '魔将 ' : '') + m.mods.map(k => ELITE_MODS[k].n).join('・');
      tb.querySelector('.tfill').style.width = Math.max(0, m.hp / m.maxHp * 100) + '%';
    } else tb.hidden = true;
    // ボスの体力
    const bosses = G.level ? G.level.mons.filter(b => (b.boss || b.mid) && !b.dead && b.aggro) : [];
    const bb = $('bossBar');
    if (bosses.length) {
      bb.hidden = false;
      tb.style.top = (bosses.length * 46 + 14) + 'px';
      bb.innerHTML = bosses.map(b => `<div class="bb"><div class="bn">${esc(b.name)} <small>${esc(b.def.title || '')}</small></div><div class="bbar"><div class="bfill" style="width:${Math.max(0, b.hp / b.maxHp * 100)}%"></div></div></div>`).join('');
    } else { bb.hidden = true; tb.style.top = '10px'; }
    // 浮かぶ数字
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.t += dt;
      const p = R.project(f.x, f.y, f.z);
      f.el.style.transform = `translate(${p.x + f.dx * f.t * 3}px, ${p.y - f.t * 55}px) translate(-50%, -50%)`;
      f.el.style.opacity = Math.max(0, 1 - Math.max(0, f.t - 0.5) / 0.4);
      if (f.t > 0.9) { f.el.remove(); floaters.splice(i, 1); }
    }
    // 落ちている物の名前
    updateLabels();
    // しもべの体力
    const mbx = $('minionBars');
    const ms = (G.state === 'play' && G.minions) ? G.minions.filter(m => !m.dead) : [];
    while (mbx.children.length < ms.length) { const d = document.createElement('div'); d.className = 'mbar'; d.innerHTML = '<i></i>'; mbx.appendChild(d); }
    for (let i = 0; i < mbx.children.length; i++) {
      const el = mbx.children[i], m = ms[i];
      if (!m) { el.style.display = 'none'; continue; }
      const p = R.project(m.x, m.kind === 'golem' ? 2.6 : 2.0, m.z);
      el.style.display = '';
      el.style.transform = `translate(${p.x - 14}px, ${p.y}px)`;
      el.firstChild.style.width = Math.max(0, m.hp / m.maxHp * 100) + '%';
    }
    // あやかしの HP/MP
    const fb = $('fairyBars');
    const fs = (G.state === 'play' && G.fairies) ? G.fairies : [];
    while (fb.children.length < fs.length) { const d = document.createElement('div'); d.className = 'fbar'; d.innerHTML = '<i class="h"></i><i class="m"></i>'; fb.appendChild(d); }
    for (let i = 0; i < fb.children.length; i++) {
      const el = fb.children[i], f = fs[i];
      if (!f) { el.style.display = 'none'; continue; }
      const p = R.project(f.x, f.y + 0.55, f.z);
      el.style.display = '';
      el.style.transform = `translate(${p.x - 16}px, ${p.y}px)`;
      el.children[0].style.width = (f.st.hp / f.st.maxHp * 100) + '%';
      el.children[1].style.width = (f.st.mp / f.st.maxMp * 100) + '%';
    }
    // 文字
    for (let i = msgs.length - 1; i >= 0; i--) { const mm = msgs[i]; mm.t -= dt; if (mm.t < 1) mm.el.style.opacity = Math.max(0, mm.t); if (mm.t <= 0) { mm.el.remove(); msgs.splice(i, 1); } }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('show'); }
    if (speechT > 0) { speechT -= dt; if (speechT <= 0) $('speech').classList.remove('show'); }
    // 名前(調べられる物)
    const ho = $('hoverName');
    const o = G.hover.obj;
    if (o && !G.hover.mon) { const p = R.project(o.x, o.kind === 'npc' ? 2.2 : 1.4, o.z); ho.hidden = false; ho.textContent = o.name; ho.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`; }
    else ho.hidden = true;
    // 地図
    mapT -= dt;
    if (mapT <= 0) { mapT = 0.12; drawMap(); }
  }

  function updateLabels() {
    const lv = G.level; if (!lv) return;
    const placed = [];
    const W = window.innerWidth, H = window.innerHeight;
    const list = lv.drops.slice().sort((a, b) => b.z + b.x - (a.z + a.x));
    for (const d of list) {
      const p = R.project(d.x, 0.3, d.z);
      const vis = p.x > -50 && p.x < W + 50 && p.y > -20 && p.y < H + 20;
      if (!vis) { if (d.label) d.label.style.display = 'none'; continue; }
      if (!d.label) {
        const L = dropLabel(d);
        const el = document.createElement('div');
        el.className = 'lbl ' + L.c; el.textContent = L.t;
        el.onmousedown = e => {
          e.stopPropagation(); e.preventDefault();
          if (e.button !== 0 || !P || P.dead) return;
          P.order = { type: 'interact', obj: { drop: d, x: d.x, z: d.z } }; P.path = null; P.repeat = null;
        };
        if (d.item) { el.onmouseenter = () => showTip(itemTip(d.item, reqView())); el.onmouseleave = hideTip; }
        $('labels').appendChild(el);
        d.label = el; d.lw = 0;
      }
      const el = d.label;
      el.style.display = '';
      if (!d.lw) { d.lw = el.offsetWidth; d.lh = el.offsetHeight; }
      let x = p.x - d.lw / 2, y = p.y - d.lh - 4;
      for (let k = 0; k < 8; k++) {
        const hit = placed.find(r => x < r.x + r.w && x + d.lw > r.x && y < r.y + r.h && y + d.lh > r.y);
        if (!hit) break;
        y = hit.y - d.lh - 1;
      }
      placed.push({ x, y, w: d.lw, h: d.lh });
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  // ---------- 地図 ----------
  function toggleMap() { mapMode = (mapMode + 1) % 3; $('automap').className = 'm' + mapMode; drawMap(); }
  function drawMap() {
    const cv = $('automap'); const lv = G.level;
    if (!lv || mapMode === 0 || !P) { cv.style.display = 'none'; return; }
    cv.style.display = '';
    const full = mapMode === 2;
    const Wc = full ? Math.min(window.innerWidth * 0.8, 900) : 210, Hc = full ? Math.min(window.innerHeight * 0.75, 700) : 210;
    if (cv.width !== Math.round(Wc) || cv.height !== Math.round(Hc)) { cv.width = Math.round(Wc); cv.height = Math.round(Hc); }
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    if (!full) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, cv.width, cv.height); }
    const s = full ? 7 : 3.2;
    const m = lv.map;
    // 斜め見下ろしに合わせて45度まわす
    g.save();
    g.translate(cv.width / 2, cv.height / 2);
    g.rotate(Math.PI / 4 + Math.PI / 2);
    g.scale(-1, 1);
    const ox = P.x, oz = P.z;
    const rng = full ? 60 : 34;
    const x0 = Math.max(0, Math.floor(ox - rng)), x1 = Math.min(m.w - 1, Math.ceil(ox + rng));
    const y0 = Math.max(0, Math.floor(oz - rng)), y1 = Math.min(m.h - 1, Math.ceil(oz + rng));
    const liq = '#' + lv.theme.liq.toString(16).padStart(6, '0');
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!lv.explored[x + y * m.w]) continue;
      const t = m.t[x + y * m.w];
      const px = (x - ox) * s, py = (y - oz) * s;
      if (t === T_FLOOR) { g.fillStyle = 'rgba(150,130,110,0.28)'; g.fillRect(px, py, s, s); }
      else if (t === T_LIQ) { g.fillStyle = liq; g.globalAlpha = 0.6; g.fillRect(px, py, s, s); g.globalAlpha = 1; }
      else {
        let edge = false;
        for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (gget(m, x + dx, y + dy) !== T_WALL) { edge = true; break; }
        if (edge) { g.fillStyle = 'rgba(220,190,150,0.85)'; g.fillRect(px, py, s, s); }
      }
    }
    for (const o of lv.objs) {
      if (o.deco) continue;
      if (!lv.explored[Math.floor(o.x) + Math.floor(o.z) * m.w]) continue;
      const col = { stairsDown: '#ff4030', stairsUp: '#e0e0a0', waypoint: '#60a0ff', portal: '#40a0ff', npc: '#ffd040', gate: '#ff4020', shrine: '#ffc060', chest: '#c08040' }[o.kind];
      if (!col) continue;
      g.fillStyle = col;
      g.beginPath(); g.arc((o.x - ox) * s, (o.z - oz) * s, Math.max(2.5, s * 0.8), 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(0, 0, Math.max(2.5, s * 0.7), 0, Math.PI * 2); g.fill();
    g.restore();
    if (full) { g.fillStyle = 'rgba(230,210,170,0.9)'; g.font = '16px serif'; g.fillText(`${lv.name} ${lv.sub || ''}`, 12, 24); }
  }

  // ---------- 説明 ----------
  function showTip(html) { const t = $('tip'); t.innerHTML = html; t.hidden = false; placeTip(G.mouse.x, G.mouse.y); }
  function hideTip() { $('tip').hidden = true; }
  function placeTip(x, y) {
    const t = $('tip');
    const w = t.offsetWidth, h = t.offsetHeight;
    let px = x + 18, py = y - h / 2;
    if (px + w > window.innerWidth - 6) px = x - w - 18;
    py = clamp(py, 6, window.innerHeight - h - 6);
    t.style.left = px + 'px'; t.style.top = py + 'px';
  }
  function compareTip(it, extra) {
    let h = `<div class="tipbox">${itemTip(it, reqView(), extra)}</div>`;
    const b = BASES[it.base];
    const eqs = b.slot === 'ring' ? ['ring1', 'ring2'] : [b.slot];
    for (const k of eqs) {
      const cur = P.eq[k];
      if (cur && cur !== it) h += `<div class="tipbox cmp"><div class="cmph">装備中</div>${itemTip(cur, reqView())}</div>`;
    }
    return `<div class="tiprow">${h}</div>`;
  }
  function skillTip(id) {
    const sk = SKILL[id], base = P.skills[id] || 0, lv = skLv(id);
    let h = `<div class="tn r3">${sk.n}</div><div class="tsub">${sk.type === 'active' ? '技' : '常時'} ・ 必要レベル ${sk.req}${sk.mp ? ' ・ マナ ' + sk.mp : ''}</div>`;
    if (lv) h += `<div>ランク ${lv}${lv !== base ? ` (${base}+${lv - base})` : ''}</div><div class="r1">${sk.d(lv)}</div>`;
    if (lv < 20 + (P.s.skillAll || 0)) h += `<div class="tsub" style="margin-top:6px">次のランク</div><div>${sk.d(lv + 1)}</div>`;
    return h;
  }

  // ---------- パネル ----------
  function togglePanel(mode) {
    if (leftMode === mode) closeLeft(); else { leftMode = mode; $('panelL').hidden = false; renderLeft(); }
    SFX.play('click');
  }
  function toggleInv(force) {
    invOpen = force != null ? force : !invOpen;
    $('panelR').hidden = !invOpen;
    if (invOpen) renderInv(); else { hideTip(); closeSheet(); }
    SFX.play('click');
  }
  function toggleMenu(force) { menuOpen = force != null ? force : !menuOpen; $('menu').hidden = !menuOpen; }
  function toggleHelp(force) { helpOpen = force != null ? force : !helpOpen; $('help').hidden = !helpOpen; }
  function refresh() { if (leftMode) renderLeft(); if (invOpen) renderInv(); }

  function renderLeft() {
    const el = $('panelL');
    switch (leftMode) {
      case 'char': el.innerHTML = charHtml(); bindChar(el); break;
      case 'skills': el.innerHTML = skillsHtml(); bindSkills(el); break;
      case 'shopItem': el.innerHTML = shopItemHtml(); bindShopItem(el); break;
      case 'shopGear': el.innerHTML = shopGearHtml(); bindShopGear(el); break;
      case 'stash': el.innerHTML = stashHtml(); bindStash(el); break;
      case 'wp': el.innerHTML = wpHtml(); bindWp(el); break;
      case 'jizo': el.innerHTML = jizoHtml(); break;
      case 'fairy': el.innerHTML = fairyHtml(); bindFairy(el); break;
    }
    const x = el.querySelector('.pclose'); if (x) x.onclick = () => closeLeft();
  }
  const head = (t, sub) => `<div class="phead"><span>${t}</span>${sub ? `<small>${sub}</small>` : ''}<button class="pclose">×</button></div>`;

  // 能力値
  function charHtml() {
    const s = P.s;
    const row = (k, n, d) => `<div class="srow"><span class="sn">${n}</span><b>${s[k]}</b>${s[k] !== P[k] ? `<small>(${P[k]}+${s[k] - P[k]})</small>` : ''}<span class="sd">${d}</span>${P.statPts ? `<button class="plus" data-st="${k}">+</button>` : ''}</div>`;
    const res = (n, v) => `<span class="${v >= 75 ? 'r3' : v < 0 ? 'bad' : ''}">${n} ${v}%</span>`;
    return head(CLASSES[P.cls || 'sword'].n, `レベル ${P.level}`) + `
      <div class="xpline">経験値 ${P.xp} / ${xpNeed(P.level)}</div>
      ${row('str', '筋力', '攻撃力')}
      ${row('dex', '敏捷', '命中・防御')}
      ${row('vit', '体力', '生命 +3')}
      ${row('ene', '気力', 'マナ +2')}
      <div class="pts">${P.statPts ? `残りポイント <b>${P.statPts}</b> (Shift+クリックで5ずつ)` : ''}</div>
      <div class="grid2">
        <div>攻撃力</div><div><b>${s.dmg[0]}〜${s.dmg[1]}</b></div>
        <div>命中</div><div>${s.ar}</div>
        <div>攻撃速度</div><div>${s.swing.toFixed(2)}秒/回</div>
        <div>会心率</div><div>${s.crit}%</div>
        <div>防御</div><div>${s.def}</div>
        <div>防御率(盾)</div><div>${s.block}%</div>
        <div>生命</div><div>${Math.ceil(P.hp)} / ${s.maxHp}</div>
        <div>マナ</div><div>${Math.floor(P.mp)} / ${s.maxMp}</div>
        <div>移動速度</div><div>+${s.frw}%</div>
        <div>吸血/吸魂</div><div>${s.ls}% / ${s.ms}%</div>
        <div>魔法の品</div><div>+${s.mf}%</div>
        <div>お金</div><div>+${s.gf}%</div>
      </div>
      <div class="resrow">${res('火炎', s.res.fire)}${res('冷気', s.res.cold)}${res('雷撃', s.res.light)}${res('毒', s.res.poison)}</div>
      <div class="foot">討伐 ${P.kills} ・ 死亡 ${P.deaths} ・ 浄化した地獄 ${Object.keys(P.cleared).length} / 8</div>`;
  }
  function bindChar(el) {
    el.querySelectorAll('.plus').forEach(b => b.onclick = (e) => {
      const n = e.shiftKey ? Math.min(5, P.statPts) : 1;
      P[b.dataset.st] += n; P.statPts -= n;
      calcStats(); SFX.play('click'); refresh();
    });
  }
  // 技
  function skillsHtml() {
    const rows = SKILLS.filter(sk => sk.cls === (P.cls || 'sword')).map(sk => {
      const base = P.skills[sk.id] || 0, lv = skLv(sk.id);
      const can = P.skillPts > 0 && P.level >= sk.req && base < 20;
      const assign = sk.type === 'active' && base ? `<div class="assign">${['r', '1', '2', '3', '4', '5'].map(k => `<button data-as="${k}" data-id="${sk.id}" class="${P.hot[k] === sk.id ? 'on' : ''}">${k === 'r' ? '右' : k}</button>`).join('')}</div>` : '';
      return `<div class="skrow ${base ? '' : 'locked'}" data-id="${sk.id}">
        <div class="skg">${sk.g}</div>
        <div class="skb"><div><b>${sk.n}</b> <small>${sk.type === 'active' ? '技' : '常時'}${sk.mp ? ' ・ マナ' + sk.mp : ''}</small> <span class="skl">${lv ? 'ランク ' + lv : P.level < sk.req ? `Lv${sk.req}で習得可` : '未習得'}</span></div>
        <div class="skd">${sk.d(Math.max(1, lv))}</div>${assign}</div>
        ${can ? `<button class="plus" data-sk="${sk.id}">+</button>` : ''}
      </div>`;
    }).join('');
    return head(CLASSES[P.cls || 'sword'].n + 'の技', `残り ${P.skillPts} ポイント`) + `<div class="note">「右」は右クリック、1〜5 は数字キーで使う技を割り当て</div>` + rows;
  }
  function bindSkills(el) {
    el.querySelectorAll('.plus').forEach(b => b.onclick = () => {
      const id = b.dataset.sk, sk = SKILL[id];
      const first = !P.skills[id];
      P.skills[id] = (P.skills[id] || 0) + 1; P.skillPts--;
      if (first && sk.type === 'active') {
        const free = ['1', '2', '3', '4', '5'].find(k => !P.hot[k]);
        if (free) P.hot[free] = id;
      }
      calcStats(); SFX.play('click'); refresh();
    });
    el.querySelectorAll('.assign button').forEach(b => b.onclick = () => {
      const k = b.dataset.as, id = b.dataset.id;
      P.hot[k] = P.hot[k] === id ? null : id;
      SFX.play('click'); refresh();
    });
    el.querySelectorAll('.skrow').forEach(r => { r.onmouseenter = () => { if (P.skills[r.dataset.id]) showTip(skillTip(r.dataset.id)); }; r.onmouseleave = hideTip; });
  }

  // 持ち物
  function cellHtml(it, i, extra) {
    if (!it) return `<div class="cell empty"></div>`;
    const ok = canEquip(it, reqView());
    return `<div class="cell ${RARITY_CLASS[it.r]} ${ok ? '' : 'bad'}" data-i="${i}" ${extra || ''}><span>${itemIcon(it)}</span></div>`;
  }
  function renderInv() {
    const el = $('panelR');
    const slot = (k, label) => {
      const it = P.eq[k];
      return `<div class="eqs eq-${k} ${it ? RARITY_CLASS[it.r] : ''}" data-slot="${k}">${it ? `<span>${itemIcon(it)}</span>` : `<small>${label}</small>`}</div>`;
    };
    const cells = [];
    for (let i = 0; i < BAG_MAX; i++) cells.push(cellHtml(P.bag[i], i));
    let hint = '左クリック: 装備 ・ 右クリック: 地面に捨てる';
    if (leftMode === 'shopItem' || leftMode === 'shopGear') hint = '左クリック: 装備 ・ 右クリック: 売る';
    if (leftMode === 'stash') hint = '左クリック: 装備 ・ 右クリック: 倉庫へ預ける';
    if (touchUI()) hint = '品物をタップすると、装備する・売る・預ける・捨てる を選べる';
    el.innerHTML = head('持ち物') + `
      <div class="doll">
        ${slot('helm', '兜')}${slot('amulet', '首飾り')}${slot('weapon', '武器')}${slot('armor', '鎧')}${slot('shield', '盾')}
        ${slot('gloves', '手袋')}${slot('ring1', '指輪')}${slot('belt', '帯')}${slot('ring2', '指輪')}${slot('boots', '靴')}
      </div>
      <div class="goldline">所持金 <b>${P.gold.toLocaleString()}</b> G <button id="btnSort">整理</button></div>
      <div class="bag">${cells.join('')}</div>
      <div class="hint">${hint}</div>`;
    el.querySelector('.pclose').onclick = () => toggleInv(false);
    $('btnSort').onclick = () => sortBag();
    el.querySelectorAll('.eqs').forEach(s => {
      const k = s.dataset.slot;
      s.onmouseenter = () => { const it = P.eq[k]; if (it) showTip(`<div class="tipbox">${itemTip(it, reqView(), { hint: 'クリックで外す' })}</div>`); };
      s.onmouseleave = hideTip;
      s.onclick = () => { hideTip(); if (!P.eq[k]) return; if (touchUI()) itemSheet('eq', k); else unequip(k); };
    });
    el.querySelectorAll('.bag .cell[data-i]').forEach(c => {
      const i = +c.dataset.i;
      c.onmouseenter = () => {
        const it = P.bag[i];
        const shop = leftMode === 'shopItem' || leftMode === 'shopGear';
        showTip(compareTip(it, shop ? { price: Math.floor(itemValue(it) / 4), priceLabel: '売値' } : {}));
      };
      c.onmouseleave = hideTip;
      c.onclick = () => { hideTip(); if (touchUI()) itemSheet('bag', i); else equipFromBag(i); };
      c.oncontextmenu = (e) => {
        e.preventDefault(); hideTip();
        if (leftMode === 'shopItem' || leftMode === 'shopGear') { const it = P.bag[i]; if (it.r >= 2 && !confirm(`${itemName(it)} を売りますか？`)) return; sellItem(i); }
        else if (leftMode === 'stash') { if (P.stash.length >= STASH_MAX) { msg('倉庫がいっぱいだ', 'warn'); return; } P.stash.push(P.bag.splice(i, 1)[0]); SFX.play('equip'); refresh(); }
        else dropFromBag(i);
      };
    });
  }

  // 店: 奪衣婆
  function shopItemHtml() {
    const row = (k, n, d) => `<div class="shoprow"><span class="pot pot${k}"></span><div><b>${n}</b><small>${d}</small></div><span class="price">${potPrice(k)} G</span><button data-buy="${k}" data-n="1">1個</button><button data-buy="${k}" data-n="5">5個</button></div>`;
    return head('奪衣婆の店', '道具屋') + `
      <div class="npcsay">「ひっひっ……生きたまま来るとは物好きな。着物を剥ぐのは死人だけにしてやろう。買うかえ、売るかえ？」</div>
      ${row('H', '回復薬', `生命を ${Math.round(P.s.maxHp * 0.4 + 15)} 回復(Q)`)}
      ${row('M', '気力薬', `マナを ${Math.round(P.s.maxMp * 0.6 + 10)} 回復(W)`)}
      ${row('S', '帰還の札', 'その場に賽の河原への門を開く(R)')}
      <div class="hint">${touchUI() ? '持ち物をタップして「売る」' : '持ち物を右クリックで売れる'}。所持金 ${P.gold.toLocaleString()} G</div>`;
  }
  function bindShopItem(el) { el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buyPot(b.dataset.buy, +b.dataset.n)); }
  // 店: 懸衣翁
  function shopGearHtml() {
    const cells = G.vendorStock.map((it, i) => cellHtml(it, i)).join('');
    const gs = ['weapon', 'shield', 'helm', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet'];
    return head('懸衣翁の店', '武具屋') + `
      <div class="npcsay">「衣領樹に掛けた亡者の衣の重さで、罪の重さを量っておった。今は武具を量っておる。」</div>
      <div class="bag vendor">${cells}</div>
      <div class="sub">運試し <small>(${gamblePrice()} G ・ 何が出るかは買うまでわからない)</small></div>
      <div class="gamble">${gs.map(s => `<button data-g="${s}">${SLOT_ICON[s]} ${SLOT_NAMES[s]}</button>`).join('')}</div>
      <div class="hint">${touchUI() ? '品物をタップして「買う」・持ち物をタップして「売る」' : '品物をクリックで買う ・ 持ち物を右クリックで売る'}。所持金 ${P.gold.toLocaleString()} G</div>`;
  }
  function bindShopGear(el) {
    el.querySelectorAll('.vendor .cell[data-i]').forEach(c => {
      const i = +c.dataset.i;
      c.onmouseenter = () => showTip(compareTip(G.vendorStock[i], { price: itemValue(G.vendorStock[i]), priceLabel: '値段', hint: 'クリックで買う' }));
      c.onmouseleave = hideTip;
      c.onclick = () => { hideTip(); if (touchUI()) itemSheet('vendor', i); else buyItem(i); };
    });
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => gamble(b.dataset.g));
  }
  // 倉庫
  function stashHtml() {
    const cells = []; for (let i = 0; i < STASH_MAX; i++) cells.push(cellHtml(P.stash[i], i));
    return head('蔵', '倉庫') + `<div class="npcsay">「へい、お預かりしやす。地獄の沙汰も金次第……いや、ここはタダでいいっす。」</div><div class="bag stash">${cells.join('')}</div><div class="hint">${touchUI() ? '品物をタップして「取り出す」・持ち物をタップして「預ける」' : 'クリックで持ち物へ戻す ・ 持ち物を右クリックで預ける'}</div>`;
  }
  function bindStash(el) {
    el.querySelectorAll('.stash .cell[data-i]').forEach(c => {
      const i = +c.dataset.i;
      c.onmouseenter = () => showTip(compareTip(P.stash[i], {}));
      c.onmouseleave = hideTip;
      c.onclick = () => {
        hideTip();
        if (touchUI()) { itemSheet('stash', i); return; }
        if (P.bag.length >= BAG_MAX) { msg('持ち物がいっぱいだ', 'warn'); return; } P.bag.push(P.stash.splice(i, 1)[0]); SFX.play('equip'); refresh();
      };
    });
  }
  // 六道の辻
  function wpHtml() {
    const cur = G.level;
    const rows = [`<button class="wp ${cur.kind === 'town' ? 'cur' : ''}" data-h="-1">賽の河原 <small>町</small></button>`];
    HELLS.forEach((h, i) => {
      if (!P.wp[i]) rows.push(`<button class="wp locked" disabled>？？？</button>`);
      else rows.push(`<button class="wp ${cur.h === i && cur.f === 0 ? 'cur' : ''}" data-h="${i}">${i + 1}. ${h.name} <small>Lv${h.lv}〜 ${P.cleared[i] ? '・浄化済み' : ''}</small></button>`);
    });
    return head('六道の辻', '行き先を選ぶ') + `<div class="wplist">${rows.join('')}</div><div class="hint">各地獄の第1層の辻へ飛べる。魔将を倒すと次の地獄が記される。</div>`;
  }
  function bindWp(el) {
    el.querySelectorAll('.wp[data-h]').forEach(b => b.onclick = () => {
      const h = +b.dataset.h;
      closeLeft();
      SFX.play('portal');
      if (h < 0) { const t = getLevel(-1, 0); enterLevel(t, { x: 22.5, z: 26.5 }); }
      else { const lv = getLevel(h, 0); const wpo = lv.objs.find(o => o.kind === 'waypoint'); enterLevel(lv, wpo ? { x: wpo.x + 1.2, z: wpo.z + 1.2 } : lv.start); }
    });
  }
  // 地蔵菩薩
  function jizoHtml() {
    const next = HELLS.findIndex((h, i) => !P.cleared[i]);
    let adv;
    if (next < 0) adv = 'そなたは八大地獄をすべて浄化した。波旬はまた蘇るであろうが……今は休むがよい。';
    else { const h = HELLS[next]; adv = `次に目指すは <b>${h.name}</b>(${h.sin}の罪)。${h.desc} 最奥には <b>${h.boss.map(b => MONS[b].n).join('・')}</b> が待つ。目安はレベル ${h.lv + 4} ほど。`; }
    return head('地蔵菩薩', '癒し') + `
      <div class="npcsay">「よう来た。傷はすべて癒しておいた。」</div>
      <div class="lore2">${adv}</div>
      <div class="lore2 small">第六天魔王 波旬が八大地獄の獄卒と「魔の十軍」を従え、地獄の門を開いて人の世へ攻めのぼろうとしておる。地獄を下るごとに魔将が待ち受けよう。賽の河原の奪衣婆と懸衣翁も、今はそなたの味方じゃ。</div>`;
  }

  // あやかし
  function fairyHtml() {
    const act = P.fairyActive || [], down = P.fairyDown || {};
    const rows = FAIRIES.map(f => {
      const col = '#' + f.col.toString(16).padStart(6, '0');
      if (!(P.fairies || []).includes(f.id)) return `<div class="fyrow locked"><div class="fyico" style="--c:#333">？</div><div class="fyb"><b>？？？</b><div class="skd">${HELLS[f.hell].name} 第2層の牢に捕まっている</div></div></div>`;
      const st = fairyStat(f.id), on = act.includes(f.id), dn = down[f.id];
      return `<div class="fyrow ${dn ? 'down' : ''}">
        <div class="fyico" style="--c:${col}">${f.kind[0]}</div>
        <div class="fyb"><div><b>${f.n}</b> <small>${f.kind}</small> ${dn ? '<span class="bad">消滅中(地蔵菩薩で復活)</span>' : ''}</div>
          <div class="skd">${f.d}</div>
          <div class="fystat"><span>HP ${Math.ceil(st.hp)}/${st.maxHp}</span><span>MP ${Math.floor(st.mp)}/${st.maxMp}</span></div></div>
        <button class="fytog ${on ? 'on' : ''}" data-f="${f.id}">${on ? '同行中' : '待機'}</button>
      </div>`;
    }).join('');
    return head('あやかし', `同行 ${act.length} / ${fairyCap()}`) + `<div class="note">中ボスを倒して助けたあやかしが、まわりを飛んで戦ってくれる。HPが0になると消えてしまうが、賽の河原の地蔵菩薩のもとで復活する。</div>` + rows;
  }
  function bindFairy(el) {
    el.querySelectorAll('.fytog').forEach(b => b.onclick = () => { const id = b.dataset.f; setFairyActive(id, !P.fairyActive.includes(id)); SFX.play('click'); });
  }
  function rescueDialog(fd, joined) {
    const col = '#' + fd.col.toString(16).padStart(6, '0');
    dialog(`${fd.kind} ${fd.n}`, `<p class="fyq">「${esc(fd.capt)}」</p>
      <p>……檻の扉を開けると、小さなあやかしはぎゅっと目をつぶった。けれど、いつまでたっても刃は降りてこない。</p>
      <p class="fyq" style="color:${col}">「${esc(fd.free)}」</p>
      <p class="small"><b style="color:${col}">${fd.n}</b>が仲間になった! ― ${esc(fd.d)}<br>${joined ? '同行して、まわりを飛んで戦ってくれる。' : `同行は${fairyCap()}人まで。F キーの「あやかし」画面で入れ替えられる。`}</p>`);
  }

  function talk(npc) {
    if (npc.id === 'datsueba') { leftMode = 'shopItem'; toggleInv(true); }
    else if (npc.id === 'kenneou') { leftMode = 'shopGear'; toggleInv(true); }
    else if (npc.id === 'kura') { leftMode = 'stash'; toggleInv(true); }
    else if (npc.id === 'jizo') {
      leftMode = 'jizo'; P.hp = P.s.maxHp; P.mp = P.s.maxMp; P.poison = null; SFX.play('shrine');
      const n = reviveFairies();
      if (n) msg(`地蔵菩薩の慈悲で、消えていたあやかし ${n} 人がよみがえった`, 'gold');
    }
    $('panelL').hidden = false; renderLeft();
  }
  function openWaypoint() { leftMode = 'wp'; $('panelL').hidden = false; renderLeft(); }

  // ---------- 会話・死・物語 ----------
  function dialog(title, html) { $('dlgTitle').textContent = title; $('dlgBody').innerHTML = html; $('dialog').hidden = false; dlgOpen = true; }
  function closeDialog() { $('dialog').hidden = true; dlgOpen = false; }
  function intro() {
    dialog('八大地獄', `<p>第六天魔王 波旬(はじゅん)——欲界の頂、他化自在天に坐す魔王が、八大地獄の獄卒と「魔の十軍」を従えて地獄の門を開いた。</p>
      <p>亡者の群れはやがて人の世へあふれ出す。地蔵菩薩の導きで、ひとりの${CLASSES[P.cls || 'sword'].n}が三途の川のほとり、<b>賽の河原</b>に降り立った。</p>
      <p>等活・黒縄・衆合・叫喚・大叫喚・焦熱・大焦熱、そして阿鼻。八つの地獄を下り、魔将を討ち、波旬の玉座へ至れ。</p>
      <p class="small">東の<b>地獄門</b>から等活地獄へ。操作は H キーでいつでも確認できます。</p>`);
  }
  function ending() {
    dialog('魔王討伐', `<p>第六天魔王 波旬は、阿鼻の炎の底に崩れ落ちた。</p>
      <p>「……愚かな。煩悩ある限り、我は何度でも蘇る。衆生の心の中にこそ、我が玉座はあるのだ……」</p>
      <p>魔王の声が消えると、無間の炎はしばし静まり、地獄の門は閉ざされた。</p>
      <p>賽の河原に戻れば、地蔵菩薩が微笑んで待っていることだろう。</p>
      <p class="small">― おわり ― (このまま冒険を続けて、装備集めを楽しめます)</p>`);
  }
  function showDead() {
    G.state = 'dead';
    $('dead').hidden = false;
  }

  return {
    init, setLoading, hideTitle, paused, anyOpen, closeAll, closeLeft, msg, banner, floater, bossIntro, speech, hideSpeech, rescueDialog, frame, refresh,
    toggleMap, togglePanel, toggleInv, toggleMenu, toggleHelp, talk, openWaypoint, intro, ending, showDead,
  };
})();
