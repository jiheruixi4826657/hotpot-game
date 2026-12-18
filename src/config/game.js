/** 遊戲平衡與手感參數：想調難度、速度、分數，只改這個檔案。 */
export const GAME = {
  targetScore: 200,

  /** 店名會出現在門簾、玻璃門、菜單；tagline 出現在門簾與桌上立牌 */
  shop: { name: '翻桌', tagline: '鍋物職人' },

  /** 計分表：serve = 正常上餐、tip = 額外小費、spill = 翻倒 */
  scoring: {
    normal: { serve: 2, tip: 0, spill: -1 },
    nasty: { serve: 2, tip: 0, spill: 10 },
    nice: { serve: 2, tip: 10, spill: -1 },
  },

  /** 客人耐心：等餐超過 seconds 秒就變臉，變臉後重新計時。奧客不會再變。 */
  patience: {
    seconds: 30,
    warnSeconds: 10,   // 剩下幾秒開始催促、倒數圈變紅
    turns: {
      normal: { to: 'nasty', points: -10 },
      nice: { to: 'normal', points: 0 },
    },
  },

  /** 難度選擇：倍率會乘在下面的難度階段與超級奧客上；reward 是評比與魔王獎金倍率 */
  modes: {
    easy: { name: '輕鬆', sweep: 1.18, zone: 1.2, patience: 8, respawn: 1.25, hazards: -1, bossDamage: 0.6, bossThink: 1.4, reward: 0.7 },
    normal: { name: '普通', sweep: 1, zone: 1, patience: 0, respawn: 1, hazards: 0, bossDamage: 1, bossThink: 1, reward: 1 },
    hell: { name: '地獄', sweep: 0.86, zone: 0.86, patience: -6, respawn: 0.8, hazards: 1, bossDamage: 1.3, bossThink: 0.75, reward: 1.6 },
  },

  /**
   * 難度階段：本局分數到達 at 就升級，之後不會降回來。
   * sweep 滑軌時間倍率（越小越快）、zone 紅區寬度倍率、patienceLoss 耐心減少秒數、
   * respawn 來客間隔倍率、hazards 地上水漬數量
   */
  levels: [
    { at: 0, name: '暖身', sweep: 1, zone: 1, patienceLoss: 0, respawn: 1, hazards: 0 },
    { at: 40, name: '有點忙', sweep: 0.93, zone: 0.95, patienceLoss: 2, respawn: 0.9, hazards: 1 },
    { at: 80, name: '手忙腳亂', sweep: 0.86, zone: 0.9, patienceLoss: 4, respawn: 0.8, hazards: 2 },
    { at: 120, name: '火力全開', sweep: 0.79, zone: 0.84, patienceLoss: 7, respawn: 0.7, hazards: 3 },
    { at: 160, name: '人間煉獄', sweep: 0.72, zone: 0.78, patienceLoss: 10, respawn: 0.6, hazards: 5 },
  ],

  /**
   * 營業時段：依上班秒數輪流，走完一輪回到中午。
   * respawn 來客間隔、eat 用餐時間、sweep 滑軌時間（越大越慢）的倍率；pay 上餐加發工資；nasty 奧客機率增減。
   * sun 陽光色、glass 窗外色調、sunLight／skyLight 亮度；clock 是時鐘顯示的起訖時間
   */
  periods: [
    { id: 'lunch', name: '午餐尖峰', peak: true, seconds: 60, clock: [11.5, 13.5], respawn: 0.6, eat: 0.75, sweep: 1, pay: 1, nasty: 0, sun: '#fff0cf', glass: '#ffffff', sunLight: 2.1, skyLight: 2 },
    { id: 'calm', name: '下午離峰', seconds: 40, clock: [13.5, 17], respawn: 1.6, eat: 1.25, sweep: 1.12, pay: 0, nasty: -0.05, sun: '#ffdf9e', glass: '#ffe6b8', sunLight: 2.1, skyLight: 1.9 },
    { id: 'dinner', name: '晚餐尖峰', peak: true, seconds: 60, clock: [17, 20.5], respawn: 0.55, eat: 0.75, sweep: 1, pay: 1, nasty: 0.03, sun: '#ff9d5c', glass: '#e8835a', sunLight: 1.5, skyLight: 1.7 },
    { id: 'late', name: '宵夜時段', seconds: 45, clock: [20.5, 24], respawn: 1.1, eat: 1, sweep: 1.05, pay: 0, nasty: 0.1, sun: '#8fa6ff', glass: '#27336b', sunLight: 0.55, skyLight: 1.28 },
  ],

  /** 無盡班：沒有分數上限。每有一桌變成奧客、或手滑潑到無辜客人就少一顆心；healEvery 每升幾級補一顆心；step 是正常階段用完後每升一級的分數 */
  endless: { lives: 5, healEvery: 2, step: 50, grades: [[300, 'S'], [210, 'A'], [140, 'B'], [80, 'C'], [0, 'D']], secondsPerCoin: 12 },

  /**
   * 超級奧客對打。player 的 seconds 是動作時間、hit 是命中時機、cd 是冷卻秒數；
   * boss 各招：wind 蓄力、recover 收招破綻。HP 低於 rageAt 進入暴怒，出招變快並解鎖咆哮。
   */
  boss: {
    enabled: true, hp: 100, reward: 20, rageAt: 50, rageSpeed: 1.2,
    think: [0.3, 0.75], rageThink: [0.12, 0.45], // 兩招之間的停頓秒數

    /** 俯視鏡頭：tilt 俯角（弧度）、distance 基本距離 */
    camera: { tilt: 0.92, distance: 7.6, tiltRange: [0.7, 1.25] },
    radius: 0.5, crashStun: 1.3, // 衝撞撞到桌椅或牆的暈眩秒數
    player: {
      hp: 100, speed: 3.3,
      soup: { seconds: 0.3, hit: 0.28, damage: 10, range: 3.1, cd: 5 },
      kick: { seconds: 0.3, hit: 0.15, damage: 5, range: 1.95, cd: 2, down: 1 },
      punch: { seconds: 0.3, hit: 0.14, damage: 2, range: 1.8, cd: 1 },
      roll: { seconds: 0.42, distance: 2.3, cd: 1.1 },
    },
    /** 怒氣集滿可放「全店火鍋齊發」：每桌飛出一鍋，potDamage 是每鍋傷害 */
    rage: { punch: 3, kick: 6, soup: 9, dodge: 4, hurtPerHp: 0.35, potDamage: 3 },
    comboSeconds: 3,          // 幾秒內沒有再命中，連擊就中斷
    hitStop: { punch: 0.05, kick: 0.08, soup: 0.12, hurt: 0.08 }, // 命中瞬間停格秒數
    moves: {
      slap: { wind: 0.42, recover: 0.4, damage: 10, range: 1.95, line: '吃我一巴掌！' },
      stars: { wind: 0.5, recover: 0.4, damage: 8, speed: 6.2, count: 3, gap: 0.22, line: '一星！一星！再一星！' },
      flop: { wind: 0.55, air: 0.6, recover: 0.95, damage: 22, range: 1.4, line: '我要坐爆這家店！' },
      charge: { wind: 0.55, run: 0.6, recover: 0.75, damage: 15, speed: 7, range: 1.05, line: '讓開讓開讓開！' },
      /** 滾地掃店：跳到店的一端躺下，滾過整條走道。只能跳躍閃避；HP 降到 at 時必定使出 */
      rollout: { hop: 0.6, wind: 0.75, recover: 1.5, damage: 18, speed: 7, ends: [-7.6, 6.2], x: 0.5, half: 0.55, clear: 0.42, at: [78, 38], line: '我滾～給你看！！' },
      roar: { wind: 0.7, recover: 0.5, damage: 12, range: 3.5, line: '叫！店！長！出！來！' },
    },
  },

  /** 走道水漬：踩到打滑，跳過去沒事 */
  hazards: { max: 5, radius: 0.55, x: [-2.2, 2.6], z: [-5.4, 5.4], life: [12, 20], slipSeconds: 1.1, slipSpeed: 0.35 },

  customers: {
    openingTables: 3,        // 開場先坐幾桌，其餘陸續入座
    openingGap: 3.5,         // 開場後每隔幾秒來一桌
    weights: { normal: 0.6, nasty: 0.2, nice: 0.2 }, // 生成機率
    companionChance: 0.55,   // 同桌第二位客人的機率
    eatSeconds: [11, 18],    // 上餐成功後的用餐時間
    reactSeconds: 4.2,       // 翻倒後的反應時間
    respawnSeconds: [2, 4.5],// 空桌多久後來新客人
  },

  player: {
    walkSpeed: 3.3,
    runSpeed: 6.2,
    accel: 14,       // 速度趨近係數（越大越跟手）
    turn: 13,        // 轉身平滑係數
    radius: 0.34,
    jump: { speed: 5, gravity: 14, maxHeight: 1.55 }, // 起跳速度、重力、最高離地（避免撞到天花板）
    start: [0, 3.4],
    startYaw: Math.PI,
  },

  interact: { radius: 2.05 },  // 與餐桌中心的距離（公尺）

  slider: {
    sweepSeconds: 1.2,      // 方塊從一端滑到另一端的秒數
    speedJitter: 0.14,      // 每次啟動的速度隨機幅度
    goodHalf: 0.115,        // 紅色區域半寬（軌道長度 = 1）
    perfectHalf: 0.034,     // 完美區域半寬
    armDelay: 0.22,         // 開啟後忽略點擊的時間，避免連點誤判
    resultHold: 0.42,       // 停住方塊、顯示判定的時間
  },

  camera: {
    distance: 4.3, minDistance: 0.9, height: 1.5,
    pitch: 0.33, minPitch: -0.04, maxPitch: 1.05,
    sensitivity: 0.0023, follow: 16, fov: 55,
  },

  combo: { tiers: [3, 5, 10] },

  dialogue: { interval: [5, 9], maxDistance: 10, seconds: 2.8 },

  particles: { drops: 340, steam: 130, coins: 28, puddles: 8 },

  quality: {
    /** 畫質分級：ratio 解析度上限、shadow 陰影、every 每幾格更新一次陰影、fx 粒子量、cap 每秒張數上限 */
    tiers: [
      { id: 'high', ratio: 2, shadow: 'medium', every: 1, fx: 1, cap: 60 },
      { id: 'medium', ratio: 1.3, shadow: 'low', every: 1, fx: 0.8, cap: 60 },
      { id: 'low', ratio: 1, shadow: 'low', every: 3, fx: 0.5, cap: 60 },
      { id: 'save', ratio: 0.8, shadow: 'off', every: 1, fx: 0.35, cap: 30 },
    ],
    default: 'medium',
    shadow: { off: 0, low: 1024, medium: 2048, high: 4096 },
    defaultTouch: 'low',    // 手機預設的陰影品質
    maxPixelRatio: 2,
    maxPixelRatioTouch: 1.6,
    adaptive: true,         // 「自動」畫質：FPS 偏低時自動降級，穩定後再試著升回來
  },

  /** 勝利稱號：由上到下，第一個符合的就是結果。 s = 統計資料 */
  titles: [
    { name: '火鍋戰神', note: '該端的穩穩端，該翻的精準翻。', when: s => s.perfect >= 6 && s.nastySpills >= 3 && s.spills === s.nastySpills },
    { name: '奧客剋星', note: '奧客看到你都自動排隊、自備環保袋。', when: s => s.nastySpills >= 6 },
    { name: '小費收割機', note: '笑容就是你的第二份薪水。', when: s => s.tips >= 8 },
    { name: '端鍋高手', note: '鍋子在你手上，比在桌上還穩。', when: s => s.serves >= 8 && s.serves / (s.serves + s.spills - s.nastySpills) >= 0.85 },
    { name: '地板湯底研發師', note: '今天的地板，是麻辣鴛鴦口味。', when: s => s.spills - s.nastySpills >= 8 },
    { name: '服務業菜鳥', note: '沒關係，店長年輕時也翻過三十鍋。', when: () => true },
  ],
};
