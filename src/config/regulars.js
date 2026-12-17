/**
 * 熟客：隨機上門的固定角色。上餐成功 +1 好感（Perfect +2），被潑到 -1。
 * 好感達到 LEVELS 的門檻時解鎖一段故事並送禮金。look 的寫法與 characters/looks.js 相同。
 */
export const REGULAR = { chance: 0.16, levels: [3, 8, 15], gifts: [10, 20, 40] };

export const REGULARS = [
  { id: 'tu', name: '阿土伯', job: '退休公車司機', type: 'nice', hello: '老位子還在嗎？',
    look: { skin: '#f2b98a', shirt: '#7fa36b', pants: '#5a4a3a', hair: '#e6e2dc', browColor: '#c9c4bd', style: 'bald', blush: '#ff8f7e', accent: '#463a3a', extras: ['glasses', 'scarf'] },
    story: ['開了三十年公車，退休第一天睡到自然醒，結果還是四點就起床了。', '他每次都坐靠窗，因為那裡看得到以前開的 37 號公車經過。', '今天他帶了一張舊車票給你：「終點站是這裡，你們的鍋子前面。」'] },
  { id: 'ling', name: '小玲', job: '加班到忘記吃飯的上班族', type: 'normal', hello: '我只有二十分鐘…',
    look: { skin: '#ffd2a8', shirt: '#f3ede6', pants: '#2f3650', hair: '#2b1d1a', style: 'pony', accent: '#c8323a', longSleeve: true, extras: ['tie'] },
    story: ['她點餐時手機響了六次，最後乾脆把它蓋在醬料碟下面。', '第一次準時下班那天，她點了兩份肉，說要慶祝「還活著」。', '她升主管了。第一道命令：週五不准加班，全組來吃火鍋。'] },
  { id: 'bear', name: '大熊', job: '健身教練', type: 'normal', hello: '蛋白質，拜託了。',
    look: { skin: '#d99a6c', shirt: '#2c2c34', pants: '#4a4f5c', hair: '#1d1718', style: 'spiky', belly: 1.22, accent: '#ffc531', extras: ['stripes'] },
    story: ['他把白飯推開，又默默拉回來：「今天是練腿日，合理。」', '其實他小時候很瘦，是隔壁火鍋店老闆每天多給他一顆蛋。', '他免費教全店員工深蹲。難怪你端鍋越來越穩。'] },
  { id: 'mei', name: '美惠', job: '雙胞胎媽媽', type: 'nice', hello: '難得自己出門吃飯！',
    look: { skin: '#ffd2a8', shirt: '#ff9fb5', pants: '#f4efe6', hair: '#6b3f2a', style: 'bob', accent: '#ffc93d', blush: '#ff8f9a', extras: ['flower', 'dots'] },
    story: ['她把整鍋湯喝完才發現：原來熱的東西這麼好喝。', '雙胞胎第一次來店裡，一個愛玉米，一個只吃玉米的芯。', '孩子畫了你端鍋的樣子，鍋子比人還大，貼在她家冰箱上。'] },
  { id: 'k', name: '神秘饕客 K', job: '身分不明', type: 'normal', hello: '…照舊。',
    look: { skin: '#f2b98a', shirt: '#26283a', pants: '#1c1d28', hair: '#3a3a44', style: 'slick', longSleeve: true, accent: '#9a63e6', shades: true, extras: ['shades', 'scarf'] },
    story: ['他從不說話，只在餐巾紙上寫下「湯，八十七分」。', '第八次來，餐巾紙上寫著「店員，九十三分」。', '原來他是二十年前打造這鍋湯底的人。最後一張寫著：「交給你了。」'] },
];
