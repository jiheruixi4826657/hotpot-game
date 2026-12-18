import * as THREE from 'three';
import { ball, box, cyl, lathe, pill, ring } from './geo.js';
import * as T from './signs.js';

const H = Math.PI / 2;
const LEFT = [[-4.4, -4.2], [-3.85, -1.4], [-4.4, 1.4], [-3.85, 4.2]], RIGHT = [-2.9, -0.3, 2.3, 4.9], SOFA_X = 4.42;

/** 左側圓桌交錯擺放、右側整排沙發，中間兩座島要繞過去 */
export const TEA_TABLES = [
  ...LEFT.map(([x, z]) => ({ kind: 'round', x, z, seats: [1, -1].map(s => ({ x, z: z + s * 0.8, yaw: s > 0 ? Math.PI : 0 })), hobs: [1, -1].map(s => [x, z + s * 0.2]) })),
  ...RIGHT.map(z => ({ kind: 'sofa', x: SOFA_X, z, seats: [1, -1].map(s => ({ x: 5.2, z: z + s * 0.42, yaw: -H })), hobs: [1, -1].map(s => [SOFA_X + 0.08, z + s * 0.26]) })),
];
export const ISLANDS = [[0.35, -2.3, 0.42, 0.85], [0.35, 0.75, 0.42, 0.6]]; // x、z、半寬、半深

