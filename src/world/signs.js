import * as THREE from 'three';
import { GAME } from '../config/game.js';

export const DISPLAY = '"HP Display","Microsoft JhengHei","Noto Sans TC",sans-serif';
export const ROUND = '"HP Round","Microsoft JhengHei","Noto Sans TC",sans-serif';
const NAVY = '#1f2f5e', GOLD = '#e9b968';

/** 只用來產生「貼圖」的小工具（遊戲場景本身全部是 3D）。 */
export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const circle = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const center = (g, f, c, t, x, y) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = f; g.fillStyle = c; g.fillText(t, x, y); };

/** 深色木紋地板，長條錯縫 */
export const floorTexture = repeat => canvasTexture(1024, 1024, (g, w, h) => {
  const r = rng(77), rows = 8, rh = h / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 380;
    while (x < w) {
      const len = 420 + r() * 260, v = r() * 26 - 13;
      // 左右超出的部分補畫在另一側，貼圖重複時不會有接縫
      for (const ox of [x, x - w]) {
        g.save(); g.beginPath(); g.rect(ox, i * rh, len, rh); g.clip();
        g.fillStyle = `rgb(${122 + v},${94 + v * 0.9},${78 + v * 0.8})`; g.fillRect(ox, i * rh, len, rh);
        const q = rng(1 + ((i * 991 + Math.floor(len * 7)) | 0));
        for (let k = 0; k < 26; k++) {
          const y = i * rh + q() * rh, a = q() * len;
          g.strokeStyle = k % 4 ? `rgba(62,42,36,${0.1 + q() * 0.25})` : 'rgba(196,164,140,.22)';
          g.lineWidth = 1 + q() * 3; g.beginPath(); g.moveTo(ox + a, y);
          g.bezierCurveTo(ox + a + 80, y + q() * 10 - 5, ox + a + 160, y + q() * 10 - 5, ox + a + 120 + q() * 260, y + q() * 8 - 4); g.stroke();
        }
        g.strokeStyle = 'rgba(40,26,24,.6)'; g.lineWidth = 3; g.strokeRect(ox, i * rh, len, rh);
        g.restore();
      }
      x += len;
    }
  }
}, repeat);

/** 復古格子磚 */
export const checkerTexture = repeat => canvasTexture(512, 512, (g, w) => {
  const s = w / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#d98e74' : '#f6ead6'; g.fillRect(x * s, y * s, s, s); g.strokeStyle = 'rgba(120,80,60,.35)'; g.lineWidth = 3; g.strokeRect(x * s, y * s, s, s); }
}, repeat);

/** 金紋大理石 */
export const marbleTexture = repeat => canvasTexture(1024, 1024, (g, w) => {
  g.fillStyle = '#eee8dd'; g.fillRect(0, 0, w, w);
  const r = rng(42);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = i % 5 ? `rgba(150,142,134,${0.08 + r() * 0.2})` : 'rgba(205,160,70,.55)'; g.lineWidth = i % 5 ? 2 + r() * 7 : 2 + r() * 2;
    let x = r() * w, y = r() * w; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += r() * 190 - 60; y += r() * 190 - 60; g.lineTo(x, y); } g.stroke();
  }
  g.strokeStyle = 'rgba(190,150,80,.7)'; g.lineWidth = 5; for (const k of [0, 512]) { g.strokeRect(k, 0, 512, 512); g.strokeRect(k, 512, 512, 512); }
}, repeat);

/** 淺色木紋：桌面與腰板 */
export const woodTexture = () => canvasTexture(512, 512, (g, w, h) => {
  const r = rng(31);
  g.fillStyle = '#ecd0a2'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 120; k++) {
    const y = r() * h, d = r() * 16 - 8;
    g.strokeStyle = k % 3 ? `rgba(190,142,88,${0.08 + r() * 0.2})` : 'rgba(255,240,212,.35)';
    g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + d, w * 0.7, y - d, w, y); g.stroke();
  }
}, [1, 1]);

