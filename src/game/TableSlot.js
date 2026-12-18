import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { Customer } from '../characters/Customer.js';
import { Hotpot } from '../world/Hotpot.js';
import { TABLE_TOP } from '../world/Restaurant.js';
import { orderSprite, orderTexture } from '../world/orderArt.js';
import { backOut, clamp, lerp, pick, rand, smooth, weightedPick } from '../core/utils.js';

const V = new THREE.Vector3(), UP = new THREE.Vector3(), Q = new THREE.Quaternion(), FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);

const RING_SEG = 60;
let ringBack = null;
/** 圖示外圈的耐心倒數 */
function buildRing() {
  ringBack ??= { g: new THREE.RingGeometry(0.275, 0.365, 48), m: new THREE.MeshBasicMaterial({ color: '#2a2024', side: THREE.DoubleSide }) };
  const group = new THREE.Group(), back = new THREE.Mesh(ringBack.g, ringBack.m);
  const bar = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.35, RING_SEG, 1, Math.PI / 2, Math.PI * 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  bar.position.z = 0.006;
  group.add(back, bar);
  group.visible = false;
  return { group, bar };
}

/**
 * 一張餐桌：empty → arriving → waiting → busy（店員操作中）→ eating / reacting → leaving → empty
 * 客人、鍋子、圖示都重複使用，不會在遊戲中新建。
 */
export class TableSlot {
  constructor(scene, material, assets, iconGeos, layout, branch) {
    this.branch = branch; this.flavors = Object.keys(branch.flavors); this.order = null;
    const { x, z } = layout;
    this.x = x; this.z = z;
    this.layout = layout;
    this.hob = new THREE.Vector3(x, TABLE_TOP + 0.01, z); // 鍋子落點：主要客人面前的電磁爐
    this.center = new THREE.Vector3(x, TABLE_TOP, z);
    this.seats = layout.seats.map(s => new Customer(scene, material, assets, s.x, s.z, s.yaw, branch.vessel));
    this.pot = new Hotpot(assets, branch.vessel);
    this.pot.group.visible = false;
    scene.add(this.pot.group);
    this.iconGeos = iconGeos;
    this.icon = new THREE.Mesh(iconGeos.normal, material);
    this.icon.visible = false;
    scene.add(this.icon);
    this.ring = buildRing();
    scene.add(this.ring.group);
    this.tag = orderSprite(); // 要哪個口味
    scene.add(this.tag);
    this.waited = 0;
    this.flight = null;
    this.state = 'empty';
    this.timer = 0;
    this.hot = 0;
    this.rules = { patience: GAME.patience.seconds, weights: GAME.customers.weights, respawn: 1, niceCalm: 0 }; // 由 Game 換成當前難度
    this.limit = this.rules.patience;
  }

  get waiting() { return this.state === 'waiting'; }
  get guests() { return this.seats.filter(c => c.present); }
  get lead() { return this.seats[this.leadIndex]; }

  clear() {
    this.seats.forEach(c => c.leave());
    this.pot.group.visible = false;
    this.icon.visible = this.ring.group.visible = this.tag.visible = false; this.order = null;
    this.waited = 0; this.vip = false; this.regular = null;
    this.flight = null; this.state = 'empty'; this.timer = 0;
  }

  arrive(type) {
    this.clear();
    this.regular = type ? null : this.pickRegular?.() || null; // 熟客上門
    type ??= this.regular?.type ?? weightedPick(this.rules.weights);
    this.limit = this.rules.patience; // 入座時決定耐心，途中升級不影響已坐下的客人
    this.type = type;
    this.order = type === 'nasty' ? null : pick(this.flavors); // 奧客不用管口味，潑就對了
    this.warned = false;
    this.leadIndex = Math.random() < 0.5 ? 0 : 1;
    const [hx, hz] = this.layout.hobs[this.leadIndex];
    this.hob.x = hx; this.hob.z = hz;
    this.lead.sit(type, null, this.regular?.look);
    if (!this.regular && Math.random() < GAME.customers.companionChance) this.seats[1 - this.leadIndex].sit(type, this.lead.look);
    this.icon.geometry = this.iconGeos[type];
    this.setScale(0.001);
    this.state = 'arriving'; this.timer = 0;
    this.onArrive?.(this);
  }

