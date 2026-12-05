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
  const yl = value => ({ value, changes: [] });
  const YAR = () => [7, 7, 9, 8, 6, 8].map(v => yl(v));
  await T.check('create:不帶 castTool 時為 coins/liuyao,無 yarrow 欄位', () => {
    const r = GG.reading.create(base());
    T.eq(r.method, 'liuyao'); T.eq(r.castTool, 'coins'); T.ok(!('yarrow' in r) || r.yarrow === undefined);
    T.ok(!('sessionId' in r));
  });
  await T.check('create:蓍草 lines 與 yarrow 一致、coins 為 null', () => {
    const i = base(); i.castTool = 'yarrow'; i.yarrow = YAR(); delete i.coins; i.sessionId = 'ss-1';
    const r = GG.reading.create(i);
    T.eq(r.castTool, 'yarrow'); T.eq(r.method, 'liuyao'); T.eq(r.castMethod, 'crypto'); T.eq(r.coins, null);
    T.deepEq(r.lines, [7, 7, 9, 8, 6, 8]); T.deepEq(r.yarrow.map(x => x.value), r.lines); T.eq(r.sessionId, 'ss-1');
    T.deepEq(r.movingLines, [3, 5]); T.ok(r.najia && r.najia.lines, '蓍草仍排納甲盤');
  });
  await T.check('create:蓍草輸入不合法會被拒絕', () => {
    const i = base(); i.castTool = 'yarrow'; i.yarrow = YAR().slice(0, 5); T.throws(() => GG.reading.create(i));
    const j = base(); j.castTool = 'yarrow'; j.yarrow = YAR(); j.yarrow[0].value = 5; T.throws(() => GG.reading.create(j));
    const k = base(); k.castTool = 'dice'; T.throws(() => GG.reading.create(k));
  });
  const mbase = () => ({ question: ' 這件事如何 ', askedAt: '2026-12-01T03:00:00.000Z', castAt: '2026-12-01T03:05:00.000Z', timezone: 'Asia/Taipei', meihuaInput: { method: 'time' }, id: 'gg-m', now: '2026-12-01T03:05:01.000Z' });
  await T.check('createMeihua:時間起卦與 GG.meihua.fromTime 一致', () => {
    const r = GG.reading.createMeihua(mbase());
    const c = GG.meihua.fromTime(Date.parse('2026-12-01T03:05:00.000Z'), 'Asia/Taipei', GG.CONFIG.ziRuleDefault);
    T.deepEq(r.meihua, c); T.eq(r.method, 'meihua'); T.eq(r.id, 'gg-m'); T.eq(r.schema, 1); T.eq(r.question, '這件事如何');
    T.eq(r.primaryHex, c.primaryHex); T.deepEq(r.movingLines, [c.moving]); T.eq(r.changedHex, c.changedHex);
    T.deepEq(r.riskFlags, []); T.deepEq(r.watch, {}); T.deepEq(r.followups, []); T.eq(r.createdAt, '2026-12-01T03:05:01.000Z');
    T.eq(r.ziRule, GG.CONFIG.ziRuleDefault); T.ok(!('sessionId' in r));
  });
  await T.check('createMeihua:數字起卦用起卦當下時支;sessionId 與風險旗標', () => {
    const i = mbase(); i.meihuaInput = { method: 'numbers', numbers: [12, 34] }; i.sessionId = 'ss-2'; i.question = '這個手術要不要做';
    const r = GG.reading.createMeihua(i);
    const hb = GG.cal.lunarDate(Date.parse(i.castAt), 'Asia/Taipei', GG.CONFIG.ziRuleDefault).hourBranch;
    T.deepEq(r.meihua, GG.meihua.fromNumbers(12, 34, hb)); T.eq(r.sessionId, 'ss-2'); T.deepEq(r.riskFlags, ['手術']);
  });
  await T.check('createMeihua:時間精度與起心動念照六爻紀錄的寫法記下（只記錄，不參與排盤）', () => {
    const a = GG.reading.createMeihua(mbase());
    T.eq(a.timePrecision, 'exact'); T.ok(!('intentAt' in a));
    const i = mbase(); i.timePrecision = 'approx'; i.intentAt = '2026-11-30T01:00:00.000Z'; i.intentPrecision = 'weird';
    const r = GG.reading.createMeihua(i);
    T.eq(r.timePrecision, 'approx'); T.eq(r.intentAt, '2026-11-30T01:00:00.000Z'); T.eq(r.intentPrecision, 'approx');
    T.deepEq(r.meihua, a.meihua);
  });
  await T.check('createMeihua:空問題、壞時區、超出曆法範圍會被拒絕', () => {
    const a = mbase(); a.question = ' '; T.throws(() => GG.reading.createMeihua(a));
    const b = mbase(); b.timezone = 'Nowhere/Land'; T.throws(() => GG.reading.createMeihua(b));
    const c = mbase(); c.castAt = '1800-01-01T00:00:00.000Z'; T.throws(() => GG.reading.createMeihua(c));
    const d = mbase(); d.meihuaInput = { method: 'x' }; T.throws(() => GG.reading.createMeihua(d));
  });
  const jbase = () => ({ question: ' 這週末該不該出發 ', askedAt: '2026-12-01T03:00:00.000Z', castAt: '2026-12-01T03:05:00.000Z', timezone: 'Asia/Taipei', toss: { pieces: ['flat', 'round'], result: 'sheng' }, castMethod: 'crypto', id: 'gg-j', now: '2026-12-01T03:05:01.000Z' });
  await T.check('createJiaobei:欄位齊全，沒有卦欄位', () => {
    const r = GG.reading.createJiaobei(jbase());
    T.deepEq(Object.keys(r).sort(), ['askedAt', 'castAt', 'castMethod', 'createdAt', 'followups', 'id', 'jiaobei', 'method', 'question', 'riskFlags', 'schema', 'timePrecision', 'timezone', 'watch'].sort());
    T.eq(r.id, 'gg-j'); T.eq(r.schema, 1); T.eq(r.method, 'jiaobei'); T.eq(r.question, '這週末該不該出發');
    T.eq(r.askedAt, '2026-12-01T03:00:00.000Z'); T.eq(r.castAt, '2026-12-01T03:05:00.000Z'); T.eq(r.timezone, 'Asia/Taipei');
    T.eq(r.timePrecision, 'exact'); T.eq(r.castMethod, 'crypto');
    T.deepEq(r.jiaobei, { result: 'sheng', pieces: ['flat', 'round'] });
    T.deepEq(r.riskFlags, []); T.deepEq(r.watch, {}); T.deepEq(r.followups, []); T.eq(r.createdAt, '2026-12-01T03:05:01.000Z');
    T.ok(!('primaryHex' in r) && !('lines' in r) && !('sessionId' in r));
    T.eq(GG.methods.methodOf(r), 'jiaobei');
  });
  await T.check('createJiaobei:實體筊杯 manual、approx、sessionId；不共用輸入陣列；沒給 id 自動產生', () => {
    const i = jbase(); i.castMethod = 'manual'; i.toss = GG.jiaobei.fromResult('yin'); i.timePrecision = 'approx'; i.sessionId = 'ss-3'; delete i.id;
    const r = GG.reading.createJiaobei(i);
    T.eq(r.castMethod, 'manual'); T.deepEq(r.jiaobei, { result: 'yin', pieces: null }); T.eq(r.timePrecision, 'approx'); T.eq(r.sessionId, 'ss-3');
    T.ok(/^gg-[0-9a-f]{12}$/.test(r.id), r.id);
    const j = jbase(); const s = GG.reading.createJiaobei(j); j.toss.pieces[0] = 'round'; T.eq(s.jiaobei.pieces[0], 'flat');
  });
  await T.check('createJiaobei:riskFlags 照 GG.risk 計算', () => {
    const i = jbase(); i.question = '這個手術要不要做';
    T.deepEq(GG.reading.createJiaobei(i).riskFlags, GG.risk.flags('這個手術要不要做'));
    T.deepEq(GG.reading.createJiaobei(i).riskFlags, ['手術']);
  });
  await T.check('createJiaobei:castMethod 只接受 crypto 或 manual；空問題、壞結果、pieces 與結果不符會被拒絕', () => {
    ['magic', 'jiaobei', '', undefined].forEach(m => { const i = jbase(); i.castMethod = m; T.throws(() => GG.reading.createJiaobei(i)); });
    const a = jbase(); a.question = '  '; T.throws(() => GG.reading.createJiaobei(a));
    const b = jbase(); b.toss = { pieces: null, result: 'li' }; T.throws(() => GG.reading.createJiaobei(b));
    const c = jbase(); delete c.toss; T.throws(() => GG.reading.createJiaobei(c));
    const d = jbase(); d.toss = { pieces: ['flat', 'flat'], result: 'sheng' }; T.throws(() => GG.reading.createJiaobei(d));
    const e = jbase(); e.toss = { pieces: ['flat', 'edge'], result: 'sheng' }; T.throws(() => GG.reading.createJiaobei(e));
  });
  await T.check('createJiaobei:castAt 必須是可解析的 ISO 時間、timezone 必須是非空字串', () => {
    ['', 'not-a-date', undefined, null, 12345, '2026-13-45T99:00:00Z'].forEach(v => { const i = jbase(); i.castAt = v; T.throws(() => GG.reading.createJiaobei(i), 'castAt ' + v); });
    ['', '   ', undefined, null, 8].forEach(v => { const i = jbase(); i.timezone = v; T.throws(() => GG.reading.createJiaobei(i), 'timezone ' + v); });
  });
  await T.check('createJiaobei:timePrecision 只接受 exact 或 approx，沒給預設 exact', () => {
    const a = jbase(); T.eq(GG.reading.createJiaobei(a).timePrecision, 'exact');
    const b = jbase(); b.timePrecision = 'approx'; T.eq(GG.reading.createJiaobei(b).timePrecision, 'approx');
    ['rough', '', null, 1].forEach(v => { const i = jbase(); i.timePrecision = v; T.throws(() => GG.reading.createJiaobei(i), 'timePrecision ' + v); });
  });
  await T.check('checkTime:非 ISO 字串（如 2026）會被拒絕，帶偏移的 ISO 接受', () => {
    ['2026', '2026-12-01', '2026-12-01 03:05:00', '2026-12-01T03:05', 'Dec 1 2026'].forEach(v => { const i = jbase(); i.castAt = v; T.throws(() => GG.reading.createJiaobei(i), 'castAt ' + v); });
    ['2026-12-01T03:05:00Z', '2026-12-01T11:05:00+08:00', '2026-12-01T03:05:00.123Z'].forEach(v => { const i = jbase(); i.castAt = v; T.eq(GG.reading.createJiaobei(i).castAt, v); });
  });
  // 求籤紀錄
  const fr = GG.jiaobei.fromResult;
  const onlineDraws = () => {
    const p = GG.qian.process('60jiazi');
    p.draw(n => Uint8Array.from([6]), '2026-12-01T03:05:00.000Z'); p.confirm(fr('xiao'), '2026-12-01T03:05:10.000Z');
    p.draw(n => Uint8Array.from([32]), '2026-12-01T03:06:00.000Z'); p.confirm(GG.jiaobei.toss(n => Uint8Array.from([2, 3])), '2026-12-01T03:06:10.000Z');
    return p.draws;
  };
  const qbase = () => ({ question: ' 換工作的事 ', askedAt: '2026-12-01T03:00:00.000Z', castAt: '2026-12-01T03:05:00.000Z', timezone: 'Asia/Taipei', castMethod: 'crypto', id: 'gg-q', now: '2026-12-01T03:06:11.000Z', qian: { mode: 'online', tradition: '60jiazi', draws: onlineDraws() } });
  const tbase = () => ({ question: '換工作的事', askedAt: '2026-12-01T03:00:00.000Z', castAt: '2026-12-01T03:05:00.000Z', timezone: 'Asia/Taipei', castMethod: 'manual', id: 'gg-t', now: '2026-12-01T03:06:11.000Z', qian: { mode: 'temple', tradition: '60jiazi', slipId: 60, matches: true, temple: ' 龍山寺 ' } });
  await T.check('createQian 線上：欄位同擲筊紀錄＋slip，快照等於資料檔該首，draws 全存', () => {
    const i = qbase();
    const r = GG.reading.createQian(i);
    T.deepEq(Object.keys(r).sort(), ['askedAt', 'castAt', 'castMethod', 'createdAt', 'followups', 'id', 'method', 'question', 'riskFlags', 'schema', 'slip', 'timePrecision', 'timezone', 'watch'].sort());
    T.eq(r.id, 'gg-q'); T.eq(r.schema, 1); T.eq(r.method, 'qian'); T.eq(r.question, '換工作的事'); T.eq(r.castMethod, 'crypto');
    T.eq(r.askedAt, '2026-12-01T03:00:00.000Z'); T.eq(r.castAt, '2026-12-01T03:05:00.000Z'); T.eq(r.timezone, 'Asia/Taipei'); T.eq(r.timePrecision, 'exact');
    T.deepEq(r.riskFlags, []); T.deepEq(r.watch, {}); T.deepEq(r.followups, []); T.eq(r.createdAt, '2026-12-01T03:06:11.000Z');
    T.deepEq(Object.keys(r.slip).sort(), ['draws', 'slipId', 'textSnapshot', 'textSource', 'tradition', 'version'].sort());
    T.eq(r.slip.tradition, '60jiazi'); T.eq(r.slip.version, 'std-60'); T.eq(r.slip.slipId, 33); T.eq(r.slip.textSource, 'canonical');
    T.deepEq(r.slip.textSnapshot, GG.qian.snapshot('60jiazi', 'std-60', 33));
    T.eq(r.slip.textSnapshot.ganzhi, '己巳');
    T.deepEq(r.slip.draws, i.qian.draws);
    T.eq(r.slip.draws.length, 2); T.eq(r.slip.draws[1].confirm.result, 'sheng');
    i.qian.draws[0].number = 9; T.eq(r.slip.draws[0].number, 7, '不共用輸入陣列');
    T.eq(GG.methods.methodOf(r), 'qian');
  });
  await T.check('createQian 線上：最後一筆非聖筊、未確認、中途聖筊、空 draws、壞籤號都丟錯；castMethod 固定 crypto', () => {
    const p = GG.qian.process('60jiazi'); p.draw(n => Uint8Array.from([0])); p.confirm(fr('yin'));
    const a = qbase(); a.qian.draws = p.draws; T.throws(() => GG.reading.createQian(a), '最後一筆陰筊');
    const p2 = GG.qian.process('60jiazi'); p2.draw(n => Uint8Array.from([0]));
    const b = qbase(); b.qian.draws = p2.draws; T.throws(() => GG.reading.createQian(b), '最後一筆未確認');
    const c = qbase(); c.qian.draws[0].confirm.result = 'sheng'; T.throws(() => GG.reading.createQian(c), '中途聖筊');
    const d = qbase(); d.qian.draws = []; T.throws(() => GG.reading.createQian(d), '空 draws');
    const e = qbase(); delete e.qian.draws; T.throws(() => GG.reading.createQian(e), '沒有 draws');
    const f = qbase(); f.qian.draws[1].number = 61; T.throws(() => GG.reading.createQian(f), '籤號 61');
    const g = qbase(); g.qian.draws[1].confirm.pieces = ['flat', 'flat']; T.throws(() => GG.reading.createQian(g), 'pieces 與結果不符');
    const h = qbase(); h.castMethod = 'manual'; T.throws(() => GG.reading.createQian(h), '線上不可為 manual');
    const k = qbase(); delete k.castMethod; T.eq(GG.reading.createQian(k).castMethod, 'crypto');
    const m = qbase(); m.qian.mode = 'dream'; T.throws(() => GG.reading.createQian(m), '未知 mode');
    const n = qbase(); delete n.qian; T.throws(() => GG.reading.createQian(n), '沒有 qian');
    const o = qbase(); o.question = ' '; T.throws(() => GG.reading.createQian(o), '空問題');
  });
  await T.check('createQian 實體一致：用資料檔快照，canonical，castMethod 固定 manual', () => {
    const r = GG.reading.createQian(tbase());
    T.eq(r.method, 'qian'); T.eq(r.castMethod, 'manual');
    T.deepEq(r.slip, { tradition: '60jiazi', version: 'std-60', slipId: 60, textSource: 'canonical', textSnapshot: GG.qian.snapshot('60jiazi', 'std-60', 60), temple: '龍山寺' });
    const i = tbase(); i.castMethod = 'crypto'; T.throws(() => GG.reading.createQian(i), '實體不可為 crypto');
    const j = tbase(); delete j.castMethod; T.eq(GG.reading.createQian(j).castMethod, 'manual');
    const k = tbase(); delete k.qian.temple; T.ok(!('temple' in GG.reading.createQian(k).slip));
    const m = tbase(); m.qian.userText = '不該存'; T.ok(!('userText' in GG.reading.createQian(m).slip), 'canonical 不存 userText');
    [0, 61, 1.5, '1', undefined, null].forEach(v => { const x = tbase(); x.qian.slipId = v; T.throws(() => GG.reading.createQian(x), 'slipId ' + v); });
    const n = tbase(); n.qian.matches = null; T.throws(() => GG.reading.createQian(n), '六十甲子籤要表明是否一致');
  });
  await T.check('createQian 實體不一致：自貼原文，user，textSnapshot 為 null，userText 1–400 字', () => {
    const i = tbase(); i.qian.matches = false; i.qian.slipId = 12; i.qian.userText = '  廟裡的詩第一句\n第二句  '; i.timePrecision = 'approx';
    const r = GG.reading.createQian(i);
    T.deepEq(r.slip, { tradition: '60jiazi', version: 'std-60', slipId: 12, textSource: 'user', textSnapshot: null, userText: '廟裡的詩第一句\n第二句', temple: '龍山寺' });
    T.eq(r.timePrecision, 'approx');
    ['', '   ', undefined, null, 'x'.repeat(401)].forEach(v => { const x = tbase(); x.qian.matches = false; x.qian.userText = v; T.throws(() => GG.reading.createQian(x), 'userText ' + String(v).length); });
    const ok = tbase(); ok.qian.matches = false; ok.qian.userText = '籤'.repeat(400); T.eq(GG.reading.createQian(ok).slip.userText.length, 400);
  });
  await T.check('createQian 自貼原文只有控制字元（清理後為空）不存；有字的照存原文', () => {
    ['\u0001\u0002', '\u0007 \u001B', '\u0090\u0085\u0001', '，。'].forEach((v, k) => {
      const x = tbase(); x.qian.matches = false; x.qian.userText = v;
      T.throws(() => GG.reading.createQian(x), '清理後為空 #' + k);
      const y = tbase(); y.qian = { mode: 'temple', tradition: null, userText: v };
      T.throws(() => GG.reading.createQian(y), '其他籤系清理後為空 #' + k);
    });
    const z = tbase(); z.qian = { mode: 'temple', tradition: null, userText: '\u0001詩句' };
    const r = GG.reading.createQian(z);
    T.eq(r.slip.userText, '\u0001詩句', '原文照存不改寫');
    T.deepEq(GG.methods.aiFacts(r).lines, ['詩句']);
  });
  await T.check('createQian:timePrecision 只接受 exact 或 approx，沒給預設 exact', () => {
    const a = tbase(); T.eq(GG.reading.createQian(a).timePrecision, 'exact');
    const b = qbase(); b.timePrecision = 'approx'; T.eq(GG.reading.createQian(b).timePrecision, 'approx');
    ['rough', '', null, 1].forEach(v => { const i = tbase(); i.timePrecision = v; T.throws(() => GG.reading.createQian(i), 'timePrecision ' + v); });
  });
  await T.check('createQian 實體其他籤系：tradition、version、slipId 皆 null，user', () => {
    const i = tbase(); i.qian = { mode: 'temple', tradition: null, matches: null, userText: '其他廟的籤詩' };
    const r = GG.reading.createQian(i);
    T.deepEq(r.slip, { tradition: null, version: null, slipId: null, textSource: 'user', textSnapshot: null, userText: '其他廟的籤詩' });
    const j = tbase(); j.qian = { mode: 'temple', tradition: null, slipId: 5, matches: null, userText: '詩' }; T.eq(GG.reading.createQian(j).slip.slipId, null);
    const k = tbase(); k.qian = { mode: 'temple', tradition: null, matches: null }; T.throws(() => GG.reading.createQian(k), '其他籤系要自貼原文');
    const m = tbase(); m.qian = { mode: 'temple', tradition: null, matches: true, userText: '詩' }; T.throws(() => GG.reading.createQian(m), '其他籤系不可宣稱一致');
    const n = tbase(); n.qian.tradition = '100'; T.throws(() => GG.reading.createQian(n), '未知籤系');
  });
  await T.check('createQian：快照與資料檔脫鉤，改 GG.QIAN 不影響已建紀錄', () => {
    const r = GG.reading.createQian(qbase());
    const t = GG.reading.createQian(tbase());
    const s33 = GG.qian.find('60jiazi', 'std-60', 33), s60 = GG.qian.find('60jiazi', 'std-60', 60);
    const keep = JSON.stringify([s33, s60]);
    const a33 = s33.lines[0], a60 = s60.allusions[0].title;
    try {
      s33.lines[0] = '改過的詩句'; s33.allusions[0].title = '改過'; s60.allusions[0].title = '改過'; s60.wuxingNote = '改過';
      T.eq(r.slip.textSnapshot.lines[0], a33); T.ok(r.slip.textSnapshot.allusions[0].title !== '改過');
      T.eq(t.slip.textSnapshot.allusions[0].title, a60); T.eq(t.slip.textSnapshot.wuxingNote, '屬水利冬宜其北方');
    } finally {
      const orig = JSON.parse(keep);
      Object.assign(s33, orig[0]); Object.assign(s60, orig[1]);
    }
    T.eq(JSON.stringify([s33, s60]), keep, '資料檔要復原');
  });
  await T.check('createQian：castAt、timezone 壞值丟錯', () => {
    ['', 'x', undefined].forEach(v => { const i = qbase(); i.castAt = v; T.throws(() => GG.reading.createQian(i)); const j = tbase(); j.castAt = v; T.throws(() => GG.reading.createQian(j)); });
    ['', ' ', undefined].forEach(v => { const i = qbase(); i.timezone = v; T.throws(() => GG.reading.createQian(i)); });
  });
  // 3c：實體籤紀錄保存辨識稿 slip.photo（選填，只在 temple 模式）
  const ocrOk = () => ({ readable: true, slipNumber: 60, ganzhi: '癸亥', lines: ['第一句', '第二句'], traditionLabel: '六十甲子籤', temple: '龍山寺', deity: null, unclear: [] });
  const photoOk = () => ({ recognizedAt: '2026-12-01T03:04:30.000Z', ocr: ocrOk(), matchKind: 'consistent' });
  await T.check('createQian 實體：photo 通過檢查後深拷貝存進 slip.photo；沒給 photo 不寫欄位', () => {
    const i = tbase(); i.qian.photo = photoOk();
    const r = GG.reading.createQian(i);
    T.deepEq(r.slip.photo, photoOk());
    i.qian.photo.ocr.lines.push('改了'); i.qian.photo.matchKind = 'other';
    T.deepEq(r.slip.photo, photoOk(), '深拷貝，改輸入不影響紀錄');
    T.ok(!('photo' in GG.reading.createQian(tbase()).slip), '沒給 photo 不寫欄位');
    const n0 = tbase(); n0.qian.photo = null; T.ok(!('photo' in GG.reading.createQian(n0).slip), 'photo 為 null 視同沒給');
    const u = tbase(); u.qian = { mode: 'temple', tradition: null, userText: '別的籤詩', photo: { recognizedAt: '2026-12-01T03:04:30+08:00', ocr: Object.assign(ocrOk(), { slipNumber: 88, ganzhi: null, traditionLabel: '觀音靈籤' }), matchKind: 'other' } };
    T.eq(GG.reading.createQian(u).slip.photo.matchKind, 'other', '其他籤系也可帶 photo');
    const w = tbase(); w.qian.matches = false; w.qian.userText = '廟裡的詩'; w.qian.photo = Object.assign(photoOk(), { matchKind: 'conflict' });
    T.eq(GG.reading.createQian(w).slip.photo.matchKind, 'conflict');
  });
  await T.check('createQian 實體：matchKind 五選一都收，其他值丟錯', () => {
    ['consistent', 'conflict', 'poemMatch', 'other', 'unreadable'].forEach(k => {
      const i = tbase(); i.qian.photo = Object.assign(photoOk(), { matchKind: k });
      T.eq(GG.reading.createQian(i).slip.photo.matchKind, k);
    });
    ['', 'Consistent', 'match', null, undefined, 1].forEach(k => {
      const i = tbase(); i.qian.photo = Object.assign(photoOk(), { matchKind: k });
      T.throws(() => GG.reading.createQian(i), 'matchKind ' + String(k));
    });
  });
  await T.check('createQian 實體：recognizedAt 嚴格 ISO（同 castAt 檢查），壞值丟錯', () => {
    ['2026-12-01T03:04Z', '2026-12-01T03:04:30.5+08:00'].forEach(v => {
      const i = tbase(); i.qian.photo = Object.assign(photoOk(), { recognizedAt: v });
      T.eq(GG.reading.createQian(i).slip.photo.recognizedAt, v);
    });
    ['', 'x', '2026-12-01', '2026-12-01 03:04:30Z', '2026-12-01T03:04:30', '2026-13-01T03:04:30Z', 1764558270000, null, undefined].forEach(v => {
      const i = tbase(); i.qian.photo = Object.assign(photoOk(), { recognizedAt: v });
      T.throws(() => GG.reading.createQian(i), 'recognizedAt ' + String(v));
    });
  });
  await T.check('createQian 實體：ocr 依 GG.photo.checkOcr 檢查，壞辨識稿丟錯', () => {
    const bad = [
      null, [], 'x',
      Object.assign(ocrOk(), { extra: 1 }),
      (() => { const o = ocrOk(); delete o.deity; return o; })(),
      Object.assign(ocrOk(), { readable: 'yes' }),
      Object.assign(ocrOk(), { slipNumber: 201 }),
      Object.assign(ocrOk(), { ganzhi: '甲丑' }),
      Object.assign(ocrOk(), { lines: ['x'.repeat(41)] }),
      Object.assign(ocrOk(), { temple: '廟\n名' }),
      Object.assign(ocrOk(), { readable: false })
    ];
    bad.forEach((o, k) => {
      T.ok(GG.photo.checkOcr(o) !== null, '前提：checkOcr 擋 #' + k);
      const i = tbase(); i.qian.photo = Object.assign(photoOk(), { ocr: o });
      T.throws(() => GG.reading.createQian(i), 'ocr #' + k);
    });
    const ur = tbase(); ur.qian.photo = { recognizedAt: '2026-12-01T03:04:30.000Z', ocr: Object.assign(ocrOk(), { readable: false, lines: [], slipNumber: null, ganzhi: null }), matchKind: 'unreadable' };
    T.eq(GG.reading.createQian(ur).slip.photo.ocr.readable, false);
  });
  await T.check('createQian：photo 形狀不對丟錯；線上求籤帶 photo 丟錯', () => {
    ['x', 1, true, [], {}].forEach(v => { const i = tbase(); i.qian.photo = v; T.throws(() => GG.reading.createQian(i), 'photo ' + JSON.stringify(v)); });
    const extra = tbase(); extra.qian.photo = Object.assign(photoOk(), { image: 'AAAA' });
    T.throws(() => GG.reading.createQian(extra), '多出的鍵（例如照片本身）不收');
    const miss = tbase(); miss.qian.photo = photoOk(); delete miss.qian.photo.matchKind;
    T.throws(() => GG.reading.createQian(miss), '缺鍵');
    const o = qbase(); o.qian.photo = photoOk();
    T.throws(() => GG.reading.createQian(o), '線上求籤不收 photo');
    T.ok(!('photo' in GG.reading.createQian(qbase()).slip));
  });
  await T.check('slip.photo 不進 AI：aiFacts、buildQianRequest、buildSynthesisRequest 都不帶辨識稿', () => {
    const clone = x => JSON.parse(JSON.stringify(x));
    const mark = '辨識稿專用字樣';
    const mk = () => { const i = tbase(); i.qian.photo = { recognizedAt: '2026-12-01T03:04:30.000Z', ocr: Object.assign(ocrOk(), { lines: [mark], temple: mark, deity: mark, unclear: [mark] }), matchKind: 'poemMatch' }; return i; };
    const withP = GG.reading.createQian(mk());
    const i0 = mk(); delete i0.qian.photo; const without = GG.reading.createQian(i0);
    T.ok(withP.slip.photo, '前提：紀錄有 photo');
    T.deepEq(clone(GG.methods.aiFacts(withP)), clone(GG.methods.aiFacts(without)), 'aiFacts 與沒有 photo 的同一筆相同');
    const q = JSON.stringify(GG.ai.buildQianRequest(withP));
    T.eq(q, JSON.stringify(GG.ai.buildQianRequest(without)));
    T.ok(q.indexOf(mark) < 0 && q.indexOf('photo') < 0 && q.indexOf('recognizedAt') < 0 && q.indexOf('poemMatch') < 0, 'buildQianRequest 不含辨識稿');
    const sess = { id: 'ggs-t', schema: 1, createdAt: '2026-12-01T03:00:00.000Z', timezone: 'Asia/Taipei', question: '換工作的事',
      plannedMethods: [{ id: 'qian', castOption: 'temple' }], readingIds: ['gg-t'], status: 'complete', synthesis: [] };
    const s = JSON.stringify(GG.ai.buildSynthesisRequest(sess, [withP]));
    T.eq(s, JSON.stringify(GG.ai.buildSynthesisRequest(sess, [without])));
    T.ok(s.indexOf(mark) < 0 && s.indexOf('photo') < 0 && s.indexOf('recognizedAt') < 0 && s.indexOf('poemMatch') < 0, 'buildSynthesisRequest 不含辨識稿');
  });
  // 2b：起卦前選了「這一卦問的是誰、問哪一面」，create 存用神快照；不合法或沒給就不加欄位
  await T.check('create:合法的 yongshenChoice 存快照 { at, choice, result }，result 與直接 resolve 一致', () => {
    const i = base(); i.yongshenChoice = { who: 'self', topic: 'money' };
    const r = GG.reading.create(i);
    T.ok(r.yongshen, '應有 yongshen');
    T.eq(r.yongshen.at, r.createdAt);
    T.deepEq(r.yongshen.choice, { who: 'self', topic: 'money' });
    T.deepEq(r.yongshen.result, GG.yongshen.resolve(r.najia, { who: 'self', topic: 'money' }));
    T.eq(r.yongshen.result.ruleId, 'YS-MONEY');
    i.yongshenChoice.topic = 'health'; T.eq(r.yongshen.choice.topic, 'money', '不共用輸入物件');
  });
  await T.check('create:沒給、none、不完整的 yongshenChoice 不加欄位，其他欄位不變', () => {
    const plain = GG.reading.create(base());
    T.eq('yongshen' in plain, false);
    [{ who: 'none' }, { who: 'self', topic: 'love' }, { who: 'x' }, 'party', null].forEach(c => {
      const i = base(); i.yongshenChoice = c;
      const r = GG.reading.create(i);
      T.eq('yongshen' in r, false, JSON.stringify(c));
      T.deepEq(r, plain, '其他欄位相同');
    });
  });
  await T.check('create:沒有排盤（najiaError）時 yongshen.result 為 null，選擇照存', () => {
    const i = base(); i.timezone = 'Not/AZone'; i.yongshenChoice = { who: 'party' };
    const r = GG.reading.create(i);
    T.eq(r.najia, null);
    T.deepEq(r.yongshen, { at: r.createdAt, choice: { who: 'party' }, result: null });
  });
});
