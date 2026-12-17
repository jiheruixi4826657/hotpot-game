# 火鍋店員工紓壓大作戰

純 3D 瀏覽器遊戲（Three.js r187／WebGL）。扮演火鍋店員，端鍋上桌；遇到奧客，手滑也沒關係。

線上玩：https://jiheruixi4826657.github.io/hotpot-game/ （電腦、手機都可以）

## 啟動

| 方式 | 做法 | 適合 |
|---|---|---|
| 直接玩 | 雙擊 `play.html` | 只想玩，不必安裝任何東西 |
| 開發／換素材 | 雙擊 `start.bat`（需要 Node.js 或 Python），或執行 `node serve.mjs --open` | 修改程式、替換模型與照片 |

`index.html` 使用 ES Modules，不能直接雙擊，必須經由上面的本機伺服器開啟。
電腦建議使用 Windows 版 Chrome 或 Edge，並開啟瀏覽器的硬體加速。

要放到自己的網站，只需上傳 `play.html` 一個檔案（可改名為 `index.html`）。

## 操作

| 按鍵 | 動作 |
|---|---|
| W A S D | 移動（以鏡頭方向為準） |
| Shift | 奔跑 |
| 滑鼠 | 轉視角 |
| 左鍵 | 靠近客人桌時上餐；滑軌出現後再按一次判定 |
| Esc | 暫停：陰影品質、靈敏度、音量、FPS 顯示 |

手機與平板：左半邊拖曳走路（推到底是奔跑）、右半邊滑動轉視角、按「上餐」或輕點畫面上餐，右上角暫停。直拿、橫拿都可以。

瀏覽器不允許鎖定滑鼠時，會改成移動滑鼠轉視角，游標靠近左右邊緣會持續轉動。

## 計分（200 分下班）

| 客人 | 頭上圖示 | 正常上餐 | 翻倒 |
|---|---|---|---|
| 一般客人 | 飯碗 | +2 | −1 |
| 奧客 | 紅色怒氣符號 | +2 | +10 |
| 好客人 | 愛心 | +2，另加小費 +10 | −1 |

## 想調整什麼，改哪裡

| 想調整 | 檔案 |
|---|---|
| 分數、客人機率、滑軌速度、移動速度、稱號、店名、粒子數量 | `src/config/game.js` |
| 模型、照片、音效路徑 | `src/config/assets.js`（說明見 `ASSETS.md`） |
| 客人台詞 | `src/config/dialogues.js` |
| 餐廳格局 | `src/world/Restaurant.js` |
| 人物外觀 | `src/characters/looks.js` |

改完後若要更新 `play.html`：`npm i -D esbuild`，再執行 `node build.mjs`（已啟用的素材會一起嵌入）。

## 程式結構

```
src/
  main.js              啟動與設定選單
  config/              平衡參數、素材路徑、台詞
  core/                輸入、攝影機、碰撞、素材載入、音效
  world/               餐廳、火鍋、貼圖、圖示
  characters/          骨架人物、玩家、客人
  game/                主流程、餐桌、滑軌、計分、特效
  ui/                  HTML 介面
vendor/three/          Three.js（已內附，不需連網）
fonts/                 字型子集（Huninn、Noto Sans TC，皆為 OFL 授權）
```

網址加上 `?debug` 後，可在主控台用 `__game` 查看遊戲狀態。

字型只包含遊戲目前用到的字；新增台詞若有缺字，會自動用微軟正黑體顯示。
