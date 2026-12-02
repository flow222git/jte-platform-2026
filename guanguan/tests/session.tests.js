T.suite('session', async () => {
  const mk = () => { const s = GG.store.memoryStorage(); return { s, st: GG.sessionStore.create(s, 'sk') }; };
  const base = (over) => Object.assign({
    createdAt: '2026-12-02T01:00:00.000Z', timezone: 'Asia/Taipei', question: '這份工作該不該接？',
    plannedMethods: [{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'time' }]
  }, over || {});
  const mkSession = over => GG.session.create(base(over));

  await T.check('create 產生席紀錄、id 以 ggs- 開頭、status open', () => {
    const s = mkSession();
    T.ok(/^ggs-[0-9a-f]{12}$/.test(s.id), s.id);
    T.eq(s.schema, 1); T.eq(s.status, 'open'); T.eq(s.question, '這份工作該不該接？');
    T.deepEq(s.readingIds, []); T.deepEq(s.synthesis, []);
    T.deepEq(s.plannedMethods, [{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'time' }]);
  });
  await T.check('create 拒絕：空問題、沒有方法、重複、未知方法、未知起卦方式', () => {
    T.throws(() => mkSession({ question: '  ' }), '空問題');
    T.throws(() => mkSession({ plannedMethods: [] }), '無方法');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'liuyao', castOption: 'coins' }, { id: 'liuyao', castOption: 'yarrow' }] }), '重複');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'nope', castOption: 'x' }] }), '未知方法');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'liuyao', castOption: 'time' }] }), '起卦方式不屬於該方法');
  });
  await T.check('create 只接受 live 方法', () => {
    GG.METHODS.push({ id: 'zz-soon', name: '待開', family: 'x', goodFor: [], castOptions: [{ id: 'a', name: 'a' }], status: 'planned' });
    try { T.throws(() => mkSession({ plannedMethods: [{ id: 'zz-soon', castOption: 'a' }] }), '非 live'); }
    finally { GG.METHODS.pop(); }
  });
  await T.check('create 保留 suggestion，且複製輸入不共用參照', () => {
    const input = base({ suggestion: { by: 'ai', items: [{ id: 'meihua', reason: '看體用' }] } });
    const s = GG.session.create(input);
    T.deepEq(s.suggestion, { by: 'ai', items: [{ id: 'meihua', reason: '看體用' }] });
    input.plannedMethods[0].id = 'x'; T.eq(s.plannedMethods[0].id, 'liuyao');
  });
  await T.check('next 依順序回下一個未占的方法，全占完回 null', () => {
    const s = mkSession();
    T.deepEq(GG.session.next(s), { id: 'liuyao', castOption: 'coins' });
    s.readingIds = ['a'];
    T.deepEq(GG.session.next(s), { id: 'meihua', castOption: 'time' });
    s.readingIds = ['a', 'b'];
    T.eq(GG.session.next(s), null);
  });

  await T.check('create 接受擲筊與六十甲子籤，next 依計畫順序', () => {
    const plan = [{ id: 'qian', castOption: 'temple' }, { id: 'liuyao', castOption: 'yarrow' }, { id: 'jiaobei', castOption: 'online' }, { id: 'meihua', castOption: 'numbers' }];
    const s = mkSession({ plannedMethods: plan });
    T.deepEq(s.plannedMethods, plan);
    plan.forEach((p, i) => { s.readingIds = plan.slice(0, i).map((x, k) => 'r' + k); T.deepEq(GG.session.next(s), p); });
    s.readingIds = ['r0', 'r1', 'r2', 'r3']; T.eq(GG.session.next(s), null);
    T.throws(() => mkSession({ plannedMethods: [{ id: 'jiaobei', castOption: 'temple' }] }), '擲筊沒有 temple');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'qian', castOption: 'physical' }] }), '籤沒有 physical');
  });

  await T.check('add 後 get/list 回傳拷貝，重複 id 拒絕', () => {
    const { st } = mk(); const s = mkSession();
    T.ok(st.add(s).ok); T.eq(st.add(s).ok, false);
    st.get(s.id).question = '被改了'; st.list()[0].question = '被改了';
    T.eq(st.get(s.id).question, s.question);
    T.eq(st.get('ggs-nope'), null);
  });
  await T.check('list 依 createdAt 新到舊', () => {
    const { st } = mk();
    const a = mkSession({ createdAt: '2026-12-01T01:00:00.000Z' }), b = mkSession({ createdAt: '2026-12-02T01:00:00.000Z' });
    st.add(a); st.add(b);
    T.deepEq(st.list().map(x => x.id), [b.id, a.id]);
  });
  await T.check('attachReading 依順序占位，最後一個自動 complete', () => {
    const { st } = mk(); const s = mkSession(); st.add(s);
    T.ok(st.attachReading(s.id, 'gg-1', 'liuyao').ok);
    let r = st.get(s.id); T.deepEq(r.readingIds, ['gg-1']); T.eq(r.status, 'open');
    T.ok(st.attachReading(s.id, 'gg-2', 'meihua').ok);
    r = st.get(s.id); T.deepEq(r.readingIds, ['gg-1', 'gg-2']); T.eq(r.status, 'complete');
  });
  await T.check('attachReading 順序不對、重複占位、已完成、不存在、空 readingId 都回 ok:false 且不改檔', () => {
    const { s: raw, st } = mk(); const s = mkSession(); st.add(s);
    const before = raw.getItem('sk');
    T.eq(st.attachReading(s.id, 'gg-2', 'meihua').ok, false, '順序不對');
    T.eq(st.attachReading(s.id, 'gg-x', 'bazi').ok, false, '不在計畫內');
    T.eq(st.attachReading(s.id, '', 'liuyao').ok, false, '空 readingId');
    T.eq(st.attachReading('ggs-nope', 'gg-1', 'liuyao').ok, false, '不存在');
    T.eq(raw.getItem('sk'), before, '失敗不改檔');
    st.attachReading(s.id, 'gg-1', 'liuyao');
    T.eq(st.attachReading(s.id, 'gg-1b', 'liuyao').ok, false, '重複占位');
    st.attachReading(s.id, 'gg-2', 'meihua');
    T.eq(st.attachReading(s.id, 'gg-3', 'meihua').ok, false, '已完成');
    T.eq(st.get(s.id).readingIds.length, 2);
  });
  await T.check('同一則問事紀錄不可占兩個位置', () => {
    const { st } = mk(); const s = mkSession(); st.add(s);
    st.attachReading(s.id, 'gg-1', 'liuyao');
    T.eq(st.attachReading(s.id, 'gg-1', 'meihua').ok, false);
  });
  await T.check('沒有任何修改 plannedMethods 的方法（開席後不可追加）', () => {
    const { st } = mk(); const s = mkSession(); st.add(s);
    ['addMethod', 'addPlannedMethod', 'setPlannedMethods', 'update', 'replace'].forEach(n => T.eq(st[n], undefined, n));
    const before = JSON.stringify(st.get(s.id).plannedMethods);
    st.attachReading(s.id, 'gg-1', 'liuyao'); st.attachReading(s.id, 'gg-2', 'meihua');
    T.eq(JSON.stringify(st.get(s.id).plannedMethods), before);
  });
  await T.check('addCastStart 只增不減、只收 next() 的方法、席完成後拒絕、舊席沒有欄位也能讀', () => {
    const { s, st } = mk(); const a = mkSession();
    const old = JSON.parse(JSON.stringify(a)); delete old.castStarts; // 舊席沒有 castStarts
    T.ok(st.add(old).ok);
    T.eq(st.get(a.id).castStarts, undefined, '舊席可讀');
    T.eq(st.addCastStart(a.id, { methodId: 'meihua', at: 't' }).error, 'wrong method', '不是輪到的方法');
    T.eq(st.addCastStart('nope', { methodId: 'liuyao' }).error, 'not found');
    T.ok(st.addCastStart(a.id, { methodId: 'liuyao', at: '2026-12-02T02:00:00.000Z' }).ok);
    T.ok(st.addCastStart(a.id, { methodId: 'liuyao', at: '2026-12-02T02:05:00.000Z' }).ok);
    T.deepEq(st.get(a.id).castStarts.map(x => x.at), ['2026-12-02T02:00:00.000Z', '2026-12-02T02:05:00.000Z']);
    T.ok(st.attachReading(a.id, 'r1', 'liuyao').ok);
    T.eq(st.get(a.id).castStarts.length, 2, '占位後紀錄仍在');
    T.eq(st.addCastStart(a.id, { methodId: 'liuyao' }).error, 'wrong method', '六爻已占，next 是梅花');
    T.ok(st.attachReading(a.id, 'r2', 'meihua').ok);
    T.eq(st.addCastStart(a.id, { methodId: 'meihua' }).error, 'complete', '席完成');
    T.eq(st.get(a.id).castStarts.length, 2, '完成後沒有新增');
  });
  await T.check('addCastStart 選填 number：1–60 整數照存；不帶照舊只存 methodId 與 at；其他值丟棄、仍記這一筆', () => {
    const { st } = mk();
    const q = GG.session.create({ question: '測試：席內求籤', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'online' }] });
    T.ok(st.add(q).ok);
    const tr = '60jiazi'; // 3d Task 7：籤號範圍依籤系，一律帶籤系
    T.ok(st.addCastStart(q.id, { methodId: 'qian', at: '2026-12-02T03:00:00.000Z', number: 33, tradition: tr }).ok);
    T.ok(st.addCastStart(q.id, { methodId: 'qian', at: '2026-12-02T03:01:00.000Z', tradition: tr }).ok);
    T.ok(st.addCastStart(q.id, { methodId: 'qian', at: '2026-12-02T03:02:00.000Z', number: 60, tradition: tr }).ok);
    T.ok(st.addCastStart(q.id, { methodId: 'qian', at: '2026-12-02T03:03:00.000Z', number: 1, tradition: tr }).ok);
    [0, 61, 1.5, '7', null, NaN, -3].forEach(n => T.ok(st.addCastStart(q.id, { methodId: 'qian', at: 'x', number: n, tradition: tr }).ok, '無效 number 仍記一筆：' + n));
    const cs = st.get(q.id).castStarts;
    T.deepEq(cs[0], { methodId: 'qian', at: '2026-12-02T03:00:00.000Z', number: 33 });
    T.deepEq(cs[1], { methodId: 'qian', at: '2026-12-02T03:01:00.000Z' }, '不帶 number 照舊');
    T.eq(cs[2].number, 60); T.eq(cs[3].number, 1);
    T.eq(cs.length, 11);
    cs.slice(4).forEach(x => T.ok(!('number' in x), '無效 number 要丟棄：' + JSON.stringify(x)));
  });
  // ---- 3d Task 6：一問一席的籤系 ----
  await T.check('create：求籤可帶籤系（60jiazi／guandi100）並由 next 帶出；不帶照舊（讀作六十甲子籤）；未知籤系或非求籤帶籤系丟錯', () => {
    const plan = [{ id: 'qian', castOption: 'online', tradition: 'guandi100' }, { id: 'jiaobei', castOption: 'online' }];
    const s = mkSession({ plannedMethods: plan });
    T.deepEq(s.plannedMethods, plan);
    T.deepEq(GG.session.next(s), { id: 'qian', castOption: 'online', tradition: 'guandi100' });
    const s6 = mkSession({ plannedMethods: [{ id: 'qian', castOption: 'temple', tradition: '60jiazi' }] });
    T.deepEq(GG.session.next(s6), { id: 'qian', castOption: 'temple', tradition: '60jiazi' });
    T.deepEq(mkSession({ plannedMethods: [{ id: 'qian', castOption: 'temple' }] }).plannedMethods, [{ id: 'qian', castOption: 'temple' }], '不帶籤系照舊');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'qian', castOption: 'online', tradition: 'guanyin100' }] }), '未知籤系');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'qian', castOption: 'online', tradition: null }] }), 'null 籤系');
    T.throws(() => mkSession({ plannedMethods: [{ id: 'jiaobei', castOption: 'online', tradition: '60jiazi' }] }), '擲筊沒有籤系');
  });
  await T.check('addCastStart 籤號範圍依該筆籤系首數：關帝 1–100 照存、101 丟棄；六十甲子 61 丟棄；不帶或未知籤系丟棄號碼、仍記一筆', () => {
    const { st } = mk();
    const q = GG.session.create({ question: '測試：席內關帝求籤', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'online', tradition: 'guandi100' }] });
    T.ok(st.add(q).ok);
    const add = (number, tradition) => T.ok(st.addCastStart(q.id, Object.assign({ methodId: 'qian', at: 't', number }, tradition === undefined ? {} : { tradition })).ok);
    add(88, 'guandi100'); add(100, 'guandi100'); add(101, 'guandi100'); add(61, '60jiazi'); add(61); add(60); add(7, 'guanyin100');
    const cs = st.get(q.id).castStarts;
    T.eq(cs.length, 7, '每次都記一筆');
    // 3d Task 7：不帶籤系不再當六十甲子籤（add(60) 不帶籤系 → 丟棄號碼）
    T.deepEq(cs.map(x => x.number), [88, 100, undefined, undefined, undefined, undefined, undefined]);
    T.deepEq(cs[0], { methodId: 'qian', at: 't', number: 88 }, '紀錄形狀不變（不另存籤系）');
  });
  await T.check('addSynthesis 不完整時拒絕、完整後只追加', () => {
    const { s: raw, st } = mk(); const s = mkSession(); st.add(s);
    st.attachReading(s.id, 'gg-1', 'liuyao');
    const before = raw.getItem('sk');
    T.eq(st.addSynthesis(s.id, { at: 't', model: 'm', text: '合參' }).ok, false, '尚未 complete');
    T.eq(raw.getItem('sk'), before);
    st.attachReading(s.id, 'gg-2', 'meihua');
    T.ok(st.addSynthesis(s.id, { at: '2026-12-03T00:00:00.000Z', model: 'm1', text: ' 一 ' }).ok);
    T.ok(st.addSynthesis(s.id, { at: '2026-12-04T00:00:00.000Z', model: 'm2', text: '二' }).ok);
    T.deepEq(st.get(s.id).synthesis, [
      { at: '2026-12-03T00:00:00.000Z', model: 'm1', text: '一' },
      { at: '2026-12-04T00:00:00.000Z', model: 'm2', text: '二' }]);
    T.eq(st.addSynthesis(s.id, { text: '  ' }).ok, false, '空白');
    T.eq(st.addSynthesis('ggs-nope', { text: 'x' }).ok, false, '不存在');
    T.eq(st.get(s.id).synthesis.length, 2);
  });
  await T.check('remove 只刪席，不動問事紀錄', () => {
    const readings = GG.store.create(GG.store.memoryStorage(), 'rk');
    readings.add({ id: 'gg-1', castAt: '2026-12-02T00:00:00.000Z', question: 'q' });
    const { st } = mk(); const s = mkSession(); st.add(s);
    st.attachReading(s.id, 'gg-1', 'liuyao');
    T.ok(st.remove(s.id).ok);
    T.eq(st.get(s.id), null);
    T.ok(readings.get('gg-1'), '問事仍在');
    T.eq(st.remove(s.id).ok, false);
  });
  await T.check('exportJSON 含 sessions', () => {
    const { st } = mk(); st.add(mkSession());
    const o = JSON.parse(st.exportJSON());
    T.eq(o.app, 'guanguan'); T.eq(o.schema, 1); T.eq(o.sessions.length, 1); T.ok(o.exportedAt);
  });
  await T.check('壞掉的存檔先備份再重置', () => {
    const { s, st } = mk(); s.setItem('sk', '{壞掉');
    T.deepEq(st.list(), []);
    const backup = s.keys().find(k => k.indexOf('sk_corrupt_') === 0);
    T.ok(backup); T.eq(s.getItem(backup), '{壞掉');
  });
  await T.check('壞檔無法備份時不刪原檔並停止一切寫入', () => {
    const m = GG.store.memoryStorage();
    const s = {
      getItem: k => m.getItem(k),
      setItem: (k, v) => { if (k.indexOf('_corrupt_') >= 0) throw new Error('QuotaExceededError'); m.setItem(k, v); },
      removeItem: k => m.removeItem(k), keys: () => m.keys()
    };
    m.setItem('sk', '{壞掉');
    const st = GG.sessionStore.create(s, 'sk');
    T.deepEq(st.list(), []);
    T.eq(m.getItem('sk'), '{壞掉', '原檔不應被刪');
    const E = { ok: false, error: '紀錄檔損壞且無法備份，為避免覆蓋已停止寫入' };
    T.deepEq(st.add(mkSession()), E);
    T.deepEq(st.attachReading('x', 'y', 'liuyao'), E);
    T.deepEq(st.addSynthesis('x', { text: 'a' }), E);
    T.deepEq(st.remove('x'), E);
    T.eq(m.getItem('sk'), '{壞掉');
  });
  await T.check('非紀錄元素略過、寫回時原樣保留', () => {
    const { s, st } = mk(); const a = mkSession();
    s.setItem('sk', JSON.stringify([42, null, { noid: 1 }]));
    T.deepEq(st.list(), []);
    T.ok(st.add(a).ok);
    T.deepEq(JSON.parse(s.getItem('sk')).slice(0, 3), [42, null, { noid: 1 }]);
    T.eq(st.list().length, 1);
  });
  await T.check('預設 key 為 guanguan_sessions_v1，persistent 欄位存在', () => {
    const s = GG.store.memoryStorage(); const st = GG.sessionStore.create(s);
    st.add(mkSession()); T.ok(s.getItem('guanguan_sessions_v1')); T.eq(typeof st.persistent, 'boolean');
  });
});
