# 觀觀 3d 多籤系與吉凶 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 籤模組改為資料驅動多籤系並收關帝一百籤；籤紙吉凶與事項判語照抄入紀錄；拍照辨識兩套籤系；AI 可談吉凶；拿掉「不是預言」類免責句。

**Architecture:** `GG.QIAN.traditions` 加 `guandi100`，`GG.qian` 依 traditionId 取首數與欄位；紀錄 `slip.paper` 存籤紙等第與判語。canonical 驗證區塊（`guanguan/tests/ai.tests.js`）擴充 qian facts 選填鍵、ocr 12 鍵、bidi 拒收，Worker 逐字複製並改守則；`ocrSchema:2` 讓 Worker 先部署不影響線上 3c。

**Tech Stack:** 純前端 IIFE（`window.GG`），Cloudflare Worker（`ven-i/worker.js`），`jte-testrun.py`＋headless chromium，Worker harness（node）。

## Global Constraints

全文見 `.superpowers/sdd/multi/constraints.md`（含參考值）。每個任務都受其約束。

---

### Task 1: canonical 驗證區塊擴充

**Files:** Modify `guanguan/tests/ai.tests.js`（標準版區塊與 3c slipPhoto 區塊）、`guanguan/core/photo.js`（`checkOcr` 若有獨立控制字元集合須同步）、`guanguan/core/ai.js`（送出端控制字元集合同步）。

**Interfaces（Produces，Worker 逐字複製）:**
- `ggValidateQianFacts(f)`：既有 12 鍵必填照舊；接受參考值的 5 個選填鍵；slipId 範圍與 canonical 規則依 tradition。
- `ggValidateSlipPhoto(p)`：接受選填 `ocrSchema`（只能是整數 2）。
- `ggValidateOcr(o, schema)`：`schema===2` 驗 12 鍵；省略時驗原 8 鍵。
- 全部控制字元集合改為參考值。

- [ ] 寫失敗測試：guandi100 canonical facts 通過（palace、title、grades、ganzhi null）；guandi100 slipId 100 通過、101 擋；60jiazi slipId 61 擋；guandi100 帶 ganzhi 擋；60jiazi 缺 ganzhi 擋；paperGrade 9 字擋；paperMatters 16 則擋；舊 12 鍵請求仍過；每個字串欄位含 U+202E、U+2066 被擋。
- [ ] 寫失敗測試：ocr 12 鍵合格（可讀、不可讀）；竄改（grade 9 字、matters 16 則、palace「甲子」或「AB」、slipTitle 21 字、readable:false 有 matters、schema 2 少鍵、schema 省略卻帶新鍵）；slipPhoto 帶 `ocrSchema:2` 過、`ocrSchema:3` 擋。
- [ ] 實作 → core 全過 → commit `test(guanguan): 3d 標準版驗證：多籤系 facts、ocr 12 鍵、bidi`。

### Task 2: Worker（worktree gg-worker4，新分支 `feat/guanguan-worker-3d` 從 origin/main）

**Files:** `ven-i/worker.js`、`ven-i/tests/guanguan-worker-harness.mjs`

- [ ] 標準版區塊整段換成 Task 1 版本（逐字）。
- [ ] slipPhoto：`ocrSchema===2` 時回 12 鍵；省略時以 12 鍵驗證後只回原 8 鍵（模型一律被要求輸出 12 鍵）。
- [ ] `GG_PHOTO_SYSTEM`：改為也照抄吉凶等第（grade）、事項判語（matters，每項一則，例「求財：秋冬可得」）、宮位（palace）、籤題（slipTitle）；仍不抄白話解說；不從詩句推籤號；不推測廟宇地點；輸出 12 鍵 JSON。
- [ ] 守則（設計文件 §8）：`GG_SYSTEM`、`GG_SYN_SYSTEM` 刪「未來一律描述為傳統框架中的可能性…不是必然結果」改「可依傳統框架直接說吉凶與趨勢；不給機率數字」；`GG_SUGGEST_SYSTEM_NEW`、`GG_SYN_SYSTEM_NEW` 刪不判／不提吉凶等第條；`GG_QIAN_SYSTEM` 刪不判吉凶等第，改「可依詩意、籤紙等第與事項判語、所問之事談吉凶；等第與判語只引用使用者提供的，不自行加等第」，並說明 facts 的 palace、title、grades（各來源等第，標出處）、paperGrade、paperMatters。保留「不是神明…不得宣稱代表神明或天意」。
- [ ] qian／synthesis 的 user 訊息組裝帶入新選填欄位（有才帶）。
- [ ] harness：新竄改案例、ocrSchema 兩種回應、守則斷言（不含「不判吉凶等第」「不是必然結果」；含「不是神明」）、標準版比對；舊案例全過。
- [ ] 全過 → commit `feat(guanguan): Worker 3d 多籤系、籤紙吉凶、拍照 12 鍵與守則`。不 push。

### Task 3: 關帝一百籤資料（1–50）／Task 4（51–100）

**Files:** Create `guanguan/data/qian-guandi100.js`（Task 3 建檔、Task 4 補完）；Modify `guanguan/data/sources.js`、`guanguan/docs/qian-verification.md`（新增關帝一節）。

