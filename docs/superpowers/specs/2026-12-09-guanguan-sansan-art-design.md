# 觀觀 × 參參：共用禪語主圖與合參贈圖 設計

日期：2026-12-09　狀態：第一段（首頁）實作中；第二段（合參贈圖）待 Worker 設計補完

## 1. 要做什麼

專案負責人 2026-12-09 的決定：

1. 觀觀的主圖與參參的禪語主圖共用，讓來問事的人也有一些禪機。
2. 首頁每次進來先看到觀觀自己的山徑圖；五秒後換成隨機一幅參參的圖。
3. 合參解讀後，由 AI 從固定清單挑一幅符合這次合參的作品給來訪者，附一句為什麼。

平台第一原則照守：整體感、不硬整合。圖與文字並列呈現並轉介回參參，不把參參的內容寫成卦象的解釋。

## 2. 素材與授權

- 來源：參參 repo 的 14 張主圖（`assets/heroes/`，配 `data/heroes/*.json` 的禪語、出處）與 56 幅「畫與故事」作品（`assets/works/`，配 `manifest.json` 的 `copy`）。共 70 幅，全是程式繪製的參參原創。
- 參參的標誌（`assets/brand/`，授權「僅供本站使用」）不在範圍內，不複製。
- 觀觀這邊放的是副本，來源以參參為準。副本由同步工具產生，不手改；清單記下來源 commit。
- 公開 repo 不寫協作者的個人姓名；作者一律記「參參」。

## 3. 資料與檔案（第一段）

| 檔案 | 內容 |
| --- | --- |
| `guanguan/tools/sync_sansan_art.py` | 同步工具。參數是參參 repo 的路徑。複製 70 個 SVG、產生下面兩個檔。 |
| `guanguan/assets/sansan/*.svg` | 圖的副本。作品只取完整圖（`file`），不取動態用的 base／part。 |
| `guanguan/assets/sansan/manifest.json` | 每幅：id、file、寬高、alt、來源檔、授權說明；檔頭記來源 commit 與產生時間。 |
| `guanguan/data/art.js` | `GG.ART`：畫面要用的清單與文案（canonical，工具產生）。 |
| `guanguan/tools/art-quotes-verified.json` | 手動維護的查核表：哪幾句引文已逐字對過原典（見 §5）。 |
| `guanguan/docs/art-quote-verification.md` | 查核紀錄：每句的來源網址、讀到的原文、查核日期。 |

`GG.ART` 的形狀：

```js
GG.ART = {
  source: { repo: 'sansan', commit: '<sha>', syncedAt: '<ISO 日期>' },
  siteUrl: 'https://flow222git.github.io/sansan-site/',
  delayMs: 5000,          // 首頁山徑圖停留多久
  fadeMs: 600,
  text: { credit: '圖與文字來自參參', creditLink: '到參參看看 →' },
  items: [ {
    id: 'hero-01-clouds' | 'work-01-zhaozhou-tea' …,
    kind: 'hero' | 'work',
    file: 'hero-01-clouds.svg', w: 1600, h: 900,
    title: '山間浮雲',          // 作品去掉開頭的編號
    alt: '…',
    textKind: 'quote' | 'paraphrase' | 'theme' | 'still' | 'none',
    text: '行到水窮處，坐看雲起時。',   // 沒有就是 ''
    credit: '王維〈終南別業〉',          // 參參原樣的出處或說明
    verified: false                      // 只有 textKind==='quote' 才有意義
  } ]
};
```

`textKind` 由工具依參參資料判定：

- 主圖：`attribution` 含「非原典引句」→ `theme`；有 `quote` → `quote`；沒有 → `none`。
- 作品（2026-12-09 查核後修正）：56 幅的 `copy.line` 全是參參的白話轉述，不是原典引文；`copy.credit` 寫書名、篇名、人名的 13 幅，credit 指的是轉述所本的出處，不是 line 的出處。所以：
  - `textKind` 只有兩種：`copy.credit` 含「靜景」→ `still`；其餘一律 `paraphrase`。作品不會是 `quote`，`verified` 一律 `false`。
  - `credit`：`copy.credit` 以「參參」開頭的照原樣；其餘一律寫「參參轉述」，不把原典出處帶進觀觀（避免把轉述誤標成引文）。

