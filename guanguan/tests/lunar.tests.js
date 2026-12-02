// 農曆表:結構、月長、閏月規則、與節氣表一致、官方抽樣
// 官方抽樣值取自 guanguan/docs/lunar-verification.md(香港天文台公曆與農曆對照表,UTC+8)。
T.suite('lunar', async () => {
  const L = GG.LUNAR;
  const J = GG.JIEQI;
  const DAY = 86400000;
  const ms = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return Date.UTC(+m[1], +m[2] - 1, +m[3]); };
  const ymd8 = t => new Date(t + 8 * 3600000).toISOString().slice(0, 10); // UTC 毫秒 → UTC+8 日期
  // 香港天文台 T{YYYY}c.txt(2026-12-02 取得):[農曆年, 正月初一(公曆)]
  const NEW_YEAR = [
    [1901, '1901-02-19'], [1906, '1906-01-25'], [1908, '1908-02-02'], [1914, '1914-01-26'], [1915, '1915-02-14'], [1916, '1916-02-03'],
    [1920, '1920-02-20'], [1922, '1922-01-28'], [1929, '1929-02-10'], [1936, '1936-01-24'], [1943, '1943-02-05'], [1950, '1950-02-17'],
    [1957, '1957-01-31'], [1964, '1964-02-13'], [1971, '1971-01-27'], [1978, '1978-02-07'], [1985, '1985-02-20'], [1992, '1992-02-04'],
    [1999, '1999-02-16'], [2000, '2000-02-05'], [2001, '2001-01-24'], [2002, '2002-02-12'], [2003, '2003-02-01'], [2004, '2004-01-22'],
    [2005, '2005-02-09'], [2006, '2006-01-29'], [2007, '2007-02-18'], [2008, '2008-02-07'], [2009, '2009-01-26'], [2010, '2010-02-14'],
    [2011, '2011-02-03'], [2012, '2012-01-23'], [2013, '2013-02-10'], [2014, '2014-01-31'], [2015, '2015-02-19'], [2016, '2016-02-08'],
    [2017, '2017-01-28'], [2018, '2018-02-16'], [2019, '2019-02-05'], [2020, '2020-01-25'], [2021, '2021-02-12'], [2022, '2022-02-01'],
    [2023, '2023-01-22'], [2024, '2024-02-10'], [2025, '2025-01-29'], [2026, '2026-02-17'], [2027, '2027-02-06'], [2028, '2028-01-26'],
    [2029, '2029-02-13'], [2030, '2030-02-03'], [2031, '2031-01-23'], [2033, '2033-01-31'], [2034, '2034-02-19'], [2041, '2041-02-01'],
    [2048, '2048-02-14'], [2055, '2055-01-28'], [2057, '2057-02-04'], [2062, '2062-02-09'], [2069, '2069-01-23'], [2076, '2076-02-05'],
    [2083, '2083-02-17'], [2090, '2090-01-30'], [2097, '2097-02-12'], [2100, '2100-02-09']
  ];
  // 香港天文台:[農曆年, 閏幾月(0 = 無閏月;只列前後兩個公曆年檔都取得、確定無閏的年)]
  const LEAP = [
    [1906, 4], [1914, 5], [1915, 0], [1922, 5], [1936, 3], [1957, 8], [1971, 5], [1999, 0],
    [2000, 0], [2001, 4], [2002, 0], [2003, 0], [2004, 2], [2005, 0], [2006, 7], [2007, 0], [2008, 0], [2009, 5],
    [2010, 0], [2011, 0], [2012, 4], [2013, 0], [2014, 9], [2015, 0], [2016, 0], [2017, 6], [2018, 0], [2019, 0],
    [2020, 4], [2021, 0], [2022, 0], [2023, 2], [2024, 0], [2025, 6], [2026, 0], [2027, 0], [2028, 5], [2029, 0],
    [2030, 0], [2031, 3], [2033, 11], [2055, 6], [2069, 4], [2090, 8]
  ];
  // 香港天文台與 UTC+8 計算不同、以覆寫採用天文台的月:[農曆年, 月, 天文台初一, 計算初一]
  const HKO_OVERRIDE = [[1914, 10, '1914-11-17', '1914-11-18'], [1916, 1, '1916-02-03', '1916-02-04'],
    [1920, 10, '1920-11-10', '1920-11-11']];

  await T.check('range 1900–2100,版本與演算法有標示', () => {
    T.deepEq(L.range, [1900, 2100]);
    T.ok(typeof L.version === 'string' && L.version, 'version');
    T.ok(/Meeus/.test(L.algorithm), 'algorithm');
  });
  await T.check('從 1900 正月起、到 2100 臘月止', () => {
    const a = L.months[0], z = L.months[L.months.length - 1];
    T.eq(a.year, 1900); T.eq(a.month, 1); T.eq(a.leap, false);
    T.eq(z.year, 2100); T.eq(z.month, 12);
  });
  await T.check('每月 29 或 30 天,相鄰兩月 start 剛好差 days', () => {
    L.months.forEach((m, i) => {
      T.ok(/^\d{4}-\d{2}-\d{2}$/.test(m.start), i + ' start 格式');
      T.ok(m.days === 29 || m.days === 30, m.start + ' days=' + m.days);
      if (i) {
        const p = L.months[i - 1];
        T.eq((ms(m.start) - ms(p.start)) / DAY, p.days, p.start + ' 到 ' + m.start);
      }
    });
  });
  await T.check('每個農曆年 12 或 13 個月,13 個月的年剛好一個閏月,月序正確', () => {
    for (let y = 1900; y <= 2100; y++) {
      const ms_ = L.months.filter(m => m.year === y);
      const leaps = ms_.filter(m => m.leap);
      T.ok(ms_.length === 12 || ms_.length === 13, y + ' 有 ' + ms_.length + ' 個月');
      T.eq(leaps.length, ms_.length - 12, y + ' 閏月數');
      let want = 1;
      ms_.forEach(m => {
        if (m.leap) T.eq(m.month, want - 1, y + ' 閏月接在同號月之後');
        else { T.eq(m.month, want, y + ' 月序'); want++; }
      });
    }
  });
  await T.check('與節氣表一致:冬至在十一月(非閏),閏月不含中氣', () => {
    const zq = []; // 1900–2100 全部中氣(UTC+8 日期)
    for (let y = 1900; y <= 2100; y++) for (let i = 1; i < 24; i += 2) zq.push(ymd8(J.terms[y][i]));
    const end = (m, i) => i + 1 < L.months.length ? L.months[i + 1].start : null;
    L.months.forEach((m, i) => {
      const e = end(m, i);
      if (!e) return;
      const inside = zq.filter(d => d >= m.start && d < e);
      if (m.leap) T.eq(inside.length, 0, m.year + ' 閏' + m.month + '月含中氣 ' + inside.join(','));
    });
    for (let y = 1900; y <= 2100; y++) {
      const dz = ymd8(J.terms[y][23]);
      const i = L.months.findIndex((m, k) => m.start <= dz && (k + 1 === L.months.length || L.months[k + 1].start > dz));
      T.ok(i >= 0, y + ' 冬至找不到所在月');
      T.eq(L.months[i].month, 11, y + ' 冬至所在月');
      T.eq(L.months[i].leap, false, y + ' 冬至所在月非閏');
    }
  });
  await T.check('覆寫:1929 年前三個月採香港天文台,出處隨資料記錄,前後月長一致', () => {
    T.eq(L.overrides.length, HKO_OVERRIDE.length, 'overrides 筆數');
    HKO_OVERRIDE.forEach(([y, mo, hko, calc]) => {
      const i = L.months.findIndex(x => x.year === y && x.month === mo && !x.leap);
      T.ok(i > 0, y + ' ' + mo + ' 月存在');
      T.eq(L.months[i].start, hko, y + ' ' + mo + ' 月初一');
      const p = L.months[i - 1], n = L.months[i + 1];
      T.eq((ms(L.months[i].start) - ms(p.start)) / DAY, p.days, '前月月長');
      T.eq((ms(n.start) - ms(L.months[i].start)) / DAY, L.months[i].days, '本月月長');
      const o = L.overrides.find(x => x.year === y && x.month === mo && !x.leap);
      T.ok(o, y + ' ' + mo + ' 覆寫有記錄');
      T.eq(o.start, hko); T.eq(o.computed, calc);
      T.ok(/^https:\/\/www\.hko\.gov\.hk\//.test(o.source), '出處');
      T.ok(o.fetched && o.reason, '取得日期與理由');
    });
  });
  await T.check('官方抽樣至少 8 筆:正月初一日期', () => {
    T.ok(NEW_YEAR.length >= 8, '正月初一抽樣只有 ' + NEW_YEAR.length + ' 筆');
    NEW_YEAR.forEach(([y, d]) => {
      const m = L.months.find(x => x.year === y && x.month === 1 && !x.leap);
      T.eq(m && m.start, d, y + ' 正月初一');
    });
  });
  await T.check('官方抽樣至少 8 筆:閏月位置', () => {
    T.ok(LEAP.length >= 8, '閏月抽樣只有 ' + LEAP.length + ' 筆');
    LEAP.forEach(([y, lm]) => {
      const m = L.months.find(x => x.year === y && x.leap);
      T.eq(m ? m.month : 0, lm, y + ' 閏月');
    });
  });
});
