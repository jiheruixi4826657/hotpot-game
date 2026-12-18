/**
 * 分店設定。flavors：客人會指定的口味（color 標示色、ink 標示文字色、liquid 潑出去的顏色、puddle 地上的顏色、icon 圖示）。
 * 想改店名、口味、台詞，只改這個檔案。
 */
export const ORDER = { bonus: 3 }; // 送對口味的額外分數

export const BRANCHES = {
  hotpot: {
    name: '翻桌', tagline: '鍋物職人', kind: '火鍋店', about: '卡座、長排桌，走道最寬', accent: '#22356b', vessel: 'pot', unit: '鍋',
    swap: '換湯底', spill: '火鍋翻倒！', spills: '翻倒火鍋', ult: '全店火鍋齊發',
    flavors: {
      spicy: { name: '麻辣', color: '#d7261e', ink: '#ffffff', liquid: ['#e0341a', '#ff5a2a', '#b81f10', '#ff9a4a'], puddle: ['#d8391a', '#ff7a3d'], icon: 'chili' },
      kelp: { name: '昆布', color: '#0f7f74', ink: '#ffffff', liquid: ['#d9c27a', '#efe0a4', '#c3a95c', '#fff3c8'], puddle: ['#d4bb70', '#f0e2ac'], icon: 'kelp' },
      tomato: { name: '番茄', color: '#f08a12', ink: '#3b1512', liquid: ['#ff8a35', '#ffa95a', '#f0701e', '#ffc98a'], puddle: ['#f58a35', '#ffb87a'], icon: 'tomato' },
    },
    food: ['#a85a32', '#ffce3a', '#5fae3f', '#ffffff', '#ff8a5c'],
    gas: { name: '瓦斯沒了！', text: '跑到湯底台前的光圈換瓦斯，才能繼續上餐', block: '沒有瓦斯！先去光圈換瓦斯', done: '瓦斯換好了，繼續上餐！', late: '瓦斯行送來新瓦斯了' },
  },
  tea: {
    name: '行不行', tagline: '手搖茶室', kind: '飲料店', about: '圓桌、沙發區，中間有盆栽要繞', accent: '#17695f', vessel: 'cup', unit: '',
    swap: '換飲料', spill: '飲料翻倒！', spills: '翻倒飲料', ult: '全店手搖齊發',
    flavors: {
      black: { name: '紅茶', color: '#a8321c', ink: '#ffffff', liquid: ['#b5491d', '#d66a2c', '#8f3414', '#f0a060'], puddle: ['#b04a1e', '#d98246'], icon: 'cup' },
      boba: { name: '珍奶', color: '#f3d3a0', ink: '#3b1512', liquid: ['#d9b183', '#ecd0a8', '#c69a68', '#f7e6cc'], puddle: ['#d6ad7c', '#eed6b2'], icon: 'boba' },
      green: { name: '綠茶', color: '#2f8f46', ink: '#ffffff', liquid: ['#b9cf5a', '#d6e588', '#9db83e', '#eef6b8'], puddle: ['#b5cb5c', '#dbe99a'], icon: 'leaf' },
    },
    food: ['#2b1712', '#2b1712', '#e6f6ff', '#ffffff', '#ffe14a'],
    gas: { name: '封口機卡住了！', text: '跑到飲料台前的光圈修封口機，才能繼續送餐', block: '封口機卡住！先去光圈修好', done: '封口機修好了，繼續送餐！', late: '封口機自己好了' },
    lines: {
      normal: {
        wait: ['半糖少冰，謝謝', '我是幾號啊？', '可以多給一支吸管嗎？', '今天想加珍珠', '排隊排到忘記要喝什麼', '有沒有第二杯半價？'],
        serve: ['謝謝～先喝一口！', '冰得剛剛好', '珍珠好Q', '下午有救了'],
        hurry: ['我的飲料呢？', '還沒輪到我嗎？', '冰塊都要融了吧…'],
        turn: ['等到都不渴了！', '叫店長！我要客訴！', '一星！連冰塊都沒有！'],
        spill: ['好冰！！', '我的白襯衫！', '珍珠在我領子裡…', '我只是來買飲料的…'],
      },
      nasty: {
        wait: ['正常冰是有多正常？', '我要零卡但是要甜的', '珍珠幫我數一百顆', '隔壁都買一送一', '杯子可以裝兩杯的量嗎？', '我跟你們老闆很熟！', '太冰了！又太不冰了！'],
        serve: ['哼，勉強可以', '吸管怎麼是直的？', '就這樣？沒送小菜？', '我還是要給一星'],
        spill: ['冰冰冰冰冰！！', '我的假髮黏到珍珠了！', '我要客訴整條街！', '我、我錯了啦！'],
      },
      nice: {
        wait: ['你們慢慢搖，不急', '搖飲料手會不會痠？', '今天天氣好，生意也好耶', '我自己有帶環保杯', '你搖杯子好帥', '記得也喝點水喔'],
        serve: ['太好喝了，這給你！', '一口就回血了！', '不用找了～', '你值得加薪！'],
        hurry: ['那個…快好了嗎？', '有點渴了呢…', '是不是漏掉我了？'],
        turn: ['唉，小費收回來好了', '渴到笑不出來…', '我的耐心喝完了'],
        spill: ['沒關係…剛好很熱', '你手有沒有濕？', '嗚…我的珍珠', '可惜了這一杯'],
      },
    },
  },
};
export const flavorOf = id => { for (const b of Object.values(BRANCHES)) if (b.flavors[id]) return b.flavors[id]; return null; };