## 4. 首頁行為（第一段）

- 進首頁：先顯示山徑圖（現況不變）。`delayMs` 之後換成隨機一幅，之後停住不再換。
- 隨機：70 幅等機率；同一次開頁內再回首頁，不重複上一幅。
- 換圖前先把下一幅載好；載入失敗就留在山徑圖，不顯示錯誤。
- 換圖用淡出淡入（`fadeMs`）；`prefers-reduced-motion: reduce` 時直接換，不做動畫。
- 離開首頁（任何 `render` 到別頁）就取消計時；回首頁重新從山徑圖開始。
- 圖下說明：標題；有文字就加一行文字與一行較小的出處。
  - `quote`（只有主圖會是）：只有 `verified === true` 才顯示文字與出處；沒查核的只顯示標題。
  - `theme`（主圖）：顯示文字與參參原樣的說明（「參參策展主題・非原典引句」）。
  - 作品（`paraphrase`／`still`）：一律顯示 line 與 §3 的 credit（例如「參參據禪籍轉述」「參參的靜景（沒有文字出處）」「參參轉述」）。
- 說明區最後一行固定是「圖與文字來自參參　到參參看看 →」，連到參參公開網站（新分頁，`rel="noopener"`）。
- 版面：圖區與說明區在山徑圖階段就預留高度，換圖時下方的「開始問事」按鈕不可跳動。
- 圖用 `<img>` 載入（SVG 內的 script 不會執行）；`alt` 取清單的 alt。自動換圖不用 `aria-live` 播報。
- 山徑圖維持木刻風格的卡片留白；參參的圖自帶紙底，滿版放進同一個框。

不做（這一版）：輪播多幅、手動「換一幅」、點圖放大、把圖放進分享圖卡、主圖的動態層。

## 5. 引文查核

觀觀的誠實邊界：帶出處的引文必須能回溯到實際讀到的頁面。

- 參參的主圖禪語都還是草稿。要查的範圍只有主圖的 11 句引文（`textKind === 'quote'`）；hero-13、hero-14 是策展主題（`theme`），hero-08 沒有文字，都不列。
- 作品的文字全是參參的轉述，不查核（2026-12-09 修正，見 §3）。
- 查核方式：到 CBETA 或 ctext 逐頁閱讀（不批次下載），逐字比對。記錄網址、讀到的原文、日期。
- 逐字一致才把該 id 寫進 `art-quotes-verified.json`；有異文就不寫，另在查核紀錄記下差異，並回報參參。
- 同步工具產生 `GG.ART` 時，只有「在查核表裡、而且文字與查核表逐字相同」的引文才標 `verified: true`。參參日後改了字，查核自動失效。
- 首頁可以先在零句查核的狀態上線（只是引文那幾幅只顯示標題），查核結果之後補上。

## 6. 合參贈圖（第二段，概要）

- 只在使用者按下「請 AI 合參」時發生；不另外送資料。
- AI 從 Worker 內建的固定清單（id、標題、一句意旨）挑一幅，回傳 id 與一句為什麼。Worker 驗證 id 在清單內、理由長度與內容；不合格就整段丟掉，不影響合參本身。
- 前端在合參文字之後顯示這幅圖、標題、理由，標明「AI 依這次合參挑的，不是占斷的一部分」。
- 挑的結果跟著這一席存下，重開同一席看到同一幅。
- Worker 的改動走 Worker PR，合併（等同部署）前先問專案負責人；Worker 上線後前端才開。
- 細節在讀完 Worker 的 synthesis 流程後補進本文件。

## 7. 測試

- 資料：`GG.ART.items` 70 幅、id 不重複、每個檔案抓得到、SVG 不含 script／外部連結／foreignObject、有固有尺寸。
- `verified` 只出現在查核表裡的引文；查核表的文字與清單不同時不算。
- 首頁：一開始是山徑圖；等 `delayMs`（測試裡調短）後換成清單裡的一幅；說明依 `textKind` 與 `verified` 顯示；離開首頁後不再換；載入失敗留在山徑圖；減少動態時不加淡入淡出的 class；換圖前後「開始問事」按鈕的位置不變。
- 版本號三處一致。
