import * as THREE from 'three';
import { Batch, ball, box, cyl, lathe, ring, pill } from './geo.js';
import { flavorOf } from '../config/branches.js';

let cache = null;

const soups = {};
/** 各口味的湯面與料 */
function soupOf(id) {
  if (soups[id]) return soups[id];
  const R = 0.222, Y = 0.16, L = flavorOf(id).liquid;
  const soup = new Batch(), y = Y + 0.008;
  soup.add(cyl(R, R, 0.004, 40), L[0], [0, Y, 0]).add(ring(R - 0.012, 0.006, 40), L[3], [0, Y + 0.001, 0], [Math.PI / 2, 0, 0], [1, 1, 0.5]);
  for (const [x, z, r] of [[-0.09, 0.08, 0.5], [0.02, 0.14, 0.1], [0.1, 0.1, 0.9]]) soup.add(box(0.066, 0.036, 0.056, 0.008), '#fff8e6', [x, y, z], [0.08, r, 0.05]);            // 豆腐
  for (const [x, z, r] of [[-0.13, -0.03, 0.4], [-0.07, -0.02, 1.1]]) soup.add(box(0.05, 0.04, 0.05, 0.014), '#f0b040', [x, y, z], [0.1, r, 0.1]);                                     // 油豆腐
  for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.1; soup.add(pill(0.006, 0.1, 6), '#fff1cf', [0.02 + Math.sin(a) * 0.05, y + 0.006, -0.1 + i * 0.005], [Math.PI / 2, 0, a]).add(ball(0.012, 8, 6), '#fff8e6', [0.02 + Math.sin(a) * 0.12, y + 0.01, -0.15 + Math.abs(a) * 0.04]); } // 金針菇
  for (const [x, z, r] of [[0.14, -0.02, 0], [0.12, -0.08, 1], [0.16, 0.04, 2], [-0.1, -0.12, 1.5], [-0.14, -0.09, 0.4]]) soup.add(ball(0.045, 10, 8), r % 1 ? '#86c95a' : '#4f9a3c', [x, y, z], [0, r, 0.1], [1.15, 0.36, 0.75]); // 青菜
  soup.add(ball(0.034, 12, 8), '#a85a32', [0.04, y, 0.04]).add(ball(0.031, 12, 8), '#b9653a', [-0.02, y, 0.07]);                                                                     // 丸子
  soup.add(cyl(0.032, 0.032, 0.016, 16), '#ffffff', [0.07, y + 0.004, -0.02], [0.1, 0, 0.15]).add(ring(0.013, 0.004, 14), '#ff7fa0', [0.07, y + 0.013, -0.02], [1.5, 0, 0]);          // 魚板
  if (id === 'spicy') for (let i = 0; i < 6; i++) soup.add(pill(0.011, 0.045, 6), '#8f0f08', [Math.sin(i * 1.1) * 0.15, y + 0.012, Math.cos(i * 1.9) * 0.15], [Math.PI / 2, 0, i]); // 辣椒
  if (id === 'kelp') for (let i = 0; i < 4; i++) soup.add(box(0.12, 0.012, 0.05, 0.004), '#1f4a35', [Math.cos(i * 1.7) * 0.12, y + 0.016, Math.sin(i * 1.7) * 0.12], [0.1, i, 0.1]); // 昆布
  if (id === 'tomato') for (let i = 0; i < 4; i++) soup.add(cyl(0.05, 0.05, 0.02, 16), '#e2331c', [Math.cos(i * 1.6 + 0.6) * 0.13, y + 0.014, Math.sin(i * 1.6 + 0.6) * 0.13], [0.15, 0, 0.1]).add(cyl(0.034, 0.034, 0.022, 14), '#ff8a5c', [Math.cos(i * 1.6 + 0.6) * 0.13, y + 0.016, Math.sin(i * 1.6 + 0.6) * 0.13], [0.15, 0, 0.1]); // 番茄片
  return (soups[id] = soup.build());
}

