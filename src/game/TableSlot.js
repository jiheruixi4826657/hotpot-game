import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { Customer } from '../characters/Customer.js';
import { Hotpot } from '../world/Hotpot.js';
import { TABLE_TOP } from '../world/Restaurant.js';
import { backOut, clamp, lerp, rand, smooth, weightedPick } from '../core/utils.js';

const V = new THREE.Vector3(), UP = new THREE.Vector3(), Q = new THREE.Quaternion(), FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);

/**
 * 一張餐桌：empty → arriving → waiting → busy（店員操作中）→ eating / reacting → leaving → empty
 * 客人、鍋子、圖示都重複使用，不會在遊戲中新建。
 */
export class TableSlot {
  constructor(scene, material, assets, iconGeos, layout) {
    const { x, z } = layout;
    this.x = x; this.z = z;
    this.layout = layout;
    this.hob = new THREE.Vector3(x, TABLE_TOP + 0.01, z); // 鍋子落點：主要客人面前的電磁爐
    this.center = new THREE.Vector3(x, TABLE_TOP, z);
    this.seats = layout.seats.map(s => new Customer(scene, material, assets, s.x, s.z, s.yaw));
    this.pot = new Hotpot(assets);
    this.pot.group.visible = false;
    scene.add(this.pot.group);
    this.iconGeos = iconGeos;
    this.icon = new THREE.Mesh(iconGeos.normal, material);
    this.icon.visible = false;
    scene.add(this.icon);
    this.flight = null;
    this.state = 'empty';
    this.timer = 0;
    this.hot = 0;
  }

  get waiting() { return this.state === 'waiting'; }
  get guests() { return this.seats.filter(c => c.present); }
  get lead() { return this.seats[this.leadIndex]; }

  clear() {
    this.seats.forEach(c => c.leave());
    this.pot.group.visible = false;
    this.icon.visible = false;
    this.flight = null; this.state = 'empty'; this.timer = 0;
  }

  arrive(type = weightedPick(GAME.customers.weights)) {
    this.clear();
    this.type = type;
    this.leadIndex = Math.random() < 0.5 ? 0 : 1;
    const [hx, hz] = this.layout.hobs[this.leadIndex];
    this.hob.x = hx; this.hob.z = hz;
    this.lead.sit(type);
    if (Math.random() < GAME.customers.companionChance) this.seats[1 - this.leadIndex].sit(type, this.lead.look);
    this.icon.geometry = this.iconGeos[type];
    this.setScale(0.001);
    this.state = 'arriving'; this.timer = 0;
    this.onArrive?.(this);
  }

  setScale(s) { for (const c of this.seats) c.group.scale.setScalar(s); }
  mood(m) { this.guests.forEach(c => c.setMood(m)); }

  /** 鍋子從托盤飛向桌面 */
  serveFrom(pos) { this.flight = { kind: 'serve', t: 0, from: pos.clone(), dur: 0.46 }; this._launch(pos); }
  /** 奧客限定：湯潑完，連鍋子也飛過去扣在頭上 */
  throwPot(pos) { this.flight = { kind: 'head', t: 0, from: pos.clone(), dur: 0.36 }; this._launch(pos); this.pot.full = false; }
  _launch(pos) { const g = this.pot.group; g.visible = true; g.position.copy(pos); g.rotation.set(0, 0, 0); g.scale.setScalar(1); this.pot.full = true; this.pot.slosh(0, 0); }

  served() { this.state = 'eating'; this.timer = rand(...GAME.customers.eatSeconds); this.mood('happy'); this.icon.visible = false; }
  spilled() {
    this.state = 'reacting'; this.timer = GAME.customers.reactSeconds; this.icon.visible = false;
    for (const c of this.guests) c.soak(!(this.type === 'nasty' && c === this.lead));
    this.mood({ normal: 'shock', nasty: 'rage', nice: 'sad' }[this.type]);
  }

  update(dt, time, player, camYaw, active, cam) {
    this.timer += this.state === 'arriving' ? dt : -dt;
    switch (this.state) {
      case 'empty': if (this.timer <= 0) this.arrive(); break;
      case 'arriving': this.setScale(Math.max(0.001, backOut(this.timer / 0.45))); if (this.timer >= 0.45) { this.setScale(1); this.state = 'waiting'; } break;
      case 'eating':
        for (const c of this.guests) if (c.mood === 'happy' && c.t > 1.6) c.setMood('eat');
        if (this.timer <= 0) { this.state = 'leaving'; this.timer = 0.35; } break;
      case 'reacting': if (this.timer <= 0) { this.state = 'leaving'; this.timer = 0.35; } break;
      case 'leaving': {
        const k = clamp(this.timer / 0.35, 0.001, 1);
        this.setScale(k); this.pot.group.scale.setScalar(k);
        if (this.timer <= 0) { this.onLeave?.(this); this.clear(); this.timer = rand(...GAME.customers.respawnSeconds); }
        break;
      }
    }
    for (const c of this.seats) c.update(dt, player);
    if (this.flight) this._fly(dt);

    const show = this.state === 'waiting' || this.state === 'busy';
    this.icon.visible = show;
    if (show) {
      this.hot = lerp(this.hot, active ? 1 : 0, 1 - Math.exp(-12 * dt));
      this.icon.position.set(this.x, 2.02 + Math.sin(time * 2.6 + this.x) * 0.05, this.z);
      this.icon.rotation.y = camYaw + Math.sin(time * 1.8 + this.z) * 0.3;
      const beat = this.type === 'nasty' ? 1 + Math.max(0, Math.sin(time * 9)) * 0.12 : 1;
      // 圖示太靠近鏡頭時縮小，避免擋住畫面
      const near = clamp((this.icon.position.distanceTo(cam) - 1.6) / 1.8, 0.001, 1);
      this.icon.scale.setScalar((1 + this.hot * 0.35) * beat * near);
    }
  }

  _fly(dt) {
    const f = this.flight, g = this.pot.group;
    f.t += dt;
    const k = clamp(f.t / f.dur, 0, 1), arc = Math.sin(k * Math.PI);
    if (f.kind === 'serve') {
      const e = smooth(k);
      g.position.set(lerp(f.from.x, this.hob.x, e), lerp(f.from.y, this.hob.y, e) + arc * 0.22, lerp(f.from.z, this.hob.z, e));
      const sq = f.t > f.dur ? Math.exp(-(f.t - f.dur) * 9) * Math.cos((f.t - f.dur) * 26) * 0.16 : 0; // 落桌彈性
      if (this.state !== 'leaving') g.scale.set(1 + sq, 1 - sq, 1 + sq);
      this.pot.slosh(Math.sin(f.t * 12) * 0.1 * Math.exp(-f.t * 2), Math.cos(f.t * 11) * 0.1 * Math.exp(-f.t * 2));
    } else {
      this.lead.headPosition(V);
      const head = this.lead.char.b.head;
      head.getWorldQuaternion(Q);
      const up = UP.set(0, 0.5, -0.02).applyQuaternion(Q);
      V.add(up);
      const e = smooth(k);
      g.position.set(lerp(f.from.x, V.x, e), lerp(f.from.y, V.y, e) + arc * 0.75, lerp(f.from.z, V.z, e));
      if (k < 1) g.rotation.set(Math.PI * 3 * e, 0, 0);
      else g.quaternion.copy(Q).multiply(FLIP);
      if (this.state !== 'leaving') g.scale.setScalar(1 + e * 0.16);
    }
  }
}
