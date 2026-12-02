// 梅花易數核心（meihua-v1）：時間起卦、兩數起卦、互卦、變卦、體用、體用關係、ruleTrace。純函式，無 DOM。
// 所有表與規則一律查 GG.MEIHUA（guanguan/data/meihua-tables.js），不在這裡另寫一份。
// 只排盤，不做吉凶斷語；字占（fromText）3a 不做。
// chart.lines：動爻為 6／9，其餘 7／8，可直接交給 GG.hex.analyze。
(() => {
  const GG = window.GG = window.GG || {};
  const RULESET = 'meihua-v1';
  // 經卦三爻（初爻在前，陽＝1）；本卦 binary＝下卦三爻＋上卦三爻，與 GG.hex 同寫法。
  const TRI_BITS = { '乾': '111', '兌': '110', '離': '101', '震': '100', '巽': '011', '坎': '010', '艮': '001', '坤': '000' };
  const BITS_TRI = {};
  Object.keys(TRI_BITS).forEach(k => { BITS_TRI[TRI_BITS[k]] = k; });
  const NUM_TRI = {};
  Object.keys(GG.MEIHUA.xiantian).forEach(k => { NUM_TRI[GG.MEIHUA.xiantian[k]] = k; });

  const ruleOf = id => {
    const r = GG.MEIHUA.rules.filter(x => x.id === id)[0];
    if (!r) throw new Error('meihua: 查無規則 ' + id);
    return r;
  };
  const step = (id, inputs, output) => {
    const r = ruleOf(id);
    return { ruleId: id, inputs, output, sourceId: r.sourceId, status: r.status };
  };
  const relStep = id => {
    const rel = GG.MEIHUA.relations.filter(x => x.id === id)[0];
    const r = ruleOf('relation-from-ti');
    return { ruleId: r.id, inputs: { relation: id }, output: rel.name, sourceId: r.sourceId, status: rel.status };
  };

  // 餘數：整除取除數本身（卦取 8、爻取 6）
  const remainder = (n, d) => (n % d === 0 ? d : n % d);
  const isInt = n => typeof n === 'number' && Number.isInteger(n);
  const branchNum = (b, what) => {
    const n = GG.MEIHUA.branchNumber[b];
    if (!n) throw new RangeError('meihua: ' + what + ' 不是地支：' + b);
    return n;
  };

  function build(method, inputs, upperNum, lowerNum, movingPos, trace) {
    const upper = NUM_TRI[upperNum], lower = NUM_TRI[lowerNum];
    const primaryBin = TRI_BITS[lower] + TRI_BITS[upper];
    const primary = GG.hex.byBinary(primaryBin);
    if (primary.upper !== upper || primary.lower !== lower) throw new Error('meihua: 卦表與經卦不一致 ' + primary.fullName);
    const lines = primaryBin.split('').map((b, i) => {
      const mv = (i + 1) === movingPos;
      return b === '1' ? (mv ? 9 : 7) : (mv ? 6 : 8);
    });
    const a = GG.hex.analyze(lines);
    const changed = GG.hex.byBinary(a.changedBinary);

    // 互卦：二三四爻為下、三四五爻為上；乾為天、坤為地改取變卦的互卦
    const pure = primaryBin === '111111' || primaryBin === '000000';
    const srcBin = pure ? a.changedBinary : primaryBin;
    const mutBin = srcBin.slice(1, 4) + srcBin.slice(2, 5);
    const mutual = GG.hex.byBinary(mutBin);
    trace.push(step('mutual', { from: GG.hex.byBinary(srcBin).fullName },
      { lower: BITS_TRI[srcBin.slice(1, 4)], upper: BITS_TRI[srcBin.slice(2, 5)], hexagram: mutual.fullName }));
    if (pure) trace.push(step('mutual-qian-kun', { primary: primary.fullName, changed: changed.fullName },
      { mutualFrom: changed.fullName, mutual: mutual.fullName }));

    // 體用：動爻所在經卦為用，另一個為體
    const movingInUpper = movingPos >= 4;
    const yong = movingInUpper ? upper : lower;
    const ti = movingInUpper ? lower : upper;
    const yongPosition = movingInUpper ? 'upper' : 'lower', tiPosition = movingInUpper ? 'lower' : 'upper';
    trace.push(step('ti-yong', { moving: movingPos, movingIn: yongPosition }, { ti, yong, tiPosition, yongPosition }));
    const E = GG.MEIHUA, te = E.trigramElement[ti], ye = E.trigramElement[yong];
    let rel;
    if (te === ye) rel = 'bi-he';
    else if (E.elementGenerates[ye] === te) rel = 'yong-sheng-ti';
    else if (E.elementOvercomes[te] === ye) rel = 'ti-ke-yong';
    else if (E.elementGenerates[te] === ye) rel = 'ti-sheng-yong';
    else rel = 'yong-ke-ti';
    trace.push(relStep(rel));

    return {
      method, inputs, upper, lower, moving: movingPos,
      primaryHex: primary.number, mutualHex: mutual.number, changedHex: changed.number,
      ti, yong, tiPosition, yongPosition, tiElement: te, yongElement: ye, relation: rel,
      lines, ruleSetVersion: RULESET, ruleTrace: trace
    };
  }

  // 純算術：年支、農曆月日、時支（驗收占例用；書上只有干支年與農曆月日）
  function fromTimeParts(p) {
    if (!p || typeof p !== 'object') throw new RangeError('meihua: 缺少時間參數');
    const y = branchNum(p.yearBranch, '年支'), h = branchNum(p.hourBranch, '時支');
    if (!isInt(p.lunarMonth) || p.lunarMonth < 1 || p.lunarMonth > 12) throw new RangeError('meihua: 農曆月須為 1–12：' + p.lunarMonth);
    if (!isInt(p.lunarDay) || p.lunarDay < 1 || p.lunarDay > 30) throw new RangeError('meihua: 農曆日須為 1–30：' + p.lunarDay);
    const s3 = y + p.lunarMonth + p.lunarDay, s4 = s3 + h;
    const upperNum = remainder(s3, 8), lowerNum = remainder(s4, 8), mv = remainder(s4, 6);
    const trace = [
      step('branch-number', { yearBranch: p.yearBranch, hourBranch: p.hourBranch }, { year: y, hour: h }),
      step('time-cast', { yearNum: y, month: p.lunarMonth, day: p.lunarDay, hourNum: h }, { upperSum: s3, lowerSum: s4, upperNum, lowerNum }),
      step('divide-by-8', { upperSum: s3, lowerSum: s4 }, { upperNum, lowerNum }),
      step('divide-by-6', { sum: s4 }, { moving: mv })
    ];
    const inputs = { yearBranch: p.yearBranch, lunarMonth: p.lunarMonth, lunarDay: p.lunarDay, hourBranch: p.hourBranch };
    if (p.leap !== undefined) inputs.leap = !!p.leap;
    return build('time', inputs, upperNum, lowerNum, mv, trace);
  }

  // 依 GG.cal.lunarDate 取農曆年支、月、日、時支。閏月沿用該月月數（原典未說，規則仍 pending）。
  function fromTime(utcMs, timeZone, ziRule) {
    const l = GG.cal.lunarDate(utcMs, timeZone, ziRule);
    const c = fromTimeParts({ yearBranch: l.yearBranch, lunarMonth: l.month, lunarDay: l.day, hourBranch: l.hourBranch, leap: l.leap });
    c.inputs.utcMs = utcMs; c.inputs.timeZone = timeZone; if (ziRule !== undefined) c.inputs.ziRule = ziRule; // 未指定時由 GG.cal.lunarDate 用自己的預設，這裡不重複寫死
    c.ruleTrace.unshift(
      step('year-lunar', { lunarYear: l.year }, { yearBranch: l.yearBranch }),
      step('lunar-month-day', { leap: l.leap }, { month: l.month, day: l.day, leapNote: l.leap ? '閏月沿用該月月數' : null })
    );
    return c;
  }

  // 兩數起卦：上卦＝a÷8、下卦＝b÷8、動爻＝(a＋b＋時支數)÷6（原典「取爻當以時加之」）
  function fromNumbers(a, b, hourBranch) {
    [a, b].forEach(n => { if (!isInt(n) || n < 1 || n > 9999) throw new RangeError('meihua: 數字須為 1–9999 的整數：' + n); });
    const h = branchNum(hourBranch, '時支');
    const upperNum = remainder(a, 8), lowerNum = remainder(b, 8), sum = a + b + h, mv = remainder(sum, 6);
    const trace = [
      step('numbers-cast', { a, b, hourBranch, hourNum: h }, { upperNum, lowerNum, sum }),
      step('divide-by-8', { a, b }, { upperNum, lowerNum }),
      step('divide-by-6', { sum }, { moving: mv })
    ];
    return build('numbers', { a, b, hourBranch }, upperNum, lowerNum, mv, trace);
  }

  GG.meihua = { RULESET, fromTimeParts, fromTime, fromNumbers };
})();
