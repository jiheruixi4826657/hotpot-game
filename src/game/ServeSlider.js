import { GAME } from '../config/game.js';

/** 滑軌判定（純邏輯，不含畫面，方便測試）。位置 0～1，目標永遠在正中央 0.5。 */
export class ServeSlider {
  constructor() { this.good = GAME.slider.goodHalf; this.perfect = GAME.slider.perfectHalf; this.active = false; this.pos = 0; this.dir = 1; this.age = 0; this.speed = 1; }

  /** 每次上餐都重新初始化：隨機起點（避開中央）、方向與速度 */
  start(rules, rnd = Math.random) {
    const S = GAME.slider;
    this.good = rules?.good ?? S.goodHalf; this.perfect = rules?.perfect ?? S.perfectHalf;
    this.active = true;
    this.age = 0;
    this.dir = rnd() < 0.5 ? 1 : -1;
    this.pos = this.dir > 0 ? rnd() * 0.18 : 1 - rnd() * 0.18;
    this.speed = (1 + (rnd() * 2 - 1) * S.speedJitter) / (rules?.sweep ?? S.sweepSeconds);
  }

  update(dt) {
    if (!this.active) return;
    this.age += dt;
    this.pos += this.dir * this.speed * dt;
    if (this.pos > 1) { this.pos = 2 - this.pos; this.dir = -1; }
    else if (this.pos < 0) { this.pos = -this.pos; this.dir = 1; }
  }

  /** 回傳 'perfect' | 'good' | 'miss'；尚未可按或已結束時回傳 null，因此一次上餐只會有一個結果 */
  press() {
    if (!this.active || this.age < GAME.slider.armDelay) return null;
    this.active = false;
    const d = Math.abs(this.pos - 0.5);
    return d <= this.perfect ? 'perfect' : d <= this.good ? 'good' : 'miss';
  }
  cancel() { this.active = false; }
}
