import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { Character } from './Character.js';
import { buildLook, playerLook } from './looks.js';
import { Hotpot, buildTray, setPotColor } from '../world/Hotpot.js';
import { angleDelta, clamp, damp, smooth, backOut } from '../core/utils.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3();

/** 玩家：移動、碰撞、骨架動作，以及手上的托盤與火鍋。 */
export class Player {
  constructor(scene, material, collision, assets) {
    this.collision = collision;
    this.char = new Character(buildLook(playerLook()), material);
    this.char.setGlb(assets.instance('player'));
    this.group = this.char.group;
    scene.add(this.group);
    this.pos = this.group.position;
    this.vel = new THREE.Vector3();

    this.trayRig = new THREE.Group();
    this.trayRig.add(buildTray(assets));
    this.vessels = {}; this.assets = assets;
    this.setVessel('pot');
    this.group.add(this.trayRig);
    this.tilt = { x: 0, z: 0, vx: 0, vz: 0 }; // 托盤彈簧
    this.onStep = null;
    this.onLand = null;
    this.mods = { move: 0, jump: 0, doubleJump: 0, slipResist: 0 };
    this.reset();
  }

  /** 換成火鍋或手搖杯 */
  setVessel(kind) {
    if (this.pot) this.pot.group.visible = false;
    this.pot = this.vessels[kind] ??= new Hotpot(this.assets, kind);
    this.pot.group.position.y = 0.03; this.pot.group.visible = true;
    this.trayRig.add(this.pot.group);
  }

  reset() {
    this.pos.set(GAME.player.start[0], 0, GAME.player.start[1]);
    this.vel.set(0, 0, 0);
    this.yaw = this.faceYaw = GAME.player.startYaw;
    this.action = 'move'; this.t = 0; this.phase = 0; this.speed = 0;
    this.potScale = 1; this.hasPot = true; this.pot.group.visible = true;
    this.vy = 0; this.grounded = true; this.jumps = 0; this.squash = 0; this.slip = 0; this.slipLock = 0;
    this.pour = 0; this.pot.full = true;
    Object.assign(this.tilt, { x: 0, z: 0, vx: 0, vz: 0 });
    this.char.setFace('happy');
  }

  /** 換裝：look 片段陣列與鍋子顏色 */
  dress(parts, pot) {
    const old = this.char.mesh.geometry;
    this.char.setGeometry(buildLook(playerLook(parts)));
    old.dispose();
    if (pot) setPotColor(pot);
  }

  play(action, smug = false) { this.action = action; this.t = 0; this.smug = smug; this.pour = 0; }
  stop() { this.vel.set(0, 0, 0); }
  face(x, z) { this.faceYaw = Math.atan2(x - this.pos.x, z - this.pos.z); }
  takePot() { this.hasPot = false; this.pot.group.visible = false; return this.pot.group.getWorldPosition(new THREE.Vector3()); }
  /** 湯潑出去了，空鍋還留在手上 */
  emptyPot() { this.hasPot = false; this.pot.full = false; return this.pot.group.getWorldPosition(new THREE.Vector3()); }
  refill() { this.hasPot = true; this.pot.full = true; this.pot.group.visible = true; this.potScale = 0; }

  /** 起跳；習得二段跳時空中可再跳一次。回傳是否成功 */
  jump() {
    if (this.action !== 'move' || this.jumps >= (this.mods.doubleJump ? 2 : 1) || (!this.grounded && !this.mods.doubleJump)) return false;
    this.vy = GAME.player.jump.speed * Math.sqrt(1 + this.mods.jump) * (this.jumps ? 0.82 : 1);
    this.jumps++; this.grounded = false;
    this.tilt.vx -= 2.2;
    return true;
  }

  /** 踩到水漬：短暫減速、托盤大晃。回傳是否剛開始打滑 */
  startSlip() {
    if (this.slipLock > 0) return false;
    const H = GAME.hazards;
    this.slip = H.slipSeconds * (1 - this.mods.slipResist);
    this.slipLock = this.slip + 1.2;
    this.tilt.vz += (Math.random() < 0.5 ? -1 : 1) * 4;
    return true;
  }

