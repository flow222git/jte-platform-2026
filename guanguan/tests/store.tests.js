T.suite('store', async () => {
  const mk = () => { const s = GG.store.memoryStorage(); return { s, st: GG.store.create(s, 'k') }; };
  const rd = (id, castAt) => ({ id, castAt, question: 'q' + id, followups: [], slip: null, extra: { keep: 1 } });
  await T.check('add 後 list 依 castAt 新到舊', () => {
    const { st } = mk();
    T.ok(st.add(rd('a', '2026-12-01T01:00:00.000Z')).ok);
    T.ok(st.add(rd('b', '2026-12-01T02:00:00.000Z')).ok);
    T.deepEq(st.list().map(r => r.id), ['b', 'a']);
  });
  await T.check('未知欄位原樣保存（含 slip)', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    const r = st.get('a'); T.eq(r.slip, null); T.deepEq(r.extra, { keep: 1 });
  });
  await T.check('get/list 回傳拷貝，改它不影響存檔', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    st.get('a').question = '被改了'; st.list()[0].question = '被改了';
    T.eq(st.get('a').question, 'qa');
  });
  await T.check('重複 id 拒絕', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.eq(st.add(rd('a', '2026-12-01T02:00:00.000Z')).ok, false);
  });
  await T.check('addFollowup 只追加，原判讀不變', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.ok(st.addFollowup('a', ' 對方回覆了 ', '2026-12-05T00:00:00.000Z').ok);
    T.ok(st.addFollowup('a', '後來簽約', '2026-12-09T00:00:00.000Z').ok);
    const r = st.get('a');
    T.deepEq(r.followups, [{ at: '2026-12-05T00:00:00.000Z', text: '對方回覆了' }, { at: '2026-12-09T00:00:00.000Z', text: '後來簽約' }]);
    T.eq(r.question, 'qa');
  });
  await T.check('addAiReading 只追加，其他欄位不變', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z')); st.addFollowup('a', '追記', '2026-12-02T00:00:00.000Z');
    const before = JSON.parse(s.getItem('k'))[0];
    T.ok(st.addAiReading('a', { at: '2026-12-03T00:00:00.000Z', model: 'm1', text: '【此刻】一' }).ok);
    T.ok(st.addAiReading('a', { at: '2026-12-04T00:00:00.000Z', model: 'm2', text: '二' }).ok);
    const after = JSON.parse(s.getItem('k'))[0];
    T.deepEq(after.aiReadings, [{ at: '2026-12-03T00:00:00.000Z', model: 'm1', text: '【此刻】一' }, { at: '2026-12-04T00:00:00.000Z', model: 'm2', text: '二' }]);
    delete after.aiReadings; T.deepEq(after, before, '其他欄位不變');
  });
  await T.check('addAiReading 拒絕空白與不存在的 id，不新增欄位', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.deepEq(st.addAiReading('a', { text: '  ' }), { ok: false, error: 'empty' });
    T.deepEq(st.addAiReading('zz', { text: '內容' }), { ok: false, error: 'not found' });
    T.eq('aiReadings' in JSON.parse(s.getItem('k'))[0], false);
  });
  await T.check('2b-2 addAiReading：yongshen 為 true 才存下記號；false、字串、數字或沒帶都不存這個鍵', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.ok(st.addAiReading('a', { at: '2026-12-03T00:00:00.000Z', model: 'm', text: '有參考', yongshen: true }).ok);
    [false, 'true', 1, null, undefined].forEach((v, i) => {
      const e = { at: '2026-12-04T00:00:00.000Z', model: 'm', text: '沒參考' + i };
      if (v !== undefined) e.yongshen = v;
      T.ok(st.addAiReading('a', e).ok);
    });
    const items = JSON.parse(s.getItem('k'))[0].aiReadings;
    T.deepEq(items[0], { at: '2026-12-03T00:00:00.000Z', model: 'm', text: '有參考', yongshen: true });
    T.eq(items.length, 6);
    items.slice(1).forEach((x, i) => T.deepEq(x, { at: '2026-12-04T00:00:00.000Z', model: 'm', text: '沒參考' + i }, '第 ' + i + ' 則不該有 yongshen'));
  });
  await T.check('addReview 只追加，其他欄位不變', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z')); st.addFollowup('a', '追記', '2026-12-02T00:00:00.000Z');
    const before = JSON.parse(s.getItem('k'))[0];
    T.ok(st.addReview('a', { at: '2026-12-10T00:00:00.000Z', outcome: 'hit', note: '  對方回覆了  ' }).ok);
    T.ok(st.addReview('a', { at: '2026-12-20T00:00:00.000Z', outcome: 'unclear' }).ok);
    const after = JSON.parse(s.getItem('k'))[0];
    T.deepEq(after.reviews, [{ at: '2026-12-10T00:00:00.000Z', outcome: 'hit', note: '對方回覆了' }, { at: '2026-12-20T00:00:00.000Z', outcome: 'unclear', note: '' }]);
    delete after.reviews; T.deepEq(after, before, '其他欄位不變');
  });
  await T.check('addReview 驗證 outcome、截斷備註、拒絕不存在的 id', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.deepEq(st.addReview('a', { outcome: 'maybe' }), { ok: false, error: 'bad outcome' });
    T.deepEq(st.addReview('a', {}), { ok: false, error: 'bad outcome' });
    T.deepEq(st.addReview('a'), { ok: false, error: 'bad outcome' });
    T.deepEq(st.addReview('zz', { outcome: 'miss' }), { ok: false, error: 'not found' });
    T.eq('reviews' in JSON.parse(s.getItem('k'))[0], false);
    T.ok(st.addReview('a', { outcome: 'miss', note: 'x'.repeat(400) }).ok);
    const r = st.get('a').reviews[0];
    T.eq(r.outcome, 'miss'); T.eq(r.note.length, 300); T.ok(typeof r.at === 'string' && r.at.length > 0);
  });
  await T.check('addFollowup 拒絕空白與不存在的 id', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.deepEq(st.addFollowup('a', '   '), { ok: false, error: 'empty' });
    T.deepEq(st.addFollowup('zz', '內容'), { ok: false, error: 'not found' });
  });
  await T.check('remove 與 clear', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z')); st.add(rd('b', '2026-12-01T02:00:00.000Z'));
    T.ok(st.remove('a').ok); T.deepEq(st.list().map(r => r.id), ['b']);
    T.eq(st.remove('a').ok, false);
    T.ok(st.clear().ok); T.deepEq(st.list(), []);
  });
  await T.check('exportJSON 含全部紀錄與格式標記', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    const o = JSON.parse(st.exportJSON());
    T.eq(o.app, 'guanguan'); T.eq(o.schema, 1); T.eq(o.readings.length, 1); T.ok(o.exportedAt);
  });
  await T.check('壞掉的存檔先備份再重置', () => {
    const { s, st } = mk(); s.setItem('k', '{壞掉');
    T.deepEq(st.list(), []);
    const backup = s.keys().find(k => k.indexOf('k_corrupt_') === 0);
    T.ok(backup, '應有備份鍵'); T.eq(s.getItem(backup), '{壞掉');
  });
  await T.check('壞掉的存檔無法備份時不刪原檔，並停止一切寫入', () => {
    const m = GG.store.memoryStorage();
    const s = {
      getItem: k => m.getItem(k),
      setItem: (k, v) => { if (k.indexOf('_corrupt_') >= 0) throw new Error('QuotaExceededError'); m.setItem(k, v); },
      removeItem: k => m.removeItem(k),
      keys: () => m.keys()
    };
    m.setItem('k', '{壞掉');
    const st = GG.store.create(s, 'k');
    T.deepEq(st.list(), []);
    T.eq(m.getItem('k'), '{壞掉', '原檔不應被刪');
    const E = { ok: false, error: '紀錄檔損壞且無法備份，為避免覆蓋已停止寫入' };
    T.deepEq(st.add(rd('a', '2026-12-01T01:00:00.000Z')), E);
    T.deepEq(st.addFollowup('a', '內容'), E);
    T.deepEq(st.addAiReading('a', { text: '內容' }), E);
    T.deepEq(st.addReview('a', { outcome: 'hit' }), E);
    T.deepEq(st.remove('a'), E);
    T.deepEq(st.clear(), E);
    T.eq(m.getItem('k'), '{壞掉', '寫入都被擋下後原檔仍在');
    T.deepEq(m.keys(), ['k']);
  });
  await T.check('非物件或沒有字串 id 的元素：讀取略過、寫入保留', () => {
    const { s, st } = mk();
    s.setItem('k', JSON.stringify([null, 5, { id: 7 }, { id: 'a', castAt: '2026-12-01T01:00:00.000Z' }]));
    T.deepEq(st.list().map(r => r.id), ['a']);
    T.eq(st.get('a').id, 'a'); T.eq(st.get(7), null); T.eq(st.get(undefined), null);
    T.ok(st.add(rd('b', '2026-12-01T02:00:00.000Z')).ok);
    T.ok(st.addFollowup('a', '後來簽約', '2026-12-09T00:00:00.000Z').ok);
    T.eq(st.remove('zz').ok, false);
    T.ok(st.remove('b').ok);
    const raw = JSON.parse(s.getItem('k'));
    T.eq(raw[0], null); T.eq(raw[1], 5); T.deepEq(raw[2], { id: 7 });
    T.deepEq(raw.map(x => x && x.id), [null, undefined, 7, 'a']);
    T.deepEq(st.list().map(r => r.id), ['a']);
  });
  await T.check('寫入失敗回報 ok:false，不丟錯', () => {
    const bad = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => {} };
    const st = GG.store.create(bad, 'k');
    const res = st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.eq(res.ok, false); T.ok(res.error.indexOf('Quota') >= 0);
  });
  await T.check('預設用 localStorage 且 persistent', () => {
    const st = GG.store.create();
    T.eq(st.persistent, true);
    T.eq(GG.CONFIG.storageKey, 'guanguan_readings_v1');
  });
  const NJ = { ruleSetVersion: 'najia-v1', lines: [1, 2, 3, 4, 5, 6].map(position => ({ position })), hidden: [] };
  await T.check('舊紀錄（沒有 najia）照常 add/list/get', () => {
    const { st } = mk(); T.ok(st.add(rd('old', '2025-01-01T00:00:00.000Z')).ok);
    T.deepEq(st.list().map(r => r.id), ['old']);
    const r = st.get('old'); T.eq(r.najia, undefined); T.eq(r.question, 'qold');
  });
  await T.check('addNajiaBackfill 成功時只追加 najiaBackfill', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    const before = JSON.parse(s.getItem('k'))[0];
    T.deepEq(st.addNajiaBackfill('a', { at: '2026-12-02T00:00:00.000Z', najia: NJ }), { ok: true });
    const after = JSON.parse(s.getItem('k'))[0];
    T.deepEq(after.najiaBackfill, { at: '2026-12-02T00:00:00.000Z', najia: NJ });
    delete after.najiaBackfill; T.deepEq(after, before, '其他欄位不變');
  });
  await T.check('addNajiaBackfill 已有 najia 或已補排時回 exists', () => {
    const { s, st } = mk();
    const withNj = rd('n', '2026-12-01T01:00:00.000Z'); withNj.najia = NJ; st.add(withNj);
    const before = s.getItem('k');
    T.deepEq(st.addNajiaBackfill('n', { at: '2026-12-02T00:00:00.000Z', najia: NJ }), { ok: false, error: 'exists' });
    T.eq(s.getItem('k'), before, '不寫入');
    st.add(rd('b', '2026-12-01T02:00:00.000Z'));
    T.ok(st.addNajiaBackfill('b', { at: '2026-12-02T00:00:00.000Z', najia: NJ }).ok);
    T.deepEq(st.addNajiaBackfill('b', { at: '2026-12-03T00:00:00.000Z', najia: NJ }), { ok: false, error: 'exists' });
    T.eq(st.get('b').najiaBackfill.at, '2026-12-02T00:00:00.000Z');
  });
  await T.check('addNajiaBackfill 驗證輸入、拒絕不存在的 id', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.deepEq(st.addNajiaBackfill('a', { at: 'x', najia: null }), { ok: false, error: 'bad najia' });
    T.deepEq(st.addNajiaBackfill('a', { najia: { lines: [1, 2] } }), { ok: false, error: 'bad najia' });
    T.deepEq(st.addNajiaBackfill('a'), { ok: false, error: 'bad najia' });
    T.deepEq(st.addNajiaBackfill('zz', { najia: NJ }), { ok: false, error: 'not found' });
    T.eq('najiaBackfill' in JSON.parse(s.getItem('k'))[0], false);
  });
  await T.check('addNajiaBackfill 遵守寫入封鎖', () => {
    const raw = '{壞掉';
    const s = GG.store.memoryStorage(); s.setItem('k', raw);
    const real = s.setItem; s.setItem = (k, v) => { if (k !== 'k') throw new Error('quota'); real(k, v); };
    const st = GG.store.create(s, 'k');
    const res = st.addNajiaBackfill('a', { at: '2026-12-02T00:00:00.000Z', najia: NJ });
    T.eq(res.ok, false); T.ok(/停止寫入/.test(res.error), res.error);
    T.eq(s.getItem('k'), raw, '原檔不動');
  });
  // 3c：實體籤紀錄的 slip.photo（辨識稿）原樣保存、匯出；沒有 photo 的舊籤紀錄照常讀取
  const qianRd = (id, photo) => {
    const r = { id, castAt: '2026-12-01T03:05:00.000Z', method: 'qian', castMethod: 'manual', question: 'q' + id, followups: [],
      slip: { tradition: '60jiazi', version: 'std-60', slipId: 60, textSource: 'user', textSnapshot: null, userText: '廟裡的詩', temple: '龍山寺' } };
    if (photo) r.slip.photo = photo;
    return r;
  };
  const PHOTO = { recognizedAt: '2026-12-01T03:04:30.000Z', matchKind: 'conflict',
    ocr: { readable: true, slipNumber: 60, ganzhi: null, lines: ['第一句', '□□□'], traditionLabel: null, temple: '龍山寺', deity: null, unclear: ['第二列'] } };
  await T.check('slip.photo：add/get 與 exportJSON 完整保留辨識稿', () => {
    const { s, st } = mk();
    T.ok(st.add(qianRd('p', JSON.parse(JSON.stringify(PHOTO)))).ok);
    T.deepEq(st.get('p').slip.photo, PHOTO);
    T.deepEq(JSON.parse(s.getItem('k'))[0].slip.photo, PHOTO, '存檔原樣');
    const o = JSON.parse(st.exportJSON());
    T.deepEq(o.readings[0], qianRd('p', PHOTO), '匯出整筆原樣（含 photo）');
    const { st: st2 } = mk();
    T.ok(st2.add(o.readings[0]).ok, '匯出的紀錄可再存回');
    T.deepEq(st2.get('p').slip.photo, PHOTO);
  });
  await T.check('slip.photo：沒有 photo 的舊籤紀錄照常 add/list/get/export', () => {
    const { st } = mk();
    T.ok(st.add(qianRd('old')).ok); T.ok(st.add(qianRd('new', PHOTO)).ok);
    T.eq(st.list().length, 2);
    T.ok(!('photo' in st.get('old').slip));
    T.deepEq(st.get('old'), qianRd('old'));
    const o = JSON.parse(st.exportJSON());
    T.ok(!('photo' in o.readings.find(r => r.id === 'old').slip));
    T.deepEq(o.readings.find(r => r.id === 'new').slip.photo, PHOTO);
  });
  // 3d：關帝一百籤紀錄與籤紙 paper 原樣保存、匯出；舊 60jiazi 紀錄的匯出不變
  const GD_SNAP = { palace: '癸丙', title: '某籤題', lines: ['一', '二', '三', '四'], grades: [{ sourceId: 'temple01-guandi100', text: '大吉' }],
    allusions: [], status: 'verified', checkedAgainst: ['goodfate-guandi100'] };
  const gdRd = id => ({ id, castAt: '2026-12-02T03:05:00.000Z', method: 'qian', castMethod: 'manual', question: 'q' + id, followups: [],
    slip: { tradition: 'guandi100', version: 'std-100', slipId: 88, textSource: 'canonical', textSnapshot: GD_SNAP,
      paper: { grade: '上上', matters: ['求財：秋冬可得'] } } });
  await T.check('3d：關帝紀錄與 slip.paper 經 add/get/exportJSON 原樣保留，可再存回', () => {
    const { s, st } = mk();
    T.ok(st.add(gdRd('g')).ok);
    T.deepEq(st.get('g'), gdRd('g'));
    T.deepEq(JSON.parse(s.getItem('k'))[0], gdRd('g'), '存檔原樣');
    const o = JSON.parse(st.exportJSON());
    T.deepEq(o.readings[0], gdRd('g'), '匯出整筆原樣（含 paper）');
    const { st: st2 } = mk();
    T.ok(st2.add(o.readings[0]).ok); T.deepEq(st2.get('g'), gdRd('g'));
  });
  await T.check('3d：舊 60jiazi 籤紀錄與關帝紀錄並存時，舊紀錄的讀取與匯出逐字不變', () => {
    const { st } = mk();
    T.ok(st.add(qianRd('old')).ok); T.ok(st.add(gdRd('g')).ok);
    T.eq(JSON.stringify(st.get('old')), JSON.stringify(qianRd('old')));
    const o = JSON.parse(st.exportJSON());
    T.eq(JSON.stringify(o.readings.find(r => r.id === 'old')), JSON.stringify(qianRd('old')));
    T.ok(!('paper' in o.readings.find(r => r.id === 'old').slip));
  });
  // 2b：起卦後補標「你和這件事」，只能一次；比照 addNajiaBackfill
  const YS_RES = { ruleSetVersion: 'yongshen-v1', ruleId: 'YS-PARTY', found: 'primary', picked: [4], pickedBy: 'only' };
  await T.check('addYongshenBackfill 成功時只追加 yongshenBackfill（深拷貝）', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    const before = JSON.parse(s.getItem('k'))[0];
    const choice = { who: 'party' }, result = JSON.parse(JSON.stringify(YS_RES));
    T.deepEq(st.addYongshenBackfill('a', { at: '2026-12-05T00:00:00.000Z', choice, result }), { ok: true });
    choice.who = 'self'; result.ruleId = 'x';
    const after = JSON.parse(s.getItem('k'))[0];
    T.deepEq(after.yongshenBackfill, { at: '2026-12-05T00:00:00.000Z', choice: { who: 'party' }, result: YS_RES });
    delete after.yongshenBackfill; T.deepEq(after, before, '其他欄位不變');
  });
  await T.check('addYongshenBackfill 沒給 at 時補現在時間；result 可為 null', () => {
    const { st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.ok(st.addYongshenBackfill('a', { choice: { who: 'self', topic: 'money' }, result: null }).ok);
    const b = st.get('a').yongshenBackfill;
    T.ok(!Number.isNaN(Date.parse(b.at)), b.at); T.eq(b.result, null);
  });
  await T.check('addYongshenBackfill 已有 yongshen 或已補標時回 exists', () => {
    const { s, st } = mk();
    const withYs = rd('y', '2026-12-01T01:00:00.000Z'); withYs.yongshen = { at: 'x', choice: { who: 'party' }, result: null }; st.add(withYs);
    const before = s.getItem('k');
    T.deepEq(st.addYongshenBackfill('y', { choice: { who: 'party' }, result: null }), { ok: false, error: 'exists' });
    T.eq(s.getItem('k'), before, '不寫入');
    st.add(rd('b', '2026-12-01T02:00:00.000Z'));
    T.ok(st.addYongshenBackfill('b', { at: '2026-12-05T00:00:00.000Z', choice: { who: 'party' }, result: null }).ok);
    T.deepEq(st.addYongshenBackfill('b', { at: '2026-12-06T00:00:00.000Z', choice: { who: 'self', topic: 'money' }, result: null }), { ok: false, error: 'exists' });
    T.eq(st.get('b').yongshenBackfill.at, '2026-12-05T00:00:00.000Z');
    T.deepEq(st.get('b').yongshenBackfill.choice, { who: 'party' });
  });
  await T.check('addYongshenBackfill 選擇不合法回 invalid、不存在的 id 回 not found', () => {
    const { s, st } = mk(); st.add(rd('a', '2026-12-01T01:00:00.000Z'));
    T.deepEq(st.addYongshenBackfill('a', { choice: { who: 'self', topic: 'love' }, result: null }), { ok: false, error: 'invalid' });
    T.deepEq(st.addYongshenBackfill('a', { choice: { who: 'none' }, result: null }), { ok: false, error: 'invalid' });
    T.deepEq(st.addYongshenBackfill('a'), { ok: false, error: 'invalid' });
    T.deepEq(st.addYongshenBackfill('zz', { choice: { who: 'party' }, result: null }), { ok: false, error: 'not found' });
    T.eq('yongshenBackfill' in JSON.parse(s.getItem('k'))[0], false);
  });
  await T.check('addYongshenBackfill 遵守寫入封鎖；舊紀錄（沒有兩欄）照常讀', () => {
    const raw = '{壞掉';
    const s = GG.store.memoryStorage(); s.setItem('k', raw);
    const real = s.setItem; s.setItem = (k, v) => { if (k !== 'k') throw new Error('quota'); real(k, v); };
    const st = GG.store.create(s, 'k');
    const res = st.addYongshenBackfill('a', { choice: { who: 'party' }, result: null });
    T.eq(res.ok, false); T.ok(/停止寫入/.test(res.error), res.error);
    T.eq(s.getItem('k'), raw, '原檔不動');
    const { st: st2 } = mk(); st2.add(rd('old', '2026-12-01T01:00:00.000Z'));
    const o = st2.get('old'); T.eq('yongshen' in o, false); T.eq('yongshenBackfill' in o, false); T.eq(o.extra.keep, 1);
  });
});
