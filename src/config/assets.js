/**
 * 素材設定檔：全專案唯一填寫素材路徑的地方。
 *
 * 換成自己的素材：
 *   1. 把檔案放到 path 指定的位置（或改 path）。
 *   2. 把該項目的 enabled 改成 true。
 * enabled 為 false 時使用內建的 3D 佔位模型、內建圖樣或合成音效；
 * 檔案載入失敗時也會自動退回佔位素材，遊戲不會中斷。
 */
const A = 'assets/';

/** 角色 GLB 動畫名稱對照：左邊是遊戲狀態，右邊填 GLB 內的 clip 名稱。 */
const PLAYER_CLIPS = { idle: 'Idle', walk: 'Walk', run: 'Run', serve: 'Serve', spill: 'Spill', victory: 'Victory' };
const CUSTOMER_CLIPS = { wait: 'Sit', eat: 'Eat', happy: 'Happy', shock: 'Shock', rage: 'Rage' };

export const ASSETS = {
  models: {
    // height：載入後自動縮放到這個高度（公尺）；rotationY：模型若不是面向 +Z 用來轉正
    player:          { path: A + 'models/player/player.glb',            enabled: false, height: 1.7, rotationY: 0, clips: PLAYER_CLIPS },
    customer_normal: { path: A + 'models/customers/normal.glb',         enabled: false, height: 1.35, rotationY: 0, clips: CUSTOMER_CLIPS },
    customer_nasty:  { path: A + 'models/customers/nasty.glb',          enabled: false, height: 1.35, rotationY: 0, clips: CUSTOMER_CLIPS },
    customer_nice:   { path: A + 'models/customers/nice.glb',           enabled: false, height: 1.35, rotationY: 0, clips: CUSTOMER_CLIPS },
    table:           { path: A + 'models/restaurant/table.glb',         enabled: false, height: 0.78, rotationY: 0 },
    chair:           { path: A + 'models/restaurant/chair.glb',         enabled: false, height: 0.95, rotationY: 0 },
    hotpot:          { path: A + 'models/hotpot/hotpot.glb',            enabled: false, height: 0.24, rotationY: 0 },
    tray:            { path: A + 'models/hotpot/tray.glb',              enabled: false, height: 0.05, rotationY: 0 },
  },

  textures: {
    floor: { path: A + 'textures/floor.jpg', enabled: false },
    wall:  { path: A + 'textures/wall.jpg',  enabled: false },
  },

  // 你的照片會掛在餐廳牆上的相框（建議 2:3 直式）
  images: {
    photo1: { path: A + 'images/photo1.jpg', enabled: false },
    photo2: { path: A + 'images/photo2.jpg', enabled: false },
    photo3: { path: A + 'images/photo3.jpg', enabled: false },
    photo4: { path: A + 'images/photo4.jpg', enabled: false },
    photo5: { path: A + 'images/photo5.jpg', enabled: false },
    photo6: { path: A + 'images/photo6.jpg', enabled: false },
  },

  // volume：0～1
  audio: {
    serve:          { path: A + 'audio/serve/serve_success.mp3',     enabled: true,  volume: 0.8 },  // 你提供的「成功上餐音效」（裁自原檔 69.2～70.5 秒）
    perfect:        { path: A + 'audio/serve/serve_success.mp3',     enabled: true,  volume: 0.8 },  // Perfect 也用同一段，可改成別的檔案
    spill:          { path: A + 'audio/spill/staff_spill.mp3',       enabled: true,  volume: 0.75 }, // 你提供的「員工潑火鍋音效」
    tip:            { path: A + 'audio/bonus/tip.mp3',               enabled: false, volume: 0.8 },
    combo:          { path: A + 'audio/bonus/combo.mp3',             enabled: false, volume: 0.7 },
    customerSplash: { path: A + 'audio/customer/customer_splash.mp3', enabled: true,  volume: 0.85 }, // 你提供的「客人被潑到音效」，所有客人共用
    nastyArrive:    { path: A + 'audio/customer/nasty_arrive.mp3',    enabled: true,  volume: 0.8 },  // 你提供的「奧客出現時音效」
    ui:             { path: A + 'audio/ui/click.mp3',                enabled: true,  volume: 0.55 }, // 你提供的「UI點擊音效」，所有選單按鈕
    fightStart:     { path: A + 'audio/fight/start.mp3',             enabled: true,  volume: 0.9 },  // 你提供的「超級奧客 開打音效」
    punch:          { path: A + 'audio/fight/punch.mp3',             enabled: true,  volume: 0.7 },  // 你提供的「拳頭音效」，命中時播放
    kick:           { path: A + 'audio/fight/kick.mp3',              enabled: true,  volume: 0.75 }, // 你提供的「掃堂腿音效」
    roll:           { path: A + 'audio/fight/roll.mp3',              enabled: true,  volume: 0.7 },  // 你提供的「翻滾音效」
    dodge:          { path: A + 'audio/fight/dodge.mp3',             enabled: true,  volume: 0.32, solo: true }, // 你提供的「閃避音效」，成功閃過攻擊時播放；solo：不重疊，再次觸發會重新播放
    customerNice:   { path: A + 'audio/customer/nice_happy.mp3',     enabled: false, volume: 0.8 },
    jump:           { path: A + 'audio/serve/jump.mp3',              enabled: false, volume: 0.5 },
    slip:           { path: A + 'audio/serve/slip.mp3',              enabled: false, volume: 0.7 },
    pay:            { path: A + 'audio/bonus/pay.mp3',               enabled: false, volume: 0.6 },
    levelUp:        { path: A + 'audio/bonus/level_up.mp3',          enabled: false, volume: 0.7 },
    upgrade:        { path: A + 'audio/bonus/upgrade.mp3',           enabled: false, volume: 0.8 },
    victory:        { path: A + 'audio/victory/victory.mp3',         enabled: false, volume: 0.9 },
    step:           { path: A + 'audio/serve/step.mp3',              enabled: false, volume: 0.25 },
    click:          { path: A + 'audio/serve/click.mp3',             enabled: false, volume: 0.5 },
  },

  // 背景音樂：循環播放，volume 刻意設小，玩家可在暫停選單再調整
  music: {
    boss: { path: A + 'audio/music/boss.mp3', enabled: true, volume: 0.2 }, // 你提供的「超級奧客遊戲音樂」
  },
};
