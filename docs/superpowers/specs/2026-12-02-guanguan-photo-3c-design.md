# 觀觀 子專案三 3c：拍照辨籤 設計文件

- 日期：2026-12-02
- 狀態：已實作（分支 guanguan-photo），待真模型驗收後上線
- 上位文件：`guanguan/guanguan-spec.html` 第 07 章「籤詩拍照、搜尋與解籤」；3b 設計 `2026-12-02-guanguan-qian-3b-design.md`
- 分支：`guanguan-photo`（從 main 5837956 切出，3b 已上線 v=3b2）
- 決定紀錄：Q1–Q11 使用者於 2026-12-02 全部照建議

## 0. 一句話

在 3b 的實體籤表單加一個「拍照辨識」：拍下廟裡抽到的籤紙，由 AI 照抄籤紙上的字，前端跟資料檔比對後預填表單，使用者確認了才建立紀錄。照片不保存。

## 1. 範圍（Q1）

| 項目 | 3c |
|---|---|
| 拍照或選照片、旋轉、縮圖去 EXIF | 做 |
| Worker `mode:'slipPhoto'`：AI 照抄籤紙文字 | 做 |
| 前端確定性比對（籤號、干支、詩句）與預填 | 做 |
| 非六十甲子籤：辨識稿填入自貼原文、標未確認 | 做 |
| 紀錄保存辨識稿（不存照片） | 做 |
| 觀音籤、關帝籤、64 首版本等多籤系 | 不做，另立 3d |
| 裁切、保存照片、一次多張、從畫面推測廟宇或地點 | 不做 |

## 2. 流程

1. 實體籤表單最上方有「拍照辨識」按鈕（Q8）。單一卜卦與一問一席的實體籤共用這個表單。
2. 按下先顯示專用同意說明（Q7）；同意後才出現選照片的控制項（`<input type="file" accept="image/*" capture="environment">`）。
3. 選好照片後顯示預覽，可「轉 90 度」（Q4）。這時照片還沒送出。
4. 按「送出辨識」：前端縮圖、重新編碼，送到 Worker。
5. Worker 回傳辨識稿；前端做比對（§5），把結果預填進表單，並排顯示辨識稿與資料檔原文、標出逐字差異（Q5）。
6. 使用者修改後按原本的確認按鈕，才建立紀錄。辨識不會自動建立紀錄。
7. 辨識失敗、讀不到字或信心不足：清楚說明，請使用者補拍或手動填寫；不猜籤號。

## 3. 照片處理（Q3、Q4）

- 新模組 `guanguan/core/photo.js`，`GG.photo.prepare(file, rotation)` → `Promise<{ok, data, width, height, bytes} | {ok:false, error}>`。
  - 用 `createImageBitmap`（或 `<img>` 退路）讀入，canvas 縮到長邊最多 1600px（小於就不放大），依 `rotation`（0／90／180／270）旋轉，`toBlob('image/jpeg', 0.85)` 重新編碼。重新編碼會丟掉 EXIF（含 GPS）。
  - 編碼後超過 1.5MB 就把品質降到 0.7 再試一次；仍超過就回錯誤，請使用者換一張。
  - 只接受瀏覽器能解碼的圖片；解碼失敗回錯誤。
- 照片只在記憶體裡：不寫 localStorage、IndexedDB 或任何快取；離開畫面就丟掉預覽的 object URL（`URL.revokeObjectURL`）。

## 4. Worker：`mode:'slipPhoto'`（Q2、Q6、Q9、Q10）

- 走既有 `/guanguan` 路由與 `ggRateLimit` 每日用量限制；模型與 3b 相同。
- 請求：`{ mode:'slipPhoto', image: { mediaType:'image/jpeg', data:<base64> } }`。不送問題、不送任何紀錄內容。
  - 驗證：只收這兩個鍵；`mediaType` 必須是 `image/jpeg`；base64 字元集正確、解碼後不超過 1.5MB、開頭是 JPEG 檔頭（FF D8）。
