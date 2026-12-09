# 觀觀（試玩版 v0.1）

關關難過，觀觀陪我一起過。問事時幫自己定錨的卜易工具。

- 上位規格：`guanguan/guanguan-spec.html`
- 子專案一設計：`docs/superpowers/specs/2026-12-01-guanguan-phase1-design.md`
- 子專案二 2a 設計（六爻納甲排盤）：`docs/superpowers/specs/2026-12-01-guanguan-najia-2a-design.md`
- 子專案三 3a 設計（多法合參）：`docs/superpowers/specs/2026-12-02-guanguan-heshen-3a-design.md`
- 子專案三 3b 設計（擲筊與六十甲子籤）：`docs/superpowers/specs/2026-12-02-guanguan-qian-3b-design.md`
- 子專案三 3c 設計（拍照辨籤）：`docs/superpowers/specs/2026-12-02-guanguan-photo-3c-design.md`
- 子專案三 3d 設計（多籤系與吉凶）：`docs/superpowers/specs/2026-12-02-guanguan-multi-3d-design.md`
- 視覺改版（和紙、墨與木版插圖）：`docs/superpowers/specs/2026-12-07-guanguan-woodcut-restyle-design.md`
- 原典查證：`guanguan/docs/`（`text-verification.md`、`zhuxi-v1-verification.md`、`jieqi-verification.md`、`najia-verification.md`、`lunar-verification.md`、`meihua-verification.md`、`qian-verification.md`）
- 需求檢查清單與審查結果：`guanguan/docs/requirements-checklist.md`

## 現況

