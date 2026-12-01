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
});
