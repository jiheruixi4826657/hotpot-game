import { Game } from './game/Game.js';
import { UI } from './ui/UI.js';
import { TalentTree } from './ui/TalentTree.js';
import { BossPicker, Shop, Titles } from './ui/Panels.js';
import { store } from './core/storage.js';

const $ = id => document.getElementById(id);

async function boot() {
  const ui = new UI();
  // 招牌貼圖會用到字型，先載入
  await Promise.race([Promise.all(['900 40px "HP Display"', '40px "HP Round"'].map(f => document.fonts.load(f, '鍋'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const game = new Game($('game'), ui);
  if (new URLSearchParams(location.search).has('debug')) window.__game = game;
  await game.init(p => { $('load-bar').style.transform = `scaleX(${p})`; });
  $('loading').hidden = true;

  // 所有選單按鈕共用同一個點擊音；走路、出招等操作鍵除外
  addEventListener('click', e => {
    const b = e.target.closest?.('button, select, .node');
    if (!b || b.disabled || b.closest('#moves') || ['btn-serve', 'btn-jump'].includes(b.id)) return;
    game.audio.unlock(); game.audio.play('ui');
  }, true);

  // 有沒做完的班直接續；否則先選分店、班別、難度
  const plan = () => { ui.plan(game.progress); ui.show('plan'); };
  $('btn-start').onclick = () => (game.progress.shift ? game.start(true) : plan());
  $('plan-go').onclick = () => game.start();
  ui.onBranch = id => { game.progress.setBranch(id); game.setBranch(id); game.resetWorld(); game.player.faceYaw = game.player.yaw = 0.12; plan(); };
  for (const b of document.querySelectorAll('#kinds button')) b.onclick = () => { game.progress.setKind(b.dataset.kind); plan(); };
  // 放棄存檔重來：按兩下才算，避免誤觸
  let askT;
  $('btn-fresh').onclick = e => {
    const b = e.currentTarget;
    if (b.dataset.ask) { clearTimeout(askT); game.progress.clearShift(); ui.wallet(game.progress); plan(); return; }
    b.dataset.ask = '1'; b.textContent = '確定？';
    clearTimeout(askT); askT = setTimeout(() => { b.dataset.ask = ''; b.textContent = '重來'; }, 3000);
  };
  // 關閉分頁、切到別的 App 時也存一次
  addEventListener('pagehide', () => game.saveShift());
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.saveShift(); });
  navigator.storage?.persist?.().catch(() => {}); // 請瀏覽器盡量不要自動清掉存檔
  $('save-note').textContent = store.works ? '進度會自動存在這台裝置的瀏覽器' : '這個瀏覽器無法存檔，關閉後進度會消失（無痕模式？）';
  $('btn-again').onclick = () => game.start();
  // 天賦樹：從開始畫面或結算畫面進入，返回原本的畫面
  let from = 'menu';
  const tree = new TalentTree(game.progress, { onBuy: () => game.audio.play('upgrade'), onBack: () => { ui.wallet(game.progress); ui.show(from); } });
  const openTree = where => () => { from = where; ui.show('talents'); tree.open(); };
  $('btn-talents').onclick = openTree('menu');
  $('btn-talents2').onclick = openTree('victory');
  const shop = new Shop(game), titles = new Titles(game);
  const openPanel = (name, panel) => () => { ui.show(name); panel.open(); };
  const back = () => { ui.wallet(game.progress); ui.show('menu'); };
  $('btn-shop').onclick = openPanel('shop', shop);
  $('btn-titles').onclick = openPanel('titles', titles);
  $('plan-back').onclick = back;
  $('shop-back').onclick = () => { shop.close(); back(); };
  $('titles-back').onclick = back;
  for (const b of document.querySelectorAll('#modes button')) b.onclick = () => { game.progress.setMode(b.dataset.mode); plan(); };
  $('btn-ult').addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); game.fightKey('ult'); });
  $('btn-practice').onclick = openPanel('bosses', new BossPicker(game, id => game.practice(id)));
  $('bosses-back').onclick = back;
  $('btn-rematch').onclick = () => game.rematch();
  $('btn-giveup').onclick = () => game.leaveFight();
  for (const e of document.querySelectorAll('#moves button')) e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); game.fightKey(e.dataset.move); });
  addEventListener('keydown', e => { if (e.code === 'Escape') for (const [id, btn] of [['pause', inMenu() ? 'btn-resume' : ''], ['talents', 'tt-back'], ['shop', 'shop-back'], ['titles', 'titles-back'], ['bosses', 'bosses-back'], ['plan', 'plan-back']]) if (btn && !$(id).hidden) { $(btn).click(); break; } });

  // 設定：暫停時與開始畫面共用同一個面板
  const inMenu = () => game.state === 'menu';
  const closeSettings = () => { if (inMenu()) { game.audio.stopMusic(0.4); ui.show('menu'); } else game.resume(); };
  $('btn-settings').onclick = () => ui.settings();
  $('btn-resume').onclick = closeSettings;
  $('btn-pause').onclick = () => game.pause();
  // 手指碰到的瞬間就觸發，比 click 更即時
  for (const id of ['btn-serve', 'prompt']) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); game.click(); });
  $('btn-jump').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); game.jump(); });
  $('btn-quit').onclick = () => game.quitToMenu();

  const bind = (id, key, def, apply) => {
    const e = $(id);
    e.value = store.get(key, def);
    if (!e.value) e.value = def;
    apply(e.value);
    e.oninput = () => { apply(e.value); store.set(key, e.value); };
  };
  bind('opt-quality', 'quality', 'auto', v => game.setQuality(v));
  bind('opt-sens', 'sens', '1', v => { game.rig.sensitivity = +v; });
  bind('opt-vol', 'vol', '0.7', v => { game.audio.setVolume(+v); $('opt-vol-n').textContent = Math.round(v * 100) + '%'; });
  $('opt-vol').addEventListener('change', () => { game.audio.unlock(); game.audio.play('punch'); }); // 放開滑桿時試聽
  bind('opt-music', 'music', '1', v => { game.audio.setMusic(+v); $('opt-music-n').textContent = Math.round(v * 50) + '%'; });
  // 在開始畫面調整音樂時，試聽幾秒
  let hush;
  $('opt-music').addEventListener('input', () => {
    if (!inMenu()) return;
    game.audio.unlock(); game.audio.playMusic('boss');
    clearTimeout(hush); hush = setTimeout(() => { if (inMenu()) game.audio.stopMusic(0.6); }, 3500);
  });
  bind('opt-buzz', 'buzz', 'on', v => { game.vibrate = v === 'on'; });
  bind('opt-fps', 'fps', 'off', v => { $('fps').hidden = v !== 'on'; });
}

boot().catch(e => {
  console.error(e);
  $('loading').hidden = false;
  $('load-text').textContent = /webgl/i.test(e.message || '') ? '這個瀏覽器無法啟用 WebGL，請開啟硬體加速後重新整理。' : '啟動失敗：' + (e.message || e);
});
