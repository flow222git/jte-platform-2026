// 方法註冊表的行為：依紀錄的 method 取描述、統一摘要、AI 事實。純函式，無 DOM。
(() => {
  const GG = window.GG = window.GG || {};
  const HEX_SRC = 'veni-hex-1.0.0';

  const get = id => GG.METHODS.find(m => m.id === id) || null;
  // 舊紀錄沒有 method，一律視為六爻。
  const methodOf = r => (r && r.method) || 'liuyao';
  const relationOf = id => GG.MEIHUA.relations.find(x => x.id === id) || null;
  const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i);

  // 梅花要讀的經文：本卦卦辭，加上動爻爻辭（動爻爻辭為主）。
  function meihuaReadings(r) {
    const c = r.meihua;
    return [
      GG.ai.readingFact(c.primaryHex, 'judgment', null, null, false),
      GG.ai.readingFact(c.primaryHex, 'line', c.moving, null, true)
    ];
  }

  function summary(r) {
    const m = methodOf(r), name = get(m).name;
    if (m === 'meihua') {
      const c = r.meihua, rel = relationOf(c.relation);
      const P = GG.hex.byNumber(r.primaryHex), C = GG.hex.byNumber(r.changedHex);
      const t = GG.hex.text(r.primaryHex, 'line', c.moving);
      return {
        methodName: name, castAt: r.castAt,
        anchor: { title: P.fullName + ' 之 ' + C.fullName, label: P.name + '・' + t.label, original: t.original },
        core: '體' + c.ti + c.tiElement + '、用' + c.yong + c.yongElement + '，' + (rel ? rel.name : c.relation),
        sources: uniq((c.ruleTrace || []).map(x => x.sourceId).concat([HEX_SRC]))
      };
    }
    const a = GG.reading.anchor(r), tr = r.ruleTrace;
    return {
      methodName: name, castAt: r.castAt,
      anchor: { title: a.title, label: a.label, original: a.original },
      core: tr.ruleId + '：' + (GG.rules.ZHUXI_V1_META.find(x => x.id === tr.ruleId) || {}).text,
      sources: uniq([(GG.rules.ZHUXI_V1_META.find(x => x.id === tr.ruleId) || {}).sourceId, HEX_SRC])
    };
  }

  const hexRef = n => { const h = GG.hex.byNumber(n); return { number: h.number, name: h.name, fullName: h.fullName }; };

  // 給 AI 的事實：不含紀錄 id、時間、時區、問題等個資（問題在請求層另外帶）。
  function aiFacts(r) {
    const m = methodOf(r);
    if (m === 'meihua') {
      const c = r.meihua, rel = relationOf(c.relation);
      const f = {
        method: 'meihua', castBy: c.method,
        primary: hexRef(c.primaryHex), mutual: hexRef(c.mutualHex), changed: hexRef(c.changedHex),
        movingLine: c.moving,
        ti: { trigram: c.ti, element: c.tiElement },
        yong: { trigram: c.yong, element: c.yongElement },
        relation: rel ? rel.name : c.relation,
        readings: meihuaReadings(r)
      };
      if (rel && rel.quote && rel.quote.original) {
        f.relationQuote = { original: rel.quote.original, status: rel.status, sourceId: rel.quote.sourceId };
      }
      return f;
    }
    const f = GG.ai.liuyaoFacts(r);
    return Object.assign({ method: 'liuyao' }, f);
  }

  GG.methods = { get, methodOf, summary, aiFacts };
})();
