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
    }
  ];
})();
