// 組裝一筆問事紀錄。原始判讀寫入後永不改寫；之後只能追加 followups。
(() => {
  const GG = window.GG = window.GG || {};
  function newId() {
    const b = new Uint8Array(6);
    crypto.getRandomValues(b);
    return 'gg-' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  // 起卦當下排納甲盤並存成快照；之後不重算。超出曆法範圍或時區無效時不丟錯，改存 najiaError。
  function najiaSnapshot(lines, castAt, timezone, ziRule) {
    try {
      const p = GG.cal.pillars(Date.parse(castAt), timezone, ziRule);
      const c = GG.najia.chart(GG.hex.analyze(lines), p);
      c.hidden = c.hidden.map(h => Object.assign({}, h, {
        flyingStem: c.lines[h.position - 1].stem, flyingBranch: c.lines[h.position - 1].branch
      }));
      c.calendarVersion = p.calendarVersion;
      c.boundary = p.boundary;
      return { najia: c };
    } catch (e) {
      return { najia: null, najiaError: String((e && e.message) || e) };
    }
  }
  function create(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    if (input.castMethod !== 'crypto' && input.castMethod !== 'manual') throw new Error('castMethod 只能是 crypto 或 manual');
    const castTool = input.castTool === undefined ? 'coins' : input.castTool;
    if (castTool !== 'coins' && castTool !== 'yarrow') throw new Error('castTool 只能是 coins 或 yarrow');
    let coins = null, yarrow = null, lines;
    if (castTool === 'yarrow') {
      if (!Array.isArray(input.yarrow) || input.yarrow.length !== 6 || input.yarrow.some(y => !y || ![6, 7, 8, 9].includes(y.value))) {
        throw new Error('蓍草需要六爻，每爻值為 6、7、8 或 9');
      }
      yarrow = JSON.parse(JSON.stringify(input.yarrow));
      lines = yarrow.map(y => y.value);
    } else {
      coins = input.coins.map(c => c.slice());
      lines = GG.cast.linesFromCoins(coins);
    }
    const a = GG.hex.analyze(lines);
    const rule = GG.rules.zhuxiV1(a);
    const watch = {};
    if (input.watch && input.watch.until) watch.until = input.watch.until;
    if (input.watch && input.watch.criteria && input.watch.criteria.trim()) watch.criteria = input.watch.criteria.trim();
    const ziRule = input.ziRule || (GG.CONFIG && GG.CONFIG.ziRuleDefault) || '23';
    const nj = najiaSnapshot(lines, input.castAt, input.timezone, ziRule);
    const r = {
      id: input.id || newId(),
      schema: 1,
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: input.timePrecision || 'exact',
      method: 'liuyao',
      castMethod: input.castMethod,
      castTool,
      coins,
      lines,
      primaryHex: a.primary,
      movingLines: a.moving,
      changedHex: a.changed,
      ruleSetVersion: rule.ruleSetId,
      dataVersion: GG.HEXAGRAMS.version,
      ruleTrace: rule,
      riskFlags: GG.risk.flags(question),
      watch,
      followups: [],
      slip: null, // 預留給籤詩（子專案三），見設計文件第 11 節
      createdAt: input.now || new Date().toISOString()
    };
    // 起心動念：只記錄，不參與排盤。
    if (input.intentAt) {
      r.intentAt = input.intentAt;
      r.intentPrecision = input.intentPrecision === 'exact' ? 'exact' : 'approx';
    }
    if (yarrow) r.yarrow = yarrow;
    if (input.sessionId) r.sessionId = input.sessionId;
    r.ziRule = ziRule;
    r.najia = nj.najia;
    if (nj.najiaError) r.najiaError = nj.najiaError;
    return r;
  }
  // 梅花易數紀錄。起卦以 castAt 為準；曆法算不出來就丟錯（沒有日期就沒有梅花）。
  function createMeihua(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    const mi = input.meihuaInput || {};
    const ziRule = input.ziRule || (GG.CONFIG && GG.CONFIG.ziRuleDefault) || '23';
    const utcMs = Date.parse(input.castAt);
    let chart;
    try {
      if (mi.method === 'time') {
        chart = GG.meihua.fromTime(utcMs, input.timezone, ziRule);
      } else if (mi.method === 'numbers') {
        if (!Array.isArray(mi.numbers) || mi.numbers.length !== 2) throw new Error('數字起卦需要兩個數字');
        const hb = GG.cal.lunarDate(utcMs, input.timezone, ziRule).hourBranch;
        chart = GG.meihua.fromNumbers(mi.numbers[0], mi.numbers[1], hb);
      } else {
        throw new Error('梅花起卦方式只能是 time 或 numbers');
      }
    } catch (e) {
      throw new Error('梅花起卦失敗：' + String((e && e.message) || e));
    }
    const watch = {};
    if (input.watch && input.watch.until) watch.until = input.watch.until;
    if (input.watch && input.watch.criteria && input.watch.criteria.trim()) watch.criteria = input.watch.criteria.trim();
    const r = {
      id: input.id || newId(),
      schema: 1,
      method: 'meihua',
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: input.timePrecision || 'exact',
      ziRule,
      meihua: chart,
      primaryHex: chart.primaryHex,
      movingLines: [chart.moving],
      changedHex: chart.changedHex,
      riskFlags: GG.risk.flags(question),
      watch,
      followups: [],
      createdAt: input.now || new Date().toISOString()
    };
    // 起心動念：與六爻紀錄同寫法，只記錄，不參與排盤。
    if (input.intentAt) {
      r.intentAt = input.intentAt;
      r.intentPrecision = input.intentPrecision === 'exact' ? 'exact' : 'approx';
    }
    if (input.sessionId) r.sessionId = input.sessionId;
    return r;
  }
  // 擲筊紀錄。一問一筊，不重擲；沒有卦，所以不寫 primaryHex 等卦欄位（讀紀錄的程式依 GG.methods.methodOf 分流）。
  // toss 來自 GG.jiaobei.toss（線上，帶兩片的面）或 GG.jiaobei.fromResult（實體筊杯，pieces 為 null）。
  function createJiaobei(input) {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    if (input.castMethod !== 'crypto' && input.castMethod !== 'manual') throw new Error('castMethod 只能是 crypto 或 manual');
    const t = input.toss;
    if (!t || typeof t !== 'object') throw new Error('缺少擲筊結果');
    GG.jiaobei.info(t.result);
    let pieces = null;
    if (t.pieces != null) {
      if (GG.jiaobei.resultOf(t.pieces) !== t.result) throw new Error('筊杯兩片的面與結果不符');
      pieces = t.pieces.slice();
    }
    const r = {
      id: input.id || newId(),
      schema: 1,
      method: 'jiaobei',
      question,
      askedAt: input.askedAt,
      castAt: input.castAt,
      timezone: input.timezone,
      timePrecision: input.timePrecision || 'exact',
      castMethod: input.castMethod,
      jiaobei: { result: t.result, pieces },
      riskFlags: GG.risk.flags(question),
      watch: {},
      followups: [],
      createdAt: input.now || new Date().toISOString()
    };
    if (input.sessionId) r.sessionId = input.sessionId;
    return r;
  }
  function anchor(r) {
    // 沒有主讀時（例如三爻變不標主從）取第一讀。
    const p = r.ruleTrace.readings.find(x => x.primary) || r.ruleTrace.readings[0];
    const t = GG.hex.text(p.hex, p.kind, p.position);
    const P = GG.hex.byNumber(r.primaryHex);
    const C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
    return {
      title: C ? P.fullName + ' 之 ' + C.fullName : P.fullName + '（六爻不變）',
      label: GG.hex.byNumber(p.hex).name + '・' + t.label,
      original: t.original,
      literal: t.literal
    };
  }
  // najiaSnapshot 也供畫面的「補排盤」使用（舊紀錄沒有 najia 時），算法與起卦當下同一份。
  GG.reading = { create, createMeihua, createJiaobei, anchor, najiaSnapshot };
})();
