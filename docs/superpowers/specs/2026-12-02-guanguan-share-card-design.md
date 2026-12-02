# 觀觀 分享圖卡 設計文件

- 日期：2026-12-02
- 狀態：設計定案，待實作
- 上位文件：`guanguan/guanguan-spec.html`；判讀頁兩區改版（分支 `feat/guanguan-two-zones`，白話解讀／警語與原文）
- 決定紀錄：使用者 2026-12-02 定案（見 §1）

## 0. 一句話

判讀頁與合參頁加「分享圖卡」：在使用者手機上用 Canvas 畫一張 1080×1350 的直式圖卡，放結果、白話重點與 AI 重點，叫出手機分享選單或下載。不上傳、不產生連結，問題預設不印。

## 1. 使用者決定

| # | 題目 | 決定 |
|---|---|---|
| S1 | 分享的形式 | 圖片卡（不做分享連結、不上傳雲端、不另存網頁檔） |
| S2 | 圖上印不印問題 | 分享前可選，預設不印 |
| S3 | 圖上放什麼 | 結果名稱（必有）＋白話重點＋AI「重點」那一段＋觀觀 logo 與網址；不放原文 |
| S4 | 哪些頁面 | 六爻、梅花、求籤、擲筊四種判讀頁，加上合參 |
| S5 | 尺寸 | 固定 4:5 直式，1080×1350 |
| S6 | 產圖方式 | 瀏覽器 Canvas 2D 自繪（不用外部函式庫） |

## 2. 範圍

| 項目 | 做 |
|---|---|
| 四種判讀頁「分享圖卡」按鈕、預覽、分享或下載 | 做 |
| 合參頁圖卡 | 做 |
| 問題顯示勾選（預設不勾） | 做 |
| 分享連結、雲端短網址、QR code | 不做 |
| 原文（籤詩、卦辭、爻辭）上圖 | 不做 |
| 自訂背景、多種版型 | 不做 |

## 3. 流程

1. 判讀頁（或合參頁）動作列加「分享圖卡」按鈕。
2. 按下開預覽區（頁內面板，不換頁）：
   - 勾選框「圖上顯示我的問題」，預設不勾。
   - 預覽圖（Canvas 縮小顯示，`<img>` 用 blob URL）。勾選變更就重畫。
   - 按鈕：「分享」與「下載圖片」，加「收起」。
3. 「分享」：`navigator.canShare({ files: [file] })` 為真時呼叫 `navigator.share({ files: [file] })`，叫出手機分享選單；不支援時這顆按鈕不出現，只留「下載圖片」。使用者取消分享選單不算錯誤，不顯示訊息。
4. 「下載圖片」：`<a download="guanguan-YYYYMMDD-HHmm.png">`，時間取起卦時間。
5. 圖完全在本機產生，不呼叫任何網路請求；PNG 由 Canvas 產生，不含 EXIF 或位置資訊。

## 4. 圖卡內容

### 4.1 共通版面（1080×1350）

由上到下，細線分段（宣紙底、墨字、松綠細線，見 `octenso/DESIGN-PRINCIPLES.md`，不用 emoji）：

| 區塊 | 內容 |
|---|---|
| 頁首 | 方法名稱（例「梅花易數」「關帝一百籤」）・起卦日期（YYYY/M/D） |
| 問題 | 勾選時：「問：……」，超過 2 行截斷加「…」；不勾：`GG.SHARE_TEXT.hiddenQuestion`「問了一件心事」 |
| 結果 | 依方法，見 §4.2 |
| 白話重點 | 依方法，見 §4.2 |
| AI 重點 | 最新一則 AI 解讀的【一句定錨】段落內文，上方小字標「AI 解讀」；最多 5 行，超過截斷加「…」。沒有 AI 解讀、或解讀裡找不到【一句定錨】時整塊不畫 |
| 頁尾 | logo（`guanguan/assets/icons/logo.webp`，同源）、「關關難過，觀觀陪我一起過」、網址 `flow222git.github.io/jte-platform-2026/guanguan/` |

### 4.2 各方法

| 方法 | 結果 | 白話重點 |
|---|---|---|
| 六爻 | 「本卦 之 之卦」（無動爻只寫本卦），畫本卦與之卦卦畫 | 現在的狀況／事情的走向（無動爻寫 `ZONE_TEXT.noChange`）；有白話錨點句時加一句 |
| 梅花 | 「本卦 之 變卦」，畫本卦與變卦卦畫 | 現在的狀況／事情的走向；體用白話（`MEIHUA_NOTES.plain.relations`，標「傳統看法」） |
| 求籤 | 「籤系 第 N 籤」，關帝加籤題 | 吉凶：籤紙有寫用籤紙所印；沒有則照判讀頁 `QIAN_TEXT.plain.gradeKey` 的寫法列各來源等第；自貼原文的籤標「未確認」 |
| 擲筊 | 結果名稱（聖筊／笑筊／陰筊）與筊面 | 傳統意義那一句 |
| 合參 | 「一問多法」，每個方法一行：方法名＋結果名稱 | 合參 AI 的【一句定錨】當 AI 重點；沒有合參 AI 時只列各方法結果 |

