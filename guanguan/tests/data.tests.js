T.suite('data', async () => {
  const L = (window.GG && GG.HEXAGRAMS) ? GG.HEXAGRAMS.list : [];
  await T.check('64 卦齊全，文王序 1–64', () => {
    T.eq(L.length, 64);
    T.deepEq(L.map(h => h.number), Array.from({ length: 64 }, (_, i) => i + 1));
  });
  await T.check('binary 涵蓋全部 64 種且唯一', () => {
    L.forEach(h => T.ok(/^[01]{6}$/.test(h.binary), 'binary ' + h.binary));
    T.eq(new Set(L.map(h => h.binary)).size, 64);
  });
  await T.check('每卦六爻，position 1–6，原文與白話不空', () => L.forEach(h => {
    T.deepEq(h.lines.map(l => l.position), [1, 2, 3, 4, 5, 6], h.name);
    h.lines.forEach(l => T.ok(l.original && l.literal, h.name + ' 第' + l.position + '爻'));
    T.ok(h.judgment.original && h.judgment.literal, h.name + ' 卦辭');
  }));
  await T.check('只有乾坤有用九/用六', () => L.forEach(h => {
    if (h.number === 1) T.eq(h.yong.label, '用九');
    else if (h.number === 2) T.eq(h.yong.label, '用六');
    else T.eq(h.yong, null, h.name);
  }));
  await T.check('需=111010=第5卦，上坎下乾', () => {
    const h = L.find(x => x.binary === '111010');
    T.eq(h.number, 5); T.eq(h.upper, '坎'); T.eq(h.lower, '乾');
  });
  await T.check('上下卦與 binary 一致', () => {
    const TRI = { '111': '乾', '110': '兌', '101': '離', '100': '震', '011': '巽', '010': '坎', '001': '艮', '000': '坤' };
    L.forEach(h => {
      T.eq(TRI[h.binary.slice(0, 3)], h.lower, h.name + ' 下卦');
      T.eq(TRI[h.binary.slice(3)], h.upper, h.name + ' 上卦');
    });
  });
  await T.check('卦名用「無妄」，經文原文保留通行本「无」', () => {
    T.eq(L[24].name, '無妄');
    T.ok(L[24].fullName.indexOf('無妄') >= 0, 'fullName ' + L[24].fullName);
    T.ok(L.every(h => h.name.indexOf('无') < 0 && h.fullName.indexOf('无') < 0), '卦名不應有「无」');
    T.ok(L[0].lines[2].original.indexOf('无咎') >= 0, '乾九三原文應保留「无咎」');
  });
  await T.check('provenance:原文狀態合法、白話為 draft、來源存在', () => L.forEach(h => {
    T.ok(['pending', 'verified', 'disputed'].indexOf(h.provenance.original.status) >= 0, h.name);
    T.eq(h.provenance.literal.status, 'draft', h.name);
    T.ok(GG.SOURCES.some(s => s.id === h.provenance.original.sourceId), h.name + ' sourceId');
  }));
  await T.check('CONFIG 齊全', () => {
    T.eq(GG.CONFIG.storageKey, 'guanguan_readings_v1');
    T.eq(GG.CONFIG.stamp, 'v0.1 試玩版·規則待查證');
    T.eq(GG.CONFIG.similarThreshold, 0.6);
    T.eq(GG.CONFIG.similarWindowHours, 24);
    T.ok(GG.CONFIG.riskKeywords.length > 10);
  });
});
