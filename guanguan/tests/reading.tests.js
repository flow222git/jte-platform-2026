T.suite('reading', async () => {
  const XU = [[3, 2, 2], [3, 2, 2], [3, 2, 2], [3, 3, 2], [3, 2, 2], [3, 3, 2]]; // [7,7,7,8,7,8] 需
  const base = () => ({
    question: '  我該不該接這個合作  ', askedAt: '2026-12-01T03:00:00.000Z', castAt: '2026-12-01T03:05:00.000Z',
    timezone: 'Asia/Taipei', timePrecision: 'exact', castMethod: 'crypto', coins: XU.map(c => c.slice()),
    watch: { until: '2026-12-31', criteria: ' 對方月底前回覆 ' }, id: 'gg-test', now: '2026-12-01T03:05:01.000Z'
  });
  await T.check('create 組出完整紀錄', () => {
    const r = GG.reading.create(base());
    T.eq(r.id, 'gg-test'); T.eq(r.schema, 1); T.eq(r.question, '我該不該接這個合作');
    T.eq(r.askedAt, '2026-12-01T03:00:00.000Z'); T.eq(r.castAt, '2026-12-01T03:05:00.000Z');
    T.eq(r.timezone, 'Asia/Taipei'); T.eq(r.timePrecision, 'exact'); T.eq(r.castMethod, 'crypto');
    T.deepEq(r.lines, [7, 7, 7, 8, 7, 8]); T.eq(r.primaryHex, 5); T.deepEq(r.movingLines, []); T.eq(r.changedHex, null);
    T.eq(r.ruleSetVersion, 'zhuxi-v1'); T.eq(r.ruleTrace.ruleId, 'ZX-0'); T.eq(r.dataVersion, GG.HEXAGRAMS.version);
    T.deepEq(r.riskFlags, []); T.deepEq(r.watch, { until: '2026-12-31', criteria: '對方月底前回覆' });
    T.deepEq(r.followups, []); T.eq(r.slip, null); T.eq(r.createdAt, '2026-12-01T03:05:01.000Z');
  });
  await T.check('watch 留空時為空物件', () => {
    const i = base(); delete i.watch;
    T.deepEq(GG.reading.create(i).watch, {});
    const j = base(); j.watch = { until: '', criteria: '   ' };
    T.deepEq(GG.reading.create(j).watch, {});
  });
  await T.check('自動標記高風險', () => {
    const i = base(); i.question = '這個手術要不要做';
    T.deepEq(GG.reading.create(i).riskFlags, ['手術']);
  });
  await T.check('空問題、錯誤 castMethod 會被拒絕', () => {
    const i = base(); i.question = '   '; T.throws(() => GG.reading.create(i));
    const j = base(); j.castMethod = 'magic'; T.throws(() => GG.reading.create(j));
  });
  await T.check('不共用輸入陣列', () => {
    const i = base(); const r = GG.reading.create(i);
    i.coins[0][0] = 2; T.eq(r.coins[0][0], 3);
  });
  await T.check('沒給 id 時自動產生 gg- 開頭', () => {
    const i = base(); delete i.id;
    const a = GG.reading.create(i), b = GG.reading.create(i);
    T.ok(/^gg-[0-9a-f]{12}$/.test(a.id), a.id); T.ok(a.id !== b.id);
  });
  await T.check('anchor:零動顯示本卦全名與卦辭原文', () => {
    const r = GG.reading.create(base()), a = GG.reading.anchor(r);
    T.eq(a.title, GG.hex.byNumber(5).fullName + '（六爻不變）');
    T.eq(a.original, GG.hex.byNumber(5).judgment.original);
    T.eq(a.literal, GG.hex.byNumber(5).judgment.literal);
  });
  await T.check('anchor:有動爻顯示「本卦 之 之卦」與主讀經文', () => {
    const i = base(); i.coins = [[3, 3, 3], [3, 2, 2], [3, 2, 2], [3, 3, 2], [3, 2, 2], [3, 3, 2]]; // 初爻動
    const r = GG.reading.create(i), a = GG.reading.anchor(r);
    T.eq(a.title, GG.hex.byNumber(5).fullName + ' 之 ' + GG.hex.byNumber(r.changedHex).fullName);
    T.eq(a.original, GG.hex.byNumber(5).lines[0].original);
    T.eq(a.literal, GG.hex.byNumber(5).lines[0].literal);
    T.ok(a.literal && a.literal !== a.original, '白話應存在且不同於原文');
  });
  await T.check('anchor:三爻變不標主從時，取第一讀（本卦卦辭）', () => {
    const i = base(); i.coins = [[3, 3, 3], [3, 3, 3], [3, 3, 3], [3, 3, 2], [3, 2, 2], [3, 3, 2]]; // [9,9,9,8,7,8]
    const r = GG.reading.create(i), a = GG.reading.anchor(r);
    T.eq(r.ruleTrace.ruleId, 'ZX-3');
    T.ok(r.ruleTrace.readings.every(x => !x.primary), '三爻變不應有主讀');
    T.eq(a.title, GG.hex.byNumber(5).fullName + ' 之 ' + GG.hex.byNumber(r.changedHex).fullName);
    T.eq(a.original, GG.hex.byNumber(5).judgment.original);
    T.eq(a.label, GG.hex.byNumber(5).name + '・' + GG.hex.text(5, 'judgment').label);
    T.eq(a.literal, GG.hex.byNumber(5).judgment.literal);
  });
});
