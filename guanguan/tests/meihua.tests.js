// 梅花易數核心：時間／數字起卦、互卦、變卦、體用、驗收占例、64×6 全組合、非法輸入
T.suite('meihua', async () => {
  const MH = GG.meihua, H = GG.hex, A = GG.MEIHUA_ACCEPTANCE;
  const TRIS = ['乾', '兌', '離', '震', '巽', '坎', '艮', '坤'];
  const full = n => H.byNumber(n).fullName;
  const sortPair = a => a.slice().sort().join('');

  await T.check('8 個先天數各自對應正確經卦（兩數起卦，餘 0 取 8）', () => {
    TRIS.forEach((t, i) => {
      const n = i + 1;
      T.eq(MH.fromNumbers(n, 1, '子').upper, t, '上卦 ' + n);
      T.eq(MH.fromNumbers(1, n, '子').lower, t, '下卦 ' + n);
      T.eq(MH.fromNumbers(n + 8, 1, '子').upper, t, '上卦 ' + (n + 8));
    });
    T.eq(MH.fromNumbers(8, 8, '子').upper, '坤', '8 餘 0 取 8');
    T.eq(MH.fromNumbers(16, 8, '子').upper, '坤', '16 餘 0 取 8');
  });

  await T.check('動爻餘 0 取 6、不滿 6 用原數', () => {
    T.eq(MH.fromNumbers(2, 3, '子').moving, 6, '2+3+1=6');
    T.eq(MH.fromNumbers(5, 6, '子').moving, 6, '5+6+1=12');
    T.eq(MH.fromNumbers(1, 1, '子').moving, 3);
    T.eq(MH.fromNumbers(1, 1, '丑').moving, 4);
  });

  await T.check('觀梅占參考值：兌上離下、初爻動、澤火革→澤山咸、互天風姤、用離體兌、用克體', () => {
    const c = MH.fromTimeParts({ yearBranch: '辰', lunarMonth: 12, lunarDay: 17, hourBranch: '申' });
    T.eq(c.upper, '兌'); T.eq(c.lower, '離'); T.eq(c.moving, 1);
    T.eq(full(c.primaryHex), '澤火革'); T.eq(full(c.changedHex), '澤山咸'); T.eq(full(c.mutualHex), '天風姤');
    T.eq(c.ti, '兌'); T.eq(c.yong, '離'); T.eq(c.tiElement, '金'); T.eq(c.yongElement, '火');
    T.eq(c.relation, 'yong-ke-ti');
    T.eq(c.ruleSetVersion, 'meihua-v1'); T.eq(c.method, 'time');
  });

  await T.check('GG.MEIHUA_ACCEPTANCE 逐例（null 不斷言；mutual 不分順序）；text 例明示略過', () => {
    A.forEach(ex => {
      const i = ex.input, e = ex.expected;
      if (i.method === 'text') { return; }
      const c = i.method === 'time'
        ? MH.fromTimeParts(i)
        : MH.fromNumbers(i.numbers[0], i.numbers[1], i.hourBranch);
      const m = ex.id + ' ';
      T.eq(c.upper, e.upper, m + 'upper'); T.eq(c.lower, e.lower, m + 'lower'); T.eq(c.moving, e.moving, m + 'moving');
      T.eq(full(c.primaryHex), e.primary, m + 'primary');
      const mh = H.byNumber(c.mutualHex);
      T.eq(sortPair([mh.upper, mh.lower]), sortPair(e.mutual), m + 'mutual');
      if (e.changed !== null) T.eq(full(c.changedHex), e.changed, m + 'changed');
      if (e.ti !== null) T.eq(c.ti, e.ti, m + 'ti');
      if (e.yong !== null) T.eq(c.yong, e.yong, m + 'yong');
      if (e.relation !== null && e.ti !== null) T.eq(c.relation, e.relation, m + 'relation');
    });
  });

  for (const ex of A.filter(x => x.input.method === 'text')) {
    T.skip('字占驗收例 ' + ex.id, '3a 不做 fromText，略過');
  }

  await T.check('64 卦 × 6 動爻：互卦變卦可查、體用在上下卦且不同、五種關係皆出現、lines 與 analyze 一致', () => {
    const seen = {};
    let n = 0;
    GG.HEXAGRAMS.list.forEach(h => {
      for (let mv = 1; mv <= 6; mv++) {
        const un = TRIS.indexOf(h.upper) + 1, ln = TRIS.indexOf(h.lower) + 1;
        const BR = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
        let hi = 0; while ((un + ln + hi + 1) % 6 !== mv % 6) hi++;
        const c = MH.fromNumbers(un, ln, BR[hi]);
        T.eq(c.moving, mv, h.fullName + ' 動爻'); T.eq(c.primaryHex, h.number, h.fullName + ' 本卦');
        T.ok(H.byNumber(c.mutualHex) && H.byNumber(c.changedHex), '互變可查');
        T.ok([c.upper, c.lower].indexOf(c.ti) >= 0 && [c.upper, c.lower].indexOf(c.yong) >= 0, '體用在上下卦');
        T.eq(c.yongPosition, mv >= 4 ? 'upper' : 'lower', '用位置');
        T.eq(c.tiPosition, mv >= 4 ? 'lower' : 'upper', '體位置');
        T.eq(c.yong, c[c.yongPosition], '用＝該位置經卦');
        T.eq(c.ti, c[c.tiPosition], '體＝該位置經卦');
        const ty = c.ruleTrace.filter(t => t.ruleId === 'ti-yong')[0];
        T.eq(ty.output.tiPosition, c.tiPosition, 'trace 體位置'); T.eq(ty.output.yongPosition, c.yongPosition, 'trace 用位置');
        const a = H.analyze(c.lines);
        T.eq(a.primary, c.primaryHex); T.eq(a.changed, c.changedHex); T.deepEq(a.moving, [mv]);
        seen[c.relation] = 1; n++;
      }
    });
    T.eq(n, 384);
    ['yong-sheng-ti', 'ti-ke-yong', 'bi-he', 'ti-sheng-yong', 'yong-ke-ti'].forEach(r => T.ok(seen[r], '缺關係 ' + r));
  });

  await T.check('乾坤無互：乾為天、坤為地互其變卦，其餘用本卦；ruleTrace 有記錄', () => {
    const q = MH.fromNumbers(1, 1, '子');
    T.eq(q.primaryHex, 1);
    const cb = H.byNumber(q.changedHex).binary;
    T.eq(q.mutualHex, H.byBinary(cb.slice(1, 4) + cb.slice(2, 5)).number, '乾取變卦之互');
    T.ok(q.ruleTrace.some(t => t.ruleId === 'mutual-qian-kun'), '乾坤無互 trace');
    const k = MH.fromNumbers(8, 8, '子');
    T.eq(k.primaryHex, 2);
    T.ok(k.ruleTrace.some(t => t.ruleId === 'mutual-qian-kun'));
    const g = MH.fromNumbers(1, 5, '子');
    T.ok(!g.ruleTrace.some(t => t.ruleId === 'mutual-qian-kun'), '非純卦不用');
  });

  await T.check('ruleTrace：規則 id 皆在 GG.MEIHUA.rules，附 sourceId 與 status', () => {
    const ids = GG.MEIHUA.rules.map(r => r.id);
    const c = MH.fromTimeParts({ yearBranch: '辰', lunarMonth: 12, lunarDay: 17, hourBranch: '申' });
    c.ruleTrace.forEach(t => {
      T.ok(ids.indexOf(t.ruleId) >= 0, '未知規則 ' + t.ruleId);
      T.ok(t.sourceId && t.status, 'sourceId/status');
    });
    T.ok(c.ruleTrace.some(t => t.ruleId === 'relation-from-ti' && t.output === '用克體'));
  });

  await T.check('fromTime：經 GG.cal.lunarDate 轉農曆，與 fromTimeParts 一致，記錄 leap 與待查證規則', () => {
    const ms = Date.UTC(2024, 1, 10, 4, 0, 0);
    const l = GG.cal.lunarDate(ms, 'Asia/Taipei', '23');
    const c = MH.fromTime(ms, 'Asia/Taipei', '23');
    const p = MH.fromTimeParts({ yearBranch: l.yearBranch, lunarMonth: l.month, lunarDay: l.day, hourBranch: l.hourBranch });
    T.eq(c.primaryHex, p.primaryHex); T.eq(c.moving, p.moving); T.eq(c.inputs.leap, l.leap);
    T.ok(c.ruleTrace.some(t => t.ruleId === 'year-lunar' && t.status === 'pending'));
    T.ok(c.ruleTrace.some(t => t.ruleId === 'lunar-month-day'));
  });

  await T.check('乾為天體用位置：動初爻用在下、動上爻用在上，體用同名但位置互換', () => {
    const BR = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const pick = mv => { for (const b of BR) { const c = MH.fromNumbers(1, 1, b); if (c.moving === mv) return c; } throw new Error('找不到動爻 ' + mv); };
    const c1 = pick(1), c6 = pick(6);
    T.eq(c1.ti, c1.yong); T.eq(c6.ti, c6.yong);
    T.eq(c1.yongPosition, 'lower'); T.eq(c1.tiPosition, 'upper');
    T.eq(c6.yongPosition, 'upper'); T.eq(c6.tiPosition, 'lower');
  });

  await T.check('fromTime 閏月：2023 閏二月沿用月數 2、leap 為 true、未指定 ziRule 不寫死', () => {
    const ms = Date.UTC(2023, 2, 25, 4, 0, 0); // 2023-03-25 12:00 Asia/Taipei，閏二月初四
    const l = GG.cal.lunarDate(ms, 'Asia/Taipei');
    T.eq(l.leap, true); T.eq(l.month, 2);
    const c = MH.fromTime(ms, 'Asia/Taipei');
    T.eq(c.inputs.leap, true); T.eq(c.inputs.lunarMonth, 2);
    T.ok(!('ziRule' in c.inputs), '未指定則不記');
    T.eq(MH.fromTime(ms, 'Asia/Taipei', '00').inputs.ziRule, '00');
    const lm = c.ruleTrace.filter(t => t.ruleId === 'lunar-month-day')[0];
    T.eq(lm.output.month, 2); T.ok(lm.output.leapNote);
  });

  await T.check('非法輸入主動丟錯', () => {
    [0, -1, 1.5, 10000, NaN, '3', null].forEach(x => {
      T.throws(() => MH.fromNumbers(x, 1, '子'), '第一數 ' + x);
      T.throws(() => MH.fromNumbers(1, x, '子'), '第二數 ' + x);
    });
    T.throws(() => MH.fromNumbers(1, 2), '缺時支');
    T.throws(() => MH.fromNumbers(1, 2, '甲'), '時支非地支');
    const ok = { yearBranch: '辰', lunarMonth: 1, lunarDay: 1, hourBranch: '子' };
    T.throws(() => MH.fromTimeParts(Object.assign({}, ok, { yearBranch: 'x' })));
    T.throws(() => MH.fromTimeParts(Object.assign({}, ok, { lunarMonth: 13 })));
    T.throws(() => MH.fromTimeParts(Object.assign({}, ok, { lunarMonth: 0 })));
    T.throws(() => MH.fromTimeParts(Object.assign({}, ok, { lunarDay: 31 })));
    T.throws(() => MH.fromTimeParts(Object.assign({}, ok, { lunarDay: 1.5 })));
  });
});
