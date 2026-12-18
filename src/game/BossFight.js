import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { BOSSES } from '../config/bosses.js';
import { BossProps, shotGeometries } from './bossProps.js';
import { Batch, ball, box } from '../world/geo.js';
import { Character } from '../characters/Character.js';
import { lookGeometry } from '../characters/Customer.js';
import { LOOKS } from '../characters/looks.js';
import { angleDelta, clamp, damp, lerp, rand, smooth, weightedPick } from '../core/utils.js';

const V = new THREE.Vector3(), L = new THREE.Vector3(), UP = new THREE.Vector3();
const AX = new THREE.Vector3(1, 0, 0), LIE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
const LANE = 0.35;
const SKIP_TO = 4.9, READY_AT = 5.1, FIGHT_AT = 6.2;

/**
 * 超級奧客（四位輪替，資料在 config/bosses.js）：登場動畫 → 3D 對打 → 勝負。
 * 對打是俯視 3D：在原本的整間餐廳裡自由移動，桌椅都是掩體，滑鼠可轉視角。
 */
export class BossFight {
  constructor(game) {
    this.g = game;
    const scene = game.scene;
    this.char = new Character(lookGeometry(LOOKS.boss), game.skin);
    this.group = this.char.group;
    this.group.visible = false;
    scene.add(this.group);
    this.handle = { present: true, headPosition: o => this.char.b.head.getWorldPosition(o).setY(o.y + 0.25) }; // 給對話框定位
    this.bruises = this._bruises();

    this.shots = shotGeometries();
    const star = this.shots.star, starMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#6a4a20', emissiveIntensity: 0.5 });
    this.stars = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(star, starMat); m.castShadow = true; m.visible = false; scene.add(m); return { m, on: false, vx: 0, vz: 0, t: 0 }; });
    const flat = (a, b, color) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); m.position.y = 0.03; m.visible = false; scene.add(m); return m; };
    this.wave = flat(0.86, 1, '#ff5a3c');
    this.mark = flat(0.82, 1, '#ff2f1f');
    // 衝撞路線預告
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, opacity: 0.4, depthWrite: false }));
    this.lane.position.y = 0.028; this.lane.rotation.order = 'YXZ'; this.lane.visible = false; scene.add(this.lane);
    this.props = new BossProps(this, scene);
    this.phase = 'off';
  }

  /** 鼻青臉腫：挨越多拳，臉上傷越多 */
  _bruises() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const add = list => { const b = new Batch(); list.forEach(a => b.add(...a)); const m = new THREE.Mesh(b.build(), mat); m.visible = false; this.char.b.head.add(m); return m; };
    const eye = s => [ball(0.062, 14, 10), '#6b3d8f', [s * 0.088, 0.232, 0.196], [0, s * 0.3, 0], [1, 1.05, 0.5]];
    return [
      add([[ball(0.052, 14, 10), '#f0372a', [0, 0.184, 0.246]]]),
      add([eye(1)]),
      add([[ball(0.075, 14, 10), '#f58f70', [-0.1, 0.42, 0.14]], [box(0.11, 0.032, 0.02, 0.008), '#fff3e0', [-0.1, 0.445, 0.208], [-0.4, 0, 0.6]], [box(0.11, 0.032, 0.02, 0.008), '#fff3e0', [-0.1, 0.445, 0.21], [-0.4, 0, -0.6]]]),
      add([eye(-1)]),
      add([[ball(0.085, 14, 10), '#f0685a', [0.17, 0.13, 0.14], [0, 0, 0], [0.9, 0.8, 0.8]], [ball(0.085, 14, 10), '#f0685a', [-0.17, 0.13, 0.14], [0, 0, 0], [0.9, 0.8, 0.8]]]),
    ];
  }

  // ───────── 開始／結束 ─────────
  begin(practice = false, id = 'king') {
    this.id = BOSSES[id] ? id : 'king';
    const g = this.g, A = GAME.boss, D = this.def = BOSSES[this.id];
    this.MV = D.moves; this.scale = D.scale;
    this.char.setGeometry(lookGeometry(LOOKS[D.look])); this.group.scale.setScalar(D.scale);
    for (const s of this.stars) s.m.geometry = this.shots[D.shot];
    this.props.use(D);
    this.practice = practice;
    this.mods = g.progress.mods; this.rule = g.progress.modeRule;
    this.combo = 0; this.comboT = 0; this.bestCombo = 0; this.stop = 0; this.ult = null;
    this.P = { hp: A.player.hp, x: LANE, z: -1.5, yaw: 0, act: null, t: 0, hit: false, cd: { soup: 0, kick: 0, punch: 0, roll: 0 }, inv: 0, stun: 0, move: 0, phase: 0, px: 0, pz: 0, rage: 0, y: 0, vy: 0, jumps: 0, revive: this.mods.revive, down: 0, last: '', slow: 0, weak: 0 };
    this.B = { hp: D.hp || A.hp, max: D.hp || A.hp, x: LANE, y: 0, z: 6.9, yaw: Math.PI, act: null, t: 0, hit: false, think: 0.9, down: 0, flinch: 0, rage: false, punched: 0, phase: 0, move: 0, n: 0, immune: false, forced: 0, spin: 0, stretch: 1, whirl: 0, sigs: 0 };
    this.taught = false;
    this.t = 0; this.seconds = 0; this.shake = 0; this.phase = 'enter'; this.said = 0; this.stomp = 0; this.result = null;
    this.yaw = Math.PI; this.tilt = GAME.boss.camera.tilt; this._pos = null; this.roofOff = false;
    this.group.visible = true; this.char.tint = 0;
    for (const b of this.bruises) b.visible = false;
    for (const s of this.stars) { s.on = false; s.m.visible = false; }
    this.wave.visible = this.mark.visible = false;
    this.waveT = -1;
    for (const t of g.tables) {
      t.freeze = true;
      if (!t.waiting && t.state !== 'eating') t.arrive(t.layout.kind === 'booth' ? 'normal' : 'nice');
      t.setScale(1); if (t.state === 'arriving') t.state = 'waiting';
      t.mood('wait');
    }
    g.player.trayRig.visible = true;
    g.player.group.rotation.order = this.group.rotation.order = 'YXZ';
    g.ui.fightBegin(practice, D);
    g.world.setShift(false); g.stations.visible = false;
    g.audio.play('nastyArrive');
    g.audio.playMusic('boss', true);
    g.ui.cine(true);
  }

  /** 清場並把角色姿勢還原 */
  cleanup() {
    const g = this.g, p = g.player;
    this.phase = 'off';
    g.audio.stopMusic();
    this.group.visible = false;
    for (const s of this.stars) { s.on = false; s.m.visible = false; }
    this.wave.visible = this.mark.visible = this.lane.visible = false; this.props.clear(); this.props.hide();
    g.world.roof(true); document.body.classList.remove('finish'); this._hidePots(); g.ui.hits(0);
    for (const t of g.tables) t.freeze = false;
    g.world.setShift(true);
    p.group.rotation.set(0, p.yaw, 0);
    p.pos.y = 0;
    g.world.spot.intensity = 0;
    g.ui.cine(false); g.ui.fightEnd();
  }

  skip() { if (this.phase === 'enter' && this.t > 0.4 && this.t < SKIP_TO) { this.t = SKIP_TO; this.B.z = 1.6; this.g.ui.card(null); } }

  // ───────── 玩家指令 ─────────
  /** 搖桿／鍵盤方向轉成世界座標（依目前鏡頭方向） */
  _dir(ax) { const s = Math.sin(this.yaw), k = Math.cos(this.yaw); return [ax.x * k - ax.y * s, -ax.x * s - ax.y * k]; }
  look(dx, dy) { const k = GAME.camera.sensitivity * this.g.rig.sensitivity, R = GAME.boss.camera.tiltRange; this.yaw -= dx * k; this.tilt = clamp(this.tilt + dy * k * 0.6, R[0], R[1]); }

  action(name) {
    const P = this.P;
    if (name === 'ult') return this.startUlt();
    if (this.phase !== 'fight' || this.ult || P.stun > 0 || P.down > 0 || P.cd[name] > 0) return false;
    if (name === 'jump') { // 習得二段跳時空中可再跳一次
      if (P.act || P.jumps >= (this.mods.doubleJump ? 2 : 1)) return false;
      P.vy = GAME.player.jump.speed * Math.sqrt(1 + this.mods.jump) * (P.jumps ? 0.82 : 1); P.jumps++;
      this.g.audio.play('jump');
      return true;
    }
    if (P.y > 0.05) return false;
    if (P.act && !(name === 'roll' && P.act !== 'roll' && P.hit)) return false; // 出招命中後可立刻用翻滾取消
    const M = GAME.boss.player[name];
    P.act = name; P.t = 0; P.hit = false; P.poured = false; P.evaded = false;
    P.cd[name] = name === 'roll' ? M.cd * (1 - this.mods.rollFast) : M.cd;
    const a = this.g.audio;
    if (name === 'soup') { a.play('spill'); this.g.player.refill(); this.g.player.potScale = 1; this.g.player.play('spill', true); }
    else if (name === 'roll') {
      a.play('roll');
      const ax = this.axis || { x: 0, y: 0 }, l = Math.hypot(ax.x, ax.y);
      // 沒有按方向時往後翻
      const D = Math.max(0.1, this.dist()), [wx, wz] = this._dir(ax);
      const dx = l > 0.2 ? wx / l : (P.x - this.B.x) / D, dz = l > 0.2 ? wz / l : (P.z - this.B.z) / D;
      P.rx = dx; P.rz = dz; P.ryaw = Math.atan2(dx, dz);
    } else if (name === 'kick') a.play('kick'); // 拳頭在命中當下才出聲
    return true;
  }

  /** 怒氣集滿：全店火鍋齊發 */
  startUlt() {
    const P = this.P, B = this.B, g = this.g;
    if (this.phase !== 'fight' || P.rage < 100 || P.down > 0 || P.y > 0.05 || this.ult) return false;
    if (B.immune) { g.ui.toast('他正在滾地，等他停下來再放！', 0); return false; }
    P.rage = 0; P.act = null; P.stun = 0; P.inv = 4; P.px = P.pz = 0;
    this._rest(); this.props.clear(); B.y = 0; B.down = 0; B.stunned = 2.15; this.mark.visible = false; this.waveT = -1; this.wave.visible = false;
    for (const s of this.stars) { s.on = false; s.m.visible = false; }
    this.ult = { t: 0, n: 0, from: g.tables.map(t => new THREE.Vector3(t.hob.x, 0.8, t.hob.z)) };
    for (const t of g.tables) { t.pot.group.visible = true; t.pot.full = true; t.pot.setFlavor(t.flavors[g.tables.indexOf(t) % t.flavors.length]); t.pot.group.rotation.set(0, 0, 0); t.pot.group.scale.setScalar(1.25); }
    g.ui.card(g.branch.ult + '！', '', 1.1);
    g.audio.play('fightStart'); g.audio.play('spill'); this.shake = 1;
    g.buzz(60);
    return true;
  }
  _ult(dt) {
    const U = this.ult, g = this.g, B = this.B;
    U.t += dt;
    g.tables.forEach((t, i) => {
      const p = t.pot.group, a = U.from[i], t0 = 0.75 + i * 0.13, k = clamp((U.t - t0) / 0.38, 0, 1);
      if (!p.visible) return;
      const lift = smooth(U.t / 0.6) * 1.7;
      if (k <= 0) { p.position.set(a.x, a.y + lift + Math.sin(U.t * 9 + i) * 0.05, a.z); p.rotation.y = U.t * 5; return; }
      p.position.set(lerp(a.x, B.x, k), lerp(a.y + 1.7, 1.9, k) + Math.sin(k * Math.PI) * 0.9, lerp(a.z, B.z, k)); p.rotation.set(k * 7, 0, k * 4);
      if (k >= 1) {
        p.visible = false; U.n++;
        V.set(B.x, 1.8, B.z); g.fx.splash(V, 0.4); this.stop = 0.03;
        this.hurtBoss(GAME.boss.rage.potDamage, 'ult');
      }
    });
    if (U.t > 2.5 || this.phase !== 'fight') { this.ult = null; this.P.inv = 0.4; this._hidePots(); }
  }
  _hidePots() { for (const t of this.g.tables) { t.pot.group.visible = false; t.pot.group.scale.setScalar(1); t.pot.group.rotation.set(0, 0, 0); } }
  gain(n) { this.P.rage = Math.min(100, this.P.rage + n); }

  dist() { return Math.hypot(this.P.x - this.B.x, this.P.z - this.B.z); }

  hurtBoss(dmg, kind) {
    const g = this.g, B = this.B;
    if (this.phase !== 'fight' || B.immune) return;
    if (this.P.weak > 0 && kind !== 'ult') dmg = Math.max(1, Math.round(dmg / 2)); // 被殺價：攻擊力剩一半
    B.hp = Math.max(0, B.hp - dmg); this.P.last = kind;
    V.set(B.x, 2.35 + B.y, B.z);
    g.ui.float(V.clone(), { text: { soup: g.branch.vessel === 'cup' ? '潑飲料' : '潑湯', kick: '掃堂腿', punch: '正拳', ult: '' }[kind], points: -dmg, kind: kind === 'soup' || kind === 'ult' ? 'punish' : 'perfect' }, 0);
    this.shake = { soup: 0.9, kick: 0.6, punch: 0.4, ult: 1 }[kind];
    // 打擊感：停格、震動、連擊
    const R = GAME.boss.rage;
    if (kind !== 'ult') { this.stop = GAME.boss.hitStop[kind]; this.gain(R[kind]); }
    this.combo++; this.comboT = GAME.boss.comboSeconds; this.bestCombo = Math.max(this.bestCombo, this.combo);
    g.ui.hits(this.combo); g.buzz({ punch: 15, kick: 30, soup: 45, ult: 25 }[kind]);
    { const D = Math.max(0.1, this.dist()); V.set(B.x + ((this.P.x - B.x) / D) * 0.4, kind === 'kick' ? 0.4 : 1.75, B.z + ((this.P.z - B.z) / D) * 0.4); }
    if (kind === 'ult') { if (this.ult.n % 3 === 1) g.audio.play('customerSplash'); B.flinch = 0.3; this.char.tint = 0.8; }
    else if (kind === 'soup') { g.audio.play('customerSplash'); g.fx.splash(V, 0.75); B.flinch = 0.35; this.char.tint = 0.7; }
    else { if (kind === 'punch') g.audio.play('punch'); g.fx.sparkle(V, 14, 2.6); B.flinch = Math.max(B.flinch, 0.16); }
    if (kind === 'punch') { B.punched++; this.bruises.forEach((b, i) => { b.visible = B.punched >= [1, 3, 5, 7, 9][i]; }); }
    if (this._type() === 'heal' && !B.hit && kind !== 'ult') { // 打斷回血
      this._rest(); B.stunned = 0.9; V.set(B.x, 2.7, B.z); g.ui.float(V.clone(), { text: '打斷！', points: 0, plain: true, kind: 'tip' }, 0);
    }
    if (kind === 'kick' && B.down <= 0 && B.y < 0.3) { // 掃倒：打斷目前招式
      B.act = null; B.lock = false; B.crash = 0; B.dizzy = false; B.stretch = 1; B.down = GAME.boss.player.kick.down; B.t = 0; B.whirl = 0; B.stunned = 0; this.mark.visible = this.lane.visible = this.props.fan.visible = false;
      g.fx.puddle(B.x, B.z);
    }
    if (!B.rage && B.hp / B.max * 100 <= GAME.boss.rageAt && B.hp > 0) { B.rage = true; this.char.tint = 1; g.ui.toast(`${this.def.name}暴怒了！出招變快`, 0); g.audio.play('nastyArrive'); }
    if (B.hp <= 0) this.ko(true);
  }

  /** kind：'ground' 只能跳過、'wave' 跳躍或翻滾都行、其他只能翻滾或走位 */
  hurtPlayer(dmg, push, kind) {
    const g = this.g, P = this.P;
    if (this.phase !== 'fight' || P.down > 0) return false;
    V.set(P.x, 1.95, P.z);
    if (kind && P.y > GAME.boss.moves.rollout.clear) { if (!P.leapt) { P.leapt = true; this.gain(GAME.boss.rage.dodge); g.audio.play('dodge'); V.y += P.y; g.ui.float(V.clone(), { text: '跳過了！', points: 0, kind: 'good', plain: true }, 0); g.fx.sparkle(V, 12, 2); } return false; }
    if (kind !== 'ground' && P.act === 'roll' && P.t < 0.4) { if (!P.evaded) { P.evaded = true; this.gain(GAME.boss.rage.dodge); g.audio.play('dodge'); g.ui.float(V.clone(), { text: '閃過！', points: 0, kind: 'good', plain: true }, 0); g.fx.sparkle(V, 8, 2); } return false; }
    if (P.inv > 0) return false;
    dmg = Math.max(1, Math.round(dmg * this.rule.bossDamage * (1 - this.mods.guard)));
    this.gain(dmg * GAME.boss.rage.hurtPerHp); this.combo = 0; g.ui.hits(0); this.stop = GAME.boss.hitStop.hurt; g.buzz(80);
    P.hp = Math.max(0, P.hp - dmg); P.inv = 0.75; P.stun = 0.3; P.act = null; { const D = Math.max(0.1, this.dist()); P.px = (push * (P.x - this.B.x)) / D; P.pz = (push * (P.z - this.B.z)) / D; }
    g.ui.float(V.clone(), { text: '', points: -dmg, kind: 'bad' }, 0);
    this.shake = 0.8; g.audio.play('step', 9); g.fx.sparkle(V, 10, 2.4);
    if (P.hp <= 0) {
      if (P.revive) { P.hp = P.revive; P.revive = 0; P.inv = 1.8; g.ui.toast('員工魂燃燒！重新站起來', 0); g.audio.play('upgrade'); g.fx.confetti(g.player.pos, 40); }
      else this.ko(false);
    }
    return true;
  }

  ko(won) {
    const g = this.g;
    this.phase = 'ko'; this.t = 0; g.audio.stopMusic(1.8); this.result = { won, hp: this.P.hp, seconds: this.seconds, last: this.P.last, combo: this.bestCombo, id: this.id, name: this.def.name };
    this.ult = null; this._hidePots(); g.ui.flash(); document.body.classList.add('finish'); g.ui.toast('', 0); g.buzz(won ? [60, 40, 120] : 200);
    this.mark.visible = this.wave.visible = this.lane.visible = false; this.waveT = -1; this.props.clear();
    for (const s of this.stars) { s.on = false; s.m.visible = false; }
    g.slow = 0.18; this.shake = 1.4;
    g.ui.card('K.O.', won ? `${this.def.name}退散！` : '店員倒下了…');
    g.audio.play(won ? 'combo' : 'customerSplash', 3);
    if (won) { this.B.down = 9; this.B.act = null; this.B.t = 0; } else { this.P.down = 9; this.P.t = 0; this.P.act = null; }
  }

  // ───────── 每影格 ─────────
  update(dt, axis, time) {
    if (this.phase === 'off') return;
    if (this.stop > 0) { // 命中停格：只更新鏡頭震動
      this.stop -= dt; for (const k in this.P.cd) this.P.cd[k] = Math.max(0, this.P.cd[k] - dt); this._camera(dt); return;
    }
    this.t += dt; this.axis = axis;
    if (this.combo && this.phase === 'fight' && (this.comboT -= dt) <= 0) { this.combo = 0; this.g.ui.hits(0); }
    const g = this.g, P = this.P, B = this.B;
    if (this.phase === 'enter') this._enter(dt);
    else if (this.phase === 'fight') { this.seconds += dt; if (this.ult) this._ult(dt); if (this.phase === 'fight') { this._player(dt, this.ult ? null : axis); if (this.phase === 'fight') this._boss(dt); this._collide(); } }
    else if (this.phase === 'ko') {
      const D = Math.max(0.1, this.dist()), f = Math.max(0, 1.5 - this.t * 2) * dt, ux = ((B.x - P.x) / D) * f, uz = ((B.z - P.z) / D) * f;
      if (this.result.won) { B.x += ux; B.z += uz; } else { P.x -= ux; P.z -= uz; }
      B.y = damp(B.y, 0, 12, dt); P.y = damp(P.y, 0, 12, dt);
      this._collide();
      if (this.t > 2.1) { g.ui.card(null); const r = this.result; this.phase = 'wait'; g.fightDone(r); if (this.phase !== 'wait') return; }
    }
    this._projectiles(dt);
    this._pose(dt, time);
    this._camera(dt);
    g.ui.fight(P, B, this.mods);
  }

  _enter(dt) {
    const g = this.g, B = this.B, t = this.t;
    if (t < 3.2) {
      B.z = lerp(6.9, 2.6, clamp(t / 3, 0, 1)); B.move = 1.6;
      this.stomp -= dt;
      if (this.stomp <= 0) { this.stomp = 0.42; this.shake = Math.max(this.shake, 0.45); g.audio.play('step', 6); for (let i = 0; i < 5; i++) g.fx.puff(B.x + rand(-0.4, 0.4), 0.1, B.z + rand(-0.3, 0.3), 0.5, 0.45, 0.2); }
    } else B.move = 0;
    if (t >= 1.7 && this.said < 1) { this.said = 1; V.copy(g.player.pos); V.y = 2; g.ui.float(V.clone(), { text: '！？', points: 0, plain: true, kind: 'punish' }, 0); g.audio.play('slip'); g.player.emptyPot(); V.set(this.P.x - 0.4, 0.5, this.P.z - 0.5); g.fx.splash(V, 0.3); }
    if (t >= 3.2 && this.said < 2) { this.said = 2; g.ui.card(this.def.name, this.def.intro); this.shake = 1.3; g.audio.play('nastyArrive'); this._roarFx(); }
    if (t >= SKIP_TO) { B.z = damp(B.z, 1.6, 6, dt); if (this.said < 3) { this.said = 3; g.ui.card(null); } }
    if (t >= READY_AT && this.said < 4) { this.said = 4; g.ui.cine(false); g.ui.card('預備…', ''); g.audio.play('click'); }
    if (t >= FIGHT_AT) { this.phase = 'fight'; g.ui.card('開打！', '', 0.8); g.audio.play('fightStart'); }
  }
  _roarFx() { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; this.g.fx.puff(this.B.x + Math.cos(a) * 0.9, 0.2, this.B.z + Math.sin(a) * 0.9, 0.7, 0.5, 0.4); } }

  _player(dt, axis) {
    const g = this.g, P = this.P, B = this.B, C = GAME.boss.player;
    for (const k in P.cd) P.cd[k] = Math.max(0, P.cd[k] - dt);
    P.inv = Math.max(0, P.inv - dt); P.stun = Math.max(0, P.stun - dt); P.slow = Math.max(0, P.slow - dt); P.weak = Math.max(0, P.weak - dt);
    P.x += P.px * dt; P.z += P.pz * dt; { const f = Math.exp(-7 * dt); P.px *= f; P.pz *= f; }
    if (P.y > 0 || P.vy > 0) {
      const J = GAME.player.jump;
      P.vy -= J.gravity * dt; P.y = Math.min(J.maxHeight, P.y + P.vy * dt);
      if (P.y <= 0) { P.y = 0; P.vy = 0; P.jumps = 0; P.leapt = false; g.audio.play('step'); for (let i = 0; i < 4; i++) g.fx.puff(P.x + rand(-0.3, 0.3), 0.08, P.z + rand(-0.3, 0.3), 0.28, 0.3, 0.15); }
    }
    let mx = 0, mz = 0;
    if (P.act === 'roll') {
      P.t += dt;
      const v = C.roll.distance / C.roll.seconds;
      P.x += P.rx * v * dt; P.z += P.rz * v * dt;
      if (P.t >= C.roll.seconds) { P.act = null; P.evaded = false; }
    } else {
      if (P.act) {
        const M = C[P.act]; P.t += dt;
        if (P.act === 'soup' && P.t > 0.12 && !P.poured) { // 湯柱飛出
          P.poured = true; const from = g.player.emptyPot(); from.y += 0.1;
          V.set(B.x, 1.75, B.z); g.fx.jet(from, V, 0.2, 34);
        }
        if (!P.hit && P.t >= M.hit) {
          P.hit = true;
          const d = this.dist(), reach = !B.immune && d < M.range && (B.y < 0.7 || P.act === 'soup');
          if (reach) this.hurtBoss(M.damage + (P.act === 'soup' ? this.mods.soup : P.act === 'punch' ? this.mods.punch : 0), P.act);
          else { if (P.act === 'punch') g.audio.play('slip'); V.set(P.x, 1.9, P.z); g.ui.float(V.clone(), { text: '落空', points: 0, kind: 'bad', plain: true }, 0); }
          if (this.phase !== 'fight') return;
        }
        if (P.t >= M.seconds + 0.1) { P.act = null; P.poured = false; }
      }
      if (axis && P.stun <= 0 && Math.hypot(axis.x, axis.y) > 0.2) {
        const l = Math.max(1, Math.hypot(axis.x, axis.y)), v = C.speed * (1 + this.mods.move) * (P.act ? 0.35 : 1) * (P.slow > 0 ? 0.5 : 1);
        const [wx, wz] = this._dir(axis);
        mx = (wx / l) * v; mz = (wz / l) * v;
        P.x += mx * dt; P.z += mz * dt;
      }
    }
    P.move = damp(P.move, Math.hypot(mx, mz), 12, dt); P.dir = mx * (B.x - P.x) + mz * (B.z - P.z) >= 0 ? 1 : -1;
    if (P.act !== 'roll') P.yaw += angleDelta(P.yaw, Math.atan2(B.x - P.x, B.z - P.z)) * (1 - Math.exp(-14 * dt));
  }

  _boss(dt) {
    const g = this.g, P = this.P, B = this.B, MV = this.MV, D = this.def, sp = B.rage ? GAME.boss.rageSpeed : 1;
    B.flinch = Math.max(0, B.flinch - dt);
    if (!B.rage) this.char.tint = damp(this.char.tint, 0, 1.5, dt);
    if (B.stunned > 0) { B.stunned -= dt; B.move = 0; B.dizzy = true; if (B.stunned <= 0) { B.dizzy = false; B.think = 0.2; } return; }
    if (B.down > 0) { B.down -= dt; B.y = damp(B.y, 0, 12, dt); B.move = 0; if (B.down <= 0) B.think = 0.05; /* 起身立刻反擊 */ return; }
    const d = this.dist(), face = Math.atan2(P.x - B.x, P.z - B.z);
    if (!B.act) {
      B.yaw += angleDelta(B.yaw, face) * (1 - Math.exp(-7 * dt));
      B.think -= (dt * sp) / this.rule.bossThink;
      const v = D.speed * sp * (B.flinch > 0 ? 0.2 : 1);
      if (D.keep && d < D.keep) { B.x -= ((P.x - B.x) / d) * v * 0.85 * dt; B.z -= ((P.z - B.z) / d) * v * 0.85 * dt; B.move = -v * 0.85; } // 遠距型：邊退邊打
      else if (d > 1.5 && d > (D.keep || 0) + 0.6) { B.x += ((P.x - B.x) / d) * v * dt; B.z += ((P.z - B.z) / d) * v * dt; B.move = v; } else B.move = 0;
      if (B.think <= 0) {
        const near = d < 1.9;
        const S = D.sig, pct = (B.hp / B.max) * 100, w = { ...(near ? D.near : D.far) };
        if (near && B.rage) for (const k in D.rage) w[k] = (w[k] || 0) + D.rage[k];
        if (w[B.prev]) w[B.prev] *= 0.35;
        const more = B.sigs < (S.max ?? 99);
        w[S.move] = more && pct < S.below && B.prev !== S.move ? S.weight : 0;
        B.act = weightedPick(w);
        if (B.forced < S.at.length && pct <= S.at[B.forced]) { B.forced++; if (more) B.act = S.move; }
        B.prev = B.act; B.t = 0; B.hit = false; B.n = 0; B.move = 0;
        if (B.act === S.move) { B.sigs++; if (!this.taught) { this.taught = true; g.ui.toast(S.hint, 0); } }
        if (B.act === S.move || Math.random() < 0.75) g.ui.say(this.handle, MV[B.act].line, 'nasty', 1.5);
      }
      return;
    }
    const M = MV[B.act];
    B.t += dt; // 蓄力時間在暴怒後縮短
    const wind = M.wind / sp, after = B.t - wind;
    if (after < 0) { B.yaw += angleDelta(B.yaw, face) * (1 - Math.exp(-9 * dt)); }
    switch (this._type()) {
      case 'slap':
        if (after >= 0.07 && !B.hit) { B.hit = true; if (d < M.range) this.hurtPlayer(M.damage, 4.5); }
        if (after > M.recover) this._rest();
        break;
      case 'stars':
        while (after >= B.n * M.gap && B.n < M.count) {
          const s = this.stars.find(x => !x.on), a = face + (M.spread ? (B.n - (M.count - 1) / 2) * M.spread : 0);
          if (!B.n || M.gap) g.audio.play('jump');
          B.n++;
          if (s) { s.on = true; s.t = 0; s.M = M; s.m.visible = true; s.vx = Math.sin(a) * M.speed; s.vz = Math.cos(a) * M.speed; s.m.position.set(B.x + Math.sin(a) * 0.7, 1.15, B.z + Math.cos(a) * 0.7); }
        }
        if (after > M.count * M.gap + M.recover) this._rest();
        break;
      case 'flop': {
        if (after >= 0 && !B.lock) { B.lock = true; B.x0 = B.x; B.z0 = B.z; B.x1 = P.x; B.z1 = P.z; this.mark.visible = true; this.mark.position.x = P.x; this.mark.position.z = P.z; this.mark.scale.setScalar(M.range); g.audio.play('jump'); }
        const k = clamp(after / M.air, 0, 1);
        if (B.lock && !B.hit) { B.x = lerp(B.x0, B.x1, k); B.z = lerp(B.z0, B.z1, k); B.y = Math.sin(k * Math.PI) * 1.0; this.mark.material.opacity = 0.5 + Math.sin(this.seconds * 40) * 0.35; }
        if (k >= 1 && !B.hit) { B.hit = true; B.y = 0; this.mark.visible = false; this.shake = 1.3; g.audio.play('step', 10); this._roarFx(); if (this.dist() < M.range) this.hurtPlayer(M.damage, 6); }
        if (after > M.air + M.recover) this._rest();
        break;
      }
      case 'charge':
        if (after < 0) { this.lane.visible = true; this.lane.position.x = B.x; this.lane.position.z = B.z; this.lane.rotation.y = face; this.lane.scale.set(1, 1, M.speed * M.run); this.lane.material.opacity = 0.2 + 0.3 * (B.t / wind); }
        if (B.crash || B.dizzy) { B.move = 0; if ((B.crash -= dt) <= 0) { B.crash = 0; this._rest(); } break; }
        if (after >= 0 && after < M.run) {
          this.lane.visible = false;
          if (!B.lock) { B.lock = true; const l = Math.max(0.3, d); B.cx = (P.x - B.x) / l; B.cz = (P.z - B.z) / l; B.yaw = Math.atan2(B.cx, B.cz); }
          const nx = B.x + B.cx * M.speed * dt, nz = B.z + B.cz * M.speed * dt;
          V.set(nx, 0, nz); g.world.collision.resolve(V, GAME.boss.radius); this._keepInAisle(V);
          const blocked = Math.hypot(V.x - nx, V.z - nz) > M.speed * dt * 0.7;
          B.x = V.x; B.z = V.z; B.move = 6;
          if (blocked && after > 0.06) { // 撞到桌椅或牆：暈眩，反擊機會
            B.crash = GAME.boss.crashStun; this.shake = 1.4; g.audio.play('step', 10); this._roarFx();
            V.set(B.x, 2.5, B.z); g.ui.float(V.clone(), { text: '撞暈了！', points: 0, plain: true, kind: 'tip' }, 0); g.fx.sparkle(V, 20, 3);
            break;
          }
          g.fx.puff(B.x, 0.1, B.z, 0.4, 0.35, 0.2);
          if (!B.hit && this.dist() < M.range) { if (P.act !== 'roll') B.hit = true; this.hurtPlayer(M.damage, 7); }
        } else if (after >= M.run) B.move = 0;
        if (after > M.run + M.recover) this._rest();
        break;
      case 'rollout': {
        const t0 = M.hop, t1 = M.hop + wind, T = B.t;
        if (!B.lock) { // 跳到比較近的一端
          B.lock = true; B.x0 = B.x; B.z0 = B.z; B.from = Math.abs(B.z - M.ends[0]) < Math.abs(B.z - M.ends[1]) ? 0 : 1;
          B.legs = B.rage ? 2 : 1; B.leg = 0; B.roll = 0; B.immune = true; B.spin = 0; g.audio.play('jump');
        }
        const start = M.ends[B.from], end = M.ends[1 - B.from], len = Math.abs(end - start);
        if (T < t0) { const k = T / t0; B.x = lerp(B.x0, M.x, k); B.z = lerp(B.z0, start, k); B.y = Math.sin(k * Math.PI) * 1.3; B.yaw += angleDelta(B.yaw, end > start ? 0 : Math.PI) * 0.2; break; }
        this.lane.visible = T < t1; this.lane.position.x = M.x; this.lane.position.z = start; this.lane.rotation.y = end > start ? 0 : Math.PI; this.lane.scale.set(5.6, 1, len); this.lane.material.opacity = 0.18 + 0.2 * Math.abs(Math.sin(T * 12));
        B.x = M.x; B.y = 0;
        B.stretch = 1 + 1.5 * smooth((T - t0) / 0.4);
        if (T < t1) { if (!B.hit) { B.hit = true; this.shake = 1.2; g.audio.play('step', 10); this._roarFx(); } B.z = start; break; }
        if (B.leg < B.legs) {
          if (!B.roll) g.audio.play('nastyArrive');
          const v = M.speed * sp * dt; B.roll += v;
          const a = B.leg % 2 ? end : start, b = B.leg % 2 ? start : end, k = Math.min(1, B.roll / len), dir = Math.sign(b - a);
          B.z = lerp(a, b, k); B.spin += (dir * v) / 0.5;
          this.shake = Math.max(this.shake, 0.25);
          if (Math.random() < dt * 40) g.fx.puff(B.x + rand(-2.6, 2.6), 0.1, B.z - dir * 0.4, 0.5, 0.4, 0.2);
          if (Math.abs(P.z - B.z) < M.half) this.hurtPlayer(M.damage, 6, 'ground');
          if (this.phase !== 'fight') return;
          if (k >= 1) { B.leg++; B.roll = 0.0001; P.leapt = false; B.done = T; this.shake = 1; g.audio.play('step', 9); }
          break;
        }
        // 滾完頭暈：反擊機會
        B.immune = false; B.stretch = 1; B.dizzy = true;
        if (T > B.done + M.recover) this._rest();
        break;
      }
      case 'roar':
        if (after >= 0 && !B.lock) { B.lock = true; this.waveT = 0; this.waveM = M; this.wave.material.color.set(M.weaken ? '#58b83c' : '#ff5a3c'); this.wave.visible = true; this.wave.position.x = B.x; this.wave.position.z = B.z; this.shake = 1; g.audio.play('nastyArrive'); this._roarFx(); }
        if (after > 0.5 + M.recover) this._rest();
        break;
      case 'sweep': { // 低掃一圈：只有跳起來才躲得掉
        this.mark.visible = after < M.spin; this.mark.position.x = B.x; this.mark.position.z = B.z; this.mark.scale.setScalar(M.range); this.mark.material.opacity = after < 0 ? 0.35 + 0.5 * (B.t / wind) : 0.9;
        if (after >= 0 && !B.lock) { B.lock = true; g.audio.play('kick'); this.shake = Math.max(this.shake, 0.4); }
        B.whirl = after < 0 ? -0.7 * smooth(B.t / wind) : clamp(after / M.spin, 0, 1) * Math.PI * 2;
        if (after >= 0 && after < M.spin && !B.hit && d < M.range && this.hurtPlayer(M.damage, 5, 'ground')) B.hit = true;
        if (after > M.spin + M.recover) this._rest();
        break;
      }
      case 'fan': { // 扇形閃光：最後一刻鎖定方向，走出扇形或翻滾
        const F = this.props.fan;
        if (B.t <= wind * 0.62) B.aim = face;
        B.yaw = B.aim; F.visible = after < 0.12; F.position.x = B.x; F.position.z = B.z; F.rotation.y = B.aim; F.scale.setScalar(M.range);
        F.material.color.set(after >= 0 ? '#ffffff' : '#ffe14a'); F.material.opacity = after >= 0 ? 0.9 : 0.16 + 0.34 * clamp(B.t / wind, 0, 1);
        if (after >= 0 && !B.hit) {
          B.hit = true; g.audio.play('click'); this.shake = 0.5;
          if (d < M.range && Math.abs(angleDelta(B.aim, face)) < this.props.fanHalf + 0.08 && this.hurtPlayer(M.damage, 2)) { P.slow = M.dazzle; g.ui.dazzle(); }
        }
        if (after > M.recover) this._rest();
        break;
      }
      case 'drops':
        if (after >= B.n * M.gap && B.n < M.count) { B.n++; this.props.drop(M, P.x, P.z); }
        if (after > M.count * M.gap + M.recover) this._rest();
        break;
      case 'heal': // 邊吃邊回血，被打就中斷
        if (after >= 0 && !B.hit) { B.hit = true; B.hp = Math.min(B.max, B.hp + M.heal); V.set(B.x, 2.5, B.z); g.ui.float(V.clone(), { text: '回血', points: M.heal, kind: 'bad' }, 0); g.fx.sparkle(V, 18, 2); g.audio.play('upgrade'); }
        if (after > M.recover) this._rest();
        break;
      case 'kids':
        if (after >= B.n * M.gap && B.n < M.count + (B.rage ? 1 : 0)) { this.props.kid(M, P, B.n, sp); B.n++; }
        if (after > M.count * M.gap + M.recover) this._rest();
        break;
    }
  }
  /** 目前招式的玩法類型 */
  _type() { const a = this.B.act; return a ? this.MV[a].type || a : null; }
  _rest() { const B = this.B; B.whirl = 0; this.mark.visible = this.props.fan.visible = false; this.lane.visible = false; this.lane.scale.x = 1; B.crash = 0; B.immune = B.dizzy = false; B.stretch = 1; B.spin = 0; B.act = null; B.lock = false; B.move = 0; B.y = 0; B.think = rand(...(B.rage ? GAME.boss.rageThink : GAME.boss.think)) * (this.def.think || 1); }

  _collide() {
    const { P, B } = this, A = GAME.boss.arena;
    if (B.y < 0.5 && B.down <= 0 && !B.immune && P.y < 0.6) { // 不互相重疊
      const dx = P.x - B.x, dz = P.z - B.z, d = Math.hypot(dx, dz) || 0.01, min = 1.0;
      if (d < min && !(P.act === 'roll')) { P.x += (dx / d) * (min - d); P.z += (dz / d) * (min - d); }
    }
    const W = this.g.world.collision;
    V.set(P.x, 0, P.z); W.resolve(V, GAME.player.radius); P.x = V.x; P.z = V.z;
    if (!B.immune) this._keepInAisle(B);
    if (B.y < 0.35 && !B.immune) { V.set(B.x, 0, B.z); W.resolve(V, GAME.boss.radius); B.x = V.x; B.z = V.z; }
  }

  /** 魔王體型大，只在走道活動，不會卡進桌縫 */
  _keepInAisle(o) { o.x = clamp(o.x, o.z < -5.6 ? -1.9 : -2.6, 3.1); o.z = clamp(o.z, -8.2, 6.6); return o; }

  _projectiles(dt) {
    const P = this.P;
    for (const s of this.stars) {
      if (!s.on) continue;
      const M = s.M, p = s.m.position;
      s.t += dt;
      if (M.turn && s.t < M.life * 0.7) { // 追蹤：慢慢轉向玩家
        const a = Math.atan2(s.vx, s.vz), n = a + clamp(angleDelta(a, Math.atan2(P.x - p.x, P.z - p.z)), -M.turn * dt, M.turn * dt);
        s.vx = Math.sin(n) * M.speed; s.vz = Math.cos(n) * M.speed;
      }
      p.x += s.vx * dt; p.z += s.vz * dt;
      s.m.rotation.set(-1.0, 0, M.turn ? Math.sin(s.t * 9) * 0.35 : s.t * 14); // 正面朝上，俯視看得清楚
      if (P.y < 0.9 && Math.hypot(p.x - P.x, p.z - P.z) < 0.5) { if (P.act !== 'roll') s.on = false; this.hurtPlayer(M.damage, 2.5); }
      if (s.t > (M.life || 1.5)) s.on = false;
      s.m.visible = s.on;
    }
    this.props.update(dt);
    if (this.waveT >= 0) {
      this.waveT += dt / 0.5;
      const r = lerp(0.5, this.waveM.range, this.waveT);
      this.wave.scale.setScalar(r); this.wave.material.opacity = 1 - this.waveT * 0.7;
      if (Math.abs(Math.hypot(this.wave.position.x - P.x, this.wave.position.z - P.z) - r) < 0.35 && this.hurtPlayer(this.waveM.damage, 7, 'wave') && this.waveM.weaken) { P.weak = this.waveM.weaken; this.g.ui.toast('被殺價了！攻擊力剩一半', 0); }
      if (this.waveT >= 1) { this.waveT = -1; this.wave.visible = false; }
    }
  }

  // ───────── 姿勢 ─────────
  _pose(dt, time) {
    const g = this.g, P = this.P, B = this.B, p = g.player;
    // 店員
    p.yaw = p.faceYaw = P.act === 'roll' ? P.ryaw : P.yaw;
    p.pos.set(P.x, 0, P.z);
    let tip = 0;
    const c = p.char;
    c.begin();
    p.action = P.act === 'soup' ? 'spill' : 'move';
    p.trayRig.visible = this.phase === 'enter' ? this.t < 1.7 : P.act === 'soup';
    if (this.phase === 'enter' && this.t < SKIP_TO) this._posePanic(c, time);
    else if (P.down > 0) { P.t += dt; tip = -smooth(P.t / 0.3) * 1.45; c.set('armL', -0.4, 0, 1.2); c.set('armR', -0.4, 0, -1.2); c.set('legL', -0.2, 0, 0.2); c.set('legR', 0, 0, -0.2); c.setFace('sad'); }
    else if (P.act === 'soup') p.poseSplash(P.t * 1.15);
    else if (P.act === 'roll') {
      const k = clamp(P.t / GAME.boss.player.roll.seconds, 0, 1);
      tip = k * Math.PI * 2;
      c.hips.y = -0.12; for (const [n, q] of [['L', 1], ['R', -1]]) { c.set('leg' + n, -2.0, 0, q * 0.1); c.set('shin' + n, 2.1); c.set('arm' + n, -1.3, 0, q * 0.1); c.set('fore' + n, -1.4); }
      c.set('spine', 0.5); c.set('chest', 0.4); c.set('head', 0.5); c.setFace('focus');
    } else if (this.ult) { // 雙手高舉，指揮火鍋
      c.set('spine', -0.12); c.set('head', -0.2); for (const [n, q] of [['L', 1], ['R', -1]]) { c.set('arm' + n, this.ult.t < 0.75 ? -2.9 : -1.7, 0, q * 0.5); c.set('fore' + n, -0.15); c.set('leg' + n, -0.1, 0, q * 0.25); }
      c.setFace('shout');
    } else {
      this._poseStance(c, time, P, P.act);
      if (P.y > 0.02) { c.hips.y = 0; c.set('legL', -1.5, 0, 0.15); c.set('legR', -1.1, 0, -0.15); c.set('shinL', 1.7); c.set('shinR', 1.5); c.set('armL', -1.6, 0, 0.8); c.set('armR', -1.6, 0, -0.8); }
    }
    c.apply(dt, P.act ? 42 : P.down > 0 ? 16 : 24);
    const R = P.act === 'roll' ? 0.55 : 0, air = this.phase === 'fight' ? P.y : 0;
    p.group.rotation.set(tip, p.yaw, 0);
    p.pos.set(P.x - Math.sin(p.yaw) * Math.sin(tip) * R, air + R - Math.cos(tip) * R + (P.down > 0 ? 0.14 * Math.min(1, P.t * 4) : 0), P.z - Math.cos(p.yaw) * Math.sin(tip) * R);
    c.mesh.visible = !c.glb && !(P.inv > 0 && P.stun <= 0 && this.phase === 'fight' && Math.floor(time * 22) % 2);
    c.mouth.visible = c.mesh.visible;
    if (p.trayRig.visible) p.updateTray(dt, time, 0, 0, 0);

    // 超級奧客
    const b = this.char; b.begin();
    let bt = 0;
    if (B.down > 0) { B.t += dt; const up = this.phase === 'ko' ? 0 : smooth((0.25 - B.down) / 0.25); bt = -smooth(B.t / 0.2) * 1.45 * (1 - up); const f = Math.sin(time * 26) * 0.4; b.set('armL', -1.2 + f, 0, 1.0); b.set('armR', -1.2 - f, 0, -1.0); b.set('legL', -0.6 + f, 0, 0.2); b.set('legR', -0.6 - f, 0, -0.2); b.set('shinL', 0.6); b.set('shinR', 0.6); b.setFace('shock'); }
    else this._poseBoss(b, time);
    b.apply(dt, B.act || B.down > 0 ? 30 : 16);
    if (B.immune && B.act === 'rollout' && B.stretch > 1) { // 躺平拉長，像擀麵棍一樣滾
      const s = B.stretch, len = 1.72 * this.scale * s;
      this.group.scale.set(this.scale, this.scale * s, this.scale);
      this.group.quaternion.setFromAxisAngle(AX, B.spin + Math.PI / 2).multiply(LIE);
      this.group.position.set(B.x - len / 2, 0.5, B.z);
      return;
    }
    this.group.scale.setScalar(this.scale);
    this.group.rotation.set(bt, B.yaw + B.whirl, 0);
    this.group.position.set(B.x, B.y + (B.down > 0 ? 0.2 * Math.min(1, B.t * 5) : 0), B.z);
  }

  /** 看到超級奧客：嚇到跳起、雙手抱頭、發抖 */
  _posePanic(c, time) {
    const t = this.t, k = t - 1.7;
    if (k < 0) { c.set('head', 0, 0, Math.sin(t * 4) * 0.1); for (const [n, q] of [['L', 1], ['R', -1]]) { c.set('arm' + n, -0.5, 0, q * 0.06); c.set('fore' + n, -1.12); } c.setFace(t > 0.9 ? 'neutral' : 'happy'); return; }
    const jump = Math.max(0, Math.sin(Math.min(1, k / 0.45) * Math.PI)) * 0.32, sh = Math.sin(time * 42) * 0.05;
    c.hips.y = jump - 0.03; c.hips.z = -0.08;
    c.set('hips', 0, 0, sh); c.set('spine', -0.22); c.set('chest', -0.14, 0, -sh); c.set('head', -0.12, sh * 2, 0);
    for (const [n, q] of [['L', 1], ['R', -1]]) { c.set('arm' + n, -2.5, 0, q * 0.95); c.set('fore' + n, -1.1, 0, -q * 0.9); c.set('leg' + n, -0.2 - jump * 2, 0, q * 0.18); c.set('shin' + n, 0.4 + jump * 3); }
    c.setFace('shock');
  }

  _poseStance(c, time, P, act) {
    const go = clamp(P.move / 1.5, 0, 1), bob = Math.sin(time * 7);
    P.phase += P.move * 0.055 * (P.dir || 1);
    const s = Math.sin(P.phase * 2.4) * go;
    c.hips.y = -0.05 + bob * 0.012; c.set('hips', 0, -0.35, 0); c.set('spine', 0.1); c.set('chest', 0.06, 0.1, 0); c.set('head', -0.05, 0.25, 0);
    c.set('legL', -0.35 + s * 0.6, 0, 0.12); c.set('legR', 0.25 - s * 0.6, 0, -0.12); c.set('shinL', 0.4 + Math.max(0, -s) * 0.6); c.set('shinR', 0.35 + Math.max(0, s) * 0.6);
    c.set('armL', -1.15 + bob * 0.04, 0, 0.1); c.set('foreL', -1.6); c.set('armR', -0.95 - bob * 0.04, 0, -0.12); c.set('foreR', -1.8);
    c.setFace(P.stun > 0 ? 'shock' : 'focus');
    if (P.stun > 0) { c.add('spine', -0.35); c.add('head', -0.3); return; }
    if (act === 'punch') { const k = P.t < 0.2 ? 1 : 0; c.set('hips', 0, 0.45 * k, 0); c.set('chest', 0.1, 0.5 * k, 0); c.set('head', -0.05, -0.8 * k, 0); c.set('armR', -1.62 * k - 0.95 * (1 - k), 0, 0.1); c.set('foreR', -0.02 - 1.7 * (1 - k)); c.hips.z = 0.14 * k; c.setFace('angry'); }
    if (act === 'kick') { // 蹲下，身體旋轉一圈掃腿
      const k = clamp(P.t / 0.3, 0, 1);
      c.hips.y = -0.36; c.set('hips', 0, -1.4 + k * 2.8, 0); c.set('spine', 0.35); c.set('chest', 0.2); c.set('head', -0.3, 0, 0);
      c.set('legL', -2.0, 0, 0.3); c.set('shinL', 2.2); c.set('legR', -1.42, 0, -0.1); c.set('shinR', 0.02); c.set('footR', -0.3);
      c.set('armL', -0.5, 0, 0.9); c.set('foreL', -0.3); c.set('armR', -0.6, 0, -0.9); c.set('foreR', -0.3); c.setFace('angry');
    }
  }

  _poseBoss(c, time) {
    const B = this.B, M = this.MV[B.act], sp = B.rage ? GAME.boss.rageSpeed : 1, wind = M ? M.wind / sp : 0, after = B.t - wind;
    const go = clamp(Math.abs(B.move) / 1.5, 0, 1); B.phase += B.move * 0.06;
    const s = Math.sin(B.phase * 1.9) * go, br = Math.sin(time * 3);
    c.hips.y = Math.abs(Math.cos(B.phase * 1.9)) * 0.04 * go + br * 0.008;
    c.set('hips', 0, s * 0.2, s * 0.07); c.set('spine', 0.02); c.set('chest', -0.05 + br * 0.02, -s * 0.2, 0);
    c.set('legL', -s * 0.65, 0, 0.12); c.set('legR', s * 0.65, 0, -0.12); c.set('shinL', Math.max(0, s) * 0.8 + 0.05); c.set('shinR', Math.max(0, -s) * 0.8 + 0.05);
    c.set('armL', -0.8 + s * 0.35, 0, 0.62); c.set('foreL', -1.25, 0, -0.1); c.set('armR', -0.8 - s * 0.35, 0, -0.62); c.set('foreR', -1.25, 0, 0.1);
    c.setFace(B.rage ? 'rage' : 'angry');
    if (this.phase === 'enter' && this.t > 3.1 && this.t < SKIP_TO) { this._roarPose(c, time); return; }
    if (this.phase === 'ko' || this.phase === 'wait') { c.set('armL', -2.9, 0, 0.6); c.set('armR', -2.9, 0, -0.6); c.set('foreL', -0.2); c.set('foreR', -0.2); c.hips.y = Math.abs(Math.sin(time * 6)) * 0.1; c.setFace('joy'); return; }
    if (B.flinch > 0 && !B.act) { c.add('spine', -0.3); c.add('head', -0.4, Math.sin(time * 40) * 0.15, 0); c.setFace('shock'); return; }
    if (B.act === 'rollout' && !B.dizzy) {
      c.hips.set(0, 0, 0);
      for (const n of ['hips', 'spine', 'chest', 'legL', 'legR', 'shinL', 'shinR', 'head']) c.set(n, 0, 0, 0);
      c.set('armL', -3.05, 0, 0.12); c.set('armR', -3.05, 0, -0.12); c.set('foreL', 0); c.set('foreR', 0); c.setFace('shout');
      return;
    }
    if (B.crash || B.dizzy) { c.set('spine', 0.1); c.set('head', 0.15, Math.sin(time * 9) * 0.4, Math.sin(time * 7) * 0.3); c.set('armL', -0.1, 0, 0.3); c.set('armR', -0.1, 0, -0.3); c.set('foreL', -0.2); c.set('foreR', -0.2); c.setFace('shock'); return; }
    switch (this._type()) {
      case 'slap': if (after < 0) { c.set('chest', 0, -0.9, 0); c.set('armR', -1.5, 0, -1.3); c.set('foreR', -0.5); c.setFace('shout'); } else { const k = after < 0.25 ? 1 : 0.3; c.set('chest', 0.15, 0.9 * k, 0); c.set('armR', -1.55, 0, 0.55 * k); c.set('foreR', -0.1); c.hips.z = 0.16 * k; } break;
      case 'stars': { const f = after < 0 ? 0 : Math.sin(Math.min(1, ((after % (M.gap || 0.3)) / (M.gap || 0.3))) * Math.PI); c.set('chest', 0, after < 0 ? -0.5 : 0.3 * f, 0); c.set('armR', after < 0 ? -2.7 : -2.7 + f * 1.5, 0, -0.2); c.set('foreR', -0.4); c.setFace('shout'); break; }
      case 'flop': if (after < 0) { c.hips.y = -0.26; c.set('legL', -1, 0, 0.3); c.set('legR', -1, 0, -0.3); c.set('shinL', 1.5); c.set('shinR', 1.5); c.set('armL', 0.7, 0, 0.5); c.set('armR', 0.7, 0, -0.5); c.setFace('rage'); }
        else if (!B.hit) { c.set('spine', 0.4); c.set('armL', -1.6, 0, 1.4); c.set('armR', -1.6, 0, -1.4); c.set('legL', 0.5, 0, 0.4); c.set('legR', 0.5, 0, -0.4); c.setFace('shout'); }
        else { c.hips.y = -0.42; c.set('legL', -1.4, 0, 0.7); c.set('legR', -1.4, 0, -0.7); c.set('spine', 0.45); c.set('head', 0.3, Math.sin(time * 12) * 0.3, 0); c.set('armL', -0.4, 0, 0.7); c.set('armR', -0.4, 0, -0.7); c.setFace('shock'); } break;
      case 'charge': if (after < 0) { c.hips.y = -0.12; c.set('spine', 0.5); c.set('legR', Math.sin(time * 24) * 0.5, 0, -0.1); c.set('armL', 0.5, 0, 0.5); c.set('armR', 0.5, 0, -0.5); c.setFace('rage'); } else if (after < M.run) { c.set('spine', 0.6); c.set('head', -0.5); c.set('armL', -1.4, 0, 0.2); c.set('armR', -1.4, 0, -0.2); c.set('foreL', -1.4); c.set('foreR', -1.4); c.setFace('shout'); } else { c.set('spine', 0.5); c.set('armL', -0.5, 0, 0.2); c.set('armR', -0.5, 0, -0.2); c.setFace('sad'); } break;
      case 'roar': if (after < 0) { c.set('spine', -0.35); c.set('head', -0.4); c.set('armL', 0.2, 0, 0.9); c.set('armR', 0.2, 0, -0.9); c.setFace('rage'); } else if (after < 0.6) this._roarPose(c, time); break;
      case 'sweep': c.hips.y = -0.22; c.set('legL', -1, 0, 0.35); c.set('legR', -1, 0, -0.35); c.set('shinL', 1.5); c.set('shinR', 1.5); c.set('spine', 0.35); c.set('armR', -0.75, 0, -0.95); c.set('foreR', -0.05); c.setFace(after < 0 ? 'rage' : 'shout'); break;
      case 'fan': c.set('spine', -0.12); c.set('head', 0.05, 0, 0.18); c.set('armR', -1.5, 0, -0.1); c.set('foreR', -0.1); c.set('armL', -2.2, 0, 0.5); c.set('foreL', -1.5); c.setFace(after < 0 ? 'joy' : 'shout'); break;
      case 'drops': { const w = Math.sin(time * 14) * 0.15; c.set('spine', -0.2); c.set('head', -0.35); c.set('armL', -2.8, 0, 0.45 + w); c.set('armR', -2.8, 0, -0.45 - w); c.set('foreL', -0.1); c.set('foreR', -0.1); c.setFace('joy'); break; }
      case 'heal': { const n = Math.sin(time * 16) * 0.25; c.hips.y = -0.12; c.set('spine', 0.3); c.set('head', 0.25 + n * 0.4); c.set('armL', -1.5 + n, 0, -0.25); c.set('armR', -1.5 - n, 0, 0.25); c.set('foreL', -1.7); c.set('foreR', -1.7); c.setFace('joy'); break; }
      case 'kids': c.set('chest', 0, 0.4, 0); c.set('armR', -1.6, 0, 0); c.set('foreR', -0.05); c.set('armL', -0.3, 0, 0.9); c.set('foreL', -1.6); c.setFace('joy'); break;
    }
  }
  _roarPose(c, time) { const j = Math.sin(time * 40) * 0.05; c.set('spine', 0.18); c.set('chest', 0.1, 0, j); c.set('head', -0.25, j, 0); c.set('armL', -0.9, 0, 1.5); c.set('armR', -0.9, 0, -1.5); c.set('foreL', -0.9); c.set('foreR', -0.9); c.set('legL', -0.2, 0, 0.35); c.set('legR', -0.2, 0, -0.35); c.setFace('shout'); }

  // ───────── 鏡頭 ─────────
  _camera(dt) {
    const g = this.g, cam = g.camera, P = this.P, B = this.B, t = this.t, tall = cam.aspect < 0.8;
    const spot = g.world.spot;
    if (this.phase === 'enter' && t < SKIP_TO) {
      spot.color.set('#ff5a3c'); spot.intensity = 22; spot.position.set(B.x - 0.8, 2.6, B.z - 1.2);
      if (t < 1.7) { cam.position.set(-0.9 + t * 0.15, 0.6, -0.2 - t * 0.2); L.set(0.35, 1.35 + (tall ? 0.2 : 0), B.z); }                       // 低角度看他進門
      else if (t < 3.2) { const k = smooth((t - 1.7) / 0.35); cam.position.set(0.7, 1.35, lerp(0.9, tall ? 0.3 : -0.1, k)); L.set(P.x, 1.28, P.z); } // 店員驚嚇特寫
      else { const k = t - 3.2; cam.position.set(-0.55 - k * 0.12, 0.55, 0.15 + k * 0.1); L.set(0.35, 1.45, B.z); }                                   // 魔王亮相
      this._pos = this._look = this._d = null;
    } else {
      spot.intensity = damp(spot.intensity, 0, 4, dt);
      if (!this.roofOff) { this.roofOff = true; g.world.roof(false); }
      const K = GAME.boss.camera, sep = this.dist(), far = B.act === 'rollout' && B.immune, w = this.phase === 'ko' ? (this.result.won ? 0.7 : 0.3) : far ? 0.22 : 0.4;
      L.set(lerp(P.x, B.x, w), 0.75, lerp(P.z, B.z, w));
      this._look ??= L.clone(); this._look.lerp(L, 1 - Math.exp(-7 * dt));
      const fin = this.phase === 'ko' ? smooth(this.t / 0.5) * (1 - smooth((this.t - 1.5) / 0.6)) : 0; // 終結特寫：拉近並壓低
      const want = (this.ult ? 1.12 : 1) * lerp(1, 0.66, fin) * (K.distance + clamp(sep - 3, 0, 5) * 0.75) * (tall ? 1.22 : 1);
      this._d = damp(this._d ?? want, want, this.phase === 'ko' ? 9 : 4, dt);
      const tilt = lerp(this.tilt, 0.6, fin), ct = Math.cos(tilt);
      UP.set(this._look.x + Math.sin(this.yaw) * ct * this._d, 0.75 + Math.sin(tilt) * this._d, this._look.z + Math.cos(this.yaw) * ct * this._d);
      // 從登場特寫滑到俯視
      this._pos ??= cam.position.clone();
      const k = this.t < FIGHT_AT + 0.4 && this.phase === 'enter' ? 1 - Math.exp(-6 * dt) : 1 - Math.exp(-22 * dt);
      this._pos.lerp(UP, k); cam.position.copy(this._pos); L.copy(this._look);
    }
    cam.lookAt(L);
    if (this.shake > 0.01) { cam.rotateZ((Math.random() - 0.5) * this.shake * 0.05); cam.rotateX((Math.random() - 0.5) * this.shake * 0.035); cam.position.y += (Math.random() - 0.5) * this.shake * 0.06; this.shake = damp(this.shake, 0, 7, dt); }
  }
}
