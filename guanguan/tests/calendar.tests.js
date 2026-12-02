// 曆法核心:四柱、子時換日、時區、旬空、邊界提醒、支援範圍
// 參考值見 .superpowers/sdd/najia/global-constraints.md(五虎遁、五鼠遁、旬空、月支、日柱基準)。
T.suite('calendar', async () => {
  const C = GG.cal;
  const J = GG.JIEQI;
  const MIN = 60000, HOUR = 3600000;
  const TPE = 'Asia/Taipei', LON = 'Europe/London';
  const gz = p => p.stem + p.branch;
  // 台北當地時間(UTC+8,無夏令)→ UTC 毫秒
  const tpe = (y, m, d, hh, mm) => Date.UTC(y, m - 1, d, hh - 8, mm);
  const term = (y, name) => J.terms[y][J.names.indexOf(name)];

  await T.check('localParts:2024 立春 = 2024-02-04 16:27 Asia/Taipei(表值換算)', () => {
    T.deepEq(C.localParts(term(2024, '立春'), TPE), { y: 2024, m: 2, d: 4, hh: 16, mm: 27 });
  });
  await T.check('localParts:Europe/London 冬令 UTC+0、夏令 UTC+1', () => {
    T.deepEq(C.localParts(Date.UTC(2024, 0, 15, 12, 0), LON), { y: 2024, m: 1, d: 15, hh: 12, mm: 0 });
    T.deepEq(C.localParts(Date.UTC(2024, 6, 1, 12, 0), LON), { y: 2024, m: 7, d: 1, hh: 13, mm: 0 });
    T.deepEq(C.localParts(Date.UTC(2024, 6, 1, 23, 30), LON), { y: 2024, m: 7, d: 2, hh: 0, mm: 30 });
  });

  await T.check('日柱基準:1949-10-01 甲子、2000-01-01 戊午', () => {
    const a = C.dayPillar(1949, 10, 1);
    T.eq(gz(a), '甲子'); T.eq(a.index, 0);
    const b = C.dayPillar(2000, 1, 1);
    T.eq(gz(b), '戊午'); T.eq(b.index, 54);
  });
  await T.check('日柱:連續日期序號 +1、跨月跨年', () => {
    T.eq(C.dayPillar(2000, 1, 2).index, 55);
    T.eq(C.dayPillar(1999, 12, 31).index, 53);
    T.eq(gz(C.dayPillar(2024, 3, 10)), '癸酉');
    T.eq(gz(C.dayPillar(2024, 3, 11)), '甲戌');
    T.eq((C.dayPillar(2024, 3, 1).index - C.dayPillar(2024, 2, 28).index + 60) % 60, 2); // 2024 閏年
  });

  await T.check('2024 立春前後一分鐘:年柱癸卯→甲辰、月柱乙丑→丙寅', () => {
    const t = term(2024, '立春');
    const a = C.pillars(t - MIN, TPE), b = C.pillars(t + MIN, TPE);
    T.eq(gz(a.year), '癸卯'); T.eq(gz(a.month), '乙丑'); T.eq(a.monthBranch, '丑');
    T.eq(gz(b.year), '甲辰'); T.eq(gz(b.month), '丙寅'); T.eq(b.monthBranch, '寅');
  });
  await T.check('2024 驚蟄前後一分鐘:月柱丙寅→丁卯,年柱不變', () => {
    const t = term(2024, '驚蟄');
    const a = C.pillars(t - MIN, TPE), b = C.pillars(t + MIN, TPE);
    T.eq(gz(a.month), '丙寅'); T.eq(gz(b.month), '丁卯');
    T.eq(gz(a.year), '甲辰'); T.eq(gz(b.year), '甲辰');
  });
  await T.check('一月:小寒前屬上一干支年子月,小寒到立春屬丑月', () => {
    const a = C.pillars(tpe(2024, 1, 3, 12, 0), TPE);
    T.eq(gz(a.year), '癸卯'); T.eq(gz(a.month), '甲子');
    const x = term(2024, '小寒');
    T.eq(gz(C.pillars(x - MIN, TPE).month), '甲子');
    T.eq(gz(C.pillars(x + MIN, TPE).month), '乙丑');
    const b = C.pillars(tpe(2024, 1, 20, 12, 0), TPE);
    T.eq(gz(b.year), '癸卯'); T.eq(gz(b.month), '乙丑');
  });
  await T.check('月支:12 節依序換月(寅卯辰巳午未申酉戌亥子丑)', () => {
    const order = [['立春', '寅'], ['驚蟄', '卯'], ['清明', '辰'], ['立夏', '巳'], ['芒種', '午'], ['小暑', '未'],
      ['立秋', '申'], ['白露', '酉'], ['寒露', '戌'], ['立冬', '亥'], ['大雪', '子']];
    order.forEach(([n, br]) => T.eq(C.pillars(term(2030, n) + MIN, TPE).monthBranch, br, n));
    T.eq(C.pillars(term(2031, '小寒') + MIN, TPE).monthBranch, '丑', '小寒');
    T.eq(C.pillars(term(2030, '雨水') + MIN, TPE).monthBranch, '寅', '中氣不換月');
  });

  await T.check('五虎遁 5 組:甲己丙寅、乙庚戊寅、丙辛庚寅、丁壬壬寅、戊癸甲寅', () => {
    const exp = { 2024: '丙寅', 2025: '戊寅', 2026: '庚寅', 2027: '壬寅', 2028: '甲寅',
      2029: '丙寅', 2030: '戊寅', 2031: '庚寅', 2032: '壬寅', 2033: '甲寅' };
    const yStem = { 2024: '甲', 2025: '乙', 2026: '丙', 2027: '丁', 2028: '戊',
      2029: '己', 2030: '庚', 2031: '辛', 2032: '壬', 2033: '癸' };
    Object.keys(exp).forEach(y => {
      const p = C.pillars(term(+y, '立春') + MIN, TPE);
      T.eq(p.year.stem, yStem[y], y + ' 年干');
      T.eq(gz(p.month), exp[y], y + ' 寅月');
    });
  });
  await T.check('五鼠遁 5 組:甲己甲子、乙庚丙子、丙辛戊子、丁壬庚子、戊癸壬子(台北 00:30)', () => {
    const exp = [[11, '甲', '甲子'], [12, '乙', '丙子'], [13, '丙', '戊子'], [14, '丁', '庚子'], [15, '戊', '壬子'],
      [16, '己', '甲子'], [17, '庚', '丙子'], [18, '辛', '戊子'], [19, '壬', '庚子'], [20, '癸', '壬子']];
    exp.forEach(([d, ds, h]) => {
      const p = C.pillars(tpe(2024, 3, d, 0, 30), TPE);
      T.eq(p.dayStem, ds, '3/' + d + ' 日干');
      T.eq(gz(p.hour), h, '3/' + d + ' 子時');
    });
  });
  await T.check('時支:兩小時一辰,子時從 23:00 起', () => {
    const br = [[0, '子'], [1, '丑'], [2, '丑'], [3, '寅'], [11, '午'], [12, '午'], [13, '未'], [21, '亥'], [22, '亥'], [23, '子']];
    br.forEach(([h, b]) => T.eq(C.pillars(tpe(2024, 3, 12, h, 10), TPE).hour.branch, b, h + ':10'));
  });

  await T.check("子時換日 '23'(預設):23:00 起日柱算隔天", () => {
    const r = (h, m, d) => C.pillars(tpe(2024, 3, d || 10, h, m), TPE, '23');
    let p = r(22, 59); T.eq(gz(p.day), '癸酉'); T.eq(gz(p.hour), '癸亥');
    p = r(23, 0); T.eq(gz(p.day), '甲戌'); T.eq(gz(p.hour), '甲子');
    p = r(23, 59); T.eq(gz(p.day), '甲戌'); T.eq(gz(p.hour), '甲子');
    p = r(0, 0, 11); T.eq(gz(p.day), '甲戌'); T.eq(gz(p.hour), '甲子');
    T.eq(C.pillars(tpe(2024, 3, 10, 23, 0), TPE).ziRule, '23', '預設為 23');
  });
  await T.check("子時換日 '00':23:00–23:59 日柱不換,時柱子時、時干依隔日日干起(夜子時)", () => {
    const r = (h, m, d) => C.pillars(tpe(2024, 3, d || 10, h, m), TPE, '00');
    let p = r(22, 59); T.eq(gz(p.day), '癸酉'); T.eq(gz(p.hour), '癸亥');
    p = r(23, 0); T.eq(gz(p.day), '癸酉'); T.eq(gz(p.hour), '甲子');
    p = r(23, 30); T.eq(gz(p.day), '癸酉'); T.eq(gz(p.hour), '甲子', '癸酉日 23:30 → 甲子');
    p = r(23, 59); T.eq(gz(p.day), '癸酉'); T.eq(gz(p.hour), '甲子');
    p = r(0, 0, 11); T.eq(gz(p.day), '甲戌'); T.eq(gz(p.hour), '甲子');
    T.eq(p.ziRule, '00');
  });
  await T.check('子時換日只動日柱,不動年月柱(月柱依交節瞬間)', () => {
    const p = C.pillars(tpe(2024, 12, 31, 23, 30), TPE, '23');
    T.eq(gz(p.day), gz(C.dayPillar(2025, 1, 1)));
    T.eq(gz(p.year), '甲辰'); T.eq(p.monthBranch, '子');
  });
  await T.check('ziRule 不是 23/00 時主動拒絕', () => {
    T.throws(() => C.pillars(tpe(2024, 3, 10, 12, 0), TPE, '24'));
  });

  await T.check('六旬旬空:甲子戌亥、甲戌申酉、甲申午未、甲午辰巳、甲辰寅卯、甲寅子丑', () => {
    const exp = ['戌亥', '申酉', '午未', '辰巳', '寅卯', '子丑'];
    for (let x = 0; x < 6; x++) {
      for (const k of [0, 9]) T.eq(C.voidBranches(x * 10 + k).join(''), exp[x], '序 ' + (x * 10 + k));
    }
    T.deepEq(C.pillars(tpe(2024, 3, 10, 12, 0), TPE).voidBranches, ['戌', '亥']); // 癸酉在甲子旬
    T.deepEq(C.pillars(tpe(2024, 3, 11, 12, 0), TPE).voidBranches, ['申', '酉']); // 甲戌旬
  });

  await T.check('時區:同一 UTC 時刻,台北與倫敦日柱不同', () => {
    const t = Date.UTC(2024, 6, 1, 15, 30); // 台北 23:30(子時換日→7/2)、倫敦夏令 16:30(7/1)
    const a = C.pillars(t, TPE), b = C.pillars(t, LON);
    T.eq(gz(a.day), gz(C.dayPillar(2024, 7, 2)));
    T.eq(gz(b.day), gz(C.dayPillar(2024, 7, 1)));
    T.ok(gz(a.day) !== gz(b.day));
    T.eq(gz(a.month), gz(b.month), '月柱看絕對時刻,兩地相同');
    T.eq(a.timeZone, TPE); T.eq(b.timeZone, LON);
  });
  await T.check('時區:倫敦夏令 22:30Z = 當地 23:30 → 子時換日', () => {
    const p = C.pillars(Date.UTC(2024, 6, 1, 22, 30), LON);
    T.eq(gz(p.day), gz(C.dayPillar(2024, 7, 2)));
    T.eq(p.hour.branch, '子');
    const w = C.pillars(Date.UTC(2024, 0, 15, 22, 30), LON); // 冬令 22:30 當地 → 亥時、不換日
    T.eq(gz(w.day), gz(C.dayPillar(2024, 1, 15)));
    T.eq(w.hour.branch, '亥');
  });

  await T.check('boundary:節交節前後 2 小時內 nearJieqi,並附節名', () => {
    const t = term(2024, '驚蟄');
    let b = C.pillars(t + 119 * MIN, TPE).boundary; T.eq(b.nearJieqi, true); T.eq(b.jieqiName, '驚蟄');
    b = C.pillars(t - 120 * MIN, TPE).boundary; T.eq(b.nearJieqi, true); T.eq(b.jieqiName, '驚蟄');
    b = C.pillars(t + 121 * MIN, TPE).boundary; T.eq(b.nearJieqi, false); T.ok(!('jieqiName' in b) || b.jieqiName === undefined);
    b = C.pillars(term(2024, '春分') + MIN, TPE).boundary; T.eq(b.nearJieqi, false, '中氣不換月建,不提醒');
  });
  await T.check('boundary:當地 22:30–00:30 nearZi', () => {
    const z = (d, h, m) => C.pillars(tpe(2024, 3, d, h, m), TPE).boundary.nearZi;
    T.eq(z(12, 22, 29), false); T.eq(z(12, 22, 30), true); T.eq(z(12, 23, 59), true);
    T.eq(z(13, 0, 29), true); T.eq(z(13, 0, 30), false); T.eq(z(13, 12, 0), false);
  });

  await T.check('輸出欄位:dayStem/dayBranch/calendarVersion', () => {
    const p = C.pillars(tpe(2024, 3, 10, 12, 0), TPE);
    T.eq(p.dayStem, '癸'); T.eq(p.dayBranch, '酉');
    T.ok(typeof p.calendarVersion === 'string' && p.calendarVersion.indexOf(J.version) >= 0, 'calendarVersion 含節氣表版本');
  });

  await T.check('端點 1900:小寒前丟錯;小寒後己亥年丁丑月;立春後庚子年戊寅月', () => {
    const x = term(1900, '小寒'), l = term(1900, '立春');
    T.throws(() => C.pillars(x - MIN, TPE));
    T.throws(() => C.pillars(Date.UTC(1899, 5, 1), TPE));
    const a = C.pillars(x + MIN, TPE); T.eq(gz(a.year), '己亥'); T.eq(gz(a.month), '丁丑');
    const b = C.pillars(l + MIN, TPE); T.eq(gz(b.year), '庚子'); T.eq(gz(b.month), '戊寅');
  });
  await T.check('端點 2100:12/31 為庚申年戊子月;2101-01-01T00:00Z 起丟錯', () => {
    const p = C.pillars(Date.UTC(2100, 11, 31, 12, 0), TPE);
    T.eq(gz(p.year), '庚申'); T.eq(gz(p.month), '戊子');
    T.throws(() => C.pillars(Date.UTC(2101, 0, 1), TPE));
    T.throws(() => C.pillars(Date.UTC(2150, 0, 1), TPE));
    T.throws(() => C.pillars(NaN, TPE));
  });
  // ---- lunarDate ----
  const ld = (y, m, d, hh, mm, rule) => C.lunarDate(tpe(y, m, d, hh, mm), TPE, rule);
  await T.check('lunarDate:2024 正月初一前後(癸卯→甲辰,農曆年支)', () => {
    const a = ld(2024, 2, 9, 12, 0);
    T.eq(a.year, 2023); T.eq(a.yearBranch, '卯'); T.eq(a.month, 12); T.eq(a.day, 30); T.eq(a.leap, false);
    const b = ld(2024, 2, 10, 12, 0);
    T.eq(b.year, 2024); T.eq(b.yearBranch, '辰'); T.eq(b.month, 1); T.eq(b.day, 1);
  });
  await T.check('lunarDate:農曆年換年不是立春(2024-02-04 立春後仍屬農曆 2023 癸卯)', () => {
    const p = ld(2024, 2, 5, 12, 0);
    T.eq(p.year, 2023); T.eq(p.yearBranch, '卯');
    T.eq(gz(C.pillars(tpe(2024, 2, 5, 12, 0), TPE).year), '甲辰');
  });
  await T.check('lunarDate:2023 閏二月 leap:true,前後月 leap:false', () => {
    const a = ld(2023, 3, 22, 12, 0); T.eq(a.month, 2); T.eq(a.leap, true); T.eq(a.day, 1);
    const b = ld(2023, 4, 19, 12, 0); T.eq(b.month, 2); T.eq(b.leap, true); T.eq(b.day, 29);
    const c = ld(2023, 3, 21, 12, 0); T.eq(c.month, 2); T.eq(c.leap, false); T.eq(c.day, 30);
    const d = ld(2023, 4, 20, 12, 0); T.eq(d.month, 3); T.eq(d.leap, false); T.eq(d.day, 1);
  });
  await T.check('lunarDate:子時換日(Asia/Taipei 22:59 與 23:00,兩種 ziRule)', () => {
    // 2024-02-09 = 農曆 2023 臘月三十;隔天 2024-02-10 = 正月初一
    const a = ld(2024, 2, 9, 22, 59, '23'); T.eq(a.day, 30); T.eq(a.month, 12); T.eq(a.hourBranch, '亥');
    const b = ld(2024, 2, 9, 23, 0, '23'); T.eq(b.year, 2024); T.eq(b.month, 1); T.eq(b.day, 1); T.eq(b.hourBranch, '子');
    const c = ld(2024, 2, 9, 23, 0, '00'); T.eq(c.year, 2023); T.eq(c.month, 12); T.eq(c.day, 30); T.eq(c.hourBranch, '子');
    const d = ld(2024, 2, 9, 22, 59, '00'); T.eq(d.day, 30);
    T.eq(ld(2024, 2, 9, 23, 0).month, 1, '預設 ziRule 為 23');
  });
  await T.check('lunarDate:hourBranch 與 pillars().hour.branch 一致', () => {
    for (let h = 0; h < 24; h++) {
      const t = tpe(2024, 6, 15, h, 10);
      T.eq(C.lunarDate(t, TPE).hourBranch, C.pillars(t, TPE).hour.branch, 'h=' + h);
    }
  });
  await T.check('lunarDate:1900、2100 端點與超出範圍', () => {
    const a = ld(1900, 1, 31, 12, 0); T.eq(a.year, 1900); T.eq(a.yearBranch, '子'); T.eq(a.month, 1); T.eq(a.day, 1);
    T.throws(() => ld(1900, 1, 30, 12, 0));
    T.throws(() => ld(1900, 1, 30, 23, 30, '00'));
    const b = ld(2100, 12, 31, 12, 0); T.eq(b.year, 2100); T.eq(b.yearBranch, '申'); T.eq(b.month, 12); T.eq(b.day, 1);
    const e = ld(2101, 1, 28, 12, 0); T.eq(e.month, 12); T.eq(e.day, 29);
    T.throws(() => ld(2101, 1, 29, 12, 0));
    T.throws(() => C.lunarDate(NaN, TPE));
    T.throws(() => C.lunarDate(tpe(2024, 2, 10, 12, 0), TPE, 'x'));
  });
});
