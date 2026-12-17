import * as THREE from 'three';
import { Batch, cyl, lathe, pill, ring, ball } from './geo.js';

export function starShape(R, r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return s;
}

/** 桌上方的 3D 圖示：碗＝一般客人、怒氣符號＝奧客、愛心＝好客人 */
export function buildIcons() {
  const normal = new Batch()
    .add(lathe([[0.001, 0], [0.07, 0], [0.16, 0.13], [0.145, 0.13], [0.06, 0.02], [0.001, 0.02]], 26), '#4d8fd6', [0, -0.08, 0])
    .add(cyl(0.135, 0.135, 0.01, 24), '#ffffff', [0, 0.03, 0]).add(ball(0.1, 16, 10), '#ffffff', [0, 0.03, 0], [0, 0, 0], [1, 0.55, 1])
    .add(pill(0.011, 0.3, 8), '#b5602f', [0.07, 0.13, 0.03], [0, 0, -0.5]).add(pill(0.011, 0.3, 8), '#b5602f', [0.02, 0.14, 0.03], [0, 0, -0.35]).build();

  const n = new Batch();
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const a = Math.atan2(-sy, -sx) - Math.PI / 4;
    n.add(ring(0.115, 0.034, 12, Math.PI / 2), '#e3170f', [sx * 0.165, sy * 0.165, 0], [0, 0, a]);
    for (const [ex, ey] of [[-sx * 0.115, 0], [0, -sy * 0.115]]) n.add(ball(0.034, 10, 8), '#e3170f', [sx * 0.165 + ex, sy * 0.165 + ey, 0]);
  }
  const h = new THREE.Shape();
  h.moveTo(0, -0.17); h.bezierCurveTo(-0.07, -0.1, -0.19, -0.02, -0.19, 0.07); h.bezierCurveTo(-0.19, 0.19, -0.04, 0.19, 0, 0.09);
  h.bezierCurveTo(0.04, 0.19, 0.19, 0.19, 0.19, 0.07); h.bezierCurveTo(0.19, -0.02, 0.07, -0.1, 0, -0.17);
  const heart = new THREE.ExtrudeGeometry(h, { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 10 });
  const nice = new Batch().add(heart, '#ff5f8f', [0, 0, -0.025]).add(ball(0.03, 10, 8), '#ffd3e0', [-0.1, 0.09, 0.05], [0, 0, 0.5], [0.8, 1.3, 0.4]).build();
  const st = starShape(0.2, 0.095);
  const vip = new Batch().add(new THREE.ExtrudeGeometry(st, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), '#ffc531', [0, 0, -0.025]).build();
  return { vip, normal, nasty: n.build(), nice };
}
