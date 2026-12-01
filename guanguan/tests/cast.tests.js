T.suite('cast', async () => {
  const fixed = bytes => n => Uint8Array.from(bytes.slice(0, n));
  await T.check('tossLine:奇數位元組=正（3）、偶數=反（2)', () => {
    T.deepEq(GG.cast.tossLine(fixed([1, 0, 255])), [3, 2, 3]);
  });
  await T.check('tossLine 預設用 crypto，只出 2 或 3', () => {
    for (let i = 0; i < 200; i++) {
      const c = GG.cast.tossLine();
      T.eq(c.length, 3);
      c.forEach(x => T.ok(x === 2 || x === 3, 'coin ' + x));
    }
  });
  await T.check('6/7/8/9 分布接近 1:3:3:1', () => {
    const cnt = { 6: 0, 7: 0, 8: 0, 9: 0 }, N = 16000;
    for (let i = 0; i < N; i++) cnt[GG.cast.lineValue(GG.cast.tossLine())]++;
    const exp = { 6: N / 8, 7: 3 * N / 8, 8: 3 * N / 8, 9: N / 8 };
    [6, 7, 8, 9].forEach(k => T.ok(Math.abs(cnt[k] - exp[k]) < exp[k] * 0.2, k + ' 出現 ' + cnt[k]));
  });
  await T.check('manualLine:heads=3、tails=2', () => {
    T.deepEq(GG.cast.manualLine(['heads', 'tails', 'heads']), [3, 2, 3]);
  });
  await T.check('manualLine 拒絕錯誤輸入', () => {
    T.throws(() => GG.cast.manualLine(['heads', 'tails']));
    T.throws(() => GG.cast.manualLine(['heads', 'tails', 'edge']));
  });
  await T.check('lineValue:6/7/8/9', () => {
    T.eq(GG.cast.lineValue([2, 2, 2]), 6);
    T.eq(GG.cast.lineValue([3, 2, 2]), 7);
    T.eq(GG.cast.lineValue([3, 3, 2]), 8);
    T.eq(GG.cast.lineValue([3, 3, 3]), 9);
  });
  await T.check('lineValue 拒絕非 2/3 或枚數不對', () => {
    T.throws(() => GG.cast.lineValue([1, 2, 3]));
    T.throws(() => GG.cast.lineValue([2, 2]));
  });
  await T.check('linesFromCoins 由初爻起', () => {
    T.deepEq(GG.cast.linesFromCoins([[3, 3, 3], [2, 2, 2], [3, 2, 2], [3, 3, 2], [2, 2, 2], [3, 3, 3]]), [9, 6, 7, 8, 6, 9]);
    T.throws(() => GG.cast.linesFromCoins([[2, 2, 2]]));
  });
});
