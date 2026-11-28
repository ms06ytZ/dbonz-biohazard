'use strict';
// 効果音(WebAudio で合成。音のファイルはいらない)
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null;
  const ld = (k, d) => { try { const v = localStorage.getItem('sfx_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem('sfx_' + k, JSON.stringify(v)); } catch (e) { } };
  let on = ld('on', true), vol = ld('vol', 0.5);
  const last = {};
  function c() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = vol * 0.6; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(f1, f2, dur, type, v, delay) {
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f1, t0);
    if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, f1, f2, v, type, delay) {
    const t0 = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type || 'bandpass'; fl.Q.value = 1.2;
    fl.frequency.setValueAtTime(f1, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }
  function arp(notes, type, v, step) { notes.forEach((f, i) => tone(f, f, 0.18, type, v, i * (step || 0.07))); }
  function play(n) {
    if (!on || !c()) return;
    const now = ctx.currentTime;
    if (last[n] && now - last[n] < (n === 'groan' ? 0.6 : n === 'chew' ? 0.3 : 0.04)) return;
    last[n] = now;
    switch (n) {
      case 'handgun': noise(0.18, 2600, 300, 0.55, 'lowpass'); tone(160, 50, 0.12, 'square', 0.18); break;
      case 'shotgun': noise(0.45, 1800, 120, 0.8, 'lowpass'); tone(90, 30, 0.3, 'sawtooth', 0.3); noise(0.1, 4000, 2000, 0.3, 'highpass', 0.35); break;
      case 'magnum': noise(0.6, 2200, 90, 0.9, 'lowpass'); tone(70, 25, 0.5, 'square', 0.35); break;
      case 'empty': tone(1800, 1600, 0.03, 'square', 0.08); break;
      case 'reload': noise(0.05, 3000, 2000, 0.25, 'highpass'); noise(0.06, 2500, 1800, 0.3, 'highpass', 0.35); tone(900, 700, 0.05, 'square', 0.06, 0.4); break;
      case 'shell': noise(0.06, 2400, 1600, 0.25, 'highpass'); break;
      case 'knife': noise(0.12, 1200, 4200, 0.25); break;
      case 'hit': noise(0.1, 600, 200, 0.4, 'lowpass'); tone(120, 60, 0.08, 'sine', 0.15); break;
      case 'head': noise(0.18, 900, 150, 0.6, 'lowpass'); tone(80, 40, 0.15, 'square', 0.2); break;
      case 'ric': tone(2400, 1800, 0.08, 'triangle', 0.05); break;
      case 'groan': { const f = 70 + Math.random() * 40; tone(f, f * 0.7, 0.9, 'sawtooth', 0.06); noise(0.8, 300, 200, 0.12, 'bandpass'); break; }
      case 'bite': noise(0.15, 1500, 600, 0.5); tone(200, 90, 0.2, 'sawtooth', 0.15); break;
      case 'dog': tone(500, 260, 0.12, 'sawtooth', 0.12); tone(480, 240, 0.12, 'sawtooth', 0.1, 0.16); break;
      case 'crow': tone(900, 600, 0.15, 'sawtooth', 0.08); tone(850, 500, 0.15, 'sawtooth', 0.07, 0.18); break;
      case 'screech': tone(1300, 2200, 0.4, 'sawtooth', 0.09); noise(0.4, 3000, 1500, 0.2); break;
      case 'roar': tone(60, 40, 1.4, 'sawtooth', 0.3); noise(1.2, 400, 100, 0.4, 'lowpass'); break;
      case 'slam': tone(95, 28, 0.45, 'sine', 0.5); noise(0.35, 300, 80, 0.5, 'lowpass'); break;
      case 'die': tone(150, 45, 0.5, 'sawtooth', 0.08); noise(0.3, 400, 100, 0.2, 'lowpass'); break;
      case 'hurt': tone(240, 110, 0.15, 'sawtooth', 0.12); break;
      case 'pick': tone(600, 950, 0.08, 'triangle', 0.14); break;
      case 'key': arp([660, 880, 1320], 'triangle', 0.12, 0.07); break;
      case 'heal': tone(300, 620, 0.25, 'sine', 0.15); tone(450, 900, 0.25, 'sine', 0.1, 0.15); break;
      case 'door': noise(0.5, 300, 120, 0.25, 'lowpass'); tone(110, 90, 0.4, 'sawtooth', 0.04); break;
      case 'locked': tone(200, 180, 0.06, 'square', 0.1); tone(200, 180, 0.06, 'square', 0.1, 0.1); break;
      case 'unlock': tone(1200, 1200, 0.04, 'square', 0.08); noise(0.1, 2000, 800, 0.3, 'highpass', 0.08); break;
      case 'type': for (let i = 0; i < 8; i++) noise(0.03, 3500, 2500, 0.3, 'highpass', i * 0.09 + Math.random() * 0.03); tone(1800, 1800, 0.15, 'sine', 0.08, 0.85); break;
      case 'gate': tone(70, 60, 1.6, 'sawtooth', 0.12); noise(1.6, 500, 200, 0.2, 'lowpass'); break;
      case 'medal': arp([523, 659, 784], 'sine', 0.12, 0.09); break;
      case 'glass': noise(0.5, 6000, 2500, 0.5, 'highpass'); tone(2500, 1800, 0.2, 'triangle', 0.06); break;
      case 'chew': noise(0.14, 700, 220, 0.4, 'lowpass'); noise(0.09, 1600, 500, 0.22, 'bandpass', 0.16); if (Math.random() < 0.4) noise(0.2, 400, 150, 0.3, 'lowpass', 0.28); break;
      case 'sting': tone(311, 300, 1.4, 'sawtooth', 0.12); tone(330, 318, 1.4, 'sawtooth', 0.12); tone(466, 450, 1.0, 'square', 0.05); tone(55, 38, 1.4, 'sine', 0.5); noise(0.9, 3500, 600, 0.45); break;
      case 'break': noise(0.35, 900, 200, 0.5, 'lowpass'); noise(0.15, 2500, 1200, 0.25, 'highpass', 0.05); tone(120, 60, 0.2, 'square', 0.12); break;
      case 'nope': tone(140, 120, 0.14, 'square', 0.07); break;
      case 'click': tone(800, 800, 0.03, 'square', 0.04); break;
      case 'roll': noise(0.25, 800, 300, 0.25); break;
      case 'alarm': tone(880, 660, 0.4, 'square', 0.07); tone(880, 660, 0.4, 'square', 0.07, 0.5); break;
      case 'heart': tone(55, 40, 0.12, 'sine', 0.35); tone(50, 38, 0.12, 'sine', 0.3, 0.2); break;
      case 'boss': tone(55, 50, 1.6, 'sawtooth', 0.2); tone(82, 70, 1.6, 'sawtooth', 0.12); break;
      case 'death': tone(220, 50, 1.3, 'sawtooth', 0.18); break;
      case 'heli': for (let i = 0; i < 10; i++) noise(0.08, 300, 150, 0.35, 'lowpass', i * 0.12); break;
    }
  }
  // ドローン: on で鳴らしはじめ、off でゆっくり消す。k = 大きさ(0〜1)
  let drone = null;
  function setDrone(k) {
    const want = on ? k : 0;
    if (!drone && want <= 0) return;   // 鳴らしていないなら何もしない(音の準備もしない)
    if (!c()) return;
    if (!drone && want > 0) {
      const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(master);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 3; lp.connect(g);
      // ゆっくり揺れるフィルター
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      const oscs = [[41.2, 'sawtooth'], [41.7, 'sawtooth'], [61.7, 'triangle'], [82.4, 'sine']].map(([f, t]) => { const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.connect(lp); o.start(); return o; });
      drone = { g, lp, oscs, lfo, k: 0, stingT: 6 };
    }
    if (!drone) return;
    drone.k = want;
    drone.g.gain.setTargetAtTime(Math.max(0.0001, want * 0.22), ctx.currentTime, 1.5);
  }
  // ときどき鳴る、低い不協和音(ドローンが鳴っているとき)
  function tickDrone(dt) {
    if (!drone || drone.k <= 0 || !on) return;
    drone.stingT -= dt;
    if (drone.stingT <= 0) {
      drone.stingT = 9 + Math.random() * 12;
      const base = [110, 116.5, 98, 103.8][Math.floor(Math.random() * 4)];
      tone(base, base * 0.98, 4.5, 'sine', 0.05 * drone.k); tone(base * 1.06, base * 1.04, 4.5, 'sine', 0.04 * drone.k, 0.4);
    }
  }
  function setOn(b) { on = b; sv('on', b); }
  function setVol(v) { vol = v; sv('vol', v); if (master) master.gain.value = v * 0.6; }
  ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, () => { if (on) c(); }, { once: true }));
  return { play, setDrone, tickDrone, get droneLevel() { return drone ? drone.k : 0; }, setOn, setVol, get on() { return on; }, get vol() { return vol; } };
})();
