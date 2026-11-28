// BGM(mp3)。曲は assets/bgm/ に置く。
//   field.mp3   … 町・屋外エリアを歩いているとき
//   dungeon.mp3 … 迷宮
//   battle.mp3  … 通常の戦闘
//   boss.mp3    … ボス戦(イベントの戦闘 / enemies.json で "boss": true の敵がいる戦闘)
// game.json の floors[] や areas{} に "bgm": "曲名" を書くと、その場所だけ別の曲になる(assets/bgm/曲名.mp3)
// 曲のファイルが無いときは無音になるだけで、ゲームはそのまま動く
const BGM = (() => {
  const audio = new Audio();
  audio.loop = true;
  let cur = null;             // 今流している曲名
  const pos = {};             // 曲ごとの再生位置(戦闘が終わったら、フィールドの曲を続きから流す)
  const RESUME = n => n !== 'battle' && n !== 'boss';
  let fade = null;
  const load = (k, d) => { try { const v = localStorage.getItem('bgm_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem('bgm_' + k, JSON.stringify(v)); } catch (e) { } };
  let volume = load('volume', 0.5), on = load('on', true);

  let rates = {};             // 曲名 → 再生速度(1 未満でゆっくり・低く)
  function applyRate() {
    const r = (cur && rates[cur]) || 1;
    audio.preservesPitch = audio.mozPreservesPitch = audio.webkitPreservesPitch = false;   // 速度と一緒に音程も下げる
    audio.defaultPlaybackRate = r; audio.playbackRate = r;
  }
  const src = n => 'assets/bgm/' + (/\.\w+$/.test(n) ? n : n + '.mp3');
  function tryPlay() { if (on && cur && audio.paused) audio.play().catch(() => { }); } // 自動再生が止められたら、最初のクリックやキー入力で鳴らす

  // 曲を切り替える(同じ曲なら何もしない)。null で止める
  function play(name) {
    if (name === cur) { tryPlay(); return; }
    if (cur && RESUME(cur)) pos[cur] = audio.currentTime;
    cur = name || null;
    clearInterval(fade);
    if (!cur) { audio.pause(); return; }
    audio.src = src(cur);
    audio.currentTime = 0;
    const start = RESUME(cur) && pos[cur] || 0;
    audio.addEventListener('loadedmetadata', () => { if (start < (audio.duration || 0)) audio.currentTime = start; applyRate(); }, { once: true });
    applyRate();
    // 少しずつ音量を上げる
    audio.volume = 0;
    let v = 0;
    fade = setInterval(() => { v = Math.min(volume, v + volume / 10); audio.volume = v; if (v >= volume) clearInterval(fade); }, 40);
    tryPlay();
  }
  function setRates(r) { rates = r || {}; applyRate(); }
  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); clearInterval(fade); audio.volume = volume; save('volume', volume); }
  function setOn(b) { on = b; save('on', on); if (on) tryPlay(); else audio.pause(); }

  ['pointerdown', 'keydown'].forEach(t => window.addEventListener(t, tryPlay));
  return { play, setRates, get rate() { return audio.playbackRate; }, get pitchKept() { return audio.preservesPitch; }, setVolume, setOn, get on() { return on; }, get volume() { return volume; }, get current() { return cur; } };
})();
