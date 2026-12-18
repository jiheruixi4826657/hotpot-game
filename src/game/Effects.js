import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { Batch, cyl, ring } from '../world/geo.js';
import { clamp, pick, rand } from '../core/utils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const PARTY = ['#ffc531', '#ff5a3c', '#3fc1a5', '#ff8fb1', '#ffffff', '#5aa9f0'];

/** 所有特效都使用固定大小的物件池，數量上限在 game.js 的 particles。 */
export class Effects {
  constructor(scene) {
    const N = GAME.particles;
    this.quality = 1; // 粒子量倍率，由畫質分級決定
    // 湯汁、食材、彩帶
    this.drops = [];
    this.dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.3 }), N.drops);
    this.dropMesh.setColorAt(0, C.set('#fff'));
    // 小費硬幣
    this.coins = [];
    const coin = new Batch().add(cyl(0.085, 0.085, 0.022, 20), '#ffc531').add(ring(0.075, 0.013, 20), '#ffe68a', [0, 0.008, 0], [1.571, 0, 0]).add(ring(0.075, 0.013, 20), '#ffe68a', [0, -0.008, 0], [1.571, 0, 0]).build();
    this.coinMesh = new THREE.InstancedMesh(coin, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.3 }), N.coins);
    for (const m of [this.dropMesh, this.coinMesh]) { m.count = 0; m.frustumCulled = false; m.castShadow = m === this.coinMesh; scene.add(m); }

    // 蒸氣：單一 Points，一次繪製
    const n = N.steam, g = new THREE.BufferGeometry();
    this.steam = { pos: new Float32Array(n * 3), data: new Float32Array(n * 2), vel: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n).fill(1), size: new Float32Array(n), next: 0 };
    g.setAttribute('position', new THREE.BufferAttribute(this.steam.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aData', new THREE.BufferAttribute(this.steam.data, 2).setUsage(THREE.DynamicDrawUsage));
    this.steamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uScale: { value: 600 } },
      vertexShader: 'attribute vec2 aData; varying float vA; uniform float uScale; void main(){ vA=aData.y; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(aData.x*uScale/max(.4,-p.z),220.); vA*=smoothstep(.5,1.6,-p.z); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d)*vA; if(a<.004) discard; gl_FragColor=vec4(1.,.985,.96,a); }',
    });
    this.steamPts = new THREE.Points(g, this.steamMat);
    this.steamPts.frustumCulled = false;
    this.steamPts.renderOrder = 5;
    scene.add(this.steamPts);

    // 地上的湯
    this.puddles = [];
    const blob = seed => {
      const s = new THREE.Shape(), k = 28;
      for (let i = 0; i <= k; i++) { const a = (i / k) * Math.PI * 2, r = 0.62 + 0.16 * Math.sin(a * 3 + seed) + 0.11 * Math.sin(a * 5 + seed * 2); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
    };
    const bg = [blob(0.4), blob(2.1), blob(4)];
    for (let i = 0; i < N.puddles; i++) {
      const grp = new THREE.Group();
      const a = new THREE.Mesh(bg[i % 3], new THREE.MeshStandardMaterial({ color: '#e85d1a', roughness: 0.12, transparent: true }));
      const b = new THREE.Mesh(bg[(i + 1) % 3], new THREE.MeshStandardMaterial({ color: '#ff9a45', roughness: 0.12, transparent: true }));
      b.scale.setScalar(0.5); b.position.set(0.2, 0.004, 0.12);
      a.receiveShadow = true;
      grp.add(a, b); grp.visible = false; grp.position.y = 0.012 + i * 0.0012;
      scene.add(grp);
      this.puddles.push({ grp, mats: [a.material, b.material], t: 99 });
    }
    this.puddleNext = 0;

    // 互動範圍光圈
    this.ring = new THREE.Mesh(new THREE.RingGeometry(GAME.interact.radius - 0.07, GAME.interact.radius, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd12e', transparent: true, opacity: 0, depthWrite: false }));
    this.ring.position.y = 0.022;
    scene.add(this.ring);
  }

  /** 潑出去的顏色跟著手上的口味 */
  setLiquid(f, food) {
    this.soup = f.liquid; this.food = food;
    this.puddleColors = f.puddle;
  }

  reset() {
    this.drops.length = this.coins.length = 0;
    this.dropMesh.count = this.coinMesh.count = 0;
    this.steam.life.fill(0);
    for (const p of this.puddles) { p.grp.visible = false; p.t = 99; }
  }

  drop(x, y, z, vx, vy, vz, size, color, life, g = 9.5) {
    if (this.drops.length >= GAME.particles.drops || (this.quality < 1 && Math.random() > this.quality)) return;
    this.drops.push({ x, y, z, vx, vy, vz, s: size, c: color, life, max: life, g, stuck: false });
  }

  splash(pos, power = 1) {
    for (let i = 0; i < 70 * power; i++) {
      const a = Math.random() * 6.283, v = rand(0.6, 3.6) * power;
      this.drop(pos.x, pos.y, pos.z, Math.cos(a) * v, rand(1.4, 5) * power, Math.sin(a) * v, rand(0.014, 0.042), pick(this.soup), rand(1, 1.9));
    }
    for (let i = 0; i < 16 * power; i++) {
      const a = Math.random() * 6.283, v = rand(0.5, 2.6);
      this.drop(pos.x, pos.y + 0.1, pos.z, Math.cos(a) * v, rand(2, 5.4), Math.sin(a) * v, rand(0.028, 0.048), pick(this.food), rand(1.6, 2.6));
    }
    for (let i = 0; i < 12; i++) this.puff(pos.x + rand(-0.3, 0.3), pos.y, pos.z + rand(-0.3, 0.3), 0.6, 0.6);
  }

  /** 從鍋口潑向目標的湯柱：以拋物線計算，飛行 time 秒後剛好命中 */
  jet(from, to, time, n = 16) {
    const g = 9.5;
    for (let i = 0; i < n && this.drops.length < GAME.particles.drops; i++) {
      const T = time * rand(0.92, 1.1), f = i % 6 === 5;
      const x = from.x + rand(-0.09, 0.09), y = from.y + rand(-0.05, 0.1), z = from.z + rand(-0.09, 0.09);
      const dx = to.x + rand(-0.17, 0.17) - x, dy = to.y + rand(-0.2, 0.14) - y, dz = to.z + rand(-0.17, 0.17) - z;
      this.drops.push({ x, y, z, vx: dx / T, vy: dy / T + 0.5 * g * T, vz: dz / T, s: f ? rand(0.034, 0.05) : rand(0.035, 0.078), c: pick(f ? this.food : this.soup), life: T, max: 0.12, g, stuck: false });
    }
    this.puff(from.x, from.y, from.z, 0.5, 0.45);
  }

  dribble(pos, vel) { this.drop(pos.x + rand(-0.2, 0.2), pos.y + 0.2, pos.z + rand(-0.2, 0.2), vel.x * 0.5 + rand(-0.4, 0.4), rand(0.8, 1.6), vel.z * 0.5 + rand(-0.4, 0.4), rand(0.012, 0.024), pick(this.soup), 0.7); }

  sparkle(pos, n = 18, up = 3) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = rand(0.5, 1.8); this.drop(pos.x, pos.y + 0.25, pos.z, Math.cos(a) * v, rand(1, up), Math.sin(a) * v, rand(0.015, 0.032), pick(['#ffe27a', '#ffffff', '#ffc531']), rand(0.5, 0.95), 5); }
  }

  confetti(pos, n = 60) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = rand(0.4, 3); this.drop(pos.x, pos.y + 1.4, pos.z, Math.cos(a) * v, rand(2.5, 6), Math.sin(a) * v, rand(0.025, 0.05), pick(PARTY), rand(1.6, 2.8), 4.5); }
  }

  /** 連擊光環：3 連＝火花、5 連＝火焰、10 連＝彩色旋風 */
  aura(tier, pos, time, dt) {
    if (!tier || Math.random() > dt * [0, 14, 30, 52][tier]) return;
    const a = tier === 3 ? time * 9 : Math.random() * 6.283, r = tier === 3 ? 0.55 : 0.42;
    const col = tier === 1 ? '#ffd84d' : tier === 2 ? pick(['#ff6a1f', '#ffb02e', '#ff3d1f']) : pick(PARTY);
    this.drop(pos.x + Math.cos(a) * r, rand(0.05, 0.4), pos.z + Math.sin(a) * r, 0, rand(0.9, 1.8), 0, rand(0.018, 0.034) * (1 + tier * 0.12), col, rand(0.45, 0.85), -0.6);
  }

  coinsFrom(pos, n = 9) {
    for (let i = 0; i < n && this.coins.length < GAME.particles.coins; i++)
      this.coins.push({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-1.3, 1.3), vy: rand(2.4, 4), vz: rand(-1.3, 1.3), t: -i * 0.04, r: Math.random() * 6 });
  }

  puff(x, y, z, size = 0.35, alpha = 0.34, up = 0.5) {
    if (this.quality < 1 && Math.random() > this.quality) return;
    const s = this.steam, i = s.next;
    s.next = (i + 1) % s.life.length;
    s.pos.set([x, y, z], i * 3);
    s.vel.set([rand(-0.08, 0.08), up * rand(0.7, 1.2), rand(-0.08, 0.08)], i * 3);
    s.life[i] = s.max[i] = rand(0.9, 1.6); s.size[i] = size; s.data[i * 2 + 1] = 0; s.vel[i * 3] *= 1 + size;
    s.alpha ??= new Float32Array(s.life.length); s.alpha[i] = alpha;
  }

  puddle(x, z) {
    const p = this.puddles[this.puddleNext++ % this.puddles.length];
    p.mats.forEach((m, i) => m.color.set(this.puddleColors[i]));
    p.t = 0; p.grp.visible = true; p.grp.position.x = x; p.grp.position.z = z; p.grp.rotation.y = Math.random() * 6;
  }

  showRing(table, dt, time) {
    const m = this.ring.material, on = !!table;
    if (on) { this.ring.position.x = table.x; this.ring.position.z = table.z; }
    m.opacity += ((on ? 0.6 + Math.sin(time * 5) * 0.2 : 0) - m.opacity) * Math.min(1, dt * 12);
    this.ring.visible = m.opacity > 0.01;
  }

  update(dt, playerPos, onCoin) {
    // 液滴（陣列以交換方式移除，避免產生垃圾）
    const D = this.drops;
    for (let i = D.length - 1; i >= 0; i--) {
      const d = D[i];
      d.life -= dt;
      if (d.life <= 0) { D[i] = D[D.length - 1]; D.pop(); continue; }
      if (d.stuck) continue;
      d.vy -= d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < d.s * 0.5 && d.vy < 0) { d.y = 0.02; d.stuck = true; }
    }
    for (let i = 0; i < D.length; i++) {
      const d = D[i], s = d.s * clamp((d.life / d.max) * 3, 0, 1), st = d.stuck ? 1.5 : clamp(1 + Math.abs(d.vy) * 0.1, 1, 1.6);
      M.compose(P.set(d.x, d.y, d.z), Q.identity(), S.set(s * (d.stuck ? 1.5 : 1), d.stuck ? s * 0.3 : s * st, s * (d.stuck ? 1.5 : 1)));
      this.dropMesh.setMatrixAt(i, M); this.dropMesh.setColorAt(i, C.set(d.c));
    }
    this.dropMesh.count = D.length;
    if (D.length) { this.dropMesh.instanceMatrix.needsUpdate = true; this.dropMesh.instanceColor.needsUpdate = true; }

    // 硬幣：先彈出，再飛向玩家
    const K = this.coins;
    for (let i = K.length - 1; i >= 0; i--) {
      const c = K[i];
      c.t += dt; c.r += dt * 11;
      if (c.t < 0) continue;
      if (c.t < 0.55) { c.vy -= 8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; }
      else {
        const k = 1 - Math.exp(-(6 + (c.t - 0.55) * 26) * dt);
        c.x += (playerPos.x - c.x) * k; c.y += (1.1 - c.y) * k; c.z += (playerPos.z - c.z) * k;
        if (c.t > 1.15) { onCoin?.(); K[i] = K[K.length - 1]; K.pop(); }
      }
    }
    for (let i = 0; i < K.length; i++) {
      const c = K[i];
      M.compose(P.set(c.x, c.y, c.z), Q.setFromEuler(E.set(1.57, c.r, 0, 'YXZ')), S.setScalar(c.t < 0 ? 0.001 : 1));
      this.coinMesh.setMatrixAt(i, M);
    }
    this.coinMesh.count = K.length;
    if (K.length) this.coinMesh.instanceMatrix.needsUpdate = true;

    // 蒸氣
    const s = this.steam;
    for (let i = 0; i < s.life.length; i++) {
      if (s.life[i] <= 0) { s.data[i * 2 + 1] = 0; continue; }
      s.life[i] -= dt;
      const u = 1 - Math.max(0, s.life[i]) / s.max[i], j = i * 3;
      s.pos[j] += s.vel[j] * dt; s.pos[j + 1] += s.vel[j + 1] * dt; s.pos[j + 2] += s.vel[j + 2] * dt;
      s.data[i * 2] = s.size[i] * (0.5 + u); s.data[i * 2 + 1] = Math.sin(Math.min(1, u * 1.15) * Math.PI) * s.alpha[i];
    }
    this.steamPts.geometry.attributes.position.needsUpdate = true;
    this.steamPts.geometry.attributes.aData.needsUpdate = true;

    for (const p of this.puddles) {
      if (p.t > 12) { p.grp.visible = false; continue; }
      p.t += dt;
      p.grp.scale.setScalar(0.15 + 0.95 * (1 - Math.exp(-p.t * 7)));
      const o = clamp((11 - p.t) / 3, 0, 1) * 0.94;
      p.mats[0].opacity = p.mats[1].opacity = o;
      if (o === 0) p.grp.visible = false;
    }
  }
}
