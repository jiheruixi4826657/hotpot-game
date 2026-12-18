/** 造型商店、稱號收藏與突發事件的內容。新增項目只要照格式加一行。 */

/** 每個欄位第一項是免費預設。look 會覆蓋店員外觀；pot 是鍋子顏色。 */
export const SKINS = {
  head: { name: '頭飾', items: [
    { id: 'towel', name: '白毛巾', cost: 0, look: {} },
    { id: 'redband', name: '熱血紅頭巾', cost: 30, look: { band: '#e0342a', accent: '#ffd257' } },
    { id: 'cat', name: '貓耳頭巾', cost: 60, look: { head: ['headband', 'catears'], band: '#ff9fb5', accent: '#ffffff' } },
    { id: 'chefhat', name: '主廚高帽', cost: 80, look: { head: ['chef'], style: 'short' } },
    { id: 'chili', name: '辣椒頭套', cost: 110, look: { head: ['chili'], style: 'short' } },
    { id: 'crown', name: '鍋王皇冠', cost: 180, look: { head: ['crown'], style: 'short' } },
  ] },
  apron: { name: '圍裙', items: [
    { id: 'navy', name: '藏青圍裙', cost: 0, look: {} },
    { id: 'tomato', name: '番茄紅圍裙', cost: 30, look: { apron: '#d5382c' } },
    { id: 'matcha', name: '抹茶圍裙', cost: 30, look: { apron: '#5f9a4c' } },
    { id: 'black', name: '黑武士圍裙', cost: 70, look: { apron: '#24222a' } },
    { id: 'gold', name: '黃金圍裙', cost: 150, look: { apron: '#f0b21f' } },
  ] },
  shirt: { name: '上衣', items: [
    { id: 'yellow', name: '黃色制服', cost: 0, look: {} },
    { id: 'white', name: '白色制服', cost: 25, look: { shirt: '#f4f1ea' } },
    { id: 'sky', name: '天空藍制服', cost: 25, look: { shirt: '#59b2ea' } },
    { id: 'hawaii', name: '夏威夷花襯衫', cost: 90, look: { shirt: '#e8486f', more: ['dots'], accent: '#ffd257' } },
  ] },
  pot: { name: '火鍋', items: [
    { id: 'steel', name: '不鏽鋼鍋', cost: 0, pot: '#ffffff' },
    { id: 'enamel', name: '琺瑯紅鍋', cost: 50, pot: '#f0543f' },
    { id: 'iron', name: '黑鐵鍋', cost: 70, pot: '#55555f' },
    { id: 'jade', name: '翡翠鍋', cost: 120, pot: '#63d6a0' },
    { id: 'goldpot', name: '黃金火鍋', cost: 200, pot: '#ffc224' },
  ] },
};

/** 店面裝潢：使用中的項目提供 fx 加成（欄位同天賦） */
export const DECOR = {
  floor: { name: '地板', items: [
    { id: 'darkwood', name: '原裝地板', cost: 0, dot: '#7a5e4e' },
    { id: 'checker', name: '復古格子磚', cost: 80, dot: '#e9b8a0', text: '移動速度 +3%', fx: { move: 0.03 } },
    { id: 'marble', name: '金紋大理石', cost: 160, dot: '#f1ece2', text: '移動速度 +6%', fx: { move: 0.06 } },
  ] },
  wall: { name: '牆面', items: [
    { id: 'sage', name: '原裝牆面', cost: 0, dot: '#bccba6' },
    { id: 'brick', name: '暖陽磚紅', cost: 80, dot: '#e59a78', text: '好客人機率 +2%', fx: { nice: 0.02 } },
    { id: 'night', name: '星空藍牆', cost: 160, dot: '#3f5591', text: '好客人機率 +4%', fx: { nice: 0.04 } },
  ] },
  light: { name: '燈飾', items: [
    { id: 'down', name: '原裝嵌燈', cost: 0, dot: '#fff6d8' },
    { id: 'lantern', name: '喜氣紅燈籠', cost: 90, dot: '#ff4a33', text: '客人耐心 +1 秒', fx: { patience: 1 } },
    { id: 'crystal', name: '水晶吊燈', cost: 180, dot: '#bfe6ff', text: '客人耐心 +3 秒', fx: { patience: 3 } },
  ] },
  seat: { name: '座椅', items: [
    { id: 'beige', name: '原裝座椅', cost: 0, dot: '#e0d0ae' },
    { id: 'velvet', name: '藏青絨布椅', cost: 90, dot: '#2f4a8c', text: '評比獎金 +10%', fx: { bonus: 0.1 } },
    { id: 'royal', name: '貴妃紅椅', cost: 180, dot: '#b3202c', text: '評比獎金 +20%', fx: { bonus: 0.2 } },
  ] },
};

/** 同事幫手：雇用一次永久有效，可隨時請他休息。every 是工作間隔秒數 */
export const HELPERS = [
  { id: 'runner', name: '工讀生阿弟', cost: 130, dot: '#59b2ea', every: 18, text: '每 18 秒幫忙送一桌一般客人（+1 分，沒有工資）' },
  { id: 'cleaner', name: '清潔阿姨', cost: 90, dot: '#63c08a', every: 9, text: '每 9 秒擦掉一灘水漬' },
  { id: 'host', name: '公關小美', cost: 150, dot: '#ff8fb1', every: 13, text: '每 13 秒安撫最不耐煩的客人，恢復 10 秒耐心' },
];

/**
 * 稱號：達成條件後永久收藏，並領一次獎金。secret 在解鎖前不顯示條件。
 * c = { s: 本局統計, p: 存檔, done: 是否下班結算, grade: 等第, boss: { won, hp, seconds, last } 或 null }
 */
