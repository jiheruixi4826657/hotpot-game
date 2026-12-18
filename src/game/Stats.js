import { GAME } from '../config/game.js';

/** 分數、連擊與統計。 */
export class Stats {
  constructor() { this.reset(); }
  reset() {
    Object.assign(this, { score: 0, serves: 0, perfect: 0, spills: 0, nastySpills: 0, turned: 0, tips: 0, combo: 0, maxCombo: 0, seconds: 0, wage: 0, level: 0, jumps: 0, vips: 0, darkServes: 0, gasFixed: 0, helped: 0, right: 0, wrong: 0, endless: 0, lives: 0, boss: null });
  }

  /** 從存檔還原，只接受已知的數字欄位 */
  restore(d) {
    this.reset();
    for (const k of Object.keys(this)) if (k !== 'boss' && Number.isFinite(d[k])) this[k] = Math.max(0, d[k]);
    this.level = Math.min(this.endless ? 99 : GAME.levels.length - 1, Math.floor(this.level));
  }

  /** 結算一次上餐，回傳各筆分數（含文字），分數不會低於 0。 */
  settle(type, result, punish = 0, spillText = '翻倒了！') {
    const S = GAME.scoring[type], out = [];
    if (result === 'miss') {
      this.spills++; this.combo = 0;
      if (type === 'nasty') this.nastySpills++;
      out.push({ text: type === 'nasty' ? '奧客受到制裁！' : spillText, points: S.spill + (type === 'nasty' ? punish : 0), kind: S.spill > 0 ? 'punish' : 'bad' });
    } else {
      this.serves++; this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if (result === 'perfect') this.perfect++;
      out.push({ text: result === 'perfect' ? '完美上餐！' : '上餐成功！', points: S.serve, kind: result });
      if (S.tip) { this.tips++; out.push({ text: '客人給予小費！', points: S.tip, kind: 'tip' }); }
    }
    for (const o of out) this.score = Math.max(0, this.score + o.points);
    return out;
  }

  /** 客人等太久變臉 */
  turn(points, toNasty) { if (toNasty) this.turned++; this.score = Math.max(0, this.score + points); }

  get comboTier() { return GAME.combo.tiers.filter(n => this.combo >= n).length; }
  get won() { return !this.endless && this.score >= GAME.targetScore; }
  get title() { return GAME.titles.find(t => t.when(this)); }
}
