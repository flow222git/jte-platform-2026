T.suite('yarrow', async () => {
  const seqRand = arr => { let i = 0; return (lo, hi) => { const v = arr[i++ % arr.length]; if (v < lo || v > hi) throw new Error('rand 越界 ' + v + ' ' + lo + '-' + hi); return v; }; };
  // 快速 seeded PRNG（mulberry32），只供模擬提速；分堆流程仍走真實 change。
  const seeded = seed => { let a = seed >>> 0; return (lo, hi) => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return lo + Math.floor(u * (hi - lo + 1)); }; };
  await T.check('change:策數守恆、掛一、去策', () => {
    const rnd = seeded(7);
    for (let k = 0; k < 2000; k++) {
      for (const n of [49, 45, 41, 37, 44, 40, 36, 32]) {
        const c = GG.yarrow.change(n, rnd);
        T.eq(c.split[0] + c.split[1], n); T.eq(c.hung, 1); T.ok(c.split[0] >= 1 && c.split[1] >= 2);
        T.eq(c.removed, 1 + c.remainders[0] + c.remainders[1]); T.eq(c.after, n - c.removed);
        c.remainders.forEach(x => T.ok(x >= 1 && x <= 4));
      }
    }
  });
  await T.check('line:第一變去 5 或 9，後兩變去 4 或 8', () => {
    const rnd = seeded(11);
    for (let k = 0; k < 3000; k++) {
      const L = GG.yarrow.line(rnd);
      T.eq(L.changes.length, 3);
      T.ok([5, 9].includes(L.changes[0].removed), 'c1 ' + L.changes[0].removed);
      T.ok([4, 8].includes(L.changes[1].removed)); T.ok([4, 8].includes(L.changes[2].removed));
      T.eq(L.changes[0].after, 49 - L.changes[0].removed);
      T.eq(L.value * 4, L.changes[2].after); T.ok([6, 7, 8, 9].includes(L.value));
    }
  });
  await T.check('注入固定亂數得到固定結果', () => {
    // 49:左 20、右 29,掛一後右 28;20%4→4、28%4→4;去 9,剩 40
    const c = GG.yarrow.change(49, seqRand([20]));
    T.deepEq(c.split, [20, 29]); T.deepEq(c.remainders, [4, 4]); T.eq(c.removed, 9); T.eq(c.after, 40);
    const d = GG.yarrow.change(49, seqRand([22]));
    T.deepEq(d.split, [22, 27]); T.deepEq(d.remainders, [2, 2]); T.eq(d.removed, 5); T.eq(d.after, 44);
    // 三變固定:左 20(去 9,剩 40) → 左 10、右 30、rest 29(10%4=2、29%4=1,去 4,剩 36) → 左 12、rest 23(12%4→4、23%4=3,去 8,剩 28) → 7
    const L = GG.yarrow.line(seqRand([20, 10, 12]));
    T.eq(L.value, 7); T.deepEq(L.changes.map(x => x.after), [40, 36, 28]);
  });
  await T.check('預設 crypto 亂數落在範圍內且 line 可用', () => {
    for (let i = 0; i < 200; i++) { const v = GG.yarrow.defaultRand(3, 9); T.ok(v >= 3 && v <= 9 && Number.isInteger(v)); }
    T.ok([6, 7, 8, 9].includes(GG.yarrow.line().value));
  });
  // 此測試只檢驗「符合餘數均勻假設下的傳統機率」，不代表與實際用手分堆的分布一致。
  await T.check('10 萬次模擬符合餘數均勻假設下的傳統機率（±1%）', () => {
    const rnd = seeded(20261202), cnt = { 6: 0, 7: 0, 8: 0, 9: 0 }, N = 100000;
    for (let i = 0; i < N; i++) cnt[GG.yarrow.line(rnd).value]++;
    const exp = { 6: 1 / 16, 7: 5 / 16, 8: 7 / 16, 9: 3 / 16 };
    window.__yarrowProp = JSON.stringify(Object.keys(cnt).map(k => k + ':' + (cnt[k] / N).toFixed(4)));
    for (const k of [6, 7, 8, 9]) T.ok(Math.abs(cnt[k] / N - exp[k]) <= 0.01, k + ' 實測 ' + (cnt[k] / N));
  });
});
