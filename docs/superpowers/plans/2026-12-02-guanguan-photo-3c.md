# 觀觀 3c 拍照辨籤 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在實體籤表單加入拍照辨識：照片縮圖去 EXIF 後送 Worker，Claude 照抄籤紙文字，前端確定性比對後預填表單，使用者確認才建立紀錄。

**Architecture:** Worker 新增 `mode:'slipPhoto'`（請求與回應都過 canonical 驗證，驗證區塊在前端測試檔、Worker 逐字複製）。前端新模組 `core/photo.js`（純函式比對＋canvas 縮圖）、`GG.ai.recognizeSlip`、`ui-photo.js` 掛進既有實體籤表單；紀錄 `slip.photo` 存辨識稿不存照片。

**Tech Stack:** 純前端 IIFE（`window.GG`），Cloudflare Worker（`ven-i/worker.js`），測試 `jte-testrun.py`＋headless chromium，Worker harness（node）。

## Global Constraints

全文見 `.superpowers/sdd/photo/constraints.md`（含參考值：照片尺寸、請求格式、辨識稿格式、比對門檻、異體字表、同意說明）。每個任務都受其約束。

---

### Task 1: canonical 驗證區塊（slipPhoto 請求與辨識稿）

**Files:**
- Modify: `guanguan/tests/ai.tests.js`（在既有「標準版」區塊內、`// ── 標準版結束 ──` 之前新增函式；區塊外新增測試）

**Interfaces:**
- Produces（Worker 逐字複製）：
  - `ggValidateSlipPhoto(p)` → 錯誤字串或 null：驗 `{mode:'slipPhoto', image:{mediaType, data}}`，只收這些鍵，格式照參考值。
  - `ggValidateOcr(o)` → 錯誤字串或 null：驗辨識稿，格式照參考值。
- 錯誤訊息用繁體中文短句（例：「照片格式不對。」「照片太大。」「辨識結果格式不對。」）。

- [ ] 寫測試：合格請求通過；竄改案例全擋（多鍵、少鍵、mediaType 不是 image/jpeg、base64 非法字元、長度非 4 倍數、超過 1,500,000 bytes、開頭不是 FF D8、空字串、mode 錯）。
- [ ] 寫測試：合格辨識稿（可讀、不可讀各一）通過；竄改全擋（多鍵、少鍵、型別錯、slipNumber 0／201／1.5、ganzhi 非法或陰陽不同性、lines 9 列、單列 41 字、只有空白、控制字元含 NEL 與 U+2028、readable:false 但 lines 非空、unclear 超量、traditionLabel 21 字、temple 31 字、deity 21 字）。
- [ ] 確認測試失敗 → 實作 → 全過 → commit `test(guanguan): 3c slipPhoto 請求與辨識稿標準版驗證`。

### Task 2: Worker `mode:'slipPhoto'`（worktree gg-worker4，新分支 `feat/guanguan-worker-photo` 從 origin/main）

**Files:**
- Modify: `ven-i/worker.js`、`ven-i/tests/guanguan-worker-harness.mjs`

**Interfaces:**
- Consumes：Task 1 的兩個函式（逐字複製進 Worker 的標準版區塊；harness §6 會兩邊比對）。
- Produces：`POST /guanguan {mode:'slipPhoto', image}` → 200 `{ ocr:<辨識稿>, model }`；400 驗證錯誤；502「這張照片沒辦法辨識，請補拍或手動填寫。」（模型輸出不是 JSON 或不過 `ggValidateOcr`）；其餘錯誤沿用 `ggCallModel`。

