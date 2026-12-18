import * as THREE from 'three';
import { EVENTS } from '../config/extras.js';
import { GAME } from '../config/game.js';
import { damp, pick, rand, weightedPick } from '../core/utils.js';

/** 突發事件：停電、美食部落客、瓦斯沒了。一次只發生一件，限時結束。 */
export class RandomEvents {
  constructor(game) {
    this.g = game;
    this.light = 1;
    const [x, z] = EVENTS.list.gas.spot;
    this.spot = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#3fd07f', transparent: true, opacity: 0.8, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 40).rotateX(-Math.PI / 2), mat);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.4, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#3fd07f', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.y = 0.03; this.beam.position.y = 1.2;
    this.spot.add(ring, this.beam); this.spot.position.set(x, 0, z); this.spot.visible = false;
    game.scene.add(this.spot);
    this.reset();
  }

  reset() { this.id = null; this.left = 0; this.wait = null; this.table = null; this.last = null; this.spot.visible = false; this.target = 1; }
  /** 沒有瓦斯時不能上餐 */
  get noGas() { return this.id === 'gas'; }
  get dark() { return this.id === 'blackout'; }

  begin(id) {
    const g = this.g, e = id === 'gas' ? g.branch.gas : EVENTS.list[id];
    if (id === 'vip') {
      const free = g.tables.filter(t => t.state === 'empty' || t.waiting);
      if (!free.length) return false;
      this.table = pick(free); this.table.makeVip();
    }
    this.id = this.last = id; this.left = EVENTS.seconds;
    if (id === 'blackout') this.target = 0;
    if (id === 'gas') this.spot.visible = true;
    g.ui.event(e.name, e.text);
    g.audio.play('levelUp');
    return true;
  }

  end(ok, message) {
    if (this.id === 'vip' && !ok && this.table?.vip) { this.table.vip = false; this.table.dismiss(); }
    this.id = null; this.table = null; this.spot.visible = false; this.target = 1;
    this.wait = rand(...EVENTS.gap);
    this.g.ui.event(null);
    if (message) this.g.ui.toast(message, 0);
  }

  /** 上餐結果回報：回傳額外分數與工資 */
  onServe(table, miss, stats) {
    if (table.vip) {
      table.vip = false;
      const e = EVENTS.list.vip;
      if (miss) { this.end(true, '部落客被潑了，準備上新聞！'); return { points: e.fail, text: '負評上新聞！' }; }
      stats.vips++; this.end(true, '部落客給了五星推薦！');
      return { points: e.points, money: e.money, text: '五星推薦！' };
    }
    if (this.dark && !miss) { stats.darkServes++; return { double: true }; }
    return null;
  }

  update(dt, ticking, player) {
    const g = this.g;
    this.light = damp(this.light, this.target, 5, dt);
    if (Math.abs(this.light - (this._l ?? 1)) > 0.002) { this._l = this.light; g.world.light(this.light); }
    const sp = g.world.spot;
    if (g.state !== 'fight') { sp.intensity = (1 - this.light) * 26; sp.position.set(player.x, 2.3, player.z); sp.color.set('#ffd9a0'); }
    if (this.spot.visible) this.beam.material.opacity = 0.16 + Math.sin(g.time * 5) * 0.08;
    if (!ticking) return;
    if (!this.id) {
      if (g.stats.level < EVENTS.minLevel) return;
      this.wait ??= rand(...EVENTS.firstDelay);
      this.wait -= dt;
      if (this.wait <= 0 && g.state === 'playing' && (g.stats.endless || g.stats.score < GAME.targetScore - 25)) {
        const w = {}; for (const k in EVENTS.list) if (k !== this.last) w[k] = EVENTS.list[k].weight;
        if (!this.begin(weightedPick(w))) this.wait = 2;
      }
      return;
    }
    this.left -= dt;
    g.ui.eventTime(Math.max(0, this.left / EVENTS.seconds));
    if (this.id === 'gas' && Math.hypot(player.x - this.spot.position.x, player.z - this.spot.position.z) < 0.85) { g.stats.gasFixed++; g.audio.play('upgrade'); g.fx.sparkle(player, 24, 4); this.end(true, g.branch.gas.done); return; }
    if (this.left <= 0 && !(this.id === 'vip' && this.table?.state === 'busy')) this.end(false, { blackout: '電來了！', vip: '部落客等不到餐，離開了', gas: g.branch.gas.late }[this.id]);
  }
}
