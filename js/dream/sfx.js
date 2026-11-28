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
    if (last[n] && now - last[n] < 0.04) return;
    last[n] = now;
    switch (n) {
      case 'swing': noise(0.13, 900, 3200, 0.22); break;
      case 'hit': tone(170, 60, 0.12, 'square', 0.1); noise(0.07, 700, 300, 0.25); break;
      case 'crit': tone(320, 70, 0.2, 'square', 0.14); noise(0.12, 1500, 400, 0.3); break;
      case 'die': tone(220, 45, 0.3, 'sawtooth', 0.08); break;
      case 'bossdie': tone(130, 25, 1.4, 'sawtooth', 0.22); noise(1.2, 600, 80, 0.35, 'lowpass'); break;
      case 'hurt': tone(240, 110, 0.13, 'sawtooth', 0.1); break;
      case 'block': tone(900, 650, 0.09, 'square', 0.08); break;
      case 'gold': tone(1300, 1300, 0.05, 'triangle', 0.12); tone(1750, 1750, 0.07, 'triangle', 0.12, 0.05); break;
      case 'pick': tone(600, 950, 0.08, 'triangle', 0.14); break;
      case 'unique': arp([523, 659, 784, 1046, 1318], 'triangle', 0.14, 0.08); break;
      case 'levelup': arp([392, 523, 659, 784, 1046], 'square', 0.07, 0.09); break;
      case 'drink': tone(300, 620, 0.16, 'sine', 0.15); tone(350, 700, 0.14, 'sine', 0.1, 0.12); break;
      case 'nope': tone(140, 120, 0.14, 'square', 0.07); break;
      case 'cry': noise(0.45, 500, 300, 0.3); tone(210, 140, 0.45, 'sawtooth', 0.1); break;
      case 'dash': noise(0.22, 2400, 500, 0.3); break;
      case 'slam': tone(95, 28, 0.45, 'sine', 0.4); noise(0.35, 300, 80, 0.4, 'lowpass'); break;
      case 'wave': noise(0.32, 3500, 700, 0.25); break;
      case 'nova': tone(380, 1200, 0.3, 'sine', 0.1); break;
      case 'portal': tone(300, 900, 0.5, 'sine', 0.1); tone(450, 1350, 0.5, 'sine', 0.06, 0.05); break;
      case 'chest': tone(200, 200, 0.08, 'square', 0.08); tone(500, 500, 0.12, 'triangle', 0.1, 0.08); break;
      case 'break': noise(0.16, 2600, 1200, 0.28, 'highpass'); break;
      case 'shrine': arp([659, 784, 988], 'sine', 0.14, 0.1); break;
      case 'boss': tone(55, 50, 1.6, 'sawtooth', 0.2); tone(82, 70, 1.6, 'sawtooth', 0.12); break;
      case 'death': tone(220, 50, 1.3, 'sawtooth', 0.18); break;
      case 'equip': noise(0.07, 4000, 2000, 0.2, 'highpass'); break;
      case 'click': tone(800, 800, 0.03, 'square', 0.04); break;
    }
  }
  function setOn(b) { on = b; sv('on', b); }
  function setVol(v) { vol = v; sv('vol', v); if (master) master.gain.value = v * 0.6; }
  ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, () => { if (on) c(); }, { once: true }));
  return { play, setOn, setVol, get on() { return on; }, get vol() { return vol; } };
})();
