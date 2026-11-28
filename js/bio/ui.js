'use strict';
// ============================================================
//  画面(HUD・持ち物・地図・記録・タイトル)
// ============================================================
const UI = (() => {
  const $ = id => document.getElementById(id);
  let modal = null;          // いま開いている窓: 'inv' | 'box' | 'map' | 'file' | 'confirm' | 'menu' | 'help'
  let invSel = -1, mixFrom = -1;
  const floaters = [];
  let msgs = [];
  let ecgX = 0, ecgPhase = 0, ecgLast = 0;
  let hurtA = 0, roomT = 0;
  let boss = null;
  const touch = { on: false, move: null, aim: null, fire: false };

  // ---- アイコン(SVG) ----
  function icon(id) {
    const def = ITEMS[id] || {};
    const c = def.col != null ? '#' + def.col.toString(16).padStart(6, '0') : '#d8c070';
    const s = b => '<svg viewBox="0 0 64 64" class="ico">' + b + '</svg>';
    switch (id) {
      case 'handgun': return s('<path d="M8 22h40v8H30l-2 4h-6l-4 16H8l6-20H8z" fill="#9aa0aa"/><rect x="44" y="20" width="10" height="6" fill="#6a7078"/>');
      case 'shotgun': return s('<path d="M2 30h14l4-4h42v6H26l-6 10H6z" fill="#8a6a40"/><rect x="20" y="24" width="42" height="4" fill="#9aa0aa"/>');
      case 'magnum': return s('<rect x="22" y="22" width="38" height="6" fill="#c8ccd4"/><circle cx="26" cy="30" r="7" fill="#b0b4bc"/><path d="M14 28h10l-4 22h-10z" fill="#7a5030"/>');
      case 'ammoH': case 'ammoS': case 'ammoM': {
        const col = id === 'ammoH' ? '#c0a040' : id === 'ammoS' ? '#c03020' : '#5070c0';
        let b = '<rect x="10" y="30" width="44" height="24" rx="3" fill="' + (id === 'ammoS' ? '#6a2018' : '#4a4a30') + '"/>';
        for (let i = 0; i < 4; i++) b += '<rect x="' + (14 + i * 10) + '" y="14" width="7" height="20" rx="3" fill="' + col + '"/>';
        return s(b);
      }
      case 'herbG': case 'herbR': case 'herbGG': case 'herbGR': case 'herbGGG': {
        const cols = { herbG: ['#40b040'], herbR: ['#d03030'], herbGG: ['#40b040', '#40b040'], herbGR: ['#40b040', '#d03030'], herbGGG: ['#40b040', '#40b040', '#40b040'] }[id];
        let b = '<path d="M16 44h32l-4 14H20z" fill="#7a4a28"/>';
        cols.forEach((cc, i) => { const x = 32 + (i - (cols.length - 1) / 2) * 12; b += '<ellipse cx="' + x + '" cy="30" rx="7" ry="14" fill="' + cc + '" transform="rotate(' + ((i - (cols.length - 1) / 2) * 20) + ' ' + x + ' 42)"/>'; });
        return s(b);
      }
      case 'spray': return s('<rect x="22" y="16" width="20" height="40" rx="4" fill="#e8e8e8"/><rect x="26" y="8" width="12" height="8" fill="#888"/><rect x="24" y="30" width="16" height="10" fill="#40a040"/><path d="M29 35h6M32 32v6" stroke="#fff" stroke-width="2"/>');
      case 'ink': return s('<rect x="12" y="20" width="40" height="28" rx="4" fill="#202020"/><circle cx="24" cy="34" r="6" fill="#666"/><circle cx="40" cy="34" r="6" fill="#666"/>');
      case 'card': return s('<rect x="8" y="16" width="48" height="32" rx="3" fill="' + c + '"/><rect x="12" y="22" width="14" height="16" fill="#204030"/><rect x="30" y="24" width="22" height="3" fill="#204030"/><rect x="30" y="31" width="16" height="3" fill="#204030"/>');
      case 'medalSun': case 'medalMoon': case 'medalStar': {
        const sym = id === 'medalSun' ? '<circle cx="32" cy="32" r="8" fill="#a06010"/>' : id === 'medalMoon' ? '<path d="M36 22a11 11 0 1 0 0 20a8 8 0 1 1 0-20z" fill="#6070a0"/>' : '<path d="M32 20l3.5 8 8.5 .5-6.5 5.5 2 8.5-7.5-4.5-7.5 4.5 2-8.5-6.5-5.5 8.5-.5z" fill="#a09040"/>';
        return s('<circle cx="32" cy="32" r="20" fill="' + c + '" stroke="#806020" stroke-width="3"/>' + sym);
      }
      default:
        if (def.type === 'key') return s('<circle cx="18" cy="32" r="10" fill="none" stroke="' + c + '" stroke-width="6"/><rect x="26" y="29" width="30" height="6" fill="' + c + '"/><rect x="46" y="35" width="5" height="9" fill="' + c + '"/><rect x="38" y="35" width="4" height="7" fill="' + c + '"/>');
        return s('<rect x="12" y="12" width="40" height="40" fill="#888"/>');
    }
  }

  // ---- 初期化 ----
  function init() {
    $('btnHelpT').onclick = () => openHelp();
    $('helpClose').onclick = () => closeAll();
    $('mResume').onclick = () => closeAll();
    $('mHelp').onclick = () => openHelp();
    $('mTitle').onclick = () => { closeAll(); toTitle(); };
    $('mErr').onclick = () => {
      const t = G.errLog.length ? G.errLog.map(e => e.msg + ' (×' + e.n + ')\n  ' + e.stack).join('\n') : 'エラーはありません。';
      showFileText('エラー記録', t);
    };
    const bgm = $('mBgm'), bv = $('mBgmVol'), sfx = $('mSfx'), sv = $('mSfxVol');
    $('mDark').checked = darkMusicOn();
    $('mDark').onchange = () => { setDarkMusic($('mDark').checked); SFX.setDrone(droneLevel()); };
    bgm.checked = BGM.on; bv.value = BGM.volume * 100; sfx.checked = SFX.on; sv.value = SFX.vol * 100;
    bgm.onchange = () => BGM.setOn(bgm.checked); bv.oninput = () => BGM.setVolume(bv.value / 100);
    sfx.onchange = () => SFX.setOn(sfx.checked); sv.oninput = () => SFX.setVol(sv.value / 100);
    $('deadLoad').onclick = () => { $('dead').hidden = true; continueGame(); };
    $('deadNew').onclick = () => { $('dead').hidden = true; newGame(G.diff); };
    $('deadTitle').onclick = () => { $('dead').hidden = true; toTitle(); };
    $('endTitle').onclick = () => { $('ending').hidden = true; toTitle(); };
    window.addEventListener('mousemove', e => { const c = $('cross'); c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; });
    $('mapCv').onclick = () => closeAll();
    $('talk').onclick = () => nextTalk();
    $('healBox').addEventListener('pointerdown', e => { e.stopPropagation(); if (!modal) quickHeal(); });
    setupTouch();
  }
  let loadingNow = false;
  function setLoading(b) {
    loadingNow = b;
    $('loading').hidden = !b;
    document.querySelectorAll('#titleBtns button').forEach(x => x.disabled = b);
  }

  // ---- タイトル ----
  function showTitle() {
    closeAll();
    $('title').hidden = false; $('hud').hidden = true; document.body.classList.remove('playing'); document.body.classList.add('over');
    $('bossBar').hidden = true; $('timer').hidden = true;
    flashback(false); endTitle(false); subtitle(null); fadeFlash('#fff', 0);
    const s = loadSave();
    const box = $('titleBtns');
    box.innerHTML = '';
    const add = (t, sub, fn) => { const b = document.createElement('button'); b.innerHTML = t + (sub ? '<small>' + sub + '</small>' : ''); b.onclick = () => { SFX.play('click'); $('title').hidden = true; startPlay(); fn(); }; box.appendChild(b); };
    if (s) {
      const m = Math.floor(s.stats.time / 60);
      add('つづきから', (s.room || '') + ' ・ ' + Math.floor(m / 60) + '時間' + (m % 60) + '分 ・ ' + (DIFF[s.diff] || DIFF.normal).n, () => continueGame());
    }
    if (inDream()) { const b = document.createElement('button'); b.innerHTML = '夢の続きから<small>井戸の底(夢の地獄)の途中から</small>'; b.className = 'dreamBtn'; b.onclick = () => { location.href = 'dream.html'; }; box.appendChild(b); }
    add('はじめから', 'ふつう', () => newGame('normal'));
    add('はじめから', 'やさしい(弾が多く、受けるダメージが少ない)', () => newGame('easy'));
    setLoading(loadingNow);
  }
  function startPlay() {
    $('hud').hidden = false; document.body.classList.add('playing'); document.body.classList.remove('over');
    $('touchUI').hidden = !touch.on;
    msgs = []; renderMsgs();
  }

  // ---- 窓 ----
  function paused() { return !!modal; }
  function closeAll() {
    ['inv', 'box', 'mapWrap', 'fileWin', 'confirm', 'menu', 'help', 'talk'].forEach(id => $(id).hidden = true);
    modal = null; invSel = -1; mixFrom = -1;
    G.mouse.l = G.mouse.r = false;
  }
  function openModal(id, name) { closeAll(); $(id).hidden = false; modal = name; G.mouse.l = G.mouse.r = false; }
  function onKey(k, e) {
    if (G.state !== 'play' && G.state !== 'dead' && G.state !== 'ending') {
      if (k === 'escape' && modal) { closeAll(); return true; }
      return false;
    }
    if (!modal) return false;
    if (modal === 'talk') { if (k === ' ' || k === 'enter' || k === 'e' || k === 'escape') { e.preventDefault(); nextTalk(); } return true; }
    if (modal === 'confirm') {
      if (k === 'enter' || k === 'y') $('cfYes').click();
      else if (k === 'escape' || k === 'n') $('cfNo').click();
      return true;
    }
    if (k === 'escape' || k === ' ' || k === 'enter' ||
      (k === 'i' && modal === 'inv') || ((k === 'tab' || k === 'm') && modal === 'map') || (k === 'e' && (modal === 'box' || modal === 'file'))) {
      e.preventDefault(); closeAll(); return true;
    }
    if (modal === 'inv' && k >= '0' && k <= '9') { selectInv(k === '0' ? 9 : +k - 1); return true; }
    return true;
  }
  function openMenu() { openModal('menu', 'menu'); }
  function openHelp() { closeAll(); $('help').hidden = false; modal = 'help'; }

  // ---- 持ち物 ----
  function openInv() { openModal('inv', 'inv'); invSel = -1; mixFrom = -1; renderInv(); }
  function selectInv(i) {
    if (mixFrom >= 0) {
      if (P.inv[i]) combine(mixFrom, i);
      mixFrom = -1; invSel = -1; renderInv(); return;
    }
    invSel = P.inv[i] ? i : -1;
    SFX.play('click');
    renderInv();
  }
  function renderInv() {
    const grid = $('invGrid');
    grid.innerHTML = '';
    for (let i = 0; i < INV_MAX; i++) {
      const it = P.inv[i];
      const d = document.createElement('div');
      d.className = 'slot' + (i === invSel ? ' sel' : '') + (i === mixFrom ? ' mix' : '') + (it && it.id === P.weapon ? ' eq' : '');
      if (it) {
        const def = ITEMS[it.id];
        let cnt = '';
        if (def.stack) cnt = '<b>' + it.n + '</b>';
        else if (WEAPONS[it.id]) cnt = '<b>' + P.mag[it.id] + '</b>';
        d.innerHTML = icon(it.id) + cnt + (it.id === P.weapon ? '<i>装備</i>' : '');
        d.title = def.n;
      }
      d.onclick = () => selectInv(i);
      grid.appendChild(d);
    }
    const it = P.inv[invSel];
    const info = $('invInfo'), acts = $('invActs');
    acts.innerHTML = '';
    if (mixFrom >= 0) { info.innerHTML = '<div class="iname">' + ITEMS[P.inv[mixFrom].id].n + '</div><div>何と組み合わせますか?</div>'; }
    else if (it) {
      const def = ITEMS[it.id];
      info.innerHTML = '<div class="iname">' + def.n + (def.stack ? ' ×' + it.n : '') + (WEAPONS[it.id] ? ' (' + P.mag[it.id] + '/' + WEAPONS[it.id].mag + ')' : '') + '</div><div>' + def.d + '</div>';
      const btn = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { fn(); renderInv(); }; acts.appendChild(b); };
      if (def.type === 'weapon') btn(P.weapon === it.id ? '装備中' : '装備する', () => equipWeapon(it.id));
      if (def.type === 'herb' || def.type === 'heal') btn('使う', () => { useItem(invSel); invSel = -1; });
      if (def.type === 'key') btn('使う', () => useItem(invSel));
      btn('組み合わせる', () => { mixFrom = invSel; });
      if (def.type !== 'key' && def.type !== 'weapon') btn('捨てる', () => askConfirm(def.n + 'を捨てますか?', () => { discard(invSel); invSel = -1; openInv(); }, () => openInv()));
    } else info.innerHTML = '<div class="dim">アイテムを選んでください。<br>ハーブは「組み合わせる」で調合できます。<br>弾と銃を組み合わせると弾をこめます。</div>';
    // 体の状態
    $('invHp').innerHTML = condHtml();
    $('invDream').innerHTML = Necro.invHtml();
    // ファイル
    const fl = $('invFiles');
    fl.innerHTML = '';
    G.files.forEach(f => { const b = document.createElement('button'); b.textContent = FILES[f].n; b.onclick = () => readFile(f, true); fl.appendChild(b); });
    if (!G.files.length) fl.innerHTML = '<span class="dim">なし</span>';
  }
  function condHtml() {
    const c = cond();
    return '<span class="cond ' + c.cls + '">' + c.t + '</span>';
  }
  function cond() {
    const k = P.hp / P.maxHp;
    return k > 0.66 ? { t: '良好', cls: 'fine', col: '#40e060', bpm: 1.2 } : k > 0.33 ? { t: '注意', cls: 'caution', col: '#e0c040', bpm: 1.7 } : { t: '危険', cls: 'danger', col: '#ff3030', bpm: 2.4 };
  }

  // ---- アイテムボックス ----
  function openBox() { openModal('box', 'box'); renderBox(); }
  function renderBox() {
    const a = $('boxInv'), b = $('boxList');
    a.innerHTML = ''; b.innerHTML = '';
    for (let i = 0; i < INV_MAX; i++) {
      const it = P.inv[i];
      const d = document.createElement('div');
      d.className = 'slot' + (it && it.id === P.weapon ? ' eq' : '');
      if (it) {
        const def = ITEMS[it.id];
        d.innerHTML = icon(it.id) + (def.stack ? '<b>' + it.n + '</b>' : WEAPONS[it.id] ? '<b>' + P.mag[it.id] + '</b>' : '');
        d.title = def.n + ' → ボックスへ';
        d.onclick = () => { toBox(i); renderBox(); };
      }
      a.appendChild(d);
    }
    if (!G.box.length) b.innerHTML = '<div class="dim">からっぽ</div>';
    G.box.forEach((it, i) => {
      const def = ITEMS[it.id];
      const d = document.createElement('div');
      d.className = 'brow';
      d.innerHTML = icon(it.id) + '<span>' + def.n + (def.stack ? ' ×' + it.n : WEAPONS[it.id] ? ' (' + P.mag[it.id] + ')' : '') + '</span>';
      d.onclick = () => { fromBox(i); renderBox(); };
      b.appendChild(d);
    });
  }

  // ---- ファイル・確認 ----
  function readFile(id, fromInv) {
    const f = FILES[id];
    showFileText(f.n, f.t, fromInv);
  }
  function showFileText(title, text, back) {
    closeAll();
    $('fileWin').hidden = false; modal = 'file';
    $('fileTitle').textContent = title;
    $('fileBody').textContent = text;
    $('fileClose').onclick = () => { if (back) openInv(); else closeAll(); };
  }
  function askConfirm(text, yes, no) {
    closeAll();
    $('confirm').hidden = false; modal = 'confirm';
    $('cfText').textContent = text;
    $('cfYes').onclick = () => { closeAll(); yes && yes(); };
    $('cfNo').onclick = () => { closeAll(); no && no(); };
  }
  function askSave() {
    if (G.escapeT != null) { msg('今は記録している場合ではない!', 'warn'); return; }
    const n = invCount('ink');
    if (!n) { msg('タイプライターだ。インクリボンがあれば記録できる。'); return; }
    askConfirm('タイプライターがある。インクリボンを使って記録しますか?(残り ' + n + ')', () => doSave());
  }

  // ---- 地図 ----
  function openMap() {
    openModal('mapWrap', 'map');
    const cv = $('mapCv');
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const s = Math.floor(Math.min((W - 40) / MAP_W, (H - 110) / MAP_H));
    const ox = Math.floor((W - MAP_W * s) / 2), oy = 70;
    c.fillStyle = 'rgba(0,0,0,0.92)'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#e0d8c0'; c.font = 'bold 22px serif'; c.textAlign = 'center';
    c.fillText('地図 — ' + (P.room ? P.room.name : ''), W / 2, 40);
    const left = {};
    for (const it of G.pickups) if (it.item !== 'file') { const r = roomAt(it.cx, it.cz); if (r) left[r.id] = true; }
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const ri = G.roomGrid[y * MAP_W + x];
      if (ri < 0) continue;
      const r = ROOMS[ri];
      if (!G.explored[r.id]) continue;
      const t = G.map.t[y * MAP_W + x];
      let col = r.safe ? '#2a6a3a' : left[r.id] ? '#7a3030' : '#2a4a7a';
      if (P.room === r) col = r.safe ? '#3a9a4a' : left[r.id] ? '#a04040' : '#3a6aaa';
      if (t === T_LIQ) col = '#1a3040';
      c.fillStyle = col; c.fillRect(ox + x * s, oy + y * s, s, s);
    }
    // 部屋の名前
    c.font = Math.max(10, s * 1.1) + 'px sans-serif'; c.textAlign = 'center';
    for (const r of ROOMS) {
      if (!G.explored[r.id] || r.id === 'escB') continue;
      c.fillStyle = '#e8e0d0';
      c.fillText(r.name, ox + (r.x + r.w / 2) * s, oy + (r.y + r.h / 2) * s + 4);
    }
    // 扉
    for (const d of G.doors) {
      const a = roomAt(d.axis === 'x' ? d.cx : d.cx - 1, d.axis === 'x' ? d.cz - 1 : d.cz), b = roomAt(d.axis === 'x' ? d.cx : d.cx + 1, d.axis === 'x' ? d.cz + 1 : d.cz);
      if (!(a && G.explored[a.id]) && !(b && G.explored[b.id])) continue;
      c.fillStyle = d.locked ? '#ff3030' : '#c0c0c0';
      for (let k = 0; k < d.w; k++) { const x = d.axis === 'x' ? d.x + k : d.x, y = d.axis === 'x' ? d.y : d.y + k; c.fillRect(ox + x * s + 1, oy + y * s + 1, s - 2, s - 2); }
    }
    // 自分
    const px = ox + P.x * s, py = oy + P.z * s, a = P.mesh ? P.mesh.rotation.y : 0;
    c.save(); c.translate(px, py); c.rotate(-a + Math.PI);
    c.fillStyle = '#ffe040'; c.beginPath(); c.moveTo(0, -s * 1.2); c.lineTo(s * 0.8, s * 0.8); c.lineTo(-s * 0.8, s * 0.8); c.closePath(); c.fill();
    c.restore();
    c.font = '13px sans-serif'; c.fillStyle = '#b0a890'; c.textAlign = 'center';
    c.fillText('赤い部屋 = まだアイテムがある ・ 青い部屋 = 取りつくした ・ 緑 = セーフルーム ・ 赤い扉 = 鍵がかかっている  (Tab / クリックで閉じる)', W / 2, H - 18);
  }

  // ---- メッセージ ----
  function msg(text, cls) {
    msgs.push({ text, cls: cls || '', t: 0 });
    if (msgs.length > 3) msgs.shift();
    renderMsgs();
  }
  function renderMsgs() {
    const el = $('msgs');
    el.innerHTML = msgs.map(m => '<div class="m ' + m.cls + '">' + m.text + '</div>').join('');
  }
  function roomName(name, safe) {
    const el = $('roomName');
    el.textContent = name; el.className = safe ? 'safe' : '';
    el.style.opacity = 1; roomT = 3;
  }
  function floater(x, y, z, text, cls) {
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || ''); el.textContent = text;
    $('floaters').appendChild(el);
    floaters.push({ el, x, y, z, t: 0 });
  }
  function clearFloaters() { floaters.forEach(f => f.el.remove()); floaters.length = 0; }
  function hurt(dmg) { hurtA = Math.min(0.75, hurtA + 0.25 + dmg / 80); }
  // 演出中: 上下の黒帯、HUD を隠す
  function cine(on) {
    document.body.classList.toggle('cine', !!on);
    $('cineSkip').hidden = !on || touch.on;
  }
  // 演出の大きな文字。null で消す
  function caption(html, cls) {
    const el = $('cineCap');
    if (!html) { el.hidden = true; el.className = ''; return; }
    el.innerHTML = html; el.className = cls || ''; el.hidden = false;
    void el.offsetWidth; el.classList.add('show');
  }
  // 会話: lines = [[名前, 文], ...]。クリック / Space / Enter で次へ
  let talkQ = null;
  function talk(lines, done) {
    closeAll();
    talkQ = { lines, i: 0, done };
    $('talk').hidden = false; modal = 'talk';
    showTalk();
  }
  function showTalk() {
    const [who, text] = talkQ.lines[talkQ.i];
    $('talkName').textContent = who; $('talkText').textContent = text;
    $('talkName').className = who === 'ナノカ' ? 'me' : '';
    SFX.play('click');
  }
  function nextTalk() {
    if (!talkQ) return;
    talkQ.i++;
    if (talkQ.i >= talkQ.lines.length) { const d = talkQ.done; talkQ = null; $('talk').hidden = true; modal = null; d && d(); return; }
    showTalk();
  }
  function fade(col, text) {
    const f = $('fader');
    f.style.background = col || '#000'; f.textContent = text || '';
    f.hidden = false; f.style.transition = 'opacity 1.5s'; f.style.opacity = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => f.style.opacity = 1));
  }
  function fadeIn() {
    const f = $('fader');
    f.style.transition = 'opacity 2.2s'; f.style.opacity = 0;
    setTimeout(() => { if (f.style.opacity === '0') f.hidden = true; }, 2300);
  }
  // エンディング: 回想(セピア)・字幕・白いフラッシュ・END
  function flashback(on) { document.body.classList.toggle('flashback', !!on); }
  function subtitle(text) {
    const el = $('subtitle');
    if (!text) { el.classList.remove('show'); return; }
    el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function fadeFlash(col, k) { const f = $('flashW'); f.style.background = col; f.style.opacity = Math.max(0, Math.min(1, k)); }
  function endTitle(on) { $('endMark').classList.toggle('show', !!on); }
  function bossBar(m) { boss = m; $('bossBar').hidden = !m; if (m) $('bossName').textContent = m.def.n; }

  // ---- 死亡・エンディング ----
  function showDead(cause) {
    closeAll();
    $('hud').hidden = true; document.body.classList.remove('playing'); document.body.classList.add('over');
    $('touchUI').hidden = true;
    $('dead').hidden = false;
    $('deadCause').textContent = cause || '……';
    $('deadLoad').hidden = !loadSave();
  }
  function showEnding() {
    closeAll();
    $('hud').hidden = true; document.body.classList.remove('playing'); document.body.classList.add('over');
    $('touchUI').hidden = true;
    $('bossBar').hidden = true; $('timer').hidden = true;
    const st = G.stats, min = st.time / 60;
    const acc = st.shots ? st.hits / st.shots : 0;
    let score = 100 - Math.max(0, min - 25) * 1.5 - Math.max(0, st.saves - 3) * 4 - Math.max(0, st.heals - 6) * 2 + (acc - 0.6) * 20;
    if (G.diff === 'easy') score -= 10;
    const rank = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';
    const fmt = t => { const s = Math.floor(t); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
    $('endStats').innerHTML =
      '<tr><td>クリアタイム</td><td>' + fmt(st.time) + '</td></tr>' +
      '<tr><td>難易度</td><td>' + D().n + '</td></tr>' +
      '<tr><td>記録した回数</td><td>' + st.saves + '</td></tr>' +
      '<tr><td>倒した敵</td><td>' + st.kills + '</td></tr>' +
      '<tr><td>命中率</td><td>' + Math.round(acc * 100) + '%</td></tr>' +
      '<tr><td>回復した回数</td><td>' + st.heals + '</td></tr>';
    $('endRank').textContent = rank;
    $('ending').hidden = false;
  }

  // ---- 毎フレーム ----
  function frame(dt) {
    // ダメージの赤
    hurtA = Math.max(0, hurtA - dt * 1.2);
    $('hurtFlash').style.opacity = hurtA;
    if (G.state !== 'play') { $('cross').hidden = true; return; }
    const c = cond();
    $('lowHp').style.opacity = c.cls === 'danger' ? 0.55 + Math.sin(G.t * 5) * 0.25 : c.cls === 'caution' ? 0.2 : 0;
    // 心電図
    drawEcg(dt, c);
    $('condTxt').textContent = c.t; $('condTxt').className = 'cond ' + c.cls;
    // 武器
    const w = P.weapon, W = WEAPONS[w];
    if (W) {
      $('wIcon').innerHTML = icon(w);
      $('wName').textContent = W.n;
      $('wAmmo').innerHTML = '<b class="' + (P.mag[w] === 0 ? 'zero' : '') + '">' + P.mag[w] + '</b> / ' + ammoFor(w);
    } else { $('wIcon').innerHTML = ''; $('wName').textContent = 'ナイフ'; $('wAmmo').textContent = '—'; }
    const ra = P.act && P.act.type === 'reload' ? P.act.t / P.act.dur : -1;
    $('wReload').style.width = ra >= 0 ? (ra * 100) + '%' : '0%';
    $('wReload').parentNode.style.visibility = ra >= 0 ? 'visible' : 'hidden';
    Necro.hud();
    // 回復の枠: 次に使うアイテムと、回復アイテムの数
    const hk = pickHeal(), hb = $('healBox');
    const hid = hk >= 0 ? P.inv[hk].id : '';
    if (hb.dataset.id !== hid) { hb.dataset.id = hid; $('healIcon').innerHTML = hid ? icon(hid) : ''; }
    $('healCnt').textContent = healCount();
    hb.className = hk < 0 ? 'none' : P.hp < P.maxHp * 0.34 ? 'urgent' : '';
    $('wSlots').innerHTML = WEAPON_ORDER.map((k, i) => '<span class="' + (hasItem(k) ? (k === w ? 'on' : 'have') : '') + '">' + (i + 1) + '</span>').join('');
    // 調べる
    const n = nearestInteract();
    const lbl = interactLabel(n);
    const pr = $('prompt');
    if (lbl && !modal && !P.grab) {
      let what = '';
      if (n.kind === 'pickup') what = n.o.item === 'file' ? FILES[n.o.file].n : ITEMS[n.o.item].n;
      pr.innerHTML = '<kbd>' + (touch.on ? '調' : 'E') + '</kbd> ' + lbl + (what ? ': ' + what : '');
      pr.hidden = false;
    } else pr.hidden = true;
    // つかまれ
    $('grabBar').hidden = !P.grab;
    if (P.grab) $('grabFill').style.width = Math.max(0, P.grab.t / 1.4 * 100) + '%';
    // 照準
    const cr = $('cross');
    cr.hidden = touch.on || !!modal;
    const sp = W ? (W.spread + (W.steady - W.spread) * P.steady) : 0.1;
    const px = Math.max(10, sp * 120 + (P.recoil || 0) * 12);
    cr.style.width = cr.style.height = (px * 2) + 'px';
    cr.className = G.mouse.r ? 'aim' : '';
    // メッセージ
    for (const m of msgs) m.t += dt;
    if (msgs.length && msgs[0].t > 5) { msgs.shift(); renderMsgs(); }
    // 部屋の名前
    roomT -= dt; if (roomT < 1) $('roomName').style.opacity = Math.max(0, roomT);
    // 浮かぶ文字
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.t += dt;
      const p = R.project(f.x, f.y + f.t * 0.8, f.z);
      f.el.style.left = p.x + 'px'; f.el.style.top = p.y + 'px'; f.el.style.opacity = Math.max(0, 1 - f.t / 1.1);
      if (f.t > 1.1) { f.el.remove(); floaters.splice(i, 1); }
    }
    // ボス
    if (boss) { $('bossFill').style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%'; if (boss.dead) bossBar(null); }
    // 自爆タイマー
    const tm = $('timer');
    if (G.escapeT != null && !G.flags.won) {
      tm.hidden = false;
      const s = Math.max(0, G.escapeT);
      tm.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s) % 60).padStart(2, '0') + '.' + String(Math.floor(s * 100) % 100).padStart(2, '0');
      tm.className = s < 30 ? 'hurry' : '';
    } else tm.hidden = true;
  }
  function drawEcg(dt, c) {
    const cv = $('ecg'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
    ecgPhase += dt * c.bpm;
    const speed = 70;
    const nx = ecgX + dt * speed;
    // 少し先を消す
    x.fillStyle = 'rgba(0,10,0,0.9)';
    x.fillRect(Math.floor(ecgX) + 1, 0, 14, H);
    x.strokeStyle = c.col; x.lineWidth = 2; x.shadowColor = c.col; x.shadowBlur = 6;
    const yOf = ph => {
      const p = ph % 1;
      if (p < 0.08) return H * 0.55;
      if (p < 0.11) return H * 0.62;
      if (p < 0.15) return H * 0.12;
      if (p < 0.19) return H * 0.82;
      if (p < 0.24) return H * 0.5;
      if (p < 0.34) return H * 0.42 + Math.sin((p - 0.24) / 0.1 * Math.PI) * -4;
      return H * 0.55;
    };
    x.beginPath(); x.moveTo(ecgX, ecgLast || H * 0.55);
    const y = yOf(ecgPhase);
    x.lineTo(nx, y); x.stroke();
    x.shadowBlur = 0;
    ecgLast = y; ecgX = nx;
    if (ecgX > W) { ecgX = 0; x.fillStyle = 'rgba(0,10,0,1)'; x.fillRect(0, 0, 16, H); }
  }

  // ---- タッチ操作(スマホ) ----
  function setupTouch() {
    touch.on = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    const ui = $('touchUI');
    if (!touch.on) { ui.hidden = true; return; }
    const stick = (el, onMove, onEnd) => {
      let id = null, cx = 0, cy = 0;
      const knob = el.querySelector('.knob');
      el.addEventListener('touchstart', e => { const t = e.changedTouches[0]; id = t.identifier; const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(t); e.preventDefault(); }, { passive: false });
      const move = t => {
        let dx = (t.clientX - cx) / 50, dy = (t.clientY - cy) / 50;
        const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        knob.style.transform = 'translate(' + dx * 40 + 'px,' + dy * 40 + 'px)';
        onMove(dx, dy);
      };
      el.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === id) move(t); e.preventDefault(); }, { passive: false });
      const end = e => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; knob.style.transform = ''; onEnd(); } };
      el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    };
    stick($('stickL'), (dx, dy) => { touch.move = Math.hypot(dx, dy) > 0.2 ? { x: dx, y: dy } : null; }, () => { touch.move = null; });
    stick($('stickR'), (dx, dy) => {
      const l = Math.hypot(dx, dy);
      if (l > 0.25) {
        // 画面の向き → ワールドの向き
        const wx = (dx + dy) * Math.SQRT1_2, wz = (-dx + dy) * Math.SQRT1_2, wl = Math.hypot(wx, wz) || 1;
        touch.aim = { x: wx / wl, z: wz / wl };
      }
      touch.fire = l > 0.85;
    }, () => { touch.aim = null; touch.fire = false; });
    const tb = (id, fn) => $(id).addEventListener('touchstart', e => { e.preventDefault(); if (G.state === 'play' && !modal) fn(); }, { passive: false });
    tb('tReload', startReload); tb('tKnife', startKnife); tb('tRoll', startRoll); tb('tUse', interact);
    tb('tHeal', quickHeal); tb('tSwap', () => cycleWeapon(1)); tb('tInv', openInv); tb('tMap', openMap); tb('tMenu', openMenu);
    tb('tFire', () => { touch.fire = true; setTimeout(() => touch.fire = false, 120); });
    ['tReload', 'tKnife', 'tRoll', 'tUse', 'tHeal', 'tSwap', 'tInv', 'tMap', 'tMenu', 'tFire'].forEach(id => $(id).addEventListener('touchstart', () => { if (P && P.grab) struggle(); }));
  }

  return {
    init, setLoading, showTitle, startPlay, paused, closeAll, onKey, openMenu, openInv, openBox, openMap, readFile, askSave,
    msg, roomName, floater, cine, caption, flashback, subtitle, fadeFlash, endTitle, talk, fade, fadeIn, confirm: askConfirm, clearFloaters, hurt, bossBar, showDead, showEnding, frame,
    get touch() { return touch.on ? touch : null; },
  };
})();
