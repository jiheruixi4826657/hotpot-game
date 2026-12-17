import { BASE_MODS, ECONOMY, LINKS, NODES } from '../config/talents.js';
import { store } from '../core/storage.js';

/** 跨局保存的進度：錢包與已習得天賦。 */
export class Progress {
  constructor() {
    let d = {};
    try { d = JSON.parse(store.get('progress', '{}')) || {}; } catch { /* 存檔損壞就重新開始 */ }
    this.money = Number.isFinite(d.money) ? Math.max(0, Math.floor(d.money)) : 0;
    this.owned = new Set(Array.isArray(d.owned) ? d.owned.filter(id => NODES[id]) : []);
    this.refresh();
  }
  save() { store.set('progress', JSON.stringify({ v: 1, money: this.money, owned: [...this.owned] })); }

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
