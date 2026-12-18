import { DECOR, HELPERS, SKINS, TITLES } from '../config/extras.js';
import { BOSSES } from '../config/bosses.js';
import { REGULAR, REGULARS } from '../config/regulars.js';

const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const GROUPS = { skin: ['造型', SKINS], decor: ['裝潢', DECOR], help: ['幫手', null] };

/** 商店：造型與裝潢可先試看（3D 畫面即時更換），再按按鈕購買或使用；幫手是雇用制 */
export class Shop {
  constructor(game) {
    this.g = game; this.group = 'skin'; this.slot = 'head'; this.try = null;
    $('shop-buy').onclick = () => {
      const p = this.g.progress, it = this.try || this.current();
      const ok = this.group === 'help' ? p.toggleHelper(it.id) : p.takeSkin(this.slot, it.id);
      if (!ok) return;
      this.g.audio.play('upgrade'); this.g.dress(); this.g.fx.confetti(this.g.player.pos, 30);
      this.g.helpers.reset();
      const got = p.claim({ s: this.g.stats, done: false, boss: null });
      if (got.length) this.g.ui.unlocked(got);
      this.render();
    };
  }
  open() { this.try = null; this.render(); }
  close() { this.g.dress(); }
  current() { return this.group === 'help' ? HELPERS[0] : GROUPS[this.group][1][this.slot].items.find(x => x.id === this.g.progress.wear[this.slot]); }
  go(group, slot) { this.group = group; this.slot = slot; this.try = null; this.g.dress(); this.render(); }

  render() {
    const p = this.g.progress, help = this.group === 'help', set = GROUPS[this.group][1];
    $('shop-money').textContent = p.money;
    $('shop-groups').replaceChildren(...Object.entries(GROUPS).map(([k, [name, v]]) => { const b = make('button', k === this.group ? 'on' : '', name); b.onclick = () => this.go(k, v ? Object.keys(v)[0] : null); return b; }));
    $('shop-tabs').hidden = help;
    if (!help) $('shop-tabs').replaceChildren(...Object.entries(set).map(([k, v]) => { const b = make('button', k === this.slot ? 'on' : '', v.name); b.onclick = () => this.go(this.group, k); return b; }));
    const sel = this.try || this.current(), items = help ? HELPERS : set[this.slot].items;
    const own = it => (help ? p.helpers.has(it.id) : p.ownsSkin(it.id)), on = it => (help ? p.working(it.id) : p.wear[this.slot] === it.id);
    $('shop-items').replaceChildren(...items.map(it => {
      const b = make('button', `${it.id === sel.id ? 'sel' : ''}${on(it) ? ' worn' : ''}`), c = make('i');
      c.style.background = it.dot || it.pot || it.look?.band || it.look?.apron || it.look?.shirt || { chefhat: '#ffffff', chili: '#e3261b', crown: '#ffc531', navy: '#22356b', yellow: '#ffc531' }[it.id] || '#ffffff';
      b.append(c, make('b', '', it.name), make('small', '', on(it) ? (help ? '上班中' : '使用中') : own(it) ? (help ? '休息中' : '已擁有') : it.cost + ' 元'));
      b.onclick = () => { this.try = it; if (!help) this.g.dress({ [this.slot]: it.id }); this.render(); };
      return b;
    }));
    const note = $('shop-note'); note.hidden = !sel.text; note.textContent = sel.text || '';
    const buy = $('shop-buy'), lack = !own(sel) && p.money < sel.cost;
    buy.disabled = lack || (!help && on(sel));
    buy.textContent = lack ? `還差 ${sel.cost - p.money} 元` : !own(sel) ? `${help ? '雇用' : '購買'}　${sel.cost} 元` : help ? (on(sel) ? '請他休息' : '請他上班') : on(sel) ? '使用中' : '使用';
  }
}

/** 收藏：稱號（點已解鎖的可以配戴）與熟客故事 */
export class Titles {
  constructor(game) { this.g = game; this.tab = 'titles'; for (const b of document.querySelectorAll('#col-tabs button')) b.onclick = () => { this.tab = b.dataset.tab; this.render(); }; }
  open() { this.render(); }

  regulars() {
    const p = this.g.progress, max = REGULAR.levels.at(-1);
    $('titles-count').textContent = `${REGULARS.reduce((a, x) => a + p.bondLevel(x.id), 0)}／${REGULARS.length * REGULAR.levels.length} 段故事`;
    $('titles-list').replaceChildren(...REGULARS.map(x => {
      const n = p.bond[x.id], lv = p.told[x.id], met = n > 0 || lv > 0, next = REGULAR.levels[lv];
      const d = make('article', met ? 'got' : ''), bar = make('div', 'meter'), i = make('i');
      i.style.transform = `scaleX(${Math.min(1, n / max)})`; bar.append(i);
      d.append(make('b', '', met ? x.name : '？？？'), make('span', '', met ? x.job : '還沒遇到的熟客'), bar, make('small', '', next ? `好感 ${n}，到 ${next} 解鎖下一段` : `好感 ${n}，已是老朋友`));
      x.story.slice(0, lv).forEach(t => d.append(make('p', '', t)));
      return d;
    }));
  }

  render() {
    const p = this.g.progress;
    for (const b of document.querySelectorAll('#col-tabs button')) b.classList.toggle('on', b.dataset.tab === this.tab);
    $('titles-list').classList.toggle('wide', this.tab === 'regulars');
    if (this.tab === 'regulars') { this.regulars(); return; }
    $('titles-count').textContent = `${p.titles.size}／${TITLES.length}`;
    $('titles-list').replaceChildren(...TITLES.map(t => {
      const got = p.titles.has(t.id), on = p.title === t.id;
      const b = make('button', `${got ? 'got' : ''}${on ? ' on' : ''}`);
      b.append(make('b', '', got || !t.secret ? t.name : '？？？'), make('span', '', got || !t.secret ? t.hint : '隱藏稱號'), make('small', '', on ? '配戴中' : got ? '點選配戴' : `獎金 ${t.reward} 元`));
      b.disabled = !got;
      b.onclick = () => { p.title = t.id; p.save(); this.render(); };
      return b;
    }));
  }
}

/** 挑戰奧客：選一位魔王練習 */
export class BossPicker {
  constructor(game, onPick) { this.g = game; this.onPick = onPick; this.pics = {}; }
  open() {
    const p = this.g.progress;
    $('bosses-list').replaceChildren(...Object.entries(BOSSES).map(([id, d]) => {
      const b = make('button'), n = p.wins[id], box = make('div');
      b.dataset.boss = id; b.style.setProperty('--c', d.color);
      box.append(make('b', '', d.name), make('small', '', `${d.style}・${n ? `打敗 ${n} 次` : p.seen.has(id) ? '尚未打敗' : '還沒遇過'}`), make('span', '', d.tip));
      b.append(this.pics[id] ??= this.g.portrait(d), box); b.onclick = () => this.onPick(id);
      return b;
    }));
  }
}
