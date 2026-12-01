T.suite('hexagram', async () => {
  await T.check('需：[7,7,7,8,7,8] 零動', () => {
    const a = GG.hex.analyze([7, 7, 7, 8, 7, 8]);
    T.eq(a.primary, 5); T.deepEq(a.moving, []); T.eq(a.changed, null); T.eq(a.changedBinary, null);
  });
  await T.check('乾全動 → 坤', () => {
    const a = GG.hex.analyze([9, 9, 9, 9, 9, 9]);
    T.eq(a.primary, 1); T.deepEq(a.moving, [1, 2, 3, 4, 5, 6]); T.eq(a.changed, 2);
  });
  await T.check('坤初爻動 → 復（24)', () => {
    const a = GG.hex.analyze([6, 8, 8, 8, 8, 8]);
    T.eq(a.primary, 2); T.deepEq(a.moving, [1]); T.eq(a.changed, 24);
  });
  await T.check('4096 組合：本卦/之卦/動爻自洽', () => {
    T.allLineSets().forEach(v => {
      const a = GG.hex.analyze(v);
      T.eq(GG.hex.byNumber(a.primary).binary, v.map(x => (x === 7 || x === 9) ? '1' : '0').join(''), 'primary ' + v);
      const mv = v.map((x, i) => (x === 6 || x === 9) ? i + 1 : 0).filter(Boolean);
      T.deepEq(a.moving, mv, 'moving ' + v);
      if (mv.length) T.eq(GG.hex.byNumber(a.changed).binary, v.map(x => (x === 7 || x === 6) ? '1' : '0').join(''), 'changed ' + v);
      else T.eq(a.changed, null);
    });
  });
  await T.check('拒絕不合法爻值', () => {
    T.throws(() => GG.hex.analyze([7, 7, 7, 7, 7]));
    T.throws(() => GG.hex.analyze([7, 7, 7, 7, 7, 5]));
  });
  await T.check('text:卦辭/爻辭/用九', () => {
    T.eq(GG.hex.text(1, 'judgment').label, '卦辭');
    const l = GG.hex.text(1, 'line', 1);
    T.eq(l.label, '初九'); T.ok(l.original.indexOf('潛龍勿用') >= 0);
    T.eq(GG.hex.text(1, 'yong').label, '用九');
    T.throws(() => GG.hex.text(5, 'yong'));
    T.throws(() => GG.hex.text(1, 'line', 7));
    T.throws(() => GG.hex.byNumber(65));
  });
  await T.check('與 ven-i 對照組：4096 組合本卦、之卦名稱一致', () => {
    T.allLineSets().forEach(v => {
      const a = GG.hex.analyze(v), ol = VENI_ORACLE.toOracleLines(v);
      T.eq(GG.hex.byNumber(a.primary).name, VENI_ORACLE.buildHex(ol), 'primary ' + v);
      if (a.changed) T.eq(GG.hex.byNumber(a.changed).name, VENI_ORACLE.transformedHex(ol), 'changed ' + v);
    });
  });
});
