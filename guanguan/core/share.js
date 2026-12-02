// 分享圖卡的內容（純函式，無 DOM）：把一筆紀錄或一席合參整理成圖卡要畫的欄位。
// 只取結果、白話重點、AI【一句定錨】；不放原文。問題預設不印（showQuestion 為 true 才印）。
// 文案取 GG.SHARE_TEXT 與各方法的 canonical 文案；等第、籤題、卦名照紀錄快照與資料檔，不自編。
(() => {
  const GG = window.GG = window.GG || {};
  const HEAD = /^【[^】]{1,24}】$/;

  // AI 解讀的【一句定錨】段落內文；找不到小標就回 null。
  function aiKey(text) {
    if (typeof text !== 'string') return null;
    const lines = text.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim());
    let i = lines.findIndex(l => l === '【一句定錨】' || l.indexOf('【一句定錨】') === 0);
    if (i < 0) return null;
    const out = [];
    const first = lines[i].slice('【一句定錨】'.length).trim();
    if (first) out.push(first);
    for (i += 1; i < lines.length && !HEAD.test(lines[i]); i++) if (lines[i]) out.push(lines[i]);
    const s = out.join('');
    return s || null;
  }
  // 依【小標】切段：回 { 小標: 內文行[] }（空行保留為 ''，供分段）。
  function sectionsOf(text) {
    const out = {};
    let cur = null;
    String(text).replace(/\r\n?/g, '\n').split('\n').forEach(l => {
      const t = l.trim();
      if (HEAD.test(t)) { cur = t.slice(1, -1); out[cur] = []; }
      else if (cur) out[cur].push(t);
    });
    return out;
  }
  // 合參圖卡的 AI 三段：綜合結論（【一句定錨】）、各方法（【各體系觀點】每段「方法名：…」）、結論建議（【結論與建議】）。
  // 舊版合參沒有【結論與建議】或讀不到「方法名：」段落時回 null，圖卡改用只有綜合結論的版面。
  // 七段合參的三部分（各方法為完整段落）；不是七段格式回 null。
  function synthesisSections(text) {
    if (typeof text !== 'string') return null;
    const sec = sectionsOf(text);
    const key = aiKey(text);
    const advice = (sec['結論與建議'] || []).filter(Boolean).join('');
    const methods = [];
    (sec['各體系觀點'] || []).forEach(l => {
      if (!l) return;
      const m = l.match(/^([^：:，。]{1,12})[：:](.+)$/);
      if (m) methods.push({ label: m[1].trim(), text: m[2].trim() });
      else if (methods.length) methods[methods.length - 1].text += l;
    });
    return key && advice && methods.length ? { key, methods, advice } : null;
  }
  function synthesisParts(text) {
    const x = synthesisSections(text), S = GG.SHARE_TEXT;
    if (!x) return null;
    // 每種方法只取第一句（Worker 守則要求第一句是三十字內的口語看法），依據與經文留在 App 內看。
    return [{ label: S.aiSummary, text: x.key }].concat(x.methods.map(m => ({ label: m.label, text: firstSentence(m.text) })), [{ label: S.aiAdvice, text: x.advice }]);
  }
  // 第一句：到第一個句號、驚嘆號或問號為止（緊接的右引號一起帶走）；沒有句末標點就整段。
  function firstSentence(t) {
    const m = String(t).match(/^.*?[。！？][」』）]?/);
    return m ? m[0] : String(t);
  }
  // 最新一則有【一句定錨】的 AI 文字。
  function latestKey(list) {
    const xs = (Array.isArray(list) ? list : []).filter(x => x && typeof x.text === 'string');
    for (let i = xs.length - 1; i >= 0; i--) { const k = aiKey(xs[i].text); if (k) return k; }
    return null;
  }

  // 最新一則合參（不往前找舊的，避免拿到過期的建議）。
  function latestSynthesis(list) {
    const xs = (Array.isArray(list) ? list : []).filter(x => x && typeof x.text === 'string' && x.text.trim());
    return xs.length ? xs[xs.length - 1].text : null;
  }

  function dateOf(iso) {
    const d = new Date(iso);
    return isFinite(d) ? d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() : '';
  }
  const pad = n => (n < 10 ? '0' : '') + n;
  // 下載檔名：guanguan-YYYYMMDD-HHmm.png（取起卦時間；讀不到用現在）。
  // 多張時（合參）檔名加序號：guanguan-YYYYMMDD-HHmm-1.png。
  function fileName(iso, i, n) {
    let d = new Date(iso);
    if (!isFinite(d)) d = new Date();
    return GG.SHARE_TEXT.filePrefix + '-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes())
      + (n > 1 ? '-' + (i + 1) : '') + '.png';
  }

  const changedOf = lines => lines.map(v => (v === 6 ? 7 : v === 9 ? 8 : v));
  const binValues = bin => bin.split('').map(b => (b === '1' ? 7 : 8));
  const traditionOf = id => (id && GG.QIAN && GG.QIAN.traditions.find(t => t.id === id)) || null;
  const qianMethodName = r => (r.slip && r.slip.tradition === null ? GG.QIAN_TEXT.otherTraditionName : GG.methods.get('qian').name);

  // 每種方法：標題、副標、標籤、卦畫、白話重點列。
  function body(r) {
    const S = GG.SHARE_TEXT, m = GG.methods.methodOf(r);
    if (m === 'jiaobei') {
      const x = GG.jiaobei.info(r.jiaobei.result);
      return { methodName: GG.methods.get('jiaobei').name, title: x.name, subtitle: x.faces, plain: [{ label: '', text: x.meaning }] };
    }
    if (m === 'qian') {
      const QT = GG.QIAN_TEXT, slip = r.slip, t = traditionOf(slip.tradition);
      const title = t && slip.slipId != null ? QT.slipTitle(t.name, slip.slipId, null)
        : qianMethodName(r) + (slip.slipId != null ? ' ' + QT.slipNo(slip.slipId) : '');
      const user = slip.textSource === 'user';
      const s = user ? {} : slip.textSnapshot || {};
      const plain = [];
      const p = slip.paper && typeof slip.paper === 'object' ? slip.paper : null;
      if (p && p.grade) plain.push({ label: S.grade, text: p.grade });
      else {
        const gs = [...new Set((Array.isArray(s.grades) ? s.grades : []).map(g => g && g.text).filter(Boolean))];
        if (gs.length) plain.push({ label: S.grade, text: gs.join('、') });
      }
      const ms = p && Array.isArray(p.matters) ? p.matters.filter(Boolean) : [];
      if (ms.length) plain.push({ label: S.matters, text: ms.join('；') });
      return {
        methodName: qianMethodName(r), title,
        subtitle: s.palace != null && s.title ? s.title : '',
        tag: user ? QT.unconfirmed : '', plain
      };
    }
    if (m === 'meihua') {
      const c = r.meihua, P = GG.hex.byNumber(c.primaryHex), C = GG.hex.byNumber(c.changedHex);
      const plain = [{ label: S.now, text: P.fullName }, { label: S.toward, text: C.fullName }];
      const rel = GG.MEIHUA_NOTES.plain && GG.MEIHUA_NOTES.plain.relations[c.relation];
      if (rel) plain.push({ label: S.relation, text: rel });
      return {
        methodName: GG.methods.get('meihua').name, title: P.fullName + ' 之 ' + C.fullName,
        hexes: [{ lines: c.lines.slice(), cap: '本卦・' + P.name }, { lines: binValues(C.binary), cap: '變卦・' + C.name }],
        plain
      };
    }
    const P = GG.hex.byNumber(r.primaryHex), C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
    const a = GG.reading.anchor(r);
    const plain = [{ label: S.now, text: P.fullName }, { label: S.toward, text: C ? C.fullName : S.noChange }];
    if (a.literal) plain.push({ label: S.literal, text: a.literal });
    const hexes = [{ lines: r.lines.slice(), cap: '本卦・' + P.name }];
    if (C) hexes.push({ lines: changedOf(r.lines), cap: '之卦・' + C.name });
    return { methodName: GG.methods.get('liuyao').name, title: P.fullName + (C ? ' 之 ' + C.fullName : ''), hexes, plain };
  }

  const questionOf = (q, show) => (show ? String(q || '') : GG.SHARE_TEXT.hiddenQuestion);
  const footer = () => ({ motto: (GG.ENTRY_TEXT && GG.ENTRY_TEXT.motto) || '', url: GG.SHARE_TEXT.url });

  function cardData(r, opts) {
    const show = !!(opts && opts.showQuestion);
    const b = body(r);
    return Object.assign({ subtitle: '', tag: '', hexes: [] }, b, {
      kind: GG.methods.methodOf(r),
      date: dateOf(r.castAt),
      question: questionOf(r.question, show), questionShown: show,
      aiKey: latestKey(r.aiReadings),
      footer: footer()
    });
  }

  // 合參總覽（第一張）：各方法結果一覽；AI 放綜合結論與結論建議（七段格式），舊格式只放【一句定錨】。缺的紀錄略過。
  function sessionCardData(s, recs, opts) {
    const show = !!(opts && opts.showQuestion), S = GG.SHARE_TEXT;
    const rows = (Array.isArray(recs) ? recs : []).filter(Boolean).map(r => {
      try { const b = body(r); return { label: b.methodName, text: b.title + (b.tag ? '（' + b.tag + '）' : '') }; } catch (e) { return null; }
    }).filter(Boolean);
    const syn = latestSynthesis(s.synthesis), x = synthesisSections(syn);
    return {
      kind: 'session', methodName: S.sessionMethod,
      date: dateOf(s.createdAt), title: '', subtitle: '', tag: '', hexes: [],
      question: questionOf(s.question, show), questionShown: show,
      plain: rows,
      aiKey: aiKey(syn) || latestKey(s.synthesis),
      aiParts: x ? [{ label: S.aiSummary, text: x.key }, { label: S.aiAdvice, text: x.advice }] : null,
      footer: footer()
    };
  }

  // 合參段落對到哪一筆紀錄：先比方法名稱（求籤也認含「籤」的籤系名），對不到且段數與紀錄數相同時照順序。
  function matchMethods(methods, names) {
    const used = new Set(), out = names.map(() => null);
    const hit = (label, name) => label === name || label.indexOf(name) >= 0 || name.indexOf(label) >= 0
      || (name === GG.methods.get('qian').name && /籤/.test(label));
    names.forEach((n, i) => {
      const k = methods.findIndex((m, j) => !used.has(j) && hit(m.label, n));
      if (k >= 0) { used.add(k); out[i] = methods[k].text; }
    });
    if (out.some(x => x == null) && methods.length === names.length) names.forEach((n, i) => { if (out[i] == null && !used.has(i)) out[i] = methods[i].text; });
    return out;
  }

  // 合參分享（2026-12-02 使用者定案）：第一張總覽，之後每種方法一張（結果、白話重點、合參 AI 對這個方法的完整段落）。
  // 每張標頁碼（1/4）。舊格式合參沒有分方法的段落，方法圖卡只放結果與白話重點。
  function sessionCards(s, recs, opts) {
    const S = GG.SHARE_TEXT;
    const list = (Array.isArray(recs) ? recs : []).filter(Boolean);
    const cards = [sessionCardData(s, list, opts)];
    const x = synthesisSections(latestSynthesis(s.synthesis));
    const own = [];
    list.forEach(r => { try { own.push({ r, d: cardData(r, opts) }); } catch (e) { /* 格式無法辨識的紀錄略過 */ } });
    const paras = x ? matchMethods(x.methods, own.map(o => o.d.methodName)) : [];
    own.forEach((o, i) => {
      const d = o.d;
      d.date = dateOf(s.createdAt);
      d.question = questionOf(s.question, !!(opts && opts.showQuestion));
      d.sessionOf = S.sessionMethod;
      d.aiKey = null;
      d.aiTitle = S.aiSynMethod;
      d.aiText = paras[i] || null;
      cards.push(d);
    });
    if (cards.length > 1) cards.forEach((d, i) => { d.page = (i + 1) + '/' + cards.length; });
    return cards;
  }

  GG.share = { aiKey, synthesisSections, synthesisParts, cardData, sessionCardData, sessionCards, fileName };
})();