- [ ] 來源：底本 `https://qiangua.temple01.com/qianshi.php?t=fs100`（逐籤頁）；對校 `https://temple-in-taiwan.com/guansheng-100`（逐段核對內容，不信小標題）、`https://goodfate.tw/oracle/poems/guandi-100` 個別頁。逐頁讀，不批次下載。
- [ ] 每首照參考值欄位；`grades` 逐站照錄；status 規則同 3b（四句逐字一致＝verified；異文＝disputed 列 variants；只有底本＝pending）。不確定就 pending，不猜字。第 50 籤第二句須找第三來源（可用任一公開逐籤頁），找不到標 disputed 並說明。
- [ ] sources.js 每站 `{id,title,edition,locator,retrieved:'2026-12-0X',excerpt,rights}`（rights：「籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取」）。
- [ ] 檔頭註解說明欄位、status、等第逐站照錄；不在資料檔編等第。
- [ ] commit `feat(guanguan): 關帝一百籤資料 1–50（三站對校）`／`51–100`。

### Task 5: 多籤系核心與紀錄

**Files:** `guanguan/core/qian.js`、`guanguan/core/reading.js`、`guanguan/data/qian-60jiazi.js`（檔頭註解）、`guanguan/index.html`（載入 qian-guandi100.js）、測試。

**Interfaces（Produces）:**
- `GG.qian.traditions()` → `[{ id, versionId, name, count }]`（順序：60jiazi、guandi100）。
- `GG.qian.find(traditionId, versionId, slipId)` 照舊；`GG.qian.drawNumber(traditionId)` → 1..count。
- `GG.qian.snapshot(traditionId, versionId, slipId)` → 依籤系欄位（60jiazi：ganzhi、wuxingNote…；guandi100：palace、title、grades…）。
- `reading.createQian`：`qian.tradition` 可為 `'60jiazi'|'guandi100'|null`；實體籤接受 `paper:{grade, matters}`（照參考值，兩者皆空不寫）；線上求籤帶 paper 丟錯。
- `GG.ai` 組 qian facts 時帶選填鍵（guandi100 的 palace、title、grades；有 paper 時 paperGrade、paperMatters）。
- [ ] 測試：舊 60jiazi 紀錄讀取與匯出不變；guandi100 線上與實體建立；paper 驗證；facts 組裝過 Task 1 的 `ggValidateQianFacts`。
- [ ] commit `feat(guanguan): 多籤系核心與籤紙吉凶紀錄`。

### Task 6: 畫面

**Files:** `guanguan/app.js`、`guanguan/ui-qian.js`（若籤畫面在此）、`guanguan/data/methods.js`、`guanguan/guanguan.css`、`guanguan/tests/page.tests.js`。

- [ ] 方法清單「求籤」（id 保留 `qian`，名稱改「求籤」，說明提兩套籤系）；起卦方式區加籤系單選（六十甲子籤／關帝一百籤），預設六十甲子。
- [ ] 線上求籤依籤系抽號、聖筊揭詩；判讀頁依籤系顯示（60jiazi：干支、五行方位、典故；guandi100：宮位、籤題、各來源等第「temple01：大吉；流年知否：上上」附出處名）。
- [ ] 實體籤：籤系選單加關帝一百籤，籤號範圍隨籤系；新增「籤紙上的吉凶」（單行）與「事項判語」（多行，一行一則）兩欄，說明「照你手上的籤紙寫，沒有就留空」；判讀頁顯示。
- [ ] 一問一席：籤可選籤系；合參送新欄位。
- [ ] 文案全進資料檔；頁面測試涵蓋以上；`?v=3d1`。
- [ ] commit `feat(guanguan): 求籤多籤系畫面與籤紙吉凶欄`。

### Task 7: 拍照辨識兩套籤系

**Files:** `guanguan/core/photo.js`、`guanguan/core/ai.js`（請求帶 `ocrSchema:2`）、`guanguan/app.js`（applyPhoto）、`guanguan/data/methods.js`（PHOTO_TEXT）、測試。

- [ ] `match` 依參考值「拍照比對」：回傳加 `tradition`，candidates 帶 tradition；notes 只講實際核對到的欄位。
- [ ] 預填：籤系、籤號、grade、matters（進 Task 6 兩欄）；slip.photo.ocr 存 12 鍵。
- [ ] 測試：關帝各結果兩例以上、61–100 無線索 conflict、宮位不合、兩套詩句候選、label「關帝一百籤」不判 other、舊 8 鍵 ocr 仍可讀（相容舊紀錄 slip.photo）。
- [ ] commit `feat(guanguan): 拍照辨識支援關帝一百籤與籤紙吉凶`。

### Task 8: 文案與文件

- [ ] 設計文件 §8 表格逐句改；`core/methods.js` 註解；頁面測試斷言畫面不含「不是預言」「不是必然結果」「不附白話解說與吉凶等第」。
- [ ] `guanguan/docs/requirements-checklist.md` 新增 3d 一節（D1–D7、限制：觀音後補）並更正 C3、G1、G2；README；設計文件狀態行。
- [ ] commit `docs(guanguan): 3d 文案與檢查清單`。

### 收尾（指揮者）

Worker PR 合併部署 → 前端終審 → 真模型驗收（合成關帝籤紙圖、AI 解籤關帝與附判語六十甲子各一，不建立使用者紀錄）→ PR 合併上線 → 確認線上 v=3d1。
