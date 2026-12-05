// 觀觀來源表（canonical）。卦資料與規則的 sourceId 都指向這裡。
(() => {
  const GG = window.GG = window.GG || {};
  GG.SOURCES = [
    {
      id: 'veni-hex-1.0.0',
      title: '練息場問易 64 卦資料庫',
      edition: 'ven-i/data/hexagrams.json _meta.version 1.0.0',
      locator: 'ven-i/data/hexagrams.json',
      url: '',
      excerpt: '',
      rights: '經文原文為公版；白話為練息場自譯草稿',
      verifiedAt: null
    },
    {
      id: 'zhuxi-qimeng-kaobianzhan',
      title: '朱熹《易學啟蒙》考變占第四',
      edition: '胡方平《易學啟蒙通釋》卷下所錄朱熹本文（大字），《欽定四庫全書》文淵閣本；維基文庫據影印本轉錄（頁面狀態：未校對），中國哲學書電子化計劃另有一份據同一影印本的字符識別本',
      locator: '卷下・考變占第四；文淵閣四庫全書第 0020 冊 djvu 第 719–722 頁（葉 2857a–2868a）。對照本：https://ctext.org/wiki.pl?if=gb&chapter=1073109',
      url: 'https://zh.wikisource.org/wiki/易學啟蒙通釋_(四庫全書本)/卷下',
      excerpt: '凡卦六爻皆不變則占本卦彖辭而以内卦為貞外卦為悔／一爻變則以本卦變爻辭占／二爻變則以本卦二變爻辭占仍以上爻為主／三爻變則占本卦及之卦之彖辭即以本卦為貞之卦為悔前十卦主貞後十卦主悔／四爻變則以之卦二不變爻占仍以下爻為主／五爻變則以之卦不變爻占／六爻變則乾坤占二用餘卦占之卦彖辭（取得日期 2026-12-01）',
      rights: '公版',
      verifiedAt: null
    },
    {
      id: 'ctext-zhouyi',
      title: '中國哲學書電子化計劃《周易》',
      edition: 'ctext.org《周易・易經》64 卦頁（繁體）',
      locator: '各卦頁 https://ctext.org/book-of-changes/<卦>/zh 中標示卦名的經文段（卦辭、六爻、用九、用六）',
      url: 'https://ctext.org/book-of-changes/zh',
      excerpt: '',
      rights: '經文為公版',
      verifiedAt: '2026-12-01'
    },
    {
      id: 'wikisource-zhouyi',
      title: '維基文庫《周易》',
      edition: '維基文庫「周易」各卦子頁「易經」段（頁面標示文本完成度 50%；部分字以「另」模板並列異文）',
      locator: 'https://zh.wikisource.org/wiki/周易/<卦名> 的「易經」段',
      url: 'https://zh.wikisource.org/wiki/周易',
      excerpt: '',
      rights: '公版（PD-old）',
      verifiedAt: '2026-12-01'
    },
    // ---- 六爻納甲排盤（najia-v1）查證來源，Task 3，取得日期皆為 2026-12-01 ----
    {
      id: 'wikisource-zengshan-buyi',
      title: '野鶴老人《增刪卜易》',
      edition: '維基文庫轉錄本（題「野鶴老人著，楚江李坦我平鑑定，湖南李文輝覺子增刪」；錄入者自述據一地攤文言本與一白話本對照整理，未據影印本；頁面完成度 25–50%）。主頁 revid 2572918；子頁 /3 revid 2100295、/3/八卦各宮全圖 revid 2100341、/4 revid 2100293、/5 revid 2100292、/6 revid 2100291、/7 revid 2100290、/18 revid 2101727、/26 revid 2100460',
      locator: '卷之一：八宮圖第三（含八卦各宮全圖）、渾天甲子章第四、六親歌章第五、世應章第六、動變章第七、六神章第十八、旬空章第二十六；卷之二：飛伏神章第二十八（在主頁）。主頁開頭「原劍增訂說明」各段（納甲歌、起六神訣等）是錄入者所加，不是原書，本專案不引用',
      url: 'https://zh.wikisource.org/wiki/增刪卜易',
      excerpt: '乾在內：子水寅木辰土。乾在外：午火申金戌土。／六神章表格初爻列：甲乙日靑龍、丙丁日朱雀、戊日勾陳、己日滕蛇、庚辛日白虎、壬癸日元武／變出之爻安六親者仍照正卦而推／若用神不現……則本宮首卦尋之（取得日期 2026-12-01）',
      rights: '公版（PD-old）',
      verifiedAt: null
    },
    {
      id: 'wikisource-jingshi-yizhuan',
      title: '京房《京氏易傳》',
      edition: '《欽定四庫全書》本，維基文庫轉錄（卷上 revid 1562382、卷下 revid 1562674）',
      locator: '卷上：乾宮八卦各段（姤「元士居世」、遯「大夫居世」、否「三公居世」、晉「游魂……諸侯居世」、大有「歸魂」）；卷下：「分天地乾坤之象」段',
      url: 'https://zh.wikisource.org/wiki/京氏易傳_(四庫全書本)/卷下',
      excerpt: '分天地乾坤之象益之以甲乙壬癸震巽之象配庚辛坎離之象配戊巳艮兊之象配丙丁（取得日期 2026-12-01）',
      rights: '公版（PD-old）',
      verifiedAt: null
    },
    {
      id: 'wikisource-huozhulin',
      title: '《火珠林》（題麻衣道者）',
      edition: '維基文庫轉錄本（簡體字，頁面完成度 50%，revid 2099804；通行本系統）',
      locator: '〈易中明義〉姤之鼎占例答語；〈六親根源〉飛伏說；〈占鬼神〉附六神；〈占天道晴雨〉坤卦「癸酉持世」',
      url: 'https://zh.wikisource.org/wiki/火珠林',
      excerpt: '世持辛丑，土伏甲子金……第五爻壬申化己未火／本宫之六亲在飞象之下……为之伏神（簡體原文；2026-12-01 取得並再核對逐字相符）',
      rights: '公版（PD-old）',
      verifiedAt: null
    },
    {
      id: 'wikisource-sanming-tonghui',
      title: '萬民英《三命通會》',
      edition: '維基文庫轉錄本（簡體字，卷二 revid 2292392）',
      locator: '卷二・論遁月時',
      url: 'https://zh.wikisource.org/wiki/三命通會/卷二',
      excerpt: '甲已之年丙作首……甲寅之上好追求／甲己还加甲，乙庚丙作初，丙辛从戊起，丁壬庚子居，戊癸何方发？壬子是直途（取得日期 2026-12-01）',
      rights: '公版（PD-old）',
      verifiedAt: null
    },
    {
      id: 'eee-learning-najia-2',
      title: '易學網〈從後天八卦到五行與納甲(2)〉',
      edition: '作者 Jack，易學網，2012-01-16 發表（現代整理，有作者與日期，無紙本出版資訊）',
      locator: '「納甲」段八純卦干支表；天火同人排盤例；六親生剋法則句',
      url: 'https://www.eee-learning.com/article/1757',
      excerpt: '乾納甲壬（內卦為甲，外卦為壬），坤納乙癸（內卦為乙，外卦為癸），艮納丙，兌納丁，坎為戊，離為己，震為庚，巽為辛（取得日期 2026-12-01）',
      rights: '受著作權保護，只引短句',
      verifiedAt: null
    },
    {
      id: 'eee-learning-buzhi-quanshu',
      title: '姚際隆《卜筮全書》卷之二〈卦爻呈象〉（易學網轉錄）',
      edition: '易學網「閱讀古書」轉錄，標示「已完成校對」，Jack 2012-01-07 發表',
      locator: '卷之二・卦爻呈象・納甲法與八宮表',
      url: 'https://www.eee-learning.com/book/1662',
      excerpt: '其法皆自下而上，陽甲隔位順輪，陰甲隔位逆轉（取得日期 2026-12-01）',
      rights: '原文公版；網站轉錄排版受著作權保護',
      verifiedAt: null
    },
    {
      id: 'wikipedia-zh-liushisigua',
      title: '中文維基百科「六十四卦」條〈八宮卦象次序表〉',
      edition: 'revid 94098804（2026-08-30）；表格引南懷瑾《易經雜說》（老古文化）',
      locator: '京房易；京氏易；八宮卦 段',
      url: 'https://zh.wikipedia.org/wiki/六十四卦',
      excerpt: '第四爻變回原爻（遊魂卦）……內卦變回本體卦（歸魂卦）（取得日期 2026-12-01）',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    {
      id: 'wikipedia-zh-bagua',
      title: '中文維基百科「八卦」條〈八卦與五行〉',
      edition: 'revid 95384385（2026-11-03）',
      locator: '八卦與五行 段',
      url: 'https://zh.wikipedia.org/wiki/八卦',
      excerpt: '震（雷）、巽（风）为木，离（日）为火，坤（地）、艮（山）为土，兑（泽）、乾（天）为金，坎（月）为水（取得日期 2026-12-01）',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    {
      id: 'wikipedia-zh-wenwanggua',
      title: '中文維基百科「文王卦」條',
      edition: 'revid 86582788（2025-03-26）',
      locator: '判斷方式 段',
      url: 'https://zh.wikipedia.org/wiki/文王卦',
      excerpt: '官鬼爻（剋我之五行）、父母爻（生我之五行）、兄弟爻（同我之五行）、子孫爻（我生之五行）、妻財爻（我剋之五行）（取得日期 2026-12-01）',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    {
      id: 'wikipedia-zh-kongwang',
      title: '中文維基百科「空亡」條〈旬中空亡〉',
      edition: 'revid 70982016（2022-04-04）；引劉道超、周榮益《神秘的擇吉》（書泉出版社，1994）第 135–136 頁',
      locator: '旬中空亡 段表格',
      url: 'https://zh.wikipedia.org/wiki/空亡',
      excerpt: '甲子旬……戌 亥／甲戌旬……申 酉／甲申旬……午 未／甲午旬……辰 巳／甲辰旬……寅 卯／甲寅旬……子 丑（取得日期 2026-12-01）',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    {
      id: 'wikipedia-zh-ganzhi',
      title: '中文維基百科「干支」條',
      edition: 'revid 95863416（2026-11-27）；五鼠遁時干表引林啟元《中國陰陽日日對照萬年曆》（文林出版社，1992）',
      locator: '干支紀月（五虎遁月歌、月干表）、干支紀時（五鼠遁、時干表）、子初分日問題 各段',
      url: 'https://zh.wikipedia.org/wiki/干支',
      excerpt: '早子時……與前一日深夜23時至0時（夜子時）出生者雖有相同時干支，卻為不同日干支（取得日期 2026-12-01）',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    {
      id: 'wikipedia-ja-najia',
      title: '日文維基百科「納甲」條',
      edition: 'revid 109936139；干支表標「唐・李淳風『周易元義』八卦六位図より」',
      locator: '十干、干支 兩段表格與十二支五行表',
      url: 'https://ja.wikipedia.org/wiki/納甲',
      excerpt: '乾 甲子 甲寅 甲辰 壬午 壬辰 壬戌（表中乾五爻作壬辰、離四爻作癸酉，判為該頁錯字）（取得日期 2026-12-01）',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    // ---- 梅花易數（meihua-v1）查證來源，3a Task 3，取得日期皆為 2026-12-02 ----
    {
      id: 'wikisource-meihua',
      title: '《梅花易數》（題邵雍撰）',
      edition: '維基文庫轉錄本，主頁 revid 2188971（含黃宗羲序）、卷一 revid 13881655、卷二 revid 1441921、卷三 revid 1441927；頁首未標底本。字形有簡轉繁痕跡（如「複」「逐」「雲」代「復」「遂」「云」，「克」不作「剋」）。卷一 2026 年 5 筆臨時帳號編輯經逐筆核對差異，只是改錯字、改簡體（已還原）與加空格，未動到本表引用的段落',
      locator: '卷一・象數易理篇之一（周易卦數、五行生克、八宮所屬五行、卦以八除、爻以六除、互卦起例、年月日時起例、物數占例、聲音占例、字占、一字占至十一字占）；卷一・象數易理篇之二（觀梅占、牡丹占、鄰夜扣門借物占、今日動靜如何、西林寺牌額占、老人有憂色占）；卷二・體用生克篇之一（占卜總決、先天後天論、卦斷遺論、體用總訣）；卷三・斷占總訣篇之一（體用動靜之訣）',
      url: 'https://zh.wikisource.org/wiki/梅花易數/卷一',
      excerpt: '年月日為上卦。年月日加時總數為下卦。又以年月日時總數取爻。／體克用，諸事吉；用克體，諸事凶。體生用，有耗失之患；用生體，有進益之喜。體用比和，則百事順遂。（取得日期 2026-12-02）',
      rights: '公版（PD-old）',
      verifiedAt: null
    },
    {
      id: 'ctext-meihua',
      title: '中國哲學書電子化計劃《梅花易數》',
      edition: 'ctext.org 維基區，書頁 res=724043 標「版本 故宮珍藏善本」，下分兩組卷一至卷三。第一組卷一（chapter=957339）只有篇目、沒有正文；第二組卷一（chapter=867487）有正文，但與維基文庫有相同的轉錄錯字（醜年、重幹、乎分、老人蟲），判為同一數位來源，不算獨立見證',
      locator: '第二組卷一 年月日時起例、觀梅占、牡丹占、鄰夜扣門借物占、今日動靜如何',
      url: 'https://ctext.org/wiki.pl?if=gb&chapter=867487',
      excerpt: '如子年一數，醜年二數，直至亥年十二數。（「醜」為「丑」之誤，與維基文庫同源；取得日期 2026-12-02）',
      rights: '原文公版',
      verifiedAt: null
    },
    {
      id: 'yejinjun-meihua',
      title: '葉勁君《現代圖解梅花易數》（節錄 PDF）',
      edition: '網路上的節錄 PDF（32 頁：扉頁、目錄、自序、第參章體用法與第陸章卦例法部分頁）；扉頁出版者空白，PDF 建立日期 2013-08-29。未含第貳章取卦法，故不能用來對照起卦規則',
      locator: '參 觀梅數預測體用法 頁 53–56（體用動靜之訣、體用）；陸 觀梅數預測卦例法 頁 95–98（觀梅占、牡丹占、夜叩門借物占）',
      url: 'https://s.web66.com.tw/_file/C11/115677/Dfile/1394526855279file.pdf',
      excerpt: '體用則論生剋，生體則吉，剋體則凶，比和則吉，不必論矣！（取得日期 2026-12-02）',
      rights: '受著作權保護，只引短句',
      verifiedAt: null
    },
    {
      id: 'epochtimes-meihua-2010',
      title: '大紀元〈梅花易數與鐵板神數〉',
      edition: '蓬萊子撰，大紀元 2010-11-18 發表（2013-10-19 更新）；報刊文章，非學術出版',
      locator: '「二、梅花易數取卦法」(1) 年月日時數目起卦、(2) 聲音數占；「三、解卦靠靈感與觸機及推理」(1) 觀梅占解卦',
      url: 'https://www.epochtimes.com/b5/10/11/18/n3088276.htm',
      excerpt: '或先聞聲數作上卦，後聞聲數作下卦。總和加時數除 6 求動爻。（取得日期 2026-12-02）',
      rights: '受著作權保護，只引短句',
      verifiedAt: null
    },
    // ---- 六十甲子籤（qian-60jiazi）對校來源，3b Task 1，取得日期皆為 2026-12-02 ----
    {
      id: 'donghai-tianshenggong-qian',
      title: '東海龍門天聖宮〈媽祖六十甲子靈籤〉逐籤頁',
      edition: '廟方網站逐籤頁 60 頁（索引頁 https://donghaimazu.com/fortune-stick/ ）。每頁列籤號、干支、詩四句、五行季節方位與五則典故標題。注意：第五籤網址為 fs05-2，fs05 實際顯示第六籤內容',
      locator: 'https://donghaimazu.com/post/fortune-sticks/fs01/ 至 fs60/（第五籤為 fs05-2/）',
      url: 'https://donghaimazu.com/fortune-stick/',
      excerpt: '日出便見風雲散／光明清淨照世間／一向前途通大道／萬事清吉保平安；屬金利秋宜其西方（第一籤，取得日期 2026-12-02）',
      rights: '籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取',
      verifiedAt: '2026-12-02'
    },
    {
      id: 'xinzhuang-dizangan-qian',
      title: '新莊地藏庵六十甲子籤（andyallaround.com 整理頁）',
      edition: '個人網站逐籤頁 60 頁，標示為新莊地藏庵版；每頁列籤號、干支、詩四句、五行季節方位，典故多半只列一則標題，第 19、20、25、27、50、56 籤未列典故標題',
      locator: 'https://andyallaround.com/60-01/ 至 60-60/',
      url: 'https://andyallaround.com/60-01/',
      excerpt: '日出便見風雲散／光明清淨照世間／一向前途通大道／萬事清吉保平安；屬金利秋　宜其西方（第一籤，取得日期 2026-12-02）',
      rights: '籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取',
      verifiedAt: '2026-12-02'
    },
    {
      id: 'wikipedia-jiaobei',
      title: '中文維基百科「筊杯」條',
      edition: '本任務（3b Task 2）未重新讀取條目，revid 未記錄',
      locator: '擲筊結果與機率的段落。注意：傳統機率（聖筊 1/2、笑筊與陰筊各 1/4）為假設，條目自注未必正確',
      url: 'https://zh.wikipedia.org/wiki/筊杯',
      excerpt: '',
      rights: 'CC BY-SA 4.0',
      verifiedAt: null
    },
    {
      id: 'shoushanyan-qian',
      title: '龜山壽山巖觀音寺解籤頁（未取得）',
      edition: '2026-12-02 以三組關鍵字搜尋，未找到該寺的線上籤詩列表頁或逐籤頁，本次沒有使用這個來源對校',
      locator: '',
      url: '',
      excerpt: '',
      rights: '',
      verifiedAt: null
    },
    // ---- 關帝一百籤（qian-guandi100）對校來源，3d Task 3，取得日期皆為 2026-12-02 ----
    {
      id: 'temple01-guandi100',
      title: '台灣好廟網〈關帝靈籤〉一百籤逐籤頁（底本）',
      edition: '網站逐籤頁 100 頁（索引頁 https://qiangua.temple01.com/qianshi.php?t=fs100 ）。每頁列宮位、等第、籤題、詩四句。2026-12-02 逐頁抓原始 HTML 以程式抽取。注意：第 14 籤宮位誤植為「乙下」、第 46 籤誤植為「戈己」（索引頁與逐籤頁皆同）',
      locator: 'https://qiangua.temple01.com/qianshi.php?t=fs100&s=N（N＝1–100，一籤一頁；籤號、籤題、宮位、等第在頁首籤詩框，詩四句在同框與「籤詩」段，兩處一致）',
      url: 'https://qiangua.temple01.com/qianshi.php?t=fs100',
      excerpt: '甲甲　大吉　漢高祖入關；巍巍獨步向雲間／玉殿千官第一班／富貴榮華天付汝／福如東海壽如山（第一籤，取得日期 2026-12-02）',
      rights: '籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取',
      verifiedAt: '2026-12-02'
    },
    {
      id: 'mikuang-guandi100',
      title: '覓光〈關聖帝君一百籤〉單頁',
      edition: '個人網站單頁收一百首，只有詩四句，無宮位、等第欄位與籤題。注意：「第 N 籤」小標題錯位一首（第一首與第二首都標第一籤，其後各首標號比實際少一），本專案一律以詩句內容對應籤號；與底本同源（含相同誤字，如第 13 籤「萬上頭上」、第 52 籤「寂廖」），不作為 verified 依據；仍列在 checkedAgainst 供查',
      locator: 'https://temple-in-taiwan.com/guansheng-100（全頁）',
      url: 'https://temple-in-taiwan.com/guansheng-100',
      excerpt: '巍巍獨步向雲間、玉殿千官第一班、富貴榮華天付汝、福如東海壽如山。（第一首，取得日期 2026-12-02）',
      rights: '籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取',
      verifiedAt: '2026-12-02'
    },
    {
      id: 'goodfate-guandi100',
      title: '流年知否〈關帝靈籤〉一百籤',
      edition: '總覽頁列籤號、等第、首句；逐籤頁列等第與詩四句，無宮位，標題只寫「關帝靈籤第 N 籤」。字形多見簡轉繁痕跡（如裡、隻、複、曆），比對時以字形對照表視為同字（見 qian-verification.md）。2026-12-02 逐頁抓原始 HTML 以程式抽取；本籤系唯一獨立對校來源',
      locator: 'https://goodfate.tw/oracle/guansheng/N（N＝1–100，一籤一頁；等第在頁首標題括號內，詩四句在「籤詩原文」框，原始 HTML 即有，非前端渲染；總覽 https://goodfate.tw/oracle/poems/guandi-100 ）',
      url: 'https://goodfate.tw/oracle/poems/guandi-100',
      excerpt: '上上；巍巍獨步向雲間，玉殿千官第一班；富貴榮華天付汝，福如東海壽如山。（第一籤，取得日期 2026-12-02）',
      rights: '籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取',
      verifiedAt: '2026-12-02'
    },
    {
      id: 'k366-guandi100',
      title: 'k366〈关帝灵签〉逐籤頁（簡體字，第三來源）',
      edition: '簡體字網站逐籤頁，列干支宮位、等第、典故與詩句。只用於個別疑點：第 14、46 籤宮位與第 50 籤第二句（1–50 只讀這三頁）。籤題寫法與底本不同（第 50 籤作「牛宏不听射牛」）',
      locator: 'https://m.k366.com/qian/lqgd_14.htm、lqgd_46.htm、lqgd_50.htm',
      url: 'https://m.k366.com/qian/lqgd_50.htm',
      excerpt: '戊癸　上吉；人说今年胜旧年，也须步步要周旋；一家和气多生福，萋菲谗言莫听偏。（第 50 籤，取得日期 2026-12-02）',
      rights: '籤詩為民間流傳公版文本；網站解說受著作權保護，本專案不取',
      verifiedAt: '2026-12-02'
    },
    // ---- 六爻取用神（yongshen-v1）來源，2b，取得日期皆為 2026-12-05 ----
    // 《增刪卜易》《火珠林》沿用上方 wikisource-zengshan-buyi、wikisource-huozhulin。
    // 研究報告：guanguan/docs/2026-12-05-yongshen-research.md。網路本引文都還沒對過刻本；對過的改掛下方「刻本影像」來源。
    {
      id: 'diancang-buzhi-zhengzong',
      title: '《卜筮正宗》（題王洪緒撰）',
      edition: '中華典藏網簡體排印本，未註底本；有「张果元／张星元」混用、「邪崇」等疑似錯字。所收《黃金策》各章大多只有賦文、沒有逐句直解，觀觀引《黃金策》一律寫「據《卜筮正宗》所收本」；提到《易林補遺》的主張一律寫「據《卜筮正宗》所述」。維基文庫光緒甲辰（1904）繁體刻本目前只錄了卷前，未能對照',
      locator: '中華典藏網分頁「卜筮正宗 一」（38411）、「卜筮正宗 三」（38413，含〈世應論用神第二〉）、「卜筮正宗 四」（38414，所收《黃金策》）、「卜筮正宗 五」（38415，第十七問）',
      url: 'https://www.diancang.xyz/xuanxuewushu/boshizhengzong/38413.html',
      excerpt: '世为自己，应作他人，世应相生相合是云宾主相投；世应相克相冲可见两情不睦（簡體原文；取得日期 2026-12-05）',
      rights: '原文公版；網站排版受著作權保護',
      verifiedAt: null
    },
    {
      id: 'ctext-yimao-5',
      title: '《易冒》卷之五（中國哲學書電子化計劃）',
      edition: 'ctext.org 維基區字符識別文字，有已知錯字；只逐頁讀，不批次下載',
      locator: '卷之五（chapter=966762）',
      url: 'https://ctext.org/wiki.pl?if=en&chapter=966762',
      excerpt: '然成卦之主，世應為重（取得日期 2026-12-05）',
      rights: '原文公版',
      verifiedAt: null
    },
    {
      id: 'shidian-yimao-2',
      title: '《易冒》卷二（識典古籍）',
      edition: '識典古籍字符識別文字，有已知錯字',
      locator: '卷二（book/NA06416）',
      url: 'https://www.shidianguji.com/book/NA06416/chapter/1m7f91rlc506j',
      excerpt: '互之为法，因飞伏变卦之内无用神而后求也（取得日期 2026-12-05）',
      rights: '原文公版；網站排版受著作權保護',
      verifiedAt: null
    },
    {
      id: 'fates-yongshen',
      title: '唯客學院（fates.cc）六爻用神教學頁（現代教學站）',
      edition: '現代教學站網頁，無紙本出版資訊；只放在「其他說法」，不當古籍依據',
      locator: '/buqua/analysis/yongshen/',
      url: 'https://fates.cc/buqua/analysis/yongshen/',
      excerpt: '官鬼代表管束我的力量，也就是職位（取得日期 2026-12-05）',
      rights: '受著作權保護，只引短句',
      verifiedAt: null
    },
    {
      id: 'tianjiyao-wiki',
      title: '天機爻 Wiki 占法速查頁（現代教學站）',
      edition: '現代教學站網頁，無紙本出版資訊；只放在「其他說法」，不當古籍依據',
      locator: '/yijing/divination-methods.html',
      url: 'https://wiki.tianjiyao.com/yijing/divination-methods.html',
      excerpt: '看对方心意重应爻，看感情实质重妻财（取得日期 2026-12-05）',
      rights: '受著作權保護，只引短句',
      verifiedAt: null
    },
    // ---- 六爻取用神（yongshen-v1）刻本影像，2026-12-06 對校 ----
    // 對校紀錄：guanguan/docs/2026-12-06-yongshen-collation.md（AI 研究代理逐頁讀掃描影像，一遍，未經人工複核；讀不清記 □）。
    // 只寫紀錄裡寫到的事；紀錄沒寫的欄位（如 rights）不填。verifiedAt 留 null：這是 AI 讀一遍，不是人工查證。
    {
      id: 'nlc-tianjin-zengshan-buyi-qing',
      title: '《增刪卜易》天津圖書館藏清刻本',
      edition: '天津圖書館藏清刻本，六卷六冊（編號 NLC892-GBZX0301014984），野鶴老人著，李文輝增刪。影像沒有寫刊刻年。每頁 PDF 是一整葉，解析度中等，有少數字讀不清。2026-12-06 由 AI 研究代理逐頁讀 Wikimedia Commons 掃描影像，一遍，未經人工複核',
      locator: '第1冊 PDF p27–28（卷一用神章第八，版心「卷一 十六」）；第2冊 PDF p23（飛伏神章）、p35（兩現章第三十二）；第3冊 PDF p22（千金賦章）、p24（卷三）；第4冊 PDF p31（發案掛榜章第五十三、廷試章第五十四）；第5冊 PDF p7（求財章第六十八）、p17–18（婚姻章第八十二）、p25（同舟共行章第九十三、行人章第九十四）；第6冊 PDF p3（疾病章，版心「卷六 二」）。Commons 檔名：NLC892-GBZX0301014984-293266（第1冊）、-293267（第2冊）、-293268（第3冊）、-293269（第4冊）、-293338（第5冊）、-293339（第6冊）',
      url: 'https://commons.wikimedia.org/wiki/File:NLC892-GBZX0301014984-293266_增刪卜易_六卷_第1冊.pdf',
      excerpt: '舍其休囚而用旺相舍其靜爻而用動爻舍其月破而用不破舍其旬空而用不空（兩現章，第2冊 PDF p35；讀影像日期 2026-12-06）',
      verifiedAt: null
    },
    {
      id: 'ntl-zengshan-buyi-minguo',
      title: '《增刪卜易》民國鉛印本（秦慎安校勘）',
      edition: '國立臺灣圖書館藏，秦慎安校勘，民國鉛印本：v.1（NTL-9900007896）、v.3（NTL-9900007897）。字很清楚。作清刻本的對照本，清刻本讀不清處據此本。2026-12-06 由 AI 研究代理逐頁讀 Wikimedia Commons 掃描影像，一遍，未經人工複核',
      locator: 'v.1 PDF p50（用神章，書頁 29）；v.3 PDF p33–34（婚姻章）',
      url: 'https://commons.wikimedia.org/wiki/File:NTL-9900007896_增刪卜易_v.1.pdf',
      excerpt: '大抵以財爻爲重他爻爲附和耳黃金策曰應爲百歲之妻重應而不重財謬也（婚姻章，v.3 PDF p34；讀影像日期 2026-12-06）。v.3：https://commons.wikimedia.org/wiki/File:NTL-9900007897_增刪卜易_v.3.pdf',
      verifiedAt: null
    },
    {
      id: 'harvard-buzhi-zhengzong-1787',
      title: '《卜筮正宗全書》金閶綠蔭堂藏板，乾隆丁未（1787）',
      edition: '哈佛燕京圖書館藏《卜筮正宗全書》十四卷，金閶綠蔭堂藏板，乾隆丁未（1787）。卷三署「古吳洞庭西山王維德洪緒著」。每頁 PDF 是一個對開，非常清楚。2026-12-06 由 AI 研究代理逐頁讀掃描影像，一遍，未經人工複核',
      locator: 'v.1 PDF p28（卷一用神不上卦訣、原神歌）；v.2 PDF p4–5（卷三用神分類定例第一、世應論用神第二）、p21–22（卷三辯易林補遺應爲他人之謬）；v.6 PDF p60（卷十四十八問答第十七問）。Commons 檔名：「Harvard drs 53238001 卜筮正宗全書 v.1叙、目錄、卷之一、卷之二.pdf」「…v.2卷之三、卷之四.pdf」「…v.6卷之十三、卷之十四.pdf」',
      url: 'https://iiif.lib.harvard.edu/manifests/view/drs:53238001',
      excerpt: '舍其閒爻而用持世舍其無權而用月日舍其安靜而用動搖舍其不破而用月破舍其不空而用旬空（第十七問，v.6 PDF p60；讀影像日期 2026-12-06）',
      verifiedAt: null
    },
    {
      id: 'ggzbck421-huozhulin-1824',
      title: '《火珠林》道光四年（1824）程芝雲校正本',
      edition: '故宮珍本叢刊第421冊所收本。題「火珠林 麻衣道者著 休陽程…校正」；跋署道光四年（1824）程芝雲識，版心「漢鏡齋」。2026-12-06 由 AI 研究代理逐頁讀 Wikimedia Commons 掃描影像，一遍，未經人工複核',
      locator: '火珠林在 PDF 第152頁到約第185頁；p155（世應相克、公私用事）、p156、p161（占婚姻）、p166（占賊盜段）',
      url: 'https://commons.wikimedia.org/wiki/File:GGZBCK421_訂正選擇神煞起例二例_六壬眎斯_鼎鍥卜筮鬼谷源流斷易天機大全_火珠林_奇門卜筮_四季開門.pdf',
      excerpt: '世爻乃我家情由 應爻爲彼之事理（世應相克，PDF p155；讀影像日期 2026-12-06）',
      verifiedAt: null
    },
    {
      id: 'cadal-yimao-3',
      title: '《易冒》CADAL 掃描本（三）',
      edition: 'CADAL（北京大學）掃描本，《易冒（三）》djvu，程良玉撰。本冊收卷五，djvu 第85頁有「易冒卷之五終」。2026-12-06 由 AI 研究代理逐頁讀 Wikimedia Commons 掃描影像，一遍，未經人工複核',
      locator: 'djvu p6–7（卷五類總章，版心「卷五 類總」）',
      url: 'https://commons.wikimedia.org/wiki/File:CADAL02055509_易冒（三）.djvu',
      excerpt: '然成卦之主世應爲重（djvu p6；讀影像日期 2026-12-06）',
      verifiedAt: null
    }
  ];
})();
