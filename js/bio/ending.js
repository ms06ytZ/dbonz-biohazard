'use strict';
// ============================================================
//  エンディング
//  1. ヘリに乗りこむ(ヘリポート)        0  〜 6.5秒
//  2. 回想: ベヒモスが崩れ落ちる(セピア)  6.5〜12.5秒
//  3. 夜明けの空をゆくヘリ(遠景)         12.5〜16.5秒
//  4. 窓ごしのナノカの大写し + セリフ     16.5〜24.5秒
//  5. 日の出へ飛び去るヘリ → END          24.5〜
//  クリック / Space で END まで飛ばせる。END のあとクリックで成績
// ============================================================
const HELIPAD = { x: 71.5, z: 7.5 };
const ROTOR_SPD = 26;
// 救助ヘリ: 自爆装置が作動すると、ヘリポートへ降りてくる
function spawnHeli() {
  if (G.heli) return;
  const mesh = R.makeObject({ kind: 'heli' });
  mesh.rotation.y = -Math.PI / 2;            // 扉(右側)を南(入口側)へ
  mesh.position.set(HELIPAD.x, 12, HELIPAD.z);
  R.addToLevel(mesh);
  G.heli = { mesh, y: 12, t: 0, sndT: 0 };
}
function heliDoor() { return { x: HELIPAD.x, z: HELIPAD.z + 1.4 }; }
function updateHeli(dt) {
  const h = G.heli; if (!h) return;
  h.t += dt;
  h.y = Math.max(0, h.y - dt * 1.6);
  const u = h.mesh.userData;
  u.rotor.rotation.y += dt * ROTOR_SPD; u.trotor.rotation.x += dt * ROTOR_SPD * 1.4;
  u.lamp.visible = Math.sin(h.t * 6) > 0;
  h.mesh.position.y = h.y + (h.y > 0 ? Math.sin(h.t * 2) * 0.1 : 0);
  h.sndT -= dt;
  if (h.sndT <= 0 && P && Math.hypot(P.x - HELIPAD.x, P.z - HELIPAD.z) < 22) { h.sndT = 1.3; SFX.play('heli'); }
  if (h.y === 0 && !h.told) { h.told = true; UI.msg('救助ヘリが降りてきた! 乗りこめ!', 'item'); }
}