- 等第、籤題、卦名一律取紀錄快照與 canonical 資料，不自編、不換算。
- AI 段落照原文截取，不改寫；只取【一句定錨】，標明是 AI 解讀。

## 5. 架構（meta A）

| 檔案 | 職責 |
|---|---|
| `guanguan/data/methods.js` | 新增 `GG.SHARE_TEXT`：按鈕、勾選框、隱藏問題替代句、「AI 解讀」標籤、頁尾標語與網址、下載檔名前綴、錯誤句 |
| `guanguan/core/share.js`（新） | 純函式 `GG.share.cardData(record, { showQuestion })` → `{ method, date, question, title, hexes?, plainLines[], aiKey?, footer }`；`GG.share.sessionCardData(session, records, { showQuestion })` 給合參。負責選欄位、取【一句定錨】、決定問題顯示；不碰 DOM |
| `guanguan/ui-share.js`（新） | `GG.shareUI.draw(canvas, data)`：Canvas 2D 繪圖、中文逐字換行與行數截斷、卦畫；`GG.shareUI.open(box, data)`：預覽面板、分享或下載 |
| `guanguan/app.js` | 判讀頁與合參頁加按鈕、掛 `shareUI.open` |
| `guanguan/guanguan.css` | 預覽面板樣式 |

- 字型：用頁面既有字型堆疊（系統中文字型），畫之前等 `document.fonts.ready`；logo 用 `Image` 載入同源檔，載入失敗時頁尾只畫文字。
- 截斷：依 Canvas `measureText` 逐字量寬換行，超過行數上限在最後一行尾端補「…」。截斷邏輯放 `ui-share.js` 的可測小函式 `wrapLines(measure, text, width, maxLines)`，`measure` 由呼叫端傳入，測試可用假的量寬函式。
- 版本：`?v=`、`tests/page.tests.js` 的 `VERSION`、`GG.ICONS.v` 同步升版；`index.html` 加兩個新 script。

## 6. 錯誤處理

| 情況 | 處理 |
|---|---|
| 瀏覽器不支援 `canShare` 帶檔案 | 只顯示「下載圖片」 |
| 使用者在分享選單按取消（`AbortError`） | 不顯示訊息 |
| 其他分享錯誤 | 顯示 `SHARE_TEXT.shareFailed`，下載仍可用 |
| `canvas.toBlob` 失敗 | 顯示 `SHARE_TEXT.drawFailed`，不出預覽 |
| logo 載入失敗 | 頁尾只畫文字 |
| 舊紀錄缺欄位（無 AI、無快照） | 該塊不畫，不報錯 |

## 7. 誠實邊界

- 不上傳、不產生連結；問題預設不印，避免無意間把私事貼出去。
- AI 段落標「AI 解讀」並照錄，不改寫成像經文；等第照錄出處所列或籤紙所印。
- 觀觀不套用鏡子原則（玄學，可談吉凶），其他誠實邊界照守。

## 8. 測試

- core（`core.test.html`）：
  - `cardData` 四種方法各至少一例：標題、白話重點、無動爻六爻、關帝籤題、籤紙吉凶優先、自貼籤「未確認」。
  - `showQuestion` 預設 false 時 `question` 為替代句；true 時為原問題。
  - AI：取最新一則的【一句定錨】；沒有該小標時 `aiKey` 為空。
  - 合參 `sessionCardData`：各方法一行、合參 AI 重點。
  - `wrapLines`：假量寬下的換行與「…」截斷。
- page（`page.tests.js`）：四種判讀頁與合參頁有「分享圖卡」按鈕；開預覽後 canvas 為 1080×1350；勾選框預設不勾；不支援 `canShare` 時只有下載按鈕；產圖過程沒有網路請求（攔 `fetch` 計數為 0）。
- 手動：手機實機（iOS Safari、Android Chrome）分享到 LINE 與 IG 各一次；用假問題，不建立使用者紀錄，測試紀錄用完刪除。

## 9. 實作順序

1. `SHARE_TEXT` 與 `core/share.js`＋core 測試。
2. `ui-share.js` 繪圖與預覽面板。
3. 判讀頁與合參頁接按鈕＋page 測試＋升版。
4. 預覽、實機分享，合併上線。

## 10. 不在這一版

分享連結（網址帶內容或雲端短網址）、QR code、原文上圖、多種版型或尺寸、分享統計。
