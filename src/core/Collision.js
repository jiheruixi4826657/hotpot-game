import { clamp } from './utils.js';

/**
 * 輕量碰撞：固定物件用軸對齊方塊（AABB），玩家用圓形。
 * 攝影機以射線對同一批方塊做檢測，所以不會穿牆或穿柱。
 */
export class CollisionWorld {
  constructor(bounds) {
    this.bounds = bounds; // {minX,maxX,minZ,maxZ,height}
    this.boxes = [];
  }

  add(x, z, halfX, halfZ, height, blocksCamera = height > 1.6) {
    const b = this.bounds, gap = 0.75;
    const o = { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ, height, blocksCamera };
    // 與牆之間擠不進去的縫隙直接填滿，避免玩家被夾住
    if (o.minX - b.minX < gap) o.minX = b.minX - 1;
    if (b.maxX - o.maxX < gap) o.maxX = b.maxX + 1;
    if (o.minZ - b.minZ < gap) o.minZ = b.minZ - 1;
    if (b.maxZ - o.maxZ < gap) o.maxZ = b.maxZ + 1;
    this.boxes.push(o);
  }

  /** 把圓形從所有方塊中推出，pos 直接被修改（有 x、z 即可）。 */
  resolve(pos, r) {
    const b = this.bounds;
    for (let pass = 0; pass < 8; pass++) {
      let hit = false;
      for (const o of this.boxes) {
        const nx = clamp(pos.x, o.minX, o.maxX), nz = clamp(pos.z, o.minZ, o.maxZ);
        const dx = pos.x - nx, dz = pos.z - nz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          pos.x = nx + (dx / d) * r;
          pos.z = nz + (dz / d) * r;
        } else { // 圓心已在方塊內：往最近的邊推出
          const l = pos.x - o.minX, R = o.maxX - pos.x, t = pos.z - o.minZ, B = o.maxZ - pos.z;
          const m = Math.min(l, R, t, B);
          if (m === l) pos.x = o.minX - r;
          else if (m === R) pos.x = o.maxX + r;
          else if (m === t) pos.z = o.minZ - r;
          else pos.z = o.maxZ + r;
        }
      }
      pos.x = clamp(pos.x, b.minX + r, b.maxX - r);
      pos.z = clamp(pos.z, b.minZ + r, b.maxZ - r);
      if (!hit) break;
    }
    return pos;
  }

  /** 從 origin 沿單位向量 dir 可行走的最大距離（margin 為攝影機與牆的間隔）。 */
  castCamera(origin, dir, max, margin = 0.28) {
    const b = this.bounds;
    let t = max;
    const plane = (o, d, lo, hi) => {
      if (d > 1e-6) t = Math.min(t, (hi - margin - o) / d);
      else if (d < -1e-6) t = Math.min(t, (lo + margin - o) / d);
    };
    plane(origin.x, dir.x, b.minX, b.maxX);
    plane(origin.z, dir.z, b.minZ, b.cameraMaxZ ?? b.maxZ); // 門口上方有冷氣機，鏡頭不可進入
    plane(origin.y, dir.y, 0, b.height);
    for (const o of this.boxes) {
      if (!o.blocksCamera) continue;
      // 焦點已貼著柱子時縮小間隔，仍確保不會穿入
      const m = origin.x > o.minX - margin && origin.x < o.maxX + margin && origin.z > o.minZ - margin && origin.z < o.maxZ + margin ? 0.02 : margin;
      let t0 = 0, t1 = t, miss = false;
      const slab = (p, d, lo, hi) => {
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) miss = true; return; }
        let a = (lo - p) / d, c = (hi - p) / d;
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        if (t0 > t1) miss = true;
      };
      slab(origin.x, dir.x, o.minX - m, o.maxX + m);
      if (!miss) slab(origin.z, dir.z, o.minZ - m, o.maxZ + m);
      if (!miss) slab(origin.y, dir.y, 0, o.height + m);
      if (!miss && t0 > 0) t = Math.min(t, t0);
    }
    return Math.max(0, t);
  }
}
