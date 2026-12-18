import * as THREE from 'three';
import { HELPERS } from '../config/extras.js';
import { LOOKS, buildLook } from '../characters/looks.js';
import { Character } from '../characters/Character.js';
import { Hotpot } from '../world/Hotpot.js';
import { angleDelta, clamp, pick } from '../core/utils.js';

const HOME = { runner: [-2.2, -5.1], cleaner: [3.35, -6.3], host: [3.3, -5.1] };
const SPEED = 2.6;

/** 同事幫手：會在店裡實際走動的 3D 角色，各自定時工作。 */
export class Helpers {
  constructor(game, assets) {
    this.g = game;
    this.list = HELPERS.map(h => ({ def: h, x: HOME[h.id][0], z: HOME[h.id][1], yaw: 0, t: 0, phase: 0, job: null, act: 0, go: 0 }));
    this.assets = assets;
  }

  /** 第一次上班才建立模型 */
  _body(h) {
    if (h.pot && h.vessel !== this.g.branch.vessel) { h.char.group.remove(h.pot.group); h.vessel = this.g.branch.vessel; h.pot = new Hotpot(this.assets, h.vessel); h.pot.group.position.set(0, 0.98, 0.36); h.char.group.add(h.pot.group); }
    if (h.char) return;
    h.char = new Character(buildLook(LOOKS.helpers[h.def.id]), this.g.skin);
    this.g.scene.add(h.char.group);
    if (h.def.id === 'runner') { h.pot = new Hotpot(this.assets, this.g.branch.vessel); h.vessel = this.g.branch.vessel; h.pot.group.position.set(0, 0.98, 0.36); h.char.group.add(h.pot.group); }
  }

  reset() {
    for (const h of this.list) {
      const on = h.on = this.g.progress.working(h.def.id);
      if (on) this._body(h);
      if (h.char) h.char.group.visible = on;
      [h.x, h.z] = HOME[h.def.id]; h.t = h.def.every * 0.5; h.job = null; h.act = 0; h.yaw = 0;
    }
  }
  hide() { for (const h of this.list) if (h.char) h.char.group.visible = false; }

  _findJob(h) {
    const g = this.g, open = g.tables.filter(t => t.waiting && !t.vip);
    if (h.def.id === 'runner') {
      const t = open.filter(x => x.type === 'normal' && !x.regular && x !== g.active).sort((a, b) => (a.patience ?? 1) - (b.patience ?? 1))[0];
      return t && { table: t };
    }
    if (h.def.id === 'host') {
      const t = open.filter(x => x.patience !== null && x.patience < 0.75).sort((a, b) => a.patience - b.patience)[0];
      return t && { table: t };
    }
    const w = g.hazards.items.filter(x => x.on && x.life - x.t > 2.5);
    return w.length ? { water: pick(w) } : null;
  }

  _valid(j) { return j.table ? j.table.waiting && !j.table.vip : j.water.on; }

  _do(h) {
    const g = this.g, j = h.job;
    h.act = 0.9;
    if (h.def.id === 'runner') {
      const p = new THREE.Vector3(h.x, 1, h.z);
      j.table.serveFrom(p, j.table.order || undefined); j.table.served();
      g.stats.score++; g.stats.helped++;
      g.ui.float(new THREE.Vector3(j.table.x, 1.5, j.table.z), { text: '工讀生送餐', points: 1, kind: 'good' }, 0);
      g.showScore(); g.checkLevel();
    } else if (h.def.id === 'host') {
      j.table.soothe(10);
      g.ui.say(j.table.lead, pick(['好啦，我再等等', '有人關心真好～', '謝謝你來問']), j.table.type, 1.8);
      g.fx.sparkle(new THREE.Vector3(j.table.x, 1.2, j.table.z), 14, 2.4);
    } else { g.hazards.wipe(j.water); g.fx.sparkle(new THREE.Vector3(h.x, 0.1, h.z), 10, 1.6); }
    h.t = h.def.every; h.job = null;
  }