const drinks = {};
let cupCache = null;
/** 手搖杯：透明杯身、杯套、封膜與吸管 */
function cupParts() {
  if (cupCache) return cupCache;
  const solid = new Batch().add(cyl(0.205, 0.192, 0.15, 36, true), '#fff3e0', [0, 0.2, 0]).add(cyl(0.2055, 0.2, 0.03, 36, true), '#17695f', [0, 0.262, 0]).add(cyl(0.197, 0.1935, 0.03, 36, true), '#17695f', [0, 0.14, 0])
    .add(ring(0.215, 0.014, 36), '#ffffff', [0, 0.372, 0], [Math.PI / 2, 0, 0]).add(cyl(0.213, 0.213, 0.006, 36), '#fff8ea', [0, 0.374, 0]).add(cyl(0.11, 0.11, 0.008, 28), '#ffc531', [0, 0.377, 0])
    .add(cyl(0.02, 0.02, 0.4, 12), '#ff7f9c', [0.06, 0.44, 0.02], [0.1, 0, -0.16]);
  const shell = new Batch().add(cyl(0.213, 0.17, 0.37, 36, true), '#ffffff', [0, 0.19, 0]);
  cupCache = { solid: solid.build(), shell: shell.build(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }), glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }) };
  return cupCache;
}
function drinkOf(id) {
  if (drinks[id]) return drinks[id];
  const L = flavorOf(id).liquid, b = new Batch().add(cyl(0.203, 0.165, 0.33, 32), L[0], [0, 0.175, 0]).add(cyl(0.2, 0.2, 0.004, 32), L[1], [0, 0.342, 0]);
  if (id === 'boba') for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.172; b.add(ball(0.026, 8, 6), '#241310', [Math.sin(a) * r, 0.035 + (i % 4) * 0.028, Math.cos(a) * r]); }
  else for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add(box(0.06, 0.06, 0.06, 0.012), '#eaf8ff', [Math.sin(a) * 0.168, 0.3 - (i % 2) * 0.03, Math.cos(a) * 0.168], [a, a, 0]); }
  return (drinks[id] = b.build());
}

/** 依店內實物：銀色雙耳淺鍋。幾何只建立一次，所有鍋子共用。 */
function parts() {
  if (cache) return cache;
  const R = 0.222, Y = 0.16;
  const metal = new Batch();
  metal.add(lathe([[0.001, 0.012], [0.15, 0.012], [0.2, 0.04], [0.232, 0.09], [0.24, 0.165], [0.262, 0.17], [0.262, 0.182], [0.228, 0.18], [0.222, 0.1], [0.18, 0.05], [0.001, 0.04]], 40), '#e9edf2');
  // 左右平把手
  for (const s of [1, -1]) metal.add(ring(0.062, 0.013, 16, Math.PI), '#dfe5ea', [s * 0.25, 0.172, 0], [Math.PI / 2, 0, -s * Math.PI / 2], [1, 1.15, 1]);

  cache = {
    metal: metal.build(),
    metalMat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.25, envMapIntensity: 2.2 }),
    soupMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }),
  };
  return cache;
}

const hats = {}, liquidMats = {};
/** 潑到頭上的湯與料（幾何共用），座標以頭部骨骼為原點。setFlavor 換成對應口味的顏色 */
export function soupHat(kind = 'pot') {
  const H = (hats[kind] ??= (() => {
    const w = new Batch(), b = new Batch(), cy = 0.225;
    w.add(new THREE.SphereGeometry(0.288, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.33), '#ffffff', [0, cy, 0]);
    for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.2, l = 0.05 + ((i * 7) % 5) * 0.026; w.add(pill(0.03, l, 8), '#ffffff', [Math.sin(a) * 0.256, cy + 0.15 - l / 2, Math.cos(a) * 0.25], [Math.cos(a) * -0.35, 0, Math.sin(a) * 0.35]); }
    if (kind === 'cup') {
      for (let i = 0; i < 15; i++) { const a = i * 2.4, t = 0.2 + (i / 15) * 0.85; b.add(ball(0.034, 10, 8), '#241310', [Math.sin(a) * Math.sin(t) * 0.3, cy + Math.cos(t) * 0.3, Math.cos(a) * Math.sin(t) * 0.3]); }
      b.add(cyl(0.085, 0.085, 0.02, 22), '#ffe14a', [0.09, cy + 0.28, 0.07], [0.3, 0, -0.3]).add(cyl(0.066, 0.066, 0.024, 20), '#fff6b8', [0.09, cy + 0.28, 0.07], [0.3, 0, -0.3]);
      b.add(cyl(0.02, 0.02, 0.34, 10), '#ff7f9c', [-0.1, cy + 0.33, 0], [0.2, 0, 0.5]).add(box(0.08, 0.08, 0.08, 0.014), '#eaf8ff', [-0.07, cy + 0.29, 0.1], [0.4, 0.6, 0.2]);
    } else {
      b.add(box(0.085, 0.05, 0.075, 0.01), '#fff8e6', [0.09, cy + 0.285, 0.05], [0.2, 0.5, -0.25]);
      b.add(ball(0.09, 12, 8), '#4f9a3c', [-0.1, cy + 0.27, 0.06], [0.3, 0.4, 0.35], [1.3, 0.28, 0.8]).add(ball(0.07, 12, 8), '#86c95a', [-0.17, cy + 0.2, 0.1], [0.5, 1, 0.8], [1.3, 0.3, 0.8]);
      b.add(cyl(0.05, 0.05, 0.022, 18), '#ffffff', [0.02, cy + 0.27, 0.13], [0.9, 0, 0]).add(ring(0.02, 0.007, 14), '#ff7fa0', [0.02, cy + 0.28, 0.14], [-0.67, 0, 0]);
      for (let i = 0; i < 6; i++) b.add(pill(0.009, 0.2, 6), '#fff1cf', [0.17 + (i % 2) * 0.02, cy + 0.13, 0.17 - i * 0.026], [-0.35, 0, 0.35 + i * 0.05]);
      b.add(ball(0.042, 12, 8), '#a85a32', [-0.02, cy + 0.31, -0.04]);
    }
    return { wet: w.build(), bits: b.build(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }) };
  })());
  const g = new THREE.Group(), wet = new THREE.Mesh(H.wet, H.mat);
  g.add(wet, new THREE.Mesh(H.bits, H.mat));
  g.setFlavor = id => { wet.material = liquidMats[id] ??= new THREE.MeshStandardMaterial({ color: flavorOf(id).liquid[0], roughness: 0.28 }); };
  return g;
}

