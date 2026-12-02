// 方法註冊表：描述、紀錄摘要、AI 事實介面
T.suite('methods', async () => {
  const COIN = { 6: [2, 2, 2], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
  const NOW = '2026-12-01T00:00:00.000Z';
  const liuyao = lines => GG.reading.create({
    question: '年底前要不要接合作', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', castMethod: 'crypto',
    coins: lines.map(v => COIN[v].slice()), id: 'gg-secret-id', now: NOW
  });
  const meihua = (mi) => GG.reading.createMeihua({
    question: '這件事怎麼看', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', meihuaInput: mi, id: 'gg-secret-id', now: NOW
  });
  const M = GG.methods;

  await T.check('註冊表有四種方法，欄位齊全', () => {
    T.deepEq(GG.METHODS.map(m => m.id), ['liuyao', 'meihua', 'jiaobei', 'qian']);
    GG.METHODS.forEach(m => {
      T.ok(m.name && m.family && m.status === 'live', m.id);
      T.ok(Array.isArray(m.goodFor) && m.goodFor.length >= 1 && m.goodFor.length <= 3, m.id + ' goodFor');
      T.ok(m.goodFor.every(s => typeof s === 'string' && s.length > 0));
      T.ok(Array.isArray(m.castOptions) && m.castOptions.length >= 2);
    });
    T.deepEq(GG.METHODS[0].castOptions.map(o => o.id), ['coins', 'yarrow']);
    T.deepEq(GG.METHODS[1].castOptions.map(o => o.id), ['time', 'numbers']);
    T.deepEq(GG.METHODS[2].castOptions, [{ id: 'online', name: '線上擲筊' }, { id: 'physical', name: '實體筊杯' }]);
    T.deepEq(GG.METHODS[3].castOptions, [{ id: 'online', name: '線上求籤' }, { id: 'temple', name: '實體籤（手動輸入）' }]);
    T.eq(GG.METHODS[2].name, '擲筊'); T.eq(GG.METHODS[2].family, '民間信仰');
    T.eq(GG.METHODS[3].name, '求籤'); T.eq(GG.METHODS[3].family, '籤詩');
    T.ok(GG.METHODS_NOTE.length > 0);
    T.ok(/1\/16/.test(GG.CAST_ODDS_NOTE) && /3\/16/.test(GG.CAST_ODDS_NOTE) && /1\/8/.test(GG.CAST_ODDS_NOTE) && /3\/8/.test(GG.CAST_ODDS_NOTE));
  });

  await T.check('梅花時間說明：起卦時間鎖定按下當下；蓍草有一行機率對照', () => {
    T.ok(!/改了起卦時間|改過的時間/.test(GG.MEIHUA_NOTES.time) && /按下起卦的那一刻/.test(GG.MEIHUA_NOTES.time));
    T.ok(/1\/16/.test(GG.YARROW_ODDS_LINE) && /1\/8/.test(GG.YARROW_ODDS_LINE) && !/靈驗|準確/.test(GG.YARROW_ODDS_LINE));
  });

  await T.check('文案不講靈驗', () => {
    const all = GG.METHODS.flatMap(m => m.goodFor).concat([GG.METHODS_NOTE, GG.CAST_ODDS_NOTE]).join('');
    T.ok(!/靈驗|準確|必然|一定會/.test(all));
  });

  await T.check('get 與 methodOf（舊紀錄缺 method 視為 liuyao）', () => {
    T.eq(M.get('meihua').name, '梅花易數');
    T.eq(M.get('nope'), null);
    T.eq(M.methodOf({}), 'liuyao');
    T.eq(M.methodOf({ method: 'meihua' }), 'meihua');
    const old = liuyao([7, 7, 7, 8, 8, 8]); delete old.method; delete old.castTool;
    T.eq(M.summary(old).methodName, '六爻');
  });

  await T.check('六爻 summary', () => {
    const r = liuyao([9, 7, 7, 8, 8, 8]);
    const s = M.summary(r);
    T.eq(s.methodName, '六爻'); T.eq(s.castAt, r.castAt);
    T.deepEq(s.anchor, (({ title, label, original }) => ({ title, label, original }))(GG.reading.anchor(r)));
    T.eq(typeof s.core, 'string'); T.ok(s.core.length > 0);
    T.ok(s.sources.length >= 1 && s.sources.every(x => typeof x === 'string'));
  });

  await T.check('梅花 summary 寫體用關係', () => {
    const r = meihua({ method: 'numbers', numbers: [2, 3] });
    const c = r.meihua, s = M.summary(r);
    const relName = GG.MEIHUA.relations.find(x => x.id === c.relation).name;
    T.eq(s.methodName, '梅花易數'); T.eq(s.castAt, r.castAt);
    T.eq(s.core, '體' + c.ti + c.tiElement + '、用' + c.yong + c.yongElement + '，' + relName);
    T.ok(s.anchor.title.indexOf(GG.hex.byNumber(r.primaryHex).fullName) === 0);
    T.ok(s.anchor.title.indexOf(GG.hex.byNumber(r.changedHex).fullName) > 0);
    T.ok(s.anchor.label && s.anchor.original);
    T.ok(s.sources.indexOf('wikisource-meihua') >= 0);
  });

  await T.check('六爻 aiFacts 與 buildRequest 的 cast/readings/najia 相同', () => {
    const r = liuyao([6, 7, 7, 9, 8, 8]);
    const f = M.aiFacts(r), q = GG.ai.buildRequest(r);
    T.deepEq(f.cast, q.cast); T.deepEq(f.readings, q.readings);
    T.eq(f.method, 'liuyao');
  });

  await T.check('梅花 aiFacts 欄位齊全且不含個資', () => {
    const r = meihua({ method: 'time' });
    const c = r.meihua, f = M.aiFacts(r);
    T.eq(f.method, 'meihua'); T.eq(f.castBy, 'time');
    T.eq(f.primary.number, r.primaryHex); T.eq(f.mutual.number, c.mutualHex); T.eq(f.changed.number, r.changedHex);
    T.eq(f.movingLine, c.moving);
    T.deepEq(f.ti, { trigram: c.ti, element: c.tiElement });
    T.deepEq(f.yong, { trigram: c.yong, element: c.yongElement });
    T.eq(f.relation, GG.MEIHUA.relations.find(x => x.id === c.relation).name);
    const rel = GG.MEIHUA.relations.find(x => x.id === c.relation);
    T.deepEq(f.relationQuote, { original: rel.quote.original, status: rel.status, sourceId: rel.quote.sourceId });
    T.eq(f.readings.length, 2);
    T.eq(f.readings[0].label, '卦辭'); T.eq(f.readings[1].primary, true);
    f.readings.forEach(x => T.ok(['verified', 'disputed', 'pending'].indexOf(x.textStatus) >= 0));
    const j = JSON.stringify(f);
    ['gg-secret-id', NOW, r.question, 'Asia/Taipei', 'createdAt', 'timezone', 'castAt'].forEach(k => T.ok(j.indexOf(k) < 0, '含 ' + k));
    const lj = JSON.stringify(M.aiFacts(liuyao([7, 7, 7, 7, 7, 9])));
    T.ok(lj.indexOf('gg-secret-id') < 0 && lj.indexOf('createdAt') < 0);
  });

  await T.check('梅花 aiFacts：數字起卦、沒有引文時不帶 relationQuote', () => {
    const r = meihua({ method: 'numbers', numbers: [5, 9] });
    T.eq(M.aiFacts(r).castBy, 'numbers');
    const saved = GG.MEIHUA.relations;
    // relations 已凍結；用淺拷貝紀錄模擬不存在的關係 id
    const fake = JSON.parse(JSON.stringify(r)); fake.meihua.relation = 'unknown-rel';
    const f = M.aiFacts(fake);
    T.ok(!('relationQuote' in f));
    T.ok(saved.length === 5);
  });

  // ---- 3b：擲筊與六十甲子籤 ----
  const jb = (over) => GG.reading.createJiaobei(Object.assign({
    question: '這週要不要提案', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', castMethod: 'crypto',
    toss: { result: 'sheng', pieces: ['flat', 'round'] }, id: 'gg-secret-id', now: NOW
  }, over || {}));
  const fr = GG.jiaobei.fromResult;
  const draws = () => {
    const p = GG.qian.process('60jiazi');
    p.draw(n => Uint8Array.from([6]), NOW); p.confirm(fr('xiao'), NOW);
    p.draw(n => Uint8Array.from([0]), NOW); p.confirm(fr('yin'), NOW);
    p.draw(n => Uint8Array.from([32]), NOW); p.confirm(fr('sheng'), NOW);
    return p.draws;
  };
  const qian = (q, over) => GG.reading.createQian(Object.assign({
    question: '換工作的事', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', id: 'gg-secret-id', now: NOW, qian: q
  }, over || {}));
  const online = () => qian({ mode: 'online', tradition: '60jiazi', draws: draws() });
  const templeOk = () => qian({ mode: 'temple', tradition: '60jiazi', slipId: 60, matches: true, temple: '秘密宮' });
  const templeUser = () => qian({ mode: 'temple', tradition: '60jiazi', slipId: 5, matches: false, userText: '  第一句詩\n\n第二句詩\n  ', temple: '秘密宮' });
  const otherUser = (t) => qian({ mode: 'temple', tradition: null, userText: t || '別的籤系一\n別的籤系二' });
  const keysOk = (s) => {
    T.deepEq(Object.keys(s).sort(), ['anchor', 'castAt', 'core', 'methodName', 'sources']);
    T.deepEq(Object.keys(s.anchor).sort(), ['label', 'original', 'title']);
    T.ok(typeof s.core === 'string' && s.core.length > 0);
    T.ok(Array.isArray(s.sources) && s.sources.every(x => typeof x === 'string'));
  };
  const noPrivate = (f, r) => {
    const j = JSON.stringify(f);
    ['gg-secret-id', NOW, r.question, 'Asia/Taipei', 'createdAt', 'timezone', 'castAt', '"at"', '秘密宮', '"temple":', 'castMethod'].forEach(k => T.ok(j.indexOf(k) < 0, '含 ' + k));
  };

  await T.check('擲筊與籤的 goodFor 守寧可少說；擲筊寫明只回答可或不可', () => {
    T.ok(GG.METHODS[2].goodFor.join('').indexOf('可或不可') >= 0);
    T.ok(!/靈驗|準確|必然|一定會|神明/.test(GG.METHODS[2].goodFor.concat(GG.METHODS[3].goodFor).join('')));
  });

  await T.check('METHODS_NOTE：四種方法、多一個角度、不代表哪個比較準、偏示範性質', () => {
    const n = GG.METHODS_NOTE;
    ['四種', '六爻', '梅花易數', '擲筊', '六十甲子籤', '多一個角度', '不代表哪個比較準', '偏示範性質'].forEach(k => T.ok(n.indexOf(k) >= 0, k));
  });

  await T.check('QIAN_TEXT：三段參考說明原文、一致嗎、未確認、早於開席', () => {
    const Q = GG.QIAN_TEXT;
    T.eq(Q.confirmNote, '各地做法不同，有的廟要連續三個聖筊；本工具採一個聖筊。看到詩之前的重抽是傳統確認程序，看到之後就不再重來。');
    T.eq(Q.skipAskNote, '有些廟會先擲筊請示可否求籤，本工具省略這一步。');
    T.eq(Q.versionNote, '本工具採六十甲子籤 60 首標準版；部分廟宇使用 64 首版本，各廟詩文也可能略有差異。');
    T.eq(Q.versionNote, GG.QIAN.traditions[0].versions[0].note, '與資料檔版本說明一致');
    T.eq(Q.matchQuestion, '與你手上的籤詩一致嗎？');
    T.eq(Q.unconfirmed, '未確認');
    T.eq(Q.beforeSession, '求籤時間早於開席');
    T.eq(Q.drawCount(1), '抽 1 次即得聖筊', '一次就聖筊');
    T.eq(Q.drawCount(3), '抽了 3 次才得聖筊');
    T.eq(Q.cardUnconfirmed, '使用者提供原文・未確認');
    T.eq(Q.synthesisPending, '這一席含擲筊或籤詩，AI 合參待服務更新後開放。');
    ['verified', 'disputed', 'pending'].forEach(k => T.ok(typeof Q.status[k] === 'string' && Q.status[k].length > 0, k));
  });

  await T.check('get 取得擲筊與六十甲子籤；methodOf 認得新紀錄', () => {
    T.eq(M.get('jiaobei').name, '擲筊'); T.eq(M.get('qian').name, '求籤');
    T.eq(M.methodOf(jb()), 'jiaobei'); T.eq(M.methodOf(online()), 'qian');
  });

  await T.check('擲筊 summary：只照錄名稱、faces 與 meaning；未實讀的來源不列（sources 為空）', () => {
    const r = jb(), s = M.summary(r);
    keysOk(s);
    T.eq(s.methodName, '擲筊'); T.eq(s.castAt, r.castAt);
    T.deepEq(s.anchor, { title: '擲筊', label: '聖筊', original: '允、同意' });
    T.eq(s.core, '聖筊（一平一凸）：允、同意');
    T.deepEq(s.sources, [], '維基筊杯條未實讀（verifiedAt null），不當成來源顯示');
    T.eq(GG.JIAOBEI.sourceId, 'wikipedia-jiaobei', '資料檔的 sourceId 保留');
    const y = M.summary(jb({ castMethod: 'manual', toss: fr('yin') }));
    T.eq(y.core, '陰筊（兩凸）：否、不允'); T.eq(y.anchor.label, '陰筊');
    T.eq(M.summary(jb({ toss: { result: 'xiao', pieces: ['flat', 'flat'] } })).core, '笑筊（兩平）：不明，或請再想清楚');
  });

  await T.check('擲筊 aiFacts：線上 online、實體 physical，不含個資', () => {
    const r = jb(), f = M.aiFacts(r);
    T.deepEq(f, { method: 'jiaobei', castBy: 'online', result: '聖筊', faces: '一平一凸', meaning: '允、同意' });
    noPrivate(f, r);
    T.deepEq(M.aiFacts(jb({ castMethod: 'manual', toss: fr('xiao') })), { method: 'jiaobei', castBy: 'physical', result: '笑筊', faces: '兩平', meaning: '不明，或請再想清楚' });
  });

  await T.check('籤 summary 線上：標題含籤號干支、第一句、四句全形標點、查證狀態與抽籤次數、sources 為 checkedAgainst', () => {
    const r = online(), s = M.summary(r), slip = GG.qian.find('60jiazi', 'std-60', 33);
    keysOk(s);
    T.eq(s.methodName, '求籤'); T.eq(s.castAt, r.castAt);
    T.eq(s.anchor.title, '六十甲子籤 第 33 籤（己巳）');
    T.eq(s.anchor.label, slip.lines[0]);
    T.eq(s.anchor.original, slip.lines[0] + '，' + slip.lines[1] + '。' + slip.lines[2] + '，' + slip.lines[3] + '。');
    T.ok(s.core.indexOf(GG.QIAN_TEXT.status[slip.status]) >= 0, '查證狀態');
    T.ok(s.core.indexOf('抽了 3 次才得聖筊') >= 0);
    T.deepEq(s.sources, slip.checkedAgainst);
  });

  await T.check('籤 summary 實體一致：不寫抽籤次數；第 1 籤原文與參考值一致', () => {
    const s = M.summary(templeOk());
    T.eq(s.anchor.title, '六十甲子籤 第 60 籤（癸亥）');
    T.ok(s.core.indexOf('抽了') < 0);
    T.deepEq(s.sources, GG.qian.find('60jiazi', 'std-60', 60).checkedAgainst);
    const one = M.summary(qian({ mode: 'temple', tradition: '60jiazi', slipId: 1, matches: true }));
    T.eq(one.anchor.original, '日出便見風雲散，光明清淨照世間。一向前途通大道，萬事清吉保平安。');
  });

  await T.check('籤 summary 使用者自貼原文：標題、未確認、原文去頭尾空白、無來源', () => {
    [templeUser(), otherUser()].forEach(r => {
      const s = M.summary(r);
      keysOk(s);
      T.eq(s.anchor.title, '使用者提供的籤詩');
      T.eq(s.anchor.original, r.slip.userText.trim());
      T.ok(s.core.indexOf('未確認') >= 0);
      T.deepEq(s.sources, []);
    });
    T.eq(M.summary(templeUser()).anchor.label, '第一句詩');
  });

  await T.check('其他籤系的摘要 methodName 用 otherTraditionName，六十甲子籤（含自貼）為方法名稱「求籤」', () => {
    T.eq(GG.QIAN_TEXT.otherTraditionName, '籤詩（其他籤系）');
    T.eq(M.summary(otherUser()).methodName, '籤詩（其他籤系）');
    T.eq(M.summary(templeUser()).methodName, '求籤');
    T.eq(M.summary(templeOk()).methodName, '求籤');
  });

  await T.check('籤 aiFacts 線上：欄位齊全、典故只給標題、drawCount＝draws 數、不含個資', () => {
    const r = online(), f = M.aiFacts(r), snap = r.slip.textSnapshot;
    T.deepEq(Object.keys(f).sort(), ['allusions', 'castBy', 'drawCount', 'ganzhi', 'lines', 'method', 'slipId', 'status', 'textSource', 'tradition', 'version', 'wuxingNote'].sort());
    T.eq(f.method, 'qian'); T.eq(f.castBy, 'online');
    T.eq(f.tradition, '六十甲子籤'); T.eq(f.version, '六十甲子籤（60 首標準版）');
    T.eq(f.slipId, 33); T.eq(f.ganzhi, '己巳'); T.deepEq(f.lines, snap.lines);
    T.eq(f.wuxingNote, snap.wuxingNote); T.deepEq(f.allusions, snap.allusions.map(a => a.title));
    T.eq(f.status, snap.status); T.eq(f.textSource, 'canonical'); T.eq(f.drawCount, 3);
    noPrivate(f, r);
  });

  await T.check('籤 aiFacts 實體：castBy temple、drawCount null；自貼原文依換行切分（最多 8 行、每行 40 字）', () => {
    const a = M.aiFacts(templeOk());
    T.eq(a.castBy, 'temple'); T.eq(a.drawCount, null); T.eq(a.slipId, 60); T.eq(a.textSource, 'canonical');
    noPrivate(a, templeOk());
    const u = M.aiFacts(templeUser());
    T.eq(u.castBy, 'temple'); T.eq(u.textSource, 'user'); T.eq(u.slipId, 5); T.eq(u.tradition, '六十甲子籤');
    T.deepEq(u.lines, ['第一句詩', '第二句詩']);
    T.eq(u.ganzhi, null); T.eq(u.wuxingNote, null); T.deepEq(u.allusions, []); T.eq(u.status, null); T.eq(u.drawCount, null);
    noPrivate(u, templeUser());
    T.deepEq(M.aiFacts(otherUser('一\u0085二\u2028三\r\n四')).lines, ['一', '二', '三', '四'], 'U+0085（NEL）當換行切分');
    const long = '甲'.repeat(45) + '\r\n' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => '第' + i + '行').join('\n');
    const o = M.aiFacts(otherUser(long));
    T.eq(o.tradition, null); T.eq(o.version, null); T.eq(o.slipId, null);
    T.eq(o.lines.length, 8); T.eq(o.lines[0], '甲'.repeat(40)); T.eq(o.lines[7], '第7行');
  });

  // ───── 3b 終審修正 ─────
  await T.check('籤 summary 對校狀態：第 5 籤（詩句異文）與第 7 籤（五行方位異文）都用 disputed 文案；文案涵蓋兩種；pending 分支', () => {
    const Q = GG.QIAN_TEXT;
    T.eq(Q.status.disputed, '詩句或五行方位有異文，各本寫法不同');
    const t = n => qian({ mode: 'temple', tradition: '60jiazi', slipId: n, matches: true });
    [5, 7].forEach(n => {
      T.eq(GG.qian.find('60jiazi', 'std-60', n).status, 'disputed', '第 ' + n + ' 籤應為 disputed');
      T.eq(M.summary(t(n)).core, Q.status.disputed, '第 ' + n + ' 籤 core');
    });
    T.ok(GG.qian.find('60jiazi', 'std-60', 7).variants.every(v => v.field === 'wuxingNote'), '第 7 籤只有五行方位異文');
    const p = t(1); p.slip.textSnapshot.status = 'pending';
    T.eq(M.summary(p).core, Q.status.pending, 'pending 分支');
    T.eq(M.summary(t(1)).core, Q.status.verified, 'verified 分支');
  });

  await T.check('籤 summary sources 以快照的 checkedAgainst 為準；舊紀錄沒有才查資料檔', () => {
    const r = templeOk();
    T.deepEq(r.slip.textSnapshot.checkedAgainst, GG.qian.find('60jiazi', 'std-60', 60).checkedAgainst, '快照存下 checkedAgainst');
    r.slip.textSnapshot.checkedAgainst = ['donghai-tianshenggong-qian'];
    T.deepEq(M.summary(r).sources, ['donghai-tianshenggong-qian'], '用快照裡的');
    T.ok(M.summary(r).sources !== r.slip.textSnapshot.checkedAgainst, '回傳複本');
    delete r.slip.textSnapshot.checkedAgainst;
    T.deepEq(M.summary(r).sources, GG.qian.find('60jiazi', 'std-60', 60).checkedAgainst, '舊紀錄退回資料檔');
  });

  await T.check('自貼原文整段貼上：行數不足時依句讀切句再截斷；換行已足 8 行就不再切', () => {
    const one = '日出便見風雲散，光明清淨照世間。一向前途通大道，萬事清吉保平安。';
    T.deepEq(M.aiFacts(otherUser(one)).lines, ['日出便見風雲散', '光明清淨照世間', '一向前途通大道', '萬事清吉保平安']);
    T.eq(M.summary(otherUser(one)).anchor.label, '日出便見風雲散');
    T.eq(M.summary(otherUser(one)).anchor.original, one, '摘要原文照錄不切');
    T.deepEq(GG.qian.userLines('甲；乙！丙？丁、戊\u3000己'), ['甲', '乙', '丙', '丁', '戊', '己'], '；！？、與全形空白都算句讀');
    T.deepEq(GG.qian.userLines('一，二\n三。四'), ['一', '二', '三', '四'], '換行與句讀並用');
    const many = Array.from({ length: 10 }, (_, i) => '第' + i + '句').join('，');
    T.deepEq(GG.qian.userLines(many), Array.from({ length: 8 }, (_, i) => '第' + i + '句'), '最多 8 句');
    T.deepEq(GG.qian.userLines('乙'.repeat(50) + '，短句'), ['乙'.repeat(40), '短句'], '切句後每句仍截 40 字');
    const eight = Array.from({ length: 8 }, (_, i) => '行' + i + '，尾').join('\n');
    T.deepEq(GG.qian.userLines(eight), Array.from({ length: 8 }, (_, i) => '行' + i + '，尾'), '換行已 8 行不再依句讀切');
    T.deepEq(GG.qian.userLines('\u0001\u0002\u0090'), [], '只有控制字元清理後為空');
    T.eq(GG.qian.LINES_MAX, 8); T.eq(GG.qian.LINE_LEN, 40);
    T.ok(GG.QIAN_TEXT.userTextAiNote.indexOf('8 句') >= 0 && GG.QIAN_TEXT.userTextAiNote.indexOf('40 字') >= 0, '畫面說明與上限一致');
  });

  await T.check('M4：籤系與版本 id 單一來源（GG.qian.traditions()）；新文案在資料檔', () => {
    const t0 = GG.qian.traditions()[0];
    T.eq(t0.id, '60jiazi'); T.eq(t0.versionId, 'std-60');
    T.eq(online().slip.tradition, t0.id); T.eq(online().slip.version, t0.versionId);
    T.eq(GG.QIAN_TEXT.slipNo(5), '第 5 籤');
    T.eq(GG.QIAN_TEXT.templeVersion(5, '甲申'), '本工具版本：第 5 籤（甲申）');
    T.eq(M.summary(online()).anchor.title, GG.QIAN_TEXT.slipTitle('六十甲子籤', 33, '己巳'));
  });

  await T.check('舊紀錄照常：缺 method 的六爻 summary 與 aiFacts 不受影響', () => {
    const old = liuyao([7, 8, 9, 7, 8, 6]); delete old.method; delete old.castTool;
    T.eq(M.summary(old).methodName, '六爻'); T.eq(M.aiFacts(old).method, 'liuyao');
  });
});