- 提示詞要點（系統提示 `GG_PHOTO_SYSTEM`）：
  - 你的工作只有照抄籤紙上印的或寫的字。不解籤、不判吉凶、不補字、不依記憶改字。
  - 看不清的字用「□」代替，並在 `unclear` 說明是哪裡。
  - 籤號、干支只在籤紙上明確看到時填，否則填 null。不要從詩句推籤號。
  - 籤系名、廟名、神明名只照錄籤紙上的字；不從畫面推測廟宇或地點。
  - 只抄詩句與標頭欄位（籤號、干支、籤系名、廟名、神明名）；籤紙上的白話解說、事項判語、吉凶等第不抄（與 3b 只收詩句的邊界一致）。
  - 畫面不是籤紙、或幾乎讀不到字：`readable:false`。
  - 只輸出指定格式的 JSON。
- 回應（Worker 驗證後才轉給前端）：

```
{
  readable: boolean,
  slipNumber: integer 1–200 | null,   // 籤紙上明確印的籤號
  ganzhi: string(2) | null,           // 籤紙上明確印的干支
  lines: string[0..8],                // 每句一列，每列 1–40 字
  traditionLabel: string(≤20) | null, // 例：「六十甲子籤」「觀音靈籤」
  temple: string(≤30) | null,         // 籤紙上印的廟名
  deity: string(≤20) | null,          // 籤紙上印的神明名
  unclear: string[0..8]               // 每則 ≤40 字
}
```

  - 所有字串拒收控制字元（與 3b 標準版同一組，含 NEL、U+2028／2029）。`readable:false` 時 `lines` 必須是空陣列。
  - 模型輸出不是合格 JSON 或不符格式：回 502 與固定錯誤訊息，不把原文轉給前端。
- 驗證函式採 3b 的「標準版」做法：前端測試檔放一份 canonical 驗證區塊，Worker 逐字複製，harness 兩邊比對。

## 5. 前端比對（Q5、Q6、Q10）

`GG.photo.match(ocr)` 是純函式，回傳：

```
{
  kind: 'consistent' | 'conflict' | 'poemMatch' | 'other' | 'unreadable',
  slipId: integer | null,        // 只有 consistent 時預填；poemMatch 時是候選，要使用者點選才採用
  candidates: [{ slipId, score }],  // poemMatch 時最多 3 個
  notes: string[]                // 給畫面的說明，文字來自資料檔
}
```

- 籤系判斷：`traditionLabel` 含「六十甲子」或「甲子」，或讀到的干支與籤號一致，視為六十甲子籤；明確寫著其他籤系名稱（例如觀音、關帝、雷雨師、六十四）→ `other`。都沒有線索時，用詩句比對決定。
- 詩句相似度：去掉標點空白、套用異體字表後，把各列串成整首，與資料檔整首比對，算正規化 Levenshtein（1 − 距離 ÷ 較長者字數）。用整首而不逐句，是因為辨識稿的分列可能跟資料檔不同。異體字只做一張小對照表（例如「台／臺」「为／為」這類常見字），不做大型異體字庫。
- 判定：
  - **consistent**：讀到籤號 1–60，干支等於公式算出的干支（或沒讀到干支），且詩句相似度 ≥ 0.8（或沒讀到詩句）。
  - **conflict**：籤號、干支、詩句三者任兩項互相矛盾。籤號欄留空，畫面列出矛盾點，使用者自己填。
  - **poemMatch**：沒讀到籤號，詩句與某一首相似度 ≥ 0.8；列出最多 3 個候選，標「由詩句比對推得」，使用者點選才採用。
  - **other**：判定為其他籤系，或讀到的籤號大於 60，或詩句與 60 首都不相符（最高分 < 0.5）。辨識稿詩句填入「自貼原文」，籤系選「其他」，標「未確認」。
  - **unreadable**：`readable:false` 或沒有詩句也沒有籤號。請使用者補拍或手動填寫。
  - 介於 0.5 與 0.8 之間且沒有籤號：當 `conflict` 處理（不預填籤號），列出最接近的候選供參考。
- 並排比對：辨識稿與資料檔原文逐句並排，不同的字加底色標示；這只是幫使用者檢查，不自動改字。

## 6. 紀錄（Q3）

- 實體籤紀錄的 `slip` 多一個選填欄位：

