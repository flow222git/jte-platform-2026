T.suite('rules-zhuxi-v1', async () => {
  const R = v => GG.rules.zhuxiV1(GG.hex.analyze(v));
  await T.check('ZX-0 零動讀本卦卦辭', () => {
    const r = R([7, 7, 7, 8, 7, 8]);
    T.eq(r.ruleId, 'ZX-0'); T.deepEq(r.readings, [{ hex: 5, kind: 'judgment', primary: true }]);
  });
  await T.check('ZX-1 一動讀該爻', () => {
    const r = R([7, 7, 9, 8, 7, 8]);
    T.eq(r.ruleId, 'ZX-1'); T.deepEq(r.readings, [{ hex: 5, kind: 'line', position: 3, primary: true }]);
  });
  await T.check('ZX-2 二動讀兩爻，上爻為主', () => {
    const r = R([9, 7, 7, 8, 9, 8]);
    T.eq(r.ruleId, 'ZX-2');
    T.deepEq(r.readings, [{ hex: 5, kind: 'line', position: 5, primary: true }, { hex: 5, kind: 'line', position: 1, primary: false }]);
  });
  await T.check('ZX-3 本卦為貞、之卦為悔，不標主從（前十卦主貞後十卦主悔尚未實作）', () => {
    const a = GG.hex.analyze([9, 9, 9, 8, 7, 8]), r = GG.rules.zhuxiV1(a);
    T.eq(r.ruleId, 'ZX-3');
    T.deepEq(r.readings, [{ hex: 5, kind: 'judgment', primary: false, role: '貞' }, { hex: a.changed, kind: 'judgment', primary: false, role: '悔' }]);
    T.eq(GG.rules.ZHUXI_V1_META.find(m => m.id === 'ZX-3').text,
      '三爻變：讀本卦與之卦的卦辭，本卦為貞、之卦為悔；原典「前十卦主貞，後十卦主悔」尚未實作，故不標主從。');
  });
  await T.check('ZX-4 讀之卦兩不變爻，下爻為主', () => {
    const a = GG.hex.analyze([9, 9, 9, 6, 7, 8]), r = GG.rules.zhuxiV1(a);
    T.eq(r.ruleId, 'ZX-4');
    T.deepEq(r.readings, [{ hex: a.changed, kind: 'line', position: 5, primary: true }, { hex: a.changed, kind: 'line', position: 6, primary: false }]);
  });
  await T.check('ZX-5 讀之卦唯一不變爻', () => {
    const a = GG.hex.analyze([9, 9, 9, 6, 9, 8]), r = GG.rules.zhuxiV1(a);
    T.eq(r.ruleId, 'ZX-5'); T.deepEq(r.readings, [{ hex: a.changed, kind: 'line', position: 6, primary: true }]);
  });
  await T.check('ZX-6 乾全動讀用九、坤全動讀用六', () => {
    T.deepEq(R([9, 9, 9, 9, 9, 9]).readings, [{ hex: 1, kind: 'yong', primary: true }]);
    T.deepEq(R([6, 6, 6, 6, 6, 6]).readings, [{ hex: 2, kind: 'yong', primary: true }]);
  });
  await T.check('ZX-6 其他卦全動讀之卦卦辭（需→晉）', () => {
    const a = GG.hex.analyze([9, 9, 9, 6, 9, 6]), r = GG.rules.zhuxiV1(a);
    T.eq(r.ruleId, 'ZX-6'); T.eq(a.changed, 35);
    T.deepEq(r.readings, [{ hex: 35, kind: 'judgment', primary: true }]);
  });
  await T.check('規則集標記與追蹤', () => {
    const r = R([9, 7, 7, 8, 9, 8]);
    T.eq(r.ruleSetId, 'zhuxi-v1'); T.eq(r.status, 'pending');
    T.deepEq(r.trace, { movingCount: 2, moving: [1, 5], primary: 5, changed: r.trace.changed });
    T.eq(GG.rules.ZHUXI_V1_META.length, 7);
    GG.rules.ZHUXI_V1_META.forEach(m => { T.eq(m.status, 'pending'); T.eq(m.sourceId, 'zhuxi-qimeng-kaobianzhan'); });
  });
  await T.check('每條讀法都取得到經文', () => {
    T.allLineSets().forEach(v => R(v).readings.forEach(x => GG.hex.text(x.hex, x.kind, x.position)));
  });
  await T.check('與 ven-i focusRule 對照：4096 組合讀法一致', () => {
    const KIND = { '卦辭': 'judgment', '爻辭': 'line', '用九': 'yong', '用六': 'yong' };
    // 刻意偏離：三爻變時 ven-i 把本卦標為主讀，但朱熹原文是「前十卦主貞，後十卦主悔」，
    // 觀觀尚未實作這條，所以兩讀都不標主從。三爻變的情況只比讀哪些經文，不比 primary。
    const norm = (rs, n) => rs.map(x => [x.hexName, x.kind, x.position || 0, n === 3 ? '-' : x.primary].join('|')).sort();
    T.allLineSets().forEach(v => {
      const r = R(v), ol = VENI_ORACLE.toOracleLines(v);
      const ben = VENI_ORACLE.buildHex(ol), bian = VENI_ORACLE.transformedHex(ol);
      const o = VENI_ORACLE.focusRule(ol, ben, bian);
      const theirs = o.reads.map(x => ({ hexName: x.hex, kind: KIND[x.type], position: x.pos, primary: o.reads.length === 1 ? true : !!x.primary }));
      const ours = r.readings.map(x => ({ hexName: GG.hex.byNumber(x.hex).name, kind: x.kind, position: x.position, primary: x.primary }));
      const n = r.trace.movingCount;
      T.deepEq(norm(ours, n), norm(theirs, n), 'reads ' + v);
    });
  });
});
