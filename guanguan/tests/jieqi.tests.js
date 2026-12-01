// 節氣時刻表:結構、遞增、冬至間隔、官方抽樣(≤ 60 秒)
// 官方抽樣值取自 guanguan/docs/jieqi-verification.md(香港天文台/中央氣象署,UTC+8,精確到分鐘)。
T.suite('jieqi', async () => {
  const J = GG.JIEQI;
  // [年, 節氣序(0=小寒), 'YYYY-MM-DD HH:MM'(UTC+8 官方公布時刻)]
  const OFFICIAL = [
    // 香港天文台 24SolarTerms_YYYY.xml(2026-12-01 取得)
    [2019, 2, '2019-02-04 11:14'], [2020, 2, '2020-02-04 17:03'], [2021, 2, '2021-02-03 22:59'],
    [2022, 2, '2022-02-04 04:51'], [2023, 2, '2023-02-04 10:43'], [2024, 2, '2024-02-04 16:27'],
    [2025, 2, '2025-02-03 22:10'], [2026, 2, '2026-02-04 04:02'], [2027, 2, '2027-02-04 09:46'],
    [2028, 2, '2028-02-04 15:31'],
    [2020, 22, '2020-12-07 00:09'], [2024, 23, '2024-12-21 17:21'], [2027, 20, '2027-11-07 23:39'],
    // 香港天文台 2018SolarTerms24.pdf(只列中氣)
    [2018, 23, '2018-12-22 06:23'],
    // 中央氣象署 開放資料 A-A0087-003(2026-12-01 取得)
    [2026, 2, '2026-02-04 04:02'], [2027, 20, '2027-11-07 23:38'], [2028, 2, '2028-02-04 15:31']
  ];
  const toUtcMs = s => {
    const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s);
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5]);
  };

  await T.check('names:從小寒起 24 個', () => {
    T.eq(J.names.length, 24);
    T.eq(J.names[0], '小寒'); T.eq(J.names[2], '立春'); T.eq(J.names[23], '冬至');
  });
  await T.check('range 1900–2100,版本與演算法有標示', () => {
    T.deepEq(J.range, [1900, 2100]);
    T.ok(typeof J.version === 'string' && J.version, 'version');
    T.ok(/Meeus/.test(J.algorithm), 'algorithm');
  });
  await T.check('每年 24 筆、嚴格遞增、精確到分鐘、落在當年', () => {
    for (let y = 1900; y <= 2100; y++) {
      const a = J.terms[y];
      T.ok(a && a.length === 24, y + ' 有 24 筆');
      for (let i = 0; i < 24; i++) {
        T.ok(a[i] % 60000 === 0, y + '/' + i + ' 精確到分鐘');
        if (i) T.ok(a[i] > a[i - 1], y + '/' + i + ' 遞增');
      }
      T.eq(new Date(a[0] + 8 * 3600000).getUTCFullYear(), y, y + ' 小寒在當年');
      T.eq(new Date(a[23] + 8 * 3600000).getUTCFullYear(), y, y + ' 冬至在當年');
    }
  });
  await T.check('相鄰兩年冬至間隔 365.2 ± 0.1 天', () => {
    for (let y = 1901; y <= 2100; y++) {
      const d = (J.terms[y][23] - J.terms[y - 1][23]) / 86400000;
      T.ok(Math.abs(d - 365.2) <= 0.1, y + ' 間隔 ' + d);
    }
  });
  await T.check('官方抽樣至少 6 筆,誤差 ≤ 60 秒', () => {
    T.ok(OFFICIAL.length >= 6, '官方抽樣只有 ' + OFFICIAL.length + ' 筆');
    OFFICIAL.forEach(([y, i, s]) => {
      const diff = Math.abs(J.terms[y][i] - toUtcMs(s)) / 1000;
      T.ok(diff <= 60, y + ' ' + J.names[i] + ' 差 ' + diff + ' 秒');
    });
  });
});
