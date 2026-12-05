# 觀觀 2b 六爻「你和這件事」（用神標示）實作計畫

> **For agentic workers:** 一次做一個 Task，照 Task 內的介面與驗收做；跨 Task 的名稱以本檔為準。

**Goal:** 使用者選「這一卦問的是誰、問哪一面」後，在六爻判讀頁標出世爻（你）與用神（對方或這件事）及兩者生剋，規則全部有出處與狀態。

**Architecture:** 規則與文案進 canonical 資料檔 `GG.YONGSHEN`；確定性純函式 `GG.yongshen.resolve` 由納甲盤與使用者選擇算出結果；結果快照存在紀錄上；判讀頁兩區各加一個區塊；圖說多一個標記。

**Tech Stack:** 純瀏覽器 JS（IIFE 掛 `window.GG`），無建置；測試為 `guanguan/tests/core.test.html`、`store.test.html`。

設計文件：`docs/superpowers/specs/2026-12-05-guanguan-yongshen-2b-design.md`（規則表 §4、畫面 §3 §7）。研究報告：`guanguan/docs/2026-12-05-yongshen-research.md`。

## Global Constraints

- 不得捏造引文、出處、等第。資料檔裡每一條 `quotes[].text` 與 `others[].text` 內的引號原文，必須逐字出現在 `guanguan/docs/2026-12-05-yongshen-research.md`（含簡體字與標點，不改字）。報告裡沒有的話就不放引文，只放白話規則句。
- 現代名家（邵偉華、王虎應、李洪成、朱辰彬）的名字不得出現在產品檔案。
- 所有規則 `status: 'pending'`。`standing` 只能是 `consensus`／`disputed`／`extension`。
- 判讀頁白話解讀區（`#zone-plain`）不得出現「用神」兩字；專有名詞只在 `#zone-orig`。
- 文案一律放 `GG.YONGSHEN`（meta A），`app.js` 不散寫中文句子（既有慣例的極短標籤除外）。
- 不做：旺衰、旬空、月破、應期、依類別的吉凶判語、「再問一次」按鈕、元神忌神、第三者（設計 §12）。
- 不改 `ven-i/`（Worker）任何檔案；AI 請求內容不變。
- 使用者文字一律 `esc()`；不用 emoji；視覺照 `octenso/DESIGN-PRINCIPLES.md`（宣紙、墨、松綠、細線）。
- 檔案行尾：照該檔現況（多為 CRLF），不要整檔改行尾。
- 測試指令（plain `python` 是空殼，不能用）：
  `PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "C:/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe" jte-testrun.py guanguan/tests/core.test.html`（結尾 `DONE pass=X fail=0`），`store.test.html` 同。語法檢查：`"/c/Program Files/nodejs/node" --check <file>`。