```
photo: {
  recognizedAt: ISO 時間,
  ocr: { readable, slipNumber, ganzhi, lines, traditionLabel, temple, deity, unclear },
  matchKind: 'consistent' | 'conflict' | 'poemMatch' | 'other' | 'unreadable'
}
```

- 只有使用者走過拍照辨識、並按確認建立紀錄時才寫入。照片本身不存。
- 辨識稿與確認後文字（canonical 快照或 userText）的差異，可隨時由兩者算出，不另存。
- `photo` 不送給 AI 解籤或合參（AI 只收確認後的文字，與 3b 相同）。
- 既有紀錄格式不變；匯出照樣保留 `photo`。`reading.createQian` 對 `photo` 做形狀檢查，格式不對就丟錯。

## 7. 開關與文案（Q7、meta A）

- `GG.CONFIG.aiSlipPhoto`：預設 false。Worker PR 合併部署、真模型驗收通過後才改 true。
- `GG.CONFIG.aiSlipPhotoConsent`：「按下『送出辨識』後，這張照片會經 Cloudflare 送到 Anthropic 的 Claude 辨識籤紙上的字。照片在送出前已縮小並移除拍攝資訊（含位置），本工具不保存照片；照片中若有人臉或其他個人資料，請先避開再拍。」
- 其餘畫面文字（按鈕、狀態、四種比對結果的說明、錯誤訊息）放進 `guanguan/data/methods.js` 的新物件 `GG.PHOTO_TEXT`，頁面不散寫。
- 開關關閉時，「拍照辨識」按鈕不出現。

## 8. 錯誤處理

| 情況 | 處理 |
|---|---|
| 照片解碼失敗、太大 | 前端直接說明，不送出 |
| 網路失敗、逾時、429 用量上限 | 網路失敗與 429 用拍照辨識自己的說法（`GG.PHOTO_TEXT.errors`），逾時沿用 3b；表單內容不清空 |
| Worker 400／502 | 「這張照片沒辦法辨識，請補拍或手動填寫」 |
| `unreadable` | 同上，並提示對焦、避開反光 |
| `conflict` | 列出矛盾點，籤號欄留空 |

辨識失敗不影響手動填寫；表單其他欄位保持原樣。

## 9. 測試（Q11）

- 前端單元測試（core.test.html）：
  - `photo.match`：五種結果各至少兩例；空值、籤號超出 60、干支與籤號不一致、異體字、詩句缺一句、多出標點。
  - 相似度函式：完全相同為 1、完全不同接近 0、對稱性。
  - `photo.prepare`：用程式畫出的合成圖（含 EXIF 的 JPEG 以 base64 內嵌於測試檔），確認輸出是 JPEG、長邊 ≤ 1600、旋轉後寬高互換、輸出不含 EXIF（APP1 區段）。
  - canonical 驗證區塊：合格回應通過；各種竄改（多鍵、型別錯、控制字元、`readable:false` 卻有詩句、過長）都被擋。
  - `reading.createQian` 的 `photo` 形狀檢查。
- 頁面測試（page.tests.js）：用假的 fetch 走完五種結果；確認辨識不會自動建立紀錄、照片不進 localStorage、開關關閉時沒有按鈕、同意說明出現在選照片之前。
- Worker harness：slipPhoto 請求驗證、回應驗證與竄改案例、提示詞守則斷言、標準版逐字比對。
- 真模型驗收：本機以合成的直排籤紙圖（含旋轉、輕微模糊）測試；使用者若提供真籤照片一併測，照片只在本機使用，不進 repo。只有合成圖時在驗收紀錄註明限制。

## 10. 實作順序

1. Worker PR（`ven-i/worker.js` 與 harness）先做、先合併部署。
2. 前端：`photo.js` 與比對 → 紀錄欄位 → 畫面 → 文案與開關 → 測試。
3. 真模型驗收通過後開 `aiSlipPhoto`，版本號 `v=3c1` 起跳。

## 11. 不在 3c

多籤系（3d）；裁切；保存照片（本機或雲端）；一次多張；從畫面推測廟宇、地點或神明；抄錄籤紙上的白話解說、事項判語、吉凶等第；AI 直接從記憶回答「這是第幾籤」。
