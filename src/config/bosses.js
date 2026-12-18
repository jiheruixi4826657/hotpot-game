import { GAME } from './game.js';

/**
 * 超級奧客名單：每次下班前輪流出現，還沒遇過的優先。
 * near／far：貼身與遠距時各招式的權重；sig：招牌招，HP 降到 at 時必定使出。
 * hp：血量（省略為 100）；sig.at 與 below 都是血量百分比。
 * think：兩招間停頓的倍率；keep：想保持的距離。
 * moves 的 type 決定玩法（省略時與招式同名）：
 *   slap 揮擊、stars 直線飛行物（turn 追蹤、spread 扇形齊發）、charge 衝撞、flop 壓頂、roar 震波、rollout 滾地、
 *   sweep 低掃（只能跳）、fan 扇形閃光、drops 落下物、heal 回血（打他可中斷）、kids 小孩衝刺（跳過或讓開）
 */
export const BOSSES = {
  king: {
    name: '超級奧客', intro: '一星魔王，駕到！', color: '#6a2c9c', look: 'boss', scale: 1.35, speed: 1.75, shot: 'star',
    style: '力量型', tip: '滾地時抓準時機跳起來，泰山壓頂落地後反擊。',
    near: { slap: 5, flop: 2, charge: 1, stars: 0.6 }, far: { stars: 4, charge: 3, flop: 2.5 }, rage: { roar: 2.4 },
    sig: { move: 'rollout', at: GAME.boss.moves.rollout.at, weight: 1.1, below: 90, hint: '他要滾過來了！抓準時機跳起來' },
    moves: GAME.boss.moves,
  },
  influencer: {
    name: '直播網紅', hp: 125, intro: '開直播爆料你們！', color: '#e0568c', look: 'influencer', scale: 1.28, speed: 2.05, think: 0.5, keep: 2.6, shot: 'heart', prop: 'phone',
    style: '遠距型', tip: '愛心會追人，等靠近再翻滾。自拍棒橫掃要跳過去。',
    near: { stick: 5, flash: 2.5, hearts: 1, dash: 0.6 }, far: { hearts: 4, flash: 2.5, dash: 2 }, rage: { flash: 1.5 },
    sig: { move: 'airdrop', at: [78, 38], weight: 1, below: 90, hint: '粉絲空投！不停走動，離開紅圈' },
    moves: {
      stick: { type: 'sweep', wind: 0.55, spin: 0.4, recover: 0.65, damage: 14, range: 2.35, line: '別擋到我的鏡頭！' },
      flash: { type: 'fan', wind: 0.75, recover: 0.6, damage: 12, range: 4.2, dazzle: 1.4, line: '看這邊～笑一個！' },
      hearts: { type: 'stars', wind: 0.5, recover: 0.55, damage: 8, speed: 4.1, count: 3, gap: 0.32, turn: 2.0, life: 2.1, line: '老鐵們幫我按愛心！' },
      dash: { type: 'charge', wind: 0.5, run: 0.55, recover: 0.75, damage: 16, speed: 7.4, range: 1.0, line: '借過，我要搶鏡！' },
      airdrop: { type: 'drops', wind: 0.7, recover: 1.2, damage: 13, count: 6, gap: 0.36, fall: 0.85, range: 0.95, item: 'gift', line: '粉絲們，給我刷禮物！！' },
    },
  },
  haggler: {
    name: '殺價阿伯', hp: 150, intro: '算便宜一點啦！', color: '#4f8a3c', look: 'haggler', scale: 1.3, speed: 1.6, think: 0.35, shot: 'coin', prop: 'bag',
    style: '消耗型', tip: '他打包偷吃會回血，快打斷他。「打對折」的震波用跳的躲。',
    near: { bag: 5, half: 2.2, cart: 1, coins: 0.8 }, far: { coins: 4, cart: 2.6, half: 0.6 }, rage: { half: 1.2 },
    sig: { move: 'takeout', at: [72, 40], weight: 1.2, below: 72, max: 4, hint: '他在偷吃回血！快打他' },
    moves: {
      bag: { type: 'slap', wind: 0.46, recover: 0.45, damage: 15, range: 2.1, line: '我在隔壁買才一半！' },
      coins: { type: 'stars', wind: 0.6, recover: 0.65, damage: 11, speed: 6, count: 5, gap: 0, spread: 0.3, life: 1.3, line: '零錢啦！自己撿！' },
      half: { type: 'roar', wind: 0.75, recover: 0.6, damage: 8, range: 3.6, weaken: 5, line: '打！對！折！' },
      cart: { type: 'charge', wind: 0.6, run: 0.65, recover: 0.8, damage: 18, speed: 6.6, range: 1.05, line: '菜籃車來囉～' },
      takeout: { type: 'heal', wind: 1.15, recover: 0.4, heal: 14, line: '這些…我打包回去吃…' },
    },
  },
  parent: {
    name: '放任家長', hp: 150, intro: '他還小，不懂事嘛！', color: '#d9772b', look: 'parent', scale: 1.32, speed: 1.7, think: 0.4, shot: 'block', prop: 'purse',
    style: '召喚型', tip: '小孩衝過來，跳過去或往旁邊讓開，翻滾沒有用。',
    near: { purse: 5, scold: 1.6, pram: 1, blocks: 1 }, far: { blocks: 3, pram: 3, toys: 1.8 }, rage: { scold: 1.2 },
    sig: { move: 'kids', at: [80, 55, 30], weight: 1.5, below: 92, hint: '小孩衝過來了！跳過去或讓開' },
    moves: {
      purse: { type: 'slap', wind: 0.42, recover: 0.42, damage: 14, range: 1.95, line: '你兇什麼兇！' },
      blocks: { type: 'stars', wind: 0.5, recover: 0.45, damage: 10, speed: 6, count: 3, gap: 0.24, line: '積木借你玩啦！' },
      toys: { type: 'drops', wind: 0.6, recover: 0.8, damage: 14, count: 4, gap: 0.4, fall: 0.85, range: 0.9, item: 'ball', line: '玩具自己收！' },
      scold: { type: 'roar', wind: 0.7, recover: 0.5, damage: 14, range: 3.4, line: '他、還、小、嘛！' },
      pram: { type: 'charge', wind: 0.58, run: 0.62, recover: 0.8, damage: 18, speed: 6.8, range: 1.05, line: '讓路！有推車！' },
      kids: { type: 'kids', wind: 0.75, recover: 0.5, damage: 15, speed: 5.4, count: 2, gap: 0.75, line: '寶貝，去玩吧！' },
    },
  },
};