- 版本號三處同步：`guanguan/index.html` 的 `?v=`、`guanguan/tests/page.tests.js` 的 `VERSION`、`guanguan/data/config.js` 的 `GG.ICONS.v`。只有 Task 3 改版本號（3d19 → 3d20）。
- Commit 訊息結尾：`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。不要 push、不要開 PR、不要切分支。絕不 `git add` `octenso/MEMORY-SNAPSHOT.md`、`octenso/_dev-preview.html`、`.claude/`。

---

### Task 1：規則資料、取用神引擎、紀錄

**Files:**
- Create: `guanguan/data/yongshen.js`、`guanguan/core/yongshen.js`、`guanguan/tests/yongshen.tests.js`
- Modify: `guanguan/data/sources.js`（新增來源）、`guanguan/core/reading.js`（create 收選擇）、`guanguan/core/store.js`（補標）、`guanguan/index.html` 與 `guanguan/tests/core.test.html`、`guanguan/tests/store.test.html`（載入新檔；`data/yongshen.js` 放在 `data/methods.js` 之後，`core/yongshen.js` 放在 `core/najia.js` 之後、`core/reading.js` 之前）、`guanguan/tests/reading.tests.js`、`guanguan/tests/store.tests.js`

**Interfaces (Produces):**

選擇的形狀 `choice`：

```
{ who: 'self',  topic: 'love'|'job'|'exam'|'money'|'health', detail?: ... }
   love → detail 'm'|'f'|'x'；job → 'position'|'income'；exam → 'score'|'rank'；money、health 無 detail
{ who: 'other', topic: 'elder'|'peer'|'friend'|'junior'|'pet'|'spouse'|'outsider', detail?: 'm'|'f'|'x'（只有 spouse） }
{ who: 'party' }
```

`GG.YONGSHEN`（凍結）：

```
{
  version: 'yongshen-v1',
  options: {                       // 問事頁與補標共用的選項樹，label 為白話
    who:    [{ id:'none', label }, { id:'self', label }, { id:'other', label }, { id:'party', label }],
    self:   [{ id:'love', label, detail:'pair' }, { id:'job', label, detail:'job' }, { id:'exam', label, detail:'exam' }, { id:'money', label }, { id:'health', label }],
    other:  [{ id:'elder', label }, { id:'peer', label }, { id:'friend', label }, { id:'junior', label }, { id:'pet', label }, { id:'spouse', label, detail:'pair' }, { id:'outsider', label }],
    detail: { pair: [{ id:'m', label }, { id:'f', label }, { id:'x', label }], job: [{ id:'position', label }, { id:'income', label }], exam: [{ id:'score', label }, { id:'rank', label }] }
  },
  rules: [ {
    id,                            // 設計 §4 的 id；伴侶另列 YS-KIN-SPOUSE-M／F／X
    target: { kind:'relative'|'shi'|'ying', relative: '父母'|'官鬼'|'兄弟'|'妻財'|'子孫'|null },
    secondary: [ { kind:'relative'|'ying', relative, label } ],   // 一起標的爻；label 白話（如「合約、單位」）
    subject,                       // 完整的白話名詞片語，直接嵌進句子，例：「你問的收入」「你問的那個人」「對方」
    plain,                         // 一句白話規則，例：'問收入，看「妻財」這一爻。'
    quotes: [ { sourceId, book, chapter, speaker, text } ],       // speaker 可為 ''；text 逐字
    others: [ { text, sourceId } ],                               // 其他說法，一句話
    status: 'pending', standing, standingNote, note
  } ],
  general: { absent: {同 rules 的 id/plain/quotes/others/status/standing，id 'YS-ABSENT'}, multi: {… id 'YS-MULTI'} },
  text: {                          // 所有畫面文案
    askTitle, askHint, none, confirm: (subject)=>…, selfAskNote, healthNote,
    blockTitle: '你和這件事', you, itLabel: (subject)=>…,
    where: { changed, hidden: (posName)=>…, none },
    relations: { yongShengShi, yongKeShi, shiShengYong, shiKeYong, biHe, chiShi },   // 設計 §7 六句
    shengNote, halfNote, multiNote, hiddenNote, noChart,
    addEntry, addHint, addSave, addedTag: '起卦後才標',
    ruleTitle: '這次怎麼決定看哪一爻', othersTitle: '其他說法',
    standing: { consensus:'各書一致', disputed:'有爭議', extension:'觀觀延伸' },
    aiNotYet: 'AI 解讀還沒有參考上面標出的爻。',
    diagram: { head: (subject, posName, relative)=>…, text }
  }
}
```

`GG.yongshen`（凍結）：

- `ruleIdOf(choice)` → 規則 id 或 `null`（選擇不合法或不完整）。`job`+`income` 與 `money` 都回 `'YS-MONEY'`。
- `ruleOf(id)` → 規則物件或 `null`。
- `validChoice(choice)` → boolean。
- `resolve(najia, choice)` → 設計 §5 的結果物件；`najia` 不是 6 爻的排盤或選擇不合法時回 `null`。細則：
  - `target.kind==='relative'`：先找 `najia.lines` 中 `relative` 相符者（`found:'primary'`）；沒有則找動爻的 `changed.relative` 相符者（`'changed'`，candidate 的干支五行取 `changed`）；再沒有取 `najia.hidden` 相符者（`'hidden'`）；都沒有 `'none'`。
  - `kind==='shi'`：candidate 為世爻，`found:'primary'`，`relations` 為 `[{ position, type:'chiShi' }]`。`kind==='ying'`：candidate 為應爻。
  - `pickedBy`：一個 → `'only'`；多個且 `found==='primary'`：恰有一個持世 → `'shi'`；否則恰有一個動爻 → `'moving'`；否則 `'all'`。`found` 為 changed／hidden 且多個 → `'all'`。`picked` 為取出的 position 陣列（`'all'` 時全部）。
  - `relations`：對每個 picked candidate，以世爻五行對 candidate 五行，用 `GG.NAJIA_TABLES.elementGenerates`／`elementOvercomes`：candidate 就是世爻本身（`where==='primary'` 且同 position）→ `chiShi`；同五行 → `biHe`；用生世 → `yongShengShi`；世生用 → `shiShengYong`；用剋世 → `yongKeShi`；世剋用 → `shiKeYong`。每項帶 `{ where, position, type }`。
  - `secondary`：每個 secondary 規格在本卦找出對應的爻（`relative` 相符的全部，或應爻），各帶 `{ role: label, kind, where:'primary', position, relative, element, relation: type }`；找不到就不列。
  - candidate 欄位：`{ where, position, relative, stem, branch, element, moving, shi, ying }`（hidden 的 `moving/shi/ying` 為 false）。
  - 回傳另含 `ruleSetVersion:'yongshen-v1'`、`choice`（複本）、`ruleId`、`target`、`shi:{ position, relative, element }`、`ruleTrace`（陣列，至少記 ruleId、found、pickedBy）。
  - 純函式：不讀時間、不改輸入；同輸入同輸出。

紀錄：

- `GG.reading.create(input)`：`input.yongshenChoice` 合法時，`r.yongshen = { at: r.createdAt, choice, result }`，`result` 為 `resolve(r.najia, choice)`（沒有排盤則 `null`）。不合法或沒給：不加欄位。其他行為不變。
- `store.addYongshenBackfill(id, { at?, choice, result })`：紀錄不存在 → `{ok:false,error:'not found'}`；已有 `r.yongshen` 或 `r.yongshenBackfill` → `'exists'`；`choice` 不合法 → `'invalid'`；成功時存 `r.yongshenBackfill = { at, choice, result }`（深拷貝），回 `{ok:true}`。比照同檔的 `addNajiaBackfill` 寫法。

**Steps:**

- [ ] 讀設計文件 §4 §5 §6 §10 與研究報告；讀 `guanguan/core/najia.js`（輸出形狀）、`guanguan/data/najia-tables.js`（五行表、來源寫法）、`guanguan/data/sources.js`（來源條目格式）、`guanguan/core/store.js` 的 `addNajiaBackfill`。
- [ ] 先寫測試 `guanguan/tests/yongshen.tests.js`（用既有 `T.check`／`T.eq`／`T.ok` 寫法），至少涵蓋：
  - 選項樹每個葉子（含各 detail 組合）`ruleIdOf` 都回得到存在的規則；`none` 與缺 detail 的回 `null`。
  - 每條規則：`sourceIds`（quotes 與 others 的）都在 `GG.SOURCES`；`status==='pending'`；`standing` 合法；`extension` 規則 `status` 不是 `verified`；`plain`、`subject` 非空。
  - `resolve` 案例（用 `GG.najia.chart` 排真的盤，或手寫最小 najia 物件）：單現、兩現其一持世、兩現一動一靜、兩現分不出來、只在變爻、只在伏神、`shi` 目標、`ying` 目標、用神就是世爻（`chiShi`）、六種 relation type 各至少一例、secondary 有列出。
  - 掃 64 卦 × 五種六親（不動爻）：`resolve` 不丟例外，`found` 為 `primary` 或 `hidden`。
  - 同輸入跑兩次 `JSON.stringify` 相同；輸入物件未被修改。
  - 產品檔案不含名家名字：`JSON.stringify(GG.YONGSHEN)` 不含「邵偉華」「王虎應」「李洪成」「朱辰彬」。
- [ ] 跑測試確認失敗，再實作 `data/yongshen.js`、`core/yongshen.js`，新增 `sources.js` 條目（中華典藏網《卜筮正宗》、ctext《易冒》卷之五、識典古籍《易冒》卷二；`wikisource-zengshan-buyi`、`wikisource-huozhulin` 已存在就沿用；取得日期寫 2026-12-05；現代教學站唯客學院 fates.cc、天機爻 wiki 各一條並註明「現代教學站」）。
- [ ] `reading.tests.js`、`store.tests.js` 補 `create` 與 `addYongshenBackfill` 的測試（成功、exists、invalid、not found、舊紀錄不受影響），再實作。
- [ ] 把新檔加進 `index.html`、`core.test.html`、`store.test.html`（index.html 的新 script 用現行版本號 `?v=3d19`）。
- [ ] 兩個測試頁全過（fail=0），`node --check` 新檔與改過的檔。
- [ ] 自我檢查：`quotes[].text` 逐條在研究報告裡找得到（寫一個小 node 或 python 腳本比對，貼出結果）。
- [ ] Commit：`feat(guanguan): 2b 用神規則資料、取用神引擎與紀錄`。

---

### Task 2：問事頁選項、判讀頁區塊、補標

**Files:**
- Modify: `guanguan/app.js`、`guanguan/guanguan.css`、`guanguan/tests/page.tests.js`

**Interfaces (Consumes):** Task 1 的 `GG.YONGSHEN`、`GG.yongshen.ruleIdOf／ruleOf／validChoice／resolve`、`r.yongshen`、`r.yongshenBackfill`、`store.addYongshenBackfill`。

**畫面與 DOM（測試依這些 id）:**

- **問事頁**（`app.js` 的 `soloHTML('liuyao')` 那一塊，只勾六爻一種時才顯示）：加 `<fieldset class="method ys" id="ys">`，legend 用 `text.askTitle`；三個 `<select>`：`#ys-who`（預設 `none`）、`#ys-topic`、`#ys-detail`，後兩個依前一題顯示或 `hidden`；`<p class="fine" id="ys-sum" role="status">` 顯示確認句或補選提示。選擇存進既有的草稿物件（返回修改要帶回）；送出時選擇不完整（`who` 不是 none 但 `ruleIdOf` 回 null）不擋起卦，視為不指定，並在 `#ys-sum` 說明。`who==='other'` 顯示 `text.selfAskNote`；健康顯示 `text.healthNote`。建立紀錄時把合法的選擇以 `yongshenChoice` 傳給 `GG.reading.create`。
- **判讀頁白話區**（`renderLiuyao`，`.ly-key` 之後、圖說之前）：`<section class="anchor ys-key" id="ys-key">`，標題 `text.blockTitle`。
  - 有結果（`r.yongshen` 或 `r.yongshenBackfill`；`result` 為 null 但現在有排盤時當場 `resolve`）：`.ys-you`（你：世爻位置與六親五行）、每個 picked candidate 一行 `.ys-it`（稱呼用 `itLabel(subject)`，位置；changed／hidden 用 `where` 文案）、每行對應一句 `.ys-rel`（`relations` 文案；`yongShengShi` 另加 `shengNote`）；secondary 各一行 `.ys-also`；`pickedBy==='all'` 且多個時加 `.ys-multi`（`multiNote`）；hidden 時加 `.ys-hidden`（`hiddenNote`）；固定一句 `.ys-half`（`halfNote`）。補標的加標籤 `#ys-added`（`addedTag`）。
  - 沒有結果、有排盤：`#ys-add` 按鈕（`addEntry`）＋說明；按下後就地展開與問事頁相同的三個 select（id 改 `#ysb-who`、`#ysb-topic`、`#ysb-detail`）與 `#ysb-save`；儲存呼叫 `store.addYongshenBackfill`，成功後重繪判讀頁；失敗在 `#ysb-msg` 顯示原因。`saveError`（沒存下來的紀錄）時不提供補標。
  - 沒有排盤：只顯示 `text.noChart`。
