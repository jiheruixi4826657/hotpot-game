import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GAME } from '../config/game.js';
import { DIALOGUES } from '../config/dialogues.js';
import { BRANCHES, ORDER } from '../config/branches.js';
import { store } from '../core/storage.js';
import { Input, IS_TOUCH } from '../core/Input.js';
import { CameraRig } from '../core/CameraRig.js';
import { AssetManager } from '../core/AssetManager.js';
import { AudioManager } from '../core/AudioManager.js';
import { angleDelta, damp, pick, rand } from '../core/utils.js';
import { buildRestaurant, TABLES } from '../world/Restaurant.js';
import { TEA_TABLES } from '../world/TeaShop.js';
import { Stations } from '../world/Stations.js';
import { buildIcons } from '../world/icons.js';
import { Player } from '../characters/Player.js';
import { Character } from '../characters/Character.js';
import { LOOKS, buildMouths } from '../characters/looks.js';
import { lookGeometry } from '../characters/Customer.js';
import { TableSlot } from './TableSlot.js';
import { ServeSlider } from './ServeSlider.js';
import { Stats } from './Stats.js';
import { Effects } from './Effects.js';
import { Progress } from './Progress.js';
import { Hazards } from '../world/Hazards.js';
import { BossFight } from './BossFight.js';
import { RandomEvents } from './RandomEvents.js';
import { Helpers } from './Helpers.js';
import { REGULAR, REGULARS } from '../config/regulars.js';

const V = new THREE.Vector3();
const IN_GAME = new Set(['playing', 'aim', 'hold', 'resolve']);
const PAUSABLE = new Set([...IN_GAME, 'entry', 'fight']);
const ENTRY = 3.4; // 入場動畫秒數

/**
 * 遊戲主控。狀態流程：
 * loading → menu → entry（入場動畫）→ playing ⇄ aim（滑軌）→ hold（顯示判定）→ resolve（上餐或翻倒）→ playing … → fight（超級奧客）→ victory
 * 任何遊戲中狀態都可以進入 paused 再回來。
 */
