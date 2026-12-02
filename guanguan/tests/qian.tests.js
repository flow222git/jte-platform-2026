// 求籤：查籤、快照深拷貝、抽籤號（拒絕取樣、均勻）、求籤流程物件（重抽、揭曉、只增不減）
T.suite('qian', async () => {
  const seq = arr => { let i = 0; return n => Uint8Array.from({ length: n }, () => arr[i++]); };
  const fixed = bytes => n => Uint8Array.from(bytes.slice(0, n));
  const S = GG.jiaobei.fromResult;
  await T.check('find:依籤系、版本、籤號查籤；查不到回 null', () => {
    const s = GG.qian.find('60jiazi', 'std-60', 1);
    T.eq(s.id, 1); T.eq(s.ganzhi, '甲子');
    T.deepEq(s.lines, ['日出便見風雲散', '光明清淨照世間', '一向前途通大道', '萬事清吉保平安']);
    T.eq(GG.qian.find('60jiazi', 'std-60', 60).ganzhi, '癸亥');
    T.eq(GG.qian.find('60jiazi', 'std-60', 0), null);
    T.eq(GG.qian.find('60jiazi', 'std-60', 61), null);
    T.eq(GG.qian.find('60jiazi', 'std-64', 1), null);
    T.eq(GG.qian.find('100', 'std-60', 1), null);
  });
  await T.check('snapshot:只取六個欄位（含 checkedAgainst）、深拷貝（含 allusions.alt），不帶 variants', () => {
    const slips = GG.QIAN.traditions[0].versions[0].slips;
    slips.forEach(s => {
      const p = GG.qian.snapshot('60jiazi', 'std-60', s.id);
      T.deepEq(Object.keys(p), ['ganzhi', 'lines', 'wuxingNote', 'allusions', 'status', 'checkedAgainst']);
      T.deepEq(p, { ganzhi: s.ganzhi, lines: s.lines, wuxingNote: s.wuxingNote, allusions: s.allusions, status: s.status, checkedAgainst: s.checkedAgainst });
      T.ok(p.lines !== s.lines && p.allusions !== s.allusions && p.allusions[0] !== s.allusions[0] && p.checkedAgainst !== s.checkedAgainst, '第 ' + s.id + ' 首沒有深拷貝');
    });
    const withAlt = slips.find(s => s.allusions.some(a => a.alt));
    T.ok(withAlt, '資料檔沒有帶 alt 的典故');
    const i = withAlt.allusions.findIndex(a => a.alt);
    const p = GG.qian.snapshot('60jiazi', 'std-60', withAlt.id);
    T.deepEq(p.allusions[i].alt, withAlt.allusions[i].alt);
    T.ok(p.allusions[i].alt !== withAlt.allusions[i].alt);
  });
  await T.check('drawNumber:位元組 0–239 取 (b mod 60)+1，240–255 丟掉重取', () => {
    T.eq(GG.qian.drawNumber('60jiazi', fixed([0])), 1);
    T.eq(GG.qian.drawNumber('60jiazi', fixed([59])), 60);
    T.eq(GG.qian.drawNumber('60jiazi', fixed([60])), 1);
    T.eq(GG.qian.drawNumber('60jiazi', fixed([239])), 60);
    T.eq(GG.qian.drawNumber('60jiazi', seq([240, 255, 5])), 6);
  });
  await T.check('drawNumber 預設用 crypto，6 萬次：每號 1000±150，範圍 1–60', () => {
    const cnt = new Array(61).fill(0);
    for (let i = 0; i < 60000; i++) {
      const n = GG.qian.drawNumber('60jiazi');
      T.ok(Number.isInteger(n) && n >= 1 && n <= 60, '範圍外 ' + n);
      cnt[n]++;
    }
    for (let n = 1; n <= 60; n++) T.ok(Math.abs(cnt[n] - 1000) <= 150, '第 ' + n + ' 號 ' + cnt[n] + ' 次');
  });
  await T.check('流程：非聖筊必須重抽，聖筊才揭曉；重抽照實記錄', () => {
    const p = GG.qian.process('60jiazi');
    T.eq(p.revealed, null); T.deepEq(p.draws, []);
    T.deepEq(p.draw(fixed([6]), '2026-12-01T03:00:00.000Z'), { number: 7 });
    T.throws(() => p.draw(fixed([1])), '待確認時不可再抽');
    T.deepEq(p.confirm(S('xiao'), '2026-12-01T03:00:10.000Z'), { result: 'xiao', revealed: false });
    T.eq(p.revealed, null);
    T.throws(() => p.confirm(S('sheng')), '不是聖筊後要先重抽');
    T.deepEq(p.draw(fixed([32]), '2026-12-01T03:01:00.000Z'), { number: 33 });
    T.deepEq(p.confirm(S('yin'), '2026-12-01T03:01:10.000Z'), { result: 'yin', revealed: false });
    T.deepEq(p.draw(fixed([0]), '2026-12-01T03:02:00.000Z'), { number: 1 });
    T.deepEq(p.confirm(GG.jiaobei.toss(fixed([1, 0])), '2026-12-01T03:02:10.000Z'), { result: 'sheng', revealed: true });
    T.eq(p.revealed, 1);
    T.deepEq(p.draws, [
      { at: '2026-12-01T03:00:00.000Z', number: 7, confirm: { at: '2026-12-01T03:00:10.000Z', result: 'xiao', pieces: null } },
      { at: '2026-12-01T03:01:00.000Z', number: 33, confirm: { at: '2026-12-01T03:01:10.000Z', result: 'yin', pieces: null } },
      { at: '2026-12-01T03:02:00.000Z', number: 1, confirm: { at: '2026-12-01T03:02:10.000Z', result: 'sheng', pieces: ['flat', 'round'] } }
    ]);
  });
  await T.check('流程：揭曉後 draw、confirm 丟錯；未抽先 confirm 丟錯；壞擲筊結果丟錯', () => {
    const p = GG.qian.process('60jiazi');
    T.throws(() => p.confirm(S('sheng')), '未抽先確認');
    p.draw(); p.confirm(S('sheng'));
    T.ok(p.revealed >= 1 && p.revealed <= 60);
    T.throws(() => p.draw(), '揭曉後不可重抽');
    T.throws(() => p.confirm(S('sheng')), '揭曉後不可再確認');
    T.eq(p.draws.length, 1);
    const q = GG.qian.process('60jiazi'); q.draw(fixed([0]));
    T.throws(() => q.confirm({ pieces: null, result: 'li' }));
    T.throws(() => q.confirm({ pieces: ['flat', 'flat'], result: 'sheng' }));
    T.throws(() => q.confirm(undefined));
    T.eq(q.draws[0].confirm, null, '壞值不得寫入');
  });
  await T.check('流程：沒給 now 時 at 用當下 ISO 時間', () => {
    const p = GG.qian.process('60jiazi');
    const t0 = Date.now(); p.draw(); p.confirm(S('xiao')); const t1 = Date.now();
    const d = p.draws[0];
    [d.at, d.confirm.at].forEach(a => {
      T.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(a), a);
      T.ok(Date.parse(a) >= t0 && Date.parse(a) <= t1, a);
    });
  });
  await T.check('流程：draws 是拷貝，改不到內部狀態；物件屬性不可改；未揭曉前沒有取得詩句的方法', () => {
    const p = GG.qian.process('60jiazi');
    p.draw(fixed([4]), '2026-12-01T03:00:00.000Z'); p.confirm(S('yin'), '2026-12-01T03:00:05.000Z');
    const a = p.draws;
    a[0].number = 60; a[0].confirm.result = 'sheng'; a.push({ at: 'x', number: 2, confirm: null }); a.length = 0;
    T.eq(p.draws.length, 1); T.eq(p.draws[0].number, 5); T.eq(p.draws[0].confirm.result, 'yin');
    try { p.draws = []; } catch (e) { /* 嚴格模式下指派唯讀屬性會丟錯 */ }
    try { p.revealed = 5; } catch (e) { /* 同上 */ }
    T.eq(p.draws.length, 1); T.eq(p.revealed, null);
    T.ok(Object.isFrozen(p));
    T.deepEq(Object.keys(p).sort(), ['confirm', 'draw', 'draws', 'revealed']);
    T.ok(!JSON.stringify(p).includes(GG.qian.find('60jiazi', 'std-60', 5).lines[0]), '流程物件洩漏詩句');
  });
});
