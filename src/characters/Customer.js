import * as THREE from 'three';
import { Character } from './Character.js';
import { LOOKS, buildLook } from './looks.js';
import { soupHat } from '../world/Hotpot.js';
import { pick, rand, smooth } from '../core/utils.js';

const geos = new Map(); // 外觀幾何只建立一次，之後換客人只是換 geometry
export function lookGeometry(look) {
  if (!geos.has(look)) geos.set(look, buildLook(look));
  return geos.get(look);
}

/** 坐在椅子上的客人。mood：wait / eat / happy / shock / sad / rage / cover */
export class Customer {
  constructor(scene, material, assets, x, z, yaw, vessel = 'pot') {
    this.assets = assets;
    this.char = new Character(lookGeometry(LOOKS.normal[0]), material);
    this.group = this.char.group;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = this.yaw = yaw;
    scene.add(this.group);
    this.glb = {};
    this.hat = soupHat(vessel); // 被潑到後掛在頭上的湯料
    this.hat.visible = false;
    this.char.b.head.add(this.hat);
    this.wet = 0;
    this.type = 'normal';
    this.mood = 'wait';
    this.t = 0;
    this.seed = Math.random() * 10;
    this.present = false;
    this.group.visible = false;
  }

  sit(type, avoid, fixed) {
    this.type = type;
    let look;
    if (fixed) look = fixed; // 熟客有固定外觀
    else do look = pick(LOOKS[type]); while (look === avoid && LOOKS[type].length > 1);
    this.look = look;
    this.char.setGeometry(lookGeometry(look));
    const key = 'customer_' + type;
    if (this.assets.has(key)) this.glb[type] ??= this.assets.instance(key);
    this.char.setGlb(this.glb[type] || null);
    this.seed = rand(0, 10);
    this.present = true;
    this.group.visible = true;
    this.char.tint = 0;
    this.wet = 0; this.hat.visible = false;
    this.setMood('wait');
    this.pose(0);
    this.char.snapPose();
  }

  leave() { this.present = false; this.group.visible = false; }
  soak(hat) { this.wet = 3.4; this.hat.scale.setScalar(this.look.style === 'curly' ? 1.17 : 1.04); this.hat.visible = hat; }
  setMood(m) { this.mood = m; this.t = 0; }
  headPosition(out) { return this.char.b.head.getWorldPosition(out); }

  update(dt, lookAt) {
    if (!this.present) return;
    this.t += dt;
    if (this.wet > 0) this.wet -= dt;
    this.pose(this.t, lookAt);
    this.char.apply(dt, this.mood === 'rage' ? 26 : this.mood === 'shock' ? 22 : 10);
  }

