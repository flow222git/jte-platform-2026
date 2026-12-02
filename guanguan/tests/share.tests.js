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

  await T.check('頁尾標語與網址；檔名 guanguan-YYYYMMDD-HHmm.png', () => {
    const d = sh.cardData(jb());
    T.eq(d.footer.motto, GG.ENTRY_TEXT.motto); T.eq(d.footer.url, S.url);
    T.ok(/^guanguan-\d{8}-\d{4}\.png$/.test(sh.fileName(NOW)));
    T.ok(/^guanguan-\d{8}-\d{4}\.png$/.test(sh.fileName('壞掉的時間')));
  });
});