- [ ] `ggHandleMode` 的 VALIDATE 加 `slipPhoto: ggValidateSlipPhoto`。
- [ ] `ggCallModel` 允許 `o.user` 是陣列（content blocks），原本字串行為不變。slipPhoto 的 user content：`[{type:'image', source:{type:'base64', media_type:'image/jpeg', data}}, {type:'text', text:<指示>}]`。
- [ ] `GG_PHOTO_SYSTEM`：設計文件 §4 的守則逐條寫入（只照抄、□ 與 unclear、籤號干支只在明確看到時填、只照錄籤系名廟名神明名、不推測廟宇地點、不抄白話解說事項判語吉凶等第、非籤紙 readable:false、只輸出 JSON 物件、鍵名固定）。
- [ ] 解析：去掉前後空白與 ``` 圍欄後 `JSON.parse`；不過 `ggValidateOcr` → 502（log 只記長度，不記內容）。
- [ ] harness：請求竄改案例、回應解析（合格、帶圍欄、非 JSON、不過驗證）、守則字串斷言、標準版比對納入兩個新函式；舊案例全過。
- [ ] 跑 `GG_FRONT=E:/Vscode/jte-platform-2026-guanguan/guanguan node ven-i/tests/guanguan-worker-harness.mjs`，全過 → commit `feat(guanguan): Worker 新增拍照辨籤（mode:slipPhoto）`。不 push（指揮者負責 PR）。

### Task 3: `GG.photo` 比對與文案

**Files:**
- Create: `guanguan/core/photo.js`、`guanguan/tests/photo.tests.js`
- Modify: `guanguan/data/methods.js`（新增 `GG.PHOTO_TEXT`）、`guanguan/tests/core.test.html`、`guanguan/index.html`（載入 photo.js）

**Interfaces（Produces）:**
- `GG.photo.normalize(s)` → 去標點空白、套異體字表的字串。
- `GG.photo.similarity(a, b)` → 0..1（參考值公式）。
- `GG.photo.match(ocr)` → `{kind, slipId, candidates:[{slipId, score}], notes:string[]}`；kind 與判定照參考值；`slipId` 只在 consistent 時非 null；notes 文字取自 `GG.PHOTO_TEXT.notes`。
- `GG.photo.diffChars(ocrText, canonText)` → `[{ch, same:boolean}]`（以 LCS 對齊，標出辨識稿每個字是否與原文相同；給畫面並排用）。
- `GG.PHOTO_TEXT`：按鈕（拍照辨識、轉 90 度、送出辨識、重拍、取消）、狀態（處理中、辨識中）、五種結果說明、`fromPoem`（「由詩句比對推得」）、錯誤訊息（解碼失敗、太大、無法辨識、網路）、`unconfirmed`、`conflictFields`（列出矛盾點用的模板函式）。

- [ ] 測試先行：每種 kind 至少兩例（用資料檔真實詩句組 ocr）；異體字；分列不同；多標點；籤號 61；干支不合；只讀到籤號；traditionLabel 觀音靈籤；similarity 的 1、對稱、空字串；diffChars 基本案例。
- [ ] 實作 → 全過 → commit `feat(guanguan): 拍照辨籤的比對與文案（GG.photo）`。

### Task 4: 照片處理與 AI 呼叫

**Files:**
- Modify: `guanguan/core/photo.js`（`prepare`）、`guanguan/core/ai.js`（`recognizeSlip`）、`guanguan/data/config.js`（`aiSlipPhoto:false`、`aiSlipPhotoConsent`）、`guanguan/tests/photo.tests.js`、`guanguan/tests/ai.tests.js`

**Interfaces（Produces）:**
- `GG.photo.prepare(blob, rotation)` → `Promise<{ok:true, data:<base64>, width, height, bytes} | {ok:false, error}>`；參考值的尺寸、品質、上限；用 `createImageBitmap`，失敗時退回 `<img>`＋object URL（用完 revoke）。
- `GG.photo.hasExif(bytes:Uint8Array)` → boolean（找 APP1 `FF E1` 且其後為 `Exif\0\0`；測試用，也給 prepare 自檢）。
- `GG.photo.checkOcr(o)` → 錯誤字串或 null；規則與 canonical `ggValidateOcr` 相同（前端自己的一份，加測試以多組案例確認兩者結論一致）。
- `GG.ai.buildSlipPhotoRequest(prepared)` → `{mode:'slipPhoto', image:{mediaType:'image/jpeg', data}}`。
- `GG.ai.recognizeSlip(prepared, fetchImpl?, opts?)` → `Promise<{ok:true, ocr, model} | {ok:false, error}>`；`aiSlipPhoto !== true` 回 disabled；回應的 ocr 以 `GG.photo.checkOcr`（前端自己的防禦檢查，規則同 canonical）不過就回錯誤；錯誤訊息沿用 ai.js 既有 MSG／NEW_MODE_MSG 風格，新字串進 `GG.PHOTO_TEXT`。

- [ ] 測試：canvas 畫合成圖 → toBlob jpeg → 在 SOI 後插入一段 APP1 Exif 區段 → prepare → 輸出 JPEG、無 EXIF、長邊 ≤1600、90 度後寬高互換、小圖不放大、不是圖片回錯誤。
- [ ] 測試：buildSlipPhotoRequest 通過 `ggValidateSlipPhoto`；recognizeSlip 旗標關閉不送、假 fetch 成功、400、502、429、網路錯誤、回應 ocr 不合格。
- [ ] 實作 → 全過 → commit `feat(guanguan): 照片縮圖去 EXIF 與拍照辨識呼叫`。

### Task 5: 紀錄 `slip.photo`

**Files:**
- Modify: `guanguan/core/reading.js`（createQian 的 temple 分支接受 `q.photo`）、`guanguan/tests/reading.tests.js`、必要時 `store.tests.js`

**Interfaces:**
- `createQian({..., qian:{mode:'temple', ..., photo?:{recognizedAt, ocr, matchKind}}})`：photo 只在 temple 模式允許；`recognizedAt` 嚴格 ISO（沿用 checkTime 的格式檢查）；`ocr` 過 `GG.photo.checkOcr`；`matchKind` 五選一；通過後深拷貝存進 `slip.photo`。online 模式帶 photo 要丟錯。
- `GG.methods.aiFacts` 不得帶出 photo（加測試鎖住）。

- [ ] 測試先行 → 實作 → core、store 全過 → commit `feat(guanguan): 實體籤紀錄保存辨識稿（slip.photo）`。

### Task 6: 畫面

**Files:**
- Create: `guanguan/ui-photo.js`
- Modify: `guanguan/app.js`（`showTempleQian` 掛入）、`guanguan/index.html`（載入 ui-photo.js、`?v=3c1`）、`guanguan/style.css`（若需要）、`guanguan/tests/page.tests.js`（`VERSION='3c1'`、新頁面測試）

**Interfaces:**
- `GG.uiPhoto.mount(host, { onApply(result) })`：在 host 內畫出按鈕與流程；`aiSlipPhoto !== true` 時什麼都不畫。`result = { match, ocr, recognizedAt }`。
- `showTempleQian` 收到 `onApply`：
  - consistent：籤系選六十甲子、籤號填入、「是否與本工具版本一致」預設不選（讓使用者看並排後自己選）、廟名填 ocr.temple（若有且欄位空白）。
  - poemMatch：顯示候選按鈕（標 fromPoem），點了才填籤號。
  - conflict：列矛盾點，籤號不填。
  - other：籤系選其他，自貼原文填 ocr.lines 以換行串接，標未確認。
  - unreadable：顯示補拍說明。
  - 並排：有籤號或候選時，用 `diffChars` 顯示辨識稿與資料檔原文，不同的字加底色（class，不用 inline 顏色）。
  - 使用者按原本的確認建立紀錄時，若走過辨識，把 `photo:{recognizedAt, ocr, matchKind}` 帶進 createQian。
- 流程：按「拍照辨識」→ 顯示 `aiSlipPhotoConsent` → 出現 file input（`accept="image/*" capture="environment"`）→ 預覽＋轉 90 度 → 「送出辨識」→ 辨識中 → 結果。取消或重拍要 revoke 預覽 URL。

- [ ] 頁面測試（假 fetch）：旗標關閉沒有按鈕；同意說明先於 file input；五種結果的預填行為；辨識不自動建紀錄；確認後紀錄有 photo；localStorage 不含 base64；一問一席內的實體籤也能用。
- [ ] 375px 無水平捲動；截圖存 `.superpowers/sdd/photo/t6-*.png`。
- [ ] 全過 → commit `feat(guanguan): 實體籤表單加入拍照辨識畫面`。

### Task 7: 文件

**Files:**
- Modify: `guanguan/docs/requirements-checklist.md`（新增 3c 一節：Q1–Q11 狀態、指揮者決定、限制）、`guanguan/README.md`、設計文件狀態行。

- [ ] commit `docs(guanguan): 3c 檢查清單與 README`。

### 收尾（指揮者）

- Worker PR 合併部署 → 本機用合成直排籤紙圖做真模型驗收（不建立紀錄）→ `aiSlipPhoto:true`、測試改明確設定旗標 → 前端 PR 合併上線 → 確認線上版本。
