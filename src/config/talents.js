/**
 * 金錢、評比與天賦設定。
 * 天賦每支 5 個，離中心越遠越強也越貴；必須先習得任一相鄰天賦才能往外點。
 */
export const ECONOMY = {
  wage: [1, 2],           // 每成功送完一桌，隨機得到的元（含頭尾）
  /** 評比分數從 100 開始扣；由上到下，第一個達標的就是等第 */
  rating: { start: 100, badSpill: 6, turned: 7, perSecondOver: 0.1, parSeconds: 200, perfect: 12 },
  grades: [
    { name: 'S', min: 92, bonus: 30 },
    { name: 'A', min: 76, bonus: 22 },
    { name: 'B', min: 58, bonus: 16 },
    { name: 'C', min: 38, bonus: 11 },
    { name: 'D', min: -Infinity, bonus: 7 },
  ],
};

/** 沒有任何天賦時的效果值；天賦的 fx 會加總到這些欄位 */
export const BASE_MODS = {
  move: 0, jump: 0, doubleJump: 0, slipResist: 0,
  zone: 0, perfect: 0, slow: 0, saves: 0,
  patience: 0, nice: 0, turnRelief: 0, niceCalm: 0,
  nicePay: 0, bonus: 0, extraPay: 0, perfectPay: 0,
  punish: 0, splashFast: 0, punishPay: 0, calmOnPunish: 0,
  punch: 0, rollFast: 0, guard: 0, soup: 0, revive: 0,
};

export const BRANCHES = [
  { id: 'run', name: '腳程', color: '#3fae6a', nodes: [
    { id: 'run1', glyph: '鞋', name: '輕便布鞋', text: '移動速度 +6%', cost: 20, fx: { move: 0.06 } },
    { id: 'run2', glyph: '穩', name: '止滑鞋墊', text: '踩到水漬的打滑時間減半', cost: 30, fx: { slipResist: 0.5 } },
    { id: 'run3', glyph: '跳', name: '彈簧鞋跟', text: '跳躍高度 +30%', cost: 30, fx: { jump: 0.3 } },
    { id: 'run4', glyph: '飛', name: '外場飛毛腿', text: '移動速度 +10%', cost: 60, fx: { move: 0.1 } },
    { id: 'run5', glyph: '雙', name: '二段跳', text: '在空中可以再跳一次', cost: 110, fx: { doubleJump: 1 } },
  ] },
  { id: 'hand', name: '手感', color: '#4a86e0', nodes: [
    { id: 'hand1', glyph: '套', name: '隔熱手套', text: '滑軌紅區加寬 8%', cost: 20, fx: { zone: 0.08 } },
    { id: 'hand2', glyph: '慢', name: '穩定呼吸', text: '滑軌方塊變慢 8%', cost: 35, fx: { slow: 0.08 } },
    { id: 'hand3', glyph: '準', name: '眼明手快', text: 'Perfect 區加寬 25%', cost: 35, fx: { perfect: 0.25 } },
    { id: 'hand4', glyph: '腕', name: '老師傅手腕', text: '滑軌紅區再加寬 12%', cost: 70, fx: { zone: 0.12 } },
    { id: 'hand5', glyph: '救', name: '保命抹布', text: '每局 3 次，送餐失手自動變成 Good（奧客除外）', cost: 120, fx: { saves: 3 } },
  ] },
  { id: 'care', name: '人緣', color: '#e0568c', nodes: [
    { id: 'care1', glyph: '笑', name: '親切招呼', text: '客人多等 2 秒才變臉', cost: 20, fx: { patience: 2 } },
    { id: 'care2', glyph: '菜', name: '招待小菜', text: '客人再多等 3 秒', cost: 40, fx: { patience: 3 } },
    { id: 'care3', glyph: '讚', name: '口碑行銷', text: '好客人出現機率 +4%', cost: 45, fx: { nice: 0.04 } },
    { id: 'care4', glyph: '歉', name: '道歉專家', text: '客人變成奧客時只扣 5 分', cost: 65, fx: { turnRelief: 5 } },
    { id: 'care5', glyph: '熟', name: '熟客優待', text: '好客人永遠不會變臉', cost: 110, fx: { niceCalm: 1 } },
  ] },
  { id: 'gold', name: '財運', color: '#e8a92c', nodes: [
    { id: 'gold1', glyph: '罐', name: '小費罐', text: '服務好客人多得 1 元', cost: 20, fx: { nicePay: 1 } },
    { id: 'gold2', glyph: '勤', name: '全勤獎金', text: '評比獎金 +20%', cost: 40, fx: { bonus: 0.2 } },
    { id: 'gold3', glyph: '賺', name: '勤勞基金', text: '每桌有 35% 機率多得 1 元', cost: 40, fx: { extraPay: 0.35 } },
    { id: 'gold4', glyph: '紅', name: '分紅制度', text: '評比獎金再 +30%', cost: 75, fx: { bonus: 0.3 } },
    { id: 'gold5', glyph: '倍', name: '完美薪資', text: 'Perfect 上餐的工資加倍', cost: 120, fx: { perfectPay: 1 } },
  ] },
  { id: 'fury', name: '制裁', color: '#e0442e', nodes: [
    { id: 'fury1', glyph: '辣', name: '加辣湯底', text: '潑奧客多得 1 分', cost: 25, fx: { punish: 1 } },
    { id: 'fury2', glyph: '快', name: '俐落潑湯', text: '潑完湯的恢復時間縮短 30%', cost: 30, fx: { splashFast: 0.3 } },
    { id: 'fury3', glyph: '義', name: '正義津貼', text: '潑奧客得到 1 元', cost: 40, fx: { punishPay: 1 } },
    { id: 'fury4', glyph: '爆', name: '爆辣湯底', text: '潑奧客再多得 3 分', cost: 75, fx: { punish: 3 } },
    { id: 'fury5', glyph: '儆', name: '殺雞儆猴', text: '潑奧客後，其他等餐客人的耐心恢復 5 秒', cost: 120, fx: { calmOnPunish: 5 } },
  ] },
  { id: 'duel', name: '格鬥', color: '#9a63e6', nodes: [
    { id: 'duel1', glyph: '拳', name: '鐵拳', text: '對打：正拳傷害 +1', cost: 25, fx: { punch: 1 } },
    { id: 'duel2', glyph: '滾', name: '靈活翻滾', text: '對打：翻滾冷卻縮短 40%', cost: 35, fx: { rollFast: 0.4 } },
    { id: 'duel3', glyph: '盾', name: '加厚圍裙', text: '對打：受到的傷害 -20%', cost: 45, fx: { guard: 0.2 } },
    { id: 'duel4', glyph: '燙', name: '滾燙高湯', text: '對打：潑湯傷害 +4', cost: 80, fx: { soup: 4 } },
    { id: 'duel5', glyph: '魂', name: '員工魂', text: '對打：倒下時以 35 HP 站起來一次', cost: 120, fx: { revive: 35 } },
  ] },
];

export const NODES = Object.fromEntries(BRANCHES.flatMap(b => b.nodes.map((n, i) => [n.id, { ...n, branch: b, tier: i }])));

/** 連線：中心 → 1 → 2、3 → 4 → 5，相鄰分支在中圈互通 */
export const LINKS = BRANCHES.flatMap((b, i) => {
  const [a, c, d, e, f] = b.nodes.map(n => n.id), next = BRANCHES[(i + 1) % BRANCHES.length].nodes[1].id;
  return [['root', a], [a, c], [a, d], [c, e], [d, e], [e, f], [d, next]];
});
