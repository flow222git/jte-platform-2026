# 觀觀（試玩版 v0.1）

關關難過，觀觀來過。問事時幫自己定錨的卜易工具。

- 上位規格：`guanguan/guanguan-spec.html`
- 子專案一設計：`docs/superpowers/specs/2026-12-01-guanguan-phase1-design.md`
- 原典查證：`guanguan/docs/`

## 現況
- 有：三錢起卦（線上 crypto 亂數/實體銅錢手動輸入）、本卦/動爻/之卦、朱熹變爻規則集 zhuxi-v1、本機紀錄、預先登記觀察、追記。
- 沒有：納甲、籤詩、AI 解讀、登入、雲端。
- 經文原文已對照兩個公開版本（23 卦一致、41 卦有用字差異，見 `guanguan/docs/text-verification.md`）；變爻規則集 zhuxi-v1 待使用者審閱；白話為練息場自譯草稿。頁面底部有誠實印章。
- 紀錄只存在使用者裝置的 localStorage（`guanguan_readings_v1`），不上傳。

## 跑測試（Git Bash，repo 根目錄）
```
PY="/c/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/core.test.html
PYTHONUTF8=1 PYTHONIOENCODING=utf-8 "$PY" jte-testrun.py guanguan/tests/store.test.html
```

## 更新卦資料
不要手改 `data/hexagrams.js`。要改就改來源或 `data/verification.json`，再執行：
```
PYTHONUTF8=1 "$PY" guanguan/tools/build_hexagrams.py
```

## 預覽
`.claude/launch.json` 的 `guanguan-preview`（埠 8766），開 `http://localhost:8766/guanguan/`。

## 上線
目前只在 `guanguan` 分支。合併進 main（會由 GitHub Pages 公開）前必須先經使用者同意；上線後不放任何平台連結，頁面已設 noindex。