- **AI 區**：有結果時，在 `#ai` 區塊上方加 `<p class="fine" id="ys-ai-note">`（`text.aiNotYet`）。
- **警語與原文區**：`<section class="ys-rule" id="ys-rule">`，標題 `text.ruleTitle`：規則 `plain`、`quotes`（原文、書名章名、speaker）、對校狀態標籤（沿用既有 `statusTag`）、學理狀態標籤 `.ys-standing`（`text.standing[...]`）與 `standingNote`、`others` 清單（標題 `othersTitle`）。用到伏神時加 `general.absent`，多個 candidate 時加 `general.multi`，各自同樣列出。規則 id 在資料檔找不到時顯示快照並註明已改版。
- **技術細節**：納甲表（`najiaChartHTML`）在用神那一列加 class `ys-row` 與文字標記；另一行列 `ruleSetVersion`・`ruleId`・`pickedBy`。`najiaChartHTML` 要能在沒有用神時維持原樣。
- 不得出現任何「再問一次」「重新起卦」的按鈕。
- CSS：新區塊沿用 `.anchor`、`.fine`、`.tag` 等既有樣式，新增的 class 寫在 `guanguan.css` 既有判讀頁區段附近；375px 無水平捲動。

**Steps:**

- [ ] 讀設計文件 §3 §7 §9；讀 `app.js` 的問事頁（`soloHTML`、草稿物件、`recordBase`、建立紀錄處）、`renderLiuyao`、`zonePlain`／`zoneOrig`、`najiaChartHTML`、`statusTag`；讀 `page.tests.js` 既有六爻測試的寫法（`openApp`、`check`、`pick`、`rigRandom`、`cleanup`）。
- [ ] 先在 `page.tests.js` 寫失敗測試（測試建立的紀錄一律在 finally 清掉）：
  - 問事頁預設 `#ys-who` 為 none；不選時起卦，紀錄沒有 `yongshen` 欄位、判讀頁有 `#ys-add`。
  - 選 self → money：`#ys-sum` 有確認句；起卦後紀錄有 `yongshen.choice` 與 `result.ruleId==='YS-MONEY'`；判讀頁 `#ys-key` 在 `#zone-plain` 內、有 `.ys-you`、`.ys-it`、`.ys-rel`、`.ys-half`；`#zone-plain` 文字不含「用神」；`#ys-rule` 在 `#zone-orig` 內且有 `.ys-standing`；`#ys-ai-note` 存在；沒有含「再問一次」的按鈕。
  - 選 self → love 但不選 detail：起卦照常、紀錄沒有 `yongshen`。
  - 返回修改帶回三個 select 的值。
  - 補標：對沒有 `yongshen` 的紀錄按 `#ys-add`、選 party、`#ysb-save` → 紀錄有 `yongshenBackfill`、頁面有 `#ys-added`、不再有 `#ys-add`；再呼叫 `addYongshenBackfill` 回 `exists`。
  - 用手寫 result 驗兩現分不出來（`.ys-it` 兩行、有 `.ys-multi`）與伏神（有 `.ys-hidden`）。
  - 判讀頁 `noHScroll`。
