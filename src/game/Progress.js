import { BASE_MODS, ECONOMY, LINKS, NODES } from '../config/talents.js';
import { DECOR, HELPERS, SKINS, TITLES } from '../config/extras.js';
import { GAME } from '../config/game.js';
import { BRANCHES } from '../config/branches.js';
import { DAILY, dailyTasks, today } from '../config/daily.js';
import { BOSSES } from '../config/bosses.js';
import { REGULAR, REGULARS } from '../config/regulars.js';
import { store } from '../core/storage.js';

/** 所有可購買、可裝備的欄位：造型＋裝潢 */
export const SLOTS = { ...SKINS, ...DECOR };
const skinById = id => { for (const k in SLOTS) { const x = SLOTS[k].items.find(i => i.id === id); if (x) return x; } return null; };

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
    for (const slot in SLOTS) { const id = d.wear?.[slot], first = SLOTS[slot].items[0].id; this.wear[slot] = SLOTS[slot].items.some(x => x.id === id) && (id === first || this.skins.has(id)) ? id : first; }
    this.titles = new Set(list(d.titles).filter(id => TITLES.some(t => t.id === id)));
    this.title = this.titles.has(d.title) ? d.title : null;
    this.days = Number.isFinite(d.days) ? d.days : 0;
    this.metBoss = !!d.metBoss;
    this.branch = BRANCHES[d.branch] ? d.branch : 'hotpot';
    this.kind = d.kind === 'endless' ? 'endless' : 'normal';       // 正常班／無盡班
    this.worked = new Set(list(d.worked).filter(id => BRANCHES[id])); // 上過班的分店
    this.best = {};                                                   // 無盡班最佳紀錄
    for (const id in BRANCHES) { const b = d.best?.[id]; this.best[id] = { score: Number.isFinite(b?.score) ? b.score : 0, seconds: Number.isFinite(b?.seconds) ? b.seconds : 0 }; }
    this.day = d.day && typeof d.day.date === 'string' ? { date: d.day.date, n: { ...d.day.n }, done: list(d.day.done), all: !!d.day.all } : null;
    this.seen = new Set(list(d.seen).filter(id => BOSSES[id])); // 遇過的魔王
    this.wins = {};                                             // 各魔王的擊敗次數
    for (const id in BOSSES) this.wins[id] = Number.isFinite(d.wins?.[id]) ? d.wins[id] : 0;
    if (this.metBoss) this.seen.add('king');                    // 舊存檔只遇過第一位
    if (this.titles.has('boss') && !d.wins) this.wins.king = 1;
    this.lastBoss = BOSSES[d.lastBoss] ? d.lastBoss : null;
    this.nextBoss = BOSSES[d.nextBoss] ? d.nextBoss : null;
    this.mode = GAME.modes[d.mode] ? d.mode : 'normal';
    this.helpers = new Set(list(d.helpers).filter(id => HELPERS.some(h => h.id === id)));   // 已雇用
    this.resting = new Set(list(d.resting).filter(id => this.helpers.has(id)));             // 今天休息
    this.bond = {};
    for (const x of REGULARS) { const n = d.bond?.[x.id]; this.bond[x.id] = Number.isFinite(n) ? Math.max(0, n) : 0; }
    this.told = {}; // 已領過禮金的最高階段
    for (const x of REGULARS) { const n = d.told?.[x.id]; this.told[x.id] = Number.isFinite(n) ? n : 0; }
    this.refresh();
  }
  save() {
    store.set('progress', JSON.stringify({ v: 2, money: this.money, owned: [...this.owned], skins: [...this.skins], wear: this.wear, titles: [...this.titles], title: this.title, days: this.days, metBoss: this.metBoss, wins: this.wins, seen: [...this.seen], lastBoss: this.lastBoss, nextBoss: this.nextBoss, mode: this.mode, branch: this.branch, kind: this.kind, worked: [...this.worked], best: this.best, day: this.day, helpers: [...this.helpers], resting: [...this.resting], bond: this.bond, told: this.told }));
  }

  // ── 上班中途存檔 ──
  /** 尚未下班的那一局；沒有或損壞時回傳 null */
  get shift() {
    try {
      const d = JSON.parse(store.get('shift', 'null'));
      if (!d || !Number.isFinite(d.stats?.score) || !GAME.modes[d.mode]) return null;
      if (!BRANCHES[d.branch]) d.branch = 'hotpot'; // 舊存檔
      return d;
    } catch { return null; }
  }
  saveShift(stats, saves) { const { boss, ...rest } = stats; store.set('shift', JSON.stringify({ mode: this.mode, branch: this.branch, saves, stats: rest })); }
  clearShift() { store.del('shift'); }

  // ── 每日任務 ──
  /** 今天的三個任務與進度；換日自動重抽 */
  get tasks() {
    const date = today();
    if (this.day?.date !== date) this.day = { date, n: {}, done: [], all: false };
    return dailyTasks(date).map(t => ({ ...t, now: Math.min(t.n, Math.floor(this.day.n[t.id] || 0)), done: this.day.done.includes(t.id) }));
  }
  /** 回報一件事；回傳這次剛完成的任務（獎金已入帳） */
  track(key, n = 1) {
    const got = [];
    for (const t of this.tasks) {
      if (t.key !== key || t.done) continue;
      const D = this.day, v = D.n[t.id] = t.max ? Math.max(D.n[t.id] || 0, n) : (D.n[t.id] || 0) + n;
      if (v >= t.n) { D.done.push(t.id); this.money += t.reward; got.push(t); }
      this._dirty = true;
    }
    if (got.length && !this.day.all && this.day.done.length >= DAILY.count) { this.day.all = true; this.money += DAILY.allDone; got.all = true; }
    if (got.length) this.save();
    return got;
  }

  // ── 造型 ──
  ownsSkin(id) { return this.skins.has(id) || skinById(id)?.cost === 0; }
  /** 沒有就購買，買好直接穿上；回傳是否成功 */
  takeSkin(slot, id) {
    const it = skinById(id);
    if (!this.ownsSkin(id)) { if (this.money < it.cost) return false; this.money -= it.cost; this.skins.add(id); }
    this.wear[slot] = id; this.refresh(); this.save();
    return true;
  }
  outfit(preview = {}) {
    const on = Object.keys(SKINS).map(slot => SKINS[slot].items.find(x => x.id === (preview[slot] || this.wear[slot])));
    return { parts: on.map(x => x.look).filter(Boolean), pot: on.find(x => x.pot)?.pot };
  }

  /** 目前裝潢；preview 為試看中的項目 */
  decor(preview = {}) { return Object.fromEntries(Object.keys(DECOR).map(k => [k, preview[k] || this.wear[k]])); }

  // ── 幫手 ──
  /** 未雇用就付錢，已雇用則切換上班／休息；回傳是否成功 */
  toggleHelper(id) {
    const h = HELPERS.find(x => x.id === id);
    if (!this.helpers.has(id)) { if (this.money < h.cost) return false; this.money -= h.cost; this.helpers.add(id); }
    else if (!this.resting.delete(id)) this.resting.add(id);
    this.save();
    return true;
  }
  working(id) { return this.helpers.has(id) && !this.resting.has(id); }

  // ── 熟客 ──
  bondLevel(id) { return REGULAR.levels.filter(n => this.bond[id] >= n).length; }
  /** 增減好感；若解鎖新故事，發禮金並回傳 { level, gift } */
  addBond(id, n) {
    this.bond[id] = Math.max(0, this.bond[id] + n);
    const lv = this.bondLevel(id);
    let out = null;
    if (lv > this.told[id]) { const gift = REGULAR.gifts[lv - 1]; this.told[id] = lv; this.money += gift; out = { level: lv, gift }; }
    this.save();
    return out;
  }

  get modeRule() { return GAME.modes[this.mode]; }
  setBranch(id) { this.branch = id; this.save(); }
  setKind(k) { this.kind = k; this.save(); }
  setMode(m) { this.mode = m; this.save(); }

  // ── 魔王輪替 ──
  /** 這次輪到誰：沒遇過的依序登場，都遇過後隨機且不連續同一位。決定後存檔，重開也不會換人 */
  drawBoss() {
    if (!this.nextBoss) {
      const ids = Object.keys(BOSSES), pool = ids.filter(id => id !== this.lastBoss);
      this.nextBoss = ids.find(id => !this.seen.has(id)) || pool[Math.floor(Math.random() * pool.length)];
    }
    this.seen.add(this.nextBoss); this.metBoss = true; this.save();
    return this.nextBoss;
  }
  /** 這一局結束，下次換人 */
  closeBoss() { if (this.nextBoss) { this.lastBoss = this.nextBoss; this.nextBoss = null; this.save(); } }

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
    for (const slot in DECOR) for (const [k, v] of Object.entries(DECOR[slot].items.find(x => x.id === this.wear[slot])?.fx || {})) this.mods[k] += v;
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
    if (s.endless) { // 無盡班看撐了多久
      const E = GAME.endless, name = E.grades.find(([sec]) => s.seconds >= sec)[1];
      return { name, bonus: Math.round(Math.floor(s.seconds / E.secondsPerCoin) * (1 + this.mods.bonus) * this.modeRule.reward) };
    }
    const R = ECONOMY.rating, bad = s.spills - s.nastySpills;
    const score = R.start - bad * R.badSpill - s.turned * R.turned - Math.max(0, s.seconds - R.parSeconds) * R.perSecondOver + (s.serves ? (s.perfect / s.serves) * R.perfect : 0);
    const g = ECONOMY.grades.find(x => score >= x.min);
    return { name: g.name, score: Math.round(score), bonus: Math.round(g.bonus * (1 + this.mods.bonus) * this.modeRule.reward) };
  }
}