- 有：
  - 三錢起卦：線上用 crypto 亂數，或手動輸入實體銅錢。擲錢體驗移植自原站卜易（問事 → 靜心 → 古錢翻面、六爻由下往上長出 → 看卦象）。
  - 本卦、動爻、之卦。
  - 朱熹變爻規則集 zhuxi-v1。三爻變讀本卦與之卦卦辭（本卦為貞、之卦為悔），原典「前十卦主貞，後十卦主悔」尚未實作，所以暫不標主從。
  - 判讀頁每一段經文各自標出查證狀態（已查證／來源有異文／待查證），並寫明白話為自譯草稿。
  - 擲到一半切到「問事」或「紀錄」會先確認；確定離開就不保存這次，避免用切頁重擲。
  - 判讀頁錨點卡在經文下方附主讀的白話（由規則引擎決定，不靠 AI）。
  - 本機紀錄、預先登記觀察、追記。紀錄檔壞掉又無法備份時停止寫入，不覆蓋原檔。
  - 回顧：應驗／未應驗／無法判定加選填備註，只追加在 `reviews`，表單旁顯示當初預先登記的觀察；紀錄列表標出最近一次回顧結果。原判讀不改寫。
  - AI 解讀：使用者按下按鈕才送出，經 Cloudflare Worker `/guanguan`（claude-sonnet-5-5）。結果只追加存進該筆紀錄的 `aiReadings`，以純文字呈現。
  - 高風險問句提醒（健康、法律、財務）、一事不再占提醒。
  - 2a 六爻納甲排盤：
    - 精確節氣：`data/jieqi.js` 收 1900–2100 年 24 節氣交節時刻（UTC，到分鐘），由 `tools/build_jieqi.py` 依 Meeus 演算法產生。驗證範圍：香港天文台與中央氣象署 2018–2028 年 324 筆全部差 ≤ 60 秒；美國海軍天文台四季 1900–2100 每 5 年比對，1900–2055 ≤ 60 秒，2060 年後最大 120 秒（未來 ΔT 不確定）。**2018–2028 以外的立春等節氣只靠演算法，沒有官方逐筆比對**，詳見 `docs/jieqi-verification.md`。
    - 四柱：立春換年、12 節換月、五虎遁月干、五鼠遁時干，依瀏覽器時區換成當地時間，不做真太陽時。起卦時間落在交節前後 2 小時內或 22:30–00:30 之間時，排盤區提醒月建或日辰可能因曆法設定而不同。
    - 子時設定：問事頁的選填區可選 23:00 換日（子初，預設）或 00:00 換日（子正），存在本機 `guanguan_settings_v1`，排盤區寫明用的是哪一種。
    - 起心動念：問事頁選填「這件事從什麼時候開始掛在心上」，可標大約或精確；只記錄，不參與排盤。判讀頁並列起心動念、提問、起卦三個時間。
    - 六爻排盤區：判讀頁經文下方的收合區，收起時一行摘要（月建、日辰、旬空、本宮與世應），展開有四柱與曆法設定、上爻到初爻的六神／六親／干支五行／世應／動變、變爻、伏神，手機寬度改成每爻一張卡片。只排盤、不判斷：旺衰、用神、應期屬 2b。
    - 排盤在起卦當下算好，存進紀錄的 `najia`（含 `ruleSetVersion: 'najia-v1'`、`calendarVersion`、`ruleTrace`），之後不重算。2a 以前的紀錄可按「補排盤」用當時的起卦時間計算，結果只追加在 `najiaBackfill`，畫面標明「事後補排」。
    - 排盤表在 `data/najia-tables.js`，每張表附來源與查證狀態；與京房一卦引擎及《增刪卜易》10 個占例交叉比對，全部一致（`docs/najia-verification.md`）。
    - AI 讀排盤：Worker PR #168（najia 驗證與守則）部署後，`data/config.js` 的 `aiSendNajia` 打開（`true`），按下 AI 解讀時會把排盤事實組成 `najia` 欄位一併送出；AI 只描述排盤事實，不推論旺衰、用神、應期。若 Worker 以 400 擋下排盤，會拿掉排盤重送一次，畫面註明「這次 AI 沒有讀到六爻排盤（資料未通過檢查）」。
    - 門派約定：子時預設 23:00 換日、伏神只在缺六親時列出、六神順序青龍朱雀勾陳螣蛇白虎玄武，已由使用者定案（2026-12-01，理由見 `docs/najia-verification.md`）；夜子時時干、變爻六親依本卦宮、游魂世四爻仍待查證。
  - 3a 多法合參（現在就能用的部分）：
    - 首頁有「多法合參」入口（原「卜易」入口改名「單一卜卦」）：一個問題開一席，勾選方法（六爻、梅花），照順序一法一法占，每法各占自己的起卦時間；中途離開可回來繼續，全部占完才進總結頁。
    - 梅花易數：時間起卦與數字起卦，出本卦、互卦、變卦、體用與五種關係，附原典引文、卦辭與動爻爻辭、規則代號（`meihua-v1`，待查證）。字數起卦、應期、外應、萬物類象、卦氣不做。查證結果見 `docs/meihua-verification.md`（verified 6、pending 8、disputed 0）。
    - 農曆：`data/lunar.js` 對香港天文台 64 年比對，純計算 3 筆（皆 1929 年前）以有出處的覆寫採天文台值，見 `docs/lunar-verification.md`。
    - 蓍草（大衍筮法）：每爻按一次分二、顯示三變策數，作為六爻的另一種起卦工具；分堆點採餘數均勻假設，畫面與程式都寫明。
    - 合參總結頁：上半是各方法的規則並列卡（可回到完整判讀），不捏因果；席紀錄存 `guanguan_sessions_v1`，匯出多一個 `sessions` 鍵。
  - 3a 要等 Worker 部署才有的部分：
    - 「請 AI 建議方法」與「請 AI 合參」，前端旗標 `aiSuggest`、`aiSynthesis` 現為 false；Worker 分支 `feat/guanguan-worker-heshen` 尚未 push、未部署，上線前不送任何新模式請求。部署後把旗標改 true，並以真模型實測（含 token 預算）。
    - 兩項 AI 的同意說明會註明送出問題、各方法的卦象、經文、排盤事實與每一占的起卦時間。梅花在 3a 沒有單獨 AI 解讀，只經合參送 AI。
- 3b 擲筊與六十甲子籤（已完成，分支 `guanguan-qian`，待合併）：
  - 擲筊：一問一筊不重擲；線上 crypto（聖 1/2、笑 1/4、陰 1/4）或實體筊杯手選結果；只照錄傳統意義。
  - 六十甲子籤：`data/qian-60jiazi.js` 為 canonical（勿手改），底本東海龍門天聖宮、對校新莊地藏庵（壽山巖未取得，只用兩站）；籤 status verified 57、disputed 3（第 5、7、54 籤）；典故標題 pending 250 則標「待查證」。對校結果見 `docs/qian-verification.md`。
  - 線上求籤：先見籤號與干支，擲一筊確認，聖筊才揭曉詩句，其餘重抽，抽籤次數只增不減並顯示。實體籤：輸入籤號比對，不一致可貼原文（標未確認，只存本機）。
  - 兩者都可放進多法合參一席；總結卡並列呈現，不做吉凶分數。
