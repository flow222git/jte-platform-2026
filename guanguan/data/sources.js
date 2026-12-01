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
      edition: '尚未選定版本（Task 9 補）',
      locator: '卷四・考變占',
      url: '',
      excerpt: '',
      rights: '公版',
      verifiedAt: null
    }
  ];
})();
