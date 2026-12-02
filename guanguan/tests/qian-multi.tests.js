// 3d 多籤系核心與紀錄：籤系清單、依籤系查籤、抽籤號、快照、求籤流程；createQian 的關帝一百籤與籤紙 paper；舊 60jiazi 紀錄照常
T.suite('qianMulti', async () => {
  const NOW = '2026-12-02T03:05:00.000Z';
  const fixed = bytes => n => Uint8Array.from(bytes.slice(0, n));
  const seq = arr => { let i = 0; return n => Uint8Array.from({ length: n }, () => arr[i++]); };
  const fr = GG.jiaobei.fromResult;
  const clone = x => JSON.parse(JSON.stringify(x));
  const G_KEYS = ['palace', 'title', 'lines', 'grades', 'allusions', 'status', 'checkedAgainst'];
  const J_KEYS = ['ganzhi', 'lines', 'wuxingNote', 'allusions', 'status', 'checkedAgainst'];

  await T.check('traditions：兩套籤系、順序 60jiazi、guandi100，回傳拷貝', () => {
    const want = [
      { id: '60jiazi', versionId: 'std-60', name: '六十甲子籤', count: 60 },
      { id: 'guandi100', versionId: 'std-100', name: '關帝一百籤', count: 100 }
    ];
    T.deepEq(GG.qian.traditions(), want);
    const a = GG.qian.traditions(); a[0].count = 1; a.pop();
    T.deepEq(GG.qian.traditions(), want, '改回傳值不影響');
  });

  await T.check('find：關帝一百籤依版本與籤號查；查不到回 null', () => {
    const s1 = GG.qian.find('guandi100', 'std-100', 1);
    T.eq(s1.palace, '甲甲'); T.eq(s1.title, '漢高祖入關');
    T.eq(GG.qian.find('guandi100', 'std-100', 100).palace, '癸癸');
    T.eq(GG.qian.find('guandi100', 'std-100', 0), null);
    T.eq(GG.qian.find('guandi100', 'std-100', 101), null);
    T.eq(GG.qian.find('guandi100', 'std-60', 1), null);
    T.eq(GG.qian.find('60jiazi', 'std-100', 1), null);
  });

  await T.check('drawNumber(traditionId, rand)：關帝 0–199 取 (b mod 100)+1，200–255 重取；六十甲子照舊；未知或沒帶籤系丟錯', () => {
    T.eq(GG.qian.drawNumber('guandi100', fixed([0])), 1);
    T.eq(GG.qian.drawNumber('guandi100', fixed([99])), 100);
    T.eq(GG.qian.drawNumber('guandi100', fixed([100])), 1);
    T.eq(GG.qian.drawNumber('guandi100', fixed([199])), 100);
    T.eq(GG.qian.drawNumber('guandi100', seq([200, 255, 7])), 8);
    T.eq(GG.qian.drawNumber('60jiazi', fixed([59])), 60);
    T.eq(GG.qian.drawNumber('60jiazi', seq([240, 61])), 2);
    T.throws(() => GG.qian.drawNumber('guanyin100', fixed([0])), '未知籤系');
    T.throws(() => GG.qian.drawNumber(null, fixed([0])), 'null 籤系');
    // 3d Task 7：無籤系的舊呼叫法已移除（drawNumber(rand)、drawNumber()）
    T.throws(() => GG.qian.drawNumber(fixed([0])), '沒帶籤系（舊寫法 drawNumber(rand)）');
    T.throws(() => GG.qian.drawNumber(), '沒帶籤系');
    ['COUNT', 'TRADITION', 'VERSION'].forEach(k => T.ok(!(k in GG.qian), '相容常數 GG.qian.' + k + ' 已移除'));
  });

  await T.check('drawNumber 關帝預設用 crypto，10 萬次：每號 1000±150，範圍 1–100', () => {
    const cnt = new Array(101).fill(0);
    for (let i = 0; i < 100000; i++) {
      const n = GG.qian.drawNumber('guandi100');
      T.ok(Number.isInteger(n) && n >= 1 && n <= 100, '範圍外 ' + n);
      cnt[n]++;
    }
    for (let n = 1; n <= 100; n++) T.ok(Math.abs(cnt[n] - 1000) <= 150, '第 ' + n + ' 號 ' + cnt[n] + ' 次');
  });

  await T.check('snapshot(traditionId, versionId, slipId)：關帝七個欄位、深拷貝、不帶 variants；六十甲子六個欄位；查不到或舊寫法 snapshot(slip) 回 null', () => {
    GG.QIAN.traditions[1].versions[0].slips.forEach(s => {
      const p = GG.qian.snapshot('guandi100', 'std-100', s.id);
      T.deepEq(Object.keys(p), G_KEYS, '第 ' + s.id + ' 首欄位');
      T.deepEq(p, { palace: s.palace, title: s.title, lines: s.lines, grades: s.grades, allusions: s.allusions, status: s.status, checkedAgainst: s.checkedAgainst });
      T.ok(p.lines !== s.lines && p.grades !== s.grades && p.grades[0] !== s.grades[0] && p.checkedAgainst !== s.checkedAgainst, '第 ' + s.id + ' 首沒有深拷貝');
    });
    T.ok(GG.QIAN.traditions[1].versions[0].slips.some(s => s.variants), '資料檔應有帶 variants 的關帝籤');
    const j = GG.qian.snapshot('60jiazi', 'std-60', 33);
    T.deepEq(Object.keys(j), J_KEYS);
    T.eq(GG.qian.snapshot(GG.qian.find('60jiazi', 'std-60', 33)), null, '舊寫法 snapshot(slip) 已移除');
    T.eq(GG.qian.snapshot('guandi100', 'std-100', 101), null);
    T.eq(GG.qian.snapshot('guandi100', 'std-60', 1), null);
    T.eq(GG.qian.snapshot('nope', 'std-100', 1), null);
  });

  await T.check('process(traditionId)：關帝抽 1–100；六十甲子抽 1–60；未知或沒帶籤系丟錯；物件鍵不變', () => {
    const p = GG.qian.process('guandi100');
    T.deepEq(p.draw(fixed([99]), NOW), { number: 100 });
    p.confirm(fr('sheng'), NOW);
    T.eq(p.revealed, 100);
    T.deepEq(Object.keys(p).sort(), ['confirm', 'draw', 'draws', 'revealed']);
    const d = GG.qian.process('60jiazi');
    T.deepEq(d.draw(fixed([60]), NOW), { number: 1 }, '六十甲子 60 → 1');
    T.throws(() => GG.qian.process(), '沒帶籤系（舊寫法 process()）');
    T.deepEq(GG.qian.process('60jiazi').draw(fixed([59]), NOW), { number: 60 });
    T.throws(() => GG.qian.process('guanyin100'), '未知籤系');
    T.throws(() => GG.qian.process(null), 'null 籤系');
  });

  await T.check('3d Task 7：關帝三來源等第（第 14、46、50 籤）各附出處名，k366 有簡稱；籤紙上限常數由 GG.reading 匯出並與文案一致', () => {
    const Q = GG.QIAN_TEXT;
    T.eq(Q.gradeSource['k366-guandi100'], 'k366');
    const want = { 14: '台灣好廟網：下吉；流年知否：下下；k366：下下', 46: '台灣好廟網：中平；流年知否：中平；k366：中平', 50: '台灣好廟網：上吉；流年知否：上吉；k366：上吉' };
    [14, 46, 50].forEach(n => {
      const g = GG.qian.find('guandi100', 'std-100', n).grades;
      T.eq(g.length, 3, '第 ' + n + ' 籤三個來源');
      T.ok(g.every(x => typeof Q.gradeSource[x.sourceId] === 'string'), '第 ' + n + ' 籤每個來源都有簡稱');
      T.eq(g.map(x => Q.gradeItem(Q.gradeSource[x.sourceId], x.text)).join(Q.gradeSep), want[n]);
    });
    const R = GG.reading;
    T.eq(R.GRADE_MAX, 8); T.eq(R.MATTERS_MAX, 15); T.eq(R.MATTER_LEN, 40);
    T.ok(Q.paperGradeInvalid.indexOf(String(R.GRADE_MAX)) >= 0 && Q.paperGradeField.indexOf(String(R.GRADE_MAX)) >= 0);
    T.ok(Q.paperMattersInvalid.indexOf(String(R.MATTERS_MAX)) >= 0 && Q.paperMattersInvalid.indexOf(String(R.MATTER_LEN)) >= 0);
    T.ok(R.PAPER_CTRL.test('\u202E') && R.PAPER_CTRL.test('\t') && !R.PAPER_CTRL.test('上 上'));
    T.ok(typeof Q.paperGradeBadChar === 'string' && Q.paperGradeBadChar && typeof Q.paperMattersBadChar === 'string' && Q.paperMattersBadChar);
  });

  // ---- createQian ----
  const drawsOf = (trad, bytes) => {
    const p = GG.qian.process(trad);
    bytes.forEach((b, i) => { p.draw(fixed([b]), NOW); p.confirm(fr(i === bytes.length - 1 ? 'sheng' : 'xiao'), NOW); });
    return p.draws;
  };
  const base = q => ({ question: '換工作的事', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', id: 'gg-m', now: NOW, qian: q });
  const make = q => GG.reading.createQian(base(q));
  const temple = over => Object.assign({ mode: 'temple', tradition: 'guandi100', slipId: 88, matches: true, temple: ' 行天宮 ' }, over || {});

  await T.check('createQian 線上關帝：tradition guandi100、std-100、快照依籤系、draws 全存', () => {
    const draws = drawsOf('guandi100', [5, 187]);
    const r = make({ mode: 'online', tradition: 'guandi100', draws });
    T.eq(r.castMethod, 'crypto');
    T.deepEq(Object.keys(r.slip).sort(), ['draws', 'slipId', 'textSnapshot', 'textSource', 'tradition', 'version'].sort());
    T.eq(r.slip.tradition, 'guandi100'); T.eq(r.slip.version, 'std-100'); T.eq(r.slip.slipId, 88); T.eq(r.slip.textSource, 'canonical');
    T.deepEq(r.slip.textSnapshot, GG.qian.snapshot('guandi100', 'std-100', 88));
    T.deepEq(Object.keys(r.slip.textSnapshot), G_KEYS);
    T.deepEq(r.slip.draws, draws);
    const s = GG.qian.find('guandi100', 'std-100', 88); const keep = s.lines[0];
    try { s.lines[0] = '改過'; T.eq(r.slip.textSnapshot.lines[0], keep, '快照與資料檔脫鉤'); } finally { s.lines[0] = keep; }
  });

  await T.check('createQian 線上：tradition 必填（不給丟錯）；籤號超出該籤系、籤系 null 或未知、帶 paper 都丟錯', () => {
    const r = make({ mode: 'online', tradition: '60jiazi', draws: drawsOf('60jiazi', [32]) });
    T.eq(r.slip.tradition, '60jiazi'); T.eq(r.slip.version, 'std-60'); T.eq(r.slip.slipId, 33);
    T.deepEq(Object.keys(r.slip.textSnapshot), J_KEYS);
    T.throws(() => make({ mode: 'online', draws: drawsOf('60jiazi', [32]) }), '不給籤系（舊寫法）');
    const g = drawsOf('guandi100', [99]);
    T.throws(() => make({ mode: 'online', tradition: '60jiazi', draws: g }), '六十甲子籤號 100');
    const g101 = clone(g); g101[0].number = 101;
    T.throws(() => make({ mode: 'online', tradition: 'guandi100', draws: g101 }), '關帝籤號 101');
    T.throws(() => make({ mode: 'online', tradition: null, draws: drawsOf('60jiazi', [0]) }), '線上沒有其他籤系');
    T.throws(() => make({ mode: 'online', tradition: 'guanyin100', draws: drawsOf('60jiazi', [0]) }), '未知籤系');
    T.throws(() => make({ mode: 'online', tradition: 'guandi100', draws: drawsOf('guandi100', [0]), paper: { grade: '上上', matters: [] } }), '線上帶 paper');
    T.throws(() => make({ mode: 'online', tradition: '60jiazi', draws: drawsOf('60jiazi', [0]), paper: { grade: null, matters: [] } }), '線上帶空 paper 也丟錯');
    T.eq(make({ mode: 'online', tradition: '60jiazi', draws: drawsOf('60jiazi', [0]), paper: null }).slip.slipId, 1, 'paper 為 null 視同沒給（同 photo）');
  });

  await T.check('createQian 實體關帝：一致存快照、不一致存自貼原文；籤號 1–100；要表明是否一致', () => {
    const r = make(temple());
    T.eq(r.castMethod, 'manual');
    T.deepEq(r.slip, { tradition: 'guandi100', version: 'std-100', slipId: 88, textSource: 'canonical', textSnapshot: GG.qian.snapshot('guandi100', 'std-100', 88), temple: '行天宮' });
    T.eq(make(temple({ slipId: 100 })).slip.textSnapshot.palace, '癸癸');
    const u = make(temple({ slipId: 61, matches: false, userText: ' 廟裡的詩\n第二句 ' }));
    T.deepEq(u.slip, { tradition: 'guandi100', version: 'std-100', slipId: 61, textSource: 'user', textSnapshot: null, userText: '廟裡的詩\n第二句', temple: '行天宮' });
    [0, 101, 1.5, '1', undefined, null].forEach(v => T.throws(() => make(temple({ slipId: v })), 'slipId ' + v));
    T.throws(() => make(temple({ matches: null })), '要表明是否一致');
    T.throws(() => make(temple({ matches: false, userText: '  ' })), '不一致要貼原文');
    T.throws(() => make(temple({ tradition: 'guanyin100' })), '未知籤系');
    T.throws(() => make(temple({ slipId: 61, tradition: '60jiazi' })), '六十甲子籤號 61');
  });

  await T.check('createQian 實體 paper：照錄（去頭尾空白）、深拷貝；等第與判語皆空時不寫；三種籤系都可帶', () => {
    const paper = { grade: ' 上上 ', matters: [' 求財：秋冬可得 ', '婚姻：成'] };
    const q = temple({ paper });
    const r = make(q);
    T.deepEq(r.slip.paper, { grade: '上上', matters: ['求財：秋冬可得', '婚姻：成'] });
    q.paper.matters.push('改了'); q.paper.grade = '下下';
    T.deepEq(r.slip.paper, { grade: '上上', matters: ['求財：秋冬可得', '婚姻：成'] }, '深拷貝');
    T.deepEq(make(temple({ paper: { grade: '中平', matters: [] } })).slip.paper, { grade: '中平', matters: [] }, '只有等第');
    T.deepEq(make(temple({ paper: { grade: null, matters: ['求財：可得'] } })).slip.paper, { grade: null, matters: ['求財：可得'] }, '只有判語');
    T.deepEq(make(temple({ paper: { matters: ['求財：可得'] } })).slip.paper, { grade: null, matters: ['求財：可得'] }, '省略 grade 視為 null');
    T.deepEq(make(temple({ paper: { grade: '大吉' } })).slip.paper, { grade: '大吉', matters: [] }, '省略 matters 視為空');
    [{ grade: null, matters: [] }, { grade: '   ', matters: [] }, {}, null, undefined].forEach((p, i) => {
      T.ok(!('paper' in make(temple({ paper: p })).slip), '皆空不寫 paper #' + i);
    });
    T.ok(!('paper' in make(temple()).slip), '沒給 paper 不寫欄位');
    const edge = make(temple({ paper: { grade: '吉'.repeat(8), matters: new Array(15).fill('事'.repeat(40)) } })).slip.paper;
    T.eq(edge.grade, '吉'.repeat(8)); T.eq(edge.matters.length, 15);
    T.eq(make(temple({ paper: { grade: '\u{2000B}'.repeat(8), matters: [] } })).slip.paper.grade, '\u{2000B}'.repeat(8), '依碼點計字數');
    const j = make({ mode: 'temple', tradition: '60jiazi', slipId: 5, matches: true, paper: { grade: '中平', matters: ['求財：秋冬可得'] } });
    T.deepEq(j.slip.paper, { grade: '中平', matters: ['求財：秋冬可得'] }, '六十甲子實體籤');
    const o = make({ mode: 'temple', tradition: null, userText: '別的籤詩', paper: { grade: '上吉', matters: [] } });
    T.deepEq(o.slip.paper, { grade: '上吉', matters: [] }, '其他籤系');
    const u = make(temple({ matches: false, userText: '詩', paper: { grade: '下下', matters: [] } }));
    T.deepEq(u.slip.paper, { grade: '下下', matters: [] }, '關帝自貼原文');
  });

  await T.check('createQian 實體 paper 壞值丟錯：長度、型別、數量、多餘鍵、控制字元（含 bidi）', () => {
    const bad = [
      'x', 5, [], ['上上'], { grade: '吉'.repeat(9), matters: [] }, { grade: 5, matters: [] }, { grade: ['上上'], matters: [] },
      { grade: null, matters: 'x' }, { grade: null, matters: null }, { grade: null, matters: new Array(16).fill('求財') },
      { grade: null, matters: ['事'.repeat(41)] }, { grade: null, matters: ['  '] }, { grade: null, matters: [''] },
      { grade: null, matters: [5] }, { grade: null, matters: [null] }, { grade: '上上', matters: [], extra: 1 },
      { grade: '\u{2000B}'.repeat(9), matters: [] }
    ];
    bad.forEach((p, i) => T.throws(() => make(temple({ paper: p })), '壞 paper #' + i));
    const CTRL = ['\u0000', '\u0007', '\t', '\n', '\u001F', '\u007F', '\u0085', '\u2028', '\u2029',
      '\u202A', '\u202B', '\u202C', '\u202D', '\u202E', '\u2066', '\u2067', '\u2068', '\u2069'];
    CTRL.forEach(ch => {
      const hex = 'U+' + ch.charCodeAt(0).toString(16);
      T.throws(() => make(temple({ paper: { grade: '上' + ch + '上', matters: [] } })), 'grade 含 ' + hex);
      T.throws(() => make(temple({ paper: { grade: null, matters: ['求財' + ch + '可得'] } })), 'matters 含 ' + hex);
    });
  });

  await T.check('createQian：paper 與 photo 可並存；舊的 3c 實體籤輸入（沒有 paper）結果不變', () => {
    const photo = { recognizedAt: NOW,
      ocr: { readable: true, slipNumber: 60, ganzhi: '癸亥', lines: ['第一句'], traditionLabel: '六十甲子籤', temple: null, deity: null, unclear: [] }, matchKind: 'consistent' };
    const r = make({ mode: 'temple', tradition: '60jiazi', slipId: 60, matches: true, photo, paper: { grade: '上上', matters: [] } });
    T.deepEq(r.slip.photo, photo); T.deepEq(r.slip.paper, { grade: '上上', matters: [] });
    const old = make({ mode: 'temple', tradition: '60jiazi', slipId: 60, matches: true, temple: '龍山寺' });
    T.deepEq(old.slip, { tradition: '60jiazi', version: 'std-60', slipId: 60, textSource: 'canonical', textSnapshot: GG.qian.snapshot('60jiazi', 'std-60', 60), temple: '龍山寺' });
  });

  await T.check('summary 關帝：標題括號放宮位（沒有干支）、四句全形標點、sources 為快照 checkedAgainst；不出現 undefined', () => {
    const s88 = GG.qian.find('guandi100', 'std-100', 88);
    const r = make(temple()), s = GG.methods.summary(r);
    T.eq(s.methodName, '求籤');
    T.eq(s.anchor.title, GG.QIAN_TEXT.slipTitle('關帝一百籤', 88, s88.palace));
    T.eq(s.anchor.label, s88.lines[0]);
    T.eq(s.anchor.original, s88.lines[0] + '，' + s88.lines[1] + '。' + s88.lines[2] + '，' + s88.lines[3] + '。');
    T.deepEq(s.sources, s88.checkedAgainst);
    T.ok(JSON.stringify(s).indexOf('undefined') < 0, JSON.stringify(s));
    const on = GG.methods.summary(make({ mode: 'online', tradition: 'guandi100', draws: drawsOf('guandi100', [3, 99]) }));
    T.ok(on.core.indexOf('抽了 2 次才得聖筊') >= 0); T.ok(on.anchor.title.indexOf('（癸癸）') >= 0, on.anchor.title);
    const u = GG.methods.summary(make(temple({ matches: false, userText: '廟裡的詩' })));
    T.eq(u.methodName, '求籤'); T.eq(u.anchor.title, GG.QIAN_TEXT.userTitle);
  });

  // ---- 舊 60jiazi 紀錄（3b／3c 寫入的 JSON）照常讀取 ----
  const s33 = GG.qian.find('60jiazi', 'std-60', 33);
  const oldOnline = () => ({
    id: 'gg-old', schema: 1, method: 'qian', question: '舊問題', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', timePrecision: 'exact',
    castMethod: 'crypto', riskFlags: [], watch: {}, followups: [], createdAt: NOW,
    slip: { tradition: '60jiazi', version: 'std-60', slipId: 33, textSource: 'canonical',
      textSnapshot: { ganzhi: s33.ganzhi, lines: s33.lines.slice(), wuxingNote: s33.wuxingNote, allusions: clone(s33.allusions), status: s33.status, checkedAgainst: s33.checkedAgainst.slice() },
      draws: [{ at: NOW, number: 7, confirm: { at: NOW, result: 'xiao', pieces: null } }, { at: NOW, number: 33, confirm: { at: NOW, result: 'sheng', pieces: null } }] }
  });
  const oldOther = () => ({
    id: 'gg-old2', schema: 1, method: 'qian', question: '舊問題', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', timePrecision: 'exact',
    castMethod: 'manual', riskFlags: [], watch: {}, followups: [], createdAt: NOW,
    slip: { tradition: null, version: null, slipId: null, textSource: 'user', textSnapshot: null, userText: '別的籤一\n別的籤二' }
  });
  await T.check('舊 60jiazi 線上紀錄：aiFacts 仍是 12 鍵、值不變；summary 不變；紀錄本身不被改寫', () => {
    const r = oldOnline(), before = JSON.stringify(r);
    const f = GG.methods.aiFacts(r);
    T.deepEq(f, { method: 'qian', castBy: 'online', tradition: '六十甲子籤', version: '六十甲子籤（60 首標準版）', slipId: 33,
      ganzhi: '己巳', lines: s33.lines, wuxingNote: s33.wuxingNote, allusions: s33.allusions.map(a => a.title), status: s33.status,
      textSource: 'canonical', drawCount: 2 });
    const s = GG.methods.summary(r);
    T.eq(s.anchor.title, '六十甲子籤 第 33 籤（己巳）'); T.eq(s.anchor.label, s33.lines[0]);
    T.ok(s.core.indexOf('抽了 2 次才得聖筊') >= 0); T.deepEq(s.sources, s33.checkedAgainst);
    T.eq(JSON.stringify(r), before, '讀取不改紀錄');
  });
  await T.check('舊其他籤系紀錄：aiFacts 12 鍵、tradition null；summary 用其他籤系名稱', () => {
    const f = GG.methods.aiFacts(oldOther());
    T.eq(Object.keys(f).length, 12); T.eq(f.tradition, null); T.deepEq(f.lines, ['別的籤一', '別的籤二']);
    T.eq(GG.methods.summary(oldOther()).methodName, GG.QIAN_TEXT.otherTraditionName);
  });

  // ---- Task 6：依籤系的畫面文案（資料檔 GG.QIAN_TEXT）----
  await T.check('QIAN_TEXT.of：關帝 disputed 只講詩句、六十甲子維持含五行方位；versionNote 與各籤系資料檔說明一致；沒列的鍵退回共用', () => {
    const Q = GG.QIAN_TEXT;
    T.eq(Q.of('guandi100', 'status').disputed, '詩句有異文，各本寫法不同');
    T.eq(Q.of('60jiazi', 'status').disputed, '詩句或五行方位有異文，各本寫法不同');
    T.eq(Q.of(null, 'status'), Q.status, '其他籤系用共用文案');
    T.eq(Q.of('60jiazi', 'versionNote'), GG.QIAN.traditions[0].versions[0].note);
    T.eq(Q.of('guandi100', 'versionNote'), GG.QIAN.traditions[1].versions[0].note);
    ['verified', 'pending'].forEach(k => T.eq(Q.of('guandi100', 'status')[k], Q.status[k], k + ' 兩套相同'));
    T.eq(Q.of('guandi100', 'confirmNote'), Q.confirmNote, '沒覆寫的鍵退回共用');
    T.ok(Q.of('guandi100', 'calmOnline').indexOf('干支') < 0 && Q.of('guandi100', 'drawnHint').indexOf('干支') < 0, '關帝揭曉前沒有干支');
    T.ok(!/不是預言|一面鏡子/.test(Q.frame + Q.of('guandi100', 'frame')), 'frame 不再用鏡子說法');
    T.eq(Q.numberLabel(100), '籤號（1–100）'); T.eq(Q.numberInvalid(60), '籤號要是 1 到 60 的整數。');
    T.eq(Q.slipTitle('關帝一百籤', 88, '壬辛'), '關帝一百籤 第 88 籤（壬辛）');
    T.eq(Q.slipTitle('關帝一百籤', 88, null), '關帝一百籤 第 88 籤', '沒有括號內容就不加括號');
    T.eq(Q.drawItem(1, 88, '', '陰筊'), '第 1 次：第 88 籤・陰筊');
    T.eq(Q.drawItem(1, 33, '己巳', '陰筊'), '第 1 次：第 33 籤（己巳）・陰筊');
    T.eq(Q.withTradition('求籤・線上求籤', '關帝一百籤'), '求籤・線上求籤・關帝一百籤');
    T.eq(Q.paperHint, '照你手上的籤紙寫，沒有就留空。');
    T.eq(Q.paperTag, '籤紙所印');
    const one = GG.qian.find('guandi100', 'std-100', 1);
    T.eq(one.grades.map(g => Q.gradeItem(Q.gradeSource[g.sourceId], g.text)).join(Q.gradeSep), '台灣好廟網：大吉；流年知否：上上');
  });
  await T.check('summary 對校狀態依籤系：關帝 disputed 用「詩句有異文」；六十甲子照舊', () => {
    const dis = make(temple({ slipId: 99 }));
    T.eq(GG.qian.find('guandi100', 'std-100', 99).status, 'disputed');
    T.eq(GG.methods.summary(dis).core, '詩句有異文，各本寫法不同');
    T.eq(GG.methods.summary(dis).anchor.title, '關帝一百籤 第 99 籤（癸壬）');
    const ok = make(temple());
    T.eq(GG.methods.summary(ok).core, GG.QIAN_TEXT.status.verified);
  });
  await T.check('首頁開場文案在資料檔：新句「來體驗看看科學的盡頭」，不再有「不是預言」「照見此刻的處境」', () => {
    const E = GG.ENTRY_TEXT;
    T.deepEq(E.intro[1], ['來體驗看看科學的盡頭，', '再決定你要怎麼走。']);
    const all = E.intro.map(b => b.join('')).join('');
    T.ok(all.indexOf('不是預言') < 0 && all.indexOf('照見此刻的處境') < 0 && all.indexOf('照見') < 0);
    T.eq(E.motto, '關關難過，觀觀陪我一起過');
  });

  // ---- Task 8：文案定稿（設計文件 §8 與審查交接）----
  await T.check('文案定稿：frameNote、籤 frame（兩套籤系同句）、自貼原文 frame、擲筊與梅花 frame、求籤說明照設計文件 §8', () => {
    const Q = GG.QIAN_TEXT;
    T.eq(GG.CONFIG.frameNote, '以下依傳統易學框架解讀；之卦是事情的趨向。');
    T.eq(Q.frame, '以下照錄籤詩原文與對校狀態。');
    T.eq(Q.of('60jiazi', 'frame'), Q.frame);
    T.eq(Q.of('guandi100', 'frame'), Q.frame, '關帝一百籤用同一句定稿');
    T.eq(Q.userFrame, '以下照錄你貼上的原文。');
    ['宮位', '籤題', '五行方位', '等第', '來源'].forEach(k => T.ok(Q.userFrame.indexOf(k) < 0, '自貼原文 frame 不提資料檔欄位：' + k));
    T.eq(GG.JIAOBEI_TEXT.frame, '以下照錄傳統對這個結果的說法。');
    T.eq(GG.MEIHUA_NOTES.frame, '以下依傳統易學框架解讀；變卦是趨向，體用生克是古人斷事的依據。');
    T.eq(GG.METHODS.find(m => m.id === 'qian').goodFor[1], '詩文照錄並標出對校狀態；吉凶看籤紙所印與 AI 解籤。');
  });
  await T.check('資料檔畫面文案不含免責舊句（不是預言、不是必然結果、不附白話解說與吉凶等第、參考角度）', () => {
    const all = JSON.stringify([GG.CONFIG, GG.METHODS, GG.METHODS_NOTE, GG.QIAN_TEXT, GG.JIAOBEI_TEXT, GG.MEIHUA_NOTES,
      GG.ENTRY_TEXT, GG.PHOTO_TEXT, GG.JIAOBEI, GG.CAST_ODDS_NOTE, GG.YARROW_NOTE]);
    ['不是預言', '不是必然結果', '不附白話解說與吉凶等第', '參考角度', '不另編', '非預言'].forEach(s => T.ok(all.indexOf(s) < 0, '資料檔仍有：' + s));
  });
});