- 3b 要等 Worker 部署才有的部分：
  - AI 解籤與含新方法的合參：前端旗標 `aiQian`、`aiNewMethods` 現為 false；Worker PR #172 尚未合併部署。打開前的條件（Worker 部署、用定稿前端重跑 harness、canonical 驗證器補條件、真模型實測）見 `docs/requirements-checklist.md` 的「3b」一節。
- 3c 拍照辨籤（已完成，分支 `guanguan-photo`，待真模型驗收後上線）：
  - 實體籤表單最上方有「拍照辨識」：先看同意說明，再選照片；可旋轉，按「送出辨識」才外送。
  - 照片只在記憶體，不保存、不寫入任何本機儲存；送出前重新編碼為 JPEG（長邊 1600px 內），藉此去掉 EXIF（含位置），送出前再驗一次。
  - AI 只照抄籤紙上的字；籤號、干支、詩句由前端與資料檔確定性比對，結果只預填表單，使用者確認後才建立紀錄，不會自動建檔。
  - 紀錄的 `slip.photo` 只存辨識稿與比對結果，不存照片，也不送 AI 解籤或合參。
  - 旗標 `aiSlipPhoto` 已在真模型驗收（只有合成籤紙圖）後打開，v=3c1 上線。詳見 `docs/requirements-checklist.md` 的「3c」一節。
- 3d 多籤系與籤紙吉凶（已完成，分支 `guanguan-multi`，待真模型驗收後上線，v=3d1）：
  - 求籤可選兩套籤系：六十甲子籤（60 首）與關帝一百籤（`data/qian-guandi100.js`，100 首，宮位、籤題、詩四句、各來源等第）。方法清單仍是一個「求籤」，籤系與起卦方式並列；線上求籤、實體籤、拍照辨識、AI 解籤與一問一席合參都支援兩套。
  - 關帝一百籤底本台灣好廟網、獨立對校流年知否，status verified 63、disputed 37；覓光與底本同源，查過但不作為 verified 依據。各來源等第照原樣並列並標出處，不擇一、不換算。對校結果見 `docs/qian-verification.md`。
  - 籤紙吉凶：實體籤多兩個選填欄「籤紙上的吉凶」與「事項判語」，照手上的籤紙寫，存在紀錄 `slip.paper`，判讀頁標「籤紙所印」。資料檔不自編等第；六十甲子籤的等第只靠籤紙照抄。
  - 拍照辨識改為照抄 12 個欄位（多了等第、事項判語、宮位、籤題），兩套籤系一起比對，辨識到的等第與判語預填進籤紙兩欄，使用者可改。
  - AI 解籤與合參可依詩意、籤紙等第與事項判語、所問之事談吉凶，不給機率數字，不冒充神明或天意（Worker PR #177 已部署）。
  - 觀觀不套用「鏡子非算命」（屬玄學）：首頁開場與各判讀頁的「不是預言」「不是必然結果」類免責句已改寫，見 `docs/requirements-checklist.md` 的「3d」一節。
- 沒有：納甲判讀（用神、旺衰、應期，2b）、其他籤系（觀音籤後補、64 首版本）、六十甲子籤等第資料庫、梅花字數起卦、登入、雲端。
- 查證狀態：
  - 經文原文：對照 ctext 與維基文庫兩個來源，23 卦 `verified`、41 卦 `disputed`。`disputed` 畫面上顯示為「來源有異文」，多半是異體字，詳見查證報告。
  - 勘誤：隨卦上爻爻題依兩個來源改為「上六」，寫在 `data/corrections.json`，產生資料時套用並記在該卦 `corrections`。`ven-i/` 沒改，原站仍顯示「上九」，另案處理。
  - 規則集 zhuxi-v1：7 條全部 `pending`，等使用者審。
  - 規則集 najia-v1：整體 `pending`，畫面標「待查證」。10 張表中 8 張 `verified`、2 張 `pending`（世應、六神，現代來源不足）；門派約定中子時換日預設與伏神範圍是 `disputed`，夜子時時干、變爻六親、六神依日干是 `pending`，都等使用者決定。
  - 白話：練息場自譯草稿 `draft`。
  - 頁面底部有誠實印章。
- 紀錄只存在使用者裝置的 localStorage（`guanguan_readings_v1`），不上傳；唯一的例外是使用者按下「AI 解讀」時，把這一卦的問題與判讀送到 Worker。

## 跑測試（Git Bash，repo 根目錄）

```
PY="/c/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/core.test.html
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/store.test.html
```

這台機器的 `python` 是會靜默失敗的 stub，一律用上面的直譯器。

