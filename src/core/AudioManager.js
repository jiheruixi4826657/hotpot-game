import { ASSETS } from '../config/assets.js';

/**
 * 音效接口：game 只呼叫 audio.play('serve')。
 * assets.js 中 enabled 的音效播放你的檔案；其餘以 Web Audio 即時合成，不需任何檔案。
 */
export class AudioManager {
  constructor() { this.volume = 0.7; this.files = {}; this.ctx = null; this.log = null; }

  /** 先把檔案讀進記憶體；實際解碼在第一次點擊後進行 */
  load() {
    for (const [k, a] of Object.entries(ASSETS.audio)) {
      if (!a.enabled) continue;
      const f = this.files[k] = { volume: a.volume ?? 1, buffer: null, data: null };
      readBytes(a.path).then(d => { f.data = d; if (this.ctx) this._decode(k); })
        .catch(() => { console.warn(`[音效] 無法載入 ${k}，改用合成音效。`); delete this.files[k]; });
    }
  }

  _decode(k) {
    const f = this.files[k];
    if (!f?.data) return;
    const d = f.data; f.data = null;
    this.ctx.decodeAudioData(d, b => { f.buffer = b; }, () => { console.warn(`[音效] 無法解碼 ${k}，改用合成音效。`); delete this.files[k]; });
  }

  /** 必須由使用者點擊觸發，瀏覽器才允許播放聲音 */
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.out = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor();
        this.out.connect(comp).connect(this.ctx.destination);
        const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = b;
        this.setVolume(this.volume);
        for (const k in this.files) this._decode(k);
      }
      this.ctx.resume();
    } catch { this.ctx = null; }
  }

  setVolume(v) { this.volume = v; if (this.out) this.out.gain.value = v * 0.55; }

  play(name, opt = 0) {
    this.log?.push(name);
    if (this.volume <= 0) return;
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); // iOS 切換 App 後會被暫停
    const f = this.files[name];
    if (f?.buffer) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = f.buffer; g.gain.value = f.volume * 1.6; // 抵銷 setVolume 的總音量係數
      src.connect(g).connect(this.out); src.start();
      return;
    }
    if (this.ctx?.state === 'running') SYNTH[name]?.(this, this.ctx.currentTime, opt);
  }

  tone(t, f, dur, { type = 'sine', gain = 0.3, to = f, attack = 0.005 } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(t, dur, { freq = 1200, to = freq, q = 0.8, gain = 0.3, type = 'bandpass' } = {}) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.4, dur + 0.02);
  }
}

/** data: 網址自行解碼（內嵌頁面可能禁止 fetch），其他路徑用 fetch */
async function readBytes(path) {
  if (path.startsWith('data:')) return Uint8Array.from(atob(path.slice(path.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer;
  const r = await fetch(path);
  if (!r.ok) throw new Error(r.status);
  return r.arrayBuffer();
}

const SYNTH = {
  click: (a, t) => a.tone(t, 620, 0.07, { type: 'triangle', gain: 0.25, to: 880 }),
  step: (a, t, loud) => a.noise(t, loud ? 0.12 : 0.05, { freq: 420, to: loud ? 90 : 180, gain: 0.07 * (loud || 1) }), // 對打的重擊也用這個聲音，只是更大聲
  serve: (a, t) => { a.noise(t, 0.09, { freq: 500, to: 200, gain: 0.4 }); a.tone(t, 523, 0.16, { type: 'triangle' }); a.tone(t + 0.09, 784, 0.26, { type: 'triangle' }); },
  perfect: (a, t) => { SYNTH.serve(a, t); a.tone(t + 0.18, 1047, 0.3, { type: 'triangle' }); a.tone(t + 0.26, 1568, 0.45, { gain: 0.22 }); },
  spill: (a, t) => {
    a.noise(t, 0.6, { freq: 2600, to: 300, gain: 0.75, q: 0.5 });
    for (const [i, f] of [[0, 820], [0.11, 690], [0.2, 760], [0.27, 640]]) { a.tone(t + i, f, 0.28, { type: 'square', gain: 0.07 }); a.tone(t + i, f * 2.71, 0.2, { gain: 0.09 }); }
    a.tone(t, 150, 0.3, { gain: 0.5, to: 45 });
  },
  nastyArrive: (a, t) => { a.tone(t, 180, 0.5, { type: 'sawtooth', gain: 0.16, to: 110 }); a.tone(t + 0.18, 170, 0.6, { type: 'sawtooth', gain: 0.16, to: 90 }); },
  jump: (a, t) => a.tone(t, 260, 0.2, { type: 'triangle', gain: 0.22, to: 620 }),
  slip: (a, t) => { a.tone(t, 900, 0.35, { type: 'triangle', gain: 0.2, to: 260 }); a.noise(t, 0.2, { freq: 1800, to: 700, gain: 0.16 }); },
  pay: (a, t) => { a.tone(t, 1560, 0.09, { type: 'square', gain: 0.05 }); a.tone(t + 0.07, 2080, 0.2, { type: 'square', gain: 0.05 }); },
  levelUp: (a, t) => { [440, 554, 659, 880].forEach((f, i) => a.tone(t + i * 0.09, f, 0.24, { type: 'sawtooth', gain: 0.1 })); },
  upgrade: (a, t) => { [659, 880, 1175, 1568].forEach((f, i) => a.tone(t + i * 0.06, f, 0.35, { type: 'triangle', gain: 0.2 })); },
  tip: (a, t) => { for (let i = 0; i < 5; i++) { const k = t + i * 0.07; a.tone(k, 1320 + i * 160, 0.16, { type: 'square', gain: 0.06 }); a.tone(k, 2640 + i * 320, 0.2, { gain: 0.12 }); } },
  combo: (a, t, tier) => { [523, 659, 784, 1047, 1319].slice(0, 2 + tier).forEach((f, i) => a.tone(t + i * 0.07, f, 0.22, { type: 'sawtooth', gain: 0.09 })); },
  customerSplash: (a, t) => { for (let i = 0; i < 5; i++) a.tone(t + i * 0.13, 300 + (i % 2) * 190, 0.15, { type: 'sawtooth', gain: 0.17, to: 620 - (i % 2) * 300 }); },
  customerNice: (a, t) => { a.tone(t, 660, 0.14, { type: 'triangle', gain: 0.25, to: 880 }); a.tone(t + 0.15, 880, 0.22, { type: 'triangle', gain: 0.25, to: 1100 }); },
  victory: (a, t) => { [[0, 523], [0.14, 523], [0.28, 523], [0.42, 698], [0.7, 659], [0.84, 698], [0.98, 1047]].forEach(([d, f], i) => { a.tone(t + d, f, i === 6 ? 0.9 : 0.2, { type: 'square', gain: 0.11 }); a.tone(t + d, f / 2, i === 6 ? 0.9 : 0.2, { type: 'triangle', gain: 0.22 }); }); },
};
