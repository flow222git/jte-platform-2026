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
    const coins = input.coins.map(c => c.slice());
    const lines = GG.cast.linesFromCoins(coins);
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
      castMethod: input.castMethod,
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
    r.ziRule = ziRule;
    r.najia = nj.najia;
    if (nj.najiaError) r.najiaError = nj.najiaError;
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
  GG.reading = { create, anchor, najiaSnapshot };
})();