export function furnishTea({ S, N, G, Z, U, plane, col, R, fz, scene, assets, shop }) {
  const y = 0.76, mint = '#6fb3a2', green = '#17695f', cream = '#fff3e0', oak = '#d9a86c', black = '#2a2b2e', steel = '#c9d0d4';
  const cup = (x, yy, z, c, s = 1) => S.add(cyl(0.05 * s, 0.038 * s, 0.13 * s, 16), c, [x, yy + 0.065 * s, z]).add(cyl(0.053 * s, 0.053 * s, 0.008, 16), '#ffffff', [x, yy + 0.134 * s, z]).add(cyl(0.006, 0.006, 0.1 * s, 6), '#ff7f9c', [x + 0.01, yy + 0.17 * s, z], [0, 0, -0.2]);

  // ── 圓桌與圓凳 ──
  for (const [x, z] of LEFT) {
    const glb = assets.instance('table');
    if (glb) { glb.root.position.set(x, 0, z); scene.add(glb.root); }
    else {
      S.add(cyl(0.5, 0.5, 0.05, 40), '#ffffff', [x, y - 0.025, z]).add(cyl(0.505, 0.505, 0.018, 40), oak, [x, y - 0.056, z]).add(cyl(0.045, 0.045, 0.7, 14), green, [x, 0.36, z]).add(cyl(0.27, 0.29, 0.03, 30), green, [x, 0.02, z]);
    }
    S.add(box(0.1, 0.14, 0.02, 0.004), green, [x - 0.26, y + 0.07, z], [0, 0.6, 0]).add(cyl(0.045, 0.04, 0.09, 14), cream, [x + 0.28, y + 0.045, z]);
    for (let i = 0; i < 4; i++) S.add(cyl(0.005, 0.005, 0.16, 6), ['#ff7f9c', '#ffc531', mint][i % 3], [x + 0.265 + i * 0.01, y + 0.13, z], [0, 0, (i - 1.5) * 0.12]);
    for (const s of [1, -1]) {
      U.add(cyl(0.23, 0.21, 0.09, 26), '#ffffff', [x, 0.45, z + s * 0.8]);
      S.add(cyl(0.03, 0.03, 0.38, 10), black, [x, 0.21, z + s * 0.8]).add(cyl(0.19, 0.2, 0.024, 24), black, [x, 0.014, z + s * 0.8]);
    }
    col.add(x, z, 0.5, 0.98, 1);
  }
  // ── 整排沙發與方桌 ──
  const sl = 10.6, sz = 1;
  S.add(box(0.56, 0.34, sl, 0.03), oak, [5.3, 0.17, sz]);
  for (let i = 0; i < 8; i++) { const z = sz - sl / 2 + (i + 0.5) * (sl / 8); U.add(box(0.6, 0.14, sl / 8 - 0.02, 0.05), '#ffffff', [5.28, 0.41, z]).add(box(0.14, 0.62, sl / 8 - 0.02, 0.06), '#ffffff', [5.5, 0.8, z]); }
  for (const z of [-4.35, sz + sl / 2 + 0.05]) S.add(box(0.75, 1.05, 0.1, 0.03), oak, [5.22, 0.52, z]);
  col.add(5.35, sz, 0.35, sl / 2 + 0.1, 1);
  for (const z of RIGHT) {
    S.add(box(0.74, 0.05, 1.16, 0.03), '#ffffff', [SOFA_X, y - 0.025, z]).add(box(0.75, 0.018, 1.17, 0.008), oak, [SOFA_X, y - 0.056, z]).add(box(0.09, 0.68, 0.09, 0.02), green, [SOFA_X, 0.36, z]).add(box(0.42, 0.03, 0.6, 0.012), green, [SOFA_X, 0.02, z]);
    S.add(cyl(0.045, 0.04, 0.09, 14), cream, [SOFA_X + 0.2, y + 0.045, z]).add(cyl(0.07, 0.07, 0.012, 20), mint, [SOFA_X - 0.18, y + 0.006, z - 0.4]);
    for (let i = 0; i < 3; i++) S.add(cyl(0.005, 0.005, 0.16, 6), ['#ff7f9c', '#ffc531', mint][i], [SOFA_X + 0.19 + i * 0.01, y + 0.13, z], [0, 0, (i - 1) * 0.12]);
    col.add(SOFA_X, z, 0.4, 0.62, 1);
  }
  // ── 中央島：對打時會收起 ──
  const I = [];
  const isle = new THREE.Group(); scene.add(isle);
  ISLANDS.forEach(([x, z, hx, hz], n) => {
    I.push([box(hx * 2, 0.5, hz * 2, 0.05), cream, [x, 0.25, z]], [box(hx * 2 + 0.06, 0.06, hz * 2 + 0.06, 0.02), oak, [x, 0.52, z]], [box(hx * 2 + 0.02, 0.05, hz * 2 + 0.02, 0.01), green, [x, 0.04, z]], [box(hx * 2 - 0.14, 0.04, hz * 2 - 0.14, 0.01), '#5a3b28', [x, 0.545, z]]);
    for (let i = 0; i < (n ? 9 : 13); i++) { const px = x + Math.sin(i * 2.3) * (hx - 0.16), pz = z - hz + 0.2 + ((i + 0.5) / (n ? 9 : 13)) * (hz * 2 - 0.4), h = 0.2 + (i % 4) * 0.07; I.push([ball(0.11, 10, 8), ['#3f8f4a', '#63b35c', '#2f7a44'][i % 3], [px, 0.55 + h * 0.6, pz], [i, i * 2, 0.4], [0.55, 1.5, 0.9]], [pill(0.012, h, 6), '#4d7a3c', [px, 0.56 + h / 2, pz]]); if (i % 4 === 1) I.push([ball(0.045, 10, 8), '#ffe14a', [px, 0.62 + h, pz + 0.05]]); }
  });

  // ── 飲料吧台 ──
  const tile = plane(3.6, R.maxY, T.tileTexture(), [-3.8, R.maxY / 2, R.minZ + 0.06]); tile.material.color.set('#bfe3d8'); tile.material.roughness = 0.4;
  S.add(box(3, 1.02, 0.6, 0.03), cream, [-4.1, 0.51, -7.1]).add(box(3.1, 0.07, 0.76, 0.02), oak, [-4.1, 1.05, -7.1]);
  for (let i = 0; i < 15; i++) S.add(cyl(0.075, 0.075, 0.9, 12), i % 2 ? mint : green, [-5.5 + i * 0.2, 0.5, -6.8]);
  S.add(box(0.42, 0.46, 0.34, 0.04), '#f4efe6', [-3.2, 1.32, -7.1]).add(box(0.36, 0.1, 0.2, 0.02), black, [-3.2, 1.2, -6.96]).add(cyl(0.07, 0.07, 0.03, 18), steel, [-3.2, 1.16, -6.9]); // 封口機
  G.add(box(0.2, 0.07, 0.01, 0), '#7fe3ff', [-3.2, 1.44, -6.925]);
  for (let i = 0; i < 3; i++) S.add(cyl(0.13, 0.13, 0.46, 22), steel, [-5.2 + i * 0.36, 1.32, -7.12]).add(ball(0.13, 18, 8), steel, [-5.2 + i * 0.36, 1.55, -7.12], [0, 0, 0], [1, 0.4, 1]).add(cyl(0.018, 0.018, 0.1, 8), black, [-5.2 + i * 0.36, 1.18, -6.96], [H, 0, 0]).add(box(0.12, 0.09, 0.01, 0), ['#a8321c', '#f3d3a0', '#2f8f46'][i], [-5.2 + i * 0.36, 1.36, -6.985]);
  for (let i = 0; i < 4; i++) cup(-4.1 + i * 0.16, 1.085, -6.95, ['#b5491d', '#d9b183', '#b9cf5a', '#ffd98a'][i]);
  for (let i = 0; i < 2; i++) S.add(lathe([[0.001, 0], [0.06, 0], [0.075, 0.2], [0.05, 0.25], [0.035, 0.31], [0.001, 0.32]], 18), steel, [-3.72 + i * 0.17, 1.085, -7.2]); // 雪克杯
  S.add(box(3, 0.9, 0.5, 0.02), oak, [-4.1, 0.45, -9.3]).add(box(3.04, 0.04, 0.54, 0.01), '#ffffff', [-4.1, 0.92, -9.3]);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) S.add(cyl(0.06, 0.045, 0.1, 14), j % 2 ? '#ffffff' : mint, [-5.2 + i * 0.34, 0.99 + j * 0.06, -9.3]);
  for (let i = 0; i < 3; i++) S.add(cyl(0.11, 0.11, 0.24, 18), ['#e8a24a', '#7a4a2a', '#ffe14a'][i], [-3.3 + i * 0.3, 1.06, -9.3]).add(cyl(0.115, 0.115, 0.04, 18), '#ffffff', [-3.3 + i * 0.3, 1.2, -9.3]);
  N.add(box(3.1, 1.32, 0.07, 0.02), oak, [-4.05, 2.35, R.minZ + 0.12]); plane(2.96, 1.2, T.teaMenuTexture(shop), [-4.05, 2.35, R.minZ + 0.165], 0, { basic: true });
  col.add(-4.1, -8.2, 1.6, 1.5, 1.1);

  // ── 後方：冰櫃與檸檬箱 ──
  const fx = 4.72, fzc = -7.35;
  S.add(box(1.5, 2.05, 2.1, 0.05), green, [fx, 1.02, fzc - 0.45]).add(box(0.04, 1.62, 1.86, 0), '#e9f7ff', [fx - 0.745, 1.12, fzc - 0.45]);
  for (let r = 0; r < 4; r++) { S.add(box(0.12, 0.02, 1.84, 0), steel, [fx - 0.79, 0.42 + r * 0.4, fzc - 0.45]); for (let i = 0; i < 9; i++) S.add(cyl(0.065, 0.055, 0.22, 14), ['#b5491d', '#e0b684', '#b9cf5a', '#ffe14a'][(r + (i / 3 | 0)) % 4], [fx - 0.8, 0.54 + r * 0.4, fzc - 1.27 + i * 0.205]).add(cyl(0.068, 0.068, 0.016, 14), '#ffffff', [fx - 0.8, 0.655 + r * 0.4, fzc - 1.27 + i * 0.205]); }
  Z.add(box(0.02, 1.62, 1.86, 0), '#e8fbff', [fx - 0.9, 1.12, fzc - 0.45]);
  for (const z of [fzc - 1.4, fzc - 0.45, fzc + 0.5]) S.add(box(0.05, 1.66, 0.05, 0.01), '#f4efe6', [fx - 0.9, 1.12, z]);
  G.add(box(0.03, 0.2, 1.7, 0), '#fff6d8', [fx - 0.77, 1.95, fzc - 0.45]);
  S.add(box(1.1, 0.5, 0.75, 0.02), oak, [fx, 0.25, fzc + 1.12]);
  for (let i = 0; i < 12; i++) S.add(ball(0.1, 12, 8), i % 5 ? '#ffe14a' : '#8fce4a', [fx - 0.38 + (i % 4) * 0.25, 0.55 + (i % 2) * 0.03, fzc + 0.88 + ((i / 4) | 0) * 0.24], [i, i, 0], [1.2, 0.95, 0.95]);
  col.add(fx + 0.05, fzc, 0.86, 1.55, 2.1, false);

  // ── 掛畫、盆栽 ──
  [[1, -3.9, 0], [1, -0.2, 1], [1, 3.6, 2], [-1, -3.9, 3], [-1, -0.2, 4], [-1, 3.6, 5]].forEach(([s, z, i]) => { N.add(box(0.06, 1.46, 0.94, 0.01), oak, [s * (R.maxX - 0.03), 2.2, z]); plane(0.9, 1.42, T.teaPosterTexture(i), [s * (R.maxX - 0.063), 2.2, z], -s * H); });
  for (const [x, z] of [[-5.1, 6.5], [5.1, 6.85]]) { S.add(cyl(0.24, 0.18, 0.42, 22), cream, [x, 0.21, z]); for (let i = 0; i < 9; i++) { const a = i * 2.4; S.add(ball(0.2, 10, 8), i % 2 ? '#3f8f4a' : '#63b35c', [x + Math.sin(a) * 0.2, 0.75 + (i % 4) * 0.2, z + Math.cos(a) * 0.2], [a, 0.5, 0.6], [0.4, 1.4, 0.9]); } col.add(x, z, 0.28, 0.28, 1); }
  // 吧台上方的吊燈
  for (let i = 0; i < 4; i++) { N.add(cyl(0.006, 0.006, 0.7, 5), black, [-5.1 + i * 0.7, 3.15, -6.9]).add(cyl(0.05, 0.16, 0.16, 18, true), green, [-5.1 + i * 0.7, 2.75, -6.9]); G.add(ball(0.07, 12, 8), '#fff2c4', [-5.1 + i * 0.7, 2.7, -6.9]); }
  return { isle, parts: I, steam: [[-5.2, 1.7, -7.1], [-4.8, 1.7, -7.1], [-4.4, 1.7, -7.1]], sit: H };
}
