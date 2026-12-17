/** localStorage 包裝：無痕模式等環境可能禁止存取，失敗時使用預設值，遊戲照常進行 */
export const store = {
  get(k, d) { try { return localStorage.getItem('hotpot.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hotpot.' + k, v); } catch { /* 略過 */ } },
};
