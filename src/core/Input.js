/** 手機、平板等以手指為主要輸入的裝置 */
export const IS_TOUCH = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;

/**
 * 鍵盤、滑鼠與滑鼠鎖定。
 * 使用 event.code，因此開著中文輸入法也能正常移動。
 * 瀏覽器拒絕滑鼠鎖定時自動改用「自由滑鼠」：移動滑鼠轉視角，游標靠近畫面左右邊緣會持續轉動。
 */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.locked = false;
    this.lockFailed = false;
    this.edge = 0;
    this.onClick = null;       // 滑鼠左鍵
    this.onLockLost = null;    // 玩家按 Esc 或切換視窗
    this.onEscape = null;
    this.onJump = null;
    this.touch = false;        // 使用者是否以手指操作
    this.onTouchMode = null;
    this.tapNow = null;        // 回傳 true 時，手指一碰到畫面就算點擊（滑軌判定用）
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.drag = { id: null };
    this.onStick = null;
    this._wasLocked = false;
    this._ac = new AbortController();
    const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this._ac.signal, ...o });

    on(window, 'keydown', e => {
      if (e.code === 'Escape' && !e.repeat) this.onEscape?.();
      if (e.code === 'Space' && !e.repeat && !/INPUT|BUTTON|SELECT/.test(e.target.tagName)) this.onJump?.();
      if (!e.repeat) this.onKey?.(e.code);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      this.keys.add(e.code);
      if (/^(Key[WASD]|Arrow|Space)/.test(e.code) && !/INPUT|BUTTON|SELECT/.test(e.target.tagName)) e.preventDefault();
    });
    on(window, 'keyup', e => this.keys.delete(e.code));
    on(window, 'blur', () => { this.keys.clear(); this.edge = 0; if (!this.touch) this.onLockLost?.('blur'); });
    on(document, 'visibilitychange', () => { if (document.hidden) { this.keys.clear(); this.releaseTouch(); this.onLockLost?.('blur'); } });
    on(canvas, 'contextmenu', e => e.preventDefault());
    on(canvas, 'mousedown', e => { if (e.button === 0) this.onClick?.(); else if (e.button === 2) this.onAltClick?.(); });
    on(window, 'mousemove', e => {
      // 個別瀏覽器在鎖定瞬間會送出異常大的位移，直接忽略
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      if (!this.locked && !this.lockFailed) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
      if (!this.locked) {
        const u = e.clientX / window.innerWidth;
        this.edge = u < 0.06 ? -1 : u > 0.94 ? 1 : 0;
      }
    });
    // 觸控：左半邊是搖桿，右半邊滑動轉視角、輕點上餐
    if (IS_TOUCH) this.useTouch();
    on(canvas, 'touchstart', e => e.preventDefault(), { passive: false }); // 不產生模擬滑鼠事件，也不縮放頁面
    on(canvas, 'pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      this.useTouch();
      if (this.tapNow?.()) { this.onClick?.(); return; }
      if (e.clientX < innerWidth * 0.45 && this.stick.id === null) {
        Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
        this.onStick?.(this.stick);
      } else if (this.drag.id === null) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    });
    on(window, 'pointermove', e => {
      const s = this.stick, d = this.drag;
      if (e.pointerId === s.id) {
        const R = 52, dx = e.clientX - s.ox, dy = e.clientY - s.oy, l = Math.hypot(dx, dy), k = l > R ? R / l : 1;
        s.x = (dx * k) / R; s.y = (dy * k) / R;
        this.onStick?.(s);
      } else if (e.pointerId === d.id) {
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
        this.lookX += dx * 2.3; this.lookY += dy * 1.7;
      }
    });
    const up = e => {
      if (e.pointerId === this.stick.id) { this.releaseStick(); }
      else if (e.pointerId === this.drag.id) {
        const d = this.drag;
        this.drag = { id: null };
        if (e.type === 'pointerup' && d.moved < 12 && performance.now() - d.t < 260) this.onClick?.();
      }
    };
    on(window, 'pointerup', up); on(window, 'pointercancel', up);
    on(document, 'mouseleave', () => { this.edge = 0; });
    on(document, 'pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) { this.lockFailed = false; this.edge = 0; }
      else if (this._wasLocked && !this._releasing) this.onLockLost?.('escape');
      this._wasLocked = this.locked;
      this._releasing = false;
    });
    on(document, 'pointerlockerror', () => { this.lockFailed = true; });
  }

  useTouch() { if (!this.touch) { this.touch = true; this.onTouchMode?.(); } }
  releaseStick() { Object.assign(this.stick, { id: null, x: 0, y: 0 }); this.onStick?.(this.stick); }
  releaseTouch() { this.releaseStick(); this.drag = { id: null }; }

  async lock() {
    if (this.locked || this.touch) return;
    this._want = true;
    try {
      if (!this.canvas.requestPointerLock) throw new Error('unsupported');
      await this.canvas.requestPointerLock();
      if (!this._want) this.unlock(); // 等待期間已回到選單
    } catch {
      this.lockFailed = true; // 例如剛按 Esc 後的冷卻時間，或在受限的內嵌頁框中
    }
  }

  unlock() {
    this._want = false;
    if (document.pointerLockElement) { this._releasing = true; document.exitPointerLock(); }
  }

  /** 取出累積的視角位移並歸零 */
  takeLook(dt) {
    const out = { x: this.lookX, y: this.lookY };
    if (!this.locked) out.x += this.edge * 700 * dt;
    this.lookX = this.lookY = 0;
    return out;
  }

  axis() {
    const s = this.stick, m = Math.hypot(s.x, s.y);
    if (m > 0.2) return { x: s.x, y: -s.y, run: m > 0.88 }; // 搖桿推到底就是奔跑
    const k = this.keys, d = (a, b) => (k.has(a) || k.has(b) ? 1 : 0);
    return {
      x: d('KeyD', 'ArrowRight') - d('KeyA', 'ArrowLeft'),
      y: d('KeyW', 'ArrowUp') - d('KeyS', 'ArrowDown'),
      run: k.has('ShiftLeft') || k.has('ShiftRight'),
    };
  }

  dispose() { this._ac.abort(); this.unlock(); }
}