## 更新卦資料

不要手改 `data/hexagrams.js`。要改就改來源、`data/verification.json`（查證狀態）或 `data/corrections.json`（勘誤，目標經文必須以 `from` 開頭），再執行：

```
PYTHONUTF8=1 "$PY" guanguan/tools/build_hexagrams.py
```

`tests/venioracle.js` 也不要手改，它由 `tools/extract_venioracle.py` 從 `ven-i/index.html` 逐字抽出。同理，`data/jieqi.js` 由 `tools/build_jieqi.py` 產生，`tests/jingfang-oracle.js` 由 `tools/extract_jingfang_oracle.py` 從 `ven-i/jingfang/engine.js` 抽出，都不要手改。

## 首頁主圖（觀觀 × 參參）

> 2026-12-09 定案：首頁不接參參，只顯示原來的山徑圖。換圖由旗標 `GG.CONFIG.homeArt` 控制，預設關（`data/config.js`），程式保留，改 `true` 即恢復下面的行為。合參贈圖（`aiSynthesisArt`）照舊，不受影響。

> 合參贈圖（按「請 AI 合參」後 AI 另挑一幅圖）：2026-12-09 定案關閉。旗標 `GG.CONFIG.aiSynthesisArt` 預設關，合參請求不帶 `art`、不顯示贈圖；前端程式與 Worker 的支援都保留，改 `true` 即恢復。

設計文件：`docs/superpowers/specs/2026-12-09-guanguan-sansan-art-design.md`。

- 首頁先顯示觀觀自己的山徑圖，5 秒後（`GG.ART.delayMs`）換成隨機一幅參參的圖，之後停住；離開首頁就取消。圖下有標題、文字與出處，最後一行連到參參公開網站。
- 圖從參參 repo 來：14 張主圖（`assets/heroes/`，配 `data/heroes/*.json` 的禪語）與 56 幅「畫與故事」作品（`assets/works/manifest.json`，只取完整圖，不取動態用的 base／part），全是參參程式繪製的原創；參參標誌不在範圍內。作者一律記「參參」，不帶協作者姓名。
- 副本與清單都由同步工具產生，不要手改 `assets/sansan/`、`data/art.js`：

  ```
  PYTHONUTF8=1 "$PY" guanguan/tools/sync_sansan_art.py <參參 repo 路徑>
  PYTHONUTF8=1 "$PY" guanguan/tools/test_sync_sansan_art.py
  ```

  參參的圖或文字有未提交的改動時工具會停下（清單記的是參參的 commit）。同一天、同一個 commit 重跑輸出相同。同步後記得升發版號。清單有變時，再跑 `PYTHONUTF8=1 "$PY" guanguan/tools/sync_sansan_art.py --worker-catalog`（只讀 `data/art.js`、只印不寫），把印出的區塊換掉 `ven-i/worker.js` 裡 `GG_ART_CATALOG` 起訖標記之間的內容（合參贈圖用；Worker harness 與工具測試都會核對兩邊一致，改 Worker 等於重新部署）。
- 引文查核：只有主圖的 11 句引文要查。查核紀錄寫在 `docs/art-quote-verification.md`，逐字一致的才寫進 `tools/art-quotes-verified.json`（格式見該文件），再重新同步；只有在查核表裡、而且文字逐字相同的引文會標 `verified: true`，首頁才顯示文字與出處。作品的文字是參參的轉述，出處一律寫參參的說明或「參參轉述」，不查核。

## 預覽

在 repo 根目錄執行：

```
"$PY" -m http.server 8766
```

再開 `http://localhost:8766/guanguan/`。本機若有 `.claude/launch.json` 的 `guanguan-preview`，也可以用它開，只是方便，不是必要。

## 上線

第一版已經使用者同意合併進 main（GitHub Pages 公開）；2a 合併進 main 前同樣必須先經使用者同意。上線後不放任何平台連結，頁面已設 noindex。

## 3c 相關檔案

- `core/photo.js`：照片縮圖與重新編碼、籤紙辨識稿驗證、前端比對（`GG.photo`）。
- `ui-photo.js`：拍照辨識畫面（同意說明、預覽與旋轉、送出）。
- `app.js`（實體籤表單 `applyPhoto`）：比對結果的說明、預填表單、辨識稿與資料檔原文並排顯示。
- `assets/icons/`：介面圖示與 favicon。
- 畫面文字在 `data/methods.js` 的 `GG.PHOTO_TEXT`，同意說明與開關在 `data/config.js`。