// ---- 演出 ----
const E_T = [6.5, 12.5, 16.5, 24.5, 29.5];   // 場面の切り替わり
function startEnding() {
  G.flags.won = true;
  G.state = 'ending';
  G.mouse.l = G.mouse.r = false;
  P.act = null; P.grab = null;
  const A = { x: 220, z: 120 }, B = { x: 220, z: -120 };
  G.ending = { t: 0, A, B, stage: R.buildEndingStage(A, B), from: { x: P.x, z: P.z }, said: false, fired: {} };
  UI.cine(true);
  BGM.play(null);
  R.setLaser(false);
}
function skipEnding() {
  const e = G.ending; if (!e) return;
  if (e.t < E_T[3] + 1) { e.t = E_T[3] + 1; e.fired = { boss: 1, slam: 1, say: 1, bgm: 1 }; UI.flashback(false); UI.subtitle(null); }
  else if (e.endShown) finishEnding();
}
function finishEnding() {
  const e = G.ending; if (!e || e.done) return;
  e.done = true;
  UI.cine(false); UI.subtitle(null); UI.flashback(false); UI.endTitle(false);
  UI.showEnding();
}
function updateEnding(dt) {
  const e = G.ending; if (!e || e.done) return;
  e.t += dt;
  const t = e.t, st = e.stage;
  const once = k => { if (e.fired[k]) return false; e.fired[k] = true; return true; };
  const ease = k => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  // 舞台の小物はいつも動かす
  st.heli.userData.rotor.rotation.y += dt * ROTOR_SPD;
  st.heli.userData.trotor.rotation.x += dt * ROTOR_SPD * 1.4;
  st.fire.forEach((f, i) => f.scale.y = 1.2 + Math.sin(G.t * 9 + i * 1.7) * 0.4);
  st.smoke.forEach((s, i) => { s.position.y += dt * 0.6; s.position.x += dt * 0.25; if (s.position.y > 13) s.position.set(-1 + i * 0.5, 4, -0.4); });
  G.t += dt;
  if (t < E_T[0]) sceneBoard(e, t, dt);
  else if (t < E_T[1]) sceneFlashback(e, t - E_T[0], dt, once);
  else if (t < E_T[2]) sceneSky(e, t - E_T[1], E_T[2] - E_T[1], false, once);
  else if (t < E_T[3]) sceneWindow(e, t - E_T[2], dt, once);
  else sceneSky(e, t - E_T[3], E_T[4] - E_T[3], true, once);
  if (t > E_T[4] - 1.2 && !e.endShown) { e.endShown = true; UI.endTitle(true); }
  if (t > E_T[4] + 3.5) finishEnding();   // END のあと、しばらくして成績へ
}
// 1. 乗りこむ
function sceneBoard(e, t, dt) {
  const h = G.heli || (spawnHeli(), G.heli);
  h.y = Math.max(0, h.y - dt * 3);
  const u = h.mesh.userData;
  u.rotor.rotation.y += dt * ROTOR_SPD; u.trotor.rotation.x += dt * ROTOR_SPD * 1.4;
  if (Math.floor(t / 1.3) !== Math.floor((t - dt) / 1.3)) SFX.play('heli');
  const door = heliDoor();
  R.setLights({ amb: 0x506070, ambI: 0.9, dirCol: 0xc0d0ff, dirI: 0.5, dirFrom: [door.x + 5, 10, door.z + 8], dirTo: [door.x, 0, door.z], pl: 0.4, bg: 0x02030a });
  R.setFlashlight(P.x, P.z, 0, -1, false);
  // ナノカが扉まで走って、乗りこむ
  const run = Math.min(1, t / 2.2);
  if (t < 2.2) {
    P.x = e.from.x + (door.x - e.from.x) * run; P.z = e.from.z + (door.z + 0.6 - e.from.z) * run;
    P.mesh.rotation.y = Math.atan2(door.x - e.from.x, door.z + 0.6 - e.from.z);
    P.mesh.position.set(P.x, 0, P.z);
    P.mesh.userData.moving = true; P.mesh.userData.running = true;
    R.animate(P.mesh, 'run', G.t, 0);
  } else if (t < 3.0) {
    // ステップに足をかけて、中へ
    const k = (t - 2.2) / 0.8;
    P.mesh.rotation.y = Math.PI;   // ヘリのほう(北)を向く
    P.mesh.position.set(door.x, 0.25 * k + 0.2, door.z + 0.6 - k * 0.9);
    R.animate(P.mesh, 'walk', G.t, 0);
  } else P.mesh.visible = false;
  // 飛び立つ
  if (t > 3.6) {
    const k = t - 3.6;
    h.mesh.position.set(HELIPAD.x - k * k * 0.9, k * 2.2, HELIPAD.z);
    h.mesh.rotation.x = Math.min(0.25, k * 0.12);   // 機首を下げて前へ
  } else h.mesh.position.set(HELIPAD.x, h.y, HELIPAD.z);
  // カメラ: 斜め横から。飛び立つと見上げる
  const cx = HELIPAD.x + 0.5, cz = HELIPAD.z + 3, ty = t > 3.6 ? Math.min(5, (t - 3.6) * 1.5) : 0.8;
  const v = new THREE.Vector3(0.75, 0.35, 1).normalize();
  R.setView(t > 3.6 ? 10 + (t - 3.6) * 1.2 : 9);
  R.camLook(cx + v.x * 30, ty + v.y * 30, cz + v.z * 30, cx, ty, cz, 0.1);
  if (t > 5.6) UI.fadeFlash('#ffffff', (t - 5.6) / 0.9);
}
// 2. 回想: ベヒモスが崩れ落ちる
function sceneFlashback(e, t, dt, once) {
  if (once('fb')) {
    UI.fadeFlash('#ffffff', 0);
    UI.flashback(true);
    if (G.heli) G.heli.mesh.visible = false;
    const at = G.flags.bossAt || { x: 49, z: 5, face: 0 };
    // 倒れていた体は隠して、立っている姿を作り直す
    for (const m of G.mons) if (m.def.boss) m.mesh.visible = false;
    e.boss = R.makeMonster(MONS.boss);
    e.boss.rotation.order = 'YXZ';
    e.boss.position.set(at.x, 0, at.z); e.boss.rotation.y = at.face;
    R.addToLevel(e.boss);
    e.bossAt = at;
    R.setLights({ amb: 0xa09080, ambI: 1.0, dirCol: 0xffffff, dirI: 0.6, dirFrom: [at.x + 5, 10, at.z + 8], dirTo: [at.x, 0, at.z], pl: 0, bg: 0x000000 });
    R.setFlashlight(0, 0, 0, 1, false);
  }
  const at = e.bossAt, b = e.boss, u = b.userData;
  // ゆっくり崩れる(1.2秒たってから、ひざをつくように前へ倒れる)
  const k = Math.max(0, Math.min(1, (t - 1.2) / 2.6));
  b.rotation.x = ease3(k) * Math.PI / 2 * 0.92;
  b.position.y = 0;
  if (u.heart) u.heart.scale.setScalar(Math.max(0.02, 0.22 * (1 - k)) + (k < 1 ? Math.abs(Math.sin(t * 3)) * 0.04 * (1 - k) : 0));
  R.animate(b, 'idle', t * 0.4, 0);
  if (Math.floor(t / 1.1) !== Math.floor((t - dt) / 1.1) && k < 0.9) SFX.play('heart');
  if (k >= 0.95 && once('slam')) { SFX.play('slam'); sparksAt(at.x + Math.sin(at.face) * 2.5, 0.2, at.z + Math.cos(at.face) * 2.5, 0x807070, 16); }
  // カメラ: 正面の低い位置からゆっくり寄る
  const base = at.face + 0.35;
  const v = new THREE.Vector3(Math.sin(base), 0.18, Math.cos(base)).normalize();
  const ty = 1.8 - k * 1.2;
  R.setView(6.5 - t * 0.35);
  R.camLook(at.x + v.x * 20, ty + v.y * 20, at.z + v.z * 20, at.x, ty, at.z, 14);
  if (t > 5.2) UI.fadeFlash('#ffffff', (t - 5.2) / 0.8);
}
function ease3(k) { return k * k * (3 - 2 * k); }
// 3・5. 夜明けの空(遠景)。last: 日が昇りきって、ヘリが太陽のほうへ飛び去る
function sceneSky(e, t, len, last, once) {
  const A = e.A, st = e.stage;
  if (once(last ? 'sky2' : 'sky1')) {
    UI.fadeFlash('#ffffff', 0);
    UI.flashback(false);
    if (e.boss) { R.removeObj(e.boss); e.boss = null; }
    for (const m of G.mons) if (m.def.boss) m.mesh.visible = true;
    if (once('bgm')) BGM.play('field');
    R.setLights({ amb: 0x806070, ambI: 1.0, dirCol: 0xffb070, dirI: 1.1, dirFrom: [A.x + 6, 20, A.z + 60], dirTo: [A.x, 0, A.z], pl: 0, bg: 0x000000 });
    R.setFlashlight(0, 0, 0, 1, false);
  }
  const k = t / len;
  // 太陽: 1回目は山から顔を出すところ、2回目は昇りきる
  const sy = last ? 4 + k * 6 : -3 + k * 7;
  st.sun.position.y = sy;
  st.sunGlow.material.opacity = 0.35 + (last ? 0.3 : k * 0.2);
  // ヘリ: 左から右へ / 2回目は太陽へ向かって小さくなる
  if (!last) { st.heli.position.set(-16 + k * 26, 7 + Math.sin(t * 1.5) * 0.3, 8); st.heli.scale.setScalar(1); }
  else { st.heli.position.set(4 + k * 3, 8 + k * 3, 8 + k * 40); st.heli.scale.setScalar(1 - k * 0.5); }
  st.heli.rotation.y = last ? 0.2 : Math.PI / 2;
  st.heli.rotation.x = last ? 0 : 0.12;
  R.setView(last ? 24 - k * 2 : 22);
  R.camLook(A.x + 2, 6, A.z - 20, A.x + 2, 6, A.z + 30, 0.1);
}
// 4. 窓ごしのナノカ
function sceneWindow(e, t, dt, once) {
  const B = e.B, st = e.stage;
  if (once('win')) {
    P.mesh.visible = true;
    P.mesh.rotation.set(0, 0, 0);
    P.mesh.position.set(B.x, 0, B.z);
    R.showWeapon(P.mesh, 'none');
    R.setLights({ amb: 0x302838, ambI: 0.55, dirCol: 0xffa060, dirI: 1.5, dirFrom: [B.x + 4, 3, B.z + 8], dirTo: [B.x, 1.5, B.z], pl: 0, bg: 0x000000 });
    R.setFlashlight(0, 0, 0, 1, false);
  }
  P.mesh.userData.moving = false;
  R.animate(P.mesh, 'idle', G.t * 0.5, 0);
  // うつむき気味に、窓の外(朝日)を見る
  R.moodPose(P.mesh, 0.22 + Math.sin(t * 0.6) * 0.02, -0.35, 0.06);
  // 窓に映る朝日がゆっくり昇る
  st.reflect.position.y = -0.25 + t * 0.05;
  st.reflect.material.opacity = 0.28 + Math.sin(t * 1.3) * 0.06;
  // カメラ: 窓の外から、少しずつ寄る
  const v = new THREE.Vector3(0.35, 0.06, 1).normalize();
  const ty = 1.5;
  R.setView(1.55 - t * 0.04);
  R.camLook(B.x + v.x * 20, ty + v.y * 20, B.z + v.z * 20, B.x + 0.02, ty, B.z, 18.6);
  if (t > 1.2 && once('say')) UI.subtitle('……かれは、何をこわしたかったんだろうか……');
  if (t > 7.2) UI.subtitle(null);
}