  update(dt, ticking, time) {
    for (const h of this.list) {
      if (!h.on || !h.char.group.visible) continue;
      if (ticking) h.t -= dt;
      h.act = Math.max(0, h.act - dt);
      if (!h.job && h.t <= 0 && h.act <= 0 && ticking) h.job = this._findJob(h);
      if (h.job && !this._valid(h.job)) h.job = null;
      let to = HOME[h.def.id];
      if (h.job) { const j = h.job; to = j.table ? [j.table.x > 0 ? 3.15 : -2.65, j.table.z] : [j.water.g.position.x + 0.5, j.water.g.position.z]; }
      // 先沿走道移動，再靠到桌邊，不會穿過桌椅
      const lane = this.g.branchId === 'tea' ? (h.x < 0.35 ? -1.6 : 2.2) : clamp(h.x, -2.3, 2.9), dz = to[1] - h.z, dx = to[0] - h.x;
      let vx = 0, vz = 0;
      if (Math.abs(dz) > 0.12) { vz = Math.sign(dz); vx = clamp((lane - h.x) * 3, -1, 1); } else if (Math.abs(dx) > 0.12) vx = Math.sign(dx);
      const move = h.act <= 0 && (ticking || !h.job) && (vx || vz);
      if (move) { const l = Math.hypot(vx, vz), s = Math.min(SPEED * dt, Math.abs(dz) > 0.12 ? Math.abs(dz) : Math.abs(dx)); h.x += (vx / l) * s; h.z += (vz / l) * s; }
      else if (h.job && h.act <= 0 && ticking) this._do(h);
      h.go += ((move ? 1 : 0) - h.go) * Math.min(1, dt * 10);
      const face = move ? Math.atan2(vx, vz) : h.act > 0 ? (to[0] === HOME[h.def.id][0] ? h.yaw : Math.atan2(dx, dz)) : 0;
      h.yaw += angleDelta(h.yaw, face) * (1 - Math.exp(-9 * dt));
      this._pose(h, dt, time);
    }
  }

  _pose(h, dt, time) {
    const c = h.char, k = h.go; h.phase += dt * 8.2 * k;
    const s = Math.sin(h.phase);
    c.group.position.set(h.x, 0, h.z); c.group.rotation.y = h.yaw;
    c.begin();
    c.hips.y = Math.abs(Math.cos(h.phase)) * 0.03 * k; c.set('spine', 0.04 * k); c.set('head', 0, Math.sin(time * 0.8 + h.def.every) * 0.3 * (1 - k), 0);
    c.set('legL', -s * 0.6 * k, 0, 0.03); c.set('legR', s * 0.6 * k, 0, -0.03); c.set('shinL', Math.max(0, Math.cos(h.phase)) * 0.7 * k); c.set('shinR', Math.max(0, -Math.cos(h.phase)) * 0.7 * k);
    c.setFace('happy');
    if (h.def.id === 'runner') {
      h.pot.group.visible = h.act <= 0 && (h.t < 3 || !!h.job);
      if (h.pot.group.visible || h.act > 0.4) for (const [n, q] of [['L', 1], ['R', -1]]) { c.set('arm' + n, h.act > 0.4 ? -1.2 : -0.55, 0, q * 0.05); c.set('fore' + n, h.act > 0.4 ? -0.4 : -1.1); }
      else { c.set('armL', s * 0.5 * k, 0, 0.1); c.set('armR', -s * 0.5 * k, 0, -0.1); }
    } else if (h.def.id === 'cleaner' && h.act > 0) { // 蹲下擦地
      c.hips.y = -0.3; c.set('legL', -1.5, 0, 0.2); c.set('legR', -1.5, 0, -0.2); c.set('shinL', 2); c.set('shinR', 2); c.set('spine', 0.7); c.set('armR', -1.2, 0, Math.sin(time * 14) * 0.4); c.set('armL', -0.6, 0, 0.2);
    } else if (h.def.id === 'host' && h.act > 0) { c.set('armR', -2.8, 0, -0.5 + Math.sin(time * 12) * 0.2); c.set('armL', -0.5, 0, 0.1); c.set('spine', 0.15); c.setFace('joy'); }
    else { c.set('armL', s * 0.5 * k, 0, 0.1); c.set('armR', -s * 0.5 * k, 0, -0.1); }
    c.apply(dt, 14);
  }
}
