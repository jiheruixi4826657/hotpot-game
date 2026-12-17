import * as THREE from 'three';
import { BONES, BI, buildMouths } from './looks.js';

const FACES = { // 眉毛：傾斜、上下位移、嘴型
  neutral: [0.05, 0, 'flat'], happy: [-0.15, 0.018, 'smile'], joy: [-0.25, 0.03, 'grin'],
  angry: [0.55, -0.024, 'frown'], rage: [0.65, -0.026, 'teeth'], shout: [0.6, -0.01, 'shout'],
  shock: [-0.35, 0.045, 'shout'], sad: [-0.5, 0.012, 'frown'], focus: [0.2, -0.008, 'flat'],
};
let mouths = null;

/**
 * 有骨架（Skeleton + SkinnedMesh）的程序化人物。
 * 每一影格先用 set() 寫入目標姿勢，再由 apply() 平滑趨近，
 * 因此任何兩個動作之間都會自動混合。
 * 若設定了 GLB，會顯示 GLB 並播放對應 clip；骨架仍在背後運作，提供手與頭的定位點。
 */
export class Character {
  constructor(geometry, material) {
    mouths ??= buildMouths();
    this.group = new THREE.Group();
    this.bones = [];
    this.b = {};
    const pos = {};
    for (const [name, parent, x, y, z] of BONES) {
      const b = new THREE.Bone();
      b.name = name;
      const P = parent ? pos[parent] : [0, 0, 0];
      b.position.set(x - P[0], y - P[1], z - P[2]);
      pos[name] = [x, y, z];
      if (parent) this.b[parent].add(b);
      this.bones.push(b);
      this.b[name] = b;
    }
    this.material = material.clone(); // 各自一份，才能單獨變色
    this.mesh = new THREE.SkinnedMesh(geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
    this.mesh.add(this.b.hips);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.group.add(this.mesh);

    this.mouth = new THREE.Mesh(mouths.flat, this.material);
    this.mouth.position.set(0, 1.272 - 1.16, 0.222);
    this.b.head.add(this.mouth);

    this.target = new Float32Array(BONES.length * 3);
    this.current = new Float32Array(BONES.length * 3);
    this.hips = new THREE.Vector3();     // 目標位移
    this.hipsNow = new THREE.Vector3();
    this.browNow = [0, 0];
    this.face = 'neutral';
    this.tint = 0; this.tintNow = 0;
    this.glb = null;
    this.setFace('neutral');
  }

  setGeometry(g) { this.mesh.geometry = g; }

  setFace(f) {
    if (this.face === f) return;
    this.face = f;
    this.mouth.geometry = mouths[FACES[f][2]];
  }

  /** 掛上 GLB 模型；傳入 null 則回到佔位人物 */
  setGlb(view) {
    if (this.glb === view) return;
    if (this.glb) this.group.remove(this.glb.root);
    this.glb = view;
    if (view) this.group.add(view.root);
    this.mesh.visible = !view;
  }
  playClip(name) { this.glb?.play(name); }

  begin() { this.target.fill(0); this.hips.set(0, 0, 0); }
  set(name, x = 0, y = 0, z = 0) { const i = BI[name] * 3, t = this.target; t[i] = x; t[i + 1] = y; t[i + 2] = z; }
  add(name, x = 0, y = 0, z = 0) { const i = BI[name] * 3, t = this.target; t[i] += x; t[i + 1] += y; t[i + 2] += z; }

  apply(dt, speed = 16) {
    const k = 1 - Math.exp(-speed * dt), c = this.current, t = this.target;
    const F = FACES[this.face];
    this.browNow[0] += (F[0] - this.browNow[0]) * k;
    this.browNow[1] += (F[1] - this.browNow[1]) * k;
    for (let i = 0; i < this.bones.length; i++) {
      const j = i * 3;
      c[j] += (t[j] - c[j]) * k; c[j + 1] += (t[j + 1] - c[j + 1]) * k; c[j + 2] += (t[j + 2] - c[j + 2]) * k;
      this.bones[i].rotation.set(c[j], c[j + 1], c[j + 2]);
    }
    this.hipsNow.lerp(this.hips, k);
    this.b.hips.position.set(this.hipsNow.x, 0.62 + this.hipsNow.y, this.hipsNow.z);
    // 眉毛內側往下 = 生氣
    this.b.browL.rotation.z = this.browNow[0]; this.b.browR.rotation.z = -this.browNow[0];
    const by = 1.475 - 1.16 + this.browNow[1];
    this.b.browL.position.y = this.b.browR.position.y = by;
    this.tintNow += (this.tint - this.tintNow) * Math.min(1, dt * 4);
    this.material.color.setRGB(1, 1 - this.tintNow * 0.5, 1 - this.tintNow * 0.55);
    this.glb?.mixer.update(dt);
  }

  snapPose() { this.current.set(this.target); this.hipsNow.copy(this.hips); this.tintNow = this.tint; }
  dispose() { this.material.dispose(); this.mesh.skeleton.dispose(); }
}
