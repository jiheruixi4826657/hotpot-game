export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** 與影格率無關的平滑趨近 */
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[(Math.random() * arr.length) | 0];
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const backOut = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.70158 * t * t * t + 1.70158 * t * t; };
/** 角度差，落在 -PI ~ PI */
export const angleDelta = (from, to) => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};
export function weightedPick(weights, r = Math.random()) {
  let total = 0;
  for (const k in weights) total += weights[k];
  r *= total;
  let last;
  for (const k in weights) { last = k; r -= weights[k]; if (r < 0) return k; }
  return last;
}