/** 鼠尾草綠牆，上緣有嵌燈打下來的暖光 */
export const wallTexture = (len, lamps, base = '#bccba6', stars = false) => canvasTexture(1024, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  if (stars) { const r = rng(21); for (let i = 0; i < 150; i++) { g.globalAlpha = 0.35 + r() * 0.65; circle(g, r() * w, r() * h, 0.8 + r() * 2.4, i % 6 ? '#fff6d0' : '#ffd257'); } g.globalAlpha = 1; }
  const step = w / lamps;
  for (let i = 0; i < lamps; i++) {
    const x = (i + 0.5) * step, s = g.createRadialGradient(x, -30, 0, x, -30, h * 0.95);
    s.addColorStop(0, 'rgba(255,240,170,.95)'); s.addColorStop(0.5, 'rgba(246,232,160,.42)'); s.addColorStop(1, 'rgba(240,230,160,0)');
    g.fillStyle = s; g.save(); g.scale(1, 1); g.fillRect(x - step * 1.2, 0, step * 2.4, h); g.restore();
  }
});

export const tileTexture = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#efe0cb'; g.fillRect(0, 0, w, h);
  const r = rng(9);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) { const v = r() * 10 - 5; g.fillStyle = `rgb(${205 + v},${180 + v},${156 + v})`; g.fillRect(x * 128 + 2, y * 85.4 + 2, 124, 81); }
});

/** 店門外：路樹、對街矮房、馬路；下半部是霧面玻璃與藍色腰帶 */
export const storefrontTexture = (band = NAVY) => canvasTexture(2048, 640, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#bfe6f7'); s.addColorStop(1, '#f1fbff');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 90; i++) circle(g, r() * w, 130 + r() * 150, 40 + r() * 55, ['#5f9c4e', '#78b45c', '#4d8744', '#93c76d'][i % 4]);
  g.fillStyle = '#d9d2c4'; g.fillRect(1180, 120, 520, 260); g.fillStyle = '#b9b0a2'; g.fillRect(1150, 96, 580, 34);
  g.fillStyle = '#9aa0a3'; g.fillRect(1250, 190, 190, 190); g.strokeStyle = '#80868a'; g.lineWidth = 4; for (let y = 200; y < 380; y += 16) { g.beginPath(); g.moveTo(1250, y); g.lineTo(1440, y); g.stroke(); }
  g.fillStyle = '#8ccde0'; g.fillRect(1510, 190, 120, 90);
  g.fillStyle = '#8a8f93'; g.fillRect(0, 380, w, h); g.fillStyle = '#f4d35e'; for (let x = 0; x < w; x += 190) g.fillRect(x, 420, 110, 12);
  // 停在路邊的小貨車
  g.fillStyle = '#f5f6f4'; g.fillRect(330, 270, 300, 110); g.fillRect(380, 200, 220, 80); g.fillStyle = '#5d7c8a'; g.fillRect(400, 214, 80, 58); g.fillRect(496, 214, 86, 58); circle(g, 400, 384, 36, '#2c2d30'); circle(g, 560, 384, 36, '#2c2d30');
  g.fillStyle = 'rgba(247,251,252,.86)'; g.fillRect(0, 330, w, h - 330);
  g.fillStyle = band; g.fillRect(0, 470, 800, 44); g.fillRect(1250, 470, 800, 44);
});