  pose(t, lookAt) {
    const c = this.char, T = t + this.seed, type = this.type;
    const s1 = Math.sin(T * 1.7), s2 = Math.sin(T * 2.9);
    c.begin();
    // 坐姿基礎
    c.hips.set(0, -0.03, 0.03);
    c.set('legL', -1.5, 0, 0.12); c.set('legR', -1.5, 0, -0.12);
    c.set('shinL', 1.45 + s1 * 0.12); c.set('shinR', 1.45 - s1 * 0.12);
    c.set('spine', 0.04 + s1 * 0.015); c.set('head', -0.02 + s1 * 0.03, s2 * 0.12, 0);
    c.set('armL', -0.62, 0, 0.12); c.set('armR', -0.62, 0, -0.12); c.set('foreL', -1.0, 0, 0); c.set('foreR', -1.0, 0, 0);

    let yaw = 0;
    if (lookAt && this.mood !== 'eat') { // 店員靠近時轉頭看
      const dx = lookAt.x - this.group.position.x, dz = lookAt.z - this.group.position.z;
      if (dx * dx + dz * dz < 12) {
        yaw = Math.atan2(dx, dz) - this.yaw;
        yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
        yaw = Math.max(-1, Math.min(1, yaw));
      }
    }

    switch (this.mood) {
      case 'wait':
        c.add('head', 0, yaw * 0.7, 0); c.add('chest', 0, yaw * 0.25, 0);
        c.playClip('wait');
        if (type === 'nasty') { // 拍桌、抖腳、指著店員
          c.setFace(Math.sin(T * 0.9) > 0.2 ? 'shout' : 'angry');
          const pound = Math.pow(Math.max(0, Math.sin(T * 6.5)), 2) * (Math.sin(T * 0.8) > -0.2 ? 1 : 0);
          c.set('armR', -1.0 - pound * 0.9, 0, -0.16); c.set('foreR', -0.75 - pound * 0.6);
          if (Math.sin(T * 0.8) < -0.2) { c.set('armL', -1.5 + Math.sin(T * 12) * 0.12, yaw * 0.6, 0.1); c.set('foreL', -0.15); }
          c.add('spine', 0.14 + pound * 0.04); c.add('head', Math.sin(T * 6.5) * 0.06, 0, Math.sin(T * 5) * 0.05);
          c.set('shinL', 1.4 + Math.sin(T * 17) * 0.12); c.set('footL', Math.sin(T * 17) * 0.2);
          c.tint = 0.18 + 0.12 * Math.sin(T * 2);
        } else if (type === 'nice') { // 微笑、揮手、搖擺
          c.setFace(this.urgent ? 'sad' : Math.sin(T * 0.6) > 0 ? 'happy' : 'joy');
          c.add('chest', 0, 0, s1 * 0.06); c.add('head', 0, 0, s1 * 0.12);
          if (Math.sin(T * 0.7) > 0.15 || yaw) { c.set('armR', -2.95, 0, -0.75 + Math.sin(T * 8) * 0.14); c.set('foreR', -0.1, 0, Math.sin(T * 8) * 0.35 + 0.2); }
        } else {
          c.setFace(Math.sin(T * 0.5) > 0.4 ? 'happy' : 'neutral');
          if (this.urgent) { // 快沒耐心：敲桌子、皺眉
            c.setFace('angry'); c.set('armR', -1.05 - Math.max(0, Math.sin(T * 14)) * 0.3, 0, -0.1); c.add('head', 0, 0, Math.sin(T * 3) * 0.08); c.tint = 0.12;
          } else if (Math.sin(T * 0.42) > 0.55) { c.set('armR', -1.15, 0, 0.25); c.set('foreR', -2.0, 0, 0.35); c.add('head', 0.08, 0.15, 0.1); } // 托腮
        }
        break;
      case 'eat': {
        const b = smooth(Math.sin(T * 3) * 0.5 + 0.5);
        c.playClip('eat');
        c.add('spine', 0.14); c.add('head', 0.18 - b * 0.12, 0, 0);
        c.set('armR', -0.95 - b * 0.35, 0, 0.1 * b); c.set('foreR', -0.75 - b * 1.2, 0, 0.35 * b);
        c.set('armL', -0.85, 0, 0.05); c.set('foreL', -0.95, 0, -0.1);
        c.setFace(type === 'nasty' ? (b > 0.6 ? 'angry' : 'neutral') : b > 0.6 ? 'joy' : 'happy');
        c.tint = 0;
        break;
      }
      case 'happy': {
        const b = Math.abs(Math.sin(t * 7));
        c.playClip('happy');
        c.hips.y += b * 0.05; c.add('head', -0.1, yaw * 0.6, Math.sin(t * 7) * 0.1);
        const up = type === 'nice' ? 1 : type === 'nasty' ? 0.15 : 0.6;
        c.set('armL', -0.9 - 2.1 * up, 0, 0.2 + 0.5 * up); c.set('armR', -0.9 - 2.1 * up, 0, -0.2 - 0.5 * up); c.set('foreL', -0.8 + 0.6 * up); c.set('foreR', -0.8 + 0.6 * up);
        c.setFace(type === 'nasty' ? 'neutral' : 'joy');
        break;
      }
      case 'shock': { // 一般客人：嚇到往後縮 → 不滿
        const k = Math.exp(-t * 1.6);
        c.playClip('shock');
        c.hips.y += k * 0.1; c.set('spine', -0.28 * k); c.set('head', -0.2 * k + 0.05, yaw * 0.6 + Math.sin(t * 16) * 0.22 * (t < 2.4 ? 1 - k : 0), 0);
        c.set('armL', -1.2 - 1.2 * k, 0, 0.5); c.set('armR', -1.2 - 1.2 * k, 0, -0.5); c.set('foreL', -1.1 + k); c.set('foreR', -1.1 + k);
        c.setFace(t < 1.1 ? 'shock' : 'angry'); c.tint = 0.3;
        break;
      }
      case 'sad': {
        const k = Math.exp(-t * 2.2);
        c.playClip('shock');
        c.set('spine', 0.16 - 0.4 * k); c.set('head', 0.28 - 0.5 * k, Math.sin(t * 3) * 0.12, 0.08);
        c.set('armL', -0.8 - k, 0, 0.1); c.set('armR', -0.8 - k, 0, -0.1);
        c.setFace(t < 0.6 ? 'shock' : 'sad'); c.tint = 0.3;
        break;
      }
      case 'rage': { // 奧客被制裁：跳上椅子瘋狂甩動
        const f = Math.sin(t * 19), g = Math.cos(t * 19), j = Math.abs(Math.sin(t * 9.5));
        c.playClip('rage');
        c.hips.set(0, 0.42 + j * 0.16, 0.05);
        c.set('hips', 0, Math.sin(t * 6) * 0.8, f * 0.08); c.set('chest', -0.1, 0, g * 0.14);
        c.set('legL', -0.15 - Math.max(0, f) * 0.9, 0, 0.12); c.set('legR', -0.15 - Math.max(0, -f) * 0.9, 0, -0.12);
        c.set('shinL', Math.max(0, f) * 1.2); c.set('shinR', Math.max(0, -f) * 1.2);
        c.set('armL', -2.5 + f * 0.7, 0, 0.5 + g * 0.3); c.set('armR', -2.5 - f * 0.7, 0, -0.5 + g * 0.3); c.set('foreL', -0.5 + g * 0.4); c.set('foreR', -0.5 - g * 0.4);
        c.set('head', -0.1 + f * 0.12, Math.sin(t * 13) * 0.3, g * 0.16);
        c.setFace('shout'); c.tint = 1;
        break;
      }
    }
  }
}
