# 觀觀(試玩版 v0.1)

關關難過,觀觀來過。問事時幫自己定錨的卜易工具。

- 上位規格:`guanguan/guanguan-spec.html`
- 子專案一設計:`docs/superpowers/specs/2026-12-01-guanguan-phase1-design.md`
- 原典查證:`guanguan/docs/`(`text-verification.md`、`zhuxi-v1-verification.md`)

## 現況

- 有:
  - 三錢起卦:線上用 crypto 亂數,或手動輸入實體銅錢。
  - 本卦、動爻、之卦。
  - 朱熹變爻規則集 zhuxi-v1。
  - 本機紀錄、預先登記觀察、追記。
  - 高風險問句提醒、一事不再占提醒。
- 沒有:納甲、籤詩(已預留 `slip` 欄位)、AI 解讀、登入、雲端。
- 查證狀態:
  - 經文原文:對照 ctext 與維基文庫兩個來源,23 卦 `verified`、41 卦 `disputed`。`disputed` 多半是異體字,詳見查證報告。
  - 規則集 zhuxi-v1:7 條全部 `pending`,等使用者審。
  - 白話:練息場自譯草稿 `draft`。
  - 頁面底部有誠實印章。
- 紀錄只存在使用者裝置的 localStorage(`guanguan_readings_v1`),不上傳。

## 跑測試(Git Bash,repo 根目錄)

```
PY="/c/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/core.test.html
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/store.test.html
```

這台機器的 `python` 是會靜默失敗的 stub,一律用上面的直譯器。

## 更新卦資料

不要手改 `data/hexagrams.js`。要改就改來源或 `data/verification.json`,再執行:

```
PYTHONUTF8=1 "$PY" guanguan/tools/build_hexagrams.py
```

`tests/venioracle.js` 也不要手改,它由 `tools/extract_venioracle.py` 從 `ven-i/index.html` 逐字抽出。

## 預覽

`.claude/launch.json` 的 `guanguan-preview`(埠 8766),開 `http://localhost:8766/guanguan/`。

## 上線

目前只在 `guanguan` 分支。合併進 main 會由 GitHub Pages 公開,所以合併前必須先經使用者同意。上線後不放任何平台連結,頁面已設 noindex。