  /** 剩餘耐心 0～1；不會變臉的客人為 null */
  get patience() { return GAME.patience.turns[this.type] && !this.vip && !(this.type === 'nice' && this.rules.niceCalm) ? Math.max(0, 1 - this.waited / this.limit) : null; }

  /** 等太久：原地換成另一種客人，重新計時 */
  turnInto(type) {
    const n = this.guests.length;
    this.regular = null;
    this.type = type; if (type === 'nasty') this.order = null;
    this.limit = this.rules.patience;
    this.waited = 0; this.warned = false;
    this.lead.sit(type);
    if (n > 1) this.seats[1 - this.leadIndex].sit(type, this.lead.look);
    this.icon.geometry = this.iconGeos[type];
  }

  /** 安撫：恢復幾秒耐心 */
  soothe(sec) { if (this.waiting && this.patience !== null) { this.waited = Math.max(0, this.waited - sec); this.warned = false; } }

  /** 突發事件：美食部落客 */
  makeVip() { this.arrive('nice'); this.vip = true; this.icon.geometry = this.iconGeos.vip; }
  /** 立刻離席（事件結束） */
  dismiss() { if (this.waiting) { this.state = 'leaving'; this.timer = 0.35; } }

  setScale(s) { for (const c of this.seats) c.group.scale.setScalar(s); }
  mood(m) { this.guests.forEach(c => c.setMood(m)); }

  /** 鍋子從托盤飛向桌面 */
  serveFrom(pos, flavor = this.rules.held) { this.pot.setFlavor(flavor); this.flight = { kind: 'serve', t: 0, from: pos.clone(), dur: 0.46 }; this._launch(pos); }
  /** 奧客限定：湯潑完，連鍋子也飛過去扣在頭上 */
  throwPot(pos) { this.pot.setFlavor(this.rules.held); this.flight = { kind: 'head', t: 0, from: pos.clone(), dur: 0.36 }; this._launch(pos); this.pot.full = false; }
  _launch(pos) { const g = this.pot.group; g.visible = true; g.position.copy(pos); g.rotation.set(0, 0, 0); g.scale.setScalar(1); this.pot.full = true; this.pot.slosh(0, 0); }

  served() { this.state = 'eating'; this.timer = rand(...GAME.customers.eatSeconds) * (this.rules.eat || 1); this.mood('happy'); this.icon.visible = false; }
  spilled() {
    this.state = 'reacting'; this.timer = GAME.customers.reactSeconds; this.icon.visible = false;
    for (const c of this.guests) c.hat.setFlavor(this.rules.held || this.flavors[0]);
    for (const c of this.guests) c.soak(!(this.type === 'nasty' && c === this.lead));
    this.mood({ normal: 'shock', nasty: 'rage', nice: 'sad' }[this.type]);
  }

