import * as THREE from 'three';
import { DISPLAY, canvasTexture } from './signs.js';

/** 口味圖示，畫在 100×100 的範圍內（每種口味的形狀都不同，不只靠顏色分辨） */
const ICON = {
  chili(g) { g.fillStyle = '#e3170f'; g.beginPath(); g.moveTo(26, 30); g.bezierCurveTo(44, 18, 66, 34, 66, 52); g.bezierCurveTo(66, 74, 54, 88, 36, 92); g.bezierCurveTo(46, 76, 42, 60, 28, 50); g.closePath(); g.fill(); g.strokeStyle = '#2f8f46'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(38, 28); g.quadraticCurveTo(44, 10, 60, 10); g.stroke(); g.fillStyle = '#ffb3a3'; g.beginPath(); g.ellipse(54, 50, 4, 11, -0.2, 0, 7); g.fill(); },
  kelp(g) { g.strokeStyle = '#0f7f74'; g.lineCap = 'round'; g.lineWidth = 14; for (const x of [30, 52, 74]) { g.beginPath(); g.moveTo(x, 90); g.bezierCurveTo(x - 20, 68, x + 20, 44, x - 2, 14); g.stroke(); } },
  tomato(g) { g.fillStyle = '#ee4a22'; g.beginPath(); g.ellipse(50, 58, 38, 33, 0, 0, 7); g.fill(); g.fillStyle = '#3f9a3c'; for (let i = 0; i < 5; i++) { g.save(); g.translate(50, 30); g.rotate(i * 1.257); g.beginPath(); g.ellipse(0, -11, 6, 14, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(34, 52, 6, 10, 0.4, 0, 7); g.fill(); },
  _cup(g, c) { g.strokeStyle = '#3b1512'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(54, 34); g.lineTo(64, 4); g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(22, 34); g.lineTo(78, 34); g.lineTo(70, 94); g.lineTo(30, 94); g.closePath(); g.fill(); g.fillStyle = '#3b1512'; g.fillRect(16, 25, 68, 11); },
  cup(g) { ICON._cup(g, '#a8321c'); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(36, 46, 13, 13); g.fillRect(52, 54, 13, 13); },
  boba(g) { ICON._cup(g, '#e0b684'); g.fillStyle = '#2b1712'; for (const [x, y] of [[38, 84], [52, 86], [64, 83], [44, 72], [58, 72], [38, 62]]) { g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); } },
  leaf(g) { g.fillStyle = '#2f8f46'; g.beginPath(); g.moveTo(14, 84); g.bezierCurveTo(8, 34, 46, 8, 90, 12); g.bezierCurveTo(94, 58, 64, 94, 14, 84); g.fill(); g.strokeStyle = '#dff3c8'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(16, 84); g.quadraticCurveTo(42, 46, 74, 28); g.stroke(); },
};
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const badge = (g, f, x, y, d) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.fill(); g.save(); const s = (d * 0.74) / 100; g.translate(x - 50 * s, y - 50 * s); g.scale(s, s); ICON[f.icon](g); g.restore(); };

const cache = {};
/** 桌上的點餐牌；match：手上的正好是這一種 */
export function orderTexture(id, f, unit, match) {
  return (cache[id + match] ??= canvasTexture(512, 208, (g, w, h) => {
    if (match) { g.fillStyle = '#ffc531'; round(g, 2, 2, w - 4, h - 4, 100); g.fill(); g.strokeStyle = '#3b1512'; g.lineWidth = 4; g.stroke(); }
    const m = match ? 20 : 12;
    g.fillStyle = '#fff'; round(g, m, m, w - m * 2, h - m * 2, 92); g.fill();
    g.fillStyle = f.color; round(g, m + 10, m + 10, w - m * 2 - 20, h - m * 2 - 20, 80); g.fill();
    badge(g, f, 106, h / 2, 132);
    g.font = `900 ${unit ? 92 : 116}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = f.ink; g.fillText(f.name + unit, 322, h / 2 + 4);
  }));
}
/** 換口味台上方的大招牌 */
export const stationTexture = (f, unit, title) => canvasTexture(512, 360, (g, w, h) => {
  g.fillStyle = '#fff'; round(g, 4, 4, w - 8, h - 8, 54); g.fill();
  g.fillStyle = f.color; round(g, 18, 18, w - 36, h - 36, 42); g.fill();
  badge(g, f, 112, 138, 164);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = f.ink; g.font = `900 124px ${DISPLAY}`; g.fillText(f.name, 344, 142);
  g.fillStyle = '#fff8ea'; round(g, 40, 246, w - 80, 78, 39); g.fill();
  g.fillStyle = '#3b1512'; g.font = `900 48px ${DISPLAY}`; g.fillText(`走上來${title}`, w / 2, 288);
});
const urls = {};
/** 介面用的小圖示（CSS 背景） */
export function iconUrl(f) {
  return (urls[f.icon] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 120; badge(c.getContext('2d'), f, 60, 60, 118); return c.toDataURL(); })());
}

export function orderSprite() {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  s.renderOrder = 9; s.visible = false;
  return s;
}
