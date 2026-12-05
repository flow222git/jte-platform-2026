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

  // 圖說（2026-12-03）：卦畫上的①②③④與逐條說明。只用紀錄已算好的欄位與 GG.DIAGRAM_TEXT；
  // 擲筊、求籤、資料不足或型別不對一律回 null，不猜。
  const isPos = n => Number.isInteger(n) && n >= 1 && n <= 6;
  const isLines = ls => Array.isArray(ls) && ls.length === 6 && ls.every(v => v === 6 || v === 7 || v === 8 || v === 9);
  const isSide = p => p === 'upper' || p === 'lower';
  const isStr = s => typeof s === 'string' && s.length > 0;
  const span = p => (p === 'upper' ? { from: 4, to: 6 } : { from: 1, to: 3 });
  // 體用生克 → 箭頭（號碼：1＝體、2＝用）。
  const ARROW = {
    'yong-sheng-ti': { from: 2, to: 1, k: 'sheng' },
    'yong-ke-ti': { from: 2, to: 1, k: 'ke' },
    'ti-ke-yong': { from: 1, to: 2, k: 'ke' },
    'ti-sheng-yong': { from: 1, to: 2, k: 'sheng' },
    'bi-he': { from: null, to: null, k: 'biHe' }
  };

  function meihuaDiagram(r) {
    const c = r.meihua, D = GG.DIAGRAM_TEXT, S = GG.SHARE_TEXT;
    if (!c || typeof c !== 'object') return null;
    if (!isLines(c.lines) || !isPos(c.moving) || !isSide(c.tiPosition) || !isSide(c.yongPosition) || c.tiPosition === c.yongPosition) return null;
    if (![c.upper, c.lower, c.ti, c.yong, c.tiElement, c.yongElement].every(isStr)) return null;
    const a = ARROW[c.relation];
    if (!a) return null;
    const P = GG.hex.byNumber(c.primaryHex), C = GG.hex.byNumber(c.changedHex);
    if (P[c.tiPosition] !== c.ti || P[c.yongPosition] !== c.yong) return null;
    const img = pos => (pos === 'upper' ? P.upperImage : P.lowerImage);
    if (!isStr(img(c.tiPosition)) || !isStr(img(c.yongPosition))) return null;
    const ts = span(c.tiPosition), ys = span(c.yongPosition);
    return {
      kind: 'meihua',
      hexes: [
        { lines: c.lines.slice(), cap: '本卦・' + P.name, moving: [c.moving] },
        { lines: binValues(C.binary), cap: '變卦・' + C.name, moving: [c.moving] }
      ],
      brackets: [{ n: 1, hex: 0, from: ts.from, to: ts.to }, { n: 2, hex: 0, from: ys.from, to: ys.to }],
      lineMarks: [{ n: 3, hex: 0, line: c.moving, side: 'right' }],
      hexMarks: [{ n: 4, hex: 1 }],
      arrow: { from: a.from, to: a.to, label: D.arrow[a.k] },
      legend: [
        { n: 1, head: D.trigramHead(D.ti, c.ti, img(c.tiPosition), c.tiElement), text: D.tiText },
        { n: 2, head: D.trigramHead(D.yong, c.yong, img(c.yongPosition), c.yongElement), text: D.yongText },
        { n: 3, head: D.moving + ' ' + D.posName[c.moving - 1], text: D.movingText },
        { n: 4, head: D.changed + ' ' + C.fullName, text: S.toward }
      ],
      covers: [S.now, S.toward]
    };
  }

  // 「你和這件事」（2b）要在圖說上標的本卦爻：只在 found 為 primary 時標。世爻本身不標（世爻圖例已是「代表你自己」）。
  // 回 null（不標）或 { lines:[爻位…由下而上], head }。取哪一筆、怎麼補算與判讀頁共用 GG.yongshen.stateOf。
  // 快照有任何對不上（爻位、六親、位置、幾爻六親不同）就整個不標，圖說維持原樣。
  function ysMarkOf(r, shiPos, yingPos) {
    try {
      const YD = GG.yongshen && GG.yongshen.stateOf && GG.YONGSHEN && GG.YONGSHEN.text && GG.YONGSHEN.text.diagram;
      if (!YD || typeof YD.head !== 'function' || typeof YD.headMulti !== 'function' || typeof YD.yingPos !== 'function') return null;
      const st = GG.yongshen.stateOf(r), res = st.res;
      if (!res || res.found !== 'primary' || !Array.isArray(res.picked) || !res.picked.length) return null;
      // 快照裡的六親要與排盤上那一爻相同才標：快照被改過或與排盤對不上時，圖說維持沒有你問的事的樣子
      const nl = st.nj && Array.isArray(st.nj.lines) ? st.nj.lines : null;
      if (!nl) return null;
      const YT = GG.YONGSHEN.text, D = GG.DIAGRAM_TEXT, rule = GG.yongshen.ruleOf(res.ruleId);
      const subject = rule && isStr(rule.subject) ? rule.subject : YT.subjectFallback;
      const lines = [];
      let rel = null;
      for (const p of res.picked.slice().sort((x, y) => x - y)) {
        const c = isPos(p) ? res.candidates.find(x => x.position === p) : null;
        if (!c || (c.where && c.where !== 'primary') || !isStr(c.relative) || lines.indexOf(p) >= 0) return null;
        const l = nl[p - 1];
        if (!l || typeof l !== 'object' || l.relative !== c.relative) return null;
        if (p === shiPos) continue;
        if (rel !== null && c.relative !== rel) return null;
        rel = c.relative;
        lines.push(p);
      }
      if (!lines.length) return null;
      const pn = p => (p === yingPos ? YD.yingPos(D.posName[p - 1]) : D.posName[p - 1]);
      const headOf = sj => (lines.length === 1 ? YD.head(sj, pn(lines[0]), rel) : YD.headMulti(sj, lines.map(pn), rel));
      // headShort：稱呼換成通用的「你問的事」，分享圖卡上完整標題兩行排不下時用（ui-share.js）
      const head = headOf(subject), headShort = headOf(YT.subjectFallback);
      return isStr(head) && isStr(headShort) ? { lines, head, headShort } : null;
    } catch (e) {
      return null;
    }
  }

  function liuyaoDiagram(r) {
    const D = GG.DIAGRAM_TEXT, S = GG.SHARE_TEXT;
    if (!isLines(r.lines) || !Array.isArray(r.movingLines) || !r.movingLines.every(isPos)) return null;
    const moving = r.movingLines.slice().sort((x, y) => x - y);
    if (moving.some(p => r.lines[p - 1] !== 6 && r.lines[p - 1] !== 9)) return null;
    const P = GG.hex.byNumber(r.primaryHex);
    let C = null;
    if (moving.length) { C = GG.hex.byNumber(r.changedHex); }
    else if (r.changedHex) return null;
    // 世應：有 najia 且兩者都找得到、爻位與六親齊全才標。
    let shi = null, ying = null;
    const nl = r.najia && Array.isArray(r.najia.lines) && r.najia.lines.length === 6 ? r.najia.lines : null;
    if (nl) {
      const s = nl.find(x => x && x.shi === true), y = nl.find(x => x && x.ying === true);
      if (s && y && isPos(s.position) && isPos(y.position) && isStr(s.relative) && isStr(y.relative)) { shi = s; ying = y; }
    }
    if (!shi && !moving.length) return null;
    const lineMarks = [], hexMarks = [], legend = [];
    let n = 0;
    if (shi) {
      n += 1; lineMarks.push({ n, hex: 0, line: shi.position, side: 'left' });
      legend.push({ n, head: D.lineHead(D.shi, D.posName[shi.position - 1], shi.relative), text: D.shiText });
      n += 1;
      // 你問的事（2b）：取代應爻那一項（同一個號碼）。使用者說了問什麼之後，「應爻＝所問的事」會和標出的爻打架，
      // 所以不再另標應爻；標出的爻幾爻共用一個號碼，同動爻的做法。沒有可標的（只標到世爻、資料對不上）就照舊標應爻。
      const ym = ysMarkOf(r, shi.position, ying.position), yn = n;
      if (ym) {
        ym.lines.forEach(p => lineMarks.push({ n: yn, hex: 0, line: p, side: 'left' }));
        legend.push({ n, head: ym.head, text: '', headShort: ym.headShort });
      } else {
        lineMarks.push({ n, hex: 0, line: ying.position, side: 'left' });
        legend.push({ n, head: D.lineHead(D.ying, D.posName[ying.position - 1], ying.relative), text: D.yingText });
      }
    }
    const hexes = [{ lines: r.lines.slice(), cap: '本卦・' + P.name, moving: moving.slice() }];
    if (C) {
      n += 1;
      const mn = n;
      moving.forEach(p => lineMarks.push({ n: mn, hex: 0, line: p, side: 'right' }));
      legend.push({ n: mn, head: D.movingHead(D.moving, moving.map(p => D.posName[p - 1])), text: D.movingText });
      n += 1; hexMarks.push({ n, hex: 1 });
      legend.push({ n, head: D.zhi + ' ' + C.fullName, text: S.toward });
      hexes.push({ lines: changedOf(r.lines), cap: '之卦・' + C.name, moving: moving.slice() });
    }
    return {
      kind: 'liuyao', hexes, brackets: [], lineMarks, hexMarks, arrow: null, legend,
      covers: C ? [S.now, S.toward] : [S.now]
    };
  }

  function diagramOf(r) {
    try {
      if (!r || typeof r !== 'object' || !GG.DIAGRAM_TEXT) return null;
      const m = GG.methods.methodOf(r);
      if (m === 'meihua') return meihuaDiagram(r);
      if (m === 'liuyao') return liuyaoDiagram(r);
      return null;
    } catch (e) {
      return null;
    }
  }

  const questionOf = (q, show) => (show ? String(q || '') : GG.SHARE_TEXT.hiddenQuestion);
  // 圖卡不印問題時，圖說也不能說出問的是哪一類（「你問的收入」「你的伴侶」…）：
  // 你問的事那一條一律改用 headShort（稱呼換成「你問的事」）。判讀頁本來就顯示問題，照用完整標題。
  function hideTopic(g) {
    if (!g || !Array.isArray(g.legend)) return g;
    return Object.assign({}, g, { legend: g.legend.map(it => {
      if (!it || !('headShort' in it)) return it;
      const x = Object.assign({}, it, { head: it.headShort });
      delete x.headShort;
      return x;
    }) });
  }
  const footer = () => ({ motto: (GG.ENTRY_TEXT && GG.ENTRY_TEXT.motto) || '', url: GG.SHARE_TEXT.url });

  function cardData(r, opts) {
    const show = !!(opts && opts.showQuestion);
    const b = body(r);
    return Object.assign({ subtitle: '', tag: '', hexes: [] }, b, {
      kind: GG.methods.methodOf(r),
      date: dateOf(r.castAt),
      question: questionOf(r.question, show), questionShown: show,
      aiKey: latestKey(r.aiReadings),
      diagram: show ? diagramOf(r) : hideTopic(diagramOf(r)),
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

  GG.share = { aiKey, synthesisSections, synthesisParts, cardData, sessionCardData, sessionCards, fileName, diagramOf };
})();
