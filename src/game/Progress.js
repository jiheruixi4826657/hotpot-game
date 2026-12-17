import { BASE_MODS, ECONOMY, LINKS, NODES } from '../config/talents.js';
import { SKINS, TITLES } from '../config/extras.js';
import { store } from '../core/storage.js';

const skinById = id => { for (const k in SKINS) { const x = SKINS[k].items.find(i => i.id === id); if (x) return x; } return null; };

/** 跨局保存的進度：錢包、天賦、造型與稱號。 */
export class Progress {
  constructor() {
    let d = {};
    try { d = JSON.parse(store.get('progress', '{}')) || {}; } catch { /* 存檔損壞就重新開始 */ }
    this.money = Number.isFinite(d.money) ? Math.max(0, Math.floor(d.money)) : 0;
    this.owned = new Set(Array.isArray(d.owned) ? d.owned.filter(id => NODES[id]) : []);
    const list = v => (Array.isArray(v) ? v : []);
    this.skins = new Set(list(d.skins).filter(id => skinById(id)));
    this.wear = {};
    for (const slot in SKINS) { const id = d.wear?.[slot], first = SKINS[slot].items[0].id; this.wear[slot] = SKINS[slot].items.some(x => x.id === id) && (id === first || this.skins.has(id)) ? id : first; }
    this.titles = new Set(list(d.titles).filter(id => TITLES.some(t => t.id === id)));
    this.title = this.titles.has(d.title) ? d.title : null;
    this.days = Number.isFinite(d.days) ? d.days : 0;
    this.metBoss = !!d.metBoss;
    this.refresh();
  }
  save() {
    store.set('progress', JSON.stringify({ v: 2, money: this.money, owned: [...this.owned], skins: [...this.skins], wear: this.wear, titles: [...this.titles], title: this.title, days: this.days, metBoss: this.metBoss }));
  }

  // ── 造型 ──
  ownsSkin(id) { return this.skins.has(id) || skinById(id)?.cost === 0; }
  /** 沒有就購買，買好直接穿上；回傳是否成功 */
  takeSkin(slot, id) {
    const it = skinById(id);
    if (!this.ownsSkin(id)) { if (this.money < it.cost) return false; this.money -= it.cost; this.skins.add(id); }
    this.wear[slot] = id; this.save();
    return true;
  }
  outfit(preview = {}) {
    const on = Object.keys(SKINS).map(slot => SKINS[slot].items.find(x => x.id === (preview[slot] || this.wear[slot])));
    return { parts: on.map(x => x.look).filter(Boolean), pot: on.find(x => x.pot)?.pot };
  }

  // ── 稱號 ──
  /** 檢查並領取新稱號，回傳這次新解鎖的清單 */
  claim(ctx) {
    const got = TITLES.filter(t => !this.titles.has(t.id) && t.when({ p: this, ...ctx }));
    for (const t of got) { this.titles.add(t.id); this.money += t.reward; this.title ??= t.id; }
    if (got.length) this.save();
    return got;
  }
  get titleName() { return TITLES.find(t => t.id === this.title)?.name || ''; }

  refresh() {
    this.mods = { ...BASE_MODS };
    for (const id of this.owned) for (const [k, v] of Object.entries(NODES[id].fx)) this.mods[k] += v;
  }

  earn(n) { this.money += n; this.save(); }

  /** owned 已習得｜ready 可購買｜poor 錢不夠｜locked 尚未連通 */
  status(id) {
    if (this.owned.has(id)) return 'owned';
    const linked = LINKS.some(([a, b]) => (a === id && (b === 'root' || this.owned.has(b))) || (b === id && (a === 'root' || this.owned.has(a))));
    return !linked ? 'locked' : this.money >= NODES[id].cost ? 'ready' : 'poor';
  }
  get canUpgrade() { return Object.keys(NODES).some(id => this.status(id) === 'ready'); }

  buy(id) {
    if (this.status(id) !== 'ready') return false;
    this.money -= NODES[id].cost;
    this.owned.add(id);
    this.refresh(); this.save();
    return true;
  }
  /** 重置：全額退回 */
  reset() {
    for (const id of this.owned) this.money += NODES[id].cost;
    this.owned.clear();
    this.refresh(); this.save();
  }

  /** 送完一桌的工資 */
  wage(type, result, rnd = Math.random) {
    const [a, b] = ECONOMY.wage, m = this.mods;
    let n = a + Math.floor(rnd() * (b - a + 1));
    if (rnd() < m.extraPay) n++;
    if (type === 'nice') n += m.nicePay;
    if (result === 'perfect' && m.perfectPay) n *= 2;
    return n;
  }

  /** 下班評比與獎金 */
  rate(s) {
    const R = ECONOMY.rating, bad = s.spills - s.nastySpills;
    const score = R.start - bad * R.badSpill - s.turned * R.turned - Math.max(0, s.seconds - R.parSeconds) * R.perSecondOver + (s.serves ? (s.perfect / s.serves) * R.perfect : 0);
    const g = ECONOMY.grades.find(x => score >= x.min);
    return { name: g.name, score: Math.round(score), bonus: Math.round(g.bonus * (1 + this.mods.bonus)) };
  }
}
