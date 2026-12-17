import { Game } from './game/Game.js';
import { UI } from './ui/UI.js';
import { IS_TOUCH } from './core/Input.js';
import { GAME } from './config/game.js';

const $ = id => document.getElementById(id);
const store = { // 無痕模式等環境可能禁止存取，失敗時使用預設值
  get(k, d) { try { return localStorage.getItem('hotpot.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hotpot.' + k, v); } catch { /* 略過 */ } },
};

async function boot() {
  const ui = new UI();
  // 招牌貼圖會用到字型，先載入
  await Promise.race([Promise.all(['900 40px "HP Display"', '40px "HP Round"'].map(f => document.fonts.load(f, '鍋'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const game = new Game($('game'), ui);
  if (new URLSearchParams(location.search).has('debug')) window.__game = game;
  await game.init(p => { $('load-bar').style.transform = `scaleX(${p})`; });
  $('loading').hidden = true;

  $('btn-start').onclick = () => game.start();
  $('btn-again').onclick = () => game.start();
  $('btn-resume').onclick = () => { game.audio.play('click'); game.resume(); };
  $('btn-pause').onclick = () => game.pause();
  // 手指碰到的瞬間就觸發，比 click 更即時
  for (const id of ['btn-serve', 'prompt']) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); game.click(); });
  $('btn-quit').onclick = () => game.quitToMenu();

  const bind = (id, key, def, apply) => {
    const e = $(id);
    e.value = store.get(key, def);
    if (!e.value) e.value = def;
    apply(e.value);
    e.oninput = () => { apply(e.value); store.set(key, e.value); };
  };
  bind('opt-shadow', 'shadow', IS_TOUCH ? GAME.quality.defaultTouch : GAME.quality.default, v => game.setShadow(v));
  bind('opt-sens', 'sens', '1', v => { game.rig.sensitivity = +v; });
  bind('opt-vol', 'vol', '0.7', v => game.audio.setVolume(+v));
  bind('opt-fps', 'fps', 'off', v => { $('fps').hidden = v !== 'on'; });
}

boot().catch(e => {
  console.error(e);
  $('loading').hidden = false;
  $('load-text').textContent = /webgl/i.test(e.message || '') ? '這個瀏覽器無法啟用 WebGL，請開啟硬體加速後重新整理。' : '啟動失敗：' + (e.message || e);
});
