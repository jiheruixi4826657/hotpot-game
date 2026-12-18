import * as THREE from 'three';
import { GAME } from '../config/game.js';
import { BRANCHES } from '../config/branches.js';
import { DAILY } from '../config/daily.js';
import { iconUrl } from '../world/orderArt.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mmss = t => `${Math.floor(t / 60)} 分 ${String(Math.floor(t % 60)).padStart(2, '0')} 秒`;
const V = new THREE.Vector3();
const TYPE = { normal: '一般客人', nasty: '奧客', nice: '好客人' };
const signed = n => (n > 0 ? '+' + n : String(n));

/** HTML/CSS 介面，疊在 3D 畫面上。浮動文字與對話框重複使用固定數量的元素。 */
export class UI {
  constructor() {
    this.floats = Array.from({ length: 6 }, () => this._el('float', $('world')));
    this.bubbles = Array.from({ length: 3 }, () => this._el('bubble', $('world')));
    this.fi = 0; this.bi = 0;
    this.promptTable = null;
    this.zones({ good: GAME.slider.goodHalf, perfect: GAME.slider.perfectHalf });
    $('goal').textContent = `／${GAME.targetScore} 分`;
  }
  _el(cls, parent) { const e = document.createElement('div'); e.className = cls; e.hidden = true; parent.append(e); return { e, t: 0, life: 0 }; }

  show(name) {
    for (const id of ['menu', 'pause', 'victory', 'talents', 'shop', 'titles', 'bosses', 'plan']) $(id).hidden = id !== name;
    if (name === 'pause') { $('pause-title').textContent = '休息一下'; $('btn-resume').textContent = '回去上班'; $('btn-quit').hidden = false; }
    $('hud').hidden = !(name === 'hud' || name === 'pause');
    $('fight').hidden = name !== 'fight';
    $('fight-result').hidden = true;
    if (name !== 'victory') $('unlock').hidden = true;
    $('pad').hidden = name !== 'hud' && name !== 'fight';
    document.body.classList.toggle('fighting', name === 'fight');
    $('world').hidden = name !== 'hud' && name !== 'fight';
    if (name !== 'hud') $('period').hidden = true;
    if (name !== 'hud') $('slider').hidden = true;
    document.body.classList.toggle('playing', name === 'hud' || name === 'fight');
    ({ menu: $('btn-start'), pause: $('btn-resume'), victory: $('btn-again'), talents: $('tt-back'), shop: $('shop-back'), titles: $('titles-back'), bosses: $('bosses-back'), plan: $('plan-go') })[name]?.focus({ preventScroll: true });
    if (name === 'hud' || name === 'fight') document.activeElement?.blur();
  }
  /** 紅區寬度會隨難度與天賦改變 */
  zones(r) {
    $('zone-good').style.cssText = `left:${(0.5 - r.good) * 100}%;width:${r.good * 200}%`;
    $('zone-perfect').style.cssText = `left:${(0.5 - r.perfect) * 100}%;width:${r.perfect * 200}%`;
  }
  level(n, name) { $('level').textContent = `第 ${n} 階　${name}`; $('level').dataset.n = n; }
  earned(n) { $('wage').textContent = `工資 ${n} 元`; }
  wallet(p) {
    for (const id of ['menu-money', 'v-money']) $(id).textContent = p.money + ' 元';
    $('menu-title').textContent = p.titleName;
    const last = p.shift; // 有沒做完的班就改成「繼續上班」
    $('btn-start').replaceChildren(last ? '繼續上班' : '開始上班');
    if (last) { const s = document.createElement('small'); s.textContent = `${last.stats.score} 分・${BRANCHES[last.branch].kind}${last.stats.endless ? '無盡' : ''}・${GAME.modes[last.mode].name}`; $('btn-start').append(s); }
    $('btn-fresh').hidden = !last; $('btn-fresh').textContent = '重來'; $('btn-fresh').dataset.ask = '';
    this.tasks(p);
    for (const id of ['btn-talents', 'btn-talents2']) $(id).classList.toggle('ready', p.canUpgrade);
  }
  /** 每日任務清單 */
  tasks(p) {
    const T = p.tasks, left = DAILY.allDone;
    const head = el('h3', '', '今日任務'); head.append(el('small', '', p.day.all ? '全部完成！' : `三個都完成再 +${left} 元`));
    $('tasks').replaceChildren(head, ...T.map(t => { const r = el('div', t.done ? 'done' : ''), m = el('i'); m.style.transform = `scaleX(${t.done ? 1 : t.now / t.n})`; r.append(m, el('span', '', t.text), el('b', '', t.done ? '完成' : `${t.now}/${t.n}　${t.reward} 元`)); return r; }));
  }
  /** 完成任務的通知 */
  task(list) { const all = list.all ? DAILY.allDone : 0; this.notice(`今日任務完成：${list.map(t => t.text).join('、')}${all ? '，全部完成' : ''}　+${list.reduce((a, t) => a + t.reward, all)} 元`); }

