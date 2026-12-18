import * as THREE from 'three';
import { Batch, ball, box, cyl, pill, ring } from '../world/geo.js';
import { starShape } from '../world/icons.js';
import { Character } from '../characters/Character.js';
import { lookGeometry } from '../characters/Customer.js';
import { LOOKS } from '../characters/looks.js';
import { clamp, rand } from '../core/utils.js';

const FAN = 0.62; // 閃光扇形的半角（弧度）
const H = Math.PI / 2;
const extrude = shape => new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });

/** 各魔王丟出來的東西 */
export function shotGeometries() {
  const h = new THREE.Shape();
  h.moveTo(0, -0.2); h.bezierCurveTo(-0.3, 0.02, -0.2, 0.24, 0, 0.1); h.bezierCurveTo(0.2, 0.24, 0.3, 0.02, 0, -0.2);
  return {
    star: new Batch().add(extrude(starShape(0.2, 0.09)), '#ffc531', [0, 0, -0.03]).build(),
    heart: new Batch().add(extrude(h), '#ff3f7f', [0, 0, -0.03]).build(),
    coin: new Batch().add(cyl(0.15, 0.15, 0.05, 24), '#ffc531', [0, 0, 0], [H, 0, 0]).add(ring(0.11, 0.014, 24), '#fff0a8', [0, 0, 0.026]).add(box(0.035, 0.11, 0.02, 0.005), '#b9770a', [0, 0, 0.03]).build(),
    block: new Batch().add(box(0.24, 0.16, 0.16, 0.02), '#4a86e0', [0, 0, 0]).add(cyl(0.04, 0.04, 0.04, 12), '#ffc531', [-0.06, 0.09, 0]).add(cyl(0.04, 0.04, 0.04, 12), '#ffc531', [0.06, 0.09, 0]).build(),
  };
}

