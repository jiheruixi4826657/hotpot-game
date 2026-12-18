import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, place, box, ball, cyl, pill, ring, lathe } from '../world/geo.js';

/** 綁定姿勢的骨骼位置（公尺，角色面向 +Z，+X 為角色左側） */
export const BONES = [
  ['hips', null, 0, 0.62, 0], ['spine', 'hips', 0, 0.74, 0], ['chest', 'spine', 0, 0.92, 0], ['head', 'chest', 0, 1.16, 0],
  ['browL', 'head', 0.088, 1.475, 0.214], ['browR', 'head', -0.088, 1.475, 0.214],
  ['armL', 'chest', 0.205, 1.07, 0], ['foreL', 'armL', 0.205, 0.87, 0], ['handL', 'foreL', 0.205, 0.67, 0],
  ['armR', 'chest', -0.205, 1.07, 0], ['foreR', 'armR', -0.205, 0.87, 0], ['handR', 'foreR', -0.205, 0.67, 0],
  ['legL', 'hips', 0.1, 0.6, 0], ['shinL', 'legL', 0.1, 0.34, 0], ['footL', 'shinL', 0.1, 0.08, 0],
  ['legR', 'hips', -0.1, 0.6, 0], ['shinR', 'legR', -0.1, 0.34, 0], ['footR', 'shinR', -0.1, 0.08, 0],
];
export const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

/** 替幾何加上蒙皮權重。joints：由上到下 [骨骼, 該骨骼下緣的 y] */
function skin(g, joints, blend = 0.05) {
  const p = g.attributes.position, n = p.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const y = p.getY(i);
    let k = 0;
    while (k < joints.length - 1 && y < joints[k][1]) k++;
    let a = k, b = k, w = 1;
    if (k < joints.length - 1 && y < joints[k][1] + blend) { b = k + 1; w = 0.5 + (0.5 * (y - joints[k][1])) / blend; }
    else if (k > 0 && y > joints[k - 1][1] - blend) { b = k - 1; w = 0.5 + (0.5 * (joints[k - 1][1] - y)) / blend; }
    si[i * 4] = BI[joints[a][0]]; si[i * 4 + 1] = BI[joints[b][0]];
    sw[i * 4] = w; sw[i * 4 + 1] = 1 - w;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}

