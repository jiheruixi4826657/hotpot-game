import { BRANCHES, LINKS, NODES } from '../config/talents.js';

const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
const RAD = [128, 222, 222, 314, 408], SPREAD = [0, -14, 14, 0, 0], STEP = 360 / BRANCHES.length, SIZE = [35, 35, 35, 41, 50];

/** 放射狀天賦樹：SVG 畫面＋右側（手機為下方）說明面板 */
export class TalentTree {
  constructor(progress, { onBuy, onBack }) {
    this.p = progress;
    this.onBuy = onBuy;
    this.pos = { root: [0, 0] };
    BRANCHES.forEach((b, i) => b.nodes.forEach((n, k) => {
      const a = ((i * STEP - 90 + SPREAD[k]) * Math.PI) / 180;
      this.pos[n.id] = [Math.cos(a) * RAD[k], Math.sin(a) * RAD[k]];
    }));
    this.build();
    $('tt-buy').onclick = () => this.buy();
    $('tt-back').onclick = onBack;
    $('tt-reset').onclick = () => this.reset();
    this.sel = 'run1';
  }

  build() {
    const svg = $('tt-svg');
    const deco = el('g', { class: 'deco' }, svg);
    for (const r of [78, 222, 314, 462]) el('circle', { r }, deco);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, l = i % 5 ? 468 : 476; el('line', { x1: Math.cos(a) * 462, y1: Math.sin(a) * 462, x2: Math.cos(a) * l, y2: Math.sin(a) * l }, deco); }
    // 分支底色
    BRANCHES.forEach((b, i) => {
      const a0 = ((i * STEP - 90 - STEP * 0.43) * Math.PI) / 180, a1 = ((i * STEP - 90 + STEP * 0.43) * Math.PI) / 180, R = 462, r = 78;
      el('path', { d: `M${Math.cos(a0) * r} ${Math.sin(a0) * r}L${Math.cos(a0) * R} ${Math.sin(a0) * R}A${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R}L${Math.cos(a1) * r} ${Math.sin(a1) * r}A${r} ${r} 0 0 0 ${Math.cos(a0) * r} ${Math.sin(a0) * r}Z`, fill: b.color, opacity: 0.11 }, svg);
    });
    this.links = LINKS.map(([a, b]) => {
      const [x1, y1] = this.pos[a], [x2, y2] = this.pos[b];
      const cross = a !== 'root' && NODES[a].branch !== NODES[b].branch;
      const e = cross ? el('path', { d: `M${x1} ${y1}A222 222 0 0 1 ${x2} ${y2}`, class: 'link' }, svg) : el('line', { x1, y1, x2, y2, class: 'link' }, svg);
      return { e, a, b };
    });
    // 中心：火鍋
    const c = el('g', { class: 'core' }, svg);
    el('circle', { r: 54 }, c);
    el('path', { d: 'M-30 -4H30A30 26 0 0 1 -30 -4Z' }, c);
    el('path', { d: 'M-38 -8H38M-14 -18q8 -8 0 -16M0 -18q8 -8 0 -16M14 -18q8 -8 0 -16', class: 'steam' }, c);

    this.nodes = {};
    for (const b of BRANCHES) b.nodes.forEach((n, k) => {
      const [x, y] = this.pos[n.id], s = SIZE[k];
      const g = el('g', { class: 'node', transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', style: `--c:${b.color}` }, svg);
      el('circle', { r: 52, class: 'hit' }, g);
      if (k === 4) el('polygon', { class: 'shape', points: Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return `${Math.cos(a) * s},${Math.sin(a) * s}`; }).join(' ') }, g);
      else el('circle', { r: s, class: 'shape' }, g);
      if (k >= 3) el('circle', { r: s - 8, class: 'inner' }, g);
      const t = el('text', { class: 'glyph', 'font-size': k === 4 ? 44 : k === 3 ? 36 : 32 }, g);
      t.textContent = n.glyph;
      g.addEventListener('click', () => this.select(n.id));
      g.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (this.sel === n.id) this.buy(); else this.select(n.id); } });
      this.nodes[n.id] = g;
    });
  }

  open() { this.armed = false; this.render(); }
  select(id) { this.sel = id; this.armed = false; this.render(); }

  buy() {
    if (!this.p.buy(this.sel)) return;
    const g = this.nodes[this.sel];
    g.classList.remove('burst'); void g.getBoundingClientRect(); g.classList.add('burst');
    this.onBuy?.(this.sel);
    this.render();
  }

  /** 需要按兩次，避免誤觸 */
  reset() {
    if (!this.p.owned.size) return;
    if (!this.armed) { this.armed = true; clearTimeout(this._r); this._r = setTimeout(() => { this.armed = false; this.render(); }, 3500); }
    else { this.armed = false; this.p.reset(); }
    this.render();
  }

  render() {
    const p = this.p, own = id => id === 'root' || p.owned.has(id);
    for (const l of this.links) l.e.setAttribute('class', 'link' + (own(l.a) && own(l.b) ? ' on' : own(l.a) || own(l.b) ? ' near' : ''));
    for (const id in this.nodes) {
      const st = p.status(id), g = this.nodes[id], n = NODES[id];
      g.setAttribute('class', `node ${st}${id === this.sel ? ' sel' : ''}${g.classList.contains('burst') ? ' burst' : ''}`);
      g.setAttribute('aria-label', `${n.name}，${n.text}，${{ owned: '已習得', ready: '可升級', poor: '錢不夠', locked: '未解鎖' }[st]}，${n.cost} 元`);
    }
    const n = NODES[this.sel], st = p.status(this.sel);
    $('tt-money').textContent = p.money;
    $('tt-branch').textContent = `${n.branch.name}${n.tier === 4 ? '・核心天賦' : ''}`;
    $('tt-branch').style.background = n.branch.color;
    $('tt-name').textContent = n.name;
    $('tt-text').textContent = n.text;
    const b = $('tt-buy');
    b.disabled = st !== 'ready';
    b.textContent = { owned: '已習得', ready: `升級　${n.cost} 元`, poor: `${n.cost} 元，還差 ${n.cost - p.money} 元`, locked: `${n.cost} 元，先習得相鄰天賦` }[st];
    $('tt-reset').textContent = this.armed ? '再按一次確認重置' : '重置天賦（全額退回）';
    $('tt-reset').hidden = !p.owned.size;
    $('tt-legend').replaceChildren(...BRANCHES.map(x => { const e = document.createElement('span'); e.style.setProperty('--c', x.color); e.textContent = `${x.name} ${x.nodes.filter(k => p.owned.has(k.id)).length}/5`; return e; }));
  }
}
