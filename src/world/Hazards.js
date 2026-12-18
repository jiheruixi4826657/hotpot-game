import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { Batch, ball, box, pill } from './geo.js';
import { backOut, rand } from '../core/utils.js';

/** 走道上的水漬與「小心地滑」立牌：踩到會打滑，跳過去就沒事。數量由難度階段決定。 */
export class Hazards {
  constructor(scene, material) {
    const s = new THREE.Shape(), k = 30;
    for (let i = 0; i <= k; i++) { const a = (i / k) * Math.PI * 2, r = 0.52 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.15, Math.sin(a) * r); }
    const water = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: '#7fd0f2', roughness: 0.05, transparent: true, opacity: 0.78, depthWrite: false });
    const sign = new Batch();
    for (const q of [1, -1]) sign.add(box(0.26, 0.46, 0.02, 0.008), '#ffd21f', [0, 0.225, q * 0.075], [-q * 0.3, 0, 0]).add(pill(0.02, 0.12, 8), '#2b2422', [0, 0.27, q * 0.078], [-q * 0.3, 0, 0]).add(ball(0.024, 8, 6), '#2b2422', [0, 0.15, q * 0.112]);
    const signGeo = sign.build();
    this.items = Array.from({ length: GAME.hazards.max }, () => {
      const g = new THREE.Group(), w = new THREE.Mesh(water, mat), m = new THREE.Mesh(signGeo, material);
      w.position.y = 0.016; w.receiveShadow = true; m.position.set(0.62, 0, -0.1); m.castShadow = true;
      g.add(w, m); g.visible = false; scene.add(g);
      return { g, on: false, t: 0, life: 0 };
    });
    this.count = 0; this.next = 0;
  }

  reset() { this.count = 0; this.next = 2; for (const h of this.items) { h.on = false; h.g.visible = false; } }

  _place(h, player) {
    const H = GAME.hazards;
    for (let i = 0; i < 24; i++) {
      const x = rand(...H.x), z = rand(...H.z);
      if (Math.hypot(x - player.x, z - player.z) < 1.8 || this.blocked?.(x, z)) continue;
      if (this.items.some(o => o.on && Math.hypot(o.g.position.x - x, o.g.position.z - z) < 1.9)) continue;
      h.g.position.set(x, 0, z); h.g.rotation.y = rand(-0.5, 0.5);
      h.on = true; h.t = 0; h.life = rand(...H.life); h.g.visible = true;
      return;
    }
  }

  /** 清潔阿姨擦掉一灘 */
  wipe(h) { h.t = Math.max(h.t, h.life - 0.4); }

  /** 回傳 true 代表玩家這一刻踩到水漬 */
  update(dt, player, ticking) {
    let hit = false, on = 0;
    for (const h of this.items) {
      if (!h.on) continue;
      on++;
      if (ticking) h.t += dt;
      const k = Math.min(h.t / 0.4, (h.life - h.t) / 0.4);
      h.g.scale.setScalar(Math.max(0.001, backOut(Math.min(1, k))));
      if (h.t >= h.life) { h.on = false; h.g.visible = false; continue; }
      if (k >= 1 && player.y < 0.1 && Math.hypot(player.x - h.g.position.x, player.z - h.g.position.z) < GAME.hazards.radius) hit = true;
    }
    this.next -= dt;
    if (ticking && on < this.count && this.next <= 0) { this.next = 1.6; const h = this.items.find(o => !o.on); if (h) this._place(h, player); }
    return hit;
  }
}