/** 魔王的手持道具、推車、落下物與小孩 */
export class BossProps {
  constructor(fight, scene) {
    this.f = fight; this.scene = scene;
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    const mesh = (batch, parent) => { const m = new THREE.Mesh(batch.build(), this.mat); m.castShadow = true; m.visible = false; parent.add(m); return m; };
    const hand = fight.char.b.handR;
    this.held = {
      phone: mesh(new Batch().add(pill(0.014, 0.62, 8), '#3a3f55', [0, -0.36, 0]).add(box(0.2, 0.03, 0.34, 0.012), '#191216', [0, -0.72, 0]).add(box(0.17, 0.012, 0.3, 0.004), '#7fe3ff', [0, -0.704, 0]).add(ring(0.17, 0.02, 24), '#ffffff', [0, -0.74, 0], [H, 0, 0]), hand),
      bag: mesh(new Batch().add(box(0.3, 0.3, 0.16, 0.03), '#e8452c', [0, -0.3, 0]).add(box(0.31, 0.05, 0.17, 0.01), '#ffffff', [0, -0.26, 0]).add(ring(0.08, 0.012, 16), '#ffffff', [0, -0.1, 0]).add(pill(0.03, 0.24, 8), '#63c08a', [0.07, -0.1, 0], [0, 0, -0.3]), hand),
      purse: mesh(new Batch().add(box(0.26, 0.18, 0.1, 0.03), '#c21f3a', [0, -0.22, 0]).add(ring(0.085, 0.012, 18), '#ffc531', [0, -0.09, 0]).add(box(0.05, 0.035, 0.03, 0.008), '#ffc531', [0, -0.2, 0.05]), hand),
    };
    const wheels = b => { for (const x of [-0.2, 0.2]) for (const z of [-0.14, 0.14]) b.add(cyl(0.07, 0.07, 0.03, 16), '#2a1714', [x, 0.07, z], [0, 0, H]); return b; };
    this.carts = { // 衝撞時推的車
      bag: mesh(wheels(new Batch().add(box(0.36, 0.5, 0.3, 0.04), '#4f8a3c', [0, 0.42, 0]).add(box(0.37, 0.06, 0.31, 0.01), '#ffe08a', [0, 0.5, 0]).add(pill(0.035, 0.3, 8), '#8fd46b', [0.08, 0.76, 0], [0.1, 0, 0.2]).add(ball(0.07), '#e8452c', [-0.08, 0.7, 0.03]).add(pill(0.014, 0.42, 8), '#8b8580', [0, 0.75, -0.2], [-0.5, 0, 0])), fight.group),
      purse: mesh(wheels(new Batch().add(box(0.36, 0.2, 0.42, 0.08), '#59b2ea', [0, 0.36, 0]).add(new THREE.SphereGeometry(0.22, 20, 10, 0, 6.2832, 0, H), '#3f6fb5', [0, 0.44, 0.06], [0.4, 0, 0]).add(ball(0.08), '#ffd2a8', [0, 0.5, -0.1]).add(pill(0.014, 0.4, 8), '#8b8580', [0, 0.6, -0.28], [-0.6, 0, 0])), fight.group),
    };
    for (const k in this.carts) this.carts[k].position.z = 0.62;

    this.fan = new THREE.Mesh(new THREE.CircleGeometry(1, 30, -H - FAN, FAN * 2).rotateX(-H), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.fan.position.y = 0.032; this.fan.visible = false; this.fanHalf = FAN; scene.add(this.fan);

    const gift = new Batch().add(box(0.46, 0.4, 0.46, 0.03), '#e0568c', [0, 0.2, 0]).add(box(0.1, 0.42, 0.48, 0.01), '#ffe08a', [0, 0.2, 0]).add(box(0.48, 0.42, 0.1, 0.01), '#ffe08a', [0, 0.2, 0]).add(ball(0.09), '#ffe08a', [0.08, 0.46, 0]).add(ball(0.09), '#ffe08a', [-0.08, 0.46, 0]).build();
    const toy = new Batch().add(ball(0.26, 24, 16), '#e8452c', [0, 0.26, 0]).add(ring(0.255, 0.03, 28), '#ffffff', [0, 0.26, 0], [H, 0, 0]).add(ring(0.255, 0.03, 28), '#ffc531', [0, 0.26, 0]).build();
    this.items = { gift, ball: toy };
    const disc = new THREE.CircleGeometry(1, 36).rotateX(-H);
    this.drops = Array.from({ length: 8 }, () => {
      const d = { on: false, t: 0, m: new THREE.Mesh(gift, this.mat), k: new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, depthWrite: false })) };
      d.m.castShadow = true; d.k.position.y = 0.029; d.m.visible = d.k.visible = false; scene.add(d.m, d.k);
      return d;
    });
    this.kids = [];
  }

  use(def) {
    this.def = def;
    for (const k in this.held) this.held[k].visible = k === def.prop;
    for (const k in this.carts) this.carts[k].visible = false;
    if (def.prop === 'purse') while (this.kids.length < 3) { // 小孩第一次登場才建立
      const c = new Character(lookGeometry(LOOKS.kids[this.kids.length % 2]), this.f.g.skin);
      c.group.scale.setScalar(0.72); c.group.visible = false;
      const lane = new THREE.Mesh(this.f.lane.geometry, this.f.lane.material.clone());
      lane.position.y = 0.027; lane.visible = false;
      this.scene.add(c.group, lane);
      this.kids.push({ c, lane, on: false, t: 0, x: 0, z: 0, dir: 1 });
    }
  }
  hide() { for (const k in this.held) this.held[k].visible = false; }
  clear() {
    this.fan.visible = false;
    for (const k in this.carts) this.carts[k].visible = false;
    for (const d of this.drops) d.on = d.m.visible = d.k.visible = false;
    for (const k of this.kids) k.on = k.c.group.visible = k.lane.visible = false;
  }

  /** 在指定位置丟下一個東西，落地前先畫紅圈 */
  drop(M, x, z) {
    const d = this.drops.find(q => !q.on);
    if (!d) return;
    Object.assign(d, { on: true, t: 0, M, x, z, boom: false });
    d.m.geometry = this.items[M.item]; d.m.visible = d.k.visible = true;
    d.k.position.x = x; d.k.position.z = z; d.k.scale.setScalar(M.range);
    d.m.position.set(x, 7, z); d.m.rotation.set(0, rand(0, 6), 0);
  }

  /** 小孩沿走道衝刺；第一個瞄準玩家的位置 */
  kid(M, P, n, sp) {
    const k = this.kids.find(q => !q.on);
    if (!k) return;
    const dir = n % 2 ? -1 : 1;
    Object.assign(k, { on: true, t: 0, M, v: M.speed * sp, hit: false, dir, z: clamp(P.z - dir * 5, -7.8, 6.2), x: clamp(n ? P.x + rand(-0.5, 0.5) : P.x, -2, 2.6) });
    k.c.group.visible = k.lane.visible = true;
    this.f.g.audio.play('jump');
  }

  update(dt) {
    const f = this.f, P = f.P, B = f.B, g = f.g;
    const pushing = f._type() === 'charge' && !B.crash && B.down <= 0;
    for (const k in this.carts) this.carts[k].visible = pushing && this.def.prop === k;
    for (const d of this.drops) {
      if (!d.on) continue;
      d.t += dt;
      const k = clamp(d.t / d.M.fall, 0, 1);
      d.k.material.opacity = d.boom ? 0 : 0.2 + 0.45 * k;
      d.m.position.y = 7 * (1 - k * k); d.m.rotation.y += dt * 3;
      if (k >= 1 && !d.boom) {
        d.boom = true; f.shake = Math.max(f.shake, 0.6); g.audio.play('step', 8);
        for (let i = 0; i < 7; i++) { const a = i * 0.9; g.fx.puff(d.x + Math.cos(a) * 0.4, 0.12, d.z + Math.sin(a) * 0.4, 0.4, 0.4, 0.3); }
        if (Math.hypot(P.x - d.x, P.z - d.z) < d.M.range) f.hurtPlayer(d.M.damage, 3);
      }
      if (d.t > d.M.fall + 0.35) d.on = d.m.visible = d.k.visible = false;
    }
    for (const k of this.kids) {
      if (!k.on) continue;
      k.t += dt;
      const run = k.t > 0.45, c = k.c, s = Math.sin(k.t * 19);
      k.lane.visible = !run; k.lane.position.x = k.x; k.lane.position.z = k.z; k.lane.rotation.y = k.dir > 0 ? 0 : Math.PI;
      k.lane.scale.set(0.75, 1, 8); k.lane.material.opacity = 0.2 + 0.3 * Math.min(1, k.t / 0.45);
      if (run) k.z += k.dir * k.v * dt;
      c.group.position.set(k.x, run ? Math.abs(s) * 0.08 : 0, k.z); c.group.rotation.y = k.dir > 0 ? 0 : Math.PI;
      c.begin(); c.set('spine', 0.25); c.set('legL', -s); c.set('legR', s); c.set('shinL', Math.max(0, s) * 1.3); c.set('shinR', Math.max(0, -s) * 1.3);
      c.set('armL', -2.7 + s * 0.3, 0, 0.5); c.set('armR', -2.7 - s * 0.3, 0, -0.5); c.setFace('joy'); c.apply(dt, 30);
      if (run && !k.hit && Math.hypot(P.x - k.x, P.z - k.z) < 0.68 && f.hurtPlayer(k.M.damage, 4, 'ground')) k.hit = true;
      if (k.t > 0.45 + 9.5 / k.v || Math.abs(k.z) > 8.1) k.on = c.group.visible = k.lane.visible = false;
    }
  }
}