export class Game {
  constructor(canvas, ui) {
    this.ui = ui;
    this.state = 'loading';
    this.time = 0;
    this.manual = false; // 測試時由外部呼叫 step()
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1b1a20');
    this.camera = new THREE.PerspectiveCamera(GAME.camera.fov, 1, 0.1, 60);
    this.audio = new AudioManager();
    this.assets = new AssetManager();
    this.input = new Input(canvas);
    this.slider = new ServeSlider();
    this.stats = new Stats();
    this.progress = new Progress();
    this.rules = {}; // 目前難度＋天賦換算後的數值，餐桌與滑軌共用
    this.clock = { last: 0, acc: 0, frames: 0, fps: 60 };
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, IS_TOUCH ? GAME.quality.maxPixelRatioTouch : GAME.quality.maxPixelRatio);
    this._resize = () => this.resize();
    window.addEventListener('resize', this._resize);
    this.resize();
  }

  async init(onProgress) {
    await this.assets.load(onProgress);
    this.audio.load();
    const pm = new THREE.PMREMGenerator(this.renderer), env = new RoomEnvironment();
    this.scene.environment = pm.fromScene(env, 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    env.dispose?.(); pm.dispose();

    this.skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide });
    this.iconMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0 });
    this.icons = buildIcons();
    this.sites = {};
    const last = this.progress.shift; // 有沒做完的班，就直接開那家店
    this.setBranch(last?.branch || this.progress.branch);
    this.player = new Player(this.scene, this.skin, this.world.collision, this.assets);
    this.player.onStep = run => { this.audio.play('step'); if (run > 0.5 && this.player.hasPot && Math.random() < 0.6) this.fx.dribble(this.player.pot.group.getWorldPosition(V), this.player.vel); };
    this.applyLevel();
    this.fx = new Effects(this.scene);
    this.hazards = new Hazards(this.scene, this.skin);
    this.events2 = new RandomEvents(this);
    this.boss = new BossFight(this);
    this.helpers = new Helpers(this, this.assets);
    this.hazards.blocked = (x, z) => this.world.blocked(x, z);
    this.player.onLand = k => { this.audio.play('step'); for (let i = 0; i < 5; i++) this.fx.puff(this.player.pos.x + rand(-0.3, 0.3), 0.08, this.player.pos.z + rand(-0.3, 0.3), 0.28, 0.3, 0.15); if (k > 0.5 && this.player.hasPot) for (let i = 0; i < 4; i++) this.fx.dribble(this.player.pot.group.getWorldPosition(V), this.player.vel); };
    this.rig = new CameraRig(this.camera, this.world.collision);
    this.enterSite();
    this.setQuality('auto');

    this.input.onClick = () => this.click();
    this.input.onLockLost = () => this.pause();
    this.input.onJump = () => { if (this.state === 'fight') this.fightKey('jump'); else this.jump(); };
    this.input.onAltClick = () => this.fightKey('kick');
    this.input.onKey = code => { const k = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'soup', KeyE: 'soup', KeyQ: 'ult', KeyR: 'ult', ShiftLeft: 'roll', ShiftRight: 'roll' }[code]; if (k) this.fightKey(k); };
    this.input.onEscape = () => this.pause();
    this.input.tapNow = () => this.state === 'aim' || this.state === 'entry' || (this.state === 'fight' && this.boss.phase === 'enter');
    this.input.onStick = s => this.ui.stick(s);
    this.input.onTouchMode = () => this.ui.touchMode();
    if (this.input.touch) this.ui.touchMode();
    this.resetWorld();
    this.toMenu();
    this.resize();
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setAnimationLoop(now => this.frame(now));
  }

  // ───────── 分店 ─────────
  /** 建好一間店的場景、桌位、換口味台與櫃台人員；第一次進去才建立 */
  makeSite(id) {
    const branch = BRANCHES[id], root = new THREE.Group();
    this.scene.add(root);
    const world = buildRestaurant(root, this.assets, branch, this.scene);
    const lines = t => (branch.lines || DIALOGUES)[t];
    const tables = (id === 'tea' ? TEA_TABLES : TABLES).map(layout => new TableSlot(root, this.skin, this.assets, this.icons, layout, branch));
    for (const t of tables) {
      t.rules = this.rules; t.icon.material = this.iconMat;
      t.onArrive = s => this.greet(s); t.onTurn = s => this.turnSour(s); t.onHurry = s => this.ui.say(s.lead, pick(lines(s.type).hurry), s.type, 2.4);
      t.onLeave = s => { for (const c of s.guests) for (let i = 0; i < 5; i++) this.fx.puff(c.group.position.x + rand(-0.2, 0.2), 0.5 + i * 0.2, c.group.position.z + rand(-0.2, 0.2), 0.5, 0.6, 0.3); };
      t.pickRegular = () => this.pickRegular();
    }
    const stations = new Stations(root, this.skin, this.assets, branch);
    stations.visible = false;
    world.setShift(true, stations.boxes);
    const chef = new Character(lookGeometry(id === 'tea' ? LOOKS.barista : LOOKS.chef), this.skin);
    chef.group.position.set(-4.5, 0, -8.1); root.add(chef.group);
    return { id, branch, root, world, tables, stations, chef, lines };
  }
  setBranch(id) {
    const s = (this.sites[id] ??= this.makeSite(id)), old = this.site;
    if (old === s) return;
    if (old) { for (const t of old.tables) t.clear(); old.stations.visible = false; old.root.visible = old.root.matrixWorldAutoUpdate = false; }
    s.root.visible = s.root.matrixWorldAutoUpdate = true;
    this.site = s; this.branchId = id;
    Object.assign(this, { branch: s.branch, world: s.world, tables: s.tables, stations: s.stations, chef: s.chef, lines: s.lines });
    if (this.rig) this.enterSite();
  }
  /** 換店後，玩家、鏡頭、特效與介面都接到新的場景 */
  enterSite() {
    this.player.collision = this.rig.collision = this.world.collision;
    this.player.setVessel(this.branch.vessel);
    this.hold(Object.keys(this.branch.flavors)[0], true);
    this.dress();
    this.ui.setBranch(this.branch);
    this.setPeriod(0, true);
    if (this.tier) this.applyTier();
  }
  /** 換成另一種口味 */
  hold(id, quiet) {
    const f = this.branch.flavors[id], had = this.rules.held;
    this.rules.held = id;
    this.player.pot.setFlavor(id); this.fx.setLiquid(f, this.branch.food);
    this.ui.hold(f, this.branch, quiet);
    if (quiet || had === id) return;
    this.player.potScale = 0; this.audio.play('upgrade'); this.buzz(25);
    this.fx.sparkle(this.player.pos, 16, 3.4);
  }
  /** 營業時段；now 為 true 時光線立刻到位 */
  setPeriod(i, now) {
    this.period = i; const p = GAME.periods[i];
    this.world.sky(p, now);
    this.applyLevel();
    if (!now && IN_GAME.has(this.state)) { this.ui.period(p); this.audio.play(p.peak ? 'levelUp' : 'click'); }
  }
  /** 依上班秒數算出現在是哪個時段 */
  tickPeriod(now) {
    const P = GAME.periods, all = P.reduce((a, p) => a + p.seconds, 0);
    let t = this.stats.seconds % all, i = 0;
    while (t >= P[i].seconds) t -= P[i++].seconds;
    if (i !== this.period || now) this.setPeriod(i, now);
    const [a, b] = P[i].clock, h = a + ((b - a) * t) / P[i].seconds;
    this.ui.clock(P[i], h, P[i].seconds - t);
  }

  /** 回報每日任務進度 */
  daily(key, n = 1) {
    const got = this.progress.track(key, n);
    if (!got.length) return;
    this.ui.task(got); this.audio.play('upgrade');
  }

  // ───────── 流程 ─────────
  toMenu() {
    this.state = 'menu';
    this.stations.visible = false;
    this.player.faceYaw = this.player.yaw = 0.12;
    this.ui.show('menu');
    this.ui.wallet(this.progress);
  }

  /** 套用造型；preview 可傳入試穿中的項目 */
  dress(preview) { const o = this.progress.outfit(preview); this.player.dress(o.parts, o.pot); this.world.decorate(this.progress.decor(preview)); }

  /** 手機震動（iPhone 的瀏覽器不支援，會自動略過） */
  buzz(ms) { if (this.input.touch && this.vibrate !== false) navigator.vibrate?.(ms); }

  /** 熟客上門：同一時間只有一位 */
  pickRegular() {
    if (!IN_GAME.has(this.state) || Math.random() > REGULAR.chance || this.tables.some(t => t.regular)) return null;
    const rest = REGULARS.filter(x => x.id !== this.lastRegular);
    const x = pick(rest); this.lastRegular = x.id;
    return x;
  }
  /** 熟客好感變化 */
  bond(reg, n) {
    const got = this.progress.addBond(reg.id, n);
    if (got) { this.ui.toast(`${reg.name}好感升級！送你 ${got.gift} 元，新故事在「收藏」`, 0); this.audio.play('upgrade'); this.claim(); }
  }

  /** 檢查新稱號並通知 */
  claim(extra = {}) {
    const got = this.progress.claim({ s: this.stats, done: false, boss: null, ...extra });
    if (got.length) { this.ui.unlocked(got); this.audio.play('upgrade'); }
    return got;
  }

  /** 依本局分數與天賦算出目前規則 */
  /** 第 n 階的難度；無盡班超過最後一階後會繼續變難 */
  levelRule(n) {
    const A = GAME.levels, last = A.length - 1;
    if (n <= last) return A[n];
    const k = n - last, L = A[last];
    return { at: L.at + k * GAME.endless.step, name: `加班 ${k} 級`, sweep: Math.max(0.42, L.sweep * 0.95 ** k), zone: Math.max(0.5, L.zone * 0.96 ** k), patienceLoss: Math.min(19, L.patienceLoss + k), respawn: Math.max(0.3, L.respawn * 0.93 ** k), hazards: L.hazards };
  }

  applyLevel() {
    const H = GAME.periods[this.period || 0];
    const L = this.levelRule(this.stats.level), m = this.progress.mods, D = this.progress.modeRule, S = GAME.slider, W = GAME.customers.weights;
    Object.assign(this.rules, {
      sweep: S.sweepSeconds * L.sweep * H.sweep * D.sweep * (1 + m.slow),
      good: S.goodHalf * L.zone * D.zone * (1 + m.zone),
      perfect: S.perfectHalf * L.zone * D.zone * (1 + m.perfect),
      patience: Math.max(9, GAME.patience.seconds - L.patienceLoss + D.patience + m.patience),
      weights: { ...W, nice: W.nice + m.nice, nasty: W.nasty + H.nasty, normal: W.normal - m.nice - H.nasty },
      respawn: L.respawn * D.respawn * H.respawn, eat: H.eat, niceCalm: m.niceCalm,
    });
    if (this.hazards) this.hazards.count = Math.max(0, Math.min(GAME.hazards.max, L.hazards + (this.stats.level ? D.hazards : 0)));
    this.ui.level(this.stats.level + 1, (this.progress.mode === 'normal' ? '' : D.name + '・') + L.name);
  }

  checkLevel() {
    const n = this.stats.level + 1, next = this.stats.endless || n < GAME.levels.length ? this.levelRule(n) : null;
    if (!next || this.stats.score < next.at || this.stats.won) return;
    this.stats.level++;
    this.applyLevel();
    const heal = this.stats.endless && n % GAME.endless.healEvery === 0 && this.stats.lives < GAME.endless.lives;
    if (heal) { this.stats.lives++; this.showScore(true); }
    this.ui.toast(`難度上升：${next.name}${heal ? '，補 1 顆心' : ''}`, 0);
    this.audio.play('levelUp');
  }

  /** opening：正式開始時只先坐幾桌，其餘陸續入座 */
  resetWorld(opening = false) {
    this.stats.reset();
    this.hazards.reset();
    this.events2.reset();
    if (this.boss.phase !== 'off') this.boss.cleanup();
    if (this.period) this.setPeriod(0, true); else this.applyLevel();
    this.saves = this.progress.mods.saves;
    this.serveQueued = 0;
    this.slider.cancel();
    this.session = null;
    this.active = null;
    this.events = [];
    this.talkIn = 3;
    this.slow = 1;
    this.fx.reset();
    this.ui.clearWorld();
    this.player.reset();
    this.player.mods = this.progress.mods;
    this.helpers.reset();
    const C = GAME.customers, order = opening ? [...this.tables].sort(() => Math.random() - 0.5) : this.tables;
    order.forEach((t, i) => {
      if (!opening || i < C.openingTables) t.arrive();
      else { t.clear(); t.timer = (i - C.openingTables + 1) * C.openingGap; }
    });
  }

  /** 自動存下這一局；還沒有任何成績時不存 */
  saveShift() {
    const s = this.stats;
    if (!this.onShift || !(s.score || s.serves || s.spills || s.turned)) return;
    this.progress.saveShift(s, this.saves);
    this._saved = `${s.score}/${s.serves}/${s.spills}/${s.turned}`; this._saveIn = 5;
  }
  /** 成績有變化立刻存，其餘每 5 秒存一次 */
  autosave(dt) {
    const s = this.stats;
    if (!this.onShift) return;
    this._saveIn = (this._saveIn ?? 5) - dt;
    if (this._saveIn <= 0 || this._saved !== `${s.score}/${s.serves}/${s.spills}/${s.turned}`) this.saveShift();
  }

  /** resume：接續上次沒做完的班 */
  start(resume = false) {
    const last = resume ? this.progress.shift : null;
    this.audio.unlock();
    if (last) this.progress.setMode(last.mode); else this.progress.clearShift();
    if (last) this.setBranch(last.branch); else if (this.branchId !== this.progress.branch) this.setBranch(this.progress.branch);
    if (this.progress.branch !== this.branchId) this.progress.setBranch(this.branchId);
    this.resetWorld(true);
    if (!last && this.progress.kind === 'endless') { this.stats.endless = 1; this.stats.lives = GAME.endless.lives; }
    this.hold(Object.keys(this.branch.flavors)[0], true);
    if (last) { this.stats.restore(last.stats); if (Number.isFinite(last.saves)) this.saves = last.saves; this.applyLevel(); }
    this.tickPeriod(true);
    this.stations.visible = true; this.world.setShift(true);
    this.progress.worked.add(this.branchId);
    this.onShift = true; this._saved = null;
    this.rig.snap(this.player.pos, 0);
    this.state = 'entry';
    this.entryT = 0;
    this.player.pos.z = 6.6;
    if (!last) { this.progress.days++; this.progress.save(); }
    if (last) this.ui.card('歡迎回來', `從 ${this.stats.score} 分繼續`);
    else this.ui.card(`第 ${this.progress.days} 天上班`, this.progress.titleName ? `「${this.progress.titleName}」報到！` : '新人報到！');
    this.ui.cine(true);
    this.ui.show('hud');
    this.showScore(true);
    this.ui.earned(this.stats.wage);
    this.input.lockFailed = false;
    this.input.takeLook(0);
    this.input.lock();
  }

  /** 入場動畫結束，正式開始 */
  beginShift() {
    this.state = 'playing';
    this.player.pos.set(GAME.player.start[0], 0, GAME.player.start[1]);
    this.player.yaw = this.player.faceYaw = GAME.player.startYaw;
    this.rig.snap(this.player.pos, 0);
    this._f = null;
    this.greetAt = -9;
    this.ui.cine(false); this.ui.card('上班！', '', 0.7);
    this.audio.play('levelUp');
    this.after(0.7, () => { const t = this.tables.find(x => x.type === 'nasty' && x.waiting); if (t) this.greet(t); }); // 開場就有奧客
  }

  /** 進門走向定位，鏡頭從前方繞到背後 */
  updateEntry(dt, time) {
    const t = (this.entryT += dt), P = this.player, [sx, sz] = GAME.player.start;
    const walk = Math.min(1, t / 2.3), z = 6.6 + (sz - 6.6) * walk;
    P.pos.set(sx, 0, z); P.faceYaw = P.yaw = Math.PI;
    P.speed = walk < 1 ? 1.5 : damp(P.speed, 0, 10, dt);
    const c = P.char; c.begin(); P.group.rotation.y = P.yaw;
    P.poseMove(dt, time);
    if (t > 2.35 && t < 2.95) { c.set('armR', -2.9, 0, -0.5); c.set('foreR', -0.1); c.setFace('joy'); } // 舉手報到
    c.apply(dt, 18); P.updateTray(dt, time, 0, 0, 0);
    const k = Math.min(1, Math.max(0, (t - 1.5) / 1.8)), e = k * k * (3 - 2 * k), yaw = Math.PI * (1 - e) + 0.25 * Math.sin(e * Math.PI);
    const d = 2.6 + e * 1.7, y = 1.05 + e * 1.85, cam = this.camera;
    V.set(P.pos.x, 1.2 + e * 0.3, P.pos.z);
    cam.position.set(V.x + Math.sin(yaw) * d * 0.94, y, Math.min(7.0, V.z + Math.cos(yaw) * d * 0.94));
    cam.lookAt(V);
    if (t >= ENTRY) this.beginShift();
  }

  // ───────── 超級奧客 ─────────
  startBoss(practice = false, id = null) {
    this.session = null; this.events = []; this.active = null; this.serveQueued = 0; this.slow = 1;
    this.events2.reset(); this.hazards.reset(); this.hazards.count = 0; this.helpers.hide();
    this.player.stop(); this.player.play('move'); this.player.refill(); this.player.potScale = 1;
    this.ui.clearWorld(); this.ui.slider(false); this.ui.prompt(null);
    id = practice ? id || 'king' : this.progress.drawBoss();
    this.state = 'fight';
    this.saveShift();
    this.input.releaseTouch();
    this.boss.begin(practice, id);
    this.ui.show('fight');
  }

  /** 從開始畫面直接練習（沒有獎金） */
  practice(id = 'king') {
    this.onShift = false;
    this.audio.unlock();
    this.resetWorld();
    this.input.lockFailed = false; this.input.takeLook(0); this.input.lock();
    this.startBoss(true, id);
  }

  /** 魔王大頭照：畫到小張離屏畫布，選單用 */
  portrait(def) {
    const S = 192, R = this.renderer, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 10);
    const m = new THREE.Mesh(lookGeometry(LOOKS[def.look]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    const mouth = new THREE.Mesh(buildMouths().teeth, m.material), sun = new THREE.DirectionalLight('#fff3e0', 2.6);
    sun.position.set(1.5, 3, 3); mouth.position.set(0, 1.272, 0.222);
    scene.add(new THREE.HemisphereLight('#ffffff', '#c9a98a', 1.9), sun, m, mouth);
    cam.position.set(0.55, 1.55, 2.5); cam.lookAt(0, 1.33, 0);
    const rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), buf = new Uint8Array(S * S * 4), a = R.getClearAlpha();
    R.setRenderTarget(rt); R.setClearAlpha(0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, S, S, buf); R.setRenderTarget(null); R.setClearAlpha(a);
    rt.dispose(); m.material.dispose();
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), img = x.createImageData(S, S), lin = v => Math.round(255 * Math.pow(v / 255, 1 / 2.2));
    for (let i = 0; i < buf.length; i += 4) { // 上下翻轉，並由線性色轉成螢幕色
      const p = i / 4, o = ((S - 1 - Math.floor(p / S)) * S + (p % S)) * 4;
      img.data[o] = lin(buf[i]); img.data[o + 1] = lin(buf[i + 1]); img.data[o + 2] = lin(buf[i + 2]); img.data[o + 3] = buf[i + 3];
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  fightKey(name) { if (this.state === 'fight') this.boss.action(name); }

  fightDone(r) {
    this.stats.boss = r;
    if (!this.boss.practice) { if (r.won) { this.progress.wins[r.id]++; this.progress.save(); this.daily('boss'); } this.claim({ boss: r }); }
    if (r.won && !this.boss.practice) { this.boss.cleanup(); this.win(); return; }
    this.input.unlock();
    this.ui.fightResult(r, this.boss.practice);
    this.state = 'fightover';
  }
  rematch() { const p = this.boss.practice, id = this.boss.id; this.boss.cleanup(); this.input.lockFailed = false; this.input.takeLook(0); this.input.lock(); this.startBoss(p, id); }
  leaveFight() { const p = this.boss.practice; this.boss.cleanup(); if (p) this.quitToMenu(); else this.win(); }

  pause() {
    if (!PAUSABLE.has(this.state)) return;
    this.resumeTo = this.state;
    this.state = 'paused';
    this.audio.holdMusic(true);
    this.input.keys.clear();
    this.input.releaseTouch();
    this.input.unlock();
    this.ui.show('pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = this.resumeTo;
    this.audio.holdMusic(false);
    if (this.state === 'aim') this.slider.age = 0;
    this.ui.show(this.state === 'fight' ? 'fight' : 'hud');
    this.ui.slider(this.state === 'aim' || this.state === 'hold', this.session);
    this.input.takeLook(0);
    this.input.lock();
  }

  quitToMenu() { this.saveShift(); this.onShift = false; this.input.unlock(); this.resetWorld(); this.toMenu(); }

  win() {
    this.state = 'victory';
    this.onShift = false; this.progress.clearShift(); this.progress.closeBoss(); // 已下班，這一局結清
    this.session = null;
    this.events = [];
    this.active = null;
    this.slow = 1;
    this.player.stop(); this.player.play('victory');
    this.ui.slider(false);
    this.ui.hideHud();
    this.rig.swingTo = 0;
    this.audio.play('victory');
    this.fx.confetti(this.player.pos, 90);
    this.confettiIn = 1.2;
    this.hazards.reset(); this.stations.visible = false;
    const endless = !!this.stats.endless;
    const grade = this.progress.rate(this.stats);
    const bossWon = this.stats.boss?.won;
    grade.boss = bossWon ? Math.round(GAME.boss.reward * this.progress.modeRule.reward) : 0;
    this.helpers.hide();
    this.progress.earn(grade.bonus + grade.boss);
    if (endless) {
      const b = this.progress.best[this.branchId];
      grade.record = this.stats.seconds > b.seconds; grade.best = Math.max(b.seconds, this.stats.seconds);
      b.seconds = grade.best; b.score = Math.max(b.score, this.stats.score); this.progress.save();
      this.daily('endless', this.stats.seconds);
    } else this.daily('shift');
    const got = this.progress.claim({ s: this.stats, done: !endless, endless, grade: grade.name, boss: null });
    this.after(0.9, () => { this.input.unlock(); this.ui.victory(this.stats, grade); this.ui.wallet(this.progress); if (got.length) this.ui.unlocked(got); });
  }

  /** 更新分數列；無盡班改顯示到下一級的進度與剩下的心 */
  showScore(instant) {
    const s = this.stats;
    if (!s.endless) { this.ui.score(s, instant, GAME.targetScore, 0); return; }
    this.ui.score(s, instant, this.levelRule(s.level + 1).at, this.levelRule(s.level).at);
  }
  /** 無盡班少一顆心；歸零就收工 */
  loseLife(why) {
    const s = this.stats;
    if (!s.endless || s.lives <= 0) return;
    s.lives--;
    this.showScore(true); this.ui.hurt(); this.buzz(120);
    if (s.lives > 0) { this.ui.toast(`${why}，剩 ${s.lives} 顆心`, 0); return; }
    this.win();
  }

  after(sec, fn) { this.events.push({ t: sec, fn }); }

  /** 等太久變臉：一般客人 → 奧客（扣分）、好客人 → 一般客人 */
  turnSour(table) {
    if (table.regular) this.bond(table.regular, -1);
    const from = table.type, rule = GAME.patience.turns[from];
    const points = rule.points ? Math.min(0, rule.points + this.progress.mods.turnRelief) : 0;
    for (const c of table.guests) for (let i = 0; i < 6; i++) this.fx.puff(c.group.position.x + rand(-0.25, 0.25), 0.7 + i * 0.17, c.group.position.z + rand(-0.25, 0.25), 0.55, 0.7, 0.3);
    table.turnInto(rule.to);
    this.stats.turn(points, rule.to === 'nasty');
    this.showScore(!points);
    this.ui.toast(from === 'nice' ? '好客人等太久，變成一般客人' : '客人等太久，變成奧客！', points);
    this.ui.say(table.lead, pick(this.lines(from).turn), rule.to, 2.8);
    this.talkIn = Math.max(this.talkIn, 4);
    this.greet(table);
    if (rule.to === 'nasty') this.loseLife('客人變奧客');
  }

  /** 奧客入座的警示音；短時間內連續出現只播一次 */
  greet(table) {
    if (table.regular && IN_GAME.has(this.state)) this.after(0.6, () => { if (table.regular) this.ui.say(table.lead, table.regular.hello, table.type, 3); });
    if (table.type !== 'nasty' || !IN_GAME.has(this.state) || this.time - this.greetAt < 2.5) return;
    this.greetAt = this.time;
    this.audio.play('nastyArrive');
  }

  // ───────── 上餐 ─────────
  click() {
    if (!PAUSABLE.has(this.state)) return;
    const i = this.input;
    if (!i.touch && !i.locked && (!i.lockFailed || (this._retry = (this._retry || 0) + 1) <= 2)) i.lock();
    if (this.state === 'entry') { if (this.entryT > 0.3) this.beginShift(); return; } // 略過入場動畫
    if (this.state === 'fight') { if (this.boss.phase === 'enter') this.boss.skip(); else this.boss.action('punch'); return; }
    if (this.state === 'playing' && this.active) {
      if (this.events2.noGas) { this.ui.toast(this.branch.gas.block, 0); this.audio.play('slip'); return; }
      if (this.player.grounded) this.beginServe(this.active);
      else this.serveQueued = 0.5; // 空中按上餐：落地後馬上執行
    }
    else if (this.state === 'aim') {
      const r = this.slider.press();
      if (r) this.judge(r);
    }
  }

  jump() { if (this.state === 'playing' && this.player.jump()) { this.stats.jumps++; this.daily('jump'); this.audio.play('jump'); } }

  nearestTable() {
    let best = null, bd = GAME.interact.radius;
    for (const t of this.tables) {
      if (!t.waiting) continue;
      const d = Math.hypot(t.x - this.player.pos.x, t.z - this.player.pos.z);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  beginServe(table) {
    this.session = { table, result: null, settled: false };
    table.state = 'busy';
    this.state = 'aim';
    this.player.stop(); this.player.face(table.x, table.z); this.player.play('aim');
    this.serveQueued = 0;
    this.slider.start(this.rules);
    this.ui.zones(this.rules);
    this.input.releaseTouch();
    // 鏡頭若在店員正後方，繞到側面讓火鍋看得見
    const d = angleDelta(this.player.faceYaw + Math.PI, this.rig.yaw), want = 0.72;
    this.rig.swingTo = Math.abs(d) < want ? (d < 0 ? -want - d : want - d) : 0;
    this.ui.prompt(null);
    this.ui.slider(true, this.session, this.progress.mods.punish);
    this.audio.play('click');
  }

  judge(result) {
    const saved = result === 'miss' && this.session.table.type !== 'nasty' && this.saves > 0;
    if (saved) { this.saves--; result = 'good'; }
    this.session.result = result;
    this.state = 'hold';
    this.ui.judge(result, saved ? `保命抹布救援！還剩 ${this.saves} 次` : '');
    this.audio.play('click');
    this.after(GAME.slider.resultHold, () => this.resolve());
  }

  resolve() {
    const s = this.session, t = s.table, miss = s.result === 'miss';
    this.state = 'resolve';
    this.ui.slider(false);
    if (miss) this.splashGuests(s);
    else { this.player.play('serve'); t.serveFrom(this.player.takePot()); this.after(0.46, () => this.impact(s)); }
    this.after(miss ? 1.8 * (1 - this.progress.mods.splashFast) : 0.95, () => {
      this.player.play('move'); this.player.refill();
      this.session = null;
      this.rig.swingTo = 0;
      this.state = 'playing';
    });
  }

  /** 失誤：店員站穩，把整鍋湯往同桌每位客人身上潑 */
  splashGuests(s) {
    const t = s.table, nasty = t.type === 'nasty', P = this.player;
    this.audio.play('spill');
    P.play('spill', nasty);
    for (let k = 0; k < 4; k++) this.after(0.27 + k * 0.035, () => {
      const from = P.emptyPot(); from.y += 0.12;
      for (const c of t.guests) { c.headPosition(V); V.y += 0.12; this.fx.jet(from, V, 0.33, t.guests.length > 1 ? 13 : 20); }
    });
    if (nasty) this.after(0.36, () => { t.throwPot(P.pot.group.getWorldPosition(new THREE.Vector3())); P.pot.group.visible = false; });
    this.after(nasty ? 0.72 : 0.62, () => this.impact(s));
  }

  /** 鍋子落點：唯一會加減分的地方 */
  impact(s) {
    if (s.settled) return;
    s.settled = true;
    const t = s.table, miss = s.result === 'miss', type = t.type, before = this.stats.comboTier;
    const results = this.stats.settle(type, s.result, this.progress.mods.punish, this.branch.spill);
    const held = this.rules.held, right = !miss && t.order === held;
    if (right) { this.stats.right++; this.stats.score += ORDER.bonus; results.push({ text: `${this.branch.flavors[held].name}送對了！`, points: ORDER.bonus, kind: 'tip' }); }
    else if (!miss && t.order) { this.stats.wrong++; results.push({ text: `他要的是${this.branch.flavors[t.order].name}，沒有加分`, points: 0, kind: 'bad', plain: true }); }
    const extra = this.events2.onServe(t, miss, this.stats);
    if (extra?.points) { this.stats.score = Math.max(0, this.stats.score + extra.points); results.push({ text: extra.text, points: extra.points, kind: extra.points > 0 ? 'tip' : 'bad' }); }
    if (t.regular) this.bond(t.regular, miss ? -1 : s.result === 'perfect' ? 2 : 1);
    const M = this.progress.mods; let pay = miss ? (type === 'nasty' ? M.punishPay : 0) : this.progress.wage(type, s.result);
    if (pay && !miss) pay += GAME.periods[this.period].pay; // 尖峰時段加發
    if (extra?.double) pay *= 2;
    if (extra?.money) pay += extra.money;
    if (pay) {
      this.stats.wage += pay; this.progress.earn(pay);
      results.push({ text: '工資', points: pay, unit: ' 元', kind: 'pay' });
      this.ui.earned(this.stats.wage);
      this.after(0.5, () => this.audio.play('pay'));
    }
    if (miss && type === 'nasty' && M.calmOnPunish) for (const o of this.tables) o.soothe(M.calmOnPunish);
    const at = t.pot.group.position;
    if (miss) {
      t.spilled();
      for (const c of t.guests) { c.headPosition(V); V.y += 0.1; this.fx.splash(V, type === 'nasty' ? 0.8 : 0.62); }
      const P = this.player.pos, dx = t.x - P.x, dz = t.z - P.z, l = Math.hypot(dx, dz) || 1;
      this.fx.puddle(P.x + (dx / l) * 0.5 + (dz / l) * 0.5, P.z + (dz / l) * 0.5 + (dx / l) * 0.5);
      if (type === 'nasty') this.slow = 0.3;
      this.rig.shake = type === 'nasty' ? 1.2 : 0.7;
      this.audio.play('customerSplash');
    } else {
      t.served();
      for (let i = 0; i < 6; i++) this.fx.puff(t.hob.x + rand(-0.2, 0.2), 1, t.hob.z + rand(-0.2, 0.2), 0.5, 0.5);
      this.fx.sparkle(at, s.result === 'perfect' ? 30 : 12, s.result === 'perfect' ? 4 : 2.6);
      this.audio.play(s.result === 'perfect' ? 'perfect' : 'serve');
      if (type === 'nice') { this.fx.coinsFrom(t.lead.headPosition(V)); this.audio.play('customerNice'); this.after(0.75, () => this.audio.play('tip')); }
    }
    V.copy(t.center); V.y += miss ? 0.9 : 0.75;
    results.forEach((r, i) => this.ui.float(V.clone().add(new THREE.Vector3(0, i * 0.02, 0)), r, i));
    this.ui.hush(t.guests);
    this.ui.say(t.lead, pick(this.lines(type)[miss ? 'spill' : 'serve']), type, 2.6);
    this.talkIn = Math.max(this.talkIn, 4);
    this.showScore();
    const tier = this.stats.comboTier;
    if (tier > before) { this.audio.play('combo', tier); this.ui.comboBurst(this.stats.combo, tier); this.fx.sparkle(this.player.pos, 16 + tier * 14, 4 + tier); if (tier === 3) this.fx.confetti(this.player.pos, 70); }
    this.checkLevel();
    this.claim(); this.buzz(miss ? 60 : 20);
    if (miss) { if (type === 'nasty') this.daily('punish'); }
    else {
      this.daily('serve'); this.daily(this.branchId); this.daily('combo', this.stats.combo);
      if (right) this.daily('order');
      if (s.result === 'perfect') this.daily('perfect');
      if (type === 'nice') this.daily('tip');
      if (GAME.periods[this.period].peak) this.daily('peak');
    }
    if (pay) this.daily('wage', pay);
    if (this.stats.endless) this.daily('endless', this.stats.seconds);
    if (miss && type !== 'nasty') { this.loseLife('潑到無辜客人'); if (this.state === 'victory') return; }
    if (this.stats.won) { if (GAME.boss.enabled) this.startBoss(); else this.win(); }
  }

  // ───────── 每影格 ─────────
  frame(now) {
    const c = this.clock;
    if (this.manual) return;
    // 高更新率螢幕不必全速畫，選單與暫停更省：少耗電、少發燙
    const gap = now - (this._raf || now); this._raf = now;
    if (gap > 2 && gap < 60) c.hz = (c.hz || 16.7) * 0.95 + gap * 0.05;
    const odd = c.hz > 9.2 && c.hz < 13.3 && this.tier.cap >= 60; // 90Hz 左右硬鎖 60 會抖，維持原生
    const cap = this.state === 'paused' ? 5 : this.state === 'menu' || this.state === 'victory' ? 30 : this.tier.cap;
    if ((cap < 60 || !odd) && now < (c.next || 0) - 2) return;
    c.next = Math.max((c.next || now) + 1000 / cap, now - 1000 / cap);
    const raw = (now - c.last) / 1000;
    c.last = now;
    this.measure(raw);
    this.step(Math.min(raw, 0.05));
    if (this.tier.every > 1 && (this._sf = ((this._sf || 0) + 1) % this.tier.every) === 0) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  step(realDt) {
    const paused = this.state === 'paused';
    const look = this.input.takeLook(realDt);
    if (paused) return;
    this.slow = damp(this.slow, 1, 2.6, realDt); // 奧客被制裁的慢動作
    const dt = realDt * Math.min(1, this.slow + 0.02);
    this.time += dt;
    const time = this.time, S = this.state, P = this.player;
    const inGame = IN_GAME.has(S);
    if (inGame) { this.stats.seconds += realDt; this.tickPeriod(); }

    // 延遲事件；狀態在事件中可能改變（例如勝利會清空佇列）
    for (const e of [...this.events]) { e.t -= dt; if (e.t <= 0 && this.events.includes(e)) { this.events.splice(this.events.indexOf(e), 1); e.fn(); } }
    this.slider.update(S === 'aim' ? dt : 0);

    if (S === 'fight' && this.boss.phase === 'fight') this.boss.look(look.x, look.y);
    if (S === 'playing') this.rig.look(look.x, look.y); // 滑軌判定期間不吃滑鼠位移
    if (S === 'entry') this.updateEntry(dt, time);
    else if (S !== 'fight' && S !== 'fightover') P.update(dt, S === 'playing' ? this.input.axis() : null, this.rig.yaw, time);

    if (this.hazards.update(dt, P.pos, inGame) && this.state === 'playing' && P.startSlip()) {
      this.audio.play('slip'); this.ui.toast('踩到水漬打滑！跳起來可以閃過', 0);
      for (let i = 0; i < 6; i++) this.fx.drop(P.pos.x, 0.05, P.pos.z, rand(-1.6, 1.6), rand(1, 2.4), rand(-1.6, 1.6), rand(0.015, 0.03), '#9bdcf5', 0.7);
    }

    this.active = this.state === 'playing' ? this.nearestTable() : null;
    if (this.serveQueued > 0) { this.serveQueued -= dt; if (P.grounded && this.active) this.beginServe(this.active); }
    if (this.stations.group.visible) {
      const id = this.state === 'playing' ? this.stations.hit(P.pos) : null;
      this._pad = id && id !== this.rules.held && (this._padId === id || !this._padId) ? (this._pad || 0) + dt : 0; this._padId = id;
      if (this._pad > 0.2) { this._pad = 0; this.hold(id); } // 要停一下才換，跑過隔壁台子不會誤換
      this.stations.update(dt, time, this.rules.held, this.active?.order, this.camera.position.distanceTo(V.set(0.55, 1.5, -7)));
    }
    const focus = this.active || this.session?.table;
    for (const t of this.tables) t.update(dt, time, P.pos, this.rig.yaw, t === focus, this.camera.position, inGame);
    this.updateChef(dt, time);
    this.world.update(time, dt);
    this.emitSteam(dt);
    this.dripGuests(dt);
    if (inGame) this.fx.aura(this.stats.comboTier, P.pos, time, dt);
    this.events2.update(dt, inGame, P.pos);
    this.helpers.update(dt, inGame, time);
    if (this.state === 'playing' && this.stats.won) { if (GAME.boss.enabled) this.startBoss(); else this.win(); } // 幫手湊滿分數時
    this.fx.showRing(this.active, dt, time);
    this.fx.update(dt, P.pos);
    if (inGame) { this.talk(dt); this.autosave(realDt); }

    if (this.state === 'fight') this.boss.update(dt, this.input.axis(), time);
    else if (this.state !== 'fightover' && this.state !== 'entry') this.updateCamera(realDt);
    // 攝影機貼到客人時先隱藏，避免看到模型內部
    const cp = this.camera.position, busy = this.session?.table;
    for (const t of this.tables) for (const c of t.seats) if (c.present) c.group.visible = t.freeze || Math.hypot(c.group.position.x - cp.x, (cp.y - 1.15) * 0.8, c.group.position.z - cp.z) > (busy && busy !== t ? 2.5 : 0.65);
    this.ui.prompt(this.state === 'playing' ? this.active : null);
    if (this.slider.active) this.ui.sliderPos(this.slider.pos);
    this.ui.update(realDt, this.camera);
  }

  updateCamera(dt) {
    const P = this.player.pos;
    if (this.state === 'menu') {
      const a = Math.sin(this.time * 0.35) * 0.16, narrow = this.camera.aspect < 1;
      this.camera.position.set(P.x - 0.3 + Math.sin(a) * 2.6, 1.5, P.z + 2.75);
      V.set(P.x - (narrow ? 0.2 : 0.95), narrow ? 0.22 : 1.08, P.z);
      this.camera.lookAt(V);
    } else if (this.state === 'victory') {
      this.confettiIn -= dt;
      if (this.confettiIn < 0) { this.confettiIn = 1.6; this.fx.confetti(P, 36); }
      this.rig.yaw += dt * 0.35;
      this.rig.pitch = damp(this.rig.pitch, 0.16, 3, dt);
      this.player.faceYaw = this.rig.yaw + this.rig.swing;
      this.rig.update(dt, P, 0.78, 1.05);
      if (this.camera.aspect > 1) this.camera.translateX(-0.75);
    } else {
      const t = this.session?.table;
      V.copy(P);
      if (t) { const k = this.camera.aspect < 0.8 ? 0.92 : 0.5; V.x = P.x + (t.x - P.x) * k; V.z = P.z + (t.z - P.z) * k; }
      const wide = this.camera.aspect < 0.8 ? 1.18 : 1;
      this._zoom = damp(this._zoom ?? 1, (t ? (wide > 1 ? 0.92 : 0.8) : 1) * wide, 6, dt);
      this._h = damp(this._h ?? 1.5, t ? 1.2 : GAME.camera.height, 6, dt);
      this._f ??= new THREE.Vector3().copy(P);
      this._f.lerp(V, 1 - Math.exp(-(t || this._f.distanceTo(V) > 0.4 ? 8 : 30) * dt));
      this.rig.update(dt, t ? this._f : (this._f.distanceTo(P) > 0.35 ? this._f : P), this._zoom, this._h + P.y * 0.5);
    }
  }

  updateChef(dt, t) {
    const c = this.chef, s = Math.sin(t * 3.2), k = Math.cos(t * 3.2);
    c.begin();
    c.set('chest', 0.1, s * 0.12, 0); c.set('head', 0.05, Math.sin(t * 0.6) * 0.5, 0);
    c.set('armR', -1.0 + s * 0.14, 0, -0.1 + k * 0.16); c.set('foreR', -0.8 + k * 0.14);
    c.set('armL', -0.8, 0, 0.15); c.set('foreL', -0.9);
    c.setFace(this.state === 'resolve' && this.session?.result === 'miss' ? 'shock' : 'happy');
    c.apply(dt, 10);
  }

  emitSteam(dt) {
    this._steam = (this._steam || 0) + dt * (this.branchId === 'tea' ? 6 : 22); // 冷飲只有一點點冰霧
    while (this._steam > 1) {
      this._steam--;
      const src = this._src = ((this._src || 0) + 1) % 12;
      if (src < 8) { const t = this.tables[src]; if (t.state === 'eating' && t.flight?.t > 0.4) this.fx.puff(t.hob.x + rand(-0.14, 0.14), 1.0, t.hob.z + rand(-0.14, 0.14), 0.32, 0.34); }
      else if (src < 10) { if (this.player.hasPot && this.player.trayRig.visible) { this.player.pot.group.getWorldPosition(V); this.fx.puff(V.x + rand(-0.1, 0.1), V.y + 0.2, V.z + rand(-0.1, 0.1), 0.24, 0.26); } }
      else { const p = pick(this.world.steamPoints); this.fx.puff(p[0] + rand(-0.2, 0.2), p[1], p[2], 0.5, 0.4, 0.7); }
    }
  }

  /** 被潑到的客人持續滴湯、冒熱氣 */
  dripGuests(dt) {
    for (const t of this.tables) for (const c of t.seats) {
      if (!c.present || c.wet <= 0 || Math.random() > dt * 16) continue;
      c.headPosition(V);
      const a = Math.random() * 6.283;
      this.fx.drop(V.x + Math.cos(a) * 0.26, V.y + rand(0.05, 0.25), V.z + Math.sin(a) * 0.26, 0, 0, 0, rand(0.016, 0.03), pick(this.fx.soup), 0.7);
      if (this.branchId === 'hotpot' && Math.random() < 0.35) this.fx.puff(V.x, V.y + 0.5, V.z, 0.35, 0.4);
    }
  }

  talk(dt) {
    this.talkIn -= dt;
    if (this.talkIn > 0) return;
    this.talkIn = rand(...GAME.dialogue.interval);
    this.camera.getWorldDirection(V);
    const c = this.camera.position;
    const near = this.tables.filter(t => t.waiting && (t.x - c.x) * V.x + (t.z - c.z) * V.z > 1 && Math.hypot(t.x - this.player.pos.x, t.z - this.player.pos.z) < GAME.dialogue.maxDistance);
    if (near.length) { const t = pick(near); this.ui.say(t.lead, pick(this.lines(t.type).wait), t.type, GAME.dialogue.seconds); }
  }

  // ───────── 畫質 ─────────
  setShadow(level) {
    const size = GAME.quality.shadow[level], sh = this.world.sun.shadow;
    this.shadowLevel = level;
    this.world.sun.castShadow = size > 0;
    if (size && sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; }
  }

  resize() {
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 76 : w / h < 1 ? 68 : GAME.camera.fov; // 手機直拿時放寬視野
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    if (this.fx) this.fx.steamMat.uniforms.uScale.value = (h * this.pixelRatio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  /** auto／high／medium／low／save。自動時先依裝置猜一級，之後看實際 FPS 調整 */
  setQuality(v) {
    this.quality = v;
    const T = GAME.quality.tiers, saved = +store.get('tier', -1);
    this.tierIndex = v === 'auto' ? (saved >= 0 && saved < T.length ? saved : this.guessTier()) : Math.max(0, T.findIndex(t => t.id === v));
    this._fail = {}; this._slow = this._good = 0;
    this.applyTier();
  }
  guessTier() {
    if (!this.input.touch) return 0;
    const gl = this.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
    if (/Mali-(4|T)|Adreno \(TM\) [345]\d\d|PowerVR (SGX|Rogue G)/i.test(gpu)) return 3;
    return (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3 ? 2 : 1;
  }
  applyTier() {
    const t = this.tier = GAME.quality.tiers[this.tierIndex], Q = GAME.quality;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, t.ratio, this.input.touch ? Q.maxPixelRatioTouch : Q.maxPixelRatio);
    this.setShadow(t.shadow);
    this.renderer.shadowMap.autoUpdate = t.every === 1; this.renderer.shadowMap.needsUpdate = true;
    this.fx.quality = t.fx;
    this.resize();
  }

  /** 統計 FPS；自動畫質下連續偏慢就降一級，穩定一陣子再試著升回去 */
  measure(raw) {
    const c = this.clock;
    if (raw > 0.5) return;
    c.acc += raw; c.frames++;
    if (c.acc < 1.5) return;
    c.fps = c.frames / c.acc; c.acc = c.frames = 0;
    this.ui.fps(c.fps, this.tier.id);
    if (this.quality !== 'auto' || !GAME.quality.adaptive || document.hidden || !(IN_GAME.has(this.state) || this.state === 'fight')) return;
    const cap = this.tier.cap, last = GAME.quality.tiers.length - 1;
    if (c.fps < cap * 0.78) {
      this._good = 0;
      if (++this._slow >= 2 && this.tierIndex < last) { this._fail[this.tierIndex] = (this._fail[this.tierIndex] || 0) + 1; this._slow = 0; this.tierIndex++; this.applyTier(); store.set('tier', this.tierIndex); }
    } else {
      this._slow = 0;
      if (c.fps > cap * 0.93 && this.tierIndex > 0 && (this._fail[this.tierIndex - 1] || 0) < 2 && ++this._good >= 14) { this._good = 0; this.tierIndex--; this.applyTier(); store.set('tier', this.tierIndex); }
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._resize);
    this.input.dispose();
    this.scene.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
