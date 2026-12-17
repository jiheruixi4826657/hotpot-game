import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { ASSETS } from '../config/assets.js';

/** 集中載入 GLB、貼圖與照片。未啟用或載入失敗的項目回傳 null，由佔位素材接手。 */
export class AssetManager {
  constructor() { this.models = {}; this.textures = {}; this.failed = []; }

  async load(onProgress) {
    const jobs = [];
    const gltf = new GLTFLoader(), tex = new THREE.TextureLoader();
    for (const [k, a] of Object.entries(ASSETS.models)) if (a.enabled) jobs.push([a.path, gltf.loadAsync(a.path).then(g => { this.models[k] = this._normalize(g, a); })]);
    for (const set of [ASSETS.textures, ASSETS.images])
      for (const [k, a] of Object.entries(set)) if (a.enabled) jobs.push([a.path, tex.loadAsync(a.path).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.textures[k] = t; })]);
    let done = 0;
    await Promise.all(jobs.map(([path, p]) => p.catch(e => { this.failed.push(path); console.warn(`[素材] 無法載入 ${path}，改用佔位素材。`, e.message || e); }).then(() => onProgress?.(++done / jobs.length))));
  }

  _normalize(g, cfg) {
    const root = g.scene;
    root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(root, true);
    const s = cfg.height / Math.max(1e-4, b.max.y - b.min.y);
    const c = b.getCenter(new THREE.Vector3());
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false; } });
    return { root, animations: g.animations, cfg, s, offset: new THREE.Vector3(-c.x * s, -b.min.y * s, -c.z * s) };
  }

  has(key) { return !!this.models[key]; }

  /** 產生一份可獨立擺放的模型：{ root, mixer, play } */
  instance(key) {
    const m = this.models[key];
    if (!m) return null;
    const inner = cloneSkinned(m.root);
    inner.scale.multiplyScalar(m.s);
    inner.position.multiplyScalar(m.s).add(m.offset);
    const root = new THREE.Group();
    root.rotation.y = m.cfg.rotationY || 0;
    root.add(inner);
    const mixer = new THREE.AnimationMixer(inner);
    const actions = {};
    for (const [state, clip] of Object.entries(m.cfg.clips || {})) {
      const c = THREE.AnimationClip.findByName(m.animations, clip);
      if (!c) continue;
      const a = actions[state] = mixer.clipAction(c);
      if (/serve|spill/.test(state)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
    }
    let current = null, name = '';
    const play = state => {
      if (state === name) return;
      name = state;
      const next = actions[state] || actions.idle || actions.wait;
      if (!next || next === current) return;
      next.reset().fadeIn(0.18).play();
      current?.fadeOut(0.18);
      current = next;
    };
    return { root, mixer, play };
  }
}