/** 依外觀描述組出一個完整的蒙皮人物 geometry。 */
export function buildLook(L) {
  const parts = [];
  const add = (g, color, joints, pos, rot, scale) => {
    paint(g, color); place(g, pos, rot, scale);
    parts.push(skin(g, typeof joints === 'string' ? [[joints, -9]] : joints));
  };
  const belly = L.belly || 1;
  const TORSO = [['chest', 0.92], ['spine', 0.74], ['hips', -9]];

  // 身體
  const prof = [[0.001, 0.52], [0.13, 0.525], [0.178, 0.57], [0.19, 0.68], [0.188, 0.8], [0.185, 0.94], [0.172, 1.04], [0.125, 1.12], [0.07, 1.15], [0.001, 1.155]];
  add(lathe(prof.map(([r, y]) => [r * (y > 0.55 && y < 0.95 ? belly : 1), y]), 22), L.shirt, TORSO, [0, 0, 0], [0, 0, 0], [1.08, 1, 0.88]);
  add(lathe([[0.001, 0.515], [0.14, 0.518], [0.188 * belly, 0.565], [0.2 * belly, 0.64], [0.196 * belly, 0.665]], 22), L.pants, TORSO, [0, 0, 0], [0, 0, 0], [1.08, 1, 0.89]);
  add(cyl(0.06, 0.07, 0.1, 12), L.skin, 'chest', [0, 1.16, 0]);

  // 四肢
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
    const arm = [['arm' + n, 0.87], ['fore' + n, -9]];
    const sleeve = L.longSleeve ? 0.33 : 0.13;
    add(pill(0.052, 0.3), L.skin, arm, [s * 0.205, 0.87, 0]);
    add(pill(0.063, sleeve), L.shirt, arm, [s * 0.205, 1.05 - sleeve / 2, 0]);
    add(ball(0.062, 12, 10), L.glove || L.skin, 'hand' + n, [s * 0.205, 0.655, 0.005], [0, 0, 0], [0.9, 1.05, 1]);
    add(ball(0.026, 8, 6), L.glove || L.skin, 'hand' + n, [s * 0.16, 0.665, 0.03]);
    const leg = [['leg' + n, 0.34], ['shin' + n, 0.1], ['foot' + n, -9]];
    add(pill(0.077, 0.36, 12), L.pants, leg, [s * 0.1, 0.335, 0]);
    add(ball(0.085, 14, 10), L.shoes || '#3b2a2a', 'foot' + n, [s * 0.1, 0.058, 0.04], [0, 0, 0], [0.95, 0.68, 1.5]);
    add(ball(0.086, 14, 8), '#fff3e0', 'foot' + n, [s * 0.1, 0.024, 0.04], [0, 0, 0], [0.96, 0.28, 1.5]);
  }

  // 頭
  const H = 'head';
  add(ball(0.25, 28, 20), L.skin, H, [0, 1.38, 0], [0, 0, 0], [1, 0.97, 0.95]);
  for (const s of [1, -1]) {
    add(ball(0.05, 10, 8), L.skin, H, [s * 0.245, 1.365, 0], [0, 0, 0], [0.5, 1, 0.8]);
    if (!L.shades) {
      add(ball(0.034, 14, 10), '#2a1714', H, [s * 0.088, 1.392, 0.214], [0, s * 0.3, 0], [0.82, 1.3, 0.55]);
      add(ball(0.0115, 8, 6), '#ffffff', H, [s * 0.088 + 0.012, 1.411, 0.234]);
    }
    if (L.blush) add(ball(0.04, 12, 8), L.blush, H, [s * 0.148, 1.318, 0.18], [0, s * 0.65, 0], [1, 0.62, 0.28]);
    add(pill(L.brow || 0.011, 0.058, 8), L.browColor || L.hair, 'brow' + (s > 0 ? 'L' : 'R'), [s * 0.088, 1.475, 0.214], [0, s * 0.25, Math.PI / 2]);
  }
  add(ball(0.026, 10, 8), L.nose || L.skin2 || L.skin, H, [0, 1.342, 0.238], [0, 0, 0], [1, 0.85, 0.9]);

  // 髮型
  const cap = (theta = 0.56, tilt = -0.42, r = 0.264) =>
    add(new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI * theta), L.hair, H, [0, 1.385, -0.006], [tilt, 0, 0], [1, 0.98, 0.97]);
  switch (L.style) {
    case 'short': cap(); for (const x of [-0.1, 0, 0.1]) add(ball(0.075, 10, 8), L.hair, H, [x, 1.585, 0.13], [0.5, 0, 0], [1.1, 0.55, 1]); break;
    case 'bob': cap(0.6, -0.5); add(ball(0.25, 18, 12), L.hair, H, [0, 1.3, -0.06], [0, 0, 0], [1.07, 0.85, 0.86]);
      add(ball(0.12, 12, 8), L.hair, H, [0.06, 1.57, 0.14], [0.3, 0, -0.4], [1.3, 0.5, 0.8]); break;
    case 'bun': cap(0.57, -0.46); add(ball(0.115), L.hair, H, [0, 1.69, -0.07]); add(ring(0.07, 0.02, 16), L.accent || '#e8452c', H, [0, 1.625, -0.05], [1.2, 0, 0]); break;
    case 'pony': cap(0.57, -0.46); add(pill(0.06, 0.2), L.hair, H, [0, 1.4, -0.33], [0.55, 0, 0]); add(ball(0.05), L.accent || '#e8452c', H, [0, 1.51, -0.26]); break;
    case 'spiky': cap(0.52, -0.4);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; add(new THREE.ConeGeometry(0.065, 0.16, 8), L.hair, H, [Math.sin(a) * 0.13, 1.63, Math.cos(a) * 0.12 - 0.02], [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6]); }
      add(new THREE.ConeGeometry(0.08, 0.17, 8), L.hair, H, [0, 1.68, -0.01]); break;
    case 'slick': cap(0.55, -0.5); add(pill(0.075, 0.2, 12), L.hair, H, [0, 1.6, 0.13], [0, 0, Math.PI / 2], [1, 1, 1.15]); break;
    case 'bald': add(ball(0.25, 26, 16), L.hair, H, [0, 1.345, -0.04], [-0.12, 0, 0], [1.05, 0.66, 0.93]);
      add(pill(0.012, 0.16, 6), L.hair, H, [0, 1.625, 0.03], [0, 0, 1.4]); break;
    case 'curly': cap(0.55, -0.45);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, t = 0.25 + (i / 16) * 1.25; add(ball(0.082, 10, 8), L.hair, H, [Math.sin(a) * Math.sin(t) * 0.235, 1.41 + Math.cos(t) * 0.225, Math.cos(a) * Math.sin(t) * 0.2 - 0.075]); } break;
  }

  // 配件
  const A = L.accent || '#ffc531';
  for (const x of L.extras || []) switch (x) {
    case 'headband': // 毛巾頭帶，右側打結
      add(ring(0.253, 0.03, 34), L.band || '#ffffff', H, [0, 1.515, 0.004], [1.4, 0, 0], [1, 1, 1.5]);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; add(ball(0.02, 8, 6), A, H, [Math.sin(a) * 0.277, 1.515 + Math.cos(a) * 0.044, Math.cos(a) * 0.277]); }
      add(ball(0.045), L.band || '#ffffff', H, [-0.2, 1.53, 0.2]);
      for (const r of [0.5, 1.5]) add(pill(0.028, 0.08), L.band || '#ffffff', H, [-0.25 - r * 0.012, 1.53 + (r - 1) * 0.09, 0.225], [0, 0, r], [1, 1, 0.6]);
      break;
    case 'apron':
      add(new THREE.CylinderGeometry(0.2, 0.225, 0.36, 20, 3, true, -1.15, 2.3), L.apron, TORSO, [0, 0.69, 0.012], [0, 0, 0], [1.06, 1, 0.92]);
      add(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 16, 1, true, -0.65, 1.3), L.apron, TORSO, [0, 0.96, 0.02], [0, 0, 0], [1.08, 1, 0.95]);
      add(ring(0.196, 0.014, 26), '#fff3e0', TORSO, [0, 0.845, 0], [Math.PI / 2, 0, 0], [1.09, 0.94, 1]);
      add(cyl(0.052, 0.052, 0.02, 20), '#e8402f', TORSO, [0, 0.965, 0.19], [Math.PI / 2, 0, 0]);
      add(box(0.15, 0.085, 0.02, 0.008), '#fff3e0', TORSO, [0, 0.69, 0.212], [0.07, 0, 0]);
      for (const s of [1, -1]) add(pill(0.04, 0.09), '#fff3e0', TORSO, [s * 0.06, 0.83, -0.2], [0, 0, s * 1.1], [1, 1, 0.4]);
      break;
    case 'catears':
      for (const s of [1, -1]) add(new THREE.ConeGeometry(0.085, 0.16, 4), L.band || '#ff9fb5', H, [s * 0.15, 1.66, 0.02], [0, 0.78, -s * 0.3]), add(new THREE.ConeGeometry(0.05, 0.1, 4), '#ffffff', H, [s * 0.15, 1.655, 0.052], [0.1, 0.78, -s * 0.3]);
      break;
    case 'chili':
      add(new THREE.SphereGeometry(0.285, 26, 14, 0, 6.2832, 0, Math.PI * 0.5), '#e3261b', H, [0, 1.42, -0.01], [-0.1, 0, 0]);
      add(new THREE.ConeGeometry(0.235, 0.42, 22), '#e3261b', H, [0, 1.78, -0.04], [-0.22, 0, 0]); add(ball(0.06), '#e3261b', H, [0, 1.97, -0.09]);
      for (let i = 0; i < 5; i++) { const a = i * 1.257; add(ball(0.08, 10, 8), '#4f9a3c', H, [Math.sin(a) * 0.1, 1.97, Math.cos(a) * 0.1 - 0.09], [0, a, 0], [0.5, 0.35, 1.1]); }
      add(pill(0.022, 0.12), '#4f9a3c', H, [0, 2.06, -0.12], [-0.5, 0, 0]);
      break;
    case 'crown':
      add(cyl(0.21, 0.19, 0.1, 24, true), '#ffc531', H, [0, 1.63, -0.01]); add(ring(0.2, 0.018, 26), '#ffe27a', H, [0, 1.585, -0.01], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; add(new THREE.ConeGeometry(0.045, 0.14, 8), '#ffc531', H, [Math.sin(a) * 0.2, 1.73, Math.cos(a) * 0.2 - 0.01]); add(ball(0.02, 8, 6), i % 2 ? '#e3261b' : '#4a86e0', H, [Math.sin(a) * 0.212, 1.63, Math.cos(a) * 0.212 - 0.01]); }
      break;
    case 'cape':
      add(new THREE.CylinderGeometry(0.2, 0.36, 0.86, 18, 4, true, Math.PI - 1.15, 2.3), '#8f1029', TORSO, [0, 0.66, -0.05]);
      add(ring(0.14, 0.05, 22), '#fff3e0', 'chest', [0, 1.12, -0.01], [Math.PI / 2, 0, 0], [1.2, 1, 1]);
      break;
    case 'glasses': for (const s of [1, -1]) add(ring(0.062, 0.009, 22), A, H, [s * 0.088, 1.39, 0.236], [0, s * 0.25, 0]); add(pill(0.007, 0.04, 6), A, H, [0, 1.395, 0.25], [0, 0, 1.57]); break;
    case 'shades': for (const s of [1, -1]) add(box(0.135, 0.085, 0.03, 0.014), '#191216', H, [s * 0.08, 1.4, 0.23], [0, s * 0.28, 0]); add(box(0.05, 0.018, 0.02, 0.006), '#ffc531', H, [0, 1.42, 0.25]); break;
    case 'chain': add(ring(0.12, 0.017, 26), '#ffc531', 'chest', [0, 1.06, 0.07], [1.05, 0, 0], [1, 1.15, 1]); add(cyl(0.04, 0.04, 0.018, 16), '#ffc531', 'chest', [0, 0.965, 0.182], [1.5, 0, 0]); break;
    case 'tie': add(box(0.052, 0.24, 0.022, 0.01), A, TORSO, [0, 0.95, 0.172], [-0.06, 0, 0]); add(box(0.06, 0.045, 0.034, 0.01), A, 'chest', [0, 1.09, 0.142]); break;
    case 'stripes': for (const y of [0.74, 0.86, 0.98]) add(ring(0.186, 0.015, 26), A, TORSO, [0, y, 0], [Math.PI / 2, 0, 0], [1.085, 0.885, 1.4]); break;
    case 'dots': for (let i = 0; i < 18; i++) { const a = i * 2.4, y = 0.7 + (i / 18) * 0.34; add(ball(0.026, 8, 6), i % 2 ? A : '#fff3e0', TORSO, [Math.sin(a) * 0.196 * belly, y, Math.cos(a) * 0.16 * belly]); } break;
    case 'scarf': add(ring(0.095, 0.04, 22), A, 'chest', [0, 1.125, 0.01], [Math.PI / 2, 0, 0]); add(box(0.07, 0.17, 0.03, 0.012), A, 'chest', [0.05, 1.02, 0.17], [-0.15, 0, 0.1]); break;
    case 'flower': for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; add(ball(0.027, 8, 6), '#fff3e0', H, [-0.17 + Math.cos(a) * 0.035, 1.53 + Math.sin(a) * 0.035, 0.145]); } add(ball(0.022, 8, 6), '#ffc531', H, [-0.172, 1.53, 0.17]); break;
    case 'stache': for (const s of [1, -1]) add(pill(0.02, 0.055, 8), L.hair, H, [s * 0.04, 1.313, 0.235], [0, s * 0.2, s * 1.95]); break;
    case 'chef': add(cyl(0.2, 0.17, 0.12, 22), '#ffffff', H, [0, 1.6, -0.02]); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; add(ball(0.12, 12, 8), '#ffffff', H, [Math.cos(a) * 0.1, 1.72, Math.sin(a) * 0.1 - 0.02]); } add(ball(0.13), '#ffffff', H, [0, 1.77, -0.02]); break;
  }
  const g = mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  return g;
}

