import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, box, ball, cyl, lathe, pill, ring, place } from './geo.js';
import { CollisionWorld } from '../core/Collision.js';
import * as T from './signs.js';
import { ISLANDS, furnishTea } from './TeaShop.js';

/** 依照實際店面照片的格局：一側卡座、一側長排桌，中間走道，後方櫃台與自助區，前方落地玻璃。 */
export const ROOM = { minX: -5.6, maxX: 5.6, minZ: -9.6, maxZ: 7.4, height: 3.5, cameraMaxZ: 7.05 };
export const TABLE_TOP = 0.78;
const ROWS = [-3.9, -1.3, 1.3, 3.9], PITCH = 2.6;
const BOOTH_X = 4.72, ROW_X = -4.3;

/** 每桌：中心、兩個座位（位置與朝向）、每個座位前面那口爐子的位置 */
export const TABLES = [
  ...ROWS.map(z => ({ kind: 'row', x: ROW_X, z, seats: [1, -1].map(s => ({ x: -5.2, z: z + s * 0.44, yaw: Math.PI / 2 })), hobs: [1, -1].map(s => [ROW_X + 0.28, z + s * 0.44]) })),
  ...ROWS.map(z => ({ kind: 'booth', x: BOOTH_X, z, seats: [1, -1].map(s => ({ x: 4.62, z: z + s * 0.9, yaw: s > 0 ? Math.PI : 0 })), hobs: [1, -1].map(s => [BOOTH_X - 0.4, z + s * 0.29]) })),
];

const HOTPOT = { wood: '#e8c895', woodD: '#c99f68', sage: '#bccba6', cream: '#ece2cc', taupe: '#a08d6e', taupeD: '#84745a', chair: '#e0d0ae', black: '#26252b', navy: '#1f2f5e', dark: '#1b1a20' };
const TEA = { ...HOTPOT, wood: '#e3bd8a', cream: '#f6ecdd', chair: '#f2a08a', dark: '#173f3a' };

/**
 * 建一間店。scene 是這間店專用的群組，stage 是真正的場景；兩間店共用外殼，家具各自不同。
 * 回傳的介面相同，遊戲其他部分不必知道現在是哪一間。
 */
