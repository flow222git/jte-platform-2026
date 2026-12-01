# 觀觀(試玩版 v0.1)

關關難過,觀觀來過。問事時幫自己定錨的卜易工具。

- 上位規格:`guanguan/guanguan-spec.html`
- 子專案一設計:`docs/superpowers/specs/2026-12-01-guanguan-phase1-design.md`
- 原典查證:`guanguan/docs/`(`text-verification.md`、`zhuxi-v1-verification.md`)

## 現況

- 有:
  - 三錢起卦:線上用 crypto 亂數,或手動輸入實體銅錢。擲錢體驗移植自原站卜易(問事 → 靜心 → 古錢翻面、六爻由下往上長出 → 看卦象)。
  - 本卦、動爻、之卦。
  - 朱熹變爻規則集 zhuxi-v1。三爻變讀本卦與之卦卦辭(本卦為貞、之卦為悔),原典「前十卦主貞,後十卦主悔」尚未實作,所以暫不標主從。
  - 判讀頁每一段經文各自標出查證狀態(已查證/來源有異文/待查證),並寫明白話為自譯草稿。
  - 擲到一半切到「問事」或「紀錄」會先確認;確定離開就不保存這次,避免用切頁重擲。
  - 判讀頁錨點卡在經文下方附主讀的白話(由規則引擎決定,不靠 AI)。
  - 本機紀錄、預先登記觀察、追記。紀錄檔壞掉又無法備份時停止寫入,不覆蓋原檔。
  - 回顧:應驗/未應驗/無法判定加選填備註,只追加在 `reviews`,表單旁顯示當初預先登記的觀察;紀錄列表標出最近一次回顧結果。原判讀不改寫。
  - AI 解讀:使用者按下按鈕才送出,經 Cloudflare Worker `/guanguan`(claude-sonnet-5-5)。結果只追加存進該筆紀錄的 `aiReadings`,以純文字呈現。
  - 高風險問句提醒、一事不再占提醒。
- 沒有:納甲、籤詩(已預留 `slip` 欄位)、登入、雲端。
- 查證狀態:
  - 經文原文:對照 ctext 與維基文庫兩個來源,23 卦 `verified`、41 卦 `disputed`。`disputed` 畫面上顯示為「來源有異文」,多半是異體字,詳見查證報告。
  - 勘誤:隨卦上爻爻題依兩個來源改為「上六」,寫在 `data/corrections.json`,產生資料時套用並記在該卦 `corrections`。`ven-i/` 沒改,原站仍顯示「上九」,另案處理。
  - 規則集 zhuxi-v1:7 條全部 `pending`,等使用者審。
  - 白話:練息場自譯草稿 `draft`。
  - 頁面底部有誠實印章。
- 紀錄只存在使用者裝置的 localStorage(`guanguan_readings_v1`),不上傳;唯一的例外是使用者按下「AI 解讀」時,把這一卦的問題與判讀送到 Worker。

## 跑測試(Git Bash,repo 根目錄)

```
PY="/c/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/core.test.html
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/store.test.html
```

這台機器的 `python` 是會靜默失敗的 stub,一律用上面的直譯器。

## 更新卦資料

不要手改 `data/hexagrams.js`。要改就改來源、`data/verification.json`(查證狀態)或 `data/corrections.json`(勘誤,目標經文必須以 `from` 開頭),再執行:

```
PYTHONUTF8=1 "$PY" guanguan/tools/build_hexagrams.py
```

`tests/venioracle.js` 也不要手改,它由 `tools/extract_venioracle.py` 從 `ven-i/index.html` 逐字抽出。

## 預覽

在 repo 根目錄執行:

```
"$PY" -m http.server 8766
```

再開 `http://localhost:8766/guanguan/`。本機若有 `.claude/launch.json` 的 `guanguan-preview`,也可以用它開,只是方便,不是必要。

## 上線

目前只在 `guanguan` 分支。合併進 main 會由 GitHub Pages 公開,所以合併前必須先經使用者同意。上線後不放任何平台連結,頁面已設 noindex。
