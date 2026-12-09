# 首頁主圖引文查核（觀觀 × 參參）

設計文件：`docs/superpowers/specs/2026-12-09-guanguan-sansan-art-design.md` §5。

觀觀首頁會隨機換上一幅參參的圖。主圖（`hero-*`）帶出處的引文，必須能回溯到實際讀到的頁面，才在圖下顯示文字與出處；沒查核的只顯示標題。

## 範圍

- 只查主圖的引文（`GG.ART.items` 裡 `kind === 'hero'` 且 `textKind === 'quote'`），共 11 句，列在下表。
- 不查：hero-13、hero-14 是參參的策展主題（`theme`，自己註明「非原典引句」）；hero-08 沒有文字（`none`）。
- 作品（`work-*`）的文字全是參參的白話轉述，不是原典引文；觀觀把作品的出處一律寫成參參的說明或「參參轉述」，不查核（設計文件 §3 的 2026-12-09 修正）。

## 怎麼查

1. 到 CBETA 或 ctext 逐頁閱讀（不批次下載），找到參參寫的出處，逐字比對。
2. 記下：讀到的頁面網址、讀到的原文、查核日期、結果。
3. 逐字一致才把這一句寫進 `guanguan/tools/art-quotes-verified.json`；有異文就不寫，在下表記下差異，並回報參參。
4. 重新同步：`python guanguan/tools/sync_sansan_art.py <參參 repo 路徑>`。只有「在查核表裡、而且文字與查核表逐字相同」的主圖引文會標 `verified: true`；參參日後改了字，查核自動失效，要重查。

## 查核表格式（`guanguan/tools/art-quotes-verified.json`）

```json
{
  "verified": [
    {
      "id": "hero-01-clouds",
      "text": "行到水窮處，坐看雲起時。",
      "credit": "王維〈終南別業〉",
      "url": "實際讀到的頁面網址",
      "read": "頁面上讀到的原文",
      "checkedAt": "YYYY-MM-DD"
    }
  ]
}
```

- `id`、`text` 必填，同步工具只比這兩欄：`text` 要和參參的 `quote` 逐字相同（含標點）。
- `credit`、`url`、`read`、`checkedAt` 是紀錄，給人回溯用。
- 目前 8 句已查核、3 句有異文或出處不符（見下表）。

## 查核結果（來源：參參 977298f）

