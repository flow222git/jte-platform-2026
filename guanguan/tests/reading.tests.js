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
  await T.check('create 存入納甲快照，與直接呼叫 chart 一致', () => {
    const r = GG.reading.create(base());
    const p = GG.cal.pillars(Date.parse('2026-12-01T03:05:00.000Z'), 'Asia/Taipei', '23');
    const c = GG.najia.chart(GG.hex.analyze(r.lines), p);
    T.ok(r.najia, '應有 najia'); T.eq(r.najiaError, undefined);
    T.eq(r.najia.calendarVersion, p.calendarVersion);
    T.deepEq(r.najia.boundary, p.boundary);
    T.eq(r.najia.ruleSetVersion, 'najia-v1');
    T.deepEq(r.najia.lines, c.lines); T.deepEq(r.najia.pillars, c.pillars);
    T.deepEq(r.najia.palace, c.palace); T.deepEq(r.najia.voidBranches, c.voidBranches);
    T.deepEq(r.najia.ruleTrace, c.ruleTrace);
    T.eq(r.najia.hidden.length, c.hidden.length);
    r.najia.hidden.forEach((h, i) => {
      const { flyingStem, flyingBranch, ...rest } = h;
      T.deepEq(rest, c.hidden[i]);
      T.eq(flyingStem, c.lines[h.position - 1].stem); T.eq(flyingBranch, c.lines[h.position - 1].branch);
    });
    T.eq(r.ziRule, '23'); T.eq(r.intentAt, undefined); T.eq(r.intentPrecision, undefined);
  });
  await T.check('伏神帶飛神干支（天風姤：妻財伏於二爻辛亥下）', () => {
    const i = base(); i.coins = [[3, 3, 2], [3, 2, 2], [3, 2, 2], [3, 2, 2], [3, 2, 2], [3, 2, 2]]; // [8,7,7,7,7,7] 姤
    const r = GG.reading.create(i);
    const h = r.najia.hidden.find(x => x.relative === '妻財');
    T.eq(h.position, 2); T.eq(h.stem + h.branch, '甲寅'); T.eq(h.flyingStem + h.flyingBranch, '辛亥');
  });
  await T.check('ziRule 改變日柱（台北 23:30）', () => {
    const i = base(); i.castAt = '2026-12-01T15:30:00.000Z'; // 台北 12/01 23:30
    const a = GG.reading.create(i);
    i.ziRule = '00'; const b = GG.reading.create(i);
    T.eq(a.ziRule, '23'); T.eq(b.ziRule, '00');
    T.ok(a.najia.pillars.day !== b.najia.pillars.day, a.najia.pillars.day + ' vs ' + b.najia.pillars.day);
    T.eq(b.najia.pillars.ziRule, '00');
  });
  await T.check('起心動念時間與精確度', () => {
    const i = base(); i.intentAt = '2026-11-20T02:00:00.000Z';
    const r = GG.reading.create(i);
    T.eq(r.intentAt, '2026-11-20T02:00:00.000Z'); T.eq(r.intentPrecision, 'approx');
    i.intentPrecision = 'exact'; T.eq(GG.reading.create(i).intentPrecision, 'exact');
    i.intentPrecision = 'weird'; T.eq(GG.reading.create(i).intentPrecision, 'approx');
  });
  await T.check('範圍外或時區無效不丟錯，只存 najiaError', () => {
    const i = base(); i.castAt = '1850-01-01T00:00:00.000Z';
    const r = GG.reading.create(i);
    T.eq(r.najia, null); T.ok(typeof r.najiaError === 'string' && r.najiaError.length > 0, r.najiaError);
    T.eq(r.primaryHex, 5);
    const j = base(); j.timezone = 'Not/AZone';
    const s = GG.reading.create(j);
    T.eq(s.najia, null); T.ok(typeof s.najiaError === 'string' && s.najiaError.length > 0);
  });
  await T.check('舊紀錄（沒有 najia）anchor 照常', () => {
    const r = GG.reading.create(base());
    delete r.najia; delete r.ziRule; delete r.intentAt; delete r.intentPrecision;
    const a = GG.reading.anchor(r);
    T.eq(a.title, GG.hex.byNumber(5).fullName + '（六爻不變）');
  });
});