const S1 = '#ffd2a8', S2 = '#f2b98a', S3 = '#d99a6c', RED = '#f58f70';

/** 把已裝備的造型套到店員外觀 */
export function playerLook(parts = []) {
  const L = { ...LOOKS.player };
  let head = ['headband'], more = [];
  for (const p of parts) { const { head: h, more: m, ...rest } = p; Object.assign(L, rest); if (h) head = h; if (m) more = m; }
  L.extras = ['apron', ...head, ...more];
  return L;
}

export const LOOKS = {
  player: { skin: S1, shirt: '#ffc531', pants: '#5a3a34', hair: '#4a2a20', style: 'spiky', apron: '#22356b', accent: '#22356b', blush: '#ff9c86', shoes: '#e8402f', extras: ['apron', 'headband'] },
  boss: { skin: RED, shirt: '#6a2c9c', pants: '#221c2c', hair: '#f0b429', browColor: '#5a2a0a', style: 'slick', brow: 0.028, belly: 1.42, longSleeve: true, glove: '#ffc531', accent: '#ffc531', shoes: '#2a1714', extras: ['cape', 'chain', 'dots', 'crown', 'stache'], nose: '#e8664c' },
  influencer: { skin: RED, shirt: '#2bc4c9', pants: '#3a2350', hair: '#7a4bd6', browColor: '#4a2a8c', style: 'bob', brow: 0.022, belly: 1.02, longSleeve: true, glove: '#ffffff', accent: '#ffc531', shoes: '#ffffff', extras: ['shades', 'scarf', 'dots'], nose: '#e8664c' },
  haggler: { skin: RED, shirt: '#4f9a4a', pants: '#3d4a5c', hair: '#c9c3bb', browColor: '#8b8580', style: 'bald', brow: 0.026, belly: 1.38, accent: '#fff3e0', shoes: '#3f6fb5', extras: ['stripes', 'stache', 'glasses'], nose: '#e8664c' },
  parent: { skin: RED, shirt: '#f08a3c', pants: '#3b3560', hair: '#6b2346', style: 'curly', brow: 0.024, belly: 1.2, longSleeve: true, accent: '#ffe08a', shoes: '#c21f3a', extras: ['dots', 'scarf'], nose: '#e8664c' },
  kids: [
    { skin: S1, shirt: '#ffc531', pants: '#3f6fb5', hair: '#4a2a20', style: 'spiky', accent: '#e8402f', blush: '#ff8f7e', extras: ['stripes'] },
    { skin: S1, shirt: '#e0568c', pants: '#5b3f8a', hair: '#2b1d1a', style: 'bun', accent: '#ffc531', blush: '#ff8f7e', extras: ['dots'] },
  ],
  chef: { skin: S2, shirt: '#ffffff', pants: '#34405c', hair: '#2b2020', style: 'short', longSleeve: true, belly: 1.15, accent: '#e23b2e', extras: ['chef', 'stache', 'scarf'] },
  barista: { skin: S1, shirt: '#fff3e0', pants: '#34405c', hair: '#4a2a20', style: 'bun', apron: '#17695f', accent: '#ffc531', blush: '#ff9c86', extras: ['apron', 'glasses'] },
  helpers: {
    runner: { skin: S1, shirt: '#59b2ea', pants: '#3a3f55', hair: '#2b1d1a', style: 'spiky', apron: '#22356b', accent: '#22356b', band: '#59b2ea', blush: '#ff9c86', extras: ['apron', 'headband'] },
    cleaner: { skin: S2, shirt: '#63c08a', pants: '#4a4a55', hair: '#8b8580', style: 'curly', apron: '#f4efe6', accent: '#e0568c', blush: '#ff8f7e', extras: ['apron', 'glasses'] },
    host: { skin: S1, shirt: '#ff8fb1', pants: '#2f3650', hair: '#4a2a20', style: 'bun', accent: '#ffc531', blush: '#ff8f9a', longSleeve: true, extras: ['scarf', 'flower'] },
  },
  normal: [
    { skin: S1, shirt: '#4d8fd6', pants: '#3c4763', hair: '#4a2f25', style: 'short', accent: '#fff3e0', extras: ['stripes'] },
    { skin: S2, shirt: '#3aa28d', pants: '#5a4638', hair: '#241b1d', style: 'bob', accent: '#2a1714', extras: ['glasses'] },
    { skin: S1, shirt: '#8f7bd1', pants: '#3d3a55', hair: '#70422a', style: 'pony', accent: '#ffc531', longSleeve: true, extras: [] },
    { skin: S3, shirt: '#e9eef2', pants: '#2e3a52', hair: '#1d1718', style: 'short', accent: '#2f6fb5', longSleeve: true, extras: ['tie', 'glasses'] },
    { skin: S2, shirt: '#5f7f9c', pants: '#4a4038', hair: '#8b8580', style: 'bald', extras: ['glasses'], accent: '#463a3a' },
  ],
  nasty: [
    { skin: RED, shirt: '#5b2a86', pants: '#22202b', hair: '#1a1416', style: 'slick', brow: 0.021, belly: 1.3, accent: '#ffc531', extras: ['chain', 'dots', 'stache'], nose: '#e8664c' },
    { skin: RED, shirt: '#1f2430', pants: '#15171f', hair: '#2a1b18', style: 'bald', brow: 0.023, belly: 1.36, accent: '#c9201c', longSleeve: true, extras: ['tie'], nose: '#e8664c' },
    { skin: RED, shirt: '#c21f3a', pants: '#2a1f2b', hair: '#f0b429', browColor: '#8a4a10', style: 'spiky', brow: 0.02, belly: 1.1, accent: '#191216', extras: ['stripes', 'chain'], nose: '#e8664c' },
  ],
  nice: [
    { skin: S1, shirt: '#ffc93d', pants: '#e98a4b', hair: '#7a4527', style: 'bun', accent: '#ff7f9c', blush: '#ff8f9a', extras: ['flower', 'scarf'] },
    { skin: S2, shirt: '#8fd46b', pants: '#4d7a50', hair: '#3a2723', style: 'curly', accent: '#ffc93d', blush: '#ff8f7e', extras: ['dots'] },
    { skin: S1, shirt: '#ff9fb5', pants: '#f4efe6', hair: '#d8d2cc', style: 'bob', browColor: '#b4aca6', accent: '#e2a93d', blush: '#ff8f9a', longSleeve: true, extras: ['glasses', 'flower'] },
  ],
};

