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
    }
  ];
})();