export function buildRestaurant(scene, assets, branch, stage) {
  const tea = branch.vessel === 'cup', shop = branch;
  const C = tea ? TEA : HOTPOT;
  const R = ROOM, W = R.maxX - R.minX, D = R.maxZ - R.minZ, H = R.height, cz = (R.minZ + R.maxZ) / 2;
  const col = new CollisionWorld(R);
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66 });
  const S = new Batch(), N = new Batch(), G = new Batch(), Z = new Batch(), U = new Batch(); // 投影／不投影／發光／玻璃
  const woodList = [], propList = [], basics = [];

  const plane = (w, h, map, pos, ry = 0, { basic = false, transparent = false } = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map, transparent }) : new THREE.MeshStandardMaterial({ map, roughness: 0.8, transparent }));
    m.position.set(...pos); m.rotation.y = ry; m.receiveShadow = !basic;
    if (basic) basics.push(m.material);
    scene.add(m);
    return m;
  };
  /** 木紋面：1 公尺約一個貼圖單位，全部合併成一個 mesh */
  const wood = (w, h, pos, rot = [0, 0, 0]) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.8 + pos[2] * 0.37, uv.getY(i) * h * 0.8 + pos[0] * 0.21);
    woodList.push(place(g, pos, rot));
  };
  const prop = (w, h, u0, pos, rot) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * 0.5);
    propList.push(place(g, pos, rot));
  };

  // ── 地板 ──
  const ft = assets.textures.floor;
  if (ft) { ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(W / 2, D / 2); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ft || (tea ? T.terrazzoTexture([W / 3.2, D / 3.2]) : T.floorTexture([W / 2.6, D / 2.6])), roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = cz; floor.receiveShadow = true;
  scene.add(floor);
  S.add(box(2, 0.02, 1.2, 0.01), '#34343a', [0, 0.012, 6.45]);   // 門口黑色地墊
  S.add(box(1.9, 0.02, 0.9, 0.01), '#34343a', [2.4, 0.012, -7.6]);

  // ── 牆面與腰板 ──
  const WAINS = 1.16, uh = H - WAINS, uy = WAINS + uh / 2;
  const wt = assets.textures.wall;
  const sideMap = wt || T.wallTexture(D, 9, ...(tea ? ['#f7e7d3'] : [])), backMap = wt || T.wallTexture(W, 6, ...(tea ? ['#f7e7d3'] : []));
  const walls = [plane(D, uh, sideMap, [R.minX, uy, cz], Math.PI / 2), plane(D, uh, sideMap, [R.maxX, uy, cz], -Math.PI / 2), plane(W, uh, backMap, [0, uy, R.minZ], 0)];
  wood(D, WAINS, [R.maxX - 0.01, WAINS / 2, cz], [0, -Math.PI / 2, 0]);
  wood(D, WAINS, [R.minX + 0.01, WAINS / 2, cz], [0, Math.PI / 2, 0]);
  wood(W, WAINS, [0, WAINS / 2, R.minZ + 0.01]);
  for (const s of [1, -1]) N.add(box(0.07, 0.07, D, 0.015), C.woodD, [s * (R.maxX - 0.03), WAINS, cz]);
  N.add(box(W, 0.07, 0.07, 0.015), C.woodD, [0, WAINS, R.minZ + 0.03]);

  // ── 天花板：奶油色邊框＋嵌燈，中央黑色挑空 ──
  const in0 = 2.9, top = 4.35, wells = [[-5.1, 0.2], [1.2, 6.5]];
  const RG = new Batch(), RN = new Batch(); // 天花板自成一組，俯視對打時可以隱藏
  for (const s of [1, -1]) RG.add(new THREE.PlaneGeometry(R.maxX - in0, D), C.cream, [s * (in0 + R.maxX) / 2, H, cz], [Math.PI / 2, 0, 0]);
  for (const [a, b] of [[R.minZ, wells[0][0]], [wells[0][1], wells[1][0]], [wells[1][1], R.maxZ]]) RG.add(new THREE.PlaneGeometry(in0 * 2, b - a), C.cream, [0, H, (a + b) / 2], [Math.PI / 2, 0, 0]);
  for (const [a, b] of wells) {
    const m = (a + b) / 2, l = b - a, hh = top - H;
    for (const s of [1, -1]) { RG.add(new THREE.PlaneGeometry(l, 0.32), C.cream, [s * in0, H + 0.16, m], [0, -s * Math.PI / 2, 0]); RN.add(new THREE.PlaneGeometry(l, hh), C.dark, [s * (in0 + 0.01), H + hh / 2, m], [0, -s * Math.PI / 2, 0]); }
    RG.add(new THREE.PlaneGeometry(in0 * 2, 0.32), C.cream, [0, H + 0.16, a], [0, 0, 0]).add(new THREE.PlaneGeometry(in0 * 2, 0.32), C.cream, [0, H + 0.16, b], [0, Math.PI, 0]);
    RN.add(new THREE.PlaneGeometry(in0 * 2, hh), C.dark, [0, H + hh / 2, a - 0.01]).add(new THREE.PlaneGeometry(in0 * 2, hh), C.dark, [0, H + hh / 2, b + 0.01], [0, Math.PI, 0]);
    RN.add(new THREE.PlaneGeometry(in0 * 2, l), C.dark, [0, top, m], [Math.PI / 2, 0, 0]);
    RN.add(box(1.9, 0.26, 0.75, 0.04), '#3a3942', [0, top - 0.25, m]).add(box(1.6, 0.03, 0.1, 0), '#0e0e12', [0, top - 0.39, m + 0.22]);
    for (const x of [-2, 2]) { RN.add(cyl(0.07, 0.07, l, 10), '#2f2e37', [x, top - 0.2, m], [Math.PI / 2, 0, 0]); RG.add(box(0.07, 0.03, 1.5, 0), '#dfe9ff', [x * 0.72, top - 0.32, m]); }
  }
  const lamp = (x, z) => { RG.add(cyl(0.12, 0.12, 0.02, 22), '#fff6d8', [x, H - 0.012, z]); RN.add(ring(0.135, 0.018, 24), '#ffffff', [x, H - 0.01, z], [Math.PI / 2, 0, 0]); };
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) lamp(s * 4.55, R.minZ + (i + 0.5) * (D / 9));
  for (const x of [-2, 0, 2]) { lamp(x, -6.4); lamp(x, -8.4); }

  // ── 落地玻璃店面 ──
  const street = plane(W, H, T.storefrontTexture(tea ? '#17695f' : undefined), [0, H / 2, R.maxZ + 0.02], Math.PI, { basic: true });
  const fz = R.maxZ - 0.05;
  for (const x of [-5.55, -3.3, -1.15, 1.15, 3.3, 5.55]) N.add(box(0.11, H, 0.12, 0.01), C.black, [x, H / 2, fz]);
  for (const y of [0.06, 2.62, H - 0.05]) N.add(box(W, 0.12, 0.12, 0.01), C.black, [0, y, fz]);
  N.add(box(0.05, 0.6, 0.06, 0.02), C.black, [-0.85, 1.3, fz - 0.06]);
  N.add(box(2, 0.42, 0.34, 0.04), '#eceae4', [0, 3.02, fz - 0.18]);
  for (let i = 0; i < 5; i++) N.add(box(1.8, 0.018, 0.02, 0), '#9d9b96', [0, 2.9 + i * 0.05, fz - 0.36]);
  plane(0.9, 0.9, T.doorLogoTexture(shop, tea), [0, 1.85, fz - 0.02], Math.PI, { basic: true, transparent: true });

  // ── 後方：門簾通道 ──
  const dx = -0.75;
  N.add(new THREE.PlaneGeometry(1.5, 2.3), '#3a3230', [dx, 1.15, R.minZ + 0.07]);
  for (const s of [1, -1]) N.add(box(0.12, 2.42, 0.16, 0.01), C.wood, [dx + s * 0.8, 1.21, R.minZ + 0.08]);
  N.add(box(1.72, 0.12, 0.18, 0.01), C.wood, [dx, 2.4, R.minZ + 0.09]).add(cyl(0.02, 0.02, 1.7, 8), C.black, [dx, 2.3, R.minZ + 0.2], [0, 0, Math.PI / 2]);
  const noren = [0, 1].map(i => {
    const m = plane(0.74, 1.5, T.norenTexture(i, shop, tea ? ['#1f8073', '#12514a'] : undefined), [dx - 0.38 + i * 0.76, 2.3, R.minZ + 0.2]);
    m.geometry.translate(0, -0.75, 0); m.material.side = THREE.DoubleSide;
    return m;
  });
  // 洗手間與樓梯標誌
  S.origin = [dx + 1.75, 2.66, R.minZ + 0.06];
  N.origin = S.origin;
  N.add(box(1.3, 0.05, 0.04, 0), C.black, [0, -0.26, 0]);
  for (const s of [0, 1]) { N.add(ball(0.06, 12, 8), C.black, [-0.48 + s * 0.3, 0.17, 0], [0, 0, 0], [1, 1, 0.5]); N.add(s ? box(0.12, 0.2, 0.04, 0.02) : new THREE.ConeGeometry(0.12, 0.26, 12), C.black, [-0.48 + s * 0.3, -0.02, 0], [0, 0, 0], [1, 1, s ? 1 : 0.35]); for (const q of [-0.03, 0.03]) N.add(box(0.035, 0.16, 0.04, 0), C.black, [-0.48 + s * 0.3 + q, -0.18, 0]); }
  for (let i = 0; i < 4; i++) N.add(box(0.12, 0.1 * (i + 1), 0.04, 0), C.black, [0.12 + i * 0.12, -0.24 + 0.05 * (i + 1), 0]);
  S.origin = N.origin = [0, 0, 0];

  let tf = null;
  if (tea) tf = furnishTea({ S, N, G, Z, U, plane, col, R: { ...R, maxY: H }, fz, scene, assets, shop });
  else {
  // ── 右側卡座 ──
  const glassShape = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.72, 0); s.lineTo(1.72, 0.42); s.lineTo(0.22, 0.42); s.quadraticCurveTo(0, 0.42, 0, 0.2); return new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 8 }); };
  for (let i = 0; i <= ROWS.length; i++) {
    const z = ROWS[0] - PITCH / 2 + i * PITCH;
    S.add(box(1.76, 1.16, 0.12, 0.02), C.wood, [4.74, 0.58, z]).add(box(0.1, 1.2, 0.2, 0.02), C.wood, [3.86, 0.6, z]).add(box(1.8, 0.045, 0.2, 0.015), C.woodD, [4.72, 1.19, z]);
    Z.add(glassShape(), '#f2fbf4', [3.86, 1.21, z - 0.012]);
    for (const s of [1, -1]) {
      if ((i === 0 && s < 0) || (i === ROWS.length && s > 0)) continue;
      S.add(box(1.64, 0.62, 0.1, 0.04), C.taupe, [4.76, 0.82, z + s * 0.1]);
      S.add(box(1.7, 0.36, 0.5, 0.02), C.wood, [4.74, 0.18, z + s * 0.33]).add(box(1.68, 0.12, 0.52, 0.05), C.taupe, [4.74, 0.42, z + s * 0.35]);
    }
  }
  col.add(4.78, 0, 0.98, ROWS[3] + PITCH / 2 + 0.1, 1.1, true);

  // ── 左側長排靠牆沙發 ──
  const len = PITCH * 4 + 0.6;
  S.add(box(0.5, 0.36, len, 0.02), C.wood, [-5.32, 0.18, 0]).add(box(0.54, 0.12, len, 0.05), C.taupe, [-5.3, 0.42, 0]);
  for (let i = 0; i < 6; i++) S.add(box(0.12, 0.64, len / 6 - 0.02, 0.05), C.taupe, [-5.51, 0.83, -len / 2 + (i + 0.5) * (len / 6)]);
  col.add(-5.4, 0, 0.42, len / 2, 1);

  // ── 餐桌 ──
  const bowlGeo = () => lathe([[0.001, 0], [0.055, 0], [0.105, 0.075], [0.112, 0.085], [0.1, 0.085], [0.05, 0.015], [0.001, 0.015]], 20);
  for (const t of TABLES) {
    const booth = t.kind === 'booth', hx = booth ? 0.78 : 0.58, hz = booth ? 0.6 : 0.86, aisle = booth ? -1 : 1;
    const glb = assets.instance('table');
    if (glb) { glb.root.position.set(t.x, 0, t.z); scene.add(glb.root); }
    S.origin = [t.x, 0, t.z];
    const y = TABLE_TOP;
    if (!glb) {
      S.add(box(hx * 2, 0.1, hz * 2, 0.015), C.wood, [0, y - 0.052, 0]).add(box(hx * 2 - 0.14, 0.09, hz * 2 - 0.14, 0.01), C.woodD, [0, y - 0.14, 0]);
      S.add(box(0.34, 0.6, 0.42, 0.015), C.wood, [0, 0.35, 0]).add(box(hx * 1.35, 0.05, hz * 1.1, 0.02), C.wood, [0, 0.055, 0]).add(box(hx * 1.39, 0.03, hz * 1.14, 0.01), C.black, [0, 0.02, 0]);
      S.add(box(0.015, 0.05, 0.2, 0.005), C.black, [aisle * (hx - 0.065), y - 0.14, 0.2]);
      wood(hx * 2 - 0.02, hz * 2 - 0.02, [t.x, y + 0.001, t.z], [-Math.PI / 2, 0, 0]);
      // 四口電磁爐與金色弧線
      for (const a of [1, -1]) for (const b of [1, -1]) {
        const px = a * (booth ? 0.4 : 0.28), pz = b * (booth ? 0.29 : 0.44);
        S.add(box(0.42, 0.008, 0.4, 0), '#19181c', [px, y + 0.004, pz]);
        for (const q of [0.35, 3.5]) S.add(new THREE.TorusGeometry(0.15, 0.0045, 4, 22, 2.3), '#d6a94a', [px, y + 0.009, pz], [Math.PI / 2, 0, q]);
      }
    }
    // 碗、醬料碟＋鐵筷、筷筒、菜單、立牌
    const k = booth ? [0.03, 0.02] : [-0.03, 0.02];
    for (let i = 0; i < 4; i++) S.add(bowlGeo(), i % 2 ? '#ffffff' : '#f4ede0', [k[0], y + i * 0.028, k[1]]);
    const back = booth ? [0.66, 0] : [-0.1, 0.78], w = booth ? [0.05, 0.42] : [-0.02, -0.26];
    S.add(cyl(0.06, 0.045, 0.05, 16), '#222126', [w[0] - 0.05, y + 0.025, w[1] * 0.6]);
    for (let i = 0; i < 4; i++) S.add(cyl(0.005, 0.005, 0.24, 6), '#d4dade', [w[0] - 0.05, y + 0.056, w[1] * 0.6 + (i - 1.5) * 0.013], [0, 0.2, Math.PI / 2]);
    S.add(cyl(0.055, 0.045, 0.11, 16), '#4a4b55', [back[0] - 0.02, y + 0.055, back[1] + (booth ? 0.16 : -0.02)]);
    prop(0.2, 0.27, 0, booth ? [t.x + 0.34, y + 0.013, t.z - 0.02] : [t.x + 0.3, y + 0.013, t.z], [-Math.PI / 2, 0, booth ? 1.4 : 1.75]);
    prop(0.17, 0.24, 0.5, booth ? [t.x + 0.68, y + 0.14, t.z - 0.1] : [t.x - 0.3, y + 0.14, t.z - 0.02], [0, aisle * Math.PI / 2, 0]);
    S.add(box(0.012, 0.24, 0.17, 0), '#f7f0e2', [(booth ? 0.69 : -0.31), y + 0.14, booth ? -0.1 : -0.02]);
    // 走道側椅子
    if (booth) {
      S.add(box(0.4, 0.09, 0.4, 0.035), C.taupe, [-0.72, 0.45, 0]);
      for (const a of [1, -1]) for (const b of [1, -1]) S.add(box(0.03, 0.42, 0.03, 0), C.black, [-0.72 + a * 0.17, 0.21, b * 0.17]);
    } else for (const s of [1, -1]) {
      const chair = assets.instance('chair');
      if (chair) { chair.root.position.set(t.x + 0.72, 0, t.z + s * 0.44); chair.root.rotation.y -= Math.PI / 2; scene.add(chair.root); continue; }
      U.origin = S.origin; U.add(box(0.46, 0.1, 0.46, 0.04), '#ffffff', [0.7, 0.44, s * 0.44]).add(box(0.09, 0.6, 0.45, 0.04), '#ffffff', [0.94, 0.72, s * 0.44], [0, 0, -0.09]);
      for (const a of [1, -1]) for (const b of [1, -1]) S.add(box(0.032, 0.4, 0.032, 0), C.black, [0.72 + a * 0.19, 0.2, s * 0.44 + b * 0.18]);
    }
    S.origin = [0, 0, 0];
    if (!booth) col.add(t.x + 0.2, t.z, 0.86, 0.88, 1);
  }
  // 長排桌上的藏青立牌
  const bz = 0.56;
  for (const x of [-4.8, -3.8]) S.add(box(0.03, 0.5, 0.03, 0), C.black, [x, TABLE_TOP + 0.25, bz]).add(box(0.1, 0.015, 0.14, 0), C.black, [x, TABLE_TOP + 0.01, bz]);
  S.add(box(1.04, 0.28, 0.03, 0.005), C.black, [-4.3, TABLE_TOP + 0.4, bz]);
  const bt = T.boardTexture();
  plane(1, 0.25, bt, [-4.3, TABLE_TOP + 0.4, bz + 0.018]); plane(1, 0.25, bt, [-4.3, TABLE_TOP + 0.4, bz - 0.018], Math.PI);

  // ── 掛畫 ──
  const art = i => assets.textures['photo' + (i + 1)] || T.posterTexture(i);
  [[1, -3.9, 0], [1, -0.2, 1], [1, 3.6, 2], [-1, -3.9, 3], [-1, -0.2, 4], [-1, 3.6, 5]].forEach(([s, z, i]) => {
    N.add(box(0.06, 1.46, 0.94, 0.01), '#2a2526', [s * (R.maxX - 0.03), 2.2, z]);
    plane(0.9, 1.42, art(i), [s * (R.maxX - 0.063), 2.2, z], -s * Math.PI / 2);
  });

  // ── 後方：櫃台 ──
  const tile = plane(3.6, H, T.tileTexture(), [-3.8, H / 2, R.minZ + 0.06]);
  tile.material.roughness = 0.4;
  S.add(box(3, 1.02, 0.6, 0.02), C.wood, [-4.1, 0.51, -7.1]).add(box(3.1, 0.07, 0.76, 0.02), '#5b4a42', [-4.1, 1.05, -7.1]);
  wood(2.98, 0.98, [-4.1, 0.51, -6.795]);
  S.add(box(0.5, 0.36, 0.04, 0.015), C.black, [-3.2, 1.36, -7.05], [-0.2, Math.PI, 0]).add(box(0.16, 0.14, 0.12, 0.01), C.black, [-3.2, 1.14, -7.08]);
  G.add(box(0.44, 0.3, 0.01, 0), '#e8f3ff', [-3.2, 1.36, -7.08], [-0.2, Math.PI, 0]);
  for (let i = 0; i < 4; i++) S.add(cyl(0.05, 0.04, 0.1, 14), ['#ffffff', '#e2574c', '#ffffff', '#f0a13c'][i], [-5.1 + i * 0.2, 1.13, -7.05]);
  S.add(cyl(0.1, 0.11, 0.3, 18), '#d4dade', [-4.05, 1.24, -7.1]).add(cyl(0.07, 0.1, 0.06, 18), C.black, [-4.05, 1.42, -7.1]);
  S.add(box(3, 0.9, 0.5, 0.02), C.woodD, [-4.1, 0.45, -9.3]);
  for (let i = 0; i < 6; i++) S.add(lathe([[0.001, 0], [0.16, 0], [0.18, 0.02], [0.18, 0.22], [0.15, 0.22], [0.001, 0.18]], 20), i % 2 ? '#d4dade' : '#c3cbd0', [-5.2 + i * 0.44, 0.9, -9.3]);
  N.add(box(2.7, 0.05, 0.3, 0.01), C.woodD, [-4.1, 1.9, -9.38]);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 1 + (i % 3); j++) N.add(bowlGeo(), '#ffffff', [-5.25 + i * 0.29, 1.93 + j * 0.03, -9.38]);
  col.add(-4.1, -8.2, 1.6, 1.5, 1.1);

  // ── 後方：自助區 ──
  S.add(box(2.5, 0.86, 0.62, 0.02), C.wood, [2.2, 0.43, -9.25]).add(box(2.6, 0.05, 0.7, 0.01), C.black, [2.2, 0.89, -9.24]);
  wood(2.48, 0.82, [2.2, 0.43, -8.935]);
  for (const x of [1.55, 2.2, 2.85]) S.add(box(0.56, 0.5, 0.02, 0), '#463a35', [x, 0.46, -8.925]);
  for (let i = 0; i < 8; i++) S.add(bowlGeo(), '#ffffff', [1.4 + (i % 4) * 0.5, 0.3 + (i > 3 ? 0.07 : 0), -8.86]);
  S.add(cyl(0.24, 0.25, 0.34, 26), '#c9d0d4', [1.3, 1.08, -9.25]).add(ball(0.245, 22, 10), '#2e2d33', [1.3, 1.25, -9.25], [0, 0, 0], [1, 0.42, 1]).add(pill(0.02, 0.12), '#c9d0d4', [1.3, 1.37, -9.25], [0, 0, 1.57]);
  S.add(cyl(0.2, 0.17, 0.18, 24), '#e8641f', [1.95, 1.0, -9.22]).add(ball(0.2, 20, 8), '#e8641f', [1.95, 1.09, -9.22], [0, 0, 0], [1, 0.3, 1]).add(ball(0.03, 10, 8), C.black, [1.95, 1.16, -9.22]);
  for (let i = 0; i < 4; i++) S.add(cyl(0.05, 0.055, 0.26, 14), '#2e2d33', [2.5 + i * 0.16, 1.05, -9.3]).add(cyl(0.012, 0.012, 0.1, 8), '#c9d0d4', [2.5 + i * 0.16, 1.22, -9.25], [1.3, 0, 0]);
  plane(0.9, 0.34, T.tagTexture('自助區', '加麵加湯請自便'), [2.1, 1.86, R.minZ + 0.02]);
  col.add(2.2, -9.25, 1.3, 0.4, 1.3);

  // 生鮮冷藏櫃：斜面玻璃與各式配料
  const fx = 4.72, fzc = -7.35, fl = 3.1;
  S.add(box(1.5, 0.62, fl, 0.03), C.wood, [fx, 0.42, fzc]).add(box(1.4, 0.1, fl - 0.1, 0), C.black, [fx, 0.06, fzc]);
  S.add(box(0.02, 0.34, 1.5, 0), '#6d5136', [fx - 0.755, 0.45, fzc]).add(box(0.02, 0.3, 0.45, 0), '#3b3a40', [fx - 0.757, 0.45, fzc + 1.15]);
  const tilt = 0.2;
  S.add(box(1.46, 0.05, fl - 0.04, 0), '#e6e0d2', [fx, 0.83, fzc], [0, 0, tilt]);
  for (const s of [1, -1]) S.add(box(1.5, 0.3, 0.05, 0.01), C.wood, [fx, 0.9, fzc + s * (fl / 2 - 0.03)], [0, 0, tilt]);
  S.add(box(0.08, 0.5, fl, 0.01), C.wood, [fx + 0.74, 1.02, fzc]);
  const FOOD = ['#f6f0dc', '#ffcf4a', '#7bb04a', '#f08a5a', '#ffffff', '#c98d5a', '#5f9c4e', '#e2574c', '#ffe6a8', '#a9d06e', '#4a5a3c', '#f4b8a8'];
  for (let i = 0; i < 12; i++) {
    const r = i % 3, c = (i / 3) | 0, lx = -0.46 + r * 0.46, z = fzc - 1.12 + c * 0.75, y = 0.87 + lx * tilt;
    S.add(box(0.4, 0.09, 0.64, 0.02), '#d9b98a', [fx + lx, y + 0.02, z], [0, 0, tilt]);
    for (let j = 0; j < 7; j++) S.add(ball(0.075, 8, 6), FOOD[i], [fx + lx + Math.sin(j * 2.3) * 0.1, y + 0.08, z + (j - 3) * 0.075], [j, j * 2, 0], [1, 0.55 + (j % 3) * 0.15, 0.9]);
  }
  Z.add(box(1.44, 0.015, fl - 0.06, 0), '#e8fbff', [fx, 1.04, fzc], [0, 0, tilt]);
  col.add(fx + 0.05, fzc, 0.86, fl / 2, 1.1);

  }

  // ── 合併輸出 ──
  const solid = S.mesh(matte), shell = N.mesh(matte, { cast: false });
  const lamps = G.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { cast: false, receive: false });
  if (!Z.list.length) Z.add(box(0.01, 0.01, 0.01, 0), '#ffffff', [0, -5, 0]);
  const glass = Z.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.35, depthWrite: false }), { cast: false, receive: false });
  glass.renderOrder = 3;
  const roof = [RG.mesh(lamps.material, { cast: false, receive: false }), RN.mesh(matte, { cast: false })];
  scene.add(...roof);
  // 座椅布面自成一組，裝潢時只換顏色
  if (!U.list.length) U.add(box(0.01, 0.01, 0.01, 0), '#ffffff', [0, -5, 0]);
  const seats = U.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, color: C.chair }));
  scene.add(seats);
  // 可加裝的燈飾
  const LB = new Batch(), CB = new Batch();
  for (const x of [-4.35, 4.35]) for (const z of [-5.2, -2.6, 0, 2.6, 5.2]) {
    LB.add(ball(0.2, 18, 12), '#ff4a33', [x, 3.02, z], [0, 0, 0], [1, 0.85, 1]).add(cyl(0.09, 0.09, 0.05, 14), '#ffc531', [x, 3.2, z]).add(cyl(0.09, 0.09, 0.05, 14), '#ffc531', [x, 2.85, z]).add(cyl(0.025, 0.04, 0.16, 8), '#ffc531', [x, 2.75, z]).add(cyl(0.008, 0.008, 0.28, 5), '#3a2420', [x, 3.36, z]);
    CB.add(cyl(0.02, 0.02, 0.22, 6), '#d6a94a', [x, 3.39, z]).add(ring(0.24, 0.02, 24), '#ffd98a', [x, 3.22, z], [Math.PI / 2, 0, 0]).add(ring(0.14, 0.016, 20), '#ffd98a', [x, 3.08, z], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 10; i++) { const a = i * 0.628; CB.add(ball(0.035, 8, 6), i % 2 ? '#e8f8ff' : '#bfe6ff', [x + Math.sin(a) * 0.24, 3.13, z + Math.cos(a) * 0.24], [0, 0, 0], [0.8, 1.7, 0.8]); if (i % 2) CB.add(ball(0.03, 8, 6), '#ffffff', [x + Math.sin(a) * 0.14, 3.0, z + Math.cos(a) * 0.14], [0, 0, 0], [0.8, 1.8, 0.8]); }
  }
  const lanterns = LB.mesh(lamps.material, { cast: false, receive: false }), crystal = CB.mesh(lamps.material, { cast: false, receive: false });
  lanterns.visible = crystal.visible = false;
  scene.add(lanterns, crystal);
  const woodFloor = floor.material.map, cache = {};
  const decorMap = (k, make) => (cache[k] ??= make());
  let lightKind = 'down';
  const woodMap = T.woodTexture(); woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  const woodMesh = new THREE.Mesh(mergeGeometries(woodList), new THREE.MeshStandardMaterial({ map: woodMap, roughness: 0.55, color: tea ? '#cfe6da' : '#ffffff' }));
  const propMesh = !propList.length ? new THREE.Object3D() : new THREE.Mesh(mergeGeometries(propList), new THREE.MeshStandardMaterial({ map: T.tabletopTexture(), roughness: 0.5 }));
  woodMesh.receiveShadow = propMesh.receiveShadow = true;
  [...woodList, ...propList].forEach(g => g.dispose());
  for (const m of [floor, solid, shell, lamps, glass, woodMesh, propMesh]) { scene.add(m); m.matrixAutoUpdate = false; m.updateMatrix(); }

  // 上班時才有、對打時收起的東西：換口味台的小櫃子、飲料店中央島
  const solidBoxes = [...col.boxes];
  let shiftBoxes = [];
  if (tf) { const I = new Batch(); for (const p of tf.parts) I.add(...p); tf.isle.add(I.mesh(matte)); }

  // ── 燈光 ──
  const hemi = new THREE.HemisphereLight('#fffaf0', '#d9b79c', 2.0);
  const spot = new THREE.PointLight('#ffd9a0', 0, 7, 1.4); // 停電時店員的手電筒、魔王登場的紅光
  scene.add(hemi, spot);
  const sun = new THREE.DirectionalLight('#fff0cf', 2.1);
  sun.position.set(3.2, 13, 6.5); sun.target.position.set(0, 0, cz);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 10.5; sc.bottom = -10.5; sc.near = 1; sc.far = 28;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.022; sun.shadow.radius = 4;
  sun.castShadow = true;
  scene.add(sun, sun.target);

  const sky = { k: 1, sun: new THREE.Color('#fff0cf'), glass: new THREE.Color('#ffffff'), si: 2.1, hi: 2 }, goal = { sun: sky.sun.clone(), glass: sky.glass.clone(), si: 2.1, hi: 2 };
  const relight = () => {
    const k = sky.k;
    sun.color.copy(sky.sun); sun.intensity = sky.si * (0.06 + 0.94 * k); hemi.intensity = sky.hi * (0.13 + 0.87 * k); stage.environmentIntensity = 0.32 * (0.15 + 0.85 * k);
    lamps.material.color.setScalar(0.1 + 0.9 * k);
    for (const b of basics) b.color.setScalar(0.22 + 0.78 * k);
    street.material.color.copy(sky.glass).multiplyScalar(0.22 + 0.78 * k);
  };
  return {
    collision: col, sun, spot, root: scene,
    /** 上班用的障礙；on 為 false 時（對打）清空中間場地 */
    setShift(on, boxes = null) {
      if (boxes) { col.boxes = [...solidBoxes]; for (const b of boxes) col.add(...b); if (tf) for (const [x, z, hx, hz] of ISLANDS) col.add(x, z, hx, hz, 0.8); shiftBoxes = col.boxes.slice(solidBoxes.length); }
      col.boxes = on ? [...solidBoxes, ...shiftBoxes] : [...solidBoxes];
      if (tf) tf.isle.visible = on;
    },
    /** 這個位置是不是被中央島擋住（水漬不會生在那裡） */
    blocked(x, z) { return !!tf && ISLANDS.some(([a, b, hx, hz]) => Math.abs(x - a) < hx + 0.75 && Math.abs(z - b) < hz + 0.75); },
    /** 換時段：窗外與陽光會慢慢變化；now 為 true 時立刻套用 */
    sky(p, now) { goal.sun.set(p.sun); goal.glass.set(p.glass); goal.si = p.sunLight; goal.hi = p.skyLight; if (now) { sky.sun.copy(goal.sun); sky.glass.copy(goal.glass); sky.si = goal.si; sky.hi = goal.hi; } relight(); },
    /** 顯示或隱藏天花板 */
    roof(on) { for (const m of roof) m.visible = on; lanterns.visible = on && lightKind === 'lantern'; crystal.visible = on && lightKind === 'crystal'; },
    /** 套用裝潢；貼圖只在第一次使用時產生 */
    decorate(d) {
      floor.material.map = d.floor === 'checker' ? decorMap('checker', () => T.checkerTexture([W / 3, D / 3])) : d.floor === 'marble' ? decorMap('marble', () => T.marbleTexture([W / 4, D / 4])) : woodFloor;
      floor.material.roughness = d.floor === 'darkwood' ? 0.5 : 0.28;
      const w = { brick: ['#e7a283', false], night: ['#3f5591', true] }[d.wall];
      const side = w ? decorMap('s' + d.wall, () => T.wallTexture(D, 9, ...w)) : sideMap, back = w ? decorMap('b' + d.wall, () => T.wallTexture(W, 6, ...w)) : backMap;
      walls[0].material.map = walls[1].material.map = side; walls[2].material.map = back;
      seats.material.color.set({ velvet: '#2f4a8c', royal: '#b3202c' }[d.seat] || C.chair);
      lightKind = d.light; lanterns.visible = lightKind === 'lantern'; crystal.visible = lightKind === 'crystal';
    },
    /** k：1 正常、0 全暗 */
    light(k) { sky.k = k; relight(); },
    steamPoints: tf ? tf.steam : [[1.95, 1.15, -9.2], [1.3, 1.35, -9.2], [-4.4, 1.15, -9.3]],
    update(t, dt = 0) {
      if (dt && Math.abs(sky.si - goal.si) + Math.abs(sky.hi - goal.hi) > 0.004) { const q = 1 - Math.exp(-dt * 0.9); sky.sun.lerp(goal.sun, q); sky.glass.lerp(goal.glass, q); sky.si += (goal.si - sky.si) * q; sky.hi += (goal.hi - sky.hi) * q; relight(); }
      noren.forEach((m, i) => { m.rotation.x = Math.sin(t * 1.3 + i * 0.7) * 0.05; });
    },
  };
}