  updateJump(dt) {
    this.slip = Math.max(0, this.slip - dt); this.slipLock = Math.max(0, this.slipLock - dt);
    this.squash *= Math.exp(-9 * dt);
    if (this.grounded) return;
    const J = GAME.player.jump;
    this.vy -= J.gravity * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y > J.maxHeight) { this.pos.y = J.maxHeight; this.vy = Math.min(0, this.vy); }
    if (this.pos.y <= 0) {
      this.squash = Math.min(1, -this.vy / 6);
      this.pos.y = 0; this.vy = 0; this.grounded = true; this.jumps = 0;
      this.tilt.vx += 2.6;
      this.onLand?.(this.squash);
    }
  }

  update(dt, axis, camYaw, time) {
    const P = GAME.player, c = this.char;
    this.t += dt;
    const prevYaw = this.yaw, pvx = this.vel.x, pvz = this.vel.z;

    this.updateJump(dt);
    // ── 移動 ──
    let tx = 0, tz = 0;
    if (this.action === 'move' && axis && (axis.x || axis.y)) {
      const l = Math.hypot(axis.x, axis.y), sp = ((axis.run ? P.runSpeed : P.walkSpeed) * (1 + this.mods.move) * (this.slip > 0 ? GAME.hazards.slipSpeed : 1)) / l;
      const s = Math.sin(camYaw), k = Math.cos(camYaw);
      tx = (axis.x * k - axis.y * s) * sp;
      tz = (-axis.x * s - axis.y * k) * sp;
      this.faceYaw = Math.atan2(tx, tz);
    }
    this.vel.x = damp(this.vel.x, tx, P.accel, dt);
    this.vel.z = damp(this.vel.z, tz, P.accel, dt);
    if (Math.abs(this.vel.x) + Math.abs(this.vel.z) > 1e-3) {
      const ox = this.pos.x, oz = this.pos.z;
      // 分段移動，低 FPS 時也不會穿過物件
      const steps = Math.ceil((Math.hypot(this.vel.x, this.vel.z) * dt) / 0.12) || 1;
      for (let i = 0; i < steps; i++) {
        this.pos.x += (this.vel.x * dt) / steps; this.pos.z += (this.vel.z * dt) / steps;
        this.collision.resolve(this.pos, P.radius);
      }
      this.speed = damp(this.speed, Math.hypot(this.pos.x - ox, this.pos.z - oz) / dt, 18, dt);
    } else this.speed = damp(this.speed, 0, 18, dt);
    this.yaw += angleDelta(this.yaw, this.faceYaw) * (1 - Math.exp(-P.turn * dt));
    this.group.rotation.y = this.yaw;

    // ── 姿勢 ──
    c.begin();
    if (this.action === 'spill') this.poseSplash(this.t);
    else if (this.action === 'victory') this.poseVictory(time);
    else this.poseMove(dt, time);
    c.apply(dt, this.action === 'spill' ? 22 : 18);

    // ── 托盤 ──
    this.updateTray(dt, time, angleDelta(prevYaw, this.yaw) / Math.max(dt, 1e-4), (this.vel.x - pvx) / dt, (this.vel.z - pvz) / dt);
  }

  poseMove(dt, time) {
    const c = this.char, v = this.speed;
    const run = clamp((v - 3.4) / 2.4, 0, 1), go = clamp(v / 1.5, 0, 1);
    const before = Math.sin(this.phase);
    this.phase += dt * (v * (run > 0.5 ? 2.15 : 2.75));
    const s = Math.sin(this.phase), k = Math.cos(this.phase);
    if (go > 0.5 && this.grounded && Math.sign(before) !== Math.sign(s)) this.onStep?.(run);
    const A = (0.55 + run * 0.4) * go;
    const breath = Math.sin(time * 2.4) * (1 - go);

    c.hips.y = -0.012 + Math.abs(k) * (0.03 + run * 0.055) * go + breath * 0.005;
    c.set('hips', 0, s * 0.1 * go, s * 0.035 * go);
    c.set('spine', 0.05 * go + run * 0.16, -s * 0.07 * go, 0);
    c.set('chest', -0.02 + breath * 0.015 + run * 0.02, -s * 0.06 * go, 0);
    c.set('head', -0.05 - run * 0.12 - breath * 0.02, 0, -s * 0.03 * go);
    c.set('legL', -s * A - 0.03, 0, 0.03); c.set('legR', s * A - 0.03, 0, -0.03);
    c.set('shinL', Math.max(0, k) * (0.7 + run * 0.8) * go + 0.06, 0, 0);
    c.set('shinR', Math.max(0, -k) * (0.7 + run * 0.8) * go + 0.06, 0, 0);
    c.set('footL', s * 0.25 * go, 0, 0); c.set('footR', -s * 0.25 * go, 0, 0);

    // 端鍋：前臂平舉托住托盤
    let reach = 0;
    if (this.action === 'serve') reach = this.t < 0.28 ? smooth(this.t / 0.22) : 1 - smooth((this.t - 0.5) / 0.35);
    else if (this.action === 'aim') reach = 0.28 + Math.sin(time * 7) * 0.03;
    c.add('spine', reach * 0.3); c.add('chest', reach * 0.12); c.add('head', -reach * 0.15);
    for (const [n, q] of [['L', 1], ['R', -1]]) {
      c.set('arm' + n, -0.5 - reach * 0.75 + breath * 0.02, 0, q * 0.06);
      c.set('fore' + n, -1.12 + reach * 0.72, 0, 0);
      c.set('hand' + n, 0.1, 0, 0);
    }
    if (!this.grounded) { // 空中收腿
      const up = clamp(this.vy / 5, -1, 1);
      c.hips.y = 0; c.set('legL', -0.95 - up * 0.2, 0, 0.08); c.set('legR', -0.35 + up * 0.3, 0, -0.08); c.set('shinL', 1.25); c.set('shinR', 0.9);
      c.add('spine', 0.06 + up * 0.08);
    } else if (this.squash > 0.05) { c.hips.y -= this.squash * 0.13; c.add('legL', -this.squash * 0.6); c.add('legR', -this.squash * 0.6); c.add('shinL', this.squash * 1.1); c.add('shinR', this.squash * 1.1); }
    if (this.slip > 0) { const w = Math.sin(time * 22) * 0.2; c.add('chest', 0.1, 0, w); c.add('legL', w * 1.6); c.add('legR', -w * 1.6); }
    c.setFace(this.slip > 0 ? 'shock' : this.action === 'aim' ? 'focus' : this.action === 'serve' ? 'joy' : run > 0.6 ? 'shock' : 'happy');
    c.playClip(this.action === 'serve' ? 'serve' : go < 0.2 ? 'idle' : run > 0.4 ? 'run' : 'walk');
  }

  /** 潑湯：往後蓄力 → 整鍋往客人潑出去 → 得意（奧客）或慌張鞠躬（其他客人） */
  poseSplash(t) {
    const c = this.char;
    c.playClip('spill');
    const wind = smooth(t / 0.2) * (1 - smooth((t - 0.22) / 0.1));
    const fling = smooth((t - 0.22) / 0.12) * (1 - smooth((t - 0.75) / 0.3));
    const after = smooth((t - 0.85) / 0.2) * (1 - smooth((t - 1.45) / 0.25));
    const bow = this.smug ? 0 : after, proud = this.smug ? after : 0;
    const bob = Math.abs(Math.sin(t * 11)) * proud;
    this.pour = fling - wind * 0.28;
    c.hips.set(0, -0.05 * wind - 0.03 * fling + bob * 0.06, -0.1 * wind + 0.14 * fling);
    c.set('hips', -0.12 * wind + 0.12 * fling, -0.25 * wind, 0);
    c.set('spine', -0.28 * wind + 0.3 * fling + bow * 0.55 - proud * 0.1, -0.2 * wind, 0);
    c.set('chest', -0.15 * wind + 0.12 * fling + bow * 0.25, 0, 0);
    c.set('head', 0.15 * wind - 0.22 * fling + bow * 0.1 - proud * 0.15, 0, Math.sin(t * 11) * 0.1 * proud);
    // 前後弓步站穩，不會跌倒
    const lunge = Math.max(wind * 0.6, fling);
    c.set('legL', -0.62 * lunge, 0, 0.06); c.set('shinL', 0.55 * lunge + 0.06);
    c.set('legR', 0.42 * lunge, 0, -0.06); c.set('shinR', 0.3 * lunge + 0.06); c.set('footR', 0.2 * lunge);
    for (const [n, q] of [['L', 1], ['R', -1]]) {
      c.set('arm' + n, -0.5 + 0.35 * wind - 1.15 * fling, 0, q * (0.06 + 0.1 * wind));
      c.set('fore' + n, -1.12 - 0.5 * wind + 0.95 * fling, 0, 0);
    }
    c.setFace(t < 0.24 ? 'focus' : t < 0.8 ? 'joy' : this.smug ? 'joy' : t < 1.5 ? 'shock' : 'happy');
  }

  poseVictory(time) {
    const c = this.char, b = Math.abs(Math.sin(time * 5.2)), s = Math.sin(time * 5.2);
    c.playClip('victory');
    c.hips.y = b * 0.16 - 0.02;
    c.set('hips', 0, s * 0.2, s * 0.08); c.set('chest', -0.1, 0, -s * 0.1); c.set('head', -0.12, 0, s * 0.14);
    c.set('armL', -2.95 + s * 0.2, 0, 0.6); c.set('armR', -2.95 - s * 0.2, 0, -0.6);
    c.set('foreL', -0.15); c.set('foreR', -0.15);
    c.set('legL', -0.25 * (1 - b), 0, 0.12); c.set('legR', -0.25 * (1 - b), 0, -0.12);
    c.set('shinL', 0.5 * (1 - b)); c.set('shinR', 0.5 * (1 - b));
    c.setFace('joy');
  }

  updateTray(dt, time, turnRate, ax, az) {
    const rig = this.trayRig, T = this.tilt;
    rig.visible = this.action !== 'victory';
    // 彈簧：加速度與轉向造成傾斜，步伐帶來晃動
    const s = Math.sin(this.yaw), k = Math.cos(this.yaw);
    const fwd = clamp(ax * s + az * k, -60, 60), side = clamp(ax * k - az * s, -60, 60);
    const run = clamp((this.speed - 3.4) / 2.4, 0, 1), go = clamp(this.speed / 1.5, 0, 1);
    const gait = (0.028 + run * 0.062) * go;
    const gx = -fwd * 0.0026 + Math.sin(this.phase * 2) * gait;
    const gz = clamp(turnRate, -9, 9) * 0.022 - side * 0.0018 + Math.sin(this.phase) * gait * 1.25;
    const K = 120, C = 10, h = Math.min(dt, 1 / 30);
    T.vx += (K * (gx - T.x) - C * T.vx) * h; T.vz += (K * (gz - T.z) - C * T.vz) * h;
    T.x = clamp(T.x + T.vx * h, -0.34, 0.34); T.z = clamp(T.z + T.vz * h, -0.34, 0.34);

    this.group.updateMatrixWorld(true);
    this.char.b.handL.getWorldPosition(V); this.char.b.handR.getWorldPosition(V2);
    V.add(V2).multiplyScalar(0.5);
    this.group.worldToLocal(V);
    rig.position.set(V.x * 0.5, V.y + 0.035, V.z + 0.17);
    const pour = this.action === 'spill' ? this.pour : 0; // 托盤與鍋子一起往前傾倒
    rig.position.y += Math.max(0, pour) * 0.16;
    rig.rotation.set(T.x + pour * 1.35, 0, T.z);
    if (this.potScale < 1) this.potScale = Math.min(1, this.potScale + dt * 3.2);
    this.pot.group.scale.setScalar(Math.max(0.001, backOut(this.potScale)));
    this.pot.group.rotation.set(T.x * 0.35, 0, T.z * 0.35);
    this.pot.slosh(-T.x * 0.9, -T.z * 0.9);
  }
}