| id | 文字 | 參參寫的出處 | 狀態 | 頁面網址 | 讀到的原文 | 查核日期 | 備註 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| hero-01-clouds | 行到水窮處，坐看雲起時。 | 王維〈終南別業〉 | 已查核 | https://ctext.org/quantangshi/126/zh | 行到水窮處，坐看雲起時。偶然值林叟，談笑無還期。 | 2026-12-09 | ctext《全唐詩》卷一百二十六；維基文庫〈終南別業〉同。 |
| hero-02-tea | 吃茶去。 | 趙州從諗　見《四家錄》卷三 | 未通過 | https://cbdata.dila.edu.tw/stable/juans?work=X1315&juan=14 | 喫茶去 | 2026-12-09 | 出處不符：CBETA《四家語錄》（X1320）只收序跋一卷，不含趙州；這段問答讀到的位置是《古尊宿語錄》卷十四（X68 p.88a）與《五燈會元》卷四（X80 p.93b），原文作「喫茶去」。已回報參參。 |
| hero-03-moon | 一切有為法，如夢幻泡影，如露亦如電，應作如是觀。 | 《金剛經》　鳩摩羅什譯 | 已查核 | https://cbdata.dila.edu.tw/stable/juans?work=T0235&juan=1 | 一切有為法，如夢、幻、泡、影，如露亦如電，應作如是觀。 | 2026-12-09 | CBETA T08 no.235，p.752b28–29。漢字逐字相同；CBETA 的新式標點在夢幻泡影之間加頓號。 |
| hero-04-cypress | 庭前柏樹子。 | 趙州從諗　見《無門關》第三十七則 | 已查核 | https://cbdata.dila.edu.tw/stable/juans?work=T2005&juan=1 | 趙州因僧問：「如何是祖師西來意？」州云：「庭前柏樹子。」 | 2026-12-09 | CBETA T48 no.2005，p.297c05–06；〈庭前柏樹〉為第三十七則。 |
| hero-05-enso | 圓同太虛，無欠無餘。 | 傳 僧璨《信心銘》 | 已查核 | https://cbdata.dila.edu.tw/stable/juans?work=T2010&juan=1 | 圓同太虛，無欠無餘；良由取捨，所以不如。 | 2026-12-09 | CBETA T48 no.2010，p.376b24。 |
| hero-06-ox | 茫茫撥草去追尋，水闊山遙路更深。 | 廓庵師遠《十牛圖頌》尋牛 | 未通過 | https://cbdata.dila.edu.tw/stable/juans?work=X1269&juan=1 | 忙忙撥草去追尋，水闊山遙路更深。 | 2026-12-09 | 有異文：CBETA X64 no.1269（p.773c04）首句作「忙忙」，參參作「茫茫」。已回報參參。 |
| hero-07-bamboo | 一擊忘所知，更不假修持。 | 香嚴智閑　見《景德傳燈錄》卷十一 | 未通過 | https://cbdata.dila.edu.tw/stable/juans?work=T2076&juan=11 | 一擊忘所知更不假修治 | 2026-12-09 | 有異文：CBETA T51 no.2076 卷十一（p.284a14）作「修治」，參參作「修持」。已回報參參。 |
| hero-09-boat | 孤舟蓑笠翁，獨釣寒江雪。 | 柳宗元〈江雪〉 | 已查核 | https://ctext.org/quantangshi/352/zh | 千山鳥飛絕，萬徑人蹤滅。孤舟蓑笠翁，獨釣寒江雪。 | 2026-12-09 | ctext《全唐詩》卷三百五十二。維基文庫〈江雪〉作「簑」（異體字）。 |
| hero-10-tile | 坐禪豈得成佛耶？ | 南嶽懷讓　《景德傳燈錄》卷五（大正藏 T51, p. 240c） | 已查核 | https://cbdata.dila.edu.tw/stable/juans?work=T2076&juan=5 | 磨塼豈得成鏡耶。坐禪豈得成佛耶。 | 2026-12-09 | CBETA T51 no.2076 卷五，p.240c21–23。 |
| hero-11-flower | 世尊拈花示眾，惟迦葉尊者破顏微笑。 | 節自《無門關》第六則 | 已查核 | https://cbdata.dila.edu.tw/stable/juans?work=T2005&juan=1 | 世尊昔在靈山會上拈花示眾，是時眾皆默然，惟迦葉尊者破顏微笑。 | 2026-12-09 | CBETA T48 no.2005，p.293c12–14；〈世尊拈花〉為第六則。節引：所用的字都在原句內、順序相同，省去「昔在靈山會上」「是時眾皆默然」。 |
| hero-12-stones | 平常心是道。 | 南泉普願　見《無門關》第十九則 | 已查核 | https://cbdata.dila.edu.tw/stable/juans?work=T2005&juan=1 | 南泉因趙州問：「如何是道？」泉云：「平常心是道。」 | 2026-12-09 | CBETA T48 no.2005，p.295b13–14；〈平常是道〉為第十九則。 |


## 查核方式補記（2026-12-09）

- CBETA 的經文是透過 CBETA 的資料介面（上表的 cbdata 網址，一次一卷）讀的；唐詩兩句另在 ctext《全唐詩》該卷頁面讀到。
- 每一句先由一位查核者讀頁面記錄，再由另一位重讀頁面複核。
- 未通過的三句不進查核表，首頁只顯示那一幅的標題。