/** 玻璃門上的鍋子標誌 */
export const doorLogoTexture = (shop = GAME.shop, cup = false) => canvasTexture(256, 256, (g, w) => {
  g.clearRect(0, 0, w, w); g.fillStyle = g.strokeStyle = '#3c3a3a'; g.lineWidth = 12; g.lineCap = 'round';
  if (cup) { g.beginPath(); g.moveTo(80, 70); g.lineTo(176, 70); g.lineTo(162, 196); g.lineTo(94, 196); g.closePath(); g.fill(); g.fillRect(68, 54, 120, 18); g.beginPath(); g.moveTo(134, 52); g.lineTo(152, 14); g.stroke(); g.fillStyle = '#fff'; for (const [x, y] of [[112, 176], [132, 180], [150, 174], [122, 158], [142, 158]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } }
  else { g.beginPath(); g.arc(128, 130, 70, 0, Math.PI); g.fill(); g.fillRect(36, 122, 184, 18); }
  if (!cup) for (const x of [96, 128, 160]) { g.beginPath(); g.moveTo(x, 104); g.bezierCurveTo(x + 22, 84, x - 22, 62, x, 36); g.stroke(); }
  center(g, `900 34px ${DISPLAY}`, '#3c3a3a', shop.name, 128, 232);
});

/** 藏青門簾（左右兩片） */
export const norenTexture = (side, shop = GAME.shop, tone = ['#26386c', '#16224a']) => canvasTexture(256, 512, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, tone[0]); s.addColorStop(1, tone[1]);
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  const n = shop.name, sub = shop.tagline, k = Math.ceil(n.length / 2), u = Math.ceil(sub.length / 2);
  const t = side ? n.slice(k) : n.slice(0, k), b = side ? sub.slice(u) : sub.slice(0, u);
  center(g, `900 ${Math.min(170, 210 / Math.max(1, t.length))}px ${DISPLAY}`, '#f5ead2', t, w / 2, 150);
  center(g, `900 54px ${DISPLAY}`, GOLD, b, w / 2, 300);
  g.strokeStyle = GOLD; g.lineWidth = 5; g.beginPath(); g.moveTo(side ? 0 : 40, 360); g.lineTo(side ? 216 : 256, 360); g.stroke();
});

export const boardTexture = () => canvasTexture(1024, 256, (g, w, h) => {
  g.fillStyle = NAVY; g.fillRect(0, 0, w, h);
  center(g, `900 128px ${DISPLAY}`, GOLD, [...GAME.shop.tagline].join(' '), w / 2, 122);
  center(g, `900 30px ${DISPLAY}`, '#e2574c', '端 穩 一 點 ， 拜 託', w / 2, 214);
});

export const tagTexture = (text, sub) => canvasTexture(512, 192, (g, w, h) => {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  center(g, `900 82px ${DISPLAY}`, '#3b2b25', text, w / 2, 80); center(g, `34px ${ROUND}`, '#8a6a4a', sub, w / 2, 150);
});

const bowl = (g, x, y, r, inner, dots) => {
  circle(g, x, y, r, '#f6f1e7'); circle(g, x, y, r * 0.86, inner);
  const q = rng(Math.floor(x * 7 + y * 3) + 11);
  for (let i = 0; i < 12; i++) { const a = q() * 6.28, d = q() * r * 0.62; circle(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.09 + q() * 0.12), dots[i % dots.length]); }
};
const meat = (g, x, y, r) => { circle(g, x, y, r, '#2c2523'); for (let i = 0; i < 7; i++) { const a = i * 0.9; g.save(); g.translate(x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.48); g.rotate(a); g.fillStyle = '#c8323a'; g.beginPath(); g.ellipse(0, 0, r * 0.42, r * 0.22, 0, 0, 7); g.fill(); g.strokeStyle = '#f7c9c4'; g.lineWidth = r * 0.06; g.beginPath(); g.moveTo(-r * 0.3, 0); g.lineTo(r * 0.3, r * 0.05); g.stroke(); g.restore(); } };
const foods = (g, w, h, seed) => {
  g.fillStyle = '#3a2d2a'; g.fillRect(0, 0, w, h);
  const L = [['#e0662b', ['#fff3dc', '#7bb04a', '#ffd27a']], ['#f2e3bd', ['#d98a4a', '#6ea848', '#ffffff']], ['#7bb04a', ['#a9d06e', '#5c9440']], ['#b5271f', ['#ff7a4a', '#ffd27a']], ['#fff6e2', ['#f09a5a', '#f7c9a4']]];
  const P = [[110, 110, 120], [330, 80, 100], [390, 280, 115], [160, 330, 115], [60, 530, 105], [300, 500, 118], [420, 660, 110], [170, 700, 110]];
  P.forEach(([x, y, r], i) => ((i + seed) % 3 === 1 ? meat(g, x, y, r) : bowl(g, x, y, r, ...L[(i + seed) % L.length])));
};