/** 更換所有鍋子的顏色（造型商店） */
export function setPotColor(c) { parts().metalMat.color.set(c); }

/** 端在手上的東西：火鍋（pot）或手搖杯（cup） */
export class Hotpot {
  constructor(assets, kind = 'pot') {
    this.kind = kind;
    this.group = new THREE.Group();
    this.soup = null;
    const glb = kind === 'pot' && assets?.instance('hotpot');
    if (glb) { this.group.add(glb.root); return; }
    if (kind === 'cup') {
      const p = cupParts(), solid = new THREE.Mesh(p.solid, p.mat), shell = new THREE.Mesh(p.shell, p.glass);
      solid.castShadow = true; shell.renderOrder = 2;
      this.soup = new THREE.Mesh(drinkOf('black'), p.mat);
      const cup = new THREE.Group(); cup.scale.setScalar(0.84); cup.add(solid, shell, this.soup); this.group.add(cup);
    } else {
      const p = parts(), m = new THREE.Mesh(p.metal, p.metalMat);
      m.castShadow = true;
      this.soup = new THREE.Mesh(soupOf('spicy'), p.soupMat);
      this.soup.receiveShadow = true;
      this.group.add(m, this.soup);
    }
  }
  setFlavor(id) { this.flavor = id; if (this.soup && id) this.soup.geometry = this.kind === 'cup' ? drinkOf(id) : soupOf(id); }
  /** 湯面相對鍋身反向傾斜，看起來像在晃 */
  slosh(x, z) { if (this.soup) { const k = this.kind === 'cup' ? 0.15 : 1; this.soup.rotation.x = x * k; this.soup.rotation.z = z * k; } }
  set full(v) { if (this.soup) this.soup.visible = v; }
}

export function buildTray(assets) {
  const glb = assets?.instance('tray');
  if (glb) return glb.root;
  const b = new Batch();
  b.add(box(0.74, 0.022, 0.52, 0.011), '#3a3338', [0, 0.011, 0]);
  for (const s of [1, -1]) {
    b.add(box(0.74, 0.045, 0.024, 0.01), '#221e23', [0, 0.03, s * 0.25]);
    b.add(box(0.024, 0.06, 0.52, 0.01), '#221e23', [s * 0.36, 0.034, 0]);
  }
  b.add(cyl(0.2, 0.2, 0.01, 28), '#5b5158', [0, 0.026, 0]);
  b.add(cyl(0.036, 0.03, 0.05, 14), '#fff3e0', [0.3, 0.045, 0.16]).add(cyl(0.03, 0.03, 0.004, 14), '#8c3a12', [0.3, 0.067, 0.16]);
  return b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
}