  // ── 分店與口味 ──
  setBranch(b) {
    this.branch = b;
    document.querySelector('#btn-ult b').textContent = b.ult;
    document.querySelector('[data-move=soup] b').textContent = b.vessel === 'cup' ? '潑茶' : '潑湯';
  }
  /** 排班表：分店、班別、難度 */
  plan(p) {
    $('branches').replaceChildren(...Object.entries(BRANCHES).map(([id, b]) => {
      const e = el('button', p.branch === id ? 'on' : ''), row = el('span', 'dots');
      e.dataset.branch = id; e.style.setProperty('--c', b.accent);
      for (const f of Object.values(b.flavors)) { const i = el('i'); i.style.backgroundImage = `url(${iconUrl(f)})`; row.append(i); }
      e.append(el('b', '', `${b.name} ${b.kind}`), row, el('small', '', b.about)); e.onclick = () => this.onBranch(id);
      return e;
    }));
    for (const b of document.querySelectorAll('#kinds button')) b.classList.toggle('on', b.dataset.kind === p.kind);
    for (const b of document.querySelectorAll('#modes button')) b.classList.toggle('on', b.dataset.mode === p.mode);
    const B = p.best[p.branch]; $('best').textContent = B.seconds ? `最佳紀錄 ${mmss(B.seconds)}` : `${GAME.endless.lives} 顆心，看你撐多久`;
  }
  /** 手上的口味 */
  hold(f, b, quiet) {
    this.held = f;
    $('hold-i').style.backgroundImage = `url(${iconUrl(f)})`; $('hold-n').textContent = f.name + b.unit;
    const e = $('hold'); e.style.setProperty('--c', f.color); e.style.setProperty('--i', f.ink);
    if (!quiet) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  }
  // ── 時段 ──
  period(p) {
    const e = $('period');
    e.firstChild.textContent = p.name; e.lastChild.textContent = p.peak ? '客人變多、等餐更急，每桌工資 +1 元' : p.id === 'calm' ? '客人變少，喘口氣' : '奧客出沒，小心！';
    e.dataset.id = p.id; e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    clearTimeout(this._p); this._p = setTimeout(() => { e.hidden = true; }, 2600);
  }
  clock(p, h, left) {
    const t = `${Math.floor(h) % 24}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;
    if (this._ct !== t) { this._ct = t; $('clock-t').textContent = t; }
    if (this._cn !== p.id) { this._cn = p.id; $('clock').dataset.id = p.id; $('clock-n').textContent = p.name; }
    $('clock').classList.toggle('soon', left < 5);
  }
  /** 無盡班扣心 */
  hurt() { const e = $('lives'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }

  /** 從開始畫面打開設定：沿用暫停面板 */
  settings() { this.show('pause'); $('hud').hidden = true; $('pause-title').textContent = '設定'; $('btn-resume').textContent = '完成'; $('btn-quit').hidden = true; }
  touchMode() { document.body.classList.add('touch'); }
  stick(s) {
    const e = $('stick'), on = s.id !== null;
    e.classList.toggle('on', on);
    e.classList.toggle('run', Math.hypot(s.x, s.y) > 0.88);
    e.style.left = on ? s.ox + 'px' : ''; e.style.top = on ? s.oy + 'px' : '';
    $('knob').style.transform = `translate(${s.x * 52}px,${s.y * 52}px)`;
  }
  // ── 過場 ──
  cine(on) { document.body.classList.toggle('cine', on); }
  /** 大字卡；title 為 null 時收起 */
  card(title, sub = '', sec = 0) {
    const e = $('card');
    clearTimeout(this._c);
    e.hidden = title === null;
    if (title === null) return;
    $('card-title').textContent = title; $('card-sub').textContent = sub;
    e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    if (sec) this._c = setTimeout(() => { e.hidden = true; }, sec * 1000);
  }
  // ── 突發事件 ──
  event(name, text) { $('event').hidden = !name; if (name) { $('event-name').textContent = name; $('event-text').textContent = text; this.eventTime(1); } }
  eventTime(k) { $('event-bar').style.transform = `scaleX(${k})`; }
  /** 新稱號通知 */
  unlocked(list) { this.notice(`${list.length > 2 ? `獲得 ${list.length} 個新稱號` : `獲得稱號：${list.map(t => `「${t.name}」`).join('')}`}　+${list.reduce((a, t) => a + t.reward, 0)} 元`); }
  /** 上方金色通知；接連發生時排隊顯示 */
  notice(text) {
    if (text) (this._nq ??= []).push(text);
    if (this._u || !this._nq?.length) return;
    const e = $('unlock');
    e.textContent = this._nq.shift();
    e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    this._u = setTimeout(() => { e.hidden = true; this._u = null; this.notice(); }, this._nq.length ? 2400 : 4000);
  }
  // ── 對打 ──
  fightBegin(practice, def) { this.def = def; $('boss-name').textContent = def.name; $('fight-result').hidden = true; $('fight-mode').textContent = practice ? '練習' : '最終對決'; }
  fightEnd() { this.card(null); }
  /** 連擊數；0 時收起 */
  hits(n) { const e = $('hits'); e.hidden = n < 2; if (n < 2) return; $('hits-n').textContent = n; e.dataset.hot = n >= 10 ? 2 : n >= 5 ? 1 : 0; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  /** 被閃光燈閃到：畫面短暫泛白 */
  dazzle() { const e = $('flash'); e.classList.remove('pop', 'soft'); void e.offsetWidth; e.classList.add('soft'); }
  flash() { $('flash').classList.remove('soft'); const e = $('flash'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  fight(P, B, mods) {
    $('rage').style.transform = `scaleX(${P.rage / 100})`; const full = P.rage >= 100;
    if (this._full !== full) { this._full = full; $('btn-ult').classList.toggle('full', full); }
    const set = (id, hp, max = 100) => { $(id).style.transform = `scaleX(${hp / max})`; $(id + '-n').textContent = Math.ceil(hp); $(id).classList.toggle('low', hp / max <= 0.3); };
    const bad = P.weak > 0 ? `攻擊減半 ${Math.ceil(P.weak)}` : P.slow > 0 ? '眼花變慢' : '';
    if (this._bad !== bad) { this._bad = bad; $('debuff').textContent = bad; $('debuff').hidden = !bad; }
    set('hp-p', P.hp); set('hp-b', B.hp, B.max);
    const C = GAME.boss.player;
    for (const e of document.querySelectorAll('#moves button')) {
      const k = e.dataset.move;
      if (!C[k]) continue; // 跳躍沒有冷卻
      const max = C[k].cd * (k === 'roll' ? 1 - mods.rollFast : 1), left = P.cd[k];
      e.style.setProperty('--cd', Math.min(1, left / max)); e.classList.toggle('wait', left > 0);
    }
  }
  fightResult(r, practice) {
    $('fr-title').textContent = r.won ? '練習獲勝！' : `被${this.def.name}擊敗了`;
    $('fr-text').textContent = r.won ? `用了 ${Math.round(r.seconds)} 秒，剩下 ${Math.ceil(r.hp)} HP` : practice ? this.def.tip : this.def.tip + '分數和工資都保留，可以再戰，或是先下班領評比獎金。';
    $('btn-rematch').textContent = '再戰一次'; $('btn-giveup').textContent = practice ? '回到開始畫面' : '認輸下班';
    $('fight-result').hidden = false; $('btn-rematch').focus({ preventScroll: true });
  }
  hideHud() { $('hud').hidden = $('pad').hidden = $('fight').hidden = true; document.body.classList.remove('fighting'); this.prompt(null); }

  score(st, instant, target = GAME.targetScore, from = 0) {
    $('score').textContent = st.score;
    const p = Math.min(1, Math.max(0, st.score - from) / (target - from));
    $('goal').hidden = !!st.endless; $('lives').hidden = !st.endless;
    if (st.endless) $('lives').replaceChildren(...Array.from({ length: GAME.endless.lives }, (_, i) => el('i', i < st.lives ? 'on' : '')));
    $('bar').style.transform = `scaleX(${p})`;
    $('meter').setAttribute('aria-valuenow', st.score);
    if (!instant) { const e = $('score'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
    const c = $('combo');
    c.hidden = st.combo < 2;
    c.dataset.tier = st.comboTier;
    $('combo-n').textContent = st.combo;
  }

  toast(text, points) {
    const e = $('toast');
    e.textContent = text + (points ? `　${signed(points)}` : '');
    e.dataset.bad = points < 0 ? '1' : '';
    e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    clearTimeout(this._t); this._t = setTimeout(() => { e.hidden = true; }, 2600);
  }

  comboBurst(n, tier) {
    const e = $('burst');
    e.dataset.tier = tier;
    e.textContent = `${n} 連上餐！${['', '手感來了', '火力全開', '火鍋之神附身'][tier]}`;
    e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    clearTimeout(this._b); this._b = setTimeout(() => { e.hidden = true; }, 1700);
  }

  prompt(table) {
    const e = $('prompt');
    this.promptTable = table;
    $('btn-serve').disabled = !table;
    e.hidden = !table;
    const want = table?.order && this.branch.flavors[table.order], ok = want === this.held;
    const key = table && table.type + (table.regular?.id || '') + (table.order || '') + (ok ? 1 : 0);
    if (table && e.dataset.key !== key) { e.dataset.key = key; e.dataset.type = table.type; $('prompt-type').textContent = table.regular ? `熟客　${table.regular.name}` : TYPE[table.type];
      const o = $('prompt-order'); o.hidden = !want;
      if (want) { o.className = ok ? 'ok' : 'no'; o.style.setProperty('--c', want.color); o.style.setProperty('--i', want.ink); o.replaceChildren(el('b', '', want.name + this.branch.unit), el('span', '', ok ? '口味正確 +3' : `你端的是${this.held.name}，先去後方換`)); }
    }
  }

  slider(on, session, punish) {
    if (punish !== undefined) this._punish = punish;
    const e = $('slider');
    e.hidden = !on;
    document.body.classList.toggle('aiming', on);
    if (!on || !session) return;
    if (session.result) return;
    const t = session.table.type, S = GAME.scoring[t];
    e.dataset.result = '';
    e.dataset.type = t;
    $('slider-who').textContent = session.table.regular ? `熟客　${session.table.regular.name}` : TYPE[t];
    $('slider-pts').textContent = `上餐 ${signed(S.serve + S.tip + (session.table.order && this.branch.flavors[session.table.order] === this.held ? 3 : 0))}　翻倒 ${signed(S.spill + (t === 'nasty' ? this._punish || 0 : 0))}`;
    $('slider-msg').textContent = document.body.classList.contains('touch') ? '方塊進紅區時，點一下畫面！' : '方塊進紅區時，按左鍵！';
  }
  sliderPos(p) { $('block').style.left = p * 100 + '%'; }
  judge(r, note) { $('slider').dataset.result = r; $('slider-msg').textContent = { perfect: 'Perfect！完美命中', good: 'Good！穩穩上桌', miss: 'Miss！手滑了' }[r]; if (note) $('slider-msg').textContent = note; }

  float(pos, r, i) {
    const f = this.floats[this.fi++ % this.floats.length];
    f.pos = pos; f.dy = i * 52; f.t = -i * 0.35; f.life = 1.7;
    f.e.className = 'float ' + r.kind;
    f.e.innerHTML = `<span></span><b>${r.plain ? '' : signed(r.points) + (r.unit || '')}</b>`;
    f.e.firstChild.textContent = r.text;
  }

  say(customer, text, type, sec) {
    const b = this.bubbles.find(x => x.who === customer && !x.e.hidden) || this.bubbles[this.bi++ % this.bubbles.length];
    b.who = customer; b.t = 0; b.life = sec; b.e.textContent = text; b.e.dataset.type = type;
  }

  hush(customers) { for (const b of this.bubbles) if (customers.includes(b.who)) { b.life = 0; b.e.hidden = true; } }

  clearWorld() { for (const x of [...this.floats, ...this.bubbles]) { x.life = 0; x.e.hidden = true; } this.prompt(null); $('burst').hidden = $('toast').hidden = $('event').hidden = true; this.card(null); this.cine(false); }

  _pin(e, pos, cam, extra = '', drop = 0) {
    V.copy(pos).project(cam);
    const ok = V.z < 1 && Math.abs(V.x) < 1.15 && Math.abs(V.y) < 1.2;
    if (ok) {
      const x = Math.min(innerWidth - 124, Math.max(124, (V.x * 0.5 + 0.5) * innerWidth)), y = Math.max(Math.min(150, innerHeight * 0.33) + drop, (-V.y * 0.5 + 0.5) * innerHeight);
      e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) ${extra}`;
    }
    return ok;
  }

  update(dt, cam) {
    cam.updateMatrixWorld();
    for (const f of this.floats) {
      if (f.life <= 0) continue;
      f.t += dt;
      if (f.t >= f.life) { f.life = 0; f.e.hidden = true; continue; }
      const k = Math.max(0, f.t), pop = k < 0.18 ? 0.4 + (k / 0.18) * 0.75 : Math.max(1, 1.15 - (k - 0.18));
      const on = f.t >= 0 && this._pin(f.e, f.pos, cam, `translateY(${(f.dy - k * 62).toFixed(1)}px) scale(${pop.toFixed(3)})`);
      f.e.hidden = !on;
      f.e.style.opacity = Math.min(1, (f.life - f.t) * 3);
    }
    for (const b of this.bubbles) {
      if (b.life <= 0) continue;
      b.t += dt;
      if (b.t >= b.life || !b.who.present) { b.life = 0; b.e.hidden = true; continue; }
      b.who.headPosition(P2); P2.y += 0.62;
      b.e.hidden = !this._pin(b.e, P2, cam, `scale(${Math.min(1, b.t * 7).toFixed(2)})`);
    }
    if (this.promptTable) { P2.set(this.promptTable.x, 2.45, this.promptTable.z); this._pin($('prompt'), P2, cam, '', (this.promptTable.order ? 96 : 58) + (innerWidth < 560 ? 34 : 0)); }
  }

  fps(v, tier) { $('fps').textContent = `${Math.round(v)} FPS・${{ high: '高', medium: '中', low: '低', save: '省電' }[tier]}`; }

  victory(st, grade) {
    const t = st.title;
    $('v-title').textContent = t.name; $('v-note').textContent = t.note;
    const rows = [['成功上餐', `${st.serves} 次${st.helped ? `（幫手 ${st.helped}）` : ''}`], ['送對口味', `${st.right} 次（送錯 ${st.wrong}）`], ['Perfect', st.perfect + ' 次'], ['最高連擊', st.maxCombo], ['好客人小費', st.tips + ' 次'], [this.branch.spills, `${st.spills} 次（制裁奧客 ${st.nastySpills}）`], ['等太久變奧客', st.turned + ' 桌'], [st.endless ? '撐過時間' : '下班時間', mmss(st.seconds)], ['本局工資', st.wage + ' 元'], [`評比 ${grade.name} 獎金`, grade.bonus + ' 元']];
    if (st.endless) rows.push(['最佳紀錄', mmss(grade.best) + (grade.record ? '（新紀錄！）' : '')]);
    $('v-head').textContent = st.endless ? '無盡班結帳單' : '下班結帳單';
    if (grade.boss) rows.push([`打敗${st.boss.name}`, grade.boss + ' 元']);
    $('v-grade').textContent = grade.name; $('v-grade').dataset.g = grade.name;
    $('v-rows').replaceChildren(...rows.map(([a, b]) => { const r = document.createElement('div'), k = document.createElement('dt'), d = document.createElement('dd'); k.textContent = a; d.textContent = b; r.append(k, d); return r; }));
    $('v-score').textContent = st.score;
    this.show('victory');
  }
}
const P2 = new THREE.Vector3();