/** 嘴型：共用幾何，換表情時只替換 geometry */
export function buildMouths() {
  const D = '#5a1512', mk = list => mergeGeometries(list);
  const at = (g, c, p, r, s) => place(paint(g, c), p, r, s);
  return {
    smile: mk([at(ring(0.055, 0.0105, 16, Math.PI * 0.8), D, [0, 0.04, 0], [0, 0, Math.PI * 1.1])]),
    flat: mk([at(pill(0.01, 0.06, 8), D, [0, 0, 0.002], [0, 0, 1.57])]),
    frown: mk([at(ring(0.058, 0.012, 16, Math.PI * 0.75), D, [0, -0.05, 0], [0, 0, Math.PI * 0.125])]),
    grin: mk([at(new THREE.SphereGeometry(0.075, 18, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2), D, [0, 0.028, -0.012], [0, 0, 0], [1, 1, 0.45]),
      at(box(0.125, 0.022, 0.03, 0.008), '#ffffff', [0, 0.018, 0.008]), at(ball(0.035, 10, 8), '#ff6f6f', [0, -0.03, 0.004], [0, 0, 0], [1, 0.5, 0.6])]),
    shout: mk([at(ball(0.07, 16, 12), D, [0, -0.012, -0.012], [0, 0, 0], [1, 1.05, 0.45]), at(box(0.085, 0.02, 0.02, 0.006), '#ffffff', [0, 0.036, 0.012]),
      at(ball(0.04, 10, 8), '#ff6f6f', [0, -0.05, 0.002], [0, 0, 0], [1, 0.5, 0.6])]),
    teeth: mk([at(box(0.14, 0.058, 0.03, 0.02), D, [0, 0, 0]), at(box(0.122, 0.04, 0.03, 0.012), '#ffffff', [0, 0, 0.006]),
      at(box(0.124, 0.005, 0.032, 0), '#8d5a55', [0, 0, 0.007]), ...[-0.03, 0, 0.03].map(x => at(box(0.004, 0.04, 0.032, 0), '#8d5a55', [x, 0, 0.007]))]),
  };
}
