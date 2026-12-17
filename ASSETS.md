# 素材對照表

所有路徑只寫在 `src/config/assets.js`。替換步驟：

1. 把檔案放到下表位置。
2. 在 `assets.js` 把該項的 `enabled` 改成 `true`。

檔案不存在或載入失敗時，會自動退回佔位素材，遊戲照常進行。

## 音效（`assets/audio/`）

| 名稱 | 檔案 | 播放時機 | 目前狀態 |
|---|---|---|---|
| spill | `spill/staff_spill.mp3` | 店員把湯潑出去 | **你的「員工潑火鍋音效」** |
| customerSplash | `customer/customer_splash.mp3` | 任何客人被潑到 | **你的「客人被潑到音效」** |
| nastyArrive | `customer/nasty_arrive.mp3` | 奧客入座（開場與遊戲中） | **你的「奧客出現時音效」** |
| ui | `ui/click.mp3` | 所有選單按鈕 | **你的「UI點擊音效」** |
| fightStart | `fight/start.mp3` | 對打「開打！」 | **你的「超級奧客 開打音效」** |
| punch | `fight/punch.mp3` | 正拳命中 | **你的「拳頭音效」** |
| kick | `fight/kick.mp3` | 掃堂腿 | **你的「掃堂腿音效」** |
| roll | `fight/roll.mp3` | 翻滾 | **你的「翻滾音效」** |
| dodge | `fight/dodge.mp3` | 對打時成功閃過攻擊（翻滾或跳躍） | **你的「閃避音效」** |
| music.boss | `music/boss.mp3` | 超級奧客登場到分出勝負，循環 | **你的「超級奧客遊戲音樂」** |
| serve | `serve/serve_success.mp3` | Good 上餐 | **你的「成功上餐音效」**，裁自原檔 69.2～70.5 秒 |
| perfect | `serve/serve_success.mp3` | Perfect 上餐 | 同上，共用同一段 |
| step | `serve/step.mp3` | 腳步 | 合成音效 |
| click | `serve/click.mp3` | 按鈕、滑軌 | 合成音效 |
| tip | `bonus/tip.mp3` | 好客人給小費 | 合成音效 |
| combo | `bonus/combo.mp3` | 連擊 3／5／10 | 合成音效 |
| customerNice | `customer/nice_happy.mp3` | 好客人開心 | 合成音效 |
| jump | `serve/jump.mp3` | 跳躍 | 合成音效 |
| slip | `serve/slip.mp3` | 踩到水漬 | 合成音效 |
| pay | `bonus/pay.mp3` | 領到工資 | 合成音效 |
| levelUp | `bonus/level_up.mp3` | 難度升階 | 合成音效 |
| upgrade | `bonus/upgrade.mp3` | 升級天賦 | 合成音效 |
| victory | `victory/victory.mp3` | 達到 200 分 | 合成音效 |

## 3D 模型（`assets/models/`，GLB／GLTF）

目前全部是程式產生的 3D 佔位模型。`height` 會自動縮放到指定高度；模型若不是面向 +Z，用 `rotationY` 轉正。

| 名稱 | 檔案 | 動畫名稱（可在 `clips` 改） |
|---|---|---|
| player | `player/player.glb` | Idle、Walk、Run、Serve、Spill、Victory |
| customer_normal | `customers/normal.glb` | Sit、Eat、Happy、Shock、Rage |
| customer_nasty | `customers/nasty.glb` | 同上 |
| customer_nice | `customers/nice.glb` | 同上 |
| table | `restaurant/table.glb` | 無 |
| chair | `restaurant/chair.glb` | 無（用於左側長排桌） |
| hotpot | `hotpot/hotpot.glb` | 無 |
| tray | `hotpot/tray.glb` | 無 |

玩家模型的托盤位置以身高 1.7 公尺的佔位骨架為準，比例差異大的模型可能需要調整 `height`。

## 圖片

| 名稱 | 檔案 | 用途 |
|---|---|---|
| photo1～photo6 | `images/photo1.jpg` … `photo6.jpg` | 牆上掛畫，建議 2:3 直式 |
| floor | `textures/floor.jpg` | 地板（可無縫重複） |
| wall | `textures/wall.jpg` | 牆面 |

## 室內照片如何使用

17 張照片用來參考格局、比例與配色，照片本身沒有放進遊戲。店名目前是虛構的「翻桌 鍋物職人」，可在 `src/config/game.js` 的 `shop` 修改。
