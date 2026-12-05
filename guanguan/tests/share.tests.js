// 分享圖卡內容（GG.share）：各方法欄位、問題預設不印、AI【一句定錨】、合參、檔名
T.suite('share', async () => {
  const COIN = { 6: [2, 2, 2], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
  const NOW = '2026-12-01T04:00:00.000Z';
  const Q = '年底前要不要接合作';
  const base = { question: Q, askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', id: 'gg-share-test', now: NOW };
  const liuyao = lines => GG.reading.create(Object.assign({ castMethod: 'crypto', coins: lines.map(v => COIN[v].slice()) }, base));
  const meihua = () => GG.reading.createMeihua(Object.assign({ meihuaInput: { method: 'numbers', numbers: [12, 34] } }, base));
  const jb = () => GG.reading.createJiaobei(Object.assign({ castMethod: 'crypto', toss: { result: 'sheng', pieces: ['flat', 'round'] } }, base));
  const qian = q => GG.reading.createQian(Object.assign({ qian: q }, base));
  const S = GG.SHARE_TEXT, sh = GG.share;
  const AI = '【一句定錨】\n這件事可以先談，條件說清楚再接。\n\n【當下處境】\n雙方都在觀望。';

  await T.check('SHARE_TEXT 欄位齊全，網址指向觀觀', () => {
    ['button', 'showQuestion', 'hiddenQuestion', 'share', 'download', 'aiLabel', 'url', 'shareFailed', 'drawFailed'].forEach(k => T.ok(typeof S[k] === 'string' && S[k].length > 0, k));
    T.ok(/guanguan\/$/.test(S.url));
  });

  await T.check('aiKey：取【一句定錨】段落；沒有就 null', () => {
    T.eq(sh.aiKey(AI), '這件事可以先談，條件說清楚再接。');
    T.eq(sh.aiKey('【一句定錨】\n第一行\n第二行\n【限制】\n不要'), '第一行第二行');
    T.eq(sh.aiKey('【一句定錨】同一行寫完\n\n【限制】\nx'), '同一行寫完');
    T.eq(sh.aiKey('沒有小標的一段話'), null);
    T.eq(sh.aiKey(null), null);
  });

  await T.check('問題預設不印；showQuestion 才印原問題', () => {
    const r = liuyao([9, 7, 7, 8, 8, 8]);
    const d = sh.cardData(r);
    T.eq(d.question, S.hiddenQuestion); T.eq(d.questionShown, false);
    T.ok(JSON.stringify(d).indexOf(Q) < 0, '預設不含問題');
    const d2 = sh.cardData(r, { showQuestion: true });
    T.eq(d2.question, Q); T.eq(d2.questionShown, true);
  });

  await T.check('六爻：本卦之卦、兩個卦畫、現況與走向；無動爻寫維持現狀', () => {
    const r = liuyao([9, 7, 7, 8, 8, 8]);
    const P = GG.hex.byNumber(r.primaryHex), C = GG.hex.byNumber(r.changedHex);
    const d = sh.cardData(r);
    T.eq(d.kind, 'liuyao'); T.eq(d.methodName, '六爻');
    T.eq(d.title, P.fullName + ' 之 ' + C.fullName);
    T.eq(d.hexes.length, 2); T.deepEq(d.hexes[0].lines, r.lines);
    T.deepEq(d.plain.slice(0, 2), [{ label: S.now, text: P.fullName }, { label: S.toward, text: C.fullName }]);
    T.eq(d.aiKey, null, '沒有 AI 解讀');
    T.ok(d.date === new Date(NOW).getFullYear() + '/' + (new Date(NOW).getMonth() + 1) + '/' + new Date(NOW).getDate());
    const still = sh.cardData(liuyao([7, 7, 7, 8, 8, 8]));
    T.eq(still.hexes.length, 1); T.eq(still.plain[1].text, S.noChange);
  });

  await T.check('AI 重點取最新一則有【一句定錨】的解讀', () => {
    const r = liuyao([9, 7, 7, 8, 8, 8]);
    r.aiReadings = [{ at: NOW, text: AI }, { at: NOW, text: '【一句定錨】\n新的一則。' }, { at: NOW, text: '沒有小標' }];
    T.eq(sh.cardData(r).aiKey, '新的一則。');
  });

  await T.check('梅花：本卦之變卦、體用白話，不放原文', () => {
    const r = meihua(), c = r.meihua;
    const P = GG.hex.byNumber(c.primaryHex), C = GG.hex.byNumber(c.changedHex);
    const d = sh.cardData(r);
    T.eq(d.methodName, '梅花易數'); T.eq(d.title, P.fullName + ' 之 ' + C.fullName);
    T.eq(d.hexes.length, 2);
    T.eq(d.plain[2].label, S.relation); T.eq(d.plain[2].text, GG.MEIHUA_NOTES.plain.relations[c.relation]);
    T.ok(JSON.stringify(d).indexOf(GG.hex.text(c.primaryHex, 'judgment').original) < 0, '不含卦辭原文');
  });

  await T.check('擲筊：名稱、筊面、傳統意義', () => {
    const r = jb(), x = GG.jiaobei.info('sheng');
    const d = sh.cardData(r);
    T.eq(d.title, x.name); T.eq(d.subtitle, x.faces); T.deepEq(d.plain, [{ label: '', text: x.meaning }]);
  });

  await T.check('求籤：關帝籤題與各來源吉凶；籤紙吉凶優先；不放詩句', () => {
    const r = qian({ mode: 'temple', tradition: 'guandi100', slipId: 99, matches: true });
    const s = r.slip.textSnapshot;
    const d = sh.cardData(r);
    T.eq(d.title, '關帝一百籤 第 99 籤'); T.eq(d.subtitle, s.title);
    const gs = [...new Set(s.grades.map(g => g.text))];
    T.deepEq(d.plain, [{ label: S.grade, text: gs.join('、') }]);
    T.ok(JSON.stringify(d).indexOf(s.lines[0]) < 0, '不含詩句');
    const p = sh.cardData(qian({ mode: 'temple', tradition: 'guandi100', slipId: 99, matches: true, paper: { grade: '中吉', matters: ['求財：秋冬可得', '出行：宜緩'] } }));
    T.deepEq(p.plain, [{ label: S.grade, text: '中吉' }, { label: S.matters, text: '求財：秋冬可得；出行：宜緩' }]);
  });

  await T.check('求籤：六十甲子沒有等第時不寫吉凶；自貼原文標未確認', () => {
    const d = sh.cardData(qian({ mode: 'temple', tradition: '60jiazi', slipId: 60, matches: true }));
    T.eq(d.title, '六十甲子籤 第 60 籤'); T.deepEq(d.plain, []);
    const u = sh.cardData(qian({ mode: 'temple', tradition: null, userText: '別的籤系一\n別的籤系二' }));
    T.eq(u.tag, GG.QIAN_TEXT.unconfirmed); T.eq(u.methodName, GG.QIAN_TEXT.otherTraditionName);
    T.ok(JSON.stringify(u).indexOf('別的籤系一') < 0, '不含自貼原文');
  });

  await T.check('合參：每個方法一行、合參 AI 重點、問題預設不印', () => {
    const a = liuyao([9, 7, 7, 8, 8, 8]), b = jb();
    const s = { question: Q, createdAt: NOW, synthesis: [{ at: NOW, text: '【一句定錨】\n兩種方法都說可以談。\n【限制】\nx' }] };
    const d = sh.sessionCardData(s, [a, null, b]);
    T.eq(d.kind, 'session'); T.eq(d.methodName, S.sessionMethod);
    T.deepEq(d.plain.map(x => x.label), ['六爻', '擲筊']);
    T.eq(d.plain[1].text, GG.jiaobei.info('sheng').name);
    T.eq(d.aiKey, '兩種方法都說可以談。');
    T.eq(d.question, S.hiddenQuestion);
    T.eq(sh.sessionCardData(s, [a], { showQuestion: true }).question, Q);
  });

  const SYN7 = ['【一句定錨】', '三種方法語氣不同，可以去，但別把結果當成許可。', '',
    '【各體系觀點】', '擲筊：回應「可」，是單純的同意。', '', '梅花易數：用克體，有壓力，宜謹慎。', '續寫的一行。', '', '求籤：詩句偏正面。', '',
    '【共同之處】', '時：一致。', '', '【歧異之處】', '勢：矛盾。', '', '【可觀察的訊號】', '看身體狀況。', '',
    '【結論與建議】', '可以去走走，先不要做大決定。', '', '【限制】', '這是詮釋。'].join(String.fromCharCode(10));

  await T.check('合參三段：綜合結論、每種方法一段、結論建議；舊格式回 null', () => {
    const parts = sh.synthesisParts(SYN7);
    T.deepEq(parts, [
      { label: S.aiSummary, text: '三種方法語氣不同，可以去，但別把結果當成許可。' },
      { label: '擲筊', text: '回應「可」，是單純的同意。' },
      { label: '梅花易數', text: '用克體，有壓力，宜謹慎。' },
      { label: '求籤', text: '詩句偏正面。' },
      { label: S.aiAdvice, text: '可以去走走，先不要做大決定。' }
    ]);
    const first = sh.synthesisParts(SYN7.replace('求籤：詩句偏正面。', '求籤：詩句說「莫急。」再看看！後面是依據。'));
    T.eq(first[3].text, '詩句說「莫急。」', '方法段只取第一句，右引號一起帶走');
    T.eq(sh.synthesisParts(SYN7.replace('擲筊：回應「可」，是單純的同意。', '擲筊：沒有句末標點的一段'))[1].text, '沒有句末標點的一段');
    T.eq(sh.synthesisParts('【一句定錨】\n舊格式。\n\n【各體系觀點】\n擲筊：可。\n\n【限制】\nx'), null, '沒有結論與建議');
    T.eq(sh.synthesisParts('【一句定錨】\n一句。\n\n【各體系觀點】\n沒有方法名的一段。\n\n【結論與建議】\n建議。'), null, '讀不到方法段落');
    T.eq(sh.synthesisParts(null), null);
  });

  await T.check('合參圖卡：最新一則是七段才有 aiParts；舊格式只有綜合結論', () => {
    const a = liuyao([9, 7, 7, 8, 8, 8]), b = jb();
    const s = { question: Q, createdAt: NOW, synthesis: [{ at: NOW, text: SYN7 }] };
    const d = sh.sessionCardData(s, [a, b]);
    T.deepEq(d.aiParts, [
      { label: S.aiSummary, text: '三種方法語氣不同，可以去，但別把結果當成許可。' },
      { label: S.aiAdvice, text: '可以去走走，先不要做大決定。' }
    ], '總覽只放綜合結論與結論建議，方法段落各自一張');
    s.synthesis.push({ at: NOW, text: '【一句定錨】\n舊格式的新一則。\n\n【限制】\nx' });
    const d2 = sh.sessionCardData(s, [a, b]);
    T.eq(d2.aiParts, null, '最新一則是舊格式'); T.eq(d2.aiKey, '舊格式的新一則。');
  });

  await T.check('合參多張：總覽＋每種方法一張、頁碼、方法段落全文、問題預設不印', () => {
    const a = jb(), b = meihua(), c = qian({ mode: 'temple', tradition: 'guandi100', slipId: 99, matches: true });
    const s = { question: Q, createdAt: NOW, synthesis: [{ at: NOW, text: SYN7 }] };
    const cards = sh.sessionCards(s, [a, null, b, c]);
    T.eq(cards.length, 4, '總覽＋三種方法');
    T.deepEq(cards.map(d => d.page), ['1/4', '2/4', '3/4', '4/4']);
    T.eq(cards[0].kind, 'session');
    T.deepEq(cards.slice(1).map(d => d.methodName), [a, b, c].map(r => sh.cardData(r).methodName));
    cards.slice(1).forEach(d => { T.eq(d.sessionOf, S.sessionMethod); T.eq(d.aiTitle, S.aiSynMethod); T.eq(d.aiKey, null, '方法卡不放單法 AI'); });
    T.eq(cards[1].aiText, '回應「可」，是單純的同意。');
    T.eq(cards[2].aiText, '用克體，有壓力，宜謹慎。續寫的一行。', '方法段落放全文');
    T.eq(cards[3].aiText, '詩句偏正面。', '求籤用名稱對上');
    T.eq(cards[2].title, sh.cardData(b).title, '方法卡保留該法的結果');
    cards.forEach(d => { T.eq(d.question, S.hiddenQuestion); T.eq(d.date, cards[0].date); });
    T.ok(JSON.stringify(cards).indexOf(Q) < 0, '預設不含問題');
    T.ok(sh.sessionCards(s, [a, b, c], { showQuestion: true }).every(d => d.question === Q));
  });

  await T.check('合參多張：舊格式方法卡只有結果與白話；沒有紀錄只剩總覽', () => {
    const a = jb(), b = meihua();
    const s = { question: Q, createdAt: NOW, synthesis: [{ at: NOW, text: '【一句定錨】\n舊的。\n\n【限制】\nx' }] };
    const cards = sh.sessionCards(s, [a, b]);
    T.eq(cards.length, 3);
    T.eq(cards[1].aiText, null); T.eq(cards[2].aiText, null);
    T.deepEq(cards[2].plain, sh.cardData(b).plain);
    const none = sh.sessionCards({ question: Q, createdAt: NOW, synthesis: [] }, [null]);
    T.eq(none.length, 1); T.eq(none[0].page, undefined, '只有一張不標頁碼');
  });

  // 圖說（diagramOf）
  const meihuaN = nums => GG.reading.createMeihua(Object.assign({ meihuaInput: { method: 'numbers', numbers: nums } }, base));
  const meihuaAt = pos => {
    for (let k = 30; k < 60; k++) { const r = meihuaN([12, k]); if (r.meihua.tiPosition === pos) return r; }
    throw new Error('找不到體在 ' + pos + ' 的例子');
  };
  const clone = x => JSON.parse(JSON.stringify(x));
  const D = GG.DIAGRAM_TEXT;

  await T.check('DIAGRAM_TEXT：爻位名、圖例標題樣板', () => {
    T.deepEq(D.posName, ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻']);
    T.eq(D.trigramHead(D.ti, '震', '雷', '木'), '體卦 震（雷，屬木）');
    T.eq(D.lineHead(D.shi, '三爻', '兄弟'), '世爻 三爻（兄弟）');
    T.eq(D.movingHead(D.moving, ['初爻', '五爻']), '動爻 初爻、五爻');
  });

  await T.check('圖說・梅花：四個號碼、體用框依位置、動爻、變卦、圖例、covers', () => {
    ['upper', 'lower'].forEach(pos => {
      const r = meihuaAt(pos), c = r.meihua;
      const P = GG.hex.byNumber(c.primaryHex), C = GG.hex.byNumber(c.changedHex);
      const g = sh.diagramOf(r);
      T.eq(g.kind, 'meihua');
      T.eq(g.hexes.length, 2);
      T.deepEq(g.hexes[0].lines, c.lines); T.deepEq(g.hexes.map(h => h.moving), [[c.moving], [c.moving]]);
      T.deepEq(g.hexes.map(h => h.cap), sh.cardData(r).hexes.map(h => h.cap), '卦畫小字沿用 body 的 cap');
      const sp = p => (p === 'upper' ? [4, 6] : [1, 3]);
      T.deepEq(g.brackets, [
        { n: 1, hex: 0, from: sp(c.tiPosition)[0], to: sp(c.tiPosition)[1] },
        { n: 2, hex: 0, from: sp(c.yongPosition)[0], to: sp(c.yongPosition)[1] }
      ], '體在' + pos);
      T.deepEq(g.lineMarks, [{ n: 3, hex: 0, line: c.moving, side: 'right' }]);
      T.deepEq(g.hexMarks, [{ n: 4, hex: 1 }]);
      const img = p => (p === 'upper' ? P.upperImage : P.lowerImage);
      T.deepEq(g.legend.map(x => x.n), [1, 2, 3, 4]);
      T.eq(g.legend[0].head, '體卦 ' + c.ti + '（' + img(c.tiPosition) + '，屬' + c.tiElement + '）');
      T.eq(g.legend[0].text, '代表你自己');
      T.eq(g.legend[1].head, '用卦 ' + c.yong + '（' + img(c.yongPosition) + '，屬' + c.yongElement + '）');
      T.eq(g.legend[1].text, '代表所問的事');
      T.eq(g.legend[2].head, '動爻 ' + D.posName[c.moving - 1]); T.eq(g.legend[2].text, '變化發生的地方');
      T.eq(g.legend[3].head, '變卦 ' + C.fullName); T.eq(g.legend[3].text, S.toward);
      T.deepEq(g.covers, [S.now, S.toward]);
      T.ok(c.moving >= 1 && (pos === 'upper' ? c.moving <= 3 : c.moving >= 4), '動爻在用卦');
    });
  });

  await T.check('圖說・梅花：五種體用關係的箭頭方向與標籤', () => {
    const r0 = meihua();
    const want = {
      'yong-sheng-ti': { from: 2, to: 1, label: '生' },
      'yong-ke-ti': { from: 2, to: 1, label: '克' },
      'ti-ke-yong': { from: 1, to: 2, label: '克' },
      'ti-sheng-yong': { from: 1, to: 2, label: '生' },
      'bi-he': { from: null, to: null, label: '比和' }
    };
    Object.keys(want).forEach(id => {
      const r = clone(r0); r.meihua.relation = id;
      T.deepEq(sh.diagramOf(r).arrow, want[id], id);
    });
  });

  await T.check('圖說・六爻：有納甲＋動爻 → 世應在左、每個動爻一筆在右、之卦', () => {
    const r = liuyao([9, 7, 7, 8, 6, 8]);
    T.deepEq(r.movingLines, [1, 5]);
    T.ok(r.najia && Array.isArray(r.najia.lines), '有納甲');
    const shi = r.najia.lines.find(x => x.shi), ying = r.najia.lines.find(x => x.ying);
    const C = GG.hex.byNumber(r.changedHex);
    const g = sh.diagramOf(r);
    T.eq(g.kind, 'liuyao'); T.deepEq(g.brackets, []); T.eq(g.arrow, null);
    T.eq(g.hexes.length, 2); T.deepEq(g.hexes.map(h => h.moving), [[1, 5], [1, 5]]);
    T.deepEq(g.hexes.map(h => h.cap), sh.cardData(r).hexes.map(h => h.cap));
    T.deepEq(g.lineMarks, [
      { n: 1, hex: 0, line: shi.position, side: 'left' },
      { n: 2, hex: 0, line: ying.position, side: 'left' },
      { n: 3, hex: 0, line: 1, side: 'right' },
      { n: 3, hex: 0, line: 5, side: 'right' }
    ]);
    T.deepEq(g.hexMarks, [{ n: 4, hex: 1 }]);
    T.deepEq(g.legend, [
      { n: 1, head: '世爻 ' + D.posName[shi.position - 1] + '（' + shi.relative + '）', text: '代表你自己' },
      { n: 2, head: '應爻 ' + D.posName[ying.position - 1] + '（' + ying.relative + '）', text: '代表對方，或所問的事' },
      { n: 3, head: '動爻 初爻、五爻', text: '變化發生的地方' },
      { n: 4, head: '之卦 ' + C.fullName, text: S.toward }
    ]);
    T.deepEq(g.covers, [S.now, S.toward]);
  });

  await T.check('圖說・六爻：有納甲無動爻 → 世應兩號、單一卦、covers 只有現況', () => {
    const r = liuyao([7, 7, 7, 8, 8, 8]);
    const g = sh.diagramOf(r);
    T.eq(g.hexes.length, 1); T.deepEq(g.hexes[0].moving, []);
    T.deepEq(g.legend.map(x => x.n), [1, 2]);
    T.ok(g.lineMarks.every(x => x.side === 'left'));
    T.deepEq(g.hexMarks, []);
    T.deepEq(g.covers, [S.now]);
  });

  await T.check('圖說・六爻：沒有納甲 → 只標動爻與之卦；也沒有動爻回 null', () => {
    const r = liuyao([9, 7, 7, 8, 8, 8]); delete r.najia;
    const g = sh.diagramOf(r);
    T.deepEq(g.lineMarks, [{ n: 1, hex: 0, line: 1, side: 'right' }]);
    T.deepEq(g.hexMarks, [{ n: 2, hex: 1 }]);
    T.deepEq(g.legend.map(x => x.n), [1, 2]);
    const still = liuyao([7, 7, 7, 8, 8, 8]); still.najia = null;
    T.eq(sh.diagramOf(still), null);
  });

  // 圖說標出「你問的事」（2b）：紀錄帶 yongshen／yongshenBackfill 且 found 為 primary，本卦左側加號碼。
  const YD = GG.YONGSHEN.text.diagram;
  const CHOICES = [{ who: 'self', topic: 'money' }, { who: 'self', topic: 'job', detail: 'position' }, { who: 'self', topic: 'exam', detail: 'score' },
    { who: 'self', topic: 'health' }, { who: 'party' }, { who: 'other', topic: 'elder' }, { who: 'other', topic: 'peer' },
    { who: 'other', topic: 'junior' }, { who: 'self', topic: 'love', detail: 'm' }];
  const withYs = (r, choice, key) => { r[key || 'yongshen'] = { at: NOW, choice, result: GG.yongshen.resolve(r.najia, choice) }; return r; };
  const noYs = r => { const x = clone(r); delete x.yongshen; delete x.yongshenBackfill; return x; };
  const posOf = (r, k) => r.najia.lines.find(x => x[k]).position;
  // 找第一個符合條件的例子：nMoving 為動爻數（'all' 為六爻全是老陰），ok(result, 世爻位, 應爻位) 決定要不要
  const findYs = (nMoving, ok, tag) => {
    for (const ls of T.allLineSets()) {
      if (nMoving === 'all' ? ls.some(v => v !== 6) : ls.filter(v => v === 6 || v === 9).length !== nMoving) continue;
      const r = liuyao(ls);
      if (!r.najia) continue;
      const s = posOf(r, 'shi'), y = posOf(r, 'ying');
      for (const c of CHOICES) {
        const res = GG.yongshen.resolve(r.najia, c);
        if (res && res.found === 'primary' && ok(res, s, y)) return withYs(r, c);
      }
    }
    throw new Error('找不到例子：' + tag);
  };
  const sameTri = (a, b) => (a <= 3) === (b <= 3);
  const ysOne = findYs(2, (x, s, y) => x.picked.length === 1 && x.picked[0] !== s && x.picked[0] !== y, '一個');
  const ysTwo = findYs(2, (x, s, y) => x.pickedBy === 'all' && x.picked.length === 2 && x.picked.every(p => p !== s && p !== y), '兩個');
  const ysYing = findYs(2, (x, s, y) => x.picked.length === 1 && x.picked[0] === y, '即應爻');
  const ysAll = findYs('all', (x, s, y) => x.picked.some(p => p !== s && p !== y), '六爻全動');
  const nextToShi = (x, s, y) => x.picked.length === 1 && x.picked[0] !== y && Math.abs(x.picked[0] - s) === 1 && sameTri(x.picked[0], s);
  const ysNext = findYs(0, nextToShi, '與世爻相鄰');
  const subjOf = r => GG.yongshen.ruleOf(r.yongshen.result.ruleId).subject;
  const candOf = (r, p) => r.yongshen.result.candidates.find(x => x.position === p);

  const ysShi = findYs(2, (x, s) => x.picked.length === 1 && x.picked[0] === s, '只有世爻');
  // 世爻與另一爻一起被標：快照手寫（取爻規則不會這樣選，但快照可能來自別的版本）
  const ysShiPlus = (() => {
    const r = clone(ysOne), s = posOf(r, 'shi'), l = r.najia.lines[s - 1], res = r.yongshen.result;
    res.candidates.push({ where: 'primary', position: s, relative: l.relative, stem: l.stem, branch: l.branch, element: l.element, moving: !!l.moving, shi: true, ying: false });
    res.picked = [s, res.picked[0]]; res.pickedBy = 'all';
    return r;
  })();
  // 每個有標記的案例共通：圖例條數與沒有用神時相同；世爻那一項不變；應爻沒被標就不畫號碼；你問的事用應爻的號碼
  const ysShape = (r, tag) => {
    const base = sh.diagramOf(noYs(r)), g = sh.diagramOf(r), s = posOf(r, 'shi'), y = posOf(r, 'ying');
    const ps = r.yongshen.result.picked.filter(p => p !== s).sort((a, b) => a - b);
    T.eq(g.legend.length, base.legend.length, tag + ' 圖例條數不變');
    T.deepEq(g.legend.map(x => x.n), base.legend.map(x => x.n), tag + ' 號碼不變');
    T.deepEq(g.legend[0], base.legend[0], tag + ' 世爻那一項不變');
    T.deepEq(g.legend.slice(2), base.legend.slice(2), tag + ' 動爻、之卦不變');
    T.deepEq(g.lineMarks.filter(m => m.side === 'right'), base.lineMarks.filter(m => m.side === 'right'), tag + ' 動爻號碼不變');
    T.deepEq(g.hexMarks, base.hexMarks); T.deepEq(g.hexes, base.hexes); T.deepEq(g.covers, base.covers);
    T.deepEq(g.lineMarks.filter(m => m.side === 'left'), [{ n: 1, hex: 0, line: s, side: 'left' }].concat(ps.map(p => ({ n: 2, hex: 0, line: p, side: 'left' }))), tag + ' 左側號碼');
    T.ok(ps.indexOf(y) >= 0 || !g.lineMarks.some(m => m.side === 'left' && m.line === y), tag + ' 應爻沒被標就沒有號碼');
    const rel = candOf(r, ps[0]).relative, pn = p => (p === y ? YD.yingPos(D.posName[p - 1]) : D.posName[p - 1]);
    const head = ps.length === 1 ? YD.head(subjOf(r), pn(ps[0]), rel) : YD.headMulti(subjOf(r), ps.map(pn), rel);
    const headShort = ps.length === 1 ? YD.head(GG.YONGSHEN.text.subjectFallback, pn(ps[0]), rel) : YD.headMulti(GG.YONGSHEN.text.subjectFallback, ps.map(pn), rel);
    T.deepEq(g.legend[1], { n: 2, head, text: '', headShort }, tag + ' 你問的事那一項（只有標題；圖卡排不下時的短標題）');
    const all = g.legend.map(x => x.head + x.text + (x.headShort || '')).join('');
    T.ok(all.indexOf('用神') < 0 && all.indexOf('伏神') < 0, tag + ' 圖例不出現專有名詞');
    return g;
  };

  await T.check('圖說・六爻用神：一爻 → 取代應爻那一項（號碼 2），世、動爻、之卦不變', () => {
    const r = ysOne, g = ysShape(r, '一爻');
    T.ok(g.legend[1].head.indexOf(D.ying) < 0, '不是應爻就不寫應爻');
    // 起卦後補標的同樣標出；兩者都有時以起卦前的為準
    const b = noYs(r); b.yongshenBackfill = clone(r.yongshen);
    T.deepEq(sh.diagramOf(b), g, '補標也標');
    const both = clone(r); both.yongshenBackfill = clone(r.yongshen); both.yongshen.result.found = 'hidden';
    T.deepEq(sh.diagramOf(both), sh.diagramOf(noYs(r)), 'yongshen 優先於 yongshenBackfill');
    // 快照沒存結果：有排盤就當場算
    const lazy = clone(r); lazy.yongshen.result = null;
    T.deepEq(sh.diagramOf(lazy), g, 'result null 當場算');
    // 規則已改版：稱呼改用 subjectFallback
    const p = r.yongshen.result.picked[0], gone = clone(r); gone.yongshen.result.ruleId = 'YS-OLD-GONE';
    T.eq(sh.diagramOf(gone).legend[1].head, YD.head(GG.YONGSHEN.text.subjectFallback, D.posName[p - 1], candOf(r, p).relative));
    const mid = sh.diagramOf(r).legend[1].head;
    T.ok(mid.indexOf('用神') < 0 && mid.indexOf('伏神') < 0, '不出現專有名詞');
  });

  await T.check('圖說・六爻用神：兩爻 → 共用一個號碼、標題列出兩個爻位', () => {
    const r = ysTwo, g = ysShape(r, '兩爻');
    T.eq(g.lineMarks.filter(m => m.n === 2).length, 2);
    const rev = clone(r); rev.yongshen.result.picked = r.yongshen.result.picked.slice().sort((a, b) => b - a);
    T.deepEq(sh.diagramOf(rev), g, 'picked 順序不影響');
    const mixed = clone(r); mixed.yongshen.result.candidates[1].relative = '兄弟' === mixed.yongshen.result.candidates[0].relative ? '父母' : '兄弟';
    T.deepEq(sh.diagramOf(mixed), sh.diagramOf(noYs(r)), '兩爻六親不同（快照對不上）照舊');
  });

  await T.check('圖說・六爻用神：就是應爻 → 同一個號碼，說明寫出也是應爻', () => {
    const g = ysShape(ysYing, '應爻');
    T.ok(g.legend[1].head.indexOf(D.ying) >= 0, '仍看得出是應爻');
  });

  await T.check('圖說・六爻用神：六爻全動 → 你問的事在左、六個動爻號碼照舊在右', () => {
    const g = ysShape(ysAll, '六爻全動');
    T.eq(g.lineMarks.filter(m => m.side === 'right').length, 6);
  });

  await T.check('圖說・六爻用神：世爻與另一爻一起被標 → 只標另一爻；只標到世爻 → 與現在完全相同', () => {
    const g = ysShape(ysShiPlus, '世爻加一爻');
    T.eq(g.lineMarks.filter(m => m.n === 2).length, 1);
    T.deepEq(sh.diagramOf(ysShi), sh.diagramOf(noYs(ysShi)), '只有世爻');
  });

  await T.check('圖說・六爻用神：沒有結果、found 為 changed／hidden／none、就是世爻、沒有納甲 → 與現在完全相同', () => {
    const r = ysOne, base = sh.diagramOf(noYs(r));
    ['changed', 'hidden', 'none'].forEach(f => {
      const x = clone(r); x.yongshen.result.found = f;
      T.deepEq(sh.diagramOf(x), base, 'found ' + f);
      const xb = noYs(r); xb.yongshenBackfill = clone(x.yongshen);
      T.deepEq(sh.diagramOf(xb), base, '補標 found ' + f);
    });
    const shiOnly = clone(r); shiOnly.yongshen.result.picked = [posOf(r, 'shi')];
    T.deepEq(sh.diagramOf(shiOnly), base, '就是世爻不加');
    const nz = clone(r); delete nz.najia;
    const nz0 = noYs(r); delete nz0.najia;
    T.deepEq(sh.diagramOf(nz), sh.diagramOf(nz0), '沒有納甲不加');
  });

  await T.check('圖說・六爻用神：快照壞掉或被改過 → 不丟例外，圖說與現在相同', () => {
    const r = ysOne, base = sh.diagramOf(noYs(r)), p = r.yongshen.result.picked[0];
    const bad = {
      '爻位超出範圍': x => { x.yongshen.result.picked = [9]; },
      'picked 有 null': x => { x.yongshen.result.picked = [null]; },
      'picked 不是陣列': x => { x.yongshen.result.picked = 'x'; },
      'picked 空': x => { x.yongshen.result.picked = []; },
      'picked 一好一壞': x => { x.yongshen.result.picked = [p, 0]; },
      'candidates 只有 null': x => { x.yongshen.result.candidates = [null]; },
      'candidates 不是陣列': x => { x.yongshen.result.candidates = 7; },
      'candidate 沒有六親': x => { x.yongshen.result.candidates = [{ where: 'primary', position: p }]; },
      'candidate 在伏神': x => { x.yongshen.result.candidates.forEach(c => { c.where = 'hidden'; }); },
      'yongshen 是數字': x => { x.yongshen = 5; },
      '快照的六親與排盤對不上': x => { const c = x.yongshen.result.candidates.find(q => q.position === p); c.relative = c.relative === '兄弟' ? '父母' : '兄弟'; },
      '排盤那一爻的六親與快照對不上': x => { const l = x.najia.lines[p - 1]; l.relative = l.relative === '兄弟' ? '父母' : '兄弟'; },
      '選擇被改壞': x => { x.yongshen = { at: NOW, choice: { who: 'other', topic: 'nonexistent' }, result: null }; },
      '排盤會讓取爻丟錯': x => { x.yongshen.result = null; x.najia.lines.forEach(l => { l.element = '鐵' + l.position; }); }
    };
    Object.keys(bad).forEach(k => {
      const x = clone(r); bad[k](x);
      const want = sh.diagramOf(noYs(x));
      T.ok(want, k + '：前提，沒有用神時有圖說');
      let g = null, threw = false;
      try { g = sh.diagramOf(x); } catch (e) { threw = true; }
      T.ok(!threw, k + '：不丟例外');
      T.deepEq(g, want, k + '：與沒有用神時相同');
    });
    T.deepEq(sh.diagramOf(noYs(r)), base);
  });

  await T.check('圖說：擲筊、求籤為 null；壞資料回 null 不丟例外', () => {
    T.eq(sh.cardData(jb()).diagram, null);
    T.eq(sh.cardData(qian({ mode: 'temple', tradition: 'guandi100', slipId: 99, matches: true })).diagram, null);
    const a = meihua(); a.meihua.moving = 9; T.eq(sh.diagramOf(a), null, 'moving 超出範圍');
    const b = meihua(); delete b.meihua.tiPosition; T.eq(sh.diagramOf(b), null, 'tiPosition 缺');
    const c = meihua(); c.meihua.relation = '不明'; T.eq(sh.diagramOf(c), null, 'relation 不明');
    const d = meihua(); delete d.meihua; T.eq(sh.diagramOf(d), null, '沒有 meihua');
    const e = liuyao([9, 7, 7, 8, 8, 8]); e.movingLines = '1'; T.eq(sh.diagramOf(e), null, 'movingLines 型別不對');
    const f = liuyao([9, 7, 7, 8, 8, 8]); f.lines = [9, 7]; T.eq(sh.diagramOf(f), null, 'lines 不足');
    T.eq(sh.diagramOf(null), null);
    T.ok(sh.cardData(meihua()).diagram && sh.cardData(liuyao([9, 7, 7, 8, 8, 8])).diagram, '梅花、六爻 cardData 帶圖說');
  });

  await T.check('圖說：合參方法圖卡帶 diagram，總覽不帶', () => {
    const a = jb(), b = meihua(), c = liuyao([9, 7, 7, 8, 8, 8]);
    const s = { question: Q, createdAt: NOW, synthesis: [{ at: NOW, text: SYN7 }] };
    const cards = sh.sessionCards(s, [a, b, c]);
    T.eq(cards[0].diagram, undefined);
    T.eq(cards[1].diagram, null);
    T.deepEq(cards[2].diagram, sh.diagramOf(b));
    T.deepEq(cards[3].diagram, sh.diagramOf(c));
    T.eq(cards[2].diagram.kind, 'meihua'); T.eq(cards[3].diagram.kind, 'liuyao');
  });

  await T.check('頁尾標語與網址；檔名 guanguan-YYYYMMDD-HHmm.png', () => {
    const d = sh.cardData(jb());
    T.eq(d.footer.motto, GG.ENTRY_TEXT.motto); T.eq(d.footer.url, S.url);
    T.ok(/^guanguan-\d{8}-\d{4}\.png$/.test(sh.fileName(NOW)));
    T.ok(/^guanguan-\d{8}-\d{4}\.png$/.test(sh.fileName('壞掉的時間')));
  });

  // 圖說的版面幾何（GG.shareUI.diagramLayout）：用真的 canvas measureText 量字。
  const UI = GG.shareUI;
  const mctx = document.createElement('canvas').getContext('2d');
  const meas = (s, f) => { mctx.font = f; return mctx.measureText(s).width; };
  const boxOf = p => {
    if (p.t === 'bar') return [p.x, p.y, p.x + p.w, p.y + p.h];
    if (p.t === 'circle') return [p.cx - p.r, p.cy - p.r, p.cx + p.r, p.cy + p.r];
    if (p.t === 'line') { const k = p.head ? 7 : 1; return [Math.min(p.x1, p.x2) - k, Math.min(p.y1, p.y2) - k, Math.max(p.x1, p.x2) + k, Math.max(p.y1, p.y2) + k]; }
    if (p.t === 'path') { const xs = p.pts.map(q => q[0]), ys = p.pts.map(q => q[1]); return [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1]; }
    const w = meas(p.text, p.font), x0 = p.align === 'center' ? p.x - w / 2 : p.align === 'right' ? p.x - w : p.x;
    return [x0, p.y, x0 + w, p.y + p.size];
  };
  // size：'large'（直排）、'normal'、'small'。高度上限：大版 520（六爻全動 600）、一般 340、縮小 260。
  const NAME = { large: '（大版）', normal: '（一般）', small: '（縮小）' };
  const geom = (g, size, tag) => {
    const L = UI.diagramLayout(meas, g, 888, size), P = L.prims, e = 0.5;
    const at = tag + NAME[size], large = size === 'large';
    const allMoving = g.lineMarks.filter(m => m.side === 'right').length === 6;
    T.ok(L.h <= (large ? (allMoving ? 600 : 520) : size === 'small' ? 260 : 340), at + ' 高度 ' + L.h);
    P.forEach(p => {
      const b = boxOf(p);
      T.ok(b[0] >= -e && b[2] <= 888 + e && b[1] >= -e && b[3] <= L.h + e, at + ' 圖元出界 ' + p.t + ' ' + (p.text || p.n || '') + ' ' + b.map(Math.round).join(','));
      if (p.t === 'text') T.ok(p.size >= 24, at + ' 字級 ' + p.size + ' ' + p.text);
      if (p.t === 'circle') T.ok(p.size >= 22, at + ' 號碼字級');
      if (large && p.t === 'text' && p.part === 'legend') T.ok(p.size >= (p.weight === 500 ? 30 : 28), at + ' 大版圖例字級 ' + p.size + ' ' + p.text);
    });
    const cs = P.filter(p => p.t === 'circle'), bars = P.filter(p => p.t === 'bar');
    cs.forEach((a, i) => cs.slice(i + 1).forEach(b => T.ok(Math.hypot(a.cx - b.cx, a.cy - b.cy) >= a.r + b.r - e, at + ' 圓圈重疊 ' + a.n + '/' + b.n)));
    cs.forEach(c => bars.forEach(b => {
      const dx = Math.max(b.x - c.cx, 0, c.cx - (b.x + b.w)), dy = Math.max(b.y - c.cy, 0, c.cy - (b.y + b.h));
      T.ok(Math.hypot(dx, dy) >= c.r - e, at + ' 圓圈 ' + c.n + ' 壓到爻');
    }));
    // 橫排：圖例最左 x > 卦畫最右 x；大版（直排）：圖例最上緣 y > 卦畫最下緣 y。
    const k = large ? 1 : 0;
    const hexMax = Math.max(...P.filter(p => p.part === 'hex').map(p => boxOf(p)[2 + k]));
    const legMin = Math.min(...P.filter(p => p.part === 'legend').map(p => boxOf(p)[k]));
    T.ok(legMin > hexMax, at + ' 圖例與卦畫重疊 ' + legMin + ' ≤ ' + hexMax);
    const joined = P.filter(p => p.t === 'text' && p.part === 'legend').map(p => p.text).join('');
    // 你問的事那一條：完整標題兩行排不下時改用 headShort（稱呼換成「你問的事」），兩者之一完整出現
    g.legend.forEach(it => { T.ok(joined.indexOf(it.head) >= 0 || (!!it.headShort && joined.indexOf(it.headShort) >= 0), at + ' 缺圖例標題 ' + it.head); T.ok(joined.indexOf(it.text) >= 0, at + ' 缺圖例說明 ' + it.text); });
    const ns = cs.map(c => c.n);
    g.legend.forEach(it => T.ok(ns.filter(n => n === it.n).length >= 2, at + ' 號碼 ' + it.n + ' 圖上與圖例都要有'));
    const caps = P.filter(p => p.t === 'text' && p.part === 'hex').map(p => p.text);
    g.hexes.forEach(h => T.ok(caps.indexOf(h.cap) >= 0, at + ' 缺卦名 ' + h.cap));
    if (g.arrow) T.ok(caps.indexOf(g.arrow.label) >= 0, at + ' 缺箭頭標籤');
    if (large) {
      const hx = P.filter(p => p.part === 'hex').map(boxOf);
      const l = Math.min(...hx.map(b => b[0])), r = Math.max(...hx.map(b => b[2]));
      T.ok(Math.abs((888 - r) - l) <= 60, at + ' 大版卦畫大致水平置中 ' + Math.round(l) + '/' + Math.round(888 - r));
    }
    return L;
  };
  const allSizes = (g, tag) => ['large', 'normal', 'small'].forEach(s => geom(g, s, tag));

  await T.check('圖說版面・梅花：體在上卦、體在下卦、比和，大版、一般與縮小都不出界不重疊', () => {
    ['upper', 'lower'].forEach(pos => allSizes(sh.diagramOf(meihuaAt(pos)), '梅花體在' + pos));
    const r = clone(meihuaAt('upper')); r.meihua.relation = 'bi-he';
    const g = sh.diagramOf(r);
    allSizes(g, '梅花比和');
    const L = UI.diagramLayout(meas, g, 888, 'normal');
    T.ok(!L.prims.some(p => p.t === 'line' && p.head && p.tone === 'accent'), '比和不畫生克箭頭');
    const L2 = UI.diagramLayout(meas, sh.diagramOf(meihuaAt('upper')), 888, 'normal');
    T.eq(L2.prims.filter(p => p.t === 'path').length, 2, '兩個方括號');
    T.ok(L2.prims.some(p => p.t === 'line' && p.head && p.tone === 'soft'), '本卦→變卦箭頭用 soft');
  });

  await T.check('圖說版面・六爻：世應＋動爻、六爻全動、世爻即動爻、單一卦、沒有納甲', () => {
    allSizes(sh.diagramOf(liuyao([9, 7, 7, 8, 6, 8])), '世應＋兩動爻');
    const all = sh.diagramOf(liuyao([9, 6, 9, 6, 9, 6]));
    T.eq(all.lineMarks.filter(m => m.side === 'right').length, 6);
    allSizes(all, '六爻全動');
    let hit = null;
    for (const ls of T.allLineSets()) {
      if (ls.filter(v => v === 6 || v === 9).length !== 2) continue;
      const r = liuyao(ls);
      const s = r.najia && r.najia.lines.find(x => x.shi);
      if (s && r.movingLines.indexOf(s.position) >= 0) { hit = r; break; }
    }
    T.ok(hit, '找得到世爻是動爻的例子');
    allSizes(sh.diagramOf(hit), '世爻即動爻');
    const single = sh.diagramOf(liuyao([7, 7, 7, 8, 8, 8]));
    T.eq(single.hexes.length, 1);
    ['large', 'normal', 'small'].forEach(z => {
      const Ls = geom(single, z, '單一卦');
      T.ok(!Ls.prims.some(p => p.t === 'line' && p.head), '單一卦不畫本卦→之卦箭頭' + NAME[z]);
    });
    const nz = liuyao([9, 7, 7, 8, 8, 8]); delete nz.najia;
    allSizes(sh.diagramOf(nz), '沒有納甲');
  });

  await T.check('圖說版面・六爻用神：每一種稱呼（最長的那幾個）在全動、兩爻、應爻的情況下三種尺寸都放得下', () => {
    const allTwo = findYs('all', (x, s) => x.pickedBy === 'all' && x.picked.filter(p => p !== s).length >= 2, '全動兩爻');
    const allYing = findYs('all', (x, s, y) => x.picked.length === 1 && x.picked[0] === y, '全動應爻');
    // 全動、兩爻且其中一爻是應爻：手寫快照（取爻規則在全動時兩現就全部標出）
    const allTwoYing = clone(allTwo), y = posOf(allTwoYing, 'ying'), res = allTwoYing.yongshen.result;
    if (res.picked.indexOf(y) < 0) {
      const l = allTwoYing.najia.lines[y - 1];
      res.candidates.push({ where: 'primary', position: y, relative: res.candidates[0].relative, stem: l.stem, branch: l.branch, element: l.element, moving: true, shi: false, ying: true });
      res.picked = [res.picked.filter(p => p !== posOf(allTwoYing, 'shi'))[0], y];
    }
    const ids = [...new Set(GG.YONGSHEN.rules.map(r => r.id))];
    const cases = { 一爻: ysOne, 兩爻: ysTwo, 應爻: ysYing, 全動: ysAll, 全動兩爻: allTwo, 全動應爻: allYing, 全動兩爻含應爻: allTwoYing };
    Object.keys(cases).forEach(k => ids.forEach(id => {
      const r = clone(cases[k]); r.yongshen.result.ruleId = id;
      allSizes(sh.diagramOf(r), k + '・' + GG.yongshen.ruleOf(id).subject);
    }));
  });

  // 終審項：圖卡不印問題時，圖說也不能說出問的是哪一類（「你問的收入」「你的伴侶」…），標題一律改用「你問的事」。
  await T.check('圖卡隱藏問題：圖說標題改用「你問的事」、不含任何規則稱呼，三種尺寸都放得下；顯示問題時用完整標題；合參方法圖卡同樣', () => {
    const subjects = [...new Set(GG.YONGSHEN.rules.map(r => r.subject))];
    const ids = [...new Set(GG.YONGSHEN.rules.map(r => r.id))];
    const noSubject = (g, tag) => g.legend.forEach(it => {
      T.ok(!('headShort' in it), tag + ' 隱藏問題時不再帶 headShort');
      subjects.forEach(s => T.ok(it.head.indexOf(s) < 0, tag + ' 圖例標題透露了「' + s + '」：' + it.head));
    });
    const cases = { 一爻: ysOne, 兩爻: ysTwo, 應爻: ysYing, 全動: ysAll };
    Object.keys(cases).forEach(k => ids.forEach(id => {
      const r = clone(cases[k]); r.yongshen.result.ruleId = id;
      const tag = k + '・' + id, full = sh.diagramOf(r);
      const hid = sh.cardData(r).diagram, shown = sh.cardData(r, { showQuestion: true }).diagram;
      T.deepEq(shown, full, tag + ' 顯示問題時圖說與判讀頁相同（完整標題）');
      T.eq(hid.legend[1].head, full.legend[1].headShort, tag + ' 隱藏問題時用短標題');
      noSubject(hid, tag);
      allSizes(hid, tag + '（隱藏問題）');
    }));
    const s = { question: Q, createdAt: NOW, synthesis: [] };
    const hidCards = sh.sessionCards(s, [ysOne, ysTwo]), shownCards = sh.sessionCards(s, [ysOne, ysTwo], { showQuestion: true });
    hidCards.slice(1).forEach((d, i) => noSubject(d.diagram, '合參方法圖卡 ' + (i + 1)));
    T.eq(shownCards[1].diagram.legend[1].head, sh.diagramOf(ysOne).legend[1].head, '合參顯示問題時用完整標題');
  });

  await T.check('圖說版面・六爻用神：一爻、兩爻、就是應爻、六爻全動、世爻加一爻、與世爻相鄰，三種尺寸都不出界不重疊', () => {
    allSizes(sh.diagramOf(ysShiPlus), '世爻加一爻');
    allSizes(sh.diagramOf(ysOne), '用神一個');
    allSizes(sh.diagramOf(ysTwo), '用神兩個');
    allSizes(sh.diagramOf(ysYing), '用神即應爻');
    const all = sh.diagramOf(ysAll);
    T.eq(all.lineMarks.filter(m => m.side === 'right').length, 6);
    allSizes(all, '六爻全動加用神');
    allSizes(sh.diagramOf(ysNext), '你問的事與世爻相鄰');
    const nx = findYs(2, nextToShi, '相鄰加動爻');
    allSizes(sh.diagramOf(nx), '你問的事與世爻相鄰加動爻');
    // 相鄰時左側號碼分兩欄；不相鄰（含今天所有沒有用神的圖說）世應同一欄
    ['large', 'normal', 'small'].forEach(z => {
      const cx = g => [...new Set(UI.diagramLayout(meas, g, 888, z).prims.filter(p => p.t === 'circle' && p.part === 'hex' && p.n <= 2).map(c => c.cx))].length;
      T.eq(cx(sh.diagramOf(ysNext)), 2, '相鄰分兩欄' + NAME[z]);
      T.eq(cx(sh.diagramOf(liuyao([9, 7, 7, 8, 6, 8]))), 1, '世應同一欄' + NAME[z]);
    });
  });

  // 全卦掃描（審查項）：圖例換行規則（legWrap）會影響每一張圖說，抽樣不夠，4096 組爻全部排一次。
  // 一張圖說三種尺寸跑 geom（高度上限、不出界、不重疊、圖例齊全），另外查圖例每一行的行首不是避頭標點。
  // 失敗先收集再一起報，免得只看到第一個。
  const NO_START = UI.NO_START;
  const SHORT = { large: [], normal: [], small: [] };
  const sweep = (g, tag, bad) => ['large', 'normal', 'small'].forEach(s => {
    try {
      const L = geom(g, s, tag);
      const joined = L.prims.filter(p => p.t === 'text' && p.part === 'legend').map(p => p.text).join('');
      if (g.legend.some(it => it.headShort && joined.indexOf(it.head) < 0)) SHORT[s].push(tag);
      L.prims.forEach(p => {
        if (p.t === 'text' && p.part === 'legend' && NO_START.indexOf(Array.from(p.text)[0]) >= 0) throw new Error(tag + NAME[s] + ' 圖例行首是標點 ' + p.text);
      });
    } catch (e) { bad.push(e.message); }
  });
  const report = bad => T.ok(!bad.length, bad.length + ' 個失敗：' + bad.slice(0, 12).join('；'));

  await T.check('圖說版面・六爻全卦掃描：4096 組爻（沒有你問的事）三種尺寸都放得下、行首不放標點', () => {
    const bad = [];
    let n = 0;
    for (const ls of T.allLineSets()) {
      const g = sh.diagramOf(liuyao(ls));
      T.ok(g, ls.join('') + ' 有圖說');
      n += 1;
      sweep(g, ls.join(''), bad);
    }
    T.eq(n, 4096);
    report(bad);
  });

  await T.check('圖說版面・六爻全卦掃描加你問的事：每組爻輪流配一種稱呼，六爻全動的配全部稱呼，三種尺寸都放得下', () => {
    const ids = [...new Set(GG.YONGSHEN.rules.map(r => r.id))];
    const bad = [];
    let n = 0;
    T.allLineSets().forEach((ls, i) => {
      const r = liuyao(ls);
      const all = ls.every(v => v === 6 || v === 9);
      // 第 i 組爻從第 i 種選擇開始找第一個取得到本卦爻（不是只有世爻）的選擇
      let res = null;
      for (let k = 0; k < CHOICES.length && !res; k++) {
        const x = GG.yongshen.resolve(r.najia, CHOICES[(i + k) % CHOICES.length]);
        if (x && x.found === 'primary' && x.picked.some(p => p !== posOf(r, 'shi'))) res = x;
      }
      if (!res) return;
      (all ? ids : [ids[i % ids.length]]).forEach(id => {
        const x = clone(r);
        x.yongshen = { at: NOW, choice: CHOICES[0], result: Object.assign(clone(res), { ruleId: id }) };
        const g = sh.diagramOf(x);
        if (!g || !g.legend.some(it => it.text === '')) { bad.push(ls.join('') + ' 沒標出你問的事'); return; }
        n += 1;
        sweep(g, ls.join('') + '・' + GG.yongshen.ruleOf(id).subject, bad);
      });
    });
    T.ok(n > 3000, '掃到的張數 ' + n);
    report(bad);
    // 短標題只在排不下時用：大版圖例佔滿寬度，一定用完整標題；橫排的少數情況（多個動爻、稱呼長、兩爻含應爻）才用
    T.eq(SHORT.large.length, 0, '大版不用短標題 ' + SHORT.large.slice(0, 5).join('；'));
    T.ok(SHORT.normal.length > 0, '一般尺寸有用到短標題的例子（掃描有涵蓋到）');
  });

  await T.check('圖說接進圖卡：單張用大版、有 AI 仍畫圖說、合參方法圖卡退到橫排、沒有圖說的圖卡照舊', () => {
    const cv = document.createElement('canvas');
    T.eq(UI.draw(cv, sh.cardData(meihua()), null).hexes, 'large', '沒有 AI 的梅花單張用大版');
    T.eq(UI.draw(cv, sh.cardData(liuyao([9, 7, 7, 8, 6, 8])), null).hexes, 'large', '沒有 AI 的六爻單張用大版');
    T.ok(UI.draw(cv, sh.cardData(liuyao([9, 6, 9, 6, 9, 6])), null).hexes, '六爻全動也畫得出圖說');
    const key = '這件事可以先談，但條件要先說清楚；對方還在觀望，你也不必急著答應，等底線與範圍都談定了，再決定要不要往下走，比較穩當。';
    T.ok(key.length >= 55, '定錨約六十字');
    [meihua(), liuyao([9, 7, 7, 8, 6, 8])].forEach(r => {
      r.aiReadings = [{ at: NOW, text: '【一句定錨】\n' + key + '\n\n【當下處境】\n雙方都在觀望。' }];
      const d = sh.cardData(r);
      T.eq(d.aiKey, key);
      const l = UI.draw(cv, d, null);
      T.ok(l.hexes === 'large' || l.hexes === true, d.kind + ' 有 AI 定錨仍畫圖說，實際 ' + l.hexes);
    });
    const s = { question: Q, createdAt: NOW, synthesis: [{ at: NOW, text: SYN7 }] };
    const cards = sh.sessionCards(s, [jb(), meihua(), liuyao([9, 7, 7, 8, 8, 8])]);
    const long = '這一卦說的是事情正在起變化，你手上的條件還不夠清楚，對方也還在看。先把要談的範圍與底線寫下來，再決定要不要往下走；急著答應反而容易吃虧，慢一點問清楚，比較穩當，也比較不會後悔。等條件談定了，再看自己是不是真的想做。';
    T.ok(long.length >= 90, '段落約百字');
    [cards[2], cards[3]].forEach(d => {
      d.aiText = long;
      T.ok(d.diagram, d.kind + ' 有圖說');
      const l = UI.draw(cv, d, null);
      T.ok(l.hexes === true || l.hexes === 'small', d.kind + ' 合參方法圖卡畫出圖說，實際 ' + l.hexes);
    });
    // 沒有圖說的圖卡：'large' 當成一般卦畫（與 true 同一個版面）。
    const none = sh.cardData(liuyao([9, 7, 7, 8, 8, 8])); none.diagram = null;
    T.ok(UI.draw(cv, none, null).hexes, '沒有圖說時照舊畫卦畫');
    [sh.cardData(jb()), sh.cardData(qian({ mode: 'temple', tradition: 'guandi100', slipId: 99, matches: true }))].forEach(d => {
      T.eq(d.diagram, null);
      const l = UI.draw(cv, d, null);
      T.ok(l && l.hexes, d.kind + ' 圖卡畫得出來');
    });
  });

  await T.check('判讀頁圖說 GG.diagramUI.html：null／壞資料回空字串、正常圖說輸出區塊與跳脫的圖例', () => {
    const H = GG.diagramUI.html;
    T.eq(H(null), '');
    let out;
    try { out = H({}); } catch (e) { out = 'threw ' + e; }
    T.eq(out, '', '壞資料回空字串');
    try { out = H({ hexes: [{ lines: 'x' }], legend: [] }); } catch (e) { out = 'threw ' + e; }
    T.eq(typeof out, 'string', '型別不對也不丟例外');
    const g = clone(sh.diagramOf(meihua()));
    const ok = H(g);
    T.ok(ok.indexOf('id="diagram"') >= 0 && /<svg class="diagram-fig"[^>]*role="img"/.test(ok) && /<rect /.test(ok), '正常圖說輸出區塊與 SVG');
    T.ok(ok.indexOf(D.title) >= 0, '標題取 DIAGRAM_TEXT.title');
    T.ok(!/style=/.test(ok), '不用 inline style');
    T.eq((ok.match(/<li>/g) || []).length, g.legend.length, '圖例條數');
    g.legend[0].head = '<b>粗</b>';
    const bad = H(g);
    T.ok(bad.indexOf('&lt;b&gt;粗&lt;/b&gt;') >= 0 && bad.indexOf('<b>') < 0, '圖例文字要跳脫');
    T.eq(H(sh.diagramOf(jb())), '', '擲筊沒有圖說');
    // 你問的事那一條只有標題：不輸出空的說明 span
    const yg = sh.diagramOf(ysOne), yh = H(yg);
    T.ok(yg.legend.some(it => it.text === ''), '前提：有只有標題的一條');
    T.ok(yh.indexOf('<span class="diagram-text"></span>') < 0, '沒有空的說明 span');
    T.eq((yh.match(/class="diagram-text"/g) || []).length, yg.legend.filter(it => it.text).length, '有說明的才輸出說明 span');
  });
});
