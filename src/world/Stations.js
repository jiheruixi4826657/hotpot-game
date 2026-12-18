import * as THREE from 'three';
import { Batch, box, cyl } from './geo.js';
import { Hotpot } from './Hotpot.js';
import { orderSprite, stationTexture } from './orderArt.js';

const X = [-1.45, 0.55, 2.55], Z = -6.45, BACK = 0.95;

/** 三座換口味台：踩上圓圈就自動換。對打與選單時收起。 */
export class Stations {
  constructor(root, material, assets, branch) {
    this.group = new THREE.Group(); root.add(this.group);
    this.need = null;
    this.list = Object.entries(branch.flavors).map(([id, f], i) => {
      const x = X[i], g = new THREE.Group(); g.position.set(x, 0, Z);
      const flat = (a, b, color, opacity) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.position.y = 0.026; return m; };
      const disc = flat(0, 0.7, f.color, 0.75), rim = flat(0.72, 0.84, '#ffffff', 0.95);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 2.6, 32, 1, true), new THREE.MeshBasicMaterial({ color: f.color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.y = 1.3;
      const stand = new Batch().add(box(0.8, 0.72, 0.5, 0.04), '#fff3e0', [0, 0.36, -BACK]).add(box(0.84, 0.06, 0.54, 0.02), f.color, [0, 0.74, -BACK]).add(cyl(0.025, 0.025, 1.1, 10), '#3a3338', [0, 1.3, -BACK - 0.2]).mesh(material);
      const sample = new Hotpot(assets, branch.vessel); sample.setFlavor(id); sample.group.position.set(0, 0.77, -BACK + 0.02); sample.group.scale.setScalar(1.15);
      const sign = orderSprite(); sign.material.map = stationTexture(f, branch.unit, branch.swap); sign.material.depthTest = true; sign.visible = true; sign.position.set(0, 1.98, -BACK - 0.1); sign.scale.set(1.5, 1.055, 1);
      g.add(disc, rim, beam, stand, sample.group, sign);
      this.group.add(g);
      return { id, f, x, g, rim, beam, sample, sign, k: 0 };
    });
  }
  /** 每座台子後面的小櫃子，給碰撞用 */
  get boxes() { return X.map((x, i) => (i ? [x, Z - BACK, 0.42, 0.27, 0.8] : [x - 0.32, Z - BACK, 0.74, 0.27, 0.8])); } // 第一座往左延伸到櫃台，縫隙不會卡人
  set visible(v) { this.group.visible = v; }

  /** 玩家踩到哪一座；沒有則回傳 null */
  hit(p) { for (const s of this.list) if (Math.hypot(p.x - s.x, p.z - Z) < 0.78 && p.y < 0.5) return s.id; return null; }

  /** held：手上的口味；need：眼前客人要的口味（會亮起光柱） */
  update(dt, time, held, need, dist) {
    for (const s of this.list) {
      const want = need === s.id && held !== s.id;
      s.k += ((want ? 1 : 0) - s.k) * Math.min(1, dt * 8);
      s.beam.material.opacity = s.k * (0.3 + Math.sin(time * 6) * 0.1); s.beam.visible = s.k > 0.02;
      s.rim.material.color.set(held === s.id ? '#ffc531' : '#ffffff'); s.rim.scale.setScalar(1 + s.k * 0.1 * Math.sin(time * 7));
      s.sample.group.rotation.y = time * 0.5;
      const z = Math.min(1.4, Math.max(0.95, dist / 8)) * (1 + s.k * 0.14 + s.k * 0.06 * Math.sin(time * 7)); // 離得遠時放大招牌
      s.sign.scale.set(1.5 * z, 1.055 * z, 1); s.sign.position.y = 1.5 + 0.53 * z;
    }
  }
}