/** 牆上的直式掛畫；在 assets.js 啟用 photo1～6 後會換成你的照片。 */
export const posterTexture = i => canvasTexture(480, 768, (g, w, h) => {
  const band = (t, s) => { g.fillStyle = '#f7f0e2'; g.fillRect(0, 330, w, 118); center(g, `900 66px ${DISPLAY}`, '#2c2523', t, w / 2, 378); center(g, `26px ${ROUND}`, '#8a6a4a', s, w / 2, 428); };
  if (i === 0) { foods(g, w, h, 0); band('新鮮直送', '店員也是新鮮的肝'); }
  else if (i === 1) { foods(g, w, h, 2); band('鍋在人在', '鍋翻了人也還在'); }
  else if (i === 2) foods(g, w, h, 4);
  else if (i === 3) { // 夜色街道光軌
    g.fillStyle = '#1a1c3a'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let k = 0; k < 15; k++) { g.strokeStyle = ['#f08a3c', '#c8462a', '#ffc46b'][k % 3]; g.lineWidth = 3 + (k % 4) * 3; g.beginPath(); g.arc(w * 0.1, h * 0.95, 90 + k * 52, -1.5, 0.1); g.stroke(); }
    for (let k = 0; k < 8; k++) { const a = -1.45 + k * 0.2; g.lineWidth = 4; g.strokeStyle = '#ffb35c'; g.beginPath(); g.moveTo(w * 0.1 + Math.cos(a) * 100, h * 0.95 + Math.sin(a) * 100); g.lineTo(w * 0.1 + Math.cos(a) * 900, h * 0.95 + Math.sin(a) * 900); g.stroke(); }
  } else if (i === 4) { // 藍底金點
    g.fillStyle = '#26386c'; g.fillRect(0, 0, w, h); for (let y = 0; y < 11; y++) for (let x = 0; x < 7; x++) circle(g, 40 + x * 72 + (y % 2) * 24, 40 + y * 70, 7 + ((x * 3 + y) % 3) * 3, GOLD);
  } else { // 員工公告
    g.fillStyle = '#ffd257'; g.fillRect(0, 0, w, h); circle(g, w / 2, 250, 130, '#8a1c14'); circle(g, 196, 220, 15, '#ffd257'); circle(g, 284, 220, 15, '#ffd257');
    g.strokeStyle = '#ffd257'; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.arc(240, 262, 60, 0.35, 2.8); g.stroke();
    center(g, `900 68px ${DISPLAY}`, '#8a1c14', '本月最佳員工', w / 2, 480); center(g, `36px ${ROUND}`, '#8a1c14', '就是你（剩你沒離職）', w / 2, 566); center(g, `900 46px ${DISPLAY}`, '#c8231b', '小心地滑', w / 2, 680);
  }
});

/** 桌上的菜單本與立牌，合在同一張貼圖：左半菜單、右半立牌 */
export const tabletopTexture = () => canvasTexture(512, 384, (g, w, h) => {
  g.fillStyle = '#1e1c1d'; g.fillRect(0, 0, 256, h); g.fillStyle = '#b7a28e'; g.fillRect(14, 14, 228, 356);
  g.save(); g.beginPath(); g.rect(14, 220, 228, 150); g.clip(); g.translate(0, 190); g.scale(0.5, 0.5); foods(g, 480, 400, 1); g.restore();
  center(g, `900 44px ${DISPLAY}`, '#3c3230', GAME.shop.name, 128, 110); center(g, `24px ${ROUND}`, '#5a4a44', '菜單', 128, 160);
  g.fillStyle = NAVY; g.fillRect(256, 0, 128, h); g.fillStyle = '#c8231b'; g.fillRect(384, 0, 128, h);
  center(g, `900 52px ${DISPLAY}`, '#ffd257', '上餐對決', 384, 60); center(g, `900 100px ${DISPLAY}`, '#fff', 'VS', 384, 190);
  center(g, `900 46px ${DISPLAY}`, '#fff', '穩', 320, 310); center(g, `900 46px ${DISPLAY}`, '#fff', '翻', 448, 310);
});

