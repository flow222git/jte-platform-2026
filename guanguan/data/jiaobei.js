// 擲筊資料（canonical）。三種結果的名稱、兩片的面、傳統意義與機率說明，畫面照用，不在頁內另寫。
// 機率是傳統假設（每片平／凸各 1/2、兩片獨立），不是實測；來源見 GG.SOURCES 的 wikipedia-jiaobei。
(() => {
  const GG = window.GG = window.GG || {};
  GG.JIAOBEI = {
    results: [
      { id: 'sheng', name: '聖筊', faces: '一平一凸', meaning: '允、同意', icon: 'jiaobeiSheng' },
      { id: 'xiao', name: '笑筊', faces: '兩平', meaning: '不明，或請再想清楚', icon: 'jiaobeiXiao' },
      { id: 'yin', name: '陰筊', faces: '兩凸', meaning: '否、不允', icon: 'jiaobeiYin' }
    ],
    oddsNote: '程式依傳統假設：聖筊 1/2、笑筊與陰筊各 1/4；實體筊杯受形狀與地面影響，未見實測研究。',
    yesNoHint: '擲筊只回答可或不可，請把問題寫成是非題。',
    sourceId: 'wikipedia-jiaobei'
  };
})();