export const TITLES = [
  { id: 'first', name: '第一天上班', hint: '完成一局', reward: 5, when: c => c.done },
  { id: 'model', name: '模範員工', hint: '下班評比拿到 S', reward: 10, when: c => c.done && c.grade === 'S' },
  { id: 'clean', name: '零失誤下班', hint: '整局沒有手滑潑到一般客人或好客人', reward: 15, when: c => c.done && c.s.serves >= 5 && c.s.spills === c.s.nastySpills },
  { id: 'calm', name: '全場零客訴', hint: '整局沒有客人等到變奧客', reward: 10, when: c => c.done && !c.s.turned },
  { id: 'fast', name: '閃電下班', hint: '150 秒內達到 200 分', reward: 15, when: c => c.done && c.s.seconds <= 150 },
  { id: 'perfect', name: '神準手腕', hint: '一局 10 次 Perfect', reward: 15, when: c => c.s.perfect >= 10 },
  { id: 'combo', name: '火鍋之神附身', hint: '連續上餐 10 次', reward: 10, when: c => c.s.combo >= 10 },
  { id: 'hunter', name: '奧客終結者', hint: '一局制裁 8 次奧客', reward: 10, when: c => c.s.nastySpills >= 8 },
  { id: 'smile', name: '微笑招財', hint: '一局收到 10 次小費', reward: 10, when: c => c.s.tips >= 10 },
  { id: 'boss', name: '一星魔王剋星', hint: '打敗任一位超級奧客', reward: 20, when: c => c.boss?.won },
  { id: 'bossfast', name: '速戰速決', hint: '30 秒內打敗超級奧客', reward: 20, when: c => c.boss?.won && c.boss.seconds <= 30 },
  { id: 'vip', name: '五星推薦', hint: '成功招待美食部落客', reward: 10, when: c => c.s.vips >= 1 },
  { id: 'night', name: '夜視能力', hint: '停電時成功上餐 3 桌', reward: 10, when: c => c.s.darkServes >= 3 },
  { id: 'gas', name: '瓦斯行小弟', hint: '及時換好瓦斯', reward: 5, when: c => c.s.gasFixed >= 1 },
  { id: 'tree', name: '天賦覺醒', hint: '習得 10 個天賦', reward: 10, when: c => c.p.owned.size >= 10 },
  { id: 'fashion', name: '時尚店員', hint: '購買 5 件造型', reward: 10, when: c => c.p.skins.size >= 5 },
  { id: 'hell', name: '地獄倖存者', hint: '在地獄難度打敗超級奧客', reward: 30, when: c => c.boss?.won && c.p.mode === 'hell' },
  { id: 'ult', name: '全店火鍋齊發', hint: '用大絕招給超級奧客最後一擊', reward: 15, when: c => c.boss?.won && c.boss.last === 'ult' },
  { id: 'chain', name: '連打王', hint: '對打連擊 10 次', reward: 15, when: c => c.boss?.combo >= 10 },
  { id: 'friend', name: '老朋友', hint: '與任一位熟客好感滿級', reward: 20, when: c => Object.values(c.p.bond).some(n => n >= 15) },
  { id: 'boss2', name: '退追高手', hint: '打敗直播網紅', reward: 20, when: c => c.p.wins.influencer > 0 },
  { id: 'boss3', name: '不二價', hint: '打敗殺價阿伯', reward: 20, when: c => c.p.wins.haggler > 0 },
  { id: 'boss4', name: '兒童安全講師', hint: '打敗放任家長', reward: 20, when: c => c.p.wins.parent > 0 },
  { id: 'bossall', name: '奧客全制霸', hint: '四位超級奧客都打敗過', reward: 40, when: c => Object.values(c.p.wins).every(n => n > 0) },
  { id: 'order', name: '過目不忘', hint: '一局送對口味 15 次', reward: 15, when: c => c.s.right >= 15 },
  { id: 'two', name: '斜槓店員', hint: '兩家分店都上過班', reward: 15, when: c => c.p.worked.size >= 2 },
  { id: 'endless', name: '鋼鐵意志', hint: '無盡班撐過 3 分鐘', reward: 20, when: c => c.endless && c.s.seconds >= 180 },
  { id: 'endless2', name: '不用下班的人', hint: '無盡班撐過 6 分鐘', reward: 40, when: c => c.endless && c.s.seconds >= 360 },
  { id: 'nohit', name: '毫髮無傷', secret: true, hint: '滿血打敗超級奧客', reward: 30, when: c => c.boss?.won && c.boss.hp >= 100 },
  { id: 'lastpunch', name: '鼻青臉腫', secret: true, hint: '用正拳給超級奧客最後一擊', reward: 10, when: c => c.boss?.won && c.boss.last === 'punch' },
  { id: 'hopper', name: '跳跳店員', secret: true, hint: '一局跳 50 次', reward: 5, when: c => c.s.jumps >= 50 },
  { id: 'soup', name: '地板湯底研發師', secret: true, hint: '一局手滑潑到無辜客人 8 次', reward: 5, when: c => c.s.spills - c.s.nastySpills >= 8 },
];

export const EVENTS = {
  minLevel: 1,            // 難度到第幾階（0 起算）後才會發生
  firstDelay: [6, 12],    // 達到該階段後多久發生第一次
  gap: [24, 36],          // 兩次事件的間隔秒數
  seconds: 20,
  list: {
    blackout: { name: '停電了！', text: '摸黑上餐，工資加倍', weight: 1 },
    vip: { name: '美食部落客來訪！', text: '找到星星圖示，成功上餐 +15 分、+5 元', weight: 1, points: 15, money: 5, fail: -10 },
    gas: { name: '瓦斯沒了！', text: '跑到櫃台前的光圈換瓦斯，才能繼續上餐', weight: 1, spot: [0.55, -4.75] },
  },
};
