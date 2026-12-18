/** 每日任務：每天從清單抽 3 個（同一天大家都一樣）。key 對應 Game 回報的事件，max 代表取單次最高值而不是累加。 */
export const DAILY = {
  count: 3, allDone: 20, // 三個都完成再加碼
  list: [
    { id: 'serve', key: 'serve', n: 15, text: '成功上餐 15 次', reward: 15 },
    { id: 'order', key: 'order', n: 8, text: '送對口味 8 次', reward: 15 },
    { id: 'perfect', key: 'perfect', n: 5, text: 'Perfect 上餐 5 次', reward: 15 },
    { id: 'punish', key: 'punish', n: 5, text: '潑 5 個奧客', reward: 15 },
    { id: 'tip', key: 'tip', n: 4, text: '收到 4 次小費', reward: 10 },
    { id: 'combo', key: 'combo', n: 6, max: true, text: '連續上餐 6 次', reward: 15 },
    { id: 'peak', key: 'peak', n: 8, text: '尖峰時段上餐 8 次', reward: 15 },
    { id: 'boss', key: 'boss', n: 1, text: '打敗 1 位超級奧客', reward: 25 },
    { id: 'shift', key: 'shift', n: 1, text: '完成 1 次正常班', reward: 10 },
    { id: 'tea', key: 'tea', n: 6, text: '在飲料店上餐 6 次', reward: 15 },
    { id: 'hotpot', key: 'hotpot', n: 6, text: '在火鍋店上餐 6 次', reward: 15 },
    { id: 'endless', key: 'endless', n: 120, max: true, text: '無盡班撐過 2 分鐘', reward: 20 },
    { id: 'wage', key: 'wage', n: 30, text: '賺到 30 元工資', reward: 10 },
    { id: 'jump', key: 'jump', n: 10, text: '跳躍 10 次', reward: 5 },
  ],
};

/** 當地日期，例如 2026-12-18 */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** 依日期決定今天的任務 */
export function dailyTasks(date) {
  let h = 2166136261;
  for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = [...DAILY.list], out = [];
  while (out.length < DAILY.count) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; out.push(pool.splice((h >>> 8) % pool.length, 1)[0]); }
  return out;
}
