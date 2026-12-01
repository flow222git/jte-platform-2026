// 觀觀可調設定（canonical）。改字表或門檻只改這裡。
(() => {
  const GG = window.GG = window.GG || {};
  GG.CONFIG = {
    storageKey: 'guanguan_readings_v1',
    stamp: 'v0.1 試玩版·規則待查證',
    riskKeywords: ['病', '醫', '健康', '身體', '住院', '症狀', '手術', '開刀', '藥', '治療', '診斷', '懷孕', '癌',
      '官司', '訴訟', '律師', '法院', '股票', '投資', '基金', '期貨', '加密貨幣', '比特幣',
      '借錢', '貸款', '債'],
    // 判讀頁經文前固定顯示的框架說明。
    frameNote: '以下是傳統易學框架中的可能性；之卦是趨向，不是必然結果。',
    riskNotice: '這類決定請以現實證據與專業意見為準；卦象只提供傳統框架中的參考。',
    similarThreshold: 0.6,
    similarWindowHours: 24
  };
})();