  update(dt, time, player, camYaw, active, cam, ticking) {
    if (this.freeze) { // 對打時當觀眾
      for (const c of this.seats) c.update(dt, player);
      this.icon.visible = this.ring.group.visible = this.tag.visible = false;
      return;
    }
    this.timer += this.state === 'arriving' ? dt : -dt;
    switch (this.state) {
      case 'empty': if (this.timer <= 0) this.arrive(); break;
      case 'arriving': this.setScale(Math.max(0.001, backOut(this.timer / 0.45))); if (this.timer >= 0.45) { this.setScale(1); this.state = 'waiting'; } break;
      case 'waiting':
        if (!ticking || this.patience === null) break;
        this.waited += dt; // 店員正在這桌上餐時（busy）不會扣耐心
        if (!this.warned && this.limit - this.waited < GAME.patience.warnSeconds) { this.warned = true; this.onHurry?.(this); }
        if (this.waited >= this.limit) this.onTurn?.(this);
        break;
      case 'eating':
        for (const c of this.guests) if (c.mood === 'happy' && c.t > 1.6) c.setMood('eat');
        if (this.timer <= 0) { this.state = 'leaving'; this.timer = 0.35; } break;
      case 'reacting': if (this.timer <= 0) { this.state = 'leaving'; this.timer = 0.35; } break;
      case 'leaving': {
        const k = clamp(this.timer / 0.35, 0.001, 1);
        this.setScale(k); this.pot.group.scale.setScalar(k);
        if (this.timer <= 0) { this.onLeave?.(this); this.clear(); this.timer = rand(...GAME.customers.respawnSeconds) * this.rules.respawn; }
        break;
      }
    }
    for (const c of this.seats) c.update(dt, player);
    if (this.flight) this._fly(dt);

    const show = this.state === 'waiting' || this.state === 'busy';
    this.icon.visible = show;
    const left = show && ticking ? this.patience : null, urgent = left !== null && left * this.limit < GAME.patience.warnSeconds;
    for (const c of this.seats) c.urgent = urgent;
    this.ring.group.visible = left !== null;
    this._order(show && ticking && !active, time, cam);
    if (show) {
      this.hot = lerp(this.hot, active ? 1 : 0, 1 - Math.exp(-12 * dt));
      const tagged = !!this.order && !active, small = tagged ? 0.7 : 1; // 有點餐牌時，圖示縮小放在牌子下面
      this.icon.position.set(this.x, (tagged ? 1.8 : 2.02) + Math.sin(time * 2.6 + this.x) * 0.05, this.z);
      this.icon.rotation.y = camYaw + Math.sin(time * 1.8 + this.z) * 0.3;
      const beat = this.type === 'nasty' ? 1 + Math.max(0, Math.sin(time * 9)) * 0.12 : 1;
      // 圖示太靠近鏡頭時縮小，避免擋住畫面
      const near = clamp((this.icon.position.distanceTo(cam) - 1.6) / 1.8, 0.001, 1);
      this.icon.scale.setScalar((1 + this.hot * 0.35) * beat * near * small);
      if (left !== null) {
        const r = this.ring;
        r.group.position.copy(this.icon.position); r.group.rotation.set(0, camYaw, 0);
        r.group.scale.setScalar((1 + this.hot * 0.35) * near * small * (urgent ? 1 + Math.abs(Math.sin(time * 7)) * 0.16 : 1));
        r.bar.geometry.setDrawRange(0, Math.ceil(left * RING_SEG) * 6);
        r.bar.material.color.set(urgent ? '#e8352a' : left < 0.6 ? '#ffb52e' : '#3fbf6f');
        if (urgent) this.icon.rotation.z = Math.sin(time * 30) * 0.12; else this.icon.rotation.z = 0;
      } else this.icon.rotation.z = 0;
    }
  }

  /** 點餐牌：永遠面向鏡頭、離得遠也看得清楚；手上的口味符合時加金框並跳動 */
  _order(on, time, cam) {
    const s = this.tag;
    s.visible = on && !!this.order;
    if (!s.visible) return;
    const match = this.rules.held === this.order, f = this.branch.flavors[this.order];
    const tex = orderTexture(this.order, f, this.branch.unit, match);
    if (s.material.map !== tex) { s.material.map = tex; s.material.needsUpdate = true; }
    const d = s.position.set(this.x, 2.02, this.z).distanceTo(cam), z = clamp(d / 6.2, 0.66, 1.7) * clamp((d - 1.2) / 1.2, 0.001, 1) * (match ? 1.12 + Math.sin(time * 6) * 0.05 : 1);
    s.scale.set(1.12 * z, 0.455 * z, 1);
    s.position.y = 2.06 + 0.24 * z + (match ? Math.abs(Math.sin(time * 5)) * 0.08 : 0);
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
