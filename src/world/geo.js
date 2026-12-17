import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** 統一頂點格式並上色，讓不同幾何可以合併成一次繪製。 */
export function paint(g, color) {
  const n = g.attributes.position.count;
  _c.set(color);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  if (!g.index) {
    const idx = new Uint32Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  return g;
}

export function place(g, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  if (typeof scale === 'number') scale = [scale, scale, scale];
  _m.compose(_p.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scale));
  return g.applyMatrix4(_m);
}

export const box = (w, h, d, r = 0.03) => r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
export const ball = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
export const cyl = (rt, rb, h, seg = 20, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const pill = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);
export const ring = (r, t, seg = 28, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, seg, arc);
export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);

/** 收集多個上色幾何，最後合併成單一 geometry。 */
export class Batch {
  constructor() { this.list = []; this.origin = [0, 0, 0]; }
  add(g, color, pos, rot, scale) {
    paint(g, color);
    place(g, pos, rot, scale);
    if (this.origin.some(v => v)) g.translate(...this.origin);
    this.list.push(g);
    return this;
  }
  build() {
    const g = mergeGeometries(this.list, false);
    this.list.forEach(x => x.dispose());
    this.list = [];
    return g;
  }
  mesh(material, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(this.build(), material);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}
