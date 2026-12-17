import { SKINS, TITLES } from '../config/extras.js';

const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 造型商店：點一下先試穿（3D 店員即時換裝），再按按鈕購買或穿上 */
export class Shop {
  constructor(game) {
    this.g = game; this.slot = 'head'; this.try = null;
    $('shop-buy').onclick = () => {
      const it = this.try;
      if (!it || !this.g.progress.takeSkin(this.slot, it.id)) return;
      this.g.audio.play('upgrade'); this.g.dress(); this.g.fx.confetti(this.g.player.pos, 30);
      const got = this.g.progress.claim({ s: this.g.stats, done: false, boss: null });
      if (got.length) this.g.ui.unlocked(got);
      this.render();
    };
  }
  open() { this.try = null; this.render(); }
  close() { this.g.dress(); }

  render() {
    const p = this.g.progress, S = SKINS[this.slot];
    $('shop-money').textContent = p.money;
    $('shop-tabs').replaceChildren(...Object.entries(SKINS).map(([k, v]) => { const b = make('button', k === this.slot ? 'on' : '', v.name); b.onclick = () => { this.slot = k; this.try = null; this.g.dress(); this.render(); }; return b; }));
    const cur = this.try?.id || p.wear[this.slot];
    $('shop-items').replaceChildren(...S.items.map(it => {
      const on = p.wear[this.slot] === it.id, own = p.ownsSkin(it.id);
      const b = make('button', `${it.id === cur ? 'sel' : ''}${on ? ' worn' : ''}`);
      const c = make('i'); c.style.background = it.pot || it.look?.band || it.look?.apron || it.look?.shirt || { chefhat: '#ffffff', chili: '#e3261b', crown: '#ffc531', navy: '#22356b', yellow: '#ffc531' }[it.id] || '#ffffff';
      b.append(c, make('b', '', it.name), make('small', '', on ? '使用中' : own ? '已擁有' : it.cost + ' 元'));
      b.onclick = () => { this.try = it; this.g.dress({ [this.slot]: it.id }); this.g.audio.play('click'); this.render(); };
      return b;
    }));
    const it = this.try || S.items.find(x => x.id === p.wear[this.slot]), buy = $('shop-buy');
    const on = p.wear[this.slot] === it.id, own = p.ownsSkin(it.id);
    buy.disabled = on || (!own && p.money < it.cost);
    buy.textContent = on ? '使用中' : own ? '穿上' : p.money < it.cost ? `還差 ${it.cost - p.money} 元` : `購買　${it.cost} 元`;
  }
}

/** 稱號收藏：點已解鎖的稱號可以配戴 */
export class Titles {
  constructor(game) { this.g = game; }
  open() { this.render(); }
  render() {
    const p = this.g.progress;
    $('titles-count').textContent = `${p.titles.size}／${TITLES.length}`;
    $('titles-list').replaceChildren(...TITLES.map(t => {
      const got = p.titles.has(t.id), on = p.title === t.id;
      const b = make('button', `${got ? 'got' : ''}${on ? ' on' : ''}`);
      b.append(make('b', '', got || !t.secret ? t.name : '？？？'), make('span', '', got || !t.secret ? t.hint : '隱藏稱號'), make('small', '', on ? '配戴中' : got ? '點選配戴' : `獎金 ${t.reward} 元`));
      b.disabled = !got;
      b.onclick = () => { p.title = t.id; p.save(); this.g.audio.play('click'); this.render(); };
      return b;
    }));
  }
}
