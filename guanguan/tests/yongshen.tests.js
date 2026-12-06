// 2b 用神（yongshen-v1）：資料檔與取用神引擎。規則表見設計文件 §4，結果形狀見 §5。
T.suite('yongshen', async () => {
  const Y = GG.YONGSHEN, ys = GG.yongshen;
  const P = GG.najia.pillarsFromGanzhi({ month: '寅', day: '甲子' });
  const chartOf = lines => GG.najia.chart(GG.hex.analyze(lines), P);
  // 手寫最小 najia：只放 resolve 會讀的欄位
  const L = (position, relative, element, o) => Object.assign({ position, relative, element, stem: '甲', branch: '子',
    spirit: '青龍', shi: false, ying: false, moving: false }, o || {});
  const NJ = (lines, hidden) => ({ ruleSetVersion: 'najia-v1', lines, hidden: hidden || [] });
  const leaves = () => {
    const out = [];
    Y.options.who.forEach(w => {
      if (w.id === 'none') return;
      if (w.id === 'party') { out.push({ who: 'party' }); return; }
      Y.options[w.id].forEach(t => {
        if (t.detail) Y.options.detail[t.detail].forEach(d => out.push({ who: w.id, topic: t.id, detail: d.id }));
        else out.push({ who: w.id, topic: t.id });
      });
    });
    return out;
  };
  const allRules = () => Y.rules.concat([Y.general.absent, Y.general.multi]);
  const RELS = ['父母', '官鬼', '兄弟', '妻財', '子孫'];

  // ── 資料檔 ──
  await T.check('資料檔凍結、版本 yongshen-v1', () => {
    T.eq(Y.version, 'yongshen-v1');
    T.ok(Object.isFrozen(Y) && Object.isFrozen(Y.rules) && Object.isFrozen(Y.rules[0]) && Object.isFrozen(Y.text), '要凍結');
    T.ok(Object.isFrozen(ys), 'GG.yongshen 要凍結');
  });
  await T.check('規則 id 齊全（含伴侶三條與兩條通則）', () => {
    const want = ['YS-LOVE-M', 'YS-LOVE-F', 'YS-LOVE-X', 'YS-JOB', 'YS-MONEY', 'YS-EXAM-SCORE', 'YS-EXAM-RANK', 'YS-HEALTH',
      'YS-KIN-ELDER', 'YS-KIN-PEER', 'YS-KIN-FRIEND', 'YS-KIN-JUNIOR', 'YS-KIN-PET', 'YS-KIN-SPOUSE-M', 'YS-KIN-SPOUSE-F',
      'YS-KIN-SPOUSE-X', 'YS-OUTSIDER', 'YS-PARTY'];
    T.deepEq(Y.rules.map(r => r.id), want);
    T.eq(Y.general.absent.id, 'YS-ABSENT'); T.eq(Y.general.multi.id, 'YS-MULTI');
  });
  await T.check('每條規則：status 只有 pending／verified、standing 合法、plain 與 subject 非空、來源都在 GG.SOURCES', () => {
    const known = GG.SOURCES.map(s => s.id);
    allRules().forEach(r => {
      T.ok(['pending', 'verified'].indexOf(r.status) >= 0, r.id + ' status ' + r.status);
      T.ok(['consensus', 'disputed', 'extension'].indexOf(r.standing) >= 0, r.id + ' standing ' + r.standing);
      T.ok(r.standing !== 'extension' || r.status !== 'verified', r.id + ' 延伸規則不可 verified');
      T.ok(typeof r.plain === 'string' && r.plain.length > 0, r.id + ' plain');
      T.ok(typeof r.standingNote === 'string' && typeof r.note === 'string', r.id + ' standingNote/note');
      T.ok(Array.isArray(r.quotes) && Array.isArray(r.others), r.id + ' quotes/others');
      r.quotes.forEach(q => {
        T.ok(known.indexOf(q.sourceId) >= 0, r.id + ' 未知來源 ' + q.sourceId);
        T.ok(q.text && q.book && typeof q.chapter === 'string' && typeof q.speaker === 'string', r.id + ' 引文欄位');
      });
      r.others.forEach(o => T.ok(known.indexOf(o.sourceId) >= 0 && o.text, r.id + ' others 來源 ' + o.sourceId));
    });
    Y.rules.forEach(r => {
      T.ok(typeof r.subject === 'string' && r.subject.length > 0, r.id + ' subject');
      T.ok(['relative', 'shi', 'ying'].indexOf(r.target.kind) >= 0, r.id + ' target');
      T.ok(r.target.kind !== 'relative' || RELS.indexOf(r.target.relative) >= 0, r.id + ' relative');
      T.ok(r.target.kind === 'relative' || r.target.relative === null, r.id + ' 非六親目標 relative 為 null');
      T.ok(Array.isArray(r.secondary), r.id + ' secondary');
      r.secondary.forEach(s => T.ok(s.label && (s.kind === 'ying' || RELS.indexOf(s.relative) >= 0), r.id + ' secondary 規格'));
    });
  });
  await T.check('規則表對應設計 §4：看哪一爻與一起標', () => {
    const tg = id => { const r = ys.ruleOf(id); return r.target.kind === 'relative' ? r.target.relative : r.target.kind; };
    const sec = id => ys.ruleOf(id).secondary.map(s => s.kind === 'ying' ? 'ying' : s.relative).join(',');
    [['YS-LOVE-M', '妻財', 'ying'], ['YS-LOVE-F', '官鬼', 'ying'], ['YS-LOVE-X', 'ying', ''], ['YS-JOB', '官鬼', '父母'],
     ['YS-MONEY', '妻財', '子孫'], ['YS-EXAM-SCORE', '父母', '官鬼'], ['YS-EXAM-RANK', '官鬼', '父母'], ['YS-HEALTH', 'shi', '官鬼'],
     ['YS-KIN-ELDER', '父母', ''], ['YS-KIN-PEER', '兄弟', ''], ['YS-KIN-FRIEND', '兄弟', ''], ['YS-KIN-JUNIOR', '子孫', ''],
     ['YS-KIN-PET', '子孫', ''], ['YS-KIN-SPOUSE-M', '妻財', ''], ['YS-KIN-SPOUSE-F', '官鬼', ''], ['YS-KIN-SPOUSE-X', 'ying', ''],
     ['YS-OUTSIDER', 'ying', ''], ['YS-PARTY', 'ying', '']].forEach(([id, t, s]) => {
      T.eq(tg(id), t, id + ' target'); T.eq(sec(id), s, id + ' secondary');
    });
    T.eq(ys.ruleOf('YS-LOVE-X').standing, 'extension'); T.eq(ys.ruleOf('YS-KIN-SPOUSE-X').standing, 'extension');
    T.eq(ys.ruleOf('YS-JOB').standing, 'extension');
    T.eq(ys.ruleOf('YS-KIN-FRIEND').standing, 'disputed'); T.eq(ys.ruleOf('YS-MONEY').standing, 'consensus');
    T.eq(ys.ruleOf('YS-ABSENT').standing, 'disputed'); T.eq(ys.ruleOf('YS-MULTI').standing, 'disputed');
    T.eq(ys.ruleOf('YS-NOPE'), null);
  });
  await T.check('選項樹每個葉子都對得到規則；none、缺 detail、亂填回 null', () => {
    const ls = leaves();
    T.eq(ls.length, 19, '葉子數（自己 9、某人 9、外人 1）');
    ls.forEach(c => {
      const id = ys.ruleIdOf(c);
      T.ok(id && ys.ruleOf(id), JSON.stringify(c) + ' → ' + id);
      T.ok(ys.validChoice(c), JSON.stringify(c) + ' 應合法');
    });
    T.eq(ys.ruleIdOf({ who: 'self', topic: 'job', detail: 'income' }), 'YS-MONEY');
    T.eq(ys.ruleIdOf({ who: 'self', topic: 'money' }), 'YS-MONEY');
    T.eq(ys.ruleIdOf({ who: 'self', topic: 'money', detail: null }), 'YS-MONEY', 'detail null 視同沒給');
    T.eq(ys.ruleIdOf({ who: 'other', topic: 'spouse', detail: 'f' }), 'YS-KIN-SPOUSE-F');
    T.eq(ys.ruleIdOf({ who: 'self', topic: 'love', detail: 'x' }), 'YS-LOVE-X');
    [null, undefined, 'self', {}, { who: 'none' }, { who: 'self' }, { who: 'self', topic: 'love' }, { who: 'self', topic: 'job' },
     { who: 'self', topic: 'exam', detail: 'm' }, { who: 'self', topic: 'money', detail: 'm' }, { who: 'other', topic: 'love' },
     { who: 'other', topic: 'spouse' }, { who: 'party', topic: 'money' }, { who: 'self', topic: 'toString' },
     { who: 'self', topic: 'money', extra: 1 }].forEach(c => {
      T.eq(ys.ruleIdOf(c), null, JSON.stringify(c) + ' 應為 null'); T.eq(ys.validChoice(c), false, JSON.stringify(c) + ' 應不合法');
    });
  });
  await T.check('文案：白話區不出現「用神」，必要欄位齊全，關係六句照設計 §7', () => {
    const tx = Y.text;
    T.eq(tx.blockTitle, '你和這件事'); T.eq(tx.addedTag, '起卦後才標'); T.eq(tx.ruleTitle, '這次怎麼決定看哪一爻');
    T.eq(tx.othersTitle, '其他說法'); T.deepEq(tx.standing, { consensus: '各書一致', disputed: '有爭議', extension: '觀觀延伸' });
    T.eq(tx.aiNotYet, 'AI 解讀還沒有參考上面標出的爻。');
    T.eq(tx.aiNotUsed, '這則 AI 解讀沒有參考上面標出的爻。');
    T.deepEq(tx.relations, {
      yongShengShi: '這件事在幫你：力量朝你這邊來。', yongKeShi: '這件事在壓你：它對你有壓力，也可能是它主動找上你。',
      shiShengYong: '你在為這件事付出。', shiKeYong: '你壓得住這件事，但要花力氣。',
      biHe: '你和這件事同一邊、力量相當。', chiShi: '這件事就落在你身上。'
    });
    T.eq(tx.halfNote, '這裡只看了生剋；古籍判吉凶還要看旺衰，這一版還沒有。');
    // 生你、合你的出處句只在求財、感情（男女）兩章有據
    T.eq(tx.shengNote, '《增刪卜易》求財章、婚姻章說，這件事生你、合你是好的。');
    T.deepEq(tx.shengRules.slice().sort(), ['YS-LOVE-F', 'YS-LOVE-M', 'YS-MONEY']);
    T.ok(tx.selfAskNote.indexOf('《增刪卜易》千金賦章') >= 0 && tx.selfAskNote.indexOf('古書說') < 0, '親占提醒寫出出處');
    T.eq(tx.alsoAbsent('財的來源'), '財的來源：這一卦上沒有出現。');
    // subject 是完整稱呼，confirm／itLabel／diagram.head 照用、不另加「你問的」
    T.eq(tx.confirm(ys.ruleOf('YS-PARTY').subject), '這一卦會標出：你，和對方。');
    T.eq(tx.confirm(ys.ruleOf('YS-MONEY').subject), '這一卦會標出：你，和你問的收入。');
    T.eq(tx.itLabel('對方'), '對方'); T.eq(tx.itLabel('你問的收入'), '你問的收入');
    T.ok(tx.where.hidden('二爻').indexOf('二爻') >= 0);
    T.eq(tx.diagram.head('你問的收入', '二爻', '妻財'), '你問的收入 二爻（妻財）');
    T.eq(tx.diagram.headMulti('你問的收入', ['二爻', '五爻'], '妻財'), '你問的收入 二爻、五爻（妻財）');
    T.eq(tx.diagram.head('你問的收入', tx.diagram.yingPos('初爻'), '妻財'), '你問的收入 初爻・應爻（妻財）');
    const plain = [tx.askTitle, tx.askHint, tx.none, tx.selfAskNote, tx.healthNote, tx.blockTitle, tx.you,
      tx.where.changed, tx.where.hidden('二爻'), tx.where.none, tx.shengNote, tx.halfNote, tx.multiNote,
      tx.hiddenNote, tx.noChart, tx.addEntry, tx.addHint, tx.addSave, tx.addedTag, tx.aiNotYet, tx.aiNotUsed, tx.addFormLabel, tx.alsoAbsent('對方（輔看）'),
      tx.diagram.headMulti('你問的收入', ['二爻', '五爻'], '妻財'), tx.diagram.head('對方', tx.diagram.yingPos('初爻'), '兄弟'), tx.pick, tx.addPick, tx.addErr.exists, tx.addErr.invalid, tx.addErr.unresolved, tx.cantMark, tx.alsoLabel, tx.subjectFallback, tx.incomplete]
      .concat(Object.keys(tx.q).map(k => tx.q[k])).concat(Object.keys(tx.relations).map(k => tx.relations[k]));
    Y.rules.forEach(r => {
      plain.push(tx.confirm(r.subject), tx.itLabel(r.subject), tx.diagram.head(r.subject, '二爻', '妻財'));
      T.ok(/^(你|對方)/.test(r.subject), r.id + ' subject 要是完整稱呼：' + r.subject);
      T.ok(tx.confirm(r.subject).indexOf('你問的你問的') < 0, r.id + ' 重複「你問的」');
    });
    Object.keys(Y.options).forEach(k => {
      const v = Y.options[k];
      (Array.isArray(v) ? v : Object.keys(v).reduce((a, d) => a.concat(v[d]), [])).forEach(o => plain.push(o.label));
    });
    Y.rules.forEach(r => { plain.push(r.subject); r.secondary.forEach(s => plain.push(s.label)); });
    plain.forEach(s => {
      T.ok(typeof s === 'string' && s.length > 0, '空文案');
      T.ok(s.indexOf('用神') < 0, '白話文案含「用神」：' + s);
      T.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s), '不用 emoji：' + s);
    });
  });
  // 名字用跳脫碼寫，免得這個測試檔自己成了 guanguan/ 裡出現這些名字的地方
  const MODERN = ['\u90b5\u5049\u83ef', '\u738b\u864e\u61c9', '\u674e\u6d2a\u6210', '\u6731\u8fb0\u5f6c', '\u90b5\u4f1f\u534e', '\u738b\u864e\u5e94'];
  await T.check('產品資料與兩份研究文件都不含現代名家名字', async () => {
    const s = JSON.stringify(Y) + JSON.stringify(GG.SOURCES);
    MODERN.forEach(n => T.ok(s.indexOf(n) < 0, '資料檔出現現代名家名字 ' + n));
    for (const url of ['../docs/2026-12-05-yongshen-research.md', '../docs/2026-12-06-yongshen-collation.md']) {
      const res = await fetch(url);
      T.ok(res.ok, '讀不到 ' + url);
      const doc = await res.text();
      MODERN.forEach(n => T.ok(doc.indexOf(n) < 0, url + ' 出現現代名家名字 ' + n));
    }
  });
  // 引文分兩種：
  // - 沒有 collated 的（網路本，未對校）：逐字出現在研究報告。
  // - 有 collated 的（對過刻本影像）：出現在對校紀錄 2026-12-06-yongshen-collation.md。刻本沒有標點，
  //   比對時兩邊都去掉標點與空白；引文裡的「……」是省略，分段各自比對。□（讀不清）不算標點，不會被去掉。
  // others 以整個項目為單位：有 collated 的項目，句中「」片段都要在對校紀錄裡；沒有的照舊在研究報告裡。
  const COLLATION_DOC = '../docs/2026-12-06-yongshen-collation.md';
  const EDITIONS = ['nlc-tianjin-zengshan-buyi-qing', 'ntl-zengshan-buyi-minguo', 'harvard-buzhi-zhengzong-1787',
    'ggzbck421-huozhulin-1824', 'cadal-yimao-3'];
  const strip = s => s.replace(/[\s\p{P}]/gu, '');
  const inCollation = (doc, text) => { const d = strip(doc);
    return text.split(/…+/).map(strip).filter(Boolean).every(seg => d.indexOf(seg) >= 0); };
  const frags = text => (text.match(/「[^」]+」/g) || []).map(f => f.slice(1, -1));
  await T.check('引文出處：未對校的逐字在研究報告；已對校的（去標點後）在對校紀錄', async () => {
    const res = await fetch('../docs/2026-12-05-yongshen-research.md');
    T.ok(res.ok, '讀不到研究報告');
    const doc = await res.text();
    const cres = await fetch(COLLATION_DOC);
    T.ok(cres.ok, '讀不到對校紀錄');
    const cdoc = await cres.text();
    let n = 0, c = 0;
    allRules().forEach(r => {
      r.quotes.forEach(q => { n++;
        if (q.collated) { c++; T.ok(inCollation(cdoc, q.text), r.id + ' 已對校引文不在對校紀錄：' + q.text); }
        else T.ok(doc.indexOf(q.text) >= 0, r.id + ' 引文不在報告：' + q.text);
      });
      r.others.forEach(o => frags(o.text).forEach(f => { n++;
        if (o.collated) { c++; T.ok(inCollation(cdoc, f), r.id + ' 已對校 others 片段不在對校紀錄：' + f); }
        else T.ok(doc.indexOf(f) >= 0, r.id + ' others 片段不在報告：' + f);
      }));
    });
    T.ok(n >= 20, '引文數 ' + n);
    T.ok(c >= 15, '已對校引文數 ' + c);
    // 反例：去標點比對要分得出讀不清的字
    T.eq(inCollation(cdoc, '一切庇護我身者'), false, '刻本「庇□我身」讀不清，不能當成「庇護我身」');
    T.eq(inCollation(cdoc, '應爲百歲之妻﹐重應而不重財'), true);
  });
  await T.check('已對校引文：collated 是刻本來源、sourceId 同一個、不含 □；網路本的錯字不再出現', () => {
    const known = GG.SOURCES.map(s => s.id);
    EDITIONS.forEach(id => T.ok(known.indexOf(id) >= 0, '來源表缺刻本 ' + id));
    allRules().forEach(r => {
      r.quotes.filter(q => q.collated).forEach(q => {
        T.ok(EDITIONS.indexOf(q.collated) >= 0, r.id + ' collated 不是刻本來源：' + q.collated);
        T.eq(q.sourceId, q.collated, r.id + ' 已對校引文的 sourceId 要是刻本：' + q.text);
        T.ok(q.text.indexOf('□') < 0, r.id + ' 已對校引文含 □：' + q.text);
        T.ok(!q.editionNote || typeof q.editionNote === 'string', r.id + ' editionNote');
      });
      r.quotes.filter(q => !q.collated).forEach(q => T.ok(EDITIONS.indexOf(q.sourceId) < 0, r.id + ' 未對校引文不可掛刻本：' + q.text));
      r.others.filter(o => o.collated).forEach(o => {
        T.ok(EDITIONS.indexOf(o.collated) >= 0 && o.sourceId === o.collated, r.id + ' others collated：' + o.text);
        T.ok(o.text.indexOf('□') < 0, r.id + ' 已對校 others 含 □：' + o.text);
      });
    });
    const s = JSON.stringify(Y.rules) + JSON.stringify(Y.general);
    ['白髮之妻', '重應而又重財', '妹夫以世爻', '姐丈妹夫以世爻', '姊丈妹夫以世爻', '上至國計', '用神章中求之', '舍用不空', '卽有伏神']
      .forEach(w => T.ok(s.indexOf(w) < 0, '網路本讀法仍在資料檔：' + w));
    const q17 = Y.general.multi.quotes.find(q => q.text.indexOf('有病之間') >= 0);
    T.ok(q17 && q17.collated, '第十七問要對過刻本');
    T.eq((q17.text.match(/舍其/g) || []).length, 5, '第十七問有五個「舍」句');
    T.ok(q17.text.indexOf('舍其安靜而用動搖') >= 0, '補回網路本漏的那一句');
    const rank = ys.ruleOf('YS-EXAM-RANK').quotes.find(q => q.text.indexOf('官星爲用') === 0);
    T.ok(rank && rank.chapter.indexOf('廷試章') >= 0, '「官星爲用」出自廷試章');
    const pet = ys.ruleOf('YS-KIN-PET').quotes.filter(q => q.collated);
    T.eq(pet.length, 2, '寵物引《火珠林》與《增刪卜易》兩句對過的原句');
    T.ok(ys.ruleOf('YS-OUTSIDER').note.indexOf('公眾人物') >= 0, '不熟的人：說明公眾人物是觀觀的讀法');
    const fu = Y.general.absent.others.find(o => o.text.indexOf('雖有伏神亦不用之') >= 0);
    T.ok(fu && fu.collated, '飛伏神章只引刻本確認的「雖有伏神亦不用之」');
  });
  await T.check('對校狀態：verified ⇔ 各書一致且引文全部對過刻本；延伸規則不 verified', () => {
    allRules().forEach(r => {
      const all = r.quotes.length > 0 && r.quotes.every(q => q.collated);
      T.eq(r.status === 'verified', r.standing === 'consensus' && all, r.id + ' status ' + r.status);
      T.ok(r.standing !== 'extension' || r.status !== 'verified', r.id + ' 延伸規則不可 verified');
    });
    T.deepEq(allRules().filter(r => r.status === 'verified').map(r => r.id), ['YS-OUTSIDER'], '目前只有不熟的人一條全對過');
    const tx = Y.text;
    T.deepEq(tx.statusLabel, { pending: '引文待對校', verified: '引文已對過掃描影像' });
    T.eq(tx.quoteCollated, '對過掃描影像：');
    T.ok(tx.collationNote.indexOf('標「對過掃描影像」的引文') === 0, '對校說明用「掃描影像」（其中一本是民國鉛印本，不是刻本）');
    T.ok(tx.collationNote.indexOf('AI') >= 0 && tx.collationNote.indexOf('一遍') >= 0, '說明對校是 AI 讀影像一遍');
    T.eq(tx.collationHref, 'docs/2026-12-06-yongshen-collation.html', '線上連到 Pages 排好的頁面');
    T.eq(tx.collationPath, 'guanguan/docs/2026-12-06-yongshen-collation.md');
    T.ok(tx.quoteCollated && tx.quoteWeb, '引文旁的版本標示文案');
  });
  // 出處歸屬：每個引文片段在報告裡的「最近出處」要是這一條標的來源。
  // 做法：在報告找到片段，往前往後擴到同一子句（遇到不在括號、引號裡的「。」「；」或換行為止）；
  // 子句裡沒有任何來源標記（例如以「他」開頭）時，再往前併入一個子句（找代名詞指的人）。
  // 擴出來的範圍裡要出現這個 sourceId 的標記（書名、發言人或連結網域）；有 speaker 的引文，speaker 也要在範圍裡。
  // 片段在報告裡出現好幾次時，每一處都要符合。
  await T.check('引文出處歸屬：quotes 與 others 的「」片段，在報告裡的同一子句標的是同一個來源', async () => {
    const doc = await (await fetch('../docs/2026-12-05-yongshen-research.md')).text();
    const MARK = {
      'wikisource-zengshan-buyi': ['增刪卜易', '野鶴', '覺子'],
      'wikisource-huozhulin': ['火珠林'],
      'diancang-buzhi-zhengzong': ['卜筮正宗', '王洪緒', 'diancang.xyz'],
      'ctext-yimao-5': ['ctext.org'],
      'shidian-yimao-2': ['shidianguji.com'],
      'fates-yongshen': ['fates.cc', '唯客學院'],
      'tianjiyao-wiki': ['tianjiyao.com', '天機爻']
    };
    const ANY = Object.keys(MARK).reduce((a, k) => a.concat(MARK[k]), ['易冒']);
    const OPEN = '(「『', CLOSE = ')」』', STOP = '。；\n';
    const back = from => { let d = 0, i = from - 1; for (; i >= 0; i--) { const ch = doc[i];
      if (CLOSE.indexOf(ch) >= 0) d++; else if (OPEN.indexOf(ch) >= 0) d = Math.max(0, d - 1);
      else if (d === 0 && STOP.indexOf(ch) >= 0) break; } return i + 1; };
    const fwd = from => { let d = 0, i = from; for (; i < doc.length; i++) { const ch = doc[i];
      if (OPEN.indexOf(ch) >= 0) d++; else if (CLOSE.indexOf(ch) >= 0) d = Math.max(0, d - 1);
      else if (d === 0 && STOP.indexOf(ch) >= 0) break; } return i; };
    const windows = frag => { const out = []; let p = doc.indexOf(frag);
      while (p >= 0) {
        let s = back(p); const e = fwd(p + frag.length);
        let w = doc.slice(s, e);
        if (!ANY.some(m => w.indexOf(m) >= 0) && s > 0) { s = back(s - 1); w = doc.slice(s, e); }
        out.push(w); p = doc.indexOf(frag, p + 1);
      }
      return out; };
    const attributed = (frag, sourceId, speaker) => windows(frag).length > 0 && windows(frag).every(w =>
      MARK[sourceId].some(m => w.indexOf(m) >= 0) && (!speaker || w.indexOf(speaker) >= 0));
    T.deepEq(Object.keys(MARK).sort(), Object.keys(MARK).sort().filter(k => GG.SOURCES.some(s => s.id === k)), '標記表的來源都在 GG.SOURCES');
    let n = 0;
    allRules().forEach(r => {
      // 已對過刻本的引文改查對校紀錄（上一個檢查），不在這裡查研究報告的出處
      r.quotes.filter(q => !q.collated).forEach(q => { n++;
        T.ok(MARK[q.sourceId], r.id + ' 引文來源沒有標記表：' + q.sourceId);
        T.ok(attributed(q.text, q.sourceId, q.speaker), r.id + ' 引文出處不符（' + q.sourceId + (q.speaker ? '／' + q.speaker : '') + '）：' + q.text);
      });
      r.others.filter(o => !o.collated).forEach(o => (o.text.match(/「[^」]+」/g) || []).forEach(f => { n++;
        T.ok(MARK[o.sourceId], r.id + ' others 來源沒有標記表：' + o.sourceId);
        T.ok(attributed(f.slice(1, -1), o.sourceId, ''), r.id + ' others 片段出處不符（' + o.sourceId + '）：' + f);
      }));
    });
    T.ok(n >= 20, '檢查數 ' + n);
    // 反例：這個檢查要抓得到「把王洪緒的話掛到《增刪卜易》」這類錯
    T.eq(attributed('卜一卦官爻不临世，再卜', 'wikisource-zengshan-buyi', ''), false, '應抓到錯掛');
    T.eq(attributed('卜一卦官爻不临世，再卜', 'diancang-buzhi-zhengzong', ''), true);
    T.eq(attributed('常有帶出自身之凶者', 'wikisource-zengshan-buyi', '野鶴'), true, '「他」要找回前一句的野鶴');
  });
  await T.check('伴侶規則不帶應爻分量的論戰（secondary 空）；不熟的人不引代占親人的話', () => {
    ['YS-KIN-SPOUSE-M', 'YS-KIN-SPOUSE-F'].forEach(id => {
      const r = ys.ruleOf(id);
      T.eq(r.standingNote, '男問看妻財、女問看官鬼，各書一致。', id);
      T.ok(JSON.stringify(r.quotes).indexOf('應爲百歲之妻') < 0 && JSON.stringify(r.quotes).indexOf('世應爲輕') < 0, id + ' quotes');
      T.ok(JSON.stringify(r.others).indexOf('應爻') < 0 || r.others.every(o => o.text.indexOf('百歲') < 0 && o.text.indexOf('重应爻') < 0), id + ' others');
    });
    T.ok(ys.ruleOf('YS-OUTSIDER').quotes.every(q => q.text !== '常有帶出自身之凶者'));
    T.deepEq(ys.ruleOf('YS-MONEY').others, []);
  });

  // ── resolve：真的盤。天風姤（乾宮金，一世）：初爻父母丑土持世、二子孫亥水、三兄弟酉金、四官鬼午火應、五兄弟申金、六父母戌土；
  //    缺妻財，伏在二爻底下（甲寅木）。
  const GOU = [8, 7, 7, 7, 7, 7];
  await T.check('單現：官鬼只在四爻（YS-JOB），secondary 父母兩爻都列', () => {
    const r = ys.resolve(chartOf(GOU), { who: 'self', topic: 'job', detail: 'position' });
    T.eq(r.ruleSetVersion, 'yongshen-v1'); T.eq(r.ruleId, 'YS-JOB');
    T.deepEq(r.target, { kind: 'relative', relative: '官鬼' });
    T.eq(r.found, 'primary'); T.eq(r.pickedBy, 'only'); T.deepEq(r.picked, [4]);
    T.deepEq(r.candidates, [{ where: 'primary', position: 4, relative: '官鬼', stem: '壬', branch: '午', element: '火', moving: false, shi: false, ying: true }]);
    T.deepEq(r.shi, { position: 1, relative: '父母', element: '土' });
    T.deepEq(r.relations, [{ where: 'primary', position: 4, type: 'yongShengShi' }]);
    const lab = ys.ruleOf('YS-JOB').secondary[0].label;
    T.deepEq(r.secondary.map(s => [s.position, s.relation, s.role, s.kind, s.where, s.relative, s.element]),
      [[1, 'chiShi', lab, 'relative', 'primary', '父母', '土'], [6, 'biHe', lab, 'relative', 'primary', '父母', '土']]);
    T.deepEq(r.choice, { who: 'self', topic: 'job', detail: 'position' });
    T.ok(Array.isArray(r.ruleTrace) && r.ruleTrace.length >= 1);
    const tr = JSON.stringify(r.ruleTrace);
    T.ok(tr.indexOf('YS-JOB') >= 0 && tr.indexOf('"found":"primary"') >= 0 && tr.indexOf('"pickedBy":"only"') >= 0, tr);
  });
  await T.check('兩現其一持世：父母在初（持世）與六爻（YS-EXAM-SCORE）→ shi、chiShi，官鬼一起標', () => {
    const r = ys.resolve(chartOf(GOU), { who: 'self', topic: 'exam', detail: 'score' });
    T.eq(r.found, 'primary'); T.deepEq(r.candidates.map(c => c.position), [1, 6]);
    T.eq(r.pickedBy, 'shi'); T.deepEq(r.picked, [1]);
    T.deepEq(r.relations, [{ where: 'primary', position: 1, type: 'chiShi' }]);
    T.deepEq(r.secondary.map(s => [s.position, s.relative, s.relation]), [[4, '官鬼', 'yongShengShi']]);
    T.ok(JSON.stringify(r.ruleTrace).indexOf('YS-MULTI') >= 0, '多個要記 YS-MULTI');
  });
  await T.check('兩現分不出來：兄弟在三、五爻皆靜 → all，兩爻都有 relation', () => {
    const r = ys.resolve(chartOf(GOU), { who: 'other', topic: 'peer' });
    T.eq(r.pickedBy, 'all'); T.deepEq(r.picked, [3, 5]);
    T.deepEq(r.relations, [{ where: 'primary', position: 3, type: 'shiShengYong' }, { where: 'primary', position: 5, type: 'shiShengYong' }]);
    T.deepEq(r.secondary, []);
  });
  await T.check('兩現一動一靜：姤五爻動 → moving，取五爻', () => {
    const r = ys.resolve(chartOf([8, 7, 7, 7, 9, 7]), { who: 'other', topic: 'peer' });
    T.eq(r.pickedBy, 'moving'); T.deepEq(r.picked, [5]); T.eq(r.candidates[1].moving, true);
  });
  await T.check('只在伏神：姤問財 → hidden 二爻甲寅木，木剋土＝yongKeShi；子孫一起標', () => {
    const r = ys.resolve(chartOf(GOU), { who: 'self', topic: 'money' });
    T.eq(r.ruleId, 'YS-MONEY'); T.eq(r.found, 'hidden'); T.eq(r.pickedBy, 'only'); T.deepEq(r.picked, [2]);
    T.deepEq(r.candidates, [{ where: 'hidden', position: 2, relative: '妻財', stem: '甲', branch: '寅', element: '木', moving: false, shi: false, ying: false }]);
    T.deepEq(r.relations, [{ where: 'hidden', position: 2, type: 'yongKeShi' }]);
    T.deepEq(r.secondary.map(s => [s.position, s.relative, s.relation]), [[2, '子孫', 'shiKeYong']]);
    T.ok(JSON.stringify(r.ruleTrace).indexOf('YS-ABSENT') >= 0, '伏神要記 YS-ABSENT');
  });
  await T.check('shi 目標（YS-HEALTH）：candidate 為世爻、chiShi；官鬼一起標', () => {
    const r = ys.resolve(chartOf(GOU), { who: 'self', topic: 'health' });
    T.deepEq(r.target, { kind: 'shi', relative: null });
    T.eq(r.found, 'primary'); T.eq(r.pickedBy, 'only'); T.deepEq(r.picked, [1]);
    T.eq(r.candidates[0].shi, true);
    T.deepEq(r.relations, [{ where: 'primary', position: 1, type: 'chiShi' }]);
    T.deepEq(r.secondary.map(s => [s.position, s.relative]), [[4, '官鬼']]);
  });
  await T.check('ying 目標（YS-PARTY）：candidate 為應爻；LOVE-M 的應爻 secondary', () => {
    const r = ys.resolve(chartOf(GOU), { who: 'party' });
    T.deepEq(r.target, { kind: 'ying', relative: null }); T.deepEq(r.picked, [4]); T.eq(r.candidates[0].ying, true);
    T.deepEq(r.relations, [{ where: 'primary', position: 4, type: 'yongShengShi' }]);
    T.deepEq(r.choice, { who: 'party' });
    const m = ys.resolve(chartOf(GOU), { who: 'self', topic: 'love', detail: 'm' });
    T.eq(m.found, 'hidden');
    T.deepEq(m.secondary.map(s => [s.kind, s.position, s.relative, s.relation]), [['ying', 4, '官鬼', 'yongShengShi']]);
  });
  await T.check('只在變爻：掃描找到一例，candidate 干支五行取變爻、where changed', () => {
    let hit = null;
    for (const ls of T.allLineSets()) {
      if (ls.every(v => v === 7 || v === 8)) continue;
      const nj = chartOf(ls);
      for (const rel of RELS) {
        if (nj.lines.some(l => l.relative === rel)) continue;
        if (nj.lines.some(l => l.moving && l.changed.relative === rel)) { hit = { nj, rel }; break; }
      }
      if (hit) break;
    }
    T.ok(hit, '找不到只在變爻的例子');
    const choice = { 父母: { who: 'other', topic: 'elder' }, 官鬼: { who: 'self', topic: 'love', detail: 'f' }, 兄弟: { who: 'other', topic: 'peer' },
      妻財: { who: 'self', topic: 'money' }, 子孫: { who: 'other', topic: 'junior' } }[hit.rel];
    const r = ys.resolve(hit.nj, choice);
    T.eq(r.found, 'changed');
    const src = hit.nj.lines.filter(l => l.moving && l.changed.relative === hit.rel);
    T.deepEq(r.candidates.map(c => [c.where, c.position, c.relative, c.stem, c.branch, c.element]),
      src.map(l => ['changed', l.position, hit.rel, l.changed.stem, l.changed.branch, l.changed.element]));
    T.eq(r.pickedBy, src.length > 1 ? 'all' : 'only');
    r.relations.forEach(x => T.eq(x.where, 'changed'));
    T.ok(JSON.stringify(r.ruleTrace).indexOf('YS-ABSENT') >= 0, '變爻要記 YS-ABSENT');
  });
  // ── 手寫盤：六種關係、兩現多動、changed／hidden 多個 ──
  await T.check('六種 relation type（世爻土，妻財依五行變化）', () => {
    const one = el => ys.resolve(NJ([L(1, '父母', '土', { shi: true }), L(2, '子孫', '金'), L(3, '妻財', el), L(4, '兄弟', '土', { ying: true }),
      L(5, '官鬼', '木'), L(6, '父母', '火')]), { who: 'self', topic: 'money' }).relations[0].type;
    T.eq(one('火'), 'yongShengShi'); T.eq(one('木'), 'yongKeShi'); T.eq(one('金'), 'shiShengYong');
    T.eq(one('水'), 'shiKeYong'); T.eq(one('土'), 'biHe');
    const r = ys.resolve(NJ([L(1, '妻財', '土', { shi: true }), L(2, '子孫', '金'), L(3, '兄弟', '火'), L(4, '父母', '火', { ying: true }),
      L(5, '官鬼', '木'), L(6, '父母', '火')]), { who: 'self', topic: 'money' });
    T.deepEq(r.relations, [{ where: 'primary', position: 1, type: 'chiShi' }]);
  });
  await T.check('三現兩動 → all；三現一動 → moving', () => {
    const base = mv => NJ([L(1, '兄弟', '金', { shi: true }), L(2, '妻財', '木', { moving: mv[0] }), L(3, '子孫', '水'),
      L(4, '妻財', '木', { ying: true, moving: mv[1] }), L(5, '妻財', '木', { moving: mv[2] }), L(6, '父母', '土')]);
    const a = ys.resolve(base([true, true, false]), { who: 'self', topic: 'money' });
    T.eq(a.pickedBy, 'all'); T.deepEq(a.picked, [2, 4, 5]); T.eq(a.relations.length, 3);
    const b = ys.resolve(base([false, true, false]), { who: 'self', topic: 'money' });
    T.eq(b.pickedBy, 'moving'); T.deepEq(b.picked, [4]); T.deepEq(b.relations, [{ where: 'primary', position: 4, type: 'shiKeYong' }]);
  });
  await T.check('伏神兩爻、變爻兩爻 → all', () => {
    const h = ys.resolve(NJ([L(1, '兄弟', '金', { shi: true }), L(2, '子孫', '水'), L(3, '子孫', '水'), L(4, '父母', '土', { ying: true }),
      L(5, '官鬼', '火'), L(6, '父母', '土')], [{ position: 2, relative: '妻財', stem: '甲', branch: '寅', element: '木' },
      { position: 5, relative: '妻財', stem: '甲', branch: '卯', element: '木' }]), { who: 'self', topic: 'money' });
    T.eq(h.found, 'hidden'); T.eq(h.pickedBy, 'all'); T.deepEq(h.picked, [2, 5]);
    const chg = { stem: '甲', branch: '寅', element: '木', relative: '妻財' };
    const c = ys.resolve(NJ([L(1, '兄弟', '金', { shi: true }), L(2, '子孫', '水', { moving: true, changed: chg }), L(3, '子孫', '水'),
      L(4, '父母', '土', { ying: true, moving: true, changed: chg }), L(5, '官鬼', '火'), L(6, '父母', '土')]), { who: 'self', topic: 'money' });
    T.eq(c.found, 'changed'); T.eq(c.pickedBy, 'all'); T.deepEq(c.picked, [2, 4]);
    T.deepEq(c.candidates[0], { where: 'changed', position: 2, relative: '妻財', stem: '甲', branch: '寅', element: '木', moving: false, shi: false, ying: false });
  });
  await T.check('本卦、變爻、伏神都沒有 → none，不猜', () => {
    const r = ys.resolve(NJ([L(1, '兄弟', '金', { shi: true }), L(2, '子孫', '水'), L(3, '子孫', '水'), L(4, '父母', '土', { ying: true }),
      L(5, '官鬼', '火'), L(6, '父母', '土')]), { who: 'self', topic: 'money' });
    T.eq(r.found, 'none'); T.deepEq(r.candidates, []); T.deepEq(r.picked, []); T.deepEq(r.relations, []); T.eq(r.pickedBy, null);
  });
  await T.check('不合法輸入回 null', () => {
    T.eq(ys.resolve(null, { who: 'party' }), null);
    T.eq(ys.resolve({ lines: [] }, { who: 'party' }), null);
    T.eq(ys.resolve(chartOf(GOU), { who: 'self', topic: 'love' }), null);
    T.eq(ys.resolve(chartOf(GOU), { who: 'none' }), null);
    T.eq(ys.resolve(chartOf(GOU), null), null);
  });
  await T.check('64 卦（靜）× 所有選項：不丟例外，found 為 primary 或 hidden', () => {
    const cs = leaves();
    for (let i = 0; i < 64; i++) {
      const ls = []; for (let k = 0; k < 6; k++) ls.push((i >> k) & 1 ? 7 : 8);
      const nj = chartOf(ls);
      cs.forEach(c => {
        const r = ys.resolve(nj, c);
        T.ok(r && (r.found === 'primary' || r.found === 'hidden'), ls.join('') + ' ' + JSON.stringify(c) + ' found ' + (r && r.found));
        T.ok(r.picked.length >= 1 && r.relations.length === r.picked.length, ls.join('') + ' picked/relations');
      });
    }
  });
  await T.check('確定性：同輸入兩次結果相同；不改輸入；choice 為複本', () => {
    const nj = chartOf([8, 9, 7, 6, 7, 7]);
    const before = JSON.stringify(nj);
    leaves().forEach(c => {
      const cb = JSON.stringify(c);
      const a = JSON.stringify(ys.resolve(nj, c)), b = JSON.stringify(ys.resolve(nj, c));
      T.eq(a, b, JSON.stringify(c)); T.eq(JSON.stringify(c), cb, '選擇被改');
    });
    T.eq(JSON.stringify(nj), before, 'najia 被改');
    const c = { who: 'self', topic: 'money' };
    const r = ys.resolve(nj, c); r.choice.topic = 'x'; T.eq(c.topic, 'money', 'choice 要複本');
  });
});
