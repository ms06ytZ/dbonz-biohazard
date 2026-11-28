'use strict';
// ============================================================
//  描画(Three.js r128)。斜め見下ろしの正投影カメラ
//  ワールド座標: x = マップの x、z = マップの y、1マス = 1
// ============================================================
const R = (() => {
  let renderer, scene, camera, levelGroup, fxGroup, plight, amb, dirl;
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
    plight = new THREE.PointLight(0xffc080, 1.6, 14, 1);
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

  // 剣・斧・鎚(装備で切り替え)。+Z 方向に伸びる
  function makeWeapons(parent, ud) {
    const sw = new THREE.Group(); parent.add(sw);
    part(sw, 'box', mat(0x806040), [0.05, 0.05, 0.2], [0, 0, -0.05]);
    part(sw, 'box', mat(0x909090), [0.3, 0.05, 0.05], [0, 0, 0.07]);
    ud.blade = part(sw, 'box', mat(0xd8dde8, { emissive: 0x101418 }), [0.05, 0.12, 0.9], [0, 0, 0.55]);
    const ax = new THREE.Group(); parent.add(ax);
    part(ax, 'box', mat(0x6a4a2a), [0.06, 0.06, 0.85], [0, 0, 0.35]);
    part(ax, 'box', mat(0xb0b0b8), [0.04, 0.35, 0.25], [0, 0.12, 0.7]);
    const mc = new THREE.Group(); parent.add(mc);
    part(mc, 'box', mat(0x6a4a2a), [0.06, 0.06, 0.75], [0, 0, 0.3]);
    part(mc, 'sphere', mat(0x9090a0), [0.24, 0.24, 0.24], [0, 0, 0.72]);
    // ランス(長い円すい + 鍔)
    const ln = new THREE.Group(); parent.add(ln);
    part(ln, 'box', mat(0x6a4a2a), [0.05, 0.05, 0.45], [0, 0, -0.1]);
    const gd = part(ln, 'cone', mat(0xa0a8b8), [0.26, 0.22, 0.26], [0, 0, 0.18]); gd.rotation.x = -Math.PI / 2;
    const tip = part(ln, 'cone', mat(0xd8dde8, { emissive: 0x101418 }), [0.16, 1.7, 0.16], [0, 0, 1.12]); tip.rotation.x = Math.PI / 2;
    ud.lanceTip = tip;
    part(ln, 'box', mat(0xd03030), [0.02, 0.18, 0.22], [0.04, 0.08, 0.3]);   // 小旗
    // スコップ
    const sv = new THREE.Group(); parent.add(sv);
    part(sv, 'box', mat(0x8a6a3a), [0.05, 0.05, 0.85], [0, 0, 0.3]);
    part(sv, 'box', mat(0x303030), [0.16, 0.05, 0.05], [0, 0, -0.12]);
    part(sv, 'box', mat(0xb0b4bc, { emissive: 0x101010 }), [0.26, 0.03, 0.32], [0, 0, 0.86]);
    ud.weapons = { sword: sw, axe: ax, mace: mc, lance: ln, shovel: sv };
  }
  function makeShield(parent, pos) { return part(parent, 'box', mat(0x6a5030), [0.07, 0.55, 0.45], pos); }

  // ---- 読み込んだモデル(GLB・MMD系のボーン)。プレイヤーと、それを複製した鬼娘 ----
  let PM = null;          // プレイヤーのリグ
  let TEMPLATE = null;    // 複製のもと(手を加える前のシーン)
  let RIG = null;         // いま動かしているリグ(aim などが使う)
  let MODEL_H = null;     // 頂点から測った高さ(複製でも同じなので一度だけ測る)
  const AX = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _qh = new THREE.Quaternion();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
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
    sword: { ear: 0xf0a040, earIn: 0xffc0b0 },
    rider: { ear: 0x504848, earIn: 0xffb0b0, cloth: 0x6080d0, skirt: 0xa0c0ff },
    trap: { ear: 0x8a6a48, earIn: 0xffc0b0, cloth: 0x90a060, skirt: 0xe0d0a0 },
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
  // ライダー: ワンちゃん(ポチ)を holder の下に置き、体を持ち上げて座らせる
  function setMount(rig, on) {
    const ud = rig.holder.userData;
    if (on && !ud.mount) {
      const d = FAIRY.pochi;
      ud.mount = makePet(d, { saddle: 1 });
      ud.mount.scale.setScalar(1.65);
      ud.mount.position.set(0, 0, -0.08);
      rig.holder.add(ud.mount);
    }
    if (ud.mount) ud.mount.visible = !!on;
    rig.ride = !!on;
    rig.pivotY = rig.basePivotY + (on ? 0.12 : 0);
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
    setMount(PM, cls === 'rider');
  }
  // しもべ: いまは罠師の「チーズのおとり」だけ
  function makeMinion(kind, col) {
    const g = new THREE.Group();
    const ch = mat(0xffd040, { emissive: 0x302000 }), hole = mat(0xd8a820);
    // くさび形のチーズ(三角柱)
    const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 3);
    const c = part(g, geo, ch, [1, 1, 1], [0, 0.16, 0]); c.rotation.y = 0.3;
    for (const [x, z] of [[0.08, 0.12], [-0.12, -0.05], [0.15, -0.1]]) part(g, 'sphere', hole, [0.09, 0.09, 0.09], [x, 0.3, z]);
    part(g, 'ring', basic(0xffe080, { transparent: true, opacity: 0.45, depthWrite: false }), [0.6, 1, 0.6], [0, 0.03, 0]);
    g.userData = { kind: 'lure', mats: [ch, hole], baseEm: 0x302000 };
    return g;
  }
  // 落とし穴(fx に置く)
  function fxPit(x, z, r) {
    const g = new THREE.Group();
    part(g, 'disc', basic(0x050302), [r, 1, r], [0, 0.03, 0]);
    part(g, 'disc', basic(0x1a120a), [r * 1.18, 1, r * 1.18], [0, 0.02, 0]);
    const dirt = mat(0x6a4a2a);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3; part(g, 'sphere', dirt, [0.32 * Math.max(0.6, r), 0.16, 0.28], [Math.cos(a) * r * 1.25, 0.04, Math.sin(a) * r * 1.25]); }
    g.position.set(x, 0, z);
    return addFx(g);
  }
  function fxBone() {
    const g = new THREE.Group();
    part(g, 'cone', mat(0xf0e8d0, { emissive: 0x403828 }), [0.12, 0.9, 0.12], [0, 0, 0]).rotation.x = Math.PI / 2;
    part(g, 'sphere', basic(0xe8e0c8, { transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }), [0.3, 0.3, 0.6], [0, 0, 0]);
    return addFx(g);
  }
  // 爆竹・ネズミ花火
  function fxFirework(col) {
    const g = new THREE.Group();
    part(g, 'cyl', mat(col || 0xd02020, { emissive: 0x401010 }), [0.12, 0.3, 0.12], [0, 0, 0]).rotation.z = Math.PI / 2;
    part(g, 'sphere', basic(0xffd060, { transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), [0.35, 0.35, 0.35], [0.2, 0, 0]);
    return addFx(g);
  }
  // ---- タイトル画面: 職業ごとのモデル。ふだんは白黒、選んだ職業だけ色がついて回る ----
  let TITLE = null;
  // 材質に「彩度」を足す(uSat: 0=白黒、1=カラー)
  function desaturable(m, uni) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uSat = uni;
      sh.fragmentShader = 'uniform float uSat;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\n  float gLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));\n  gl_FragColor.rgb = mix(vec3(gLum) * 0.9, gl_FragColor.rgb, uSat);');
    };
    m.customProgramCacheKey = () => 'desat';
    m.needsUpdate = true;
  }
  const CLASS_WEAPON = { sword: 'sword', rider: 'lance', trap: 'shovel' };
  function makeTitleModel(cls) {
    const rig = makeRig(THREE.SkeletonUtils.clone(TEMPLATE), true);
    const ud = rig.holder.userData, B = rig.B;
    let skel0 = null;
    rig.scene.traverse(o => { if (o.isSkinnedMesh) { if (!skel0) skel0 = o.skeleton; else if (o.skeleton !== skel0) o.bind(skel0, o.bindMatrix); } });
    makeWeapons(ud.sock, ud);
    for (const k in ud.weapons) ud.weapons[k].visible = k === (CLASS_WEAPON[cls] || 'sword');
    if (cls !== 'trap') { ud.ssock = new THREE.Group(); (B['手首.L'] || rig.scene).add(ud.ssock); makeShield(ud.ssock, [0.06, 0, 0.02]); }
    addCatParts(rig);
    // 職業の色
    const look = PLAYER_LOOK[cls] || {};
    rig.scene.traverse(o => { if (o.isMesh && o.userData.tint && look[o.userData.tint] != null) o.material.color.setHex(look[o.userData.tint]); });
    setCatColor(rig, look);
    if (cls === 'rider') setMount(rig, true);
    const uni = { value: 0 };
    rig.holder.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => desaturable(m, uni)); });
    scene.add(rig.holder);
    return { cls, rig, uni, base: Math.PI / 4, ang: Math.PI / 4 };
  }
  function showTitleModels() {
    if (!TEMPLATE || TITLE) return;
    TITLE = { t: 0, focus: null, models: Object.keys(CLASSES).map(makeTitleModel), light: new THREE.DirectionalLight(0xfff0e0, 0.9) };
    TITLE.light.position.set(40, 30, 40);
    scene.add(TITLE.light);
  }
  function hideTitleModels() {
    if (!TITLE) return;
    for (const m of TITLE.models) { disposeTree(m.rig.holder); scene.remove(m.rig.holder); }
    scene.remove(TITLE.light);
    TITLE = null;
  }
  function titleFocus(cls) { if (TITLE) TITLE.focus = cls; }
  const _camDir = new THREE.Vector3();
  // 画面上の置き場所(横の割合)。広い画面: 剣士・罠師は左、ライダーは右 / 狭い画面: 上に3つ並べる
  const TITLE_POS = { sword: [0.1, 0.13], trap: [0.25, 0.5], rider: [0.83, 0.87] };
  function updateTitle(dt) {
    if (!TITLE) return;
    TITLE.t += dt;
    // タイトルの間はカメラを後ろへ下げる(正投影なので見え方は同じ。手前に出したモデルが切れないように)
    camera.position.set(camTX + CAM_OFF.x * 3, CAM_OFF.y * 3, camTZ + CAM_OFF.z * 3);
    camera.lookAt(camTX, 0, camTZ);
    camera.updateMatrixWorld();
    const narrow = W < 760;
    _camDir.copy(CAM_OFF).normalize();
    // 画面の縦に対するモデルの高さ(見下ろしているので、縦の長さは cos(仰角) 倍に見える)
    const elev = Math.atan2(CAM_OFF.y, Math.hypot(CAM_OFF.x, CAM_OFF.z));
    const scale = (narrow ? 0.16 : 0.42) * viewH / (1.75 * Math.cos(elev));
    TITLE.models.forEach((m, i) => {
      const tp = TITLE_POS[m.cls] || [0.5, 0.5];
      const fx = narrow ? tp[1] : tp[0], fy = narrow ? 0.3 : 0.93;
      const g = groundAt(W * fx, H * fy);
      const h = m.rig.holder;
      if (g) h.position.set(g.x + _camDir.x * 12, _camDir.y * 12, g.z + _camDir.z * 12);   // カメラ寄りに出して町にめり込まないように
      h.scale.setScalar(scale);
      const on = TITLE.focus === m.cls;
      m.uni.value += ((on ? 1 : 0) - m.uni.value) * Math.min(1, dt * 5);
      if (on) m.ang += dt * 1.8;
      else {   // 正面(カメラの方)へ戻る
        let df = m.base - m.ang;
        df = ((df + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        m.ang += df * Math.min(1, dt * 4);
      }
      h.rotation.y = m.ang;
      animModel(m.rig, 'idle', TITLE.t + i * 1.3, 0);
    });
  }
  function setupModel(scene) {
    PM = makeRig(scene, true);   // 材質を別にしておく(職業ごとに染めても鬼娘の元に影響しない)
    const ud = PM.holder.userData;
    ud.keep = true;
    makeWeapons(ud.sock, ud);
    ud.ssock = new THREE.Group(); (PM.B['手首.L'] || scene).add(ud.ssock);
    ud.shield = makeShield(ud.ssock, [0.06, 0, 0.02]);
    addCatParts(PM);
  }
  // 鬼娘: プレイヤーのモデルを複製し、肌を染めて角と金棒をつける
  // 見た目の指定(def.look)。variant だけの鬼娘はここから選ぶ
  const ONI_LOOK = {
    red: { skin: 0xf0d8d0, hair: 0x8a7a80, eye: 0xff3040, cloth: 0xa02030, skirt: 0x601020, horn: 'rat', hornCol: 0x9a8a90, weapon: 'club' },
    blue: { skin: 0xe0e0f0, hair: 0x6a6a80, eye: 0x60c0ff, cloth: 0x203080, skirt: 0x101840, horn: 'rat', hornCol: 0x7a7a90, weapon: 'club' },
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
    const head = B['頭'];
    if (head) {
      const hs = new THREE.Group(); head.add(hs);
      _q4.identity(); placeSocket(hs, head, _q4, 1);
      // ネズミの耳(丸くて薄い耳。内側は桃色)
      if (look.horn === 'rat') {
        const em = mat(look.hornCol || 0x9a8a90), im = mat(0xf0a0b0);
        for (const sx of [1, -1]) {
          part(hs, 'sphere', em, [0.17, 0.15, 0.04], [0.13 * sx, 0.24, -0.02]).rotation.z = -0.5 * sx;
          part(hs, 'sphere', im, [0.12, 0.1, 0.02], [0.13 * sx, 0.24, -0.002]).rotation.z = -0.5 * sx;
        }
      }
      // 角
      const hm = mat(look.hornCol || 0xf0e0b0, { emissive: shade(look.hornCol || 0xf0e0b0, 0.2) });
      for (const h of look.horn === 'rat' ? [] : HORNS[look.horn] || HORNS.oni) {
        const [x, y, z, w, l, rz, rx, flat] = h;
        for (const sx of x === 0 ? [1] : [1, -1]) {
          const c = part(hs, 'cone', hm, [w, l, flat ? w * flat : w], [x * sx, y, z]);
          c.rotation.z = rz * sx; c.rotation.x = rx;
        }
      }
      // 冠(波旬)
      if (look.crown) {
        const cm = mat(0xd0a020, { emissive: 0x403000 });
        part(hs, 'cyl', cm, [0.26, 0.06, 0.26], [0, 0.2, 0.0]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(hs, 'cone', cm, [0.04, 0.1, 0.04], [Math.cos(a) * 0.12, 0.27, Math.sin(a) * 0.12]); }
      }
      // 後光(黒い輪)
      if (look.halo) { const hr = part(hs, 'torus', basic(look.halo), [0.32, 0.32, 0.32], [0, 0.05, -0.22]); }
    }
    // ネズミのしっぽ(長くて細い、桃色)
    const hip = B['下半身'] || B['センター'];
    if (look.horn === 'rat' && hip) {
      const ts = new THREE.Group(); hip.add(ts); _q4.identity(); placeSocket(ts, hip, _q4, 1);
      const tm = mat(0xe0a0a8); let p = new THREE.Group(); p.position.set(0, -0.08, -0.12); ts.add(p);
      for (let i = 0; i < 4; i++) { const seg = new THREE.Group(); seg.position.set(0, i ? 0.17 : 0, 0); seg.rotation.x = i ? 0.4 : -2.75; p.add(seg); part(seg, 'cyl', tm, [0.03 - i * 0.005, 0.18, 0.03 - i * 0.005], [0, 0.085, 0]); p = seg; }
    }
    // 武器
    const wg = new THREE.Group(); ud.sock.add(wg);
    const wcol = look.wcol || 0x2a2a30;
    if (look.weapon === 'staff') {
      const s = part(wg, 'cyl', mat(0x4a3020), [0.05, 1.5, 0.05], [0, 0, 0.35]); s.rotation.x = Math.PI / 2;
      ud.orb = part(wg, 'sphere', basic(look.orb || def.proj || 0xffffff), [0.2, 0.2, 0.2], [0, 0, 1.12]);
    } else if (look.weapon === 'spear') {
      const s = part(wg, 'cyl', mat(0x3a2a1a), [0.045, 1.9, 0.045], [0, 0, 0.55]); s.rotation.x = Math.PI / 2;
      const t = part(wg, 'cone', mat(0xc8c8d0, { emissive: 0x202020 }), [0.09, 0.35, 0.03], [0, 0, 1.6]); t.rotation.x = Math.PI / 2;
    } else if (look.weapon === 'sword') {
      part(wg, 'box', mat(0x303030), [0.05, 0.05, 0.25], [0, 0, -0.05]);
      part(wg, 'box', mat(0xa02020, { emissive: 0x300000 }), [0.06, 0.16, 1.3], [0, 0, 0.72]);
    } else if (look.weapon !== 'none') {
      const cm = mat(wcol), sm = mat(0x8a8a90);
      const c = part(wg, 'cyl', cm, [0.07, 0.95, 0.07], [0, 0, 0.42]); c.rotation.x = Math.PI / 2;
      const c2 = part(wg, 'cyl', cm, [0.13, 0.5, 0.13], [0, 0, 0.7]); c2.rotation.x = Math.PI / 2;
      for (let i = 0; i < 12; i++) {
        const a = i / 4 * Math.PI * 2, z = 0.52 + Math.floor(i / 4) * 0.15;
        const sp = part(wg, 'cone', sm, [0.04, 0.09, 0.04], [Math.cos(a) * 0.075, Math.sin(a) * 0.075, z]);
        sp.rotation.z = a - Math.PI / 2;
      }
    }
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
    const PM = rig;   // 以下は PM(プレイヤー)と同じ書き方で、渡されたリグを動かす
    const B = rig.B, u = rig.holder.userData;
    for (const n in rig.base) B[n].quaternion.copy(rig.base[n]);
    const ride = !!rig.ride;
    const walk = st === 'walk' && !ride ? Math.sin(t * 9) : 0;
    PM.pivot.position.z = 0;
    if (ride) {
      // ワンちゃんにまたがる: ももを前と外へ、ひざを曲げる
      rotM(B['足.L'], AX.X, -1.15); rotM(B['足.R'], AX.X, -1.15);
      rotM(B['足.L'], AX.Z, 0.42); rotM(B['足.R'], AX.Z, -0.42);
      rotM(B['ひざ.L'], AX.X, 1.35); rotM(B['ひざ.R'], AX.X, 1.35);
      const run = u.run || st === 'walk';
      PM.pivot.position.y = PM.pivotY + (run ? Math.abs(Math.sin(t * 13)) * 0.06 : Math.sin(t * 2) * 0.006);
      animPet(u.mount, t, run ? 1.3 : 0);
    } else {
      // 脚(前へ出す = X軸まわりに負)
      rotM(B['足.L'], AX.X, -walk * 0.55); rotM(B['足.R'], AX.X, walk * 0.55);
      rotM(B['ひざ.L'], AX.X, Math.max(0, walk) * 0.8); rotM(B['ひざ.R'], AX.X, Math.max(0, -walk) * 0.8);
      PM.pivot.position.y = PM.pivotY + (st === 'walk' ? Math.abs(Math.sin(t * 9)) * 0.04 : Math.sin(t * 2) * 0.006);
    }
    if (u.tail) { u.tail.rotation.z = Math.sin(t * 2.6) * 0.35; u.tail.rotation.x = st === 'walk' ? 0.15 : 0; }
    rotM(B['上半身'], AX.X, st === 'walk' ? 0.08 : 0.02 + Math.sin(t * 2) * 0.015);
    // 左腕
    if (st === 'cast') { const k = Math.sin(Math.min(1, p) * Math.PI); aim(B['腕.L'], B['ひじ.L'], lerpV([0.3, -1, 0.06], [0.35, 0.8, 0.5], k)); }
    else rotM(B['腕.L'], AX.X, -walk * 0.45 - 0.1);
    // 右腕と剣
    let blade = null;
    if (st === 'attack' && u.wt === 'lance' && !u.sweep) {
      // ランス: 引いて → まっすぐ突く → 戻す(体ごと前へ)
      const k = p < 0.3 ? -p / 0.3 : p < 0.55 ? -1 + (p - 0.3) / 0.25 * 2 : 1 - (p - 0.55) / 0.45;
      const v = _v3.set(-0.12, -0.12, 1).clone();
      aim(B['腕.R'], B['ひじ.R'], v); aim(B['ひじ.R'], B['手首.R'], v);
      PM.pivot.position.z = k * 0.22;
      rotM(B['上半身'], AX.X, 0.12 * Math.max(0, k));
      blade = v;
    } else if (st === 'attack') {
      // 構え → 右から左へ薙ぐ → 戻す
      let phi, up = -0.05, k = 1;
      if (p < 0.15) { k = p / 0.15; phi = -1.5; }
      else if (p < 0.6) { const e = (p - 0.15) / 0.45; phi = -1.5 + 2.8 * (1 - (1 - e) * (1 - e)); }
      else { k = 1 - (p - 0.6) / 0.4; phi = 1.3; }
      const d = [Math.sin(phi), up, Math.cos(phi)];
      const v = lerpV([-0.15, -0.35, 1], d, k).clone();
      aim(B['腕.R'], B['ひじ.R'], v); aim(B['ひじ.R'], B['手首.R'], v);
      rotM(B['上半身'], AX.Y, phi * 0.3 * k);
      blade = v;
    } else if (st === 'cast') {
      const k = Math.sin(Math.min(1, p) * Math.PI);
      aim(B['腕.R'], B['ひじ.R'], lerpV([-0.3, -1, 0.06], [-0.35, 0.8, 0.5], k));
      aim(B['ひじ.R'], B['手首.R'], lerpV([-0.15, -0.6, 0.6], [-0.2, 1, 0.3], k));
      blade = _v3.set(0, 0.6, 1).clone();
    } else if (st === 'spin') {
      const v = _v3.set(-1, -0.1, 0.25).clone();
      aim(B['腕.R'], B['ひじ.R'], v); aim(B['ひじ.R'], B['手首.R'], v);
      blade = v;
    } else {
      rotM(B['腕.R'], AX.X, walk * 0.3);
      aim(B['ひじ.R'], B['手首.R'], _v3.set(-0.1, -0.45, 1));
      blade = _v3.set(0, -0.15, 1).clone();
    }
    if (B['手首.R']) { _q4.setFromUnitVectors(AX.Z, blade.normalize()); placeSocket(u.sock, B['手首.R'], _q4, rig.wsize); }
    if (B['手首.L'] && u.ssock) { _q4.setFromAxisAngle(AX.Y, 0.25); placeSocket(u.ssock, B['手首.L'], _q4, 0.75); }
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
    const legs = [], arms = [];
    for (const sx of [1, -1]) {
      const lp = pivot(body, [0.13 * sx, 0.8, 0]);
      part(lp, 'box', dark, [0.17 * thin, 0.8, 0.18], [0, -0.4, 0]);
      legs.push(lp);
    }
    const torso = part(body, 'box', cloth, [0.52 * thin, 0.62, 0.3], [0, 1.12, 0]);
    if (opt.belly) part(body, 'sphere', skin, [0.5, 0.45, 0.4], [0, 1.0, 0.1]);
    const head = pivot(body, opt.hunch ? [0, 1.52, 0.16] : [0, 1.62, 0]);
    if (opt.rat) {
      // ネズミの頭: とがった鼻先・桃色の鼻・丸い耳・出っ歯・長い尻尾
      const pink = mat(0xe8a0a8); mats.push(pink);
      part(head, 'sphere', skin, [0.38, 0.36, 0.42], [0, 0, 0]);
      const sn = part(head, 'cone', skin, [0.24, 0.3, 0.24], [0, -0.04, 0.27]); sn.rotation.x = Math.PI / 2;
      part(head, 'sphere', pink, [0.08, 0.07, 0.07], [0, -0.04, 0.42]);
      part(head, 'box', mat(0xfff8e0), [0.07, 0.07, 0.02], [0, -0.13, 0.33]);
      for (const sx of [1, -1]) {
        part(head, 'sphere', skin, [0.22, 0.22, 0.05], [0.16 * sx, 0.21, -0.03]).rotation.z = -0.4 * sx;
        part(head, 'sphere', pink, [0.15, 0.15, 0.03], [0.16 * sx, 0.21, -0.005]).rotation.z = -0.4 * sx;
        for (const k of [-1, 1]) { const w = part(head, 'box', basic(0x302820), [0.2, 0.008, 0.008], [0.12 * sx, -0.05 + k * 0.025, 0.32]); w.rotation.z = k * 0.15 * sx; }
        if (!opt.eyes) part(head, 'sphere', basic(0x100808), [0.06, 0.06, 0.05], [0.09 * sx, 0.05, 0.17]);
      }
      let tp = pivot(body, [0, 0.82, -0.17]);
      for (let i = 0; i < 5; i++) { const seg = pivot(tp, [0, i ? -0.22 : 0, 0]); seg.rotation.x = i ? -0.28 : 2.3; part(seg, 'cyl', pink, [0.05 - i * 0.007, 0.24, 0.05 - i * 0.007], [0, -0.11, 0]); tp = seg; }
    } else part(head, 'sphere', skin, [0.4, 0.42, 0.4], [0, 0, 0]);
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
    const ud = { kind: 'hum', body, legs, arms, armL, armR, swing, wp, head, mats, torso, weapons: {} };
    // 武器
    if (opt.sword) { part(wp, 'box', mat(0xa0a0a8, { emissive: 0x101010 }), [0.05, 0.1, 0.75], [0, 0, 0.42]); part(wp, 'box', mat(0x504030), [0.22, 0.04, 0.04], [0, 0, 0.05]); }
    if (opt.club) { const c = part(wp, 'cyl', mat(0x3a3a3a), [0.12, 0.12, 1.0], [0, 0, 0.45]); c.geometry = GEO.cyl; c.rotation.x = Math.PI / 2; c.scale.set(0.14, 1.0, 0.14); mats.push(c.material); }
    if (opt.spear) { const c = part(wp, 'cyl', mat(0x5a4a3a), [0.05, 1.8, 0.05], [0, 0, 0.6]); c.rotation.x = Math.PI / 2; const t = part(wp, 'cone', mat(0xc0c0c0), [0.1, 0.3, 0.1], [0, 0, 1.6]); t.rotation.x = Math.PI / 2; }
    if (opt.claw) for (const a of [armL, armR]) for (const k of [-1, 0, 1]) { const c = part(a, 'cone', mat(0xe0e0d0), [0.04, 0.22, 0.04], [k * 0.04, -0.68, 0.04]); c.rotation.x = Math.PI; }
    if (opt.staff) { const s = part(wp, 'cyl', mat(0x4a3020), [0.05, 1.6, 0.05], [0, 0.3, 0]); const orb = part(wp, 'sphere', basic(o.orb || 0xffffff), [0.16, 0.16, 0.16], [0, 1.12, 0]); ud.orb = orb; }
    if (opt.bow) { const b = part(armL, 'box', mat(0x6a4a2a), [0.05, 0.95, 0.05], [0, -0.62, 0.08]); }
    if (o.player) {
      makeWeapons(wp, ud);
      ud.shield = makeShield(armL, [0.1, -0.35, 0.05]);
      for (const sx of [1, -1]) { const e = part(head, 'cone', mat(0xf0a040), [0.12, 0.18, 0.06], [0.11 * sx, 0.27, 0]); e.rotation.z = -0.3 * sx; }
      const helm = part(head, 'sphere', mat(0x808890), [0.44, 0.3, 0.44], [0, 0.08, -0.01]);
      ud.helm = helm;
      const cape = part(body, 'box', mat(0x8a1a1a), [0.5, 0.9, 0.05], [0, 0.95, -0.2]);
      cape.rotation.x = 0.12;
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

  function makeMonster(def, tier) {
    const o = { col: def.col, opt: def.opt, orb: def.proj };
    if ((def.shape === 'hum' || def.shape === 'beast' || !def.shape) && !(def.opt && def.opt.norat)) o.opt = Object.assign({ rat: 1 }, def.opt || {});
    if (def.shape === 'hum' || !def.shape) o.cloth = def.opt && def.opt.cape ? shade(def.col, 0.5) : null;
    let g;
    switch (def.shape) {
      case 'beast': g = beast(o); break;
      case 'fly': g = flyer(o); break;
      case 'bug': g = bug(o); break;
      case 'ghost': g = ghost(o); break;
      case 'snake': g = snake(o); break;
      case 'model': g = makeOni(def) || humanoid(o); break;
      default: g = humanoid(o);
    }
    let sc = def.sz * (tier === 2 ? 1.15 : tier === 1 ? 1.08 : 1) * (def.boss ? 0.8 : 1);
    if (g.userData.kind === 'model') sc = (def.msz || def.sz) * (tier === 2 ? 1.12 : tier === 1 ? 1.06 : 1);
    g.scale.setScalar(sc);
    g.userData.baseEm = tier === 2 ? 0x2a1c00 : tier === 1 ? 0x0a1838 : 0x000000;
    if (tier === 2 || def.boss || def.mid) {
      const ring = part(g, 'ring', basic(def.boss ? 0xff2040 : def.mid ? 0xff8040 : 0xd0a040, { transparent: true, opacity: 0.7, depthWrite: false }), [0.75, 1, 0.75], [0, 0.03, 0]);
      g.userData.ring = ring;
    }
    if (def.boss) {
      const l = new THREE.PointLight(def.opt && def.opt.eyes || 0xff4040, 1.2, 8, 1);
      l.position.set(0, 2.5, 0); g.add(l);
    }
    setEm(g, g.userData.baseEm);
    return g;
  }
  function makePlayer() {
    if (PM) { const h = PM.holder; h.rotation.set(0, 0, 0); h.position.set(0, 0, 0); return h; }
    const g = humanoid({ col: 0x7a8aa0, skin: 0xe0b090, cloth: 0x5a6a80, opt: {}, player: true });
    return g;
  }
  function makeNpc(npc) {
    // 街角の猫たち(すわった大きめの猫。帽子・ひげなど)
    const g = makePet({ animal: 'cat', fur: npc.fur || 0xc0a080, spot: npc.spot, col: npc.hat || 0xc03030 }, { sit: 1 });
    g.scale.setScalar(1.7);
    const u = g.userData;
    if (npc.hat) { const hm = mat(npc.hat); part(u.head, 'cyl', hm, [0.3, 0.04, 0.3], [0, 0.15, 0]); part(u.head, 'cyl', hm, [0.18, 0.12, 0.18], [0, 0.21, 0]); }
    if (npc.id === 'heal') { part(u.head, 'cone', basic(0xf8f8f0), [0.12, 0.2, 0.06], [0, -0.17, 0.12]).rotation.x = Math.PI; part(u.head, 'torus', basic(0xffe080), [0.16, 0.16, 0.16], [0, 0.32, 0]).rotation.x = Math.PI / 2; }
    if (npc.id === 'gear') part(u.head, 'box', basic(0x101010), [0.1, 0.08, 0.02], [0.07, 0.04, 0.17]);   // 眼帯
    g.userData.baseEm = 0;
    return g;
  }

  // にゃんこ・ワンちゃん。def: { animal, fur, spot, spot2, stripes, ears, tailCurl, big, col(首輪) }
  // o.sit: すわる / o.saddle: くら(ライダーの相棒)
  function makePet(def, o) {
    o = o || {};
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
    const dog = def.animal === 'dog';
    const fur = mat(def.fur != null ? def.fur : 0xc09060), spot = mat(def.spot != null ? def.spot : shade(def.fur || 0xc09060, 0.7));
    const dark = mat(0x201818), pink = mat(0xf0a0a8), collar = mat(def.col || 0xff4040, { emissive: shade(def.col || 0xff4040, 0.25) });
    const mats = [fur, spot, collar];
    const big = def.big ? 1.25 : 1;
    // 胴
    const torso = part(body, 'sphere', fur, [0.36 * big, 0.34 * big, 0.62 * big], [0, 0.36 * big, 0]);
    if (o.sit) { torso.rotation.x = -0.7; torso.position.set(0, 0.42, -0.05); }
    part(body, 'sphere', spot, [0.26 * big, 0.2 * big, 0.4 * big], [0, 0.28 * big, 0.06]);   // おなか・ぶち
    if (def.spot2) part(body, 'sphere', mat(def.spot2), [0.2, 0.14, 0.24], [0.1, 0.48, -0.12]);
    if (def.stripes) for (let i = 0; i < 3; i++) part(body, 'box', spot, [0.38 * big, 0.04, 0.06], [0, 0.5 * big, -0.18 + i * 0.16]);
    // 頭
    const head = pivot(body, o.sit ? [0, 0.85, 0.12] : [0, 0.6 * big, 0.36 * big]);
    part(head, 'sphere', fur, [0.36 * big, 0.33 * big, 0.33 * big], [0, 0, 0]);
    if (dog) {
      part(head, 'box', spot, [0.16 * big, 0.13 * big, 0.2 * big], [0, -0.05 * big, 0.19 * big]);
      part(head, 'sphere', dark, [0.07, 0.06, 0.06], [0, -0.01 * big, 0.3 * big]);
      for (const sx of [1, -1]) {
        if (def.ears === 'down') { const e = part(head, 'box', spot, [0.08, 0.2, 0.12], [0.17 * sx * big, -0.03, 0]); e.rotation.z = 0.25 * sx; }
        else if (def.ears === 'half') { const e = part(head, 'cone', fur, [0.11, 0.14, 0.05], [0.11 * sx * big, 0.17 * big, 0]); e.rotation.z = -0.3 * sx; e.rotation.x = 0.6; }
        else { const e = part(head, 'cone', fur, [0.12, 0.17, 0.05], [0.1 * sx * big, 0.18 * big, -0.02]); e.rotation.z = -0.25 * sx; }
      }
    } else {
      part(head, 'sphere', spot, [0.14, 0.09, 0.08], [0, -0.06, 0.14]);
      part(head, 'sphere', pink, [0.04, 0.03, 0.03], [0, -0.03, 0.17]);
      for (const sx of [1, -1]) {
        const e = part(head, 'cone', fur, [0.12, 0.17, 0.05], [0.1 * sx, 0.17, 0]); e.rotation.z = -0.3 * sx;
        const ei = part(head, 'cone', pink, [0.07, 0.1, 0.02], [0.1 * sx, 0.165, 0.02]); ei.rotation.z = -0.3 * sx;
        for (const k of [-1, 1]) { const w = part(head, 'box', basic(0xf0f0f0), [0.18, 0.006, 0.006], [0.12 * sx, -0.06 + k * 0.02, 0.13]); w.rotation.z = k * 0.15 * sx; }
      }
    }
    for (const sx of [1, -1]) part(head, 'sphere', basic(dog ? 0x100808 : 0x40a030), [0.06, 0.07, 0.04], [0.08 * sx * big, 0.04, 0.15 * big]);
    // 首輪
    const cl = part(body, 'torus', collar, [0.16 * big, 0.16 * big, 0.2 * big], o.sit ? [0, 0.7, 0.08] : [0, 0.5 * big, 0.28 * big]); cl.rotation.x = Math.PI / 2 + (o.sit ? 0.2 : -0.4);
    // 脚
    const legs = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const lp = pivot(body, [0.13 * sx * big, 0.26 * big, (o.sit && sz < 0 ? 0.0 : 0.22 * sz) * big]);
      part(lp, 'box', sz > 0 || !o.sit ? fur : spot, [0.1 * big, 0.26 * big, 0.1 * big], [0, -0.13 * big, 0]);
      part(lp, 'sphere', spot, [0.12 * big, 0.06, 0.14 * big], [0, -0.25 * big, 0.02]);
      legs.push(lp);
    }
    // 尻尾
    const tail = pivot(body, o.sit ? [0, 0.12, -0.3] : [0, 0.45 * big, -0.32 * big]);
    if (dog && def.tailCurl) { const tr = part(tail, 'torus', fur, [0.1, 0.1, 0.16], [0, 0.1, 0]); tr.rotation.y = Math.PI / 2; }
    else if (dog) { const t = part(tail, 'cyl', fur, [0.06, 0.32, 0.06], [0, 0.0, -0.12]); t.rotation.x = -1.0; }
    else { const t = part(tail, 'cyl', fur, [0.05, 0.48, 0.05], [0, 0.2, -0.06]); t.rotation.x = o.sit ? -1.4 : -0.35; }
    // くら
    if (o.saddle) {
      part(body, 'box', mat(0xa02020), [0.46, 0.05, 0.38], [0, 0.53, -0.02]);
      part(body, 'box', mat(0x6a4020), [0.5, 0.04, 0.1], [0, 0.56, 0.16]);
    }
    g.userData = { kind: 'pet', body, head, legs, tail, mats, sit: !!o.sit, baseEm: 0 };
    return g;
  }
  // 動き。run: 0=止まる 1=歩く(大きいほど速く脚を動かす)
  function animPet(g, t, run) {
    if (!g) return;
    const u = g.userData;
    if (!u.sit) {
      const w = run ? Math.sin(t * 10 * run) : 0;
      u.legs.forEach((l, i) => l.rotation.x = w * 0.7 * ((i === 0 || i === 3) ? 1 : -1));
      u.body.position.y = run ? Math.abs(w) * 0.04 : 0;
    }
    u.tail.rotation.y = Math.sin(t * (run ? 9 : 4)) * 0.4;
    u.head.rotation.y = run ? 0 : Math.sin(t * 0.7) * 0.25;
  }

  // 地面の物
  function makeObject(o, theme) {
    const g = new THREE.Group();
    const mats = [];
    switch (o.kind) {
      case 'stairsDown': {
        part(g, 'box', basic(0x000000), [1.6, 0.04, 1.6], [0, 0.02, 0]);
        const r = part(g, 'ring', basic(0xff3010, { transparent: true, opacity: 0.8 }), [1.0, 1, 1.0], [0, 0.05, 0]);
        for (let i = 0; i < 3; i++) part(g, 'box', mat(0x403030), [1.4 - i * 0.35, 0.05, 0.25], [0, 0.05 - i * 0.01, 0.5 - i * 0.3]);
        g.userData.spin = r;
        break;
      }
      case 'stairsUp': {
        // 地上へのはしご
        const im = mat(0x8a8a90);
        part(g, 'box', im, [0.06, 2.4, 0.06], [-0.35, 1.2, -0.4]); part(g, 'box', im, [0.06, 2.4, 0.06], [0.35, 1.2, -0.4]);
        for (let i = 0; i < 7; i++) part(g, 'box', im, [0.7, 0.05, 0.05], [0, 0.25 + i * 0.32, -0.4]);
        part(g, 'disc', basic(0xfff0c0, { transparent: true, opacity: 0.25, depthWrite: false }), [0.8, 1, 0.8], [0, 0.03, -0.2]);
        break;
      }
      case 'waypoint': {
        // ねこの抜け道: 肉球マークのマンホール
        part(g, 'cyl', mat(0x505058), [1.8, 0.1, 1.8], [0, 0.05, 0]);
        const r = part(g, 'torus', basic(0x60a0ff), [0.75, 0.75, 0.75], [0, 0.12, 0]); r.rotation.x = Math.PI / 2;
        const pm = basic(0x80c0ff);
        part(g, 'sphere', pm, [0.4, 0.03, 0.34], [0, 0.11, 0.08]);
        for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; part(g, 'sphere', pm, [0.14, 0.03, 0.14], [Math.sin(a) * 0.36, 0.11, -Math.cos(a) * 0.3]); }
        g.userData.spin = r;
        break;
      }
      case 'portal': {
        const r = part(g, 'torus', basic(0x4080ff), [0.8, 1.1, 0.8], [0, 1.15, 0]);
        const d = part(g, new THREE.CircleGeometry(1, 32), basic(0x2050ff, { transparent: true, opacity: 0.55, side: THREE.DoubleSide }), [0.75, 1.05, 1], [0, 1.15, 0]);
        g.userData.pulse = d;
        break;
      }
      case 'chest': {
        const m1 = mat(0x6a4020), m2 = mat(0xc0a030);
        part(g, 'box', m1, [0.9, 0.45, 0.55], [0, 0.22, 0]);
        const lid = pivot(g, [0, 0.45, -0.27]);
        part(lid, 'box', m1, [0.92, 0.16, 0.57], [0, 0.08, 0.28]);
        part(lid, 'box', m2, [0.94, 0.05, 0.1], [0, 0.08, 0.5]);
        g.userData.lid = lid; mats.push(m1, m2);
        break;
      }
      case 'jar': {
        // ポリバケツ
        const m1 = mat(0x3a70b0);
        part(g, 'cyl', m1, [0.5, 0.6, 0.5], [0, 0.3, 0]);
        part(g, 'cyl', mat(0x2a5a90), [0.56, 0.06, 0.56], [0, 0.62, 0]);
        mats.push(m1);
        break;
      }
      case 'shrine': {
        const m1 = mat(0x7a2a1a), m2 = mat(0x3a2a20);
        part(g, 'box', m2, [1.0, 0.25, 1.0], [0, 0.12, 0]);
        part(g, 'box', m1, [0.7, 0.7, 0.7], [0, 0.6, 0]);
        const roof = part(g, 'cone4', m2, [1.4, 0.6, 1.4], [0, 1.25, 0]); roof.rotation.y = Math.PI / 4;
        const lamp = part(g, 'sphere', basic(o.used ? 0x303030 : 0xffd060), [0.2, 0.2, 0.2], [0, 0.65, 0.36]);
        g.userData.lamp = lamp; mats.push(m1, m2);
        break;
      }
      case 'gate': {
        // 下水道の入口: ふたの開いたマンホール
        part(g, 'cyl', mat(0x3a3a40), [2.2, 0.12, 2.2], [0, 0.06, 0]);
        part(g, 'disc', basic(0x000000), [0.85, 1, 0.85], [0, 0.13, 0]);
        const lid = part(g, 'cyl', mat(0x606068), [1.7, 0.08, 1.7], [1.3, 0.3, -0.4]); lid.rotation.z = 0.35;
        part(g, 'box', mat(0xe0c020), [0.06, 1.3, 0.06], [-1.2, 0.65, -0.8]);
        part(g, 'box', mat(0xe0c020), [0.9, 0.5, 0.05], [-1.2, 1.3, -0.8]);
        part(g, 'box', basic(0x202020), [0.5, 0.06, 0.06], [-1.2, 1.3, -0.77]);
        const d = part(g, 'disc', basic(0x80ff40, { transparent: true, opacity: 0.3, depthWrite: false }), [0.8, 1, 0.8], [0, 0.15, 0]);
        g.userData.pulse = d;
        break;
      }
      case 'gate_old': {
        const m1 = mat(0xa02010);
        part(g, 'cyl', m1, [0.3, 2.6, 0.3], [-1.1, 1.3, 0]);
        part(g, 'cyl', m1, [0.3, 2.6, 0.3], [1.1, 1.3, 0]);
        part(g, 'box', m1, [3.2, 0.2, 0.3], [0, 2.6, 0]);
        part(g, 'box', m1, [2.6, 0.15, 0.25], [0, 2.2, 0]);
        const d = part(g, new THREE.PlaneGeometry(2.0, 2.0), basic(0xff2000, { transparent: true, opacity: 0.35, side: THREE.DoubleSide }), [1, 1, 1], [0, 1.1, 0]);
        g.userData.pulse = d;
        break;
      }
      case 'cage': {
        const m1 = mat(0x3a3a40), m2 = mat(0x6a6a70);
        part(g, 'cyl', m1, [1.5, 0.12, 1.5], [0, 0.06, 0]);
        part(g, 'cyl', m1, [1.5, 0.1, 1.5], [0, 1.75, 0]);
        part(g, 'cone', m1, [1.2, 0.4, 1.2], [0, 2.0, 0]);
        const bars = [];
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * Math.PI * 2;
          bars.push(part(g, 'cyl', m2, [0.05, 1.7, 0.05], [Math.cos(a) * 0.7, 0.88, Math.sin(a) * 0.7]));
        }
        g.userData.bars = bars;
        if (o.fairy && !o.used) {
          const f = makePet(FAIRY[o.fairy]);
          f.position.y = 0.12; f.rotation.y = 0.8; g.add(f);
          g.userData.inner = f;
        } else bars.slice(0, 3).forEach(b => b.visible = false);
        mats.push(m1, m2);
        break;
      }
      case 'dokan': {
        // 空き地の土管(下に2本、上に1本)
        const cm = mat(0x9a9a92), im = mat(0x3a3a38);
        const pipe = (x, y) => {
          const c = part(g, 'cyl', cm, [0.95, 1.7, 0.95], [x, y, 0]); c.rotation.x = Math.PI / 2;
          const h = part(g, 'disc', im, [0.36, 1, 0.36], [x, y, 0.86]); h.rotation.x = Math.PI / 2 + Math.PI / 2; h.rotation.set(Math.PI / 2, 0, 0);
        };
        if (o.small) pipe(0, 0.48); else { pipe(-0.5, 0.48); pipe(0.5, 0.48); pipe(0, 1.28); }
        break;
      }
      case 'drums': {
        // ドラム缶
        const cols = [0x2a6a40, 0xa03020, 0x3a4a80, 0x806020];
        const pos = o.small ? [[0, 0]] : [[-1.2, -0.2], [-0.4, 0.2], [0.4, -0.2], [1.2, 0.15]];
        pos.forEach(([x, z], i) => {
          const dm = mat(cols[i % 4]);
          part(g, 'cyl', dm, [0.7, 1.0, 0.7], [x, 0.5, z]);
          for (const y of [0.3, 0.7]) part(g, 'cyl', mat(shade(cols[i % 4], 0.7)), [0.73, 0.05, 0.73], [x, y, z]);
        });
        if (!o.small) { const top = part(g, 'cyl', mat(0x606060), [0.7, 1.0, 0.7], [-0.8, 0.35, 0.75]); top.rotation.z = Math.PI / 2; part(g, 'box', mat(0x8a6a40), [1.4, 0.06, 0.7], [0.4, 1.03, 0]); }
        break;
      }
      case 'doghouse': {
        // 捨てられた犬小屋(屋根が傾いている)
        const wm = mat(0x8a5a30), rm = mat(0xa03020);
        part(g, 'box', wm, [2.0, 1.1, 1.6], [0, 0.55, -0.1]);
        const r1 = part(g, 'box', rm, [1.25, 0.08, 1.8], [-0.48, 1.35, -0.1]); r1.rotation.z = 0.75;
        const r2 = part(g, 'box', rm, [1.25, 0.08, 1.8], [0.48, 1.33, -0.1]); r2.rotation.z = -0.68;
        part(g, 'box', wm, [2.0, 0.6, 0.06], [0, 1.25, 0.68]);
        part(g, 'box', basic(0x100806), [0.7, 0.75, 0.04], [0, 0.42, 0.71]);
        part(g, 'box', mat(0xe0d0a0), [0.6, 0.18, 0.04], [0, 1.18, 0.72]);   // 名札
        part(g, 'cyl', mat(0xb0b0b8), [0.4, 0.1, 0.4], [0.8, 0.05, 0.9]);     // 空のお皿
        break;
      }
      case 'cardboard': {
        const bm = mat(0xc09a60);
        const n = o.small ? 1 : 2;
        for (let i = 0; i < n; i++) { const b = part(g, 'box', bm, [0.9, 0.6, 0.7], [(i - (n - 1) / 2) * 0.95, 0.3, 0]); b.rotation.y = (i - 0.5) * 0.2; }
        if (!o.small) part(g, 'box', mat(0x806040), [0.8, 0.04, 0.02], [0, 0.45, 0.36]);
        break;
      }
      case 'pole': {
        // 電柱
        part(g, 'cyl', mat(0x8a8a84), [0.28, 4.2, 0.28], [0, 2.1, 0]);
        part(g, 'box', mat(0x504a40), [1.2, 0.08, 0.08], [0, 3.6, 0]);
        part(g, 'box', mat(0xe0d040), [0.3, 0.6, 0.02], [0, 1.6, 0.15]);
        break;
      }
      case 'lamp': {
        // 街灯
        part(g, 'cyl', mat(0x404850), [0.1, 2.6, 0.1], [0, 1.3, 0]);
        part(g, 'box', mat(0x404850), [0.06, 0.06, 0.6], [0, 2.6, 0.25]);
        const f = part(g, 'sphere', basic(0xfff0b0), [0.3, 0.18, 0.3], [0, 2.5, 0.5]);
        part(g, 'disc', basic(0xfff0b0, { transparent: true, opacity: 0.12, depthWrite: false }), [1.6, 1, 1.6], [0, 0.02, 0.5]);
        break;
      }
      case 'trash': {
        const tm = mat(0x707880);
        part(g, 'cyl', tm, [0.55, 0.7, 0.55], [0, 0.35, 0]);
        part(g, 'cyl', mat(0x5a6068), [0.6, 0.06, 0.6], [0.05, 0.75, 0.05]).rotation.z = 0.2;
        part(g, 'sphere', mat(0x303030), [0.4, 0.3, 0.4], [0.5, 0.15, 0.2]);   // ゴミ袋
        break;
      }
      case 'cairn': {
        const m1 = mat(0x8a8a8a);
        for (let i = 0; i < 4; i++) part(g, 'sphere', m1, [0.35 - i * 0.06, 0.18, 0.3 - i * 0.05], [0, 0.08 + i * 0.15, 0]);
        break;
      }
      case 'torch': {
        part(g, 'cyl', mat(0x3a2a1a), [0.12, 1.4, 0.12], [0, 0.7, 0]);
        const f = part(g, 'cone', basic(0xffa020), [0.25, 0.45, 0.25], [0, 1.55, 0]);
        g.userData.flame = f;
        break;
      }
    }
    g.userData.mats = mats;
    return g;
  }

  // 地面に落ちた品物
  function makeDrop(kind, col) {
    const g = new THREE.Group();
    if (kind === 'gold') {
      for (let i = 0; i < 3; i++) part(g, 'cyl', mat(0xffd040, { emissive: 0x403000 }), [0.22, 0.05, 0.22], [(i - 1) * 0.12, 0.03 + i * 0.03, (i % 2) * 0.1]);
    } else if (kind === 'potion') {
      part(g, 'sphere', mat(col, { emissive: shade(col, 0.4) }), [0.25, 0.25, 0.25], [0, 0.15, 0]);
      part(g, 'cyl', mat(0x806040), [0.08, 0.1, 0.08], [0, 0.32, 0]);
    } else {
      const b = part(g, 'box', mat(col, { emissive: shade(col, 0.35) }), [0.45, 0.1, 0.25], [0, 0.06, 0]);
      b.rotation.y = Math.random() * Math.PI;
    }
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

  function buildLevel(lv) {
    clearLevel();
    const m = lv.map, th = lv.theme;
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
    liquidMat = mat(th.liq, { emissive: th.liqE });
    const lm = new THREE.InstancedMesh(pg.clone(), liquidMat, Math.max(1, nl)); lm.userData.ownGeo = true;
    const col = new THREE.Color(), fc = new THREE.Color(th.floor), wc = new THREE.Color(th.wall);
    let fi = 0, wi = 0, li = 0;
    const wlist = [];
    const WH = lv.kind === 'town' ? 1.2 : 1.9;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const t = m.t[y * W + x];
      if (t === T_FLOOR || t === T_LIQ || t === T_PROP) {
        dummy.position.set(x + 0.5, 0, y + 0.5); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        fm.setMatrixAt(fi, dummy.matrix);
        const k = 0.82 + Math.random() * 0.22 + (((x + y) & 1) ? 0.04 : 0);
        col.copy(fc).multiplyScalar(k); fm.setColorAt(fi, col); fi++;
        if (t === T_LIQ) { dummy.position.y = 0.04; dummy.updateMatrix(); lm.setMatrixAt(li++, dummy.matrix); }
      } else if (isWallEdge(x, y)) {
        const h = WH * (0.92 + Math.random() * 0.16);
        dummy.position.set(x + 0.5, 0, y + 0.5); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, h, 1); dummy.updateMatrix();
        wm.setMatrixAt(wi, dummy.matrix);
        col.copy(wc).multiplyScalar(0.75 + Math.random() * 0.3); wm.setColorAt(wi, col);
        wlist.push({ x: x + 0.5, z: y + 0.5, h, low: false });
        wi++;
      }
    }
    levelGroup.add(fm, wm, lm);
    walls = { mesh: wm, list: wlist };
    // 明かり
    amb.color.setHex(th.amb); amb.intensity = lv.kind === 'town' ? 1.15 : 1.0;
    dirl.intensity = lv.kind === 'town' ? 0.6 : 0.22;
    plight.color.setHex(th.light); plight.intensity = lv.kind === 'town' ? 0.8 : 1.8; plight.distance = lv.kind === 'town' ? 18 : 15;
    scene.background.setHex(lv.kind === 'town' ? 0x1a1828 : 0x000000);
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
    plight.position.set(x + 1.5, 5.5, z + 1.5);
  }
  function render(t) {
    if (liquidMat) liquidMat.emissiveIntensity = 0.75 + Math.sin(t * 2) * 0.25;
    renderer.render(scene, camera);
  }
  function project(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    return { x: (tmpV.x + 1) / 2 * W, y: (1 - tmpV.y) / 2 * H, vis: tmpV.z < 1 };
  }
  function groundAt(mx, my) {
    const ndc = new THREE.Vector2(mx / W * 2 - 1, -(my / H) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const p = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, p)) return null;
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
    if (u.kind === 'pet') { animPet(g, t, st === 'walk' ? 1 : 0); return; }
    if (u.kind === 'lure') return;
    const walk = st === 'walk' ? Math.sin(t * 11) : 0;
    if (u.kind === 'hum') {
      u.legs[0].rotation.x = walk * 0.6; u.legs[1].rotation.x = -walk * 0.6;
      u.armL.rotation.x = -walk * 0.5;
      u.body.position.y = st === 'walk' ? Math.abs(Math.sin(t * 11)) * 0.05 : Math.sin(t * 2) * 0.01;
      if (st === 'attack') {
        // 構え(0〜0.15) → 右から左へ薙ぐ(〜0.6) → 戻す
        if (p < 0.15) { const k = p / 0.15; u.armR.rotation.x = -1.4 * k; u.wp.rotation.x = Math.PI / 2 * k; u.swing.rotation.y = -1.4 * k; }
        else if (p < 0.6) { const e = (p - 0.15) / 0.45; u.armR.rotation.x = -1.4; u.wp.rotation.x = Math.PI / 2; u.swing.rotation.y = -1.4 + 2.7 * easeOut(e); }
        else { const k = 1 - (p - 0.6) / 0.4; u.armR.rotation.x = -1.4 * k; u.wp.rotation.x = Math.PI / 2 * k; u.swing.rotation.y = 1.3 * k; }
      } else if (st === 'cast') {
        u.armR.rotation.x = -2.4 * Math.sin(Math.min(1, p) * Math.PI);
        u.armL.rotation.x = -2.0 * Math.sin(Math.min(1, p) * Math.PI);
        u.wp.rotation.x = 0; u.swing.rotation.y = 0;
      } else if (st === 'spin') {
        u.armR.rotation.x = -Math.PI / 2; u.wp.rotation.x = Math.PI / 2; u.swing.rotation.y = -1.2;
      } else {
        u.armR.rotation.x = walk * 0.4; u.wp.rotation.x = 0; u.swing.rotation.y = 0;
      }
      if (u.orb) u.orb.scale.setScalar(0.16 + Math.sin(t * 6) * 0.03);
    } else if (u.kind === 'beast' || u.kind === 'bug') {
      const sp = u.kind === 'bug' ? 16 : 12;
      const w2 = st === 'walk' ? Math.sin(t * sp) : 0;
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

  return {
    init, resize, zoom, buildLevel, clearLevel, addToLevel, removeObj, addFx, updateWalls, setCamera, render, project, groundAt, ppu,
    makeMonster, makePlayer, makeNpc, makeObject, makePet, animPet, makeDrop, animate, setEm, setOpacity, fxArc, fxRing, fxDisc, fxBall, fxArrow, fxWave, fxSpark,
    loadPlayerModel, get hasModel() { return !!PM; }, setPlayerLook, makeMinion, fxBone, fxPit, fxFirework,
    showTitleModels, hideTitleModels, titleFocus, updateTitle,
    get info() { const i = renderer.info; return { geo: i.memory.geometries, tex: i.memory.textures, prog: (i.programs || []).length, calls: i.render.calls, tris: i.render.triangles, objs: levelGroup.children.length, fx: fxGroup.children.length }; },
    get camera() { return camera; },
  };
})();
