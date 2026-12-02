// 擲筊：資料常數、單次擲筊（注入亂數）、10 萬次模擬分布、實體筊杯手動輸入、info 查詢
T.suite('jiaobei', async () => {
  const fixed = bytes => n => Uint8Array.from(bytes.slice(0, n));
  await T.check('GG.JIAOBEI 三種結果、說明文字與來源', () => {
    const J = GG.JIAOBEI;
    T.ok(J, 'GG.JIAOBEI 未載入');
    T.deepEq(J.results, [
      { id: 'sheng', name: '聖筊', faces: '一平一凸', meaning: '允、同意', icon: 'jiaobeiSheng' },
      { id: 'xiao', name: '笑筊', faces: '兩平', meaning: '不明，或請再想清楚', icon: 'jiaobeiXiao' },
      { id: 'yin', name: '陰筊', faces: '兩凸', meaning: '否、不允', icon: 'jiaobeiYin' }
    ]);
    T.eq(J.oddsNote, '程式依傳統假設：聖筊 1/2、笑筊與陰筊各 1/4；實體筊杯受形狀與地面影響，未見實測研究。');
    T.eq(J.yesNoHint, '擲筊只回答可或不可，請把問題寫成是非題。');
    T.eq(J.sourceId, 'wikipedia-jiaobei');
    T.ok(GG.SOURCES.some(s => s.id === J.sourceId), '來源表沒有 wikipedia-jiaobei');
  });
  await T.check('toss:每片取最低位元（奇＝平、偶＝凸），四種組合對應三種結果', () => {
    T.deepEq(GG.jiaobei.toss(fixed([1, 0])), { pieces: ['flat', 'round'], result: 'sheng' });
    T.deepEq(GG.jiaobei.toss(fixed([2, 3])), { pieces: ['round', 'flat'], result: 'sheng' });
    T.deepEq(GG.jiaobei.toss(fixed([1, 255])), { pieces: ['flat', 'flat'], result: 'xiao' });
    T.deepEq(GG.jiaobei.toss(fixed([0, 254])), { pieces: ['round', 'round'], result: 'yin' });
  });
  await T.check('toss 預設用 crypto，10 萬次：聖 1/2、笑 1/4、陰 1/4，各在 ±1% 內', () => {
    const N = 100000, cnt = { sheng: 0, xiao: 0, yin: 0 };
    for (let i = 0; i < N; i++) {
      const t = GG.jiaobei.toss();
      T.eq(t.pieces.length, 2);
      cnt[t.result]++;
    }
    T.eq(cnt.sheng + cnt.xiao + cnt.yin, N, '有未知結果');
    const exp = { sheng: 0.5, xiao: 0.25, yin: 0.25 };
    Object.keys(exp).forEach(k => T.ok(Math.abs(cnt[k] / N - exp[k]) < 0.01, k + ' 比例 ' + cnt[k] / N));
  });
  await T.check('fromResult:實體筊杯手動輸入，pieces 為 null', () => {
    ['sheng', 'xiao', 'yin'].forEach(k => T.deepEq(GG.jiaobei.fromResult(k), { pieces: null, result: k }));
  });
  await T.check('fromResult 拒絕未知值', () => {
    T.throws(() => GG.jiaobei.fromResult('li'));
    T.throws(() => GG.jiaobei.fromResult(''));
    T.throws(() => GG.jiaobei.fromResult(undefined));
    T.throws(() => GG.jiaobei.fromResult('SHENG'));
  });
  await T.check('info 回 GG.JIAOBEI.results 的對應一筆，未知值丟錯', () => {
    GG.JIAOBEI.results.forEach(x => T.deepEq(GG.jiaobei.info(x.id), x));
    T.throws(() => GG.jiaobei.info('li'));
  });
});
