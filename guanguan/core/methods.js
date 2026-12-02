// 方法註冊表的行為：依紀錄的 method 取描述、統一摘要、AI 事實。純函式，無 DOM。
// 擲筊、求籤只照錄資料檔的名稱、意義與詩文，不加斷語、不判吉凶。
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

  // ---- 擲筊與六十甲子籤 ----
  const jiaobeiInfo = r => GG.jiaobei.info(r.jiaobei.result);
  const QIAN_LINES_MAX = 8, QIAN_LINE_LEN = 40;
  const isUserText = slip => slip.textSource === 'user';
  // 詩句加全形標點：單句後「，」、雙句後「。」。
  const punctuate = lines => lines.map((l, i) => l + (i % 2 === 0 ? '，' : '。')).join('');
  // 使用者自貼原文依換行（\r\n、\r、\n、U+0085、U+2028、U+2029）切分；行內其餘控制字元換成空白並壓縮，去空行，最多 8 行、每行最多 40 字。
  const userLines = text => String(text || '').split(/\r\n|\r|\n|\u0085|\u2028|\u2029/)
    .map(x => x.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/ {2,}/g, ' ').trim()).filter(Boolean)
    .slice(0, QIAN_LINES_MAX).map(x => Array.from(x).slice(0, QIAN_LINE_LEN).join(''));
  const traditionOf = slip => (slip.tradition && GG.QIAN.traditions.find(t => t.id === slip.tradition)) || null;
  const versionOf = slip => { const t = traditionOf(slip); return (t && t.versions.find(v => v.id === slip.version)) || null; };
  // 線上抽籤次數＝draws 筆數；實體籤沒有抽籤紀錄，回 null。
  const drawCountOf = r => r.castMethod === 'crypto' && Array.isArray(r.slip.draws) ? r.slip.draws.length : null;

  function qianSummary(r, name) {
    const slip = r.slip, Q = GG.QIAN_TEXT;
    if (isUserText(slip)) {
      const original = String(slip.userText || '').trim();
      return {
        methodName: slip.tradition === null ? Q.otherTraditionName : name, castAt: r.castAt,
        anchor: { title: Q.userTitle, label: userLines(original)[0] || '', original },
        core: Q.userCore, sources: []
      };
    }
    const snap = slip.textSnapshot, t = traditionOf(slip);
    const data = GG.qian.find(slip.tradition, slip.version, slip.slipId);
    const n = drawCountOf(r);
    return {
      methodName: name, castAt: r.castAt,
      anchor: { title: (t ? t.name : name) + ' 第 ' + slip.slipId + ' 籤（' + snap.ganzhi + '）', label: snap.lines[0], original: punctuate(snap.lines) },
      core: (Q.status[snap.status] || snap.status) + (n ? '；' + Q.drawCount(n) : ''),
      sources: data ? data.checkedAgainst.slice() : []
    };
  }

  function qianFacts(r) {
    const slip = r.slip, t = traditionOf(slip), v = versionOf(slip);
    const snap = isUserText(slip) ? null : slip.textSnapshot;
    return {
      method: 'qian', castBy: r.castMethod === 'crypto' ? 'online' : 'temple',
      tradition: t ? t.name : null, version: v ? v.name : null, slipId: slip.slipId == null ? null : slip.slipId,
      ganzhi: snap ? snap.ganzhi : null,
      lines: snap ? snap.lines.slice() : userLines(slip.userText),
      wuxingNote: snap ? snap.wuxingNote : null,
      allusions: snap ? (snap.allusions || []).map(a => a.title) : [],
      status: snap ? snap.status : null,
      textSource: slip.textSource,
      drawCount: drawCountOf(r)
    };
  }

  function summary(r) {
    const m = methodOf(r), name = get(m).name;
    if (m === 'jiaobei') {
      const x = jiaobeiInfo(r);
      return {
        methodName: name, castAt: r.castAt,
        anchor: { title: name, label: x.name, original: x.meaning },
        core: x.name + '（' + x.faces + '）：' + x.meaning,
        sources: [GG.JIAOBEI.sourceId]
      };
    }
    if (m === 'qian') return qianSummary(r, name);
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
    if (m === 'jiaobei') {
      const x = jiaobeiInfo(r);
      return { method: 'jiaobei', castBy: r.castMethod === 'crypto' ? 'online' : 'physical', result: x.name, faces: x.faces, meaning: x.meaning };
    }
    if (m === 'qian') return qianFacts(r);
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
