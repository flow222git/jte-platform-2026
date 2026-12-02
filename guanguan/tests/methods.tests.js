// 方法註冊表：描述、紀錄摘要、AI 事實介面
T.suite('methods', async () => {
  const COIN = { 6: [2, 2, 2], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
  const NOW = '2026-12-01T00:00:00.000Z';
  const liuyao = lines => GG.reading.create({
    question: '年底前要不要接合作', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', castMethod: 'crypto',
    coins: lines.map(v => COIN[v].slice()), id: 'gg-secret-id', now: NOW
  });
  const meihua = (mi) => GG.reading.createMeihua({
    question: '這件事怎麼看', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', meihuaInput: mi, id: 'gg-secret-id', now: NOW
  });
  const M = GG.methods;

  await T.check('註冊表有 liuyao 與 meihua，欄位齊全', () => {
    T.deepEq(GG.METHODS.map(m => m.id), ['liuyao', 'meihua']);
    GG.METHODS.forEach(m => {
      T.ok(m.name && m.family && m.status === 'live', m.id);
      T.ok(Array.isArray(m.goodFor) && m.goodFor.length >= 1 && m.goodFor.length <= 3, m.id + ' goodFor');
      T.ok(m.goodFor.every(s => typeof s === 'string' && s.length > 0));
      T.ok(Array.isArray(m.castOptions) && m.castOptions.length >= 2);
    });
    T.deepEq(GG.METHODS[0].castOptions.map(o => o.id), ['coins', 'yarrow']);
    T.deepEq(GG.METHODS[1].castOptions.map(o => o.id), ['time', 'numbers']);
    T.ok(GG.METHODS_NOTE.length > 0);
    T.ok(/1\/16/.test(GG.CAST_ODDS_NOTE) && /3\/16/.test(GG.CAST_ODDS_NOTE) && /1\/8/.test(GG.CAST_ODDS_NOTE) && /3\/8/.test(GG.CAST_ODDS_NOTE));
  });

  await T.check('梅花時間說明：起卦時間鎖定按下當下；蓍草有一行機率對照', () => {
    T.ok(!/改了起卦時間|改過的時間/.test(GG.MEIHUA_NOTES.time) && /按下起卦的那一刻/.test(GG.MEIHUA_NOTES.time));
    T.ok(/1\/16/.test(GG.YARROW_ODDS_LINE) && /1\/8/.test(GG.YARROW_ODDS_LINE) && !/靈驗|準確/.test(GG.YARROW_ODDS_LINE));
  });

  await T.check('文案不講靈驗', () => {
    const all = GG.METHODS.flatMap(m => m.goodFor).concat([GG.METHODS_NOTE, GG.CAST_ODDS_NOTE]).join('');
    T.ok(!/靈驗|準確|必然|一定會/.test(all));
  });

  await T.check('get 與 methodOf（舊紀錄缺 method 視為 liuyao）', () => {
    T.eq(M.get('meihua').name, '梅花易數');
    T.eq(M.get('nope'), null);
    T.eq(M.methodOf({}), 'liuyao');
    T.eq(M.methodOf({ method: 'meihua' }), 'meihua');
    const old = liuyao([7, 7, 7, 8, 8, 8]); delete old.method; delete old.castTool;
    T.eq(M.summary(old).methodName, '六爻');
  });

  await T.check('六爻 summary', () => {
    const r = liuyao([9, 7, 7, 8, 8, 8]);
    const s = M.summary(r);
    T.eq(s.methodName, '六爻'); T.eq(s.castAt, r.castAt);
    T.deepEq(s.anchor, (({ title, label, original }) => ({ title, label, original }))(GG.reading.anchor(r)));
    T.eq(typeof s.core, 'string'); T.ok(s.core.length > 0);
    T.ok(s.sources.length >= 1 && s.sources.every(x => typeof x === 'string'));
  });

  await T.check('梅花 summary 寫體用關係', () => {
    const r = meihua({ method: 'numbers', numbers: [2, 3] });
    const c = r.meihua, s = M.summary(r);
    const relName = GG.MEIHUA.relations.find(x => x.id === c.relation).name;
    T.eq(s.methodName, '梅花易數'); T.eq(s.castAt, r.castAt);
    T.eq(s.core, '體' + c.ti + c.tiElement + '、用' + c.yong + c.yongElement + '，' + relName);
    T.ok(s.anchor.title.indexOf(GG.hex.byNumber(r.primaryHex).fullName) === 0);
    T.ok(s.anchor.title.indexOf(GG.hex.byNumber(r.changedHex).fullName) > 0);
    T.ok(s.anchor.label && s.anchor.original);
    T.ok(s.sources.indexOf('wikisource-meihua') >= 0);
  });

  await T.check('六爻 aiFacts 與 buildRequest 的 cast/readings/najia 相同', () => {
    const r = liuyao([6, 7, 7, 9, 8, 8]);
    const f = M.aiFacts(r), q = GG.ai.buildRequest(r);
    T.deepEq(f.cast, q.cast); T.deepEq(f.readings, q.readings);
    T.eq(f.method, 'liuyao');
  });

  await T.check('梅花 aiFacts 欄位齊全且不含個資', () => {
    const r = meihua({ method: 'time' });
    const c = r.meihua, f = M.aiFacts(r);
    T.eq(f.method, 'meihua'); T.eq(f.castBy, 'time');
    T.eq(f.primary.number, r.primaryHex); T.eq(f.mutual.number, c.mutualHex); T.eq(f.changed.number, r.changedHex);
    T.eq(f.movingLine, c.moving);
    T.deepEq(f.ti, { trigram: c.ti, element: c.tiElement });
    T.deepEq(f.yong, { trigram: c.yong, element: c.yongElement });
    T.eq(f.relation, GG.MEIHUA.relations.find(x => x.id === c.relation).name);
    const rel = GG.MEIHUA.relations.find(x => x.id === c.relation);
    T.deepEq(f.relationQuote, { original: rel.quote.original, status: rel.status, sourceId: rel.quote.sourceId });
    T.eq(f.readings.length, 2);
    T.eq(f.readings[0].label, '卦辭'); T.eq(f.readings[1].primary, true);
    f.readings.forEach(x => T.ok(['verified', 'disputed', 'pending'].indexOf(x.textStatus) >= 0));
    const j = JSON.stringify(f);
    ['gg-secret-id', NOW, r.question, 'Asia/Taipei', 'createdAt', 'timezone', 'castAt'].forEach(k => T.ok(j.indexOf(k) < 0, '含 ' + k));
    const lj = JSON.stringify(M.aiFacts(liuyao([7, 7, 7, 7, 7, 9])));
    T.ok(lj.indexOf('gg-secret-id') < 0 && lj.indexOf('createdAt') < 0);
  });

  await T.check('梅花 aiFacts：數字起卦、沒有引文時不帶 relationQuote', () => {
    const r = meihua({ method: 'numbers', numbers: [5, 9] });
    T.eq(M.aiFacts(r).castBy, 'numbers');
    const saved = GG.MEIHUA.relations;
    // relations 已凍結；用淺拷貝紀錄模擬不存在的關係 id
    const fake = JSON.parse(JSON.stringify(r)); fake.meihua.relation = 'unknown-rel';
    const f = M.aiFacts(fake);
    T.ok(!('relationQuote' in f));
    T.ok(saved.length === 5);
  });
});
