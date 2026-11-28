'use strict';
// ============================================================
//  描画(Three.js r128)。斜め見下ろしの正投影カメラ
//  ワールド座標: x = マップの x、z = マップの y、1マス = 1
// ============================================================
const R = (() => {
  let renderer, scene, camera, levelGroup, fxGroup, plight, amb, dirl, spot, laser, dot, flashL;

  let viewH = 15;
  const CAM_OFF = new THREE.Vector3(11, 15, 11);
  const GEO = {};
  const tmpV = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let walls = null;     // { mesh, list:[{x,z,h,low}] }
  let liquidMat = null;
  const dummy = new THREE.Object3D();
  let W = 1, H = 1;

  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    amb = new THREE.AmbientLight(0x303030, 1);
    scene.add(amb);
    dirl = new THREE.DirectionalLight(0xffffff, 0.25);
    dirl.position.set(5, 10, 8);
    scene.add(dirl);
    scene.add(plight);
    plight = new THREE.PointLight(0xc0c8ff, 0.5, 6, 1.5);
    scene.add(plight);
    // 懐中電灯
    spot = new THREE.SpotLight(0xfff2dc, 2.6, 17, 0.45, 0.5, 1.2);
    scene.add(spot); scene.add(spot.target);
    // マズルフラッシュ用(ふだんは0)
    flashL = new THREE.PointLight(0xffc060, 0, 9, 1.5);
    scene.add(flashL);
    // 照準レーザー
    laser = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    laser.visible = false; scene.add(laser);
    dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
    scene.add(dot);

    scene.add(plight);
    levelGroup = new THREE.Group(); scene.add(levelGroup);
    fxGroup = new THREE.Group(); scene.add(fxGroup);
    GEO.box = new THREE.BoxGeometry(1, 1, 1);
    GEO.sphere = new THREE.SphereGeometry(0.5, 12, 9);
    GEO.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    GEO.cone = new THREE.ConeGeometry(0.5, 1, 8);
    GEO.cone4 = new THREE.ConeGeometry(0.5, 1, 4);
    GEO.torus = new THREE.TorusGeometry(1, 0.08, 8, 32);
    GEO.disc = new THREE.CircleGeometry(1, 32); GEO.disc.rotateX(-Math.PI / 2);
    GEO.ring = new THREE.RingGeometry(0.9, 1, 40); GEO.ring.rotateX(-Math.PI / 2);
    resize();
    window.addEventListener('resize', resize);
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setSize(W, H);
    const a = W / H;
    camera.left = -viewH * a / 2; camera.right = viewH * a / 2; camera.top = viewH / 2; camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
  }
  function zoom(d) { viewH = clamp(viewH + d, 9, 24); resize(); }
  // 演出用: 見える高さを直接決める / カメラを好きな位置から向ける(near で手前の壁を切り落とす)
  function setView(h) { if (Math.abs(h - viewH) > 1e-3) { viewH = h; resize(); } }
  function getView() { return viewH; }
  function camLook(px, py, pz, tx, ty, tz, near) {
    camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz);
    if (camera.near !== (near || 0.1)) { camera.near = near || 0.1; camera.updateProjectionMatrix(); }
  }


  // ---- 部品 ----
  function mat(col, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: col }, o || {})); }
  function basic(col, o) { return new THREE.MeshBasicMaterial(Object.assign({ color: col }, o || {})); }
  function part(parent, geo, m, s, p, list) {
    const mesh = new THREE.Mesh(GEO[geo] || geo, m);
    if (typeof geo !== 'string') mesh.userData.ownGeo = true;
    mesh.scale.set(s[0], s[1], s[2]);
    if (p) mesh.position.set(p[0], p[1], p[2]);
    parent.add(mesh);
    if (list) list.push(m);
    return mesh;
  }
  function pivot(parent, p) { const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); parent.add(g); return g; }
  function shade(col, k) { const c = new THREE.Color(col); c.multiplyScalar(k); return c.getHex(); }

  // 銃とナイフ(持ち替えで表示を切り替える)。+Z が銃口の向き
  function makeWeapons(parent, ud) {
    const blk = mat(0x24262a), gm = mat(0x3a3c42), wd = mat(0x5a3a22), st = mat(0xb8bcc4, { emissive: 0x101010 });
    // ハンドガン
    const hg = new THREE.Group(); parent.add(hg);
    part(hg, 'box', blk, [0.05, 0.13, 0.07], [0, -0.06, 0.0]);
    part(hg, 'box', gm, [0.055, 0.06, 0.24], [0, 0.03, 0.07]);
    // ショットガン
    const sg = new THREE.Group(); parent.add(sg);
    part(sg, 'box', wd, [0.06, 0.1, 0.3], [0, -0.02, -0.12]);
    part(sg, 'box', blk, [0.06, 0.07, 0.25], [0, 0.03, 0.12]);
    const b1 = part(sg, 'cyl', gm, [0.04, 0.62, 0.04], [0, 0.05, 0.52]); b1.rotation.x = Math.PI / 2;
    part(sg, 'box', wd, [0.07, 0.06, 0.2], [0, 0.0, 0.42]);
    // マグナム(リボルバー)
    const mg = new THREE.Group(); parent.add(mg);
    part(mg, 'box', wd, [0.05, 0.13, 0.07], [0, -0.06, -0.01]);
    const cy = part(mg, 'cyl', st, [0.09, 0.09, 0.09], [0, 0.03, 0.06]); cy.rotation.x = Math.PI / 2;
    const br = part(mg, 'cyl', st, [0.045, 0.3, 0.045], [0, 0.05, 0.25]); br.rotation.x = Math.PI / 2;
    // ナイフ
    const kn = new THREE.Group(); parent.add(kn);
    part(kn, 'box', blk, [0.04, 0.04, 0.12], [0, 0, -0.02]);
    part(kn, 'box', st, [0.015, 0.05, 0.22], [0, 0, 0.15]);
    // 銃口の位置(マズルフラッシュ用)
    ud.muzzle = { handgun: [0, 0.03, 0.22], shotgun: [0, 0.05, 0.85], magnum: [0, 0.05, 0.42] };
    ud.weapons = { handgun: hg, shotgun: sg, magnum: mg, knife: kn };
  }
  function showWeapon(g, w) {
    const ud = g.userData; if (!ud.weapons) return;
    for (const k in ud.weapons) ud.weapons[k].visible = k === w;
    ud.wt = w;
  }

  // ---- 読み込んだモデル(GLB・MMD系のボーン)。プレイヤーと、それを複製した鬼娘 ----
  let PM = null;          // プレイヤーのリグ
  let TEMPLATE = null;    // 複製のもと(手を加える前のシーン)
  let RIG = null;         // いま動かしているリグ(aim などが使う)
  let MODEL_H = null;     // 頂点から測った高さ(複製でも同じなので一度だけ測る)
  const AX = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _qh = new THREE.Quaternion();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
  const CTRL = ['上半身', '上半身2', '首', '頭', '腕.L', 'ひじ.L', '手首.L', '腕.R', 'ひじ.R', '手首.R', '足.L', 'ひざ.L', '足首.L', '足.R', 'ひざ.R', '足首.R'];

  function decodeB64(b64) { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
  function loadPlayerModel(done) {
    try {
      const MG = window.MODEL_GLB || {};
      const b64 = MG.player_nanoka || MG.player_ia;
      if (!b64 || !THREE.GLTFLoader) { done(false); return; }
      new THREE.GLTFLoader().parse(decodeB64(b64), '', g => {
        try {
          // 材質名 → 元画像の番号(同じ画像を使う部位をまとめるため。glTF の中身から直接読む)
          const matSrc = new Map();
          try {
            const json = g.parser.json;
            (json.materials || []).forEach(m => { const t = m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture; if (t) matSrc.set(m.name, json.textures[t.index].source); });
          } catch (e) { }
          lightenModel(g.scene, matSrc);
          if (THREE.SkeletonUtils) TEMPLATE = THREE.SkeletonUtils.clone(g.scene);
          setupModel(g.scene); done(true);
        } catch (e) { console.error(e); PM = null; TEMPLATE = null; done(false); }
      }, e => { console.error(e); done(false); });
    } catch (e) { console.error(e); done(false); }
  }
  // ---- 軽量化(読み込み時に一度だけ) ----
  // 1) 表情モーフを外す 2) 揺れ物・指などのボーンを親にまとめて25本に減らす
  // 3) 同じテクスチャ・同じ染め分けの部位を1つにまとめ、軽い Lambert 材質にする 4) 画面外は描かない(境界球)
  const LR = n => [n + '.L', n + '.R'];
  const KEEP_BONES = ['全ての親', 'センター', '上半身', '上半身2', '首', '頭', '下半身'].concat(...['鎖骨', '肩', '腕', '腕捩', 'ひじ', '手首', '足', 'ひざ', '足首'].map(LR));
  const BONE_REMAP = { 'ひじ２.L': 'ひじ.L', 'ひじ２.R': 'ひじ.R', '腕２.L': '腕.L', '腕２.R': '腕.R' };
  const boneKey = n => n.replace(/[_]?([LR])$/, '.$1');
  // 材質名 → 染め分けの種類(IA: hair/eye/skin/jacket/skirt、ナノカ: NG_hair/NG_iris/NG_skin/NG_robe/NG_dress)
  function tintClassOf(name) {
    const n = (name || '').toLowerCase().replace(/^ng_/, '');
    if (/^(iris|pupil)/.test(n)) return 'eye';
    if (/^robe/.test(n)) return 'cloth';
    if (/^dress/.test(n)) return 'skirt';
    if (/^hair/.test(n)) return 'hair';
    if (/^eye/.test(n)) return 'eye';
    if (/^skin|^face|^mouth/.test(n)) return 'skin';
    if (/^jacket|^shirt/.test(n)) return 'cloth';
    if (/^skirt|^check/.test(n)) return 'skirt';
    return 'other';
  }
  function attrGetter(a) {
    if (!a) return null;
    const div = a.normalized ? (a.array instanceof Uint8Array ? 255 : a.array instanceof Uint16Array ? 65535 : 1) : 1;
    return (i, k) => (k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i)) / div;
  }
  function lightenModel(scene, matSrc) {
    scene.updateMatrixWorld(true);
    const meshes = [];
    scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
    if (!meshes.length) return;
    const skel = meshes[0].skeleton, bindM = meshes[0].bindMatrix.clone(), host = meshes[0].parent;
    // ボーンを減らす
    const keep = new Set();
    skel.bones.forEach(b => { if (KEEP_BONES.includes(boneKey(b.name))) for (let o = b; o && o.isBone; o = o.parent) keep.add(o); });
    const newBones = skel.bones.filter(b => keep.has(b));
    const newInv = newBones.map(b => skel.boneInverses[skel.bones.indexOf(b)].clone());
    const byKey = {}; skel.bones.forEach(b => byKey[boneKey(b.name)] = b);
    const remap = skel.bones.map(b => {
      let t = b;
      const r = BONE_REMAP[boneKey(b.name)]; if (r && byKey[r]) t = byKey[r];
      while (t && !keep.has(t)) t = t.parent;
      return Math.max(0, newBones.indexOf(t));
    });
    const newSkel = new THREE.Skeleton(newBones, newInv);
    // 部位をまとめる
    const groups = new Map();
    const imgIds = new Map();   // GLTFLoader は材質ごとに別の Texture を作るので、元の画像で見分ける
    const imgId = mt => {
      if (!mt.map) return 'none';
      if (matSrc && matSrc.has(mt.name)) return 'src' + matSrc.get(mt.name);
      const im = mt.map.image || mt.map; if (!imgIds.has(im)) imgIds.set(im, imgIds.size); return 'img' + imgIds.get(im);
    };
    for (const m of meshes) {
      const mt = m.material, cls = tintClassOf(mt.name), blend = !!mt.transparent;
      const key = imgId(mt) + '|' + blend + '|' + cls;
      if (!groups.has(key)) groups.set(key, { list: [], map: mt.map || null, blend, cls });
      groups.get(key).list.push(m);
    }
    for (const g of groups.values()) {
      let vc = 0, ic = 0;
      g.list.forEach(m => { const ge = m.geometry; vc += ge.attributes.position.count; ic += ge.index ? ge.index.count : ge.attributes.position.count; });
      const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), col = new Float32Array(vc * 3);
      const si = new Uint16Array(vc * 4), sw = new Float32Array(vc * 4), idx = new Uint32Array(ic);
      let vo = 0, io = 0;
      for (const m of g.list) {
        const A = m.geometry.attributes, n = A.position.count, c = m.material.color || new THREE.Color(1, 1, 1);
        const P = attrGetter(A.position), N = attrGetter(A.normal), U = attrGetter(A.uv), J = attrGetter(A.skinIndex), Wt = attrGetter(A.skinWeight);
        for (let i = 0; i < n; i++) {
          const v = vo + i;
          for (let k = 0; k < 3; k++) { pos[v * 3 + k] = P(i, k); nor[v * 3 + k] = N ? N(i, k) : 0; }
          if (U) { uv[v * 2] = U(i, 0); uv[v * 2 + 1] = U(i, 1); }
          col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
          for (let k = 0; k < 4; k++) { si[v * 4 + k] = remap[J(i, k)] || 0; sw[v * 4 + k] = Wt(i, k); }
        }
        const ix = m.geometry.index;
        if (ix) for (let k = 0; k < ix.count; k++) idx[io++] = ix.getX(k) + vo;
        else for (let k = 0; k < n; k++) idx[io++] = k + vo;
        vo += n;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.97, 0), 1.4);
      geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1));
      // r128 では skinning: true がないとボーンに合わせて曲がらない
      const mt = new THREE.MeshLambertMaterial({ map: g.map, vertexColors: true, skinning: true, side: THREE.DoubleSide, alphaTest: g.blend ? 0.4 : 0 });
      mt.name = g.cls;
      const sm = new THREE.SkinnedMesh(geo, mt);
      sm.name = 'part_' + g.cls; sm.userData.tint = g.cls;
      host.add(sm); sm.bind(newSkel, bindM);
    }
    meshes.forEach(m => { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); });
    // 使わなくなったボーンを木から外す(毎フレームの行列計算が減る)
    const rm = [];
    scene.traverse(o => { if (o.isBone && !keep.has(o)) rm.push(o); });
    rm.forEach(o => { if (o.parent) o.parent.remove(o); });
  }

  // モデル空間(holder の中)での向き・位置
  function modelQ(o, out) { o.getWorldQuaternion(out); RIG.holder.getWorldQuaternion(_qh).invert(); return out.premultiply(_qh); }
  function modelPos(o, out) { o.getWorldPosition(out); return RIG.holder.worldToLocal(out); }
  // bone を回して、bone→tgt の向きを dir(モデル空間)にそろえる
  function aim(bone, tgt, dir) {
    if (!bone || !tgt) return;
    bone.parent.updateWorldMatrix(true, false); bone.updateWorldMatrix(false, true);
    const a = modelPos(bone, _v1), b = modelPos(tgt, _v2);
    const cur = b.sub(a).normalize();
    _q1.setFromUnitVectors(cur, _v3.copy(dir).normalize());
    const W = modelQ(bone, _q2).premultiply(_q1);
    const Pq = modelQ(bone.parent, _q3).invert();
    bone.quaternion.copy(Pq.multiply(W));
  }
  // bone をモデル空間の軸 axis のまわりに回す
  function rotM(bone, axis, ang) {
    if (!bone || !ang) return;
    bone.parent.updateWorldMatrix(true, false);
    const Pq = modelQ(bone.parent, _q3);
    _q1.setFromAxisAngle(axis, ang);
    _q4.copy(Pq).invert().multiply(_q1).multiply(Pq);
    bone.quaternion.premultiply(_q4);
  }
  // シーンを包んでリグ(動かすための情報)を作る。cloneMats: 材質を個別にする(敵ごとに色や点滅を変えるため)
  function makeRig(scene, cloneMats) {
    const holder = new THREE.Group(), pivot = new THREE.Group();
    holder.add(pivot); pivot.add(scene);
    holder.updateMatrixWorld(true);
    // 身長は頂点から測る(境界箱はモーフの分まで含んで大きくなるため)
    if (!MODEL_H) {
      let minY = Infinity, maxY = -Infinity;
      scene.traverse(o => {
        if (!o.isMesh) return;
        const pa = o.geometry.attributes.position, ws = new THREE.Vector3();
        o.getWorldScale(ws);
        for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) * ws.y; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      });
      MODEL_H = { minY, maxY };
    }
    const s = 1.75 / (MODEL_H.maxY - MODEL_H.minY);
    pivot.scale.setScalar(s); pivot.position.y = -MODEL_H.minY * s;
    const mats = [];
    scene.traverse(o => {
      if (!o.isMesh) return;
      // 軽量化した部位は正しい境界球を持つので画面外は描かない。元のままの部位は常に描く
      o.frustumCulled = /^part_/.test(o.name);
      if (cloneMats) o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (m.metalness !== undefined) { m.metalness = Math.min(m.metalness, 0.15); m.roughness = Math.max(m.roughness, 0.65); }
        if (m.emissive) mats.push(m);
      });
    });
    const B = {};
    // GLTFLoader は名前の「.」を消す(腕.L → 腕L)ので、元の名前でも引けるようにする
    scene.traverse(o => { if (o.isBone) { B[o.name] = o; B[o.name.replace(/[_]?([LR])$/, '.$1')] = o; } });
    const rig = { holder, pivot, pivotY: pivot.position.y, basePivotY: pivot.position.y, scene, B, base: {}, wsize: 0.8 };
    RIG = rig;
    holder.updateMatrixWorld(true);
    // Tポーズ → 腕を下ろす
    aim(B['腕.L'], B['ひじ.L'], _v4.set(0.3, -1, 0.06)); aim(B['腕.R'], B['ひじ.R'], _v4.set(-0.3, -1, 0.06));
    aim(B['ひじ.L'], B['手首.L'], _v4.set(0.15, -1, 0.22)); aim(B['ひじ.R'], B['手首.R'], _v4.set(-0.15, -1, 0.22));
    for (const n of CTRL) if (B[n]) rig.base[n] = B[n].quaternion.clone();
    // 右手の受け口(向きは毎フレーム合わせる)
    const ud = { kind: 'model', rig, mats, helm: null, torso: null };
    ud.sock = new THREE.Group(); (B['手首.R'] || scene).add(ud.sock);
    holder.userData = ud;
    return rig;
  }
  // 職業ごとの見た目(プレイヤーの材質だけを染める)
  // ear: ねこ耳と尻尾の色
  const PLAYER_LOOK = {
    agent: { ear: 0x3a3438, earIn: 0xe0a0a8, cloth: 0xffffff, skirt: 0xffffff },   // 服の色は dressCasual で頂点に塗る

  };
  // ねこ耳(頭)と尻尾(腰)をつける。色は後から setCatColor で変える
  function addCatParts(rig) {
    const B = rig.B, ud = rig.holder.userData;
    const earM = mat(0xf0a040), inM = mat(0xffc0b0);
    ud.catMats = { ear: earM, earIn: inM };
    const head = B['頭'];
    if (head) {
      const hs = new THREE.Group(); head.add(hs);
      _q4.identity(); placeSocket(hs, head, _q4, 1);
      for (const sx of [1, -1]) {
        const e = part(hs, 'cone', earM, [0.11, 0.17, 0.045], [0.085 * sx, 0.255, -0.01]); e.rotation.z = -0.28 * sx;
        const i = part(hs, 'cone', inM, [0.07, 0.11, 0.02], [0.083 * sx, 0.25, 0.008]); i.rotation.z = -0.28 * sx;
      }
    }
    const hip = B['下半身'] || B['センター'];
    if (hip) {
      const ts = new THREE.Group(); hip.add(ts);
      _q4.identity(); placeSocket(ts, hip, _q4, 1);
      const tail = new THREE.Group(); tail.position.set(0, -0.08, -0.13); ts.add(tail);
      let p = tail;
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group(); seg.position.set(0, i ? 0.17 : 0, 0); p.add(seg);
        seg.rotation.x = i ? -0.35 : -2.3;
        part(seg, 'cyl', earM, [0.055 - i * 0.006, 0.19, 0.055 - i * 0.006], [0, 0.085, 0]);
        p = seg;
      }
      ud.tail = tail;
    }
  }
  function setCatColor(rig, look) {
    const cm = rig.holder.userData.catMats; if (!cm) return;
    cm.ear.color.setHex(look.ear != null ? look.ear : 0xf0a040);
    cm.earIn.color.setHex(look.earIn != null ? look.earIn : 0xffc0b0);
  }
  function setPlayerLook(cls) {
    if (!PM) return;
    const look = PLAYER_LOOK[cls] || {};
    PM.scene.traverse(o => {
      if (!o.isMesh || !o.userData.tint) return;
      const c = look[o.userData.tint];
      o.material.color.setHex(c != null ? c : 0xffffff);
      if (o.userData.tint === 'eye' && o.material.emissive) o.material.emissive.setHex(c != null ? shade(c, 0.35) : 0);
    });
    setCatColor(PM, look);
  }
  // ---- 服装: 半そでシャツ + ジーンズ + ブーツ ----
  // 元は「長そでのコート + ミニのワンピース + 素足」。骨の重みで部位を見分けて、
  // コートの前腕(そで)と裾・レースのフリルを消し、残りをシャツの色に。脚はジーンズ、足首から先はブーツの色に塗る。
  // (ゾンビ娘は同じ形を共有しているので、プレイヤーだけ形を複製してから手を入れる)
  const OUTFIT = { shirt: 0xb8b4a6, jeans: 0x2e4a74, boots: 0x3a2a1e };
  function dressCasual(rig) {
    const SHIRT = new THREE.Color(OUTFIT.shirt), JEANS = new THREE.Color(OUTFIT.jeans), BOOT = new THREE.Color(OUTFIT.boots);
    const isFore = n => /^(ひじ|手首)/.test(n);
    const isLeg = n => /^足[LR.]*$/.test(n) || /^ひざ/.test(n);
    const isFoot = n => /^足首/.test(n);
    const isHip = n => /^下半身/.test(n);
    rig.scene.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const t = o.userData.tint;
      if (t !== 'cloth' && t !== 'skirt' && t !== 'skin' && t !== 'other') return;
      o.geometry = o.geometry.clone();
      const g = o.geometry, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, col = g.attributes.color, n = col.count;
      const bones = o.skeleton.bones.map(b => b.name);
      const drop = new Uint8Array(n);
      let any = false;
      for (let i = 0; i < n; i++) {
        let b = 0, w = -1;
        for (let k = 0; k < 4; k++) if (sw[i * 4 + k] > w) { w = sw[i * 4 + k]; b = si[i * 4 + k]; }
        const d = bones[b] || '';
        let c = null;
        if (t === 'cloth') { if (isFore(d) || isLeg(d)) drop[i] = 1; else c = SHIRT; }
        else if (t === 'other') { if (isFore(d) || isLeg(d)) drop[i] = 1; }
        else if (t === 'skirt') { if (isLeg(d)) drop[i] = 1; else c = isHip(d) ? JEANS : SHIRT; }   // ひらひらのスカートは消して、腰まわりはジーンズに
        else if (t === 'skin') c = isLeg(d) || isHip(d) ? JEANS : isFoot(d) ? BOOT : null;
        if (drop[i]) any = true;
        if (c) col.setXYZ(i, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
      if (any && g.index) {
        const src = g.index.array, keep = [];
        for (let i = 0; i < src.length; i += 3) if (!drop[src[i]] && !drop[src[i + 1]] && !drop[src[i + 2]]) keep.push(src[i], src[i + 1], src[i + 2]);
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
      }
    });
  }
  function setupModel(scene) {
    PM = makeRig(scene, true);   // 材質を別にしておく(染めても複製のもとに影響しない)
    const ud = PM.holder.userData;
    ud.keep = true;
    makeWeapons(ud.sock, ud);
    dressCasual(PM);
    addCatParts(PM);
    setPlayerLook('agent');
  }
  // 鬼娘: プレイヤーのモデルを複製し、肌を染めて角と金棒をつける
  // 見た目の指定(def.look)。variant だけの鬼娘はここから選ぶ
  // ゾンビ娘: 灰色の肌・濁った目・汚れた服。horn: 'none' で角なし、weapon: 'none' で素手
  const ONI_LOOK = {
    zombie: { skin: 0x9aa890, hair: 0x4a4440, eye: 0xd0d8a0, cloth: 0x6a5a58, skirt: 0x3a3030, horn: 'none', weapon: 'none' },
    nurse: { skin: 0xa0a8a0, hair: 0x3a3a3a, eye: 0xff5040, cloth: 0xc0c0b8, skirt: 0xa8a8a0, horn: 'none', weapon: 'none' },
  };
  // 角の形: [x, y, z, 太さ, 長さ, 傾きz, 傾きx]
  const HORNS = {
    oni: [[0.07, 0.24, 0.03, 0.065, 0.24, -0.32, -0.15]],
    big: [[0.08, 0.26, 0.03, 0.09, 0.36, -0.38, -0.2]],
    one: [[0, 0.27, 0.06, 0.08, 0.32, 0, -0.25]],
    long: [[0.06, 0.26, 0.0, 0.05, 0.42, -0.18, 0.35]],
    bull: [[0.12, 0.19, 0.02, 0.07, 0.3, -1.25, 0], [0.24, 0.27, 0.02, 0.05, 0.16, -0.25, 0]],
    horse: [[0.07, 0.25, -0.02, 0.07, 0.2, -0.15, 0.05, 0.4]],
    cat: [[0.08, 0.24, 0.0, 0.1, 0.16, -0.2, 0, 0.35]],
  };
  function makeOni(def) {
    if (!TEMPLATE) return null;
    const look = Object.assign({}, ONI_LOOK[def.variant] || ONI_LOOK.red, def.look || {});
    const rig = makeRig(THREE.SkeletonUtils.clone(TEMPLATE), true);
    const ud = rig.holder.userData, B = rig.B;
    // 部位ごとに染める(部位は軽量化のときに分けてある)
    let skel0 = null;
    rig.scene.traverse(o => {
      if (!o.isSkinnedMesh) return;
      // 複製は部位ごとに骨組みを持つので、1つを共有させて計算を減らす
      if (!skel0) skel0 = o.skeleton; else if (o.skeleton !== skel0) o.bind(skel0, o.bindMatrix);
      const m = o.material, cls = o.userData.tint;
      if (cls === 'skin' && look.skin != null) m.color.setHex(look.skin);
      else if (cls === 'hair' && look.hair != null) m.color.setHex(look.hair);
      else if (cls === 'eye' && look.eye != null) { m.color.setHex(look.eye); if (m.emissive) m.emissive.setHex(shade(look.eye, 0.4)); }
      else if (cls === 'cloth' && look.cloth != null) m.color.setHex(look.cloth);
      else if (cls === 'skirt' && look.skirt != null) m.color.setHex(look.skirt);
    });
    // 血のしみ(服と顔に赤黒い斑点)
    const blood = mat(0x5a0808, { emissive: 0x200000 });
    const up = B['上半身2'] || B['上半身'];
    if (up) {
      const bs = new THREE.Group(); up.add(bs); _q4.identity(); placeSocket(bs, up, _q4, 1);
      for (let i = 0; i < 4; i++) part(bs, 'sphere', blood, [0.09 + Math.random() * 0.06, 0.07 + Math.random() * 0.06, 0.03], [(Math.random() - 0.5) * 0.22, 0.02 + Math.random() * 0.2, 0.11]);
    }
    const head = B['頭'];
    if (head) {
      const hs = new THREE.Group(); head.add(hs); _q4.identity(); placeSocket(hs, head, _q4, 1);
      part(hs, 'sphere', blood, [0.06, 0.08, 0.02], [0.04, 0.03, 0.11]);
    }
    rig.zombie = true;
    rig.wsize = 1;
    return rig.holder;
  }
  function placeSocket(sock, bone, qModel, size) {
    bone.updateWorldMatrix(true, false);
    RIG.holder.getWorldQuaternion(_q1).multiply(qModel);       // ほしい向き(ワールド)
    bone.getWorldQuaternion(_q2).invert();
    sock.quaternion.copy(_q2.multiply(_q1));
    bone.getWorldScale(_v1); RIG.holder.getWorldScale(_v2);
    sock.scale.setScalar(_v2.x / _v1.x * (size || 1));
  }
  const lerpV = (a, b, k) => _v4.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);

  function animModel(rig, st, t, p) {
    RIG = rig;
    const PM = rig;
    const B = rig.B, u = rig.holder.userData;
    for (const n in rig.base) B[n].quaternion.copy(rig.base[n]);
    PM.pivot.position.z = 0;
    PM.pivot.rotation.x = 0;
    const moving = st === 'walk' || st === 'run' || (u.moving && (st === 'aim' || st === 'reload'));
    const spd = st === 'run' || u.running ? 13 : rig.zombie ? 5 : 9;
    const walk = moving ? Math.sin(t * spd) : 0;
    const amp = st === 'run' || u.running ? 0.8 : rig.zombie ? 0.35 : 0.55;
    // 脚(前へ出す = X軸まわりに負)
    rotM(B['足.L'], AX.X, -walk * amp); rotM(B['足.R'], AX.X, walk * amp);
    rotM(B['ひざ.L'], AX.X, Math.max(0, walk) * (amp + 0.25)); rotM(B['ひざ.R'], AX.X, Math.max(0, -walk) * (amp + 0.25));
    PM.pivot.position.y = PM.pivotY + (moving ? Math.abs(Math.sin(t * spd)) * 0.04 : Math.sin(t * 2) * 0.006);
    if (u.tail) { u.tail.rotation.z = Math.sin(t * 2.6) * 0.35; u.tail.rotation.x = moving ? 0.15 : 0; }
    let blade = null;
    if (rig.zombie) {
      // ゾンビ: 前かがみで腕を前へ、首をかしげ、よろよろ
      if (st === 'dead') { blade = _v3.set(0, -1, 0).clone(); }
      else {
        rotM(B['上半身'], AX.X, 0.32 + Math.sin(t * 1.3) * 0.05);
        rotM(B['上半身'], AX.Z, Math.sin(t * 0.9) * 0.12);
        rotM(B['首'], AX.Z, 0.35 + Math.sin(t * 1.7) * 0.1);
        rotM(B['頭'], AX.X, -0.25);
        const lunge = st === 'attack' ? Math.sin(Math.min(1, p) * Math.PI) : 0;
        const sway = Math.sin(t * 2.3) * 0.12;
        aim(B['腕.L'], B['ひじ.L'], _v3.set(0.25, -0.15 + sway + lunge * 0.3, 1));
        aim(B['腕.R'], B['ひじ.R'], _v3.set(-0.25, -0.2 - sway + lunge * 0.3, 1));
        aim(B['ひじ.L'], B['手首.L'], _v3.set(0.1, -0.2 - lunge * 0.2, 1));
        aim(B['ひじ.R'], B['手首.R'], _v3.set(-0.1, -0.25 - lunge * 0.2, 1));
        PM.pivot.position.z = lunge * 0.3;
        blade = _v3.set(0, -0.3, 1).clone();
      }
    } else {
      const w = u.wt || 'handgun';
      const two = w === 'shotgun';
      if (st === 'aim' || st === 'reload') {
        // 構え: 銃を目の高さへ。p は反動(撃った直後が1)
        const r = st === 'aim' ? (p || 0) : 0;
        const kick = r * (w === 'magnum' ? 0.55 : w === 'shotgun' ? 0.4 : 0.22);
        rotM(B['上半身'], AX.X, -0.02 - kick * 0.15);
        if (st === 'reload') {
          const k = Math.sin(Math.min(1, p) * Math.PI);
          const v = _v3.set(-0.25, -0.55 + k * 0.1, 0.8).clone();
          aim(B['腕.R'], B['ひじ.R'], v); aim(B['ひじ.R'], B['手首.R'], _v5.set(0.2, 0.1, 1));
          aim(B['腕.L'], B['ひじ.L'], _v3.set(0.1, -0.7 - k * 0.2, 0.6)); aim(B['ひじ.L'], B['手首.L'], _v3.set(-0.6, 0.2 * k, 0.6));
          blade = _v3.set(0.1, -0.5, 1).clone();
        } else {
          const v = _v3.set(-0.18, -0.05 + kick, 1).clone();
          aim(B['腕.R'], B['ひじ.R'], v); aim(B['ひじ.R'], B['手首.R'], v);
          if (two) { aim(B['腕.L'], B['ひじ.L'], _v5.set(-0.15, -0.35, 1)); aim(B['ひじ.L'], B['手首.L'], _v5.set(-0.35, 0.15 + kick, 1)); }
          else { aim(B['腕.L'], B['ひじ.L'], _v5.set(-0.42, -0.12, 0.9)); aim(B['ひじ.L'], B['手首.L'], _v5.set(-0.85, 0.05 + kick, 0.55)); }
          blade = _v3.set(-0.05, kick * 1.2, 1).clone();
          PM.pivot.position.z = -kick * 0.12;
        }
      } else if (st === 'knife') {
        // 構え → 右から左へ切る → 戻す
        let phi, k = 1;
        if (p < 0.15) { k = p / 0.15; phi = -1.4; }
        else if (p < 0.6) { const e = (p - 0.15) / 0.45; phi = -1.4 + 2.6 * (1 - (1 - e) * (1 - e)); }
        else { k = 1 - (p - 0.6) / 0.4; phi = 1.2; }
        const v = lerpV([-0.15, -0.35, 1], [Math.sin(phi), -0.1, Math.cos(phi)], k).clone();
        aim(B['腕.R'], B['ひじ.R'], v); aim(B['ひじ.R'], B['手首.R'], v);
        rotM(B['上半身'], AX.Y, phi * 0.3 * k);
        rotM(B['腕.L'], AX.X, -0.2);
        blade = v;
      } else if (st === 'grabbed') {
        // つかまれてもがく
        const s = Math.sin(t * 22) * 0.4;
        aim(B['腕.L'], B['ひじ.L'], _v3.set(0.3 + s * 0.3, 0.1, 1)); aim(B['腕.R'], B['ひじ.R'], _v3.set(-0.3 - s * 0.3, 0.1, 1));
        rotM(B['上半身'], AX.Z, s * 0.3); rotM(B['上半身'], AX.X, -0.15);
        blade = _v3.set(0, -0.5, 1).clone();
      } else if (st === 'roll') {
        // 回避: 体を低く
        rotM(B['上半身'], AX.X, 0.7);
        rotM(B['足.L'], AX.X, -1.0); rotM(B['足.R'], AX.X, -0.4); rotM(B['ひざ.L'], AX.X, 1.4); rotM(B['ひざ.R'], AX.X, 1.6);
        PM.pivot.position.y = PM.pivotY - 0.35;
        aim(B['腕.L'], B['ひじ.L'], _v3.set(0.3, -0.6, 0.8)); aim(B['腕.R'], B['ひじ.R'], _v3.set(-0.3, -0.6, 0.8));
        blade = _v3.set(0, -0.4, 1).clone();
      } else if (st === 'dead') {
        blade = _v3.set(0, -1, 0.2).clone();
      } else {
        // ふだん: 銃口を下げて持つ
        rotM(B['上半身'], AX.X, moving ? 0.1 : 0.02 + Math.sin(t * 2) * 0.015);
        rotM(B['腕.L'], AX.X, -walk * 0.45 - 0.1);
        if (two) {
          aim(B['腕.R'], B['ひじ.R'], _v3.set(-0.2, -0.85, 0.45)); aim(B['ひじ.R'], B['手首.R'], _v3.set(0.3, -0.3, 1));
          aim(B['腕.L'], B['ひじ.L'], _v5.set(0.0, -0.8, 0.6)); aim(B['ひじ.L'], B['手首.L'], _v5.set(-0.6, -0.1, 0.8));
          blade = _v3.set(0.25, -0.35, 1).clone();
        } else {
          rotM(B['腕.R'], AX.X, walk * 0.3);
          aim(B['ひじ.R'], B['手首.R'], _v3.set(-0.1, -0.6, 0.9));
          blade = _v3.set(0, -0.7, 0.8).clone();
        }
      }
    }
    if (B['手首.R'] && blade) { _q4.setFromUnitVectors(AX.Z, blade.normalize()); placeSocket(u.sock, B['手首.R'], _q4, rig.wsize); }
  }

  // ---- ブロック頭(ドット絵の四角い頭)。8×8 のドットを描いた絵を、ぼかさずに貼る ----
  let BLOCK_TEX = null;
  function blockTextures() {
    if (BLOCK_TEX) return BLOCK_TEX;
    const greens = ['#5e8c4a', '#6e9e58', '#4e7a3c', '#7aa864', '#56824a'];
    const draw = (face) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 8;
      const c = cv.getContext('2d');
      let seed = face === 'front' ? 7 : face === 'top' ? 3 : 11;
      const rnd8 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = greens[Math.floor(rnd8() * greens.length)]; c.fillRect(x, y, 1, 1); }
      if (face === 'front') {
        // 左右ちがいのくぼんだ目(右は垂れている)、赤い瞳、歯をむいた横長の口、したたる血
        const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
        [[1, 2], [2, 2], [1, 3], [2, 3]].forEach(([x, y]) => px(x, y, '#0a0a08'));
        [[5, 3], [6, 3], [5, 4], [6, 4], [6, 2]].forEach(([x, y]) => px(x, y, '#0a0a08'));
        px(2, 3, '#ff2010'); px(5, 4, '#ff2010');
        for (let x = 1; x <= 6; x++) px(x, 6, '#1a0404');
        [[1, 5], [6, 5], [3, 7]].forEach(([x, y]) => px(x, y, '#1a0404'));
        [2, 4, 5].forEach(x => px(x, 5, '#d8d0b0'));
        [[2, 7], [5, 7]].forEach(([x, y]) => px(x, y, '#7a0808'));
        px(6, 1, '#3a5a2a'); px(0, 4, '#3a5a2a');
      }
      const t = new THREE.CanvasTexture(cv);
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
      return t;
    };
    BLOCK_TEX = { front: draw('front'), side: draw('side'), top: draw('top') };
    return BLOCK_TEX;
  }
  function makeBlockHead(head, ud, mats) {
    const T = blockTextures();
    // BoxGeometry の面の順: +x, -x, +y, -y, +z(顔), -z
    const ms = [T.side, T.side, T.top, T.side, T.front, T.side].map(map => { const m = new THREE.MeshLambertMaterial({ map }); m.userData.shared = true; return m; });
    const cube = new THREE.Mesh(GEO.box, ms);
    cube.scale.setScalar(0.5); cube.position.set(0, 0.04, 0);
    head.add(cube);
    ms.forEach(m => mats.push(m));
    // 暗がりでも光る赤い瞳
    ud.eyes = [[-0.094, 0.031], [0.094, -0.031]].map(([x, y]) => part(head, 'box', basic(0xff2010), [0.055, 0.055, 0.02], [x, y + 0.04, 0.256]));
    ud.blockHead = cube;
  }

  // 人型。o: { col, cloth, skin, opt, player }
  function humanoid(o) {
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const opt = o.opt || {};
    const mats = [];
    const skin = mat(o.skin != null ? o.skin : o.col), cloth = mat(o.cloth != null ? o.cloth : shade(o.col, 0.6)), dark = mat(shade(o.col, 0.4));
    mats.push(skin, cloth, dark);
    const thin = opt.thin ? 0.75 : 1;
    const legs = [], arms = [], ud0 = {};
    for (const sx of [1, -1]) {
      const lp = pivot(body, [0.13 * sx, 0.8, 0]);
      part(lp, 'box', dark, [0.17 * thin, 0.8, 0.18], [0, -0.4, 0]);
      legs.push(lp);
    }
    const torso = part(body, 'box', cloth, [0.52 * thin, 0.62, 0.3], [0, 1.12, 0]);
    if (opt.belly) part(body, 'sphere', skin, [0.5, 0.45, 0.4], [0, 1.0, 0.1]);
    const head = pivot(body, opt.hunch ? [0, 1.52, 0.16] : [0, 1.62, 0]);
    if (opt.blockHead) makeBlockHead(head, ud0, mats);
    else part(head, 'sphere', skin, [0.4, 0.42, 0.4], [0, 0, 0]);

    if (opt.zombie) {
      // 血と破れ: 口のまわり・胸に赤黒いしみ、髪の毛のかたまり
      const bl = mat(0x4a0606, { emissive: 0x180000 });
      part(head, 'sphere', bl, [0.16, 0.1, 0.06], [0.02, -0.12, 0.17]);
      part(body, 'sphere', bl, [0.3, 0.26, 0.05], [0.06, 1.15, 0.15]);
      part(body, 'sphere', bl, [0.16, 0.2, 0.05], [-0.14, 0.95, 0.15]);
      if (!opt.boss && !opt.brain && !opt.blockHead) part(head, 'sphere', mat(opt.hair || 0x2a2420), [0.42, 0.24, 0.42], [0, 0.1, -0.03]);

      if (!opt.eyes && !opt.blockHead) for (const sx of [1, -1]) part(head, 'sphere', basic(0xd8dcc0), [0.07, 0.05, 0.04], [0.08 * sx, 0.04, 0.17]);

    }
    if (opt.brain) { const b = part(head, 'sphere', mat(0xc04060, { emissive: 0x300810 }), [0.34, 0.24, 0.36], [0, 0.14, -0.02]); mats.push(b.material); }
    if (opt.boss) {
      // 実験体: 胸から飛び出した心臓、背中のこぶ
      const hm = mat(0xd02040, { emissive: 0x500010 }); mats.push(hm);
      ud0.heart = part(body, 'sphere', hm, [0.22, 0.24, 0.18], [0.08, 1.2, 0.17]);
      part(body, 'sphere', mat(shade(o.col, 0.8)), [0.5, 0.45, 0.4], [0.12, 1.42, -0.12]);
    }
    if (opt.helm) { const h = part(head, 'sphere', mat(0x707880), [0.44, 0.26, 0.46], [0, 0.1, -0.02]); mats.push(h.material); }
    if (opt.shroom) { const c = part(head, 'sphere', mat(opt.shroom, { emissive: shade(opt.shroom, 0.2) }), [0.6, 0.28, 0.6], [0, 0.22, 0]); mats.push(c.material); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; part(head, 'sphere', basic(0xfff0e0), [0.08, 0.04, 0.08], [Math.cos(a) * 0.17, 0.33, Math.sin(a) * 0.17]); } }
    if (opt.cape) { const c = part(body, 'box', mat(opt.cape), [0.62 * thin, 1.05, 0.05], [0, 0.88, -0.2]); c.rotation.x = 0.14; mats.push(c.material); }
    if (opt.cat) for (const sx of [1, -1]) { const e = part(head, 'cone', skin, [0.12, 0.18, 0.06], [0.11 * sx, 0.25, 0]); e.rotation.z = -0.3 * sx; }
    if (opt.horns) for (const sx of [1, -1]) { const h = part(head, 'cone', mat(0xe8e0c0), [0.08, 0.25, 0.08], [0.12 * sx, 0.24, 0]); h.rotation.z = -0.35 * sx; mats.push(h.material); }
    if (opt.crown) {
      const cm = mat(0xd0a020, { emissive: 0x302000 }); mats.push(cm);
      part(head, 'cyl', cm, [0.34, 0.12, 0.34], [0, 0.26, -0.02]);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; part(head, 'cone', cm, [0.06, 0.14, 0.06], [Math.cos(a) * 0.14, 0.38, Math.sin(a) * 0.14 - 0.02]); }
      part(head, 'sphere', basic(0xff2040), [0.06, 0.06, 0.06], [0, 0.28, 0.16]);
    }
    if (opt.eyes) for (const sx of [1, -1]) part(head, 'sphere', basic(opt.eyes), [0.07, 0.05, 0.05], [0.08 * sx, 0.04, 0.18]);
    if (opt.hunch) body.rotation.x = 0.2;
    // 腕。右手は「振り」の軸 → 腕 → 武器の軸
    const armL = pivot(body, [0.34 * thin, 1.36, 0]);
    part(armL, 'box', skin, [0.13, 0.6, 0.13], [0, -0.3, 0]);
    const swing = pivot(body, [-0.34 * thin, 1.36, 0]);
    const armR = pivot(swing, [0, 0, 0]);
    part(armR, 'box', skin, [0.13, 0.6, 0.13], [0, -0.3, 0]);
    const wp = pivot(armR, [0, -0.6, 0]);
    arms.push(armL, armR);
    const ud = Object.assign(ud0, { kind: 'hum', body, legs, arms, armL, armR, swing, wp, head, mats, torso, zombie: !!opt.zombie, baseRotX: body.rotation.x });

    if (opt.boss) { const big = part(armR, 'sphere', skin, [0.36, 0.7, 0.36], [0, -0.45, 0]); mats.push(big.material); }
    // 武器
    if (opt.sword) { part(wp, 'box', mat(0xa0a0a8, { emissive: 0x101010 }), [0.05, 0.1, 0.75], [0, 0, 0.42]); part(wp, 'box', mat(0x504030), [0.22, 0.04, 0.04], [0, 0, 0.05]); }
    if (opt.club) { const c = part(wp, 'cyl', mat(0x3a3a3a), [0.12, 0.12, 1.0], [0, 0, 0.45]); c.geometry = GEO.cyl; c.rotation.x = Math.PI / 2; c.scale.set(0.14, 1.0, 0.14); mats.push(c.material); }
    if (opt.spear) { const c = part(wp, 'cyl', mat(0x5a4a3a), [0.05, 1.8, 0.05], [0, 0, 0.6]); c.rotation.x = Math.PI / 2; const t = part(wp, 'cone', mat(0xc0c0c0), [0.1, 0.3, 0.1], [0, 0, 1.6]); t.rotation.x = Math.PI / 2; }
    if (opt.claw) for (const a of [armL, armR]) for (const k of [-1, 0, 1]) { const c = part(a, 'cone', mat(0xe0e0d0), [0.04, 0.22, 0.04], [k * 0.04, -0.68, 0.04]); c.rotation.x = Math.PI; }
    if (opt.staff) { const s = part(wp, 'cyl', mat(0x4a3020), [0.05, 1.6, 0.05], [0, 0.3, 0]); const orb = part(wp, 'sphere', basic(o.orb || 0xffffff), [0.16, 0.16, 0.16], [0, 1.12, 0]); ud.orb = orb; }
    if (opt.bow) { const b = part(armL, 'box', mat(0x6a4a2a), [0.05, 0.95, 0.05], [0, -0.62, 0.08]); }
    if (o.player) {
      ud.sock = new THREE.Group(); ud.sock.rotation.x = Math.PI / 2; wp.add(ud.sock);
      makeWeapons(ud.sock, ud);
      for (const sx of [1, -1]) { const e = part(head, 'cone', mat(0x3a3438), [0.12, 0.18, 0.06], [0.11 * sx, 0.27, 0]); e.rotation.z = -0.3 * sx; }
      part(head, 'sphere', mat(0x2a2224), [0.44, 0.3, 0.44], [0, 0.08, -0.01]);
    }
    g.userData = ud;
    return g;
  }
  function beast(o) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const opt = o.opt || {};
    const skin = mat(o.col), dark = mat(shade(o.col, 0.6));
    const legs = [];
    part(body, 'box', skin, [0.5, 0.45, 1.0], [0, 0.72, 0]);
    const head = pivot(body, [0, 0.92, 0.6]);
    part(head, 'box', skin, [0.36, 0.34, 0.42], [0, 0, 0.05]);
    part(head, 'box', dark, [0.22, 0.18, 0.2], [0, -0.06, 0.32]);
    if (opt.eyes) for (const sx of [1, -1]) part(head, 'sphere', basic(opt.eyes), [0.07, 0.06, 0.05], [0.11 * sx, 0.07, 0.25]);
    if (opt.tusk) for (const sx of [1, -1]) { const t = part(head, 'cone', mat(0xf0f0e0), [0.07, 0.4, 0.07], [0.12 * sx, -0.15, 0.4]); t.rotation.x = 1.9; part(head, 'box', dark, [0.4, 0.45, 0.05], [0.26 * sx, 0, 0]); }
    if (opt.tail) { const t = part(body, 'cone', skin, [0.18, 0.7, 0.18], [0, 0.85, -0.75]); t.rotation.x = -2.1; }
    if (opt.rat) {
      const pink = mat(0xe8a0a8);
      part(head, 'sphere', pink, [0.09, 0.08, 0.08], [0, -0.04, 0.44]);
      for (const sx of [1, -1]) {
        part(head, 'sphere', skin, [0.2, 0.2, 0.05], [0.15 * sx, 0.22, -0.05]).rotation.z = -0.4 * sx;
        part(head, 'sphere', pink, [0.13, 0.13, 0.03], [0.15 * sx, 0.22, -0.025]).rotation.z = -0.4 * sx;
        if (!opt.eyes) part(head, 'sphere', basic(0x100808), [0.06, 0.06, 0.05], [0.1 * sx, 0.07, 0.24]);
      }
      const t = part(body, 'cyl', pink, [0.05, 1.1, 0.05], [0, 0.6, -0.95]); t.rotation.x = -1.2;
    }
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const lp = pivot(body, [0.18 * sx, 0.55, 0.36 * sz]);
      part(lp, 'box', dark, [0.13, 0.55, 0.13], [0, -0.27, 0]);
      legs.push(lp);
    }
    g.userData = { kind: 'beast', body, legs, head, mats: [skin, dark] };
    return g;
  }
  function flyer(o) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const skin = mat(o.col), dark = mat(shade(o.col, 0.6));
    part(body, 'sphere', skin, [0.45, 0.4, 0.75], [0, 0, 0]);
    part(body, 'sphere', skin, [0.3, 0.3, 0.3], [0, 0.12, 0.42]);
    const bk = part(body, 'cone', mat(0xd0b040), [0.1, 0.3, 0.1], [0, 0.1, 0.65]); bk.rotation.x = Math.PI / 2;
    const wings = [];
    for (const sx of [1, -1]) {
      const wpv = pivot(body, [0.2 * sx, 0.05, 0]);
      part(wpv, 'box', dark, [0.9, 0.04, 0.45], [0.45 * sx, 0, 0]);
      wings.push(wpv);
    }
    body.position.y = 1.3;
    g.userData = { kind: 'fly', body, wings, mats: [skin, dark] };
    return g;
  }
  function bug(o) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const skin = mat(o.col), dark = mat(shade(o.col, 0.5));
    part(body, 'sphere', skin, [0.65, 0.35, 0.95], [0, 0.38, 0]);
    part(body, 'sphere', dark, [0.35, 0.3, 0.35], [0, 0.4, 0.55]);
    for (let i = 0; i < 6; i++) { const s = part(body, 'cone', mat(0xd0c090), [0.08, 0.4, 0.08], [((i % 2) * 2 - 1) * 0.12, 0.62, -0.25 + (i >> 1) * 0.22]); s.rotation.z = ((i % 2) * 2 - 1) * -0.3; }
    const legs = [];
    for (let i = 0; i < 6; i++) { const sx = i % 2 ? 1 : -1; const lp = pivot(body, [0.28 * sx, 0.35, -0.3 + (i >> 1) * 0.3]); const l = part(lp, 'box', dark, [0.4, 0.06, 0.06], [0.18 * sx, -0.12, 0]); l.rotation.z = 0.6 * sx; legs.push(lp); }
    g.userData = { kind: 'bug', body, legs, mats: [skin, dark] };
    return g;
  }
  function ghost(o) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const m = mat(o.col, { transparent: true, opacity: 0.8, emissive: shade(o.col, 0.25) });
    const c = part(body, 'cone', m, [0.8, 1.2, 0.8], [0, 0.9, 0]); c.rotation.x = Math.PI;
    part(body, 'sphere', m, [0.5, 0.5, 0.5], [0, 1.55, 0]);
    for (const sx of [1, -1]) part(body, 'sphere', basic(0x000000), [0.09, 0.12, 0.05], [0.1 * sx, 1.6, 0.22]);
    const arms = [];
    for (const sx of [1, -1]) { const a = pivot(body, [0.32 * sx, 1.25, 0]); part(a, 'box', m, [0.12, 0.5, 0.12], [0, -0.25, 0]); arms.push(a); }
    g.userData = { kind: 'ghost', body, arms, mats: [m] };
    return g;
  }
  function snake(o) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const opt = o.opt || {};
    const skin = mat(o.col), dark = mat(shade(o.col, 0.6));
    const segs = [];
    for (let i = 0; i < 8; i++) { const s = 0.5 - i * 0.04; segs.push(part(body, 'sphere', i % 2 ? dark : skin, [s, s * 0.8, s], [0, s * 0.4, -i * 0.32])); }
    const head = segs[0]; head.scale.set(0.55, 0.45, 0.7); head.position.y = 0.55;
    if (opt.eyes) for (const sx of [1, -1]) part(body, 'sphere', basic(opt.eyes), [0.08, 0.06, 0.05], [0.14 * sx, 0.65, 0.22]);
    g.userData = { kind: 'snake', body, segs, mats: [skin, dark] };
    return g;
  }

  // 敵。def.shape: zombie(人型) / girl(読み込んだモデル) / dog / crow / mutant / boss
  function makeMonster(def) {
    let g;
    const opt = Object.assign({}, def.opt || {});
    switch (def.shape) {
      case 'girl': g = makeOni(def) || humanoid({ col: def.col, cloth: def.cloth, opt: Object.assign({ zombie: 1 }, opt) }); break;
      case 'dog': g = beast({ col: def.col, opt: Object.assign({ eyes: 0xff3020, tail: 1, ribs: 1 }, opt) }); break;
      case 'crow': g = flyer({ col: def.col }); break;
      case 'mutant': g = humanoid({ col: def.col, cloth: def.cloth, skin: def.col, opt: Object.assign({ zombie: 1, hunch: 1, claw: 1, eyes: 0xffe040, brain: 1 }, opt) }); break;
      case 'skeleton': g = humanoid({ col: 0xe8e2d0, cloth: 0xd0c8b4, skin: 0xe8e2d0, opt: Object.assign({ sword: 1, eyes: 0x60d0ff, thin: 1 }, opt) }); break;
      case 'skmage': g = humanoid({ col: 0xd8d0e8, cloth: 0x403050, skin: 0xe0dccc, opt: Object.assign({ staff: 1, eyes: def.orb || 0xff8040, thin: 1, cape: 0x302040 }, opt), orb: def.orb }); break;
      case 'golem': g = humanoid({ col: 0x8a1010, cloth: 0x6a0a0a, skin: 0x9a1818, opt: Object.assign({ belly: 1, eyes: 0xffd040 }, opt) }); break;
      case 'boss': g = humanoid({ col: def.col, cloth: def.cloth, skin: def.col, opt: Object.assign({ zombie: 1, claw: 1, eyes: 0xff2010, boss: 1 }, opt) }); break;
      default: g = humanoid({ col: def.col, cloth: def.cloth, skin: def.skin, opt: Object.assign({ zombie: 1 }, opt) });
    }
    g.scale.setScalar(g.userData.kind === 'model' ? (def.msz || 1) : def.sz || 1);
    g.userData.baseEm = 0;
    setEm(g, 0);
    return g;
  }
  function makeFairy(col) {
    const g = new THREE.Group();
    const body = pivot(g, [0, 0, 0]);
    part(body, 'sphere', basic(0xffffff), [0.12, 0.16, 0.12], [0, 0, 0]);
    const glow = part(body, 'sphere', basic(col, { transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), [0.42, 0.42, 0.42], [0, 0, 0]);
    const wings = [1, -1].map(sx => { const w = pivot(body, [0.05 * sx, 0.04, -0.03]); part(w, 'sphere', basic(col, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [0.26, 0.16, 0.02], [0.13 * sx, 0.04, 0]); return w; });
    g.userData = { kind: 'fairy', body, glow, wings, mats: [] };
    return g;
  }
  // 骨の槍(+Z 向き)
  function fxBoneSpear() {
    const g = new THREE.Group();
    part(g, 'cone', mat(0xf0e8d0, { emissive: 0x605040 }), [0.12, 0.9, 0.12], [0, 0, 0]).rotation.x = Math.PI / 2;
    part(g, 'sphere', basic(0xd0e0ff, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }), [0.3, 0.3, 0.7], [0, 0, 0]);
    return addFx(g);
  }
  // 夜明けの空のグラデーション
  function skyTexture() {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
    const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#0c1230'); gr.addColorStop(0.35, '#3a2c5a'); gr.addColorStop(0.62, '#b0586a'); gr.addColorStop(0.8, '#f0a060'); gr.addColorStop(1, '#ffe0a0');
    c.fillStyle = gr; c.fillRect(0, 0, 4, 256);
    return new THREE.CanvasTexture(cv);
  }
  // A: 空を飛ぶヘリ(カメラは -Z から +Z を見る)/ B: ヘリの窓ごしのナノカ
  function buildEndingStage(A, B) {
    const st = {};
    const g = new THREE.Group(); g.position.set(A.x, 0, A.z); levelGroup.add(g);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.DoubleSide, depthWrite: false }));
    sky.userData.ownGeo = true; sky.position.set(0, 14, 70); sky.rotation.y = Math.PI; g.add(sky);
    st.sun = pivot(g, [6, -3, 62]);
    part(st.sun, 'sphere', basic(0xfff0c0), [3.2, 3.2, 0.2], [0, 0, 0]);
    st.sunGlow = part(st.sun, 'sphere', basic(0xffb060, { transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), [9, 9, 0.2], [0, 0, -0.5]);
    // 山なみ(手前ほど暗い)
    const ridge = (z, y, col, n, h) => { for (let i = 0; i < n; i++) { const m = part(g, 'cone4', basic(col), [7 + (i * 37 % 5), h + (i * 53 % 4), 3], [-40 + i * (80 / n) + (i % 2) * 3, y, z]); m.rotation.y = Math.PI / 4; } };
    ridge(55, 2, 0x3a2848, 12, 9); ridge(45, 0, 0x22182c, 14, 7);
    // 森と、燃える黒百合館
    for (let i = 0; i < 40; i++) part(g, 'cone', basic(0x0c0a10), [1.2, 2.6 + (i % 3), 1.2], [-30 + i * 1.6, -2.5, 30]);
    const mh = pivot(g, [-9, -3.0, 29]);
    part(mh, 'box', basic(0x100c10), [5, 2.4, 2], [0, 1.2, 0]); part(mh, 'cone4', basic(0x100c10), [4, 1.6, 2], [0, 3.2, 0]).rotation.y = Math.PI / 4;
    part(mh, 'box', basic(0x100c10), [0.6, 2, 0.6], [1.6, 3, 0]);
    st.fire = [];
    for (let i = 0; i < 6; i++) st.fire.push(part(mh, 'sphere', basic(i % 2 ? 0xff6010 : 0xffb030, { transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), [1, 1.4, 0.4], [-2 + i * 0.8, 2.2, -0.6]));
    st.smoke = [];
    for (let i = 0; i < 7; i++) st.smoke.push(part(mh, 'sphere', basic(0x2a2228, { transparent: true, opacity: 0.6, depthWrite: false }), [1.6, 1.6, 0.4], [-1 + i * 0.5, 4 + i * 1.3, -0.4]));
    st.heli = makeObject({ kind: 'heli' });
    st.heli.rotation.y = Math.PI / 2;   // 機首を右へ
    g.add(st.heli);
    st.A = g;
    // ---- B: ヘリの中(窓・奥の壁)----
    const b = new THREE.Group(); b.position.set(B.x, 0, B.z); levelGroup.add(b);
    part(b, 'box', mat(0x262a26), [4, 3, 0.1], [0, 1.5, -1.0]);                       // 奥の壁
    part(b, 'box', mat(0x3a3020), [3, 0.5, 0.8], [0, 0.6, -0.5]);                      // 座席
    const wf = pivot(b, [0, 1.55, 0.75]);
    const fm = mat(0x1a1c1a);
    part(wf, 'box', fm, [1.6, 0.18, 0.08], [0, 0.62, 0]); part(wf, 'box', fm, [1.6, 0.18, 0.08], [0, -0.62, 0]);
    part(wf, 'box', fm, [0.18, 1.4, 0.08], [-0.72, 0, 0]); part(wf, 'box', fm, [0.18, 1.4, 0.08], [0.72, 0, 0]);
    part(wf, 'box', mat(0x2e3a30), [5, 1.2, 0.06], [0, 1.3, -0.02]); part(wf, 'box', mat(0x2e3a30), [5, 1.2, 0.06], [0, -1.3, -0.02]);
    part(wf, 'box', mat(0x2e3a30), [1.6, 3.8, 0.06], [-1.6, 0, -0.02]); part(wf, 'box', mat(0x2e3a30), [1.6, 3.8, 0.06], [1.6, 0, -0.02]);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshBasicMaterial({ color: 0xa0c0e0, transparent: true, opacity: 0.12, depthWrite: false }));
    glass.userData.ownGeo = true; wf.add(glass);
    st.reflect = part(wf, 'sphere', basic(0xffc070, { transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), [0.09, 0.09, 0.02], [0.52, -0.25, 0.03]);
    st.B = b;
    return st;
  }
  function removeEndingStage(st) { if (!st) return; removeObj(st.A); removeObj(st.B); }
  // 明るさをすぐに決める(演出用)。dirFrom→dirTo の向きで太陽の光
  function setLights(o) {
    ambT = null;
    if (o.amb != null) amb.color.setHex(o.amb);
    if (o.ambI != null) amb.intensity = o.ambI;
    if (o.dirCol != null) dirl.color.setHex(o.dirCol);
    if (o.dirI != null) dirl.intensity = o.dirI;
    if (o.dirFrom) { dirl.position.set(o.dirFrom[0], o.dirFrom[1], o.dirFrom[2]); }
    if (o.dirTo) { if (!dirl.target.parent) scene.add(dirl.target); dirl.target.position.set(o.dirTo[0], o.dirTo[1], o.dirTo[2]); }
    if (o.pl != null) plight.intensity = o.pl;
    if (o.bg != null) scene.background.setHex(o.bg);
  }
  // 憂鬱な顔つき: 頭を少し下げ、横を向く(animate のあとに呼ぶ)
  function moodPose(g, pitch, yaw, slump) {
    const u = g.userData;
    if (u.kind === 'model') {
      RIG = u.rig; const B = u.rig.B;
      rotM(B['上半身'], AX.X, slump || 0);
      rotM(B['首'], AX.X, pitch * 0.5); rotM(B['頭'], AX.X, pitch * 0.5);
      rotM(B['頭'], AX.Y, yaw);
    } else if (u.head) { u.head.rotation.x = pitch; u.head.rotation.y = yaw; }
  }
  function makePlayer() {
    if (PM) { const h = PM.holder; h.rotation.set(0, 0, 0); h.position.set(0, 0, 0); return h; }
    const g = humanoid({ col: 0x7a8aa0, skin: 0xe0b090, cloth: 0x4a5a6c, opt: {}, player: true });
    return g;
  }

  // ---- 建物の小物・アイテム ----
  // o: { kind, ... }。o.rot: Y軸の回転
  function makeObject(o) {
    const g = new THREE.Group();
    const mats = [];
    const ud = g.userData;
    switch (o.kind) {
      case 'door': {
        // 扉(枠 + 開く板)。axis: 'x' = 東西に並ぶ壁(南北へ通る) / 'z' = 南北に並ぶ壁(東西へ通る)
        const w = o.w || 1, fm = mat(0x2a1a10);
        const lockCol = o.lockCol;
        part(g, 'box', fm, [0.12, 2.0, 0.3], [-w / 2 + 0.03, 1.0, 0]);
        part(g, 'box', fm, [0.12, 2.0, 0.3], [w / 2 - 0.03, 1.0, 0]);
        part(g, 'box', fm, [w, 0.14, 0.3], [0, 1.95, 0]);
        if (o.gate) {
          // 鉄の格子(像の仕掛けで上へ上がる)
          const gm = mat(0x3a3c40), gp = pivot(g, [0, 0, 0]);
          for (let i = 0; i < w * 5; i++) part(gp, 'box', gm, [0.06, 1.9, 0.06], [-w / 2 + 0.1 + i * (w - 0.2) / (w * 5 - 1), 0.95, 0]);
          for (const y of [0.4, 1.0, 1.6]) part(gp, 'box', gm, [w, 0.06, 0.08], [0, y, 0]);
          ud.panel = gp; ud.gate = true;
        } else {
          const hinge = pivot(g, [-w / 2 + 0.08, 0, 0]);
          const pm = mat(o.lab ? 0x7a8890 : o.out ? 0x4a3828 : 0x5a3320);
          part(hinge, 'box', pm, [w - 0.16, 1.82, 0.08], [(w - 0.16) / 2, 0.93, 0]);
          if (!o.lab) for (const y of [0.5, 1.35]) part(hinge, 'box', mat(0x4a2a18), [w * 0.6, 0.5, 0.1], [(w - 0.16) / 2, y, 0]);
          else part(hinge, 'box', basic(0x203040), [w * 0.5, 0.3, 0.1], [(w - 0.16) / 2, 1.4, 0]);
          part(hinge, 'sphere', mat(0xc0a040, { emissive: 0x302000 }), [0.08, 0.08, 0.14], [w - 0.32, 0.95, 0]);
          if (lockCol != null) {
            // 鍵の印(光る紋章)
            const em = part(hinge, 'box', basic(lockCol), [0.22, 0.22, 0.12], [(w - 0.16) / 2, 1.2, 0]);
            em.rotation.z = Math.PI / 4; ud.emblem = em;
          }
          ud.panel = hinge;
        }
        if (o.axis === 'z') g.rotation.y = Math.PI / 2;
        break;
      }
      case 'typewriter': {
        const wd = mat(0x4a2c18);
        part(g, 'box', wd, [0.9, 0.08, 0.6], [0, 0.75, 0]);
        for (const [x, z] of [[-0.38, -0.24], [0.38, -0.24], [-0.38, 0.24], [0.38, 0.24]]) part(g, 'box', wd, [0.06, 0.75, 0.06], [x, 0.37, z]);
        part(g, 'box', mat(0x1a1a1c), [0.5, 0.16, 0.36], [0, 0.87, 0.02]);
        part(g, 'box', mat(0x2a2a2c), [0.55, 0.06, 0.08], [0, 0.98, -0.12]);
        part(g, 'box', basic(0xf0ece0), [0.36, 0.2, 0.02], [0, 1.07, -0.12]);
        ud.glow = part(g, 'disc', basic(0xffd080, { transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }), [1.3, 1, 1.3], [0, 0.02, 0]);
        break;
      }
      case 'itembox': {
        const wd = mat(0x3a2414), mt = mat(0x8a7040);
        part(g, 'box', wd, [1.1, 0.6, 0.65], [0, 0.3, 0]);
        part(g, 'box', wd, [1.14, 0.14, 0.69], [0, 0.66, 0]);
        for (const x of [-0.45, 0, 0.45]) part(g, 'box', mt, [0.06, 0.62, 0.7], [x, 0.33, 0]);
        part(g, 'box', mt, [0.14, 0.14, 0.04], [0, 0.5, 0.35]);
        break;
      }
      case 'statue': {
        // 猫の像(台座にメダルをはめる穴が3つ)
        const st = mat(0x8a8a84), dk = mat(0x5a5a56);
        part(g, 'box', dk, [1.3, 0.8, 1.0], [0, 0.4, 0]);
        part(g, 'sphere', st, [0.7, 0.8, 0.6], [0, 1.15, 0]);
        part(g, 'sphere', st, [0.5, 0.45, 0.45], [0, 1.75, 0.05]);
        for (const sx of [1, -1]) { const e = part(g, 'cone', st, [0.16, 0.26, 0.08], [0.15 * sx, 2.02, 0.05]); e.rotation.z = -0.3 * sx; }
        const tl = part(g, 'cyl', st, [0.08, 0.7, 0.08], [0.35, 1.0, -0.25]); tl.rotation.z = -0.6;
        for (const sx of [1, -1]) part(g, 'sphere', basic(0x202020), [0.07, 0.07, 0.04], [0.1 * sx, 1.8, 0.27]);
        ud.sockets = [-0.38, 0, 0.38].map(x => part(g, 'cyl', basic(0x101010), [0.2, 0.04, 0.2], [x, 0.55, 0.51]));
        ud.sockets.forEach(c => c.rotation.x = Math.PI / 2);
        break;
      }
      case 'table': {
        const wd = mat(0x3a2010), w = o.w || 3, d = o.d || 1.2;
        part(g, 'box', wd, [w, 0.08, d], [0, 0.78, 0]);
        part(g, 'box', basic(0xb8b0a0), [w * 0.85, 0.02, d * 0.5], [0, 0.83, 0]);
        for (const [x, z] of [[-w / 2 + 0.1, -d / 2 + 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.1], [w / 2 - 0.1, d / 2 - 0.1]]) part(g, 'box', wd, [0.08, 0.78, 0.08], [x, 0.39, z]);
        if (o.candle) for (let i = -1; i <= 1; i += 2) { part(g, 'cyl', mat(0xc0a040), [0.06, 0.4, 0.06], [i * w * 0.25, 1.0, 0]); part(g, 'sphere', basic(0xffb040), [0.07, 0.1, 0.07], [i * w * 0.25, 1.25, 0]); }
        if (o.dishes) for (let i = 0; i < 5; i++) part(g, 'cyl', mat(0xe0e0e0), [0.22, 0.02, 0.22], [-w / 2 + 0.4 + i * (w - 0.8) / 4, 0.84, (i % 2 ? 0.3 : -0.3)]);
        break;
      }
      case 'shelf': {
        // 本棚(壁ぎわ)
        const wd = mat(0x2e1a0e), w = o.w || 2;
        part(g, 'box', wd, [w, 2.0, 0.45], [0, 1.0, 0]);
        const cols = [0x6a2020, 0x204a30, 0x2a3060, 0x6a5a20, 0x402040];
        for (let r = 0; r < 4; r++) for (let i = 0; i < w * 6; i++) if ((i * 13 + r * 7) % 9) part(g, 'box', mat(cols[(i * 7 + r * 3) % 5]), [0.1, 0.3 + ((i * 5 + r) % 3) * 0.04, 0.3], [-w / 2 + 0.12 + i * (w - 0.24) / (w * 6 - 1), 0.32 + r * 0.46, 0.08]);
        break;
      }
      case 'bed': {
        part(g, 'box', mat(0x3a2010), [1.2, 0.4, 2.1], [0, 0.2, 0]);
        part(g, 'box', mat(0x8a8078), [1.1, 0.16, 1.9], [0, 0.48, 0.05]);
        part(g, 'box', mat(0xd0c8c0), [0.8, 0.12, 0.35], [0, 0.6, -0.75]);
        part(g, 'box', mat(0x3a2010), [1.2, 1.0, 0.1], [0, 0.5, -1.05]);
        part(g, 'disc', basic(0x3a0404, { transparent: true, opacity: 0.85, depthWrite: false }), [0.45, 1, 0.6], [0.1, 0.57, 0.3]);
        break;
      }
      case 'crate': {
        const wd = mat(0x6a5030);
        part(g, 'box', wd, [0.9, 0.9, 0.9], [0, 0.45, 0]);
        part(g, 'box', mat(0x4a3820), [0.92, 0.1, 0.92], [0, 0.88, 0]);
        if (o.stack) { const b = part(g, 'box', wd, [0.7, 0.7, 0.7], [0.05, 1.25, 0.05]); b.rotation.y = 0.4; }
        break;
      }
      case 'barrel': part(g, 'cyl', mat(o.col || 0x3a4a3a), [0.7, 1.0, 0.7], [0, 0.5, 0]); part(g, 'cyl', mat(0x2a2a2a), [0.73, 0.05, 0.73], [0, 0.8, 0]); break;
      case 'clock': {
        // 大きな振り子時計
        const wd = mat(0x2a160a);
        part(g, 'box', wd, [0.7, 2.3, 0.45], [0, 1.15, 0]);
        part(g, 'cyl', basic(0xd8d0b0), [0.42, 0.03, 0.42], [0, 1.85, 0.23]).rotation.x = Math.PI / 2;
        ud.pend = pivot(g, [0, 1.4, 0.24]);
        part(ud.pend, 'box', mat(0xc0a040, { emissive: 0x302000 }), [0.03, 0.6, 0.02], [0, -0.3, 0]);
        part(ud.pend, 'cyl', mat(0xc0a040, { emissive: 0x302000 }), [0.16, 0.03, 0.16], [0, -0.62, 0]).rotation.x = Math.PI / 2;
        break;
      }
      case 'candle': {
        part(g, 'cyl', mat(0x8a7030), [0.08, 1.3, 0.08], [0, 0.65, 0]);
        part(g, 'cyl', mat(0x8a7030), [0.35, 0.05, 0.35], [0, 0.03, 0]);
        part(g, 'box', mat(0x8a7030), [0.6, 0.04, 0.04], [0, 1.3, 0]);
        ud.flames = [-0.28, 0, 0.28].map(x => part(g, 'sphere', basic(0xffb040), [0.07, 0.12, 0.07], [x, 1.45, 0]));
        part(g, 'disc', basic(0xffb040, { transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending }), [1.1, 1, 1.1], [0, 0.02, 0]);
        break;
      }
      case 'piano': {
        part(g, 'box', mat(0x0e0e10), [1.6, 1.1, 0.6], [0, 0.55, 0]);
        part(g, 'box', basic(0xd8d8d0), [1.4, 0.04, 0.2], [0, 0.75, 0.38]);
        break;
      }
      case 'corpse': {
        // 倒れた人と血だまり
        part(g, 'disc', basic(0x2a0202, { transparent: true, opacity: 0.85, depthWrite: false }), [0.9, 1, 1.1], [0, 0.02, 0]);
        part(g, 'box', mat(o.col || 0x3a4050), [0.5, 0.22, 0.9], [0, 0.11, 0]);
        part(g, 'sphere', mat(0xa09080), [0.3, 0.26, 0.3], [0, 0.13, 0.62]);
        part(g, 'box', mat(0xa09080), [0.12, 0.1, 0.55], [0.35, 0.06, 0.25]).rotation.y = 0.5;
        break;
      }
      case 'tree': {
        // 枯れ木
        const bk = mat(0x2a2018);
        part(g, 'cyl', bk, [0.35, 3.0, 0.35], [0, 1.5, 0]);
        for (let i = 0; i < 5; i++) { const br = part(g, 'cyl', bk, [0.1, 1.4, 0.1], [Math.cos(i * 1.3) * 0.5, 2.4 + i * 0.15, -Math.sin(i * 1.3) * 0.5]); br.rotation.set(0, i * 1.3, 0.9); }
        break;
      }
      case 'hedge': part(g, 'box', mat(0x1e3418), [o.w || 1, 1.1, o.d || 1], [0, 0.55, 0]); break;
      case 'fountain': {
        const st = mat(0x7a7a74);
        part(g, 'cyl', st, [3.2, 0.5, 3.2], [0, 0.25, 0]);
        part(g, 'cyl', mat(0x203038, { emissive: 0x061014 }), [2.9, 0.05, 2.9], [0, 0.46, 0]);
        part(g, 'cyl', st, [0.4, 1.4, 0.4], [0, 0.9, 0]);
        part(g, 'cyl', st, [1.2, 0.15, 1.2], [0, 1.55, 0]);
        part(g, 'sphere', st, [0.45, 0.5, 0.4], [0, 1.9, 0]);
        break;
      }
      case 'gardenlamp': {
        part(g, 'cyl', mat(0x202428), [0.1, 2.2, 0.1], [0, 1.1, 0]);
        part(g, 'box', basic(0xd0e0ff), [0.25, 0.3, 0.25], [0, 2.3, 0]);
        part(g, 'disc', basic(0xc0d0ff, { transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending }), [2.2, 1, 2.2], [0, 0.02, 0]);
        break;
      }
      case 'tank': {
        // 培養槽(緑に光る)
        const mt = mat(0x6a7478);
        part(g, 'cyl', mt, [1.1, 0.3, 1.1], [0, 0.15, 0]);
        part(g, 'cyl', mt, [1.1, 0.3, 1.1], [0, 2.35, 0]);
        const gl = part(g, 'cyl', basic(o.broken ? 0x102010 : 0x40ff80, { transparent: true, opacity: o.broken ? 0.25 : 0.35, depthWrite: false, blending: THREE.AdditiveBlending }), [1.0, 1.9, 1.0], [0, 1.25, 0]);
        if (!o.broken) ud.fetus = part(g, 'sphere', mat(0x507050, { emissive: 0x103010 }), [0.35, 0.9, 0.3], [0, 1.2, 0]);
        else part(g, 'disc', basic(0x204020, { transparent: true, opacity: 0.6, depthWrite: false }), [1.2, 1, 1.4], [0.3, 0.03, 0.4]);
        ud.glass = gl;
        break;
      }
      case 'desk': {
        const mt = mat(0x8a9098);
        part(g, 'box', mt, [1.5, 0.06, 0.75], [0, 0.75, 0]);
        part(g, 'box', mt, [0.06, 0.75, 0.7], [-0.7, 0.37, 0]); part(g, 'box', mt, [0.06, 0.75, 0.7], [0.7, 0.37, 0]);
        part(g, 'box', mat(0x202024), [0.6, 0.42, 0.06], [0.1, 1.05, -0.2]);
        ud.screen = part(g, 'box', basic(o.red ? 0xff3020 : 0x40c0ff), [0.52, 0.34, 0.02], [0.1, 1.05, -0.16]);
        part(g, 'box', mat(0xd8d8d0), [0.3, 0.02, 0.4], [-0.45, 0.79, 0.05]).rotation.y = 0.3;
        break;
      }
      case 'stairs': {
        // 下り階段(奥ほど暗い)
        const st = mat(0x4a4a50), w = o.w || 3;
        for (let i = 0; i < 6; i++) part(g, 'box', st, [w, 0.05, 0.5], [0, 0.04, -1.2 + i * 0.5]);
        for (let i = 0; i < 6; i++) part(g, 'box', basic(0x000000, { transparent: true, opacity: (5 - i) * 0.14, depthWrite: false }), [w, 0.02, 0.5], [0, 0.07, -1.2 + i * 0.5]);
        break;
      }
      case 'helipad': {
        part(g, 'cyl', mat(0x3a3e44), [6, 0.06, 6], [0, 0.03, 0]);
        part(g, 'torus', basic(0xf0e040), [2.4, 2.4, 2.4], [0, 0.08, 0]).rotation.x = Math.PI / 2;
        part(g, 'box', basic(0xf0f0f0), [0.3, 0.02, 1.8], [-0.6, 0.08, 0]); part(g, 'box', basic(0xf0f0f0), [0.3, 0.02, 1.8], [0.6, 0.08, 0]); part(g, 'box', basic(0xf0f0f0), [1.2, 0.02, 0.3], [0, 0.08, 0]);
        ud.beacon = part(g, 'disc', basic(0x40ff60, { transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }), [3, 1, 3], [0, 0.1, 0]);
        break;
      }
      case 'debris': {
        // 壊れた機材のがれき(破片と、こぼれた液)
        const c = o.col || 0x6a6a70, mm = mat(c);
        for (let i = 0; i < 9; i++) { const b = part(g, 'box', mm, [0.12 + (i % 3) * 0.08, 0.06 + (i % 2) * 0.06, 0.1 + (i % 4) * 0.06], [Math.cos(i * 2.4) * (0.15 + i * 0.05), 0.04, Math.sin(i * 2.4) * (0.15 + i * 0.05)]); b.rotation.set(i * 0.7, i * 1.3, i * 0.4); }
        if (o.spill) part(g, 'disc', basic(o.spill, { transparent: true, opacity: 0.55, depthWrite: false }), [0.9, 1, 0.7], [0.1, 0.02, 0.05]);
        if (o.spark) ud.spark = part(g, 'sphere', basic(0x80c0ff, { transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), [0.12, 0.12, 0.12], [0, 0.5, 0]);
        break;
      }
      case 'well': {
        // 石積みの古井戸。夢へ通じているあいだは底がぼんやり紫に光る
        const st = mat(0x6a665e), wd = mat(0x4a3220);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const b = part(g, 'box', st, [0.36, 0.7, 0.2], [Math.cos(a) * 0.55, 0.35, Math.sin(a) * 0.55]); b.rotation.y = -a + Math.PI / 2; }
        part(g, 'cyl', basic(0x050308), [0.95, 0.02, 0.95], [0, 0.55, 0]);
        ud.glow = part(g, 'disc', basic(0x9040ff, { transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), [0.42, 1, 0.42], [0, 0.57, 0]);
        part(g, 'box', wd, [0.08, 1.4, 0.08], [-0.62, 1.05, 0]); part(g, 'box', wd, [0.08, 1.4, 0.08], [0.62, 1.05, 0]);
        const rf = part(g, 'box', mat(0x3a2418), [1.6, 0.06, 0.9], [0, 1.78, 0]); rf.rotation.z = 0.08;
        const ax = part(g, 'cyl', wd, [0.07, 1.2, 0.07], [0, 1.45, 0]); ax.rotation.z = Math.PI / 2;
        part(g, 'cyl', mat(0x5a4028), [0.2, 0.22, 0.2], [0.2, 0.9, 0]);
        part(g, 'box', basic(0x202020), [0.01, 0.55, 0.01], [0.2, 1.18, 0]);
        break;
      }
      case 'heli': {
        const bm = mat(0x2e3a30), dk = mat(0x1a201c), gl = mat(0x6a90b0, { emissive: 0x101820 });
        part(g, 'sphere', bm, [1.5, 1.25, 2.6], [0, 1.25, 0]);
        part(g, 'sphere', gl, [1.25, 0.9, 1.1], [0, 1.45, 0.95]);                       // 操縦席の窓
        const boom = part(g, 'cyl', bm, [0.28, 3.2, 0.28], [0, 1.45, -2.6]); boom.rotation.x = Math.PI / 2;
        part(g, 'box', bm, [0.08, 0.9, 0.6], [0, 1.85, -4.05]);                        // 尾翼
        part(g, 'box', dk, [0.06, 0.06, 2.6], [0.6, 0.12, 0.1]); part(g, 'box', dk, [0.06, 0.06, 2.6], [-0.6, 0.12, 0.1]);   // そり
        for (const z of [-0.6, 0.7]) for (const x of [0.5, -0.5]) part(g, 'box', dk, [0.05, 0.5, 0.05], [x, 0.35, z]);
        ud.door = part(g, 'box', basic(0x0a0c0a), [0.04, 0.85, 0.9], [0.74, 1.2, 0.05]);                // 開いた扉(右)
        part(g, 'box', mat(0xd0c040), [0.02, 0.08, 1.6], [0.75, 0.75, 0]);                 // 黄色い帯
        part(g, 'box', basic(0xf0f0f0), [0.02, 0.3, 0.3], [-0.75, 1.3, -0.4]);              // 白い十字(左)
        part(g, 'box', basic(0xd02020), [0.03, 0.22, 0.07], [-0.76, 1.3, -0.4]); part(g, 'box', basic(0xd02020), [0.03, 0.07, 0.22], [-0.76, 1.3, -0.4]);
        part(g, 'cyl', dk, [0.12, 0.4, 0.12], [0, 2.45, 0]);
        ud.rotor = pivot(g, [0, 2.65, 0]);
        for (const a of [0, Math.PI / 2]) { const b = part(ud.rotor, 'box', dk, [0.16, 0.03, 7.0], [0, 0, 0]); b.rotation.y = a; }
        ud.trotor = pivot(g, [0.18, 1.85, -4.1]);
        for (const a of [0, Math.PI / 2]) { const b = part(ud.trotor, 'box', dk, [0.02, 0.9, 0.1], [0, 0, 0]); b.rotation.x = a; }
        ud.lamp = part(g, 'sphere', basic(0xff3020), [0.1, 0.1, 0.1], [0, 0.6, -0.8]);
        break;
      }
      case 'blood': part(g, 'disc', basic(0x300404, { transparent: true, opacity: 0.8, depthWrite: false }), [o.r || 0.8, 1, (o.r || 0.8) * 1.3], [0, 0.015, 0]); break;
      case 'item': {
        // 床のアイテム。光るきらめきで見つけやすく
        const it = o.item;
        if (it === 'herbG' || it === 'herbR') {
          part(g, 'cyl', mat(0x6a3a20), [0.32, 0.26, 0.32], [0, 0.13, 0]);
          const lc = it === 'herbG' ? 0x30a030 : 0xc02020;
          for (let i = 0; i < 5; i++) { const l = part(g, 'sphere', mat(lc, { emissive: shade(lc, 0.25) }), [0.14, 0.05, 0.26], [Math.sin(i * 1.25) * 0.1, 0.33, Math.cos(i * 1.25) * 0.1]); l.rotation.set(0.5, i * 1.25, 0); }
        } else if (it === 'ammoH' || it === 'ammoS' || it === 'ammoM') {
          const c = it === 'ammoH' ? 0x6a7040 : it === 'ammoS' ? 0xa02a20 : 0x3a4a80;
          part(g, 'box', mat(c), [0.32, 0.16, 0.22], [0, 0.08, 0]);
          part(g, 'box', mat(0xe0d080), [0.2, 0.02, 0.12], [0, 0.17, 0]);
        } else if (it === 'shotgun' || it === 'magnum') {
          const w = new THREE.Group(); g.add(w); const wu = {}; makeWeapons(w, wu);
          for (const k in wu.weapons) wu.weapons[k].visible = k === it;
          w.rotation.set(0, 0.6, Math.PI / 2); w.position.y = 0.06; w.scale.setScalar(1.3);
        } else if (it === 'ink') {
          part(g, 'box', mat(0x1a1a1a), [0.22, 0.08, 0.16], [0, 0.04, 0]);
          part(g, 'cyl', mat(0x6a6a6a), [0.1, 0.09, 0.1], [0, 0.05, 0]);
        } else if (it === 'spray') {
          part(g, 'cyl', mat(0xe8e8e8), [0.12, 0.34, 0.12], [0, 0.17, 0]);
          part(g, 'box', basic(0x40a040), [0.13, 0.08, 0.02], [0, 0.2, 0.06]);
        } else if (it === 'memo') {
          part(g, 'box', basic(0xd8d0b8), [0.3, 0.01, 0.4], [0, 0.02, 0]).rotation.y = 0.4;
        } else {
          // 鍵・メダル・カード: 金色の小物
          const c = o.col || 0xd0b040;
          const md = /^medal/.test(it);
          part(g, md ? 'cyl' : 'box', mat(c, { emissive: shade(c, 0.35) }), md ? [0.26, 0.04, 0.26] : [0.12, 0.04, 0.3], [0, 0.05, 0]);
        }
        ud.sparkle = part(g, 'sphere', basic(0xfff0c0, { transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }), [0.12, 0.12, 0.12], [0, 0.5, 0]);
        break;
      }
    }
    if (o.rot) g.rotation.y += o.rot;
    ud.mats = mats;
    return g;
  }

  // ---- 迷宮を組み立てる ----
  function disposeTree(o) {
    o.traverse(c => {
      if (c.isMesh) {
        if (c.userData.ownGeo) c.geometry.dispose();
        if (c.isSkinnedMesh && c.skeleton && c.skeleton.dispose) c.skeleton.dispose();
        const ms = Array.isArray(c.material) ? c.material : [c.material];
        ms.forEach(m => m && m.dispose());
      }
    });
  }
  function clearLevel() {
    for (const g of [levelGroup, fxGroup]) {
      for (const c of g.children.slice()) { if (!c.userData.keep) disposeTree(c); g.remove(c); }
    }
    walls = null; liquidMat = null;
  }
  function addToLevel(o) { levelGroup.add(o); }
  function removeObj(o) { if (!o) return; if (!o.userData.keep) disposeTree(o); if (o.parent) o.parent.remove(o); }
  function addFx(o) { fxGroup.add(o); return o; }

  // lv: { map, floorAt(x,y)->色, wallAt(x,y)->{col,h}, liq }
  function buildLevel(lv) {
    clearLevel();
    const m = lv.map;
    const W = m.w, Hh = m.h;
    let nf = 0, nl = 0, nw = 0;
    const isWallEdge = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (gget(m, x + dx, y + dy) !== T_WALL) return true; return false; };
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const t = m.t[y * W + x];
      if (t === T_FLOOR || t === T_PROP) nf++; else if (t === T_LIQ) { nl++; nf++; } else if (isWallEdge(x, y)) nw++;
    }
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    const fm = new THREE.InstancedMesh(pg, mat(0xffffff), nf); fm.userData.ownGeo = true;
    const wg = new THREE.BoxGeometry(1, 1, 1); wg.translate(0, 0.5, 0);
    const wm = new THREE.InstancedMesh(wg, mat(0xffffff), Math.max(1, nw)); wm.userData.ownGeo = true;
    liquidMat = mat(lv.liq || 0x203038, { emissive: lv.liqE || 0x040a10 });
    const lm = new THREE.InstancedMesh(pg.clone(), liquidMat, Math.max(1, nl)); lm.userData.ownGeo = true;
    const col = new THREE.Color();
    let fi = 0, wi = 0, li = 0;
    const wlist = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const t = m.t[y * W + x];
      if (t === T_FLOOR || t === T_LIQ || t === T_PROP) {
        dummy.position.set(x + 0.5, 0, y + 0.5); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        fm.setMatrixAt(fi, dummy.matrix);
        col.setHex(lv.floorAt(x, y)); fm.setColorAt(fi, col); fi++;
        if (t === T_LIQ) { dummy.position.y = 0.04; dummy.updateMatrix(); lm.setMatrixAt(li++, dummy.matrix); }
      } else if (isWallEdge(x, y)) {
        const w0 = lv.wallAt(x, y);
        const h = w0.h * (0.97 + Math.random() * 0.06);
        dummy.position.set(x + 0.5, 0, y + 0.5); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, h, 1); dummy.updateMatrix();
        wm.setMatrixAt(wi, dummy.matrix);
        col.setHex(w0.col).multiplyScalar(0.85 + Math.random() * 0.15); wm.setColorAt(wi, col);
        wlist.push({ x: x + 0.5, z: y + 0.5, h, low: false });
        wi++;
      }
    }
    levelGroup.add(fm, wm, lm);
    walls = { mesh: wm, list: wlist };
  }
  // 場所ごとの明るさ(屋敷=暗い / 中庭=月明かり / 研究所=蛍光灯)。少しずつ変える
  let ambT = null;
  function setAmbience(a) { ambT = { col: new THREE.Color(a.amb), i: a.ambI, dir: a.dir, bg: new THREE.Color(a.bg || 0), pl: a.pl }; }
  function updateAmbience(dt) {
    if (!ambT) return;
    const k = Math.min(1, dt * 2.5);
    amb.color.lerp(ambT.col, k); amb.intensity += (ambT.i - amb.intensity) * k;
    dirl.intensity += (ambT.dir - dirl.intensity) * k;
    scene.background.lerp(ambT.bg, k);
    if (ambT.pl != null) plight.intensity += (ambT.pl - plight.intensity) * k;
  }

  // 自分と画面の間にある壁を低くする
  function updateWalls(px, pz) {
    if (!walls) return;
    let changed = false;
    const list = walls.list;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const dx = w.x - px, dz = w.z - pz;
      const s = dx + dz, p = Math.abs(dx - dz);
      const low = s > 0.4 && s < 9 && p < 5.5;
      if (low !== w.low) {
        w.low = low;
        dummy.position.set(w.x, 0, w.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, low ? 0.25 : w.h, 1); dummy.updateMatrix();
        walls.mesh.setMatrixAt(i, dummy.matrix);
        changed = true;
      }
    }
    if (changed) walls.mesh.instanceMatrix.needsUpdate = true;
  }

  let camTX = 0, camTZ = 0;
  function setCamera(x, z) {
    camTX = x; camTZ = z;
    camera.position.set(x + CAM_OFF.x, CAM_OFF.y, z + CAM_OFF.z);
    camera.lookAt(x, 0, z);
    if (camera.near !== 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }

  }
  // 懐中電灯: プレイヤーの位置(x,z)から向き(dx,dz)へ
  function setFlashlight(x, z, dx, dz, on, flick) {
    spot.visible = !!on;
    spot.position.set(x - dx * 0.2, 1.5, z - dz * 0.2);
    spot.target.position.set(x + dx * 8, 0, z + dz * 8);
    spot.intensity = (on ? 2.6 : 0) * (flick == null ? 1 : flick);
    plight.position.set(x, 2.4, z);
  }
  let flashT = 0;
  function muzzleFlash(x, y, z, big) { flashL.position.set(x, y, z); flashL.intensity = big ? 4 : 2.5; flashT = 0.06; }
  function render(t, dt) {
    if (liquidMat) liquidMat.emissiveIntensity = 0.75 + Math.sin(t * 2) * 0.25;
    if (dt) updateAmbience(dt);
    if (flashT > 0) { flashT -= dt || 0.016; if (flashT <= 0) flashL.intensity = 0; }
    renderer.render(scene, camera);
  }
  function project(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    return { x: (tmpV.x + 1) / 2 * W, y: (1 - tmpV.y) / 2 * H, vis: tmpV.z < 1 };
  }
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function groundAt(mx, my, h) {
    const ndc = new THREE.Vector2(mx / W * 2 - 1, -(my / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const p = new THREE.Vector3();
    aimPlane.constant = -(h || 0);
    if (!raycaster.ray.intersectPlane(h ? aimPlane : groundPlane, p)) return null;
    return { x: p.x, z: p.z };
  }
  function ppu() { return H / viewH; }

  // 色(発光)をまとめて変える
  function setEm(g, hex) {
    const ms = g.userData.mats; if (!ms) return;
    if (g.userData._em === hex) return;
    g.userData._em = hex;
    for (const m of ms) if (m.emissive) m.emissive.setHex(hex);
  }
  function setOpacity(g, a) {
    g.traverse(c => { if (c.isMesh) { c.material.transparent = true; c.material.opacity = Math.min(c.material.opacity, a); } });
  }

  // ---- 動き ----
  // st: 'idle' | 'walk' | 'attack'(p=0..1) | 'cast' | 'spin' | 'dead'
  function animate(g, st, t, p) {
    const u = g.userData;
    if (u.kind === 'model') { animModel(u.rig, st, t, p); if (u.ring) u.ring.rotation.y = t; return; }
    const mv = st === 'walk' || st === 'run';
    const walk = mv ? Math.sin(t * (u.zombie ? 6 : st === 'run' ? 14 : 11)) : 0;
    if (u.kind === 'hum') {
      u.legs[0].rotation.x = walk * 0.6; u.legs[1].rotation.x = -walk * 0.6;
      u.body.position.y = mv ? Math.abs(walk) * 0.05 : Math.sin(t * 2) * 0.01;
      u.body.position.z = 0;
      if (u.heart) u.heart.scale.setScalar(0.2 + Math.abs(Math.sin(t * 5)) * 0.06);
        // 腕を前へ。攻撃は前へつかみかかる / 体を左右にゆらす
      if (u.zombie && st === 'eat') {
        // 死体をむさぼる: ひざをついて前かがみ、頭を上下に振り、両手で引きちぎる。p = しゃがみ具合(1 = しゃがむ、0 = 立つ)
        const k = p == null ? 1 : p, chew = u.chew !== false ? 1 : 0;
        u.body.position.y = -0.5 * k;
        u.legs[0].rotation.x = 1.3 * k; u.legs[1].rotation.x = 1.25 * k;
        u.body.rotation.x = u.baseRotX + 0.6 * k;
        u.body.rotation.z = 0;
        const tear = Math.sin(t * 6) * chew;
        u.armL.rotation.x = -1.35 * (1 - k) + (-0.5 + tear * 0.35) * k; u.armR.rotation.x = -1.35 * (1 - k) + (-0.5 - tear * 0.35) * k;
        u.armL.rotation.z = 0.12; u.swing.rotation.y = 0;
        u.head.rotation.x = (0.45 + Math.sin(t * 9) * 0.22 * chew) * k + (u.headLift || 0);
        u.head.rotation.z = u.headTilt != null ? u.headTilt : 0.15 * k;
        if (u.headPitch != null) u.head.rotation.x = u.headPitch;
        u.head.rotation.y = u.headTurn || 0;
      } else if (u.zombie) {
        // 腕を前へ。攻撃は前へつかみかかる / 体を左右にゆらす
        u.body.rotation.x = u.baseRotX;
        u.legs[0].rotation.x = walk * 0.6; u.legs[1].rotation.x = -walk * 0.6;
        u.head.rotation.x = 0; u.head.rotation.y = 0;

        // 腕を前へ。攻撃は前へつかみかかる / 体を左右にゆらす
        const k = st === 'attack' ? Math.sin(Math.min(1, p) * Math.PI) : 0;
        const sw = Math.sin(t * 2.1) * 0.12;
        u.armL.rotation.x = -1.35 + sw - k * 0.3; u.armR.rotation.x = -1.35 - sw - k * 0.3;
        u.armL.rotation.z = 0.12; u.swing.rotation.y = 0;
        u.body.rotation.z = Math.sin(t * 1.1) * 0.08;
        u.head.rotation.z = 0.3 + Math.sin(t * 1.5) * 0.08;
        u.body.position.z = k * 0.35;
      } else {
        u.armL.rotation.x = -walk * 0.5;
        if (st === 'aim' || st === 'reload') { u.armR.rotation.x = -Math.PI / 2 + (st === 'aim' ? (p || 0) * 0.3 : 0.5); u.armL.rotation.x = -1.2; u.swing.rotation.y = 0.2; u.wp.rotation.x = 0; }
        else if (st === 'knife') { const e = Math.min(1, p); u.armR.rotation.x = -1.4; u.swing.rotation.y = -1.3 + 2.6 * easeOut(e); }
        else { u.armR.rotation.x = walk * 0.4 - 0.3; u.wp.rotation.x = 0; u.swing.rotation.y = 0; }
      }
    } else if (u.kind === 'beast' || u.kind === 'bug') {
      const sp = u.kind === 'bug' ? 16 : 12;
      const w2 = st === 'walk' || st === 'run' ? Math.sin(t * sp * (st === 'run' ? 1.4 : 1)) : 0;
      u.legs.forEach((l, i) => { if (u.kind === 'bug') l.rotation.y = w2 * 0.4 * (i % 2 ? 1 : -1); else l.rotation.x = w2 * 0.7 * ((i === 0 || i === 3) ? 1 : -1); });
      if (u.head) u.head.rotation.x = st === 'attack' ? -Math.sin(p * Math.PI) * 0.7 : 0;
      u.body.position.z = st === 'attack' ? Math.sin(p * Math.PI) * 0.35 : 0;
    } else if (u.kind === 'fly') {
      const f = Math.sin(t * (st === 'walk' ? 18 : 10));
      u.wings[0].rotation.z = f * 0.7; u.wings[1].rotation.z = -f * 0.7;
      u.body.position.y = 1.3 + Math.sin(t * 3) * 0.12 - (st === 'attack' ? Math.sin(p * Math.PI) * 0.6 : 0);
      u.body.position.z = st === 'attack' ? Math.sin(p * Math.PI) * 0.5 : 0;
    } else if (u.kind === 'ghost') {
      u.body.position.y = 0.15 + Math.sin(t * 2.5) * 0.1;
      const a = st === 'attack' || st === 'cast' ? -Math.sin(p * Math.PI) * 2 : Math.sin(t * 3) * 0.2;
      u.arms[0].rotation.x = a; u.arms[1].rotation.x = a;
    } else if (u.kind === 'snake') {
      u.segs.forEach((s, i) => { s.position.x = Math.sin(t * 6 - i * 0.8) * 0.12 * (i > 0 ? 1 : 0.4); });
      u.body.position.z = st === 'attack' ? Math.sin(p * Math.PI) * 0.4 : 0;
      u.segs[0].position.y = 0.55 + (st === 'attack' ? Math.sin(p * Math.PI) * 0.3 : 0);
    }
    if (u.ring) u.ring.rotation.y = t;
  }
  function easeOut(x) { return 1 - (1 - x) * (1 - x); }

  // ---- 効果 ----
  function fxArc(x, z, ang, radius, col, width) {
    const geo = new THREE.RingGeometry(radius * 0.35, radius, 24, 1, -width / 2, width);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, basic(col || 0xffffff, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.userData.ownGeo = true;
    m.position.set(x, 0.9, z);
    // RingGeometry の角度0は +X。rotateX後、角度θは (cosθ, 0, -sinθ)。進行方向 ang(xz平面で atan2(dz,dx)) に向ける
    m.rotation.y = -ang;
    return addFx(m);
  }
  function fxRing(x, z, col, r, y) {
    const m = part(fxGroup, 'ring', basic(col, { transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), [r, 1, r], [x, y || 0.08, z]);
    return m;
  }
  function fxDisc(x, z, col, r, op) {
    return part(fxGroup, 'disc', basic(col, { transparent: true, opacity: op || 0.3, depthWrite: false }), [r, 1, r], [x, 0.06, z]);
  }
  function fxBall(col, s) {
    const g = new THREE.Group();
    part(g, 'sphere', basic(col), [s, s, s], [0, 0, 0]);
    part(g, 'sphere', basic(col, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }), [s * 2, s * 2, s * 2], [0, 0, 0]);
    return addFx(g);
  }
  function fxArrow(col) {
    const g = new THREE.Group();
    const a = part(g, 'box', basic(col), [0.05, 0.05, 0.7], [0, 0, 0]);
    return addFx(g);
  }
  function fxWave() {
    const geo = new THREE.RingGeometry(0.6, 1.1, 20, 1, -1.0, 2.0); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, basic(0xc0e8ff, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.userData.ownGeo = true;
    return addFx(m);
  }
  function fxSpark(col) { return part(fxGroup, 'box', basic(col), [0.08, 0.08, 0.08], [0, 0, 0]); }
  // 弾の軌跡(細い光の線)
  function fxTracer(x0, z0, x1, z1, col, y) {
    const len = Math.hypot(x1 - x0, z1 - z0) || 0.01;
    const m = part(fxGroup, 'box', basic(col || 0xffe0a0, { transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), [0.035, 0.035, len], [(x0 + x1) / 2, y || 1.2, (z0 + z1) / 2]);
    m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    return m;
  }
  // 床の血(残る。呼んだ側で数を管理する)
  function fxBlood(x, z, r) {
    const m = part(levelGroup, 'disc', basic(0x3a0404, { transparent: true, opacity: 0.75, depthWrite: false }), [r, 1, r * (0.8 + Math.random() * 0.6)], [x, 0.012 + Math.random() * 0.004, z]);
    m.rotation.y = Math.random() * Math.PI;
    return m;
  }
  // 照準のレーザー
  function setLaser(on, x0, z0, x1, z1, y) {
    if (!on) { laser.visible = dot.visible = false; return; }
    dot.visible = true;
    const len = Math.hypot(x1 - x0, z1 - z0) || 0.01;
    laser.visible = true;
    laser.scale.set(0.02, 0.02, len);
    laser.position.set((x0 + x1) / 2, y || 1.25, (z0 + z1) / 2);
    laser.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    dot.position.set(x1, y || 1.25, z1);
  }

  return {
    init, resize, zoom, buildLevel, clearLevel, addToLevel, removeObj, addFx, updateWalls, setCamera, render, project, groundAt, ppu,
    makeMonster, makePlayer, makeObject, animate, setEm, setOpacity, fxArc, fxRing, fxDisc, fxBall, fxArrow, fxWave, fxSpark,
    makeFairy, fxBoneSpear, buildEndingStage, removeEndingStage, setLights, moodPose, fxTracer, fxBlood, setLaser, setFlashlight, muzzleFlash, setAmbience, showWeapon, setView, getView, camLook,

    loadPlayerModel, get hasModel() { return !!PM; }, setPlayerLook,
    get info() { const i = renderer.info; return { geo: i.memory.geometries, tex: i.memory.textures, prog: (i.programs || []).length, calls: i.render.calls, tris: i.render.triangles, objs: levelGroup.children.length, fx: fxGroup.children.length }; },
    get camera() { return camera; },
  };
})();