- [ ] 實作到測試全過；`core.test.html`、`store.test.html` 皆 fail=0；`node --check guanguan/app.js`。
- [ ] Commit：`feat(guanguan): 2b 問事頁選項、判讀頁「你和這件事」與補標`。

---

### Task 3：圖說標記、版本號

**Files:**
- Modify: `guanguan/core/share.js`（`liuyaoDiagram`）、`guanguan/tests/share.tests.js`、`guanguan/index.html`、`guanguan/data/config.js`、`guanguan/tests/page.tests.js`（只改 `VERSION` 與必要的圖說斷言）

**Interfaces (Consumes):** `r.yongshen`／`r.yongshenBackfill` 的 `result`（`found`、`picked`、`candidates`、`target`、`ruleId`）、`GG.YONGSHEN.text.diagram`、`GG.yongshen.ruleOf`。

**行為:**

- `liuyaoDiagram(r)`：有結果且 `found==='primary'` 時，對每個 picked 的本卦爻加一個標記：
  - 該爻就是應爻且圖上已有應爻號碼：不加新號碼，把應爻那一項圖例的 `head`／`text` 改為用神的說法。
  - 該爻就是世爻：不加（世爻圖例維持「代表你自己」）。
  - 其他：新號碼，`lineMarks` 加 `{ n, hex:0, line, side:'left' }`，圖例 `head: text.diagram.head(subject, posName, relative)`、`text: text.diagram.text`。號碼順序：世、應、用神、動爻、之卦。
  - `found` 為 changed／hidden／none，或沒有結果：圖說與現在完全相同。
  - 沒有納甲世應（現行不標世應的情況）時不加用神標記。
- 分享圖卡與判讀頁圖說共用這份資料；`share.tests.js` 既有三種尺寸的高度上限與不重疊斷言維持不變，新增含用神標記的案例（一個用神、兩個用神、用神即應爻、六爻全動加用神）且必須通過。若縮小版超高，縮短 `text.diagram.text` 或讓用神圖例只留 `head`（不得放寬上限）。
- 版本號 3d19 → 3d20（三處，含 Task 1 新加的 script 標籤）。

**Steps:**

- [ ] 讀 `core/share.js` 的 `liuyaoDiagram`、`ui-share.js` 的 `diagramLayout`、`share.tests.js` 的版面測試（`geom`）。
- [ ] 先寫失敗測試，再實作。
- [ ] 改版本號；全部測試 fail=0；`node --check` 改過的檔。
- [ ] Commit：`feat(guanguan): 2b 圖說標出你問的事（v=3d20）`。
