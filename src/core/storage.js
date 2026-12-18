/** localStorage 包裝：無痕模式等環境可能禁止存取，失敗時使用預設值，遊戲照常進行 */
export const store = {
  get(k, d) { try { return localStorage.getItem('hotpot.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hotpot.' + k, v); } catch { /* 略過 */ } },
  del(k) { try { localStorage.removeItem('hotpot.' + k); } catch { /* 略過 */ } },
  /** 這個瀏覽器能不能真的存檔 */
  get works() { try { localStorage.setItem('hotpot.test', '1'); localStorage.removeItem('hotpot.test'); return true; } catch { return false; } },
};
