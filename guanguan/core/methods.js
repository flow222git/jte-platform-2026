// 方法註冊表的行為：依紀錄的 method 取描述、統一摘要、AI 事實。純函式，無 DOM。
// 擲筊、求籤照錄資料檔的名稱、意義與詩文；吉凶由籤紙與 AI 解籤提供。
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
  const isUserText = slip => slip.textSource === 'user';
  // 詩句加全形標點：單句後「，」、雙句後「。」。
  const punctuate = lines => lines.map((l, i) => l + (i % 2 === 0 ? '，' : '。')).join('');
  // 使用者自貼原文的清理與切句在 GG.qian.userLines（建紀錄時的空白檢查也用同一份）。
  const userLines = text => GG.qian.userLines(text);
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
    // 來源以快照當時核對過的為準；舊紀錄的快照沒有 checkedAgainst，才退回查資料檔。
    const checked = Array.isArray(snap.checkedAgainst) ? snap.checkedAgainst : data ? data.checkedAgainst : [];
    return {
      methodName: name, castAt: r.castAt,
      // 標題括號：六十甲子籤放干支；關帝一百籤沒有干支，放宮位（3d Task 6 定稿，與判讀頁標題一致）。
      anchor: { title: Q.slipTitle(t ? t.name : name, slip.slipId, snap.ganzhi != null ? snap.ganzhi : snap.palace), label: snap.lines[0], original: punctuate(snap.lines) },
      // 對校狀態文案依籤系（關帝一百籤沒有五行方位，disputed 只講詩句異文）。
      core: (Q.of(slip.tradition, 'status')[snap.status] || snap.status) + (n ? '；' + Q.drawCount(n) : ''),
      sources: checked.slice()
    };
  }

  // 籤的 AI 事實：既有 12 鍵必填；tradition／version 送資料檔的顯示名稱（「六十甲子籤」「關帝一百籤」）。
  // 選填鍵（3d）：快照有宮位的籤系（關帝一百籤，只在 canonical）帶 palace、title、grades；
  // 實體籤有 slip.paper 時帶 paperGrade、paperMatters。沒有就不帶，舊紀錄仍是 12 鍵。
  const orNull = v => v == null ? null : v;
  function qianFacts(r) {
    const slip = r.slip, t = traditionOf(slip), v = versionOf(slip);
    const snap = isUserText(slip) ? null : slip.textSnapshot;
    const f = {
      method: 'qian', castBy: r.castMethod === 'crypto' ? 'online' : 'temple',
      tradition: t ? t.name : null, version: v ? v.name : null, slipId: slip.slipId == null ? null : slip.slipId,
      ganzhi: snap ? orNull(snap.ganzhi) : null,
      lines: snap ? snap.lines.slice() : userLines(slip.userText),
      wuxingNote: snap ? orNull(snap.wuxingNote) : null,
      allusions: snap ? (snap.allusions || []).map(a => a.title) : [],
      status: snap ? snap.status : null,
      textSource: slip.textSource,
      drawCount: drawCountOf(r)
    };
    if (snap && snap.palace != null) {
      f.palace = snap.palace;
      f.title = orNull(snap.title);
      f.grades = (snap.grades || []).map(g => ({ sourceId: g.sourceId, text: g.text }));
    }
    if (slip.paper) {
      f.paperGrade = orNull(slip.paper.grade);
      f.paperMatters = (slip.paper.matters || []).slice();
    }
    return f;
  }

  function summary(r) {
    const m = methodOf(r), name = get(m).name;
    if (m === 'jiaobei') {
      const x = jiaobeiInfo(r);
      return {
        methodName: name, castAt: r.castAt,
        anchor: { title: name, label: x.name, original: x.meaning },
        core: x.name + '（' + x.faces + '）：' + x.meaning,
        // GG.JIAOBEI.sourceId（維基「筊杯」條）未實讀、verifiedAt 為 null，不在畫面上當成來源顯示。
        sources: []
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
