import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { clamp, damp } from './utils.js';

/** 第三人稱跟隨攝影機：平滑跟隨、滑鼠環繞、防穿牆。 */
export class CameraRig {
  constructor(camera, collision) {
    this.camera = camera;
    this.collision = collision;
    this.yaw = 0;
    this.pitch = GAME.camera.pitch;
    this.sensitivity = 1;
    this.focus = new THREE.Vector3();
    this.dist = GAME.camera.distance;
    this.shake = 0;
    this.swing = 0;      // 上餐時讓鏡頭繞到側面，不改變玩家自己的視角
    this.swingTo = 0;
    this._dir = new THREE.Vector3();
    this._want = new THREE.Vector3();
  }

  snap(target, yaw) {
    this.yaw = yaw;
    this.pitch = GAME.camera.pitch;
    this.focus.set(target.x, GAME.camera.height, target.z);
    this.dist = GAME.camera.distance;
    this.shake = this.swing = this.swingTo = 0;
  }

  look(dx, dy) {
    const s = GAME.camera.sensitivity * this.sensitivity;
    this.yaw -= dx * s;
    this.pitch = clamp(this.pitch + dy * s, GAME.camera.minPitch, GAME.camera.maxPitch);
  }

  /** focusXZ：要看的位置；zoom：距離倍率 */
  update(dt, focusXZ, zoom = 1, height = GAME.camera.height) {
    const c = GAME.camera;
    this._want.set(focusXZ.x, height, focusXZ.z);
    const k = 1 - Math.exp(-c.follow * dt);
    this.focus.lerp(this._want, k);

    this.swing = damp(this.swing, this.swingTo, 5.5, dt);
    const cp = Math.cos(this.pitch), yaw = this.yaw + this.swing;
    this._dir.set(Math.sin(yaw) * cp, Math.sin(this.pitch), Math.cos(yaw) * cp);
    const free = this.collision.castCamera(this.focus, this._dir, c.distance * zoom);
    // 遇到牆立刻拉近（避免穿牆），離開後慢慢退回（避免跳動）
    this.dist = free < this.dist ? free : damp(this.dist, free, 4, dt);
    const d = Math.max(this.dist, Math.min(free, c.minDistance));
    const cam = this.camera;
    cam.position.copy(this.focus).addScaledVector(this._dir, d);
    cam.lookAt(this.focus);
    if (this.shake > 0.001) {
      this.shake = damp(this.shake, 0, 6, dt);
      cam.rotateZ((Math.random() - 0.5) * this.shake * 0.06);
      cam.rotateX((Math.random() - 0.5) * this.shake * 0.04);
    }
  }
}