// ── 飲料店 ──
/** 水磨石地板 */
export const terrazzoTexture = repeat => canvasTexture(1024, 1024, (g, w) => {
  g.fillStyle = '#efe6d8'; g.fillRect(0, 0, w, w);
  const r = rng(63), c = ['#e58f74', '#6fb3a2', '#d9b25f', '#b9a994', '#ffffff', '#8a7a6e'];
  for (let i = 0; i < 620; i++) { const s = 5 + r() * 17; g.save(); g.translate(r() * w, r() * w); g.rotate(r() * 6); g.fillStyle = c[(r() * 6) | 0]; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(-s, -s * 0.4); g.lineTo(s * 0.3, -s); g.lineTo(s, s * 0.3); g.lineTo(-s * 0.3, s * 0.8); g.closePath(); g.fill(); g.restore(); }
  g.strokeStyle = 'rgba(150,125,95,.55)'; g.lineWidth = 4; for (const a of [0, 512]) for (const b of [0, 512]) g.strokeRect(a, b, 512, 512);
}, repeat);
const cupArt = (g, x, y, s, c, pearl) => {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#ff7f9c'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, -80); g.lineTo(34, -136); g.stroke();
  g.fillStyle = c; g.beginPath(); g.moveTo(-52, -70); g.lineTo(52, -70); g.lineTo(38, 80); g.lineTo(-38, 80); g.closePath(); g.fill(); g.fillStyle = '#fffaf0'; g.fillRect(-60, -84, 120, 16); g.fillRect(-46, -22, 92, 44);
  g.fillStyle = '#17695f'; g.fillRect(-46, -4, 92, 9); if (pearl) { g.fillStyle = '#2b1712'; for (let i = 0; i < 11; i++) { g.beginPath(); g.arc(-27 + (i % 5) * 13.5 + ((i / 5) | 0) * 4, 70 - ((i / 5) | 0) * 13, 6, 0, 7); g.fill(); } }
  g.restore();
};
/** 吧台上方的飲料單 */
export const teaMenuTexture = shop => canvasTexture(1024, 420, (g, w, h) => {
  g.fillStyle = '#12514a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd98a'; g.lineWidth = 8; g.strokeRect(16, 16, w - 32, h - 32);
  center(g, `900 76px ${DISPLAY}`, '#ffd98a', `${shop.name}　${shop.tagline}`, w / 2, 78);
  [['紅茶', '#b5491d'], ['珍奶', '#e0b684', 1], ['綠茶', '#b9cf5a']].forEach(([t, c, p], i) => { const x = 180 + i * 332; cupArt(g, x, 226, 0.78, c, p); center(g, `900 58px ${DISPLAY}`, '#fff8ea', t, x, 346); });
});
/** 飲料店掛畫 */
export const teaPosterTexture = i => canvasTexture(480, 768, (g, w, h) => {
  const bg = ['#ffd6c4', '#17695f', '#ffe08a', '#bfe3d8', '#f3d3a0', '#12514a'][i % 6]; g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const dark = i % 6 === 1 || i % 6 === 5, ink = dark ? '#fff8ea' : '#3b1512';
  circle(g, w / 2, 320, 190, dark ? '#1f8073' : '#fff8ea'); cupArt(g, w / 2, 340, 1.75, ['#b5491d', '#e0b684', '#b9cf5a'][i % 3], i % 3 === 1);
  const [t, s] = [['搖出人生', '手臂是最好的證明'], ['珍珠要Q', '人生要甜，半糖就好'], ['先喝再說', '天大的事等喝完'], ['排隊的你', '今天也很有耐心'], ['冰塊是正常', '不正常的是點單'], ['本月最佳員工', '搖了三千杯的你']][i % 6];
  center(g, `900 66px ${DISPLAY}`, ink, t, w / 2, 610); center(g, `30px ${ROUND}`, ink, s, w / 2, 682);
});
