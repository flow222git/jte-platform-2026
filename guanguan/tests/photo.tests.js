// 拍照辨籤：正規化、相似度、確定性比對（五種判定）、逐字對齊、文案
T.suite('photo', async () => {
  const P = GG.photo, TX = GG.PHOTO_TEXT;
  const slip = n => GG.qian.find('60jiazi', 'std-60', n);
  const gslip = n => GG.qian.find('guandi100', 'std-100', n);
  const ocr = o => Object.assign({
    readable: true, slipNumber: null, ganzhi: null, lines: [], traditionLabel: null, temple: null, deity: null, unclear: []
  }, o);
  const hasNote = (r, s) => r.notes.some(x => x.indexOf(s) >= 0);

  await T.check('normalize：去標點空白、套異體字表', () => {
    T.eq(P.normalize('長江風浪，漸漸靜。'), '長江風浪漸漸靜');
    T.eq(P.normalize(' 于今 得進　可安寧！'), '于今得進可安寧');
    T.eq(P.normalize('台为爲裏着衆囘啓敎峯綫舘凖竒逺'), '臺為為裡著眾回啟教峰線館準奇遠');
    T.eq(P.normalize('「日出」便見、風雲散；'), '日出便見風雲散');
    T.eq(P.normalize('第三□詩'), '第三□詩', '□ 保留，算一個讀不到的字');
    T.eq(P.normalize(null), '');
    T.eq(P.normalize(''), '');
  });
  await T.check('similarity：相同為 1、對稱、空字串為 0、正規化後比', () => {
    T.eq(P.similarity('日出便見風雲散', '日出便見風雲散'), 1);
    T.eq(P.similarity('', ''), 0);
    T.eq(P.similarity('', '日出'), 0);
    T.eq(P.similarity('日出', ''), 0);
    T.eq(P.similarity('abcd', 'abed'), 0.75);
    T.eq(P.similarity('abcd', 'ab'), 0.5);
    T.eq(P.similarity('ab', 'abcd'), 0.5);
    const a = '花開結子一半枯可惜今年汝虛度', b = '長江風浪漸漸靜于今得進可安寧';
    T.eq(P.similarity(a, b), P.similarity(b, a));
    T.eq(P.similarity('台灣，', '臺灣'), 1, '異體字與標點不影響');
  });

  await T.check('consistent：籤號、干支、詩句一致（第 12 籤）', () => {
    const s = slip(12);
    const r = P.match(ocr({ slipNumber: 12, ganzhi: '乙亥', lines: s.lines.slice(), traditionLabel: '六十甲子籤' }));
    T.eq(r.kind, 'consistent'); T.eq(r.slipId, 12); T.deepEq(r.candidates, []);
    T.ok(r.notes.length >= 1 && r.notes.every(x => typeof x === 'string' && x));
  });
  await T.check('consistent 需要籤系線索：只讀到籤號判 conflict，不預填', () => {
    const r = P.match(ocr({ slipNumber: 33 }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null); T.deepEq(r.candidates, []); T.eq(r.tradition, null);
    // 3d：1–60 兩套籤系都有，說明寫出兩套
    T.ok(hasNote(r, '只讀到籤號，無法確認是六十甲子籤或關帝一百籤，請對照籤紙填寫'), JSON.stringify(r.notes));
    T.ok(!r.notes.some(x => /干支|詩句/.test(x)), '不可提干支或詩句');
    // 籤系名稱不含「甲子」也不算線索
    T.eq(P.match(ocr({ slipNumber: 33, traditionLabel: '媽祖靈籤' })).kind, 'conflict');
    // 結果說明句不列舉欄位，不可宣稱干支或詩句一致
    T.ok(!/干支|詩句/.test(TX.results.conflict), TX.results.conflict);
    T.ok(!/干支|詩句/.test(TX.results.consistent), TX.results.consistent);
  });
  await T.check('consistent：線索可以是干支相符、詩句 ≥ 0.8 或籤系含「甲子」', () => {
    const g = P.match(ocr({ slipNumber: 33, ganzhi: '己巳' }));
    T.eq(g.kind, 'consistent'); T.eq(g.slipId, 33);
    const p = P.match(ocr({ slipNumber: 33, lines: slip(33).lines.slice() }));
    T.eq(p.kind, 'consistent'); T.eq(p.slipId, 33);
    const l = P.match(ocr({ slipNumber: 33, traditionLabel: '六十甲子籤' }));
    T.eq(l.kind, 'consistent'); T.eq(l.slipId, 33);
  });
  await T.check('consistent 的說明只講實際核對到的欄位', () => {
    const g = P.match(ocr({ slipNumber: 33, ganzhi: '己巳' }));
    T.ok(hasNote(g, '籤號與干支一致') && hasNote(g, '沒有讀到詩句'), JSON.stringify(g.notes));
    T.ok(!g.notes.some(x => /詩句[^；。]*一致/.test(x)), '沒核對詩句，不可說詩句一致');
    const p = P.match(ocr({ slipNumber: 33, lines: slip(33).lines.slice() }));
    T.ok(hasNote(p, '籤號與詩句一致') && hasNote(p, '沒有讀到干支'), JSON.stringify(p.notes));
    T.ok(!p.notes.some(x => /干支[^；。]*一致/.test(x)), '沒核對干支，不可說干支一致');
    const l = P.match(ocr({ slipNumber: 33, traditionLabel: '六十甲子籤' }));
    T.ok(hasNote(l, '六十甲子籤') && hasNote(l, '沒有讀到干支與詩句'), JSON.stringify(l.notes));
    T.ok(!l.notes.some(x => x.indexOf('一致') >= 0), '只有籤系線索時不說一致');
    const all = P.match(ocr({ slipNumber: 12, ganzhi: '乙亥', lines: slip(12).lines.slice() }));
    T.ok(hasNote(all, '籤號、干支與詩句一致'), JSON.stringify(all.notes));
    T.ok(!all.notes.some(x => x.indexOf('沒有讀到') >= 0));
  });
  await T.check('consistent：異體字、分列不同、多標點仍一致（第 1 籤）', () => {
    const r = P.match(ocr({ slipNumber: 1, ganzhi: '甲子', lines: ['日出便見風雲散，光明', '清淨照世間。一向前途', '通大道！萬事清吉保平安。'] }));
    T.eq(r.kind, 'consistent'); T.eq(r.slipId, 1);
    const r2 = P.match(ocr({ slipNumber: 12, lines: ['長江風浪漸漸靜，于今得進可安寧', '必有貴人相扶助，凶事脫出見太平'] }));
    T.eq(r2.kind, 'consistent'); T.eq(r2.slipId, 12);
  });
  await T.check('consistent：詩句有少數讀錯字（≥ 0.8）仍一致', () => {
    const r = P.match(ocr({ slipNumber: 10, ganzhi: '乙未', lines: ['花開結子一半□', '可惜今年汝虛度', '漸漸日落西山去', '勸君不用向前途'] }));
    T.eq(r.kind, 'consistent'); T.eq(r.slipId, 10);
  });

  await T.check('conflict：干支不合（籤紙第 12 籤，干支乙未是第 10 籤）', () => {
    const r = P.match(ocr({ slipNumber: 12, ganzhi: '乙未' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(r.notes.includes(TX.conflictFields.ganzhi(12, '乙未', 10)), JSON.stringify(r.notes));
    T.ok(hasNote(r, '籤紙印第 12 籤，但干支乙未對應的是第 10 籤'));
  });
  await T.check('conflict：籤號與干支一致，但詩句是別首', () => {
    const r = P.match(ocr({ slipNumber: 12, ganzhi: '乙亥', lines: slip(10).lines.slice() }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(hasNote(r, '籤號與干支一致，但詩句與六十甲子籤第 12 籤差異很大'), JSON.stringify(r.notes));
    T.eq(r.tradition, '60jiazi', '干支定出籤系');
    T.ok(hasNote(r, '第 10 籤'), '應提到詩句較接近第 10 籤');
  });
  await T.check('conflict：只有籤號與詩句，詩句不合', () => {
    const r = P.match(ocr({ slipNumber: 5, lines: slip(40).lines.slice() }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null); T.eq(r.tradition, null);
    // 3d：沒有籤系線索時，兩套的第 5 籤都比過
    T.ok(hasNote(r, '詩句與六十甲子籤、關帝一百籤的第 5 籤都差異很大'), JSON.stringify(r.notes));
    T.ok(hasNote(r, '詩句較接近六十甲子籤第 40 籤'), JSON.stringify(r.notes));
  });
  await T.check('conflict：干支不是合法干支也當矛盾', () => {
    const r = P.match(ocr({ slipNumber: 12, ganzhi: '甲丑' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(hasNote(r, '甲丑'));
  });
  await T.check('conflict：沒籤號，最高分介於 0.5 與 0.8 之間，列出最接近的候選', () => {
    // 第 1 籤 28 字改掉 9 字：相似度 19/28 ≈ 0.68
    const r = P.match(ocr({ lines: ['日出便見風雲散', '光明清淨照世間', '一一一一一一一', '一一保平安'] }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(r.candidates.length >= 1 && r.candidates.length <= 3);
    T.eq(r.candidates[0].slipId, 1);
    T.ok(r.candidates[0].score >= 0.5 && r.candidates[0].score < 0.8);
    T.ok(r.candidates.every(c => c.score >= 0.5));
  });

  await T.check('poemMatch：沒籤號，整首相符（第 12 籤，分列不同、有標點）', () => {
    const r = P.match(ocr({ lines: ['長江風浪漸漸靜，于今得進可安寧。', '必有貴人相扶助，凶事脫出見太平。'] }));
    T.eq(r.kind, 'poemMatch'); T.eq(r.slipId, null);
    T.deepEq(r.candidates, [{ tradition: '60jiazi', slipId: 12, score: 1 }]);
    T.ok(r.notes.includes(TX.fromPoem) || hasNote(r, TX.fromPoem));
  });
  await T.check('poemMatch：異體字與少數錯字仍 ≥ 0.8；候選依分數排序、最多 3 個', () => {
    const r = P.match(ocr({ lines: ['日出便見風雲散', '光明清淨照世間', '一向前途通大道', '萬事清吉保平□'] }));
    T.eq(r.kind, 'poemMatch'); T.eq(r.candidates[0].slipId, 1);
    T.ok(r.candidates[0].score >= 0.8 && r.candidates.length <= 3);
    for (let i = 1; i < r.candidates.length; i++) T.ok(r.candidates[i - 1].score >= r.candidates[i].score);
  });
  await T.check('poemMatch 候選排序：同分籤號小者先（直接檢查排序規則）', () => {
    const c = P.rank([{ slipId: 9, score: 0.9 }, { slipId: 3, score: 0.9 }, { slipId: 5, score: 1 }, { slipId: 1, score: 0.85 }]);
    T.deepEq(c.map(x => x.slipId), [5, 3, 9, 1]);
  });

  await T.check('other：traditionLabel 觀音靈籤（即使籤號在 1–60）', () => {
    const r = P.match(ocr({ slipNumber: 12, ganzhi: '乙亥', lines: ['第一句詩'], traditionLabel: '觀音靈籤' }));
    T.eq(r.kind, 'other'); T.eq(r.slipId, null); T.deepEq(r.candidates, []);
    T.ok(r.notes.includes(TX.notes.otherFillUser), '有詩句要說明會填入自貼原文');
  });
  await T.check('other：其他籤系名稱各關鍵字（3d：關帝、關聖、雷雨改為關帝一百籤線索，不判 other）', () => {
    ['觀音靈籤', '六十四首', '一百首', '百首籤詩'].forEach(l => {
      T.eq(P.match(ocr({ slipNumber: 3, traditionLabel: l })).kind, 'other', l);
    });
    ['關帝靈籤', '關聖帝君籤', '雷雨師一百籤', '關帝一百籤'].forEach(l => {
      const r = P.match(ocr({ slipNumber: 3, traditionLabel: l }));
      T.eq(r.kind, 'consistent', l); T.eq(r.tradition, 'guandi100', l); T.eq(r.slipId, 3, l);
    });
  });
  await T.check('other：籤號超過 100；沒有詩句時不提自貼原文（3d：61–100 改判 conflict，見關帝一百籤段）', () => {
    const r = P.match(ocr({ slipNumber: 101 }));
    T.eq(r.kind, 'other'); T.eq(r.slipId, null); T.eq(r.tradition, null);
    T.ok(!r.notes.includes(TX.notes.otherFillUser));
    T.ok(hasNote(r, '超出六十甲子籤的 60 首與關帝一百籤的 100 首'), JSON.stringify(r.notes));
    T.eq(P.match(ocr({ slipNumber: 200, lines: slip(1).lines.slice() })).kind, 'other');
  });
  await T.check('other：沒籤號且詩句與 60 首都不相符（< 0.5）', () => {
    const r = P.match(ocr({ lines: ['床前明月光', '疑是地上霜', '舉頭望明月', '低頭思故鄉'] }));
    T.eq(r.kind, 'other'); T.eq(r.slipId, null);
    T.ok(r.notes.includes(TX.notes.otherFillUser));
  });

  await T.check('unreadable：readable:false；沒詩句也沒籤號', () => {
    const r = P.match(ocr({ readable: false }));
    T.eq(r.kind, 'unreadable'); T.eq(r.slipId, null); T.deepEq(r.candidates, []);
    T.eq(P.match(ocr({ ganzhi: '甲丑' })).kind, 'unreadable', '只讀到不合法的干支');
    T.eq(P.match(ocr({ lines: ['，。', ' '] })).kind, 'unreadable', '只有標點空白算沒有詩句');
  });
  await T.check('unreadable 優先於 other；null 與缺欄位穩健處理', () => {
    T.eq(P.match(ocr({ readable: false, traditionLabel: '觀音靈籤' })).kind, 'unreadable');
    T.eq(P.match(null).kind, 'unreadable');
    T.eq(P.match({}).kind, 'unreadable');
    T.eq(P.match(ocr({ lines: null, slipNumber: null })).kind, 'unreadable');
    const r7 = P.match(ocr({ slipNumber: 7, lines: [null, '風'] }));
    T.eq(r7.kind, 'conflict', 'null 列略過，剩「風」與第 7 籤差異很大'); T.eq(r7.slipId, null);
  });
  await T.check('沒籤號時干支交叉檢查：詩句相符但干支指向別首或不合法，判 conflict', () => {
    // 詩句是第 12 籤，干支乙未是第 10 籤
    const r = P.match(ocr({ ganzhi: '乙未', lines: slip(12).lines.slice() }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(r.notes.includes(TX.conflictFields.ganzhiPoem('乙未', '六十甲子籤', 12, 10)), JSON.stringify(r.notes));
    const r2 = P.match(ocr({ ganzhi: '甲丑', lines: slip(12).lines.slice() }));
    T.eq(r2.kind, 'conflict'); T.eq(r2.slipId, null);
    T.ok(r2.notes.includes(TX.conflictFields.ganzhiPoemInvalid('甲丑', '六十甲子籤', 12)), JSON.stringify(r2.notes));
  });
  await T.check('沒籤號時干支交叉檢查：干支相符仍為 poemMatch，候選只留干支相符者', () => {
    const r = P.match(ocr({ ganzhi: '乙亥', lines: slip(12).lines.slice() }));
    T.eq(r.kind, 'poemMatch');
    T.deepEq(r.candidates, [{ tradition: '60jiazi', slipId: 12, score: 1 }]);
  });
  await T.check('只讀到干支（沒籤號、沒詩句）：conflict，候選列該首 score:null，不預填', () => {
    const r = P.match(ocr({ ganzhi: '乙亥', traditionLabel: '六十甲子籤' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.deepEq(r.candidates, [{ tradition: '60jiazi', slipId: 12, score: null }]);
    T.ok(hasNote(r, '干支乙亥對應六十甲子籤第 12 籤，僅供參考'), JSON.stringify(r.notes)); // 3d Task 8：補籤系名，與宮位那句對稱
    // 詩句列全是讀不到記號，也算只讀到干支
    const r2 = P.match(ocr({ ganzhi: '乙亥', lines: ['□□□□□□□', '○○◎◎'] }));
    T.eq(r2.kind, 'conflict'); T.deepEq(r2.candidates, [{ tradition: '60jiazi', slipId: 12, score: null }]);
  });
  await T.check('有詩句的定義：全是 □、○、◎（加標點空白）的列不算詩句', () => {
    T.eq(P.match(ocr({ lines: ['□□□□□□□', '○ ○，◎。'] })).kind, 'unreadable');
    // 籤號＋只有記號列：等於只讀到籤號 → conflict（不提詩句）
    const r = P.match(ocr({ slipNumber: 33, lines: ['□□□□□□□', '◎◎◎'] }));
    T.eq(r.kind, 'conflict');
    T.ok(!r.notes.some(x => x.indexOf('詩句') >= 0), JSON.stringify(r.notes));
    // 籤號＋干支＋只有記號列 → consistent，說明寫沒有讀到詩句
    const r2 = P.match(ocr({ slipNumber: 33, ganzhi: '己巳', lines: ['□□□'] }));
    T.eq(r2.kind, 'consistent'); T.ok(hasNote(r2, '沒有讀到詩句'), JSON.stringify(r2.notes));
    // 記號列不算詩句，也不拉低相似度
    const r3 = P.match(ocr({ lines: slip(12).lines.concat(['○○○○○○○']) }));
    T.eq(r3.kind, 'poemMatch'); T.deepEq(r3.candidates, [{ tradition: '60jiazi', slipId: 12, score: 1 }]);
  });
  await T.check('讀不到記號：○、◎ 與 □ 同樣當一個讀不到的字', () => {
    T.eq(P.normalize('第三○◎詩'), '第三□□詩');
    T.eq(P.similarity('日○便見', '日□便見'), 1);
    T.deepEq(P.diffChars('日◎', '日出').map(x => x.same), [true, false]);
  });
  await T.check('邊界：相似度剛好 0.8、剛好 0.5、略低於 0.5（第 1 籤 28 字加多餘的字）', () => {
    const poem = slip(1).lines.join('');
    const pad = k => poem + '一'.repeat(k);
    T.eq(Array.from(poem).length, 28);
    T.eq(P.similarity(pad(7), poem), 0.8, '28／35');
    T.eq(P.similarity(pad(28), poem), 0.5, '28／56');
    T.ok(P.similarity(pad(29), poem) < 0.5, '28／57');
    // 剛好 0.8：有籤號 → consistent；沒籤號 → poemMatch
    const c = P.match(ocr({ slipNumber: 1, lines: [pad(7)] }));
    T.eq(c.kind, 'consistent'); T.eq(c.slipId, 1);
    const pm = P.match(ocr({ lines: [pad(7)] }));
    T.eq(pm.kind, 'poemMatch'); T.deepEq(pm.candidates, [{ tradition: '60jiazi', slipId: 1, score: 0.8 }]);
    // 剛好 0.5：conflict
    const cf = P.match(ocr({ lines: [pad(28)] }));
    T.eq(cf.kind, 'conflict'); T.eq(cf.candidates[0].slipId, 1); T.eq(cf.candidates[0].score, 0.5);
    // 略低於 0.5：other
    T.eq(P.match(ocr({ lines: [pad(29)] })).kind, 'other');
  });
  await T.check('邊界：籤號 60 判 consistent，61 判 other', () => {
    const r = P.match(ocr({ slipNumber: 60, ganzhi: '癸亥' }));
    T.eq(r.kind, 'consistent'); T.eq(r.slipId, 60);
    T.eq(P.match(ocr({ slipNumber: 61, ganzhi: '癸亥' })).kind, 'other');
  });
  await T.check('conflict 的「籤號欄先留空」只在 results 出現一次，notes 不重複', () => {
    [ocr({ slipNumber: 12, ganzhi: '乙未' }), ocr({ slipNumber: 33 }), ocr({ ganzhi: '乙亥' }),
      ocr({ lines: [slip(1).lines.join('') + '一'.repeat(20)] })].forEach(o => {
      const r = P.match(o);
      T.eq(r.kind, 'conflict');
      T.ok(!r.notes.some(x => x.indexOf('籤號欄先留空') >= 0), JSON.stringify(r.notes));
    });
    T.ok(TX.results.conflict.indexOf('籤號欄先留空') >= 0);
    T.ok(!('conflictBlank' in TX.notes));
  });

  await T.check('match 每種結果都有 notes 字串陣列', () => {
    [ocr({ slipNumber: 1 }), ocr({ slipNumber: 1, ganzhi: '乙丑' }), ocr({ lines: slip(2).lines.slice() }),
      ocr({ slipNumber: 99 }), ocr({ readable: false })].forEach(o => {
      const r = P.match(o);
      T.ok(Array.isArray(r.notes) && r.notes.length > 0 && r.notes.every(x => typeof x === 'string' && x.length > 0), r.kind);
      T.deepEq(Object.keys(r), ['kind', 'tradition', 'slipId', 'candidates', 'notes']);
    });
  });

  // ── 3d：關帝一百籤（兩套籤系一起比）──
  const G = '關帝一百籤', J60 = '六十甲子籤';
  await T.check('關帝 consistent：籤號＋宮位＋詩句、籤號＋宮位、籤號＋詩句（61–100 與 1–60）、籤系名稱；說明只講核對到的欄位', () => {
    const all = P.match(ocr({ slipNumber: 88, palace: '壬辛', lines: gslip(88).lines.slice(), traditionLabel: G }));
    T.eq(all.kind, 'consistent'); T.eq(all.tradition, 'guandi100'); T.eq(all.slipId, 88); T.deepEq(all.candidates, []);
    T.ok(hasNote(all, '標示為關帝一百籤') && hasNote(all, '籤號、宮位與詩句一致'), JSON.stringify(all.notes));
    T.ok(!all.notes.some(x => x.indexOf('沒有讀到') >= 0));
    const pal = P.match(ocr({ slipNumber: 88, palace: '壬辛' }));
    T.eq(pal.kind, 'consistent'); T.eq(pal.tradition, 'guandi100'); T.eq(pal.slipId, 88);
    T.ok(hasNote(pal, '籤號與宮位一致') && hasNote(pal, '沒有讀到詩句'), JSON.stringify(pal.notes));
    T.ok(!pal.notes.some(x => /詩句[^；。]*一致/.test(x)), '沒核對詩句，不可說詩句一致');
    const p75 = P.match(ocr({ slipNumber: 75, lines: gslip(75).lines.slice() }));
    T.eq(p75.kind, 'consistent'); T.eq(p75.tradition, 'guandi100'); T.eq(p75.slipId, 75);
    T.ok(hasNote(p75, '關帝一百籤版本：籤號與詩句一致') && hasNote(p75, '沒有讀到宮位'), JSON.stringify(p75.notes));
    T.ok(!p75.notes.some(x => /宮位[^；。]*一致/.test(x)), '沒核對宮位，不可說宮位一致');
    const p12 = P.match(ocr({ slipNumber: 12, lines: gslip(12).lines.slice() }));
    T.eq(p12.kind, 'consistent'); T.eq(p12.tradition, 'guandi100', '1–60 由詩句決定籤系'); T.eq(p12.slipId, 12);
    const j12 = P.match(ocr({ slipNumber: 12, lines: slip(12).lines.slice() }));
    T.eq(j12.kind, 'consistent'); T.eq(j12.tradition, '60jiazi', '同號六十甲子詩句取六十甲子'); T.eq(j12.slipId, 12);
    const lab = P.match(ocr({ slipNumber: 5, traditionLabel: '關聖帝君靈籤' }));
    T.eq(lab.kind, 'consistent'); T.eq(lab.tradition, 'guandi100'); T.eq(lab.slipId, 5);
    T.ok(hasNote(lab, '籤系名稱「關聖帝君靈籤」屬關帝一百籤') && hasNote(lab, '沒有讀到宮位與詩句'), JSON.stringify(lab.notes));
    T.ok(!lab.notes.some(x => x.indexOf('一致') >= 0), '只有籤系線索時不說一致');
    // 六十甲子的結果也帶 tradition
    T.eq(P.match(ocr({ slipNumber: 33, ganzhi: '己巳' })).tradition, '60jiazi');
  });
  await T.check('label「關帝一百籤」不判 other（「一百」單獨不算其他籤系）；「觀音一百首」仍是 other', () => {
    const r = P.match(ocr({ slipNumber: 1, traditionLabel: G }));
    T.eq(r.kind, 'consistent'); T.eq(r.tradition, 'guandi100');
    T.eq(P.match(ocr({ slipNumber: 1, traditionLabel: '觀音一百首' })).kind, 'other');
    T.eq(P.match(ocr({ lines: gslip(3).lines.slice(), traditionLabel: G })).kind, 'poemMatch');
    T.deepEq(P.LABEL_HINTS.map(h => h[1]), ['guandi100', '60jiazi', 'other']);
  });
  await T.check('籤號 61–100 沒有其他線索：conflict，候選列關帝該首（score:null），不預填', () => {
    [77, 99, 61].forEach(n => {
      const r = P.match(ocr({ slipNumber: n }));
      T.eq(r.kind, 'conflict', String(n)); T.eq(r.slipId, null); T.eq(r.tradition, null);
      T.deepEq(r.candidates, [{ tradition: 'guandi100', slipId: n, score: null }]);
      T.deepEq(r.notes, [TX.notes.onlyNumber([G]), TX.notes.onlyNumberRef(G, n)]);
      T.ok(hasNote(r, '只讀到籤號，無法確認是關帝一百籤'), JSON.stringify(r.notes));
    });
    // 有六十甲子線索（干支、籤系名稱）時 61–100 超出 60 首 → other
    T.eq(P.match(ocr({ slipNumber: 77, ganzhi: '甲子' })).kind, 'other');
    const o = P.match(ocr({ slipNumber: 77, traditionLabel: J60 }));
    T.eq(o.kind, 'other'); T.ok(hasNote(o, '超出六十甲子籤的 60 首'), JSON.stringify(o.notes));
  });
  await T.check('宮位不合：籤號 88 讀到宮位甲甲（第 1 籤）判 conflict；宮位相符但詩句是別首也 conflict', () => {
    const r = P.match(ocr({ slipNumber: 88, palace: '甲甲' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null); T.eq(r.tradition, 'guandi100');
    T.ok(r.notes.includes(TX.conflictFields.palace(88, '甲甲', G, 1)), JSON.stringify(r.notes));
    T.ok(hasNote(r, '籤紙印第 88 籤，但宮位甲甲對應的是關帝一百籤第 1 籤'));
    const r2 = P.match(ocr({ slipNumber: 88, palace: '壬辛', lines: gslip(1).lines.slice(), traditionLabel: G }));
    T.eq(r2.kind, 'conflict'); T.eq(r2.slipId, null);
    T.ok(hasNote(r2, '籤號與宮位一致，但詩句與關帝一百籤第 88 籤差異很大') && hasNote(r2, '詩句較接近關帝一百籤第 1 籤'), JSON.stringify(r2.notes));
    T.deepEq(r2.candidates[0], { tradition: 'guandi100', slipId: 1, score: 1 });
    // 宮位與詩句都不合
    const r3 = P.match(ocr({ slipNumber: 88, palace: '甲甲', lines: gslip(1).lines.slice() }));
    T.eq(r3.kind, 'conflict'); T.ok(hasNote(r3, '詩句也與關帝一百籤第 88 籤差異很大'), JSON.stringify(r3.notes));
  });
  await T.check('關帝 conflict：標示關帝卻讀到干支、同時讀到干支與宮位、詩句兩套都對不上', () => {
    const fm = P.match(ocr({ slipNumber: 3, traditionLabel: G, ganzhi: '甲子' }));
    T.eq(fm.kind, 'conflict'); T.ok(hasNote(fm, '讀到干支甲子，但關帝一百籤沒有干支'), JSON.stringify(fm.notes));
    const fm2 = P.match(ocr({ slipNumber: 3, traditionLabel: J60, palace: '甲甲' }));
    T.eq(fm2.kind, 'conflict'); T.ok(hasNote(fm2, '讀到宮位甲甲，但六十甲子籤沒有宮位'), JSON.stringify(fm2.notes));
    const both = P.match(ocr({ slipNumber: 3, ganzhi: '甲子', palace: '甲甲' }));
    T.eq(both.kind, 'conflict'); T.eq(both.tradition, null);
    T.ok(hasNote(both, '同時讀到干支甲子與宮位甲甲，無法確認是哪一套籤系'), JSON.stringify(both.notes));
    const none = P.match(ocr({ slipNumber: 90, lines: slip(5).lines.slice() }));
    T.eq(none.kind, 'conflict'); T.eq(none.tradition, null);
    T.ok(hasNote(none, '籤紙印第 90 籤，但詩句與關帝一百籤的第 90 籤差異很大') && hasNote(none, '詩句較接近六十甲子籤第 5 籤'), JSON.stringify(none.notes));
  });
  await T.check('只讀到宮位（沒籤號、沒詩句）：conflict，候選列關帝該首 score:null，不預填', () => {
    const r = P.match(ocr({ palace: '壬辛' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.deepEq(r.candidates, [{ tradition: 'guandi100', slipId: 88, score: null }]);
    T.ok(hasNote(r, '宮位壬辛對應關帝一百籤第 88 籤，僅供參考'), JSON.stringify(r.notes));
    const r2 = P.match(ocr({ palace: '甲甲', traditionLabel: G, lines: ['□□□'] }));
    T.eq(r2.kind, 'conflict'); T.deepEq(r2.candidates, [{ tradition: 'guandi100', slipId: 1, score: null }]);
  });
  await T.check('關帝 poemMatch：沒籤號，詩句相符（含宮位相符、籤系名稱、少數錯字），候選帶 tradition', () => {
    const r = P.match(ocr({ lines: gslip(88).lines.slice() }));
    T.eq(r.kind, 'poemMatch'); T.eq(r.tradition, null); T.eq(r.slipId, null);
    T.deepEq(r.candidates, [{ tradition: 'guandi100', slipId: 88, score: 1 }]);
    T.ok(r.notes.includes(TX.notes.poemMatch(G, 88)), JSON.stringify(r.notes));
    const ls = gslip(1).lines.slice(); ls[0] = '□' + Array.from(ls[0]).slice(1).join('');
    const r2 = P.match(ocr({ lines: ls, palace: '甲甲', traditionLabel: '關帝靈籤' }));
    T.eq(r2.kind, 'poemMatch'); T.eq(r2.candidates.length, 1);
    T.eq(r2.candidates[0].tradition, 'guandi100'); T.eq(r2.candidates[0].slipId, 1); T.ok(r2.candidates[0].score >= 0.8);
  });
  await T.check('關帝 conflict（沒籤號）：詩句相符但宮位指向別首；籤系名稱與詩句的籤系不同', () => {
    const r = P.match(ocr({ lines: gslip(88).lines.slice(), palace: '甲甲' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(r.notes.includes(TX.conflictFields.palacePoem('甲甲', G, 88, 1)), JSON.stringify(r.notes));
    T.deepEq(r.candidates, [{ tradition: 'guandi100', slipId: 88, score: 1 }]);
    const r2 = P.match(ocr({ lines: slip(12).lines.slice(), traditionLabel: G }));
    T.eq(r2.kind, 'conflict');
    T.ok(r2.notes.includes(TX.conflictFields.labelPoem(G, G, J60, 12)), JSON.stringify(r2.notes));
    // 干支讀到，但詩句是關帝的
    const r3 = P.match(ocr({ lines: gslip(88).lines.slice(), ganzhi: '乙亥' }));
    T.eq(r3.kind, 'conflict');
    T.ok(r3.notes.includes(TX.conflictFields.ganzhiPoem('乙亥', G, 88, 12)), JSON.stringify(r3.notes));
  });
  await T.check('兩套詩句候選：一半六十甲子第 1 籤、一半關帝第 1 籤，候選兩套都列並標籤系', () => {
    const half = Array.from(slip(1).lines.join('')).slice(0, 14).join('') + Array.from(gslip(1).lines.join('')).slice(14).join('');
    const r = P.match(ocr({ lines: [half] }));
    T.eq(r.kind, 'conflict');
    const tags = r.candidates.map(c => c.tradition + ':' + c.slipId);
    T.ok(tags.indexOf('60jiazi:1') >= 0 && tags.indexOf('guandi100:1') >= 0, JSON.stringify(r.candidates));
    T.ok(r.candidates.every(c => c.score >= 0.5 && c.score < 0.8));
    const top = r.candidates[0];
    T.ok(r.notes.includes(TX.conflictFields.nearest(top.tradition === 'guandi100' ? G : J60, top.slipId)), JSON.stringify(r.notes));
    // 排序：同分同號依籤系清單順序
    T.deepEq(P.rank([{ tradition: 'guandi100', slipId: 3, score: 0.9 }, { tradition: '60jiazi', slipId: 3, score: 0.9 }]).map(c => c.tradition), ['60jiazi', 'guandi100']);
  });
  await T.check('關帝 other：籤號超過 100、詩句兩套都不相符、超出六十甲子 60 首', () => {
    const r = P.match(ocr({ slipNumber: 101, traditionLabel: G }));
    T.eq(r.kind, 'other'); T.ok(hasNote(r, '超出六十甲子籤的 60 首與關帝一百籤的 100 首'), JSON.stringify(r.notes));
    const r2 = P.match(ocr({ traditionLabel: G, lines: ['床前明月光', '疑是地上霜', '舉頭望明月', '低頭思故鄉'] }));
    T.eq(r2.kind, 'other'); T.ok(r2.notes.includes(TX.notes.otherPoem([J60, G])) && r2.notes.includes(TX.notes.otherFillUser), JSON.stringify(r2.notes));
    T.eq(P.match(ocr({ slipNumber: 150, palace: '甲甲' })).kind, 'other');
  });
  await T.check('關帝 unreadable：readable:false 即使有宮位與籤系；只有籤系名稱或籤題', () => {
    T.eq(P.match(ocr({ readable: false, palace: '甲甲', traditionLabel: G })).kind, 'unreadable');
    T.eq(P.match(ocr({ traditionLabel: G, slipTitle: '漢高祖入關' })).kind, 'unreadable');
  });
  await T.check('辨識稿 8 鍵（舊紀錄）與 12 鍵都能比對；12 鍵的等第、判語、籤題不影響比對', () => {
    const o8 = ocr({ slipNumber: 12, ganzhi: '乙亥' });
    T.deepEq(Object.keys(o8).length, 8);
    const o12 = Object.assign(ocr({ slipNumber: 12, ganzhi: '乙亥' }), { grade: '上上', matters: ['求財：可得'], palace: null, slipTitle: '某籤題' });
    T.deepEq(P.match(o12), P.match(o8));
  });
  await T.check('createQian 的 slip.photo：舊 8 鍵 ocr 照收；12 鍵照收；只帶一部分 12 鍵或 12 鍵不合格丟錯', () => {
    const NOW = '2026-12-02T03:00:00.000Z';
    const base = { question: '測試：辨識稿形狀', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', now: NOW };
    const mk = o => GG.reading.createQian(Object.assign({}, base, { qian: { mode: 'temple', tradition: '60jiazi', slipId: 12, matches: true,
      photo: { recognizedAt: NOW, ocr: o, matchKind: 'consistent' } } }));
    const o8 = ocr({ slipNumber: 12, ganzhi: '乙亥' });
    T.deepEq(mk(o8).slip.photo.ocr, o8, '舊 8 鍵');
    const o12 = Object.assign(ocr({ slipNumber: 12, ganzhi: '乙亥' }), { grade: '上上', matters: ['求財：可得'], palace: null, slipTitle: null });
    T.deepEq(mk(o12).slip.photo.ocr, o12, '12 鍵');
    T.throws(() => mk(Object.assign(ocr({ slipNumber: 12 }), { grade: '上上' })), '只帶 grade');
    T.throws(() => mk(Object.assign({}, o12, { palace: '甲子' })), '宮位不合法');
    T.throws(() => mk(Object.assign({}, o12, { matters: ['求財\t可得'] })), '判語有控制字元');
  });

  await T.check('diffChars：逐字標出與原文相同與否（LCS 對齊）', () => {
    T.deepEq(P.diffChars('日出便見', '日出便見'), [{ ch: '日', same: true }, { ch: '出', same: true }, { ch: '便', same: true }, { ch: '見', same: true }]);
    T.deepEq(P.diffChars('日入便見', '日出便見').map(x => x.same), [true, false, true, true]);
    T.deepEq(P.diffChars('日出見', '日出便見').map(x => x.same), [true, true, true], '少字：辨識稿剩下的字都對得上');
    T.deepEq(P.diffChars('日出出便見', '日出便見').map(x => x.same).filter(x => !x).length, 1, '多一字');
    T.deepEq(P.diffChars('于今台灣', '于今臺灣').map(x => x.same), [true, true, true, true], '異體字算相同');
    T.deepEq(P.diffChars('日出，便見', '日出便見').map(x => x.ch).join(''), '日出，便見', '保留原字');
    T.deepEq(P.diffChars('日出，便見', '日出便見').map(x => x.same), [true, true, true, true, true], '標點不算差異');
    T.deepEq(P.diffChars('', '日出'), []);
    T.deepEq(P.diffChars('日□', '日出').map(x => x.same), [true, false]);
  });

  await T.check('PHOTO_TEXT：按鈕、狀態、五種結果、錯誤訊息、模板都有', () => {
    ['photo', 'rotate', 'send', 'retake', 'cancel'].forEach(k => T.ok(typeof TX.buttons[k] === 'string' && TX.buttons[k], 'buttons.' + k));
    T.eq(TX.buttons.photo, '拍照辨識'); T.eq(TX.buttons.rotate, '轉 90 度'); T.eq(TX.buttons.send, '送出辨識');
    T.eq(TX.buttons.retake, '重拍'); T.eq(TX.buttons.cancel, '取消');
    ['processing', 'recognizing'].forEach(k => T.ok(typeof TX.status[k] === 'string' && TX.status[k], 'status.' + k));
    ['consistent', 'conflict', 'poemMatch', 'other', 'unreadable'].forEach(k => T.ok(typeof TX.results[k] === 'string' && TX.results[k], 'results.' + k));
    ['decode', 'tooLarge', 'network', 'rotation', 'rejected', 'invalid', 'quota', 'decodeLarge'].forEach(k => T.ok(typeof TX.errors[k] === 'string' && TX.errors[k], 'errors.' + k));
    T.eq(TX.fromPoem, '由詩句比對推得');
    T.eq(TX.unconfirmed, '未確認');
    T.eq(TX.conflictFields.ganzhi(12, '乙未', 10), '籤紙印第 12 籤，但干支乙未對應的是第 10 籤');
    T.eq(TX.conflictFields.poem(12, true), '籤號與干支一致，但詩句與第 12 籤差異很大');
    const all = JSON.stringify(TX);
    T.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(all), '不用 emoji');
  });

  // ── prepare（縮圖、旋轉、重新編碼去 EXIF）與 hasExif ──
  // 合成圖：左半紅、右半藍，用來確認旋轉方向（順時針）。
  const mkBlob = (w, h, type) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), half = Math.floor(w / 2);
    g.fillStyle = '#d00'; g.fillRect(0, 0, half, h);
    g.fillStyle = '#00d'; g.fillRect(half, 0, w - half, h);
    return new Promise(res => c.toBlob(res, type || 'image/jpeg', 0.9));
  };
  const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer());
  // 在 SOI（FF D8）之後插入一段 APP1 Exif 區段：Exif\0\0＋最小的大端 TIFF 檔頭（0 個欄位）。
  const withExif = bytes => {
    const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0x00, 0x2A, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0];
    const len = payload.length + 2;
    const seg = [0xFF, 0xE1, len >> 8, len & 255].concat(payload);
    const out = new Uint8Array(bytes.length + seg.length);
    out.set(bytes.subarray(0, 2), 0); out.set(seg, 2); out.set(bytes.subarray(2), 2 + seg.length);
    return out;
  };
  const exifBlob = async (w, h) => new Blob([withExif(await bytesOf(await mkBlob(w, h)))], { type: 'image/jpeg' });
  const b64bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const decodeOut = r => createImageBitmap(new Blob([b64bytes(r.data)], { type: 'image/jpeg' }));
  const px = (bmp, x, y) => {
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    return g.getImageData(x, y, 1, 1).data;
  };
  const isRed = p => p[0] > 150 && p[2] < 100, isBlue = p => p[2] > 150 && p[0] < 100;

  await T.check('hasExif：合成的 APP1 Exif 區段認得出來；一般 canvas JPEG、非 JPEG、XMP 的 APP1 不算', async () => {
    const plain = await bytesOf(await mkBlob(40, 30));
    T.eq(plain[0], 0xFF); T.eq(plain[1], 0xD8);
    T.eq(P.hasExif(plain), false, 'canvas 直接輸出的 JPEG 沒有 EXIF');
    T.eq(P.hasExif(withExif(plain)), true);
    T.eq(P.hasExif(await bytesOf(await exifBlob(40, 30))), true);
    const xmp = withExif(plain); xmp.set([0x68, 0x74, 0x74, 0x70, 0x3A, 0x2F], 6);
    T.eq(P.hasExif(xmp), false, 'APP1 但不是 Exif');
    T.eq(P.hasExif(await bytesOf(await mkBlob(40, 30, 'image/png'))), false, 'PNG');
    T.eq(P.hasExif(new Uint8Array(0)), false); T.eq(P.hasExif(new Uint8Array([0xFF, 0xD8])), false);
    T.eq(P.hasExif(null), false);
  });

  await T.check('prepare：含 EXIF 的大圖縮到長邊 1600、重新編碼成 JPEG、EXIF 去掉', async () => {
    const src = await exifBlob(2000, 1000);
    T.eq(P.hasExif(await bytesOf(src)), true, '輸入確實有 EXIF');
    const r = await P.prepare(src, 0);
    T.eq(r.ok, true, String(r.error));
    T.deepEq(Object.keys(r).sort(), ['bytes', 'data', 'height', 'ok', 'width']);
    T.eq(r.width, 1600); T.eq(r.height, 800);
    T.ok(/^[A-Za-z0-9+/]+={0,2}$/.test(r.data) && r.data.length % 4 === 0, 'base64');
    T.ok(r.data.indexOf('/9j/') === 0, 'JPEG 檔頭');
    const out = b64bytes(r.data);
    T.eq(out.length, r.bytes); T.ok(r.bytes >= 1 && r.bytes <= 1500000, 'bytes ' + r.bytes);
    T.eq(P.hasExif(out), false, '輸出沒有 EXIF');
    const bmp = await decodeOut(r);
    T.eq(bmp.width, 1600); T.eq(bmp.height, 800);
    T.ok(isRed(px(bmp, 100, 400)) && isBlue(px(bmp, 1500, 400)), '沒旋轉：左紅右藍');
  });

  await T.check('prepare：90／180／270 度順時針旋轉，90 與 270 寬高互換', async () => {
    const src = await exifBlob(2000, 1000);
    let r = await P.prepare(src, 90);
    T.eq(r.ok, true); T.eq(r.width, 800); T.eq(r.height, 1600);
    let bmp = await decodeOut(r);
    T.eq(bmp.width, 800); T.eq(bmp.height, 1600);
    T.ok(isRed(px(bmp, 400, 100)) && isBlue(px(bmp, 400, 1500)), '90 度：原本左邊轉到上面');
    T.eq(P.hasExif(b64bytes(r.data)), false);
    r = await P.prepare(src, 180);
    T.eq(r.width, 1600); T.eq(r.height, 800);
    bmp = await decodeOut(r);
    T.ok(isBlue(px(bmp, 100, 400)) && isRed(px(bmp, 1500, 400)), '180 度：左右對調');
    r = await P.prepare(src, 270);
    T.eq(r.width, 800); T.eq(r.height, 1600);
    bmp = await decodeOut(r);
    T.ok(isBlue(px(bmp, 400, 100)) && isRed(px(bmp, 400, 1500)), '270 度：原本左邊轉到下面');
  });

  await T.check('prepare：小圖不放大；直式長邊也縮到 1600；PNG 也輸出 JPEG', async () => {
    let r = await P.prepare(await mkBlob(300, 200), 0);
    T.eq(r.ok, true); T.eq(r.width, 300); T.eq(r.height, 200);
    r = await P.prepare(await mkBlob(300, 200), 90);
    T.eq(r.width, 200); T.eq(r.height, 300);
    r = await P.prepare(await mkBlob(1000, 2400), 0);
    T.eq(r.width, 667); T.eq(r.height, 1600);
    r = await P.prepare(await mkBlob(1600, 1600, 'image/png'), 0);
    T.eq(r.ok, true); T.eq(r.width, 1600); T.eq(r.height, 1600); T.ok(r.data.indexOf('/9j/') === 0, 'PNG 轉成 JPEG');
  });

  await T.check('prepare：不是圖片、空資料、不合法的旋轉角度都回錯誤', async () => {
    const E = TX.errors;
    for (const b of [new Blob(['not an image'], { type: 'text/plain' }), new Blob([], { type: 'image/jpeg' }),
      new Blob([new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3])], { type: 'image/jpeg' }), null, undefined, 'x']) {
      const r = await P.prepare(b, 0);
      T.deepEq(r, { ok: false, error: E.decode });
    }
    const img = await mkBlob(40, 30);
    for (const rot of [45, -90, 360, '90', NaN]) {
      const r = await P.prepare(img, rot);
      T.eq(r.ok, false, 'rotation ' + rot); T.eq(r.error, E.rotation);
    }
    T.eq((await P.prepare(img)).ok, true, '省略旋轉當 0');
  });

  await T.check('prepare：超過上限先降品質再試，仍超過回 tooLarge', async () => {
    const src = await exifBlob(2000, 1000);
    const first = await P.prepare(src, 0);
    const lower = await P.prepare(src, 0, { maxBytes: first.bytes - 1 });
    T.eq(lower.ok, true, '降到 0.7 後過關'); T.ok(lower.bytes < first.bytes, lower.bytes + ' < ' + first.bytes);
    T.eq(P.hasExif(b64bytes(lower.data)), false);
    T.deepEq(await P.prepare(src, 0, { maxBytes: 100 }), { ok: false, error: TX.errors.tooLarge });
    T.eq(P.MAX_BYTES, 1500000); T.eq(P.MAX_SIDE, 1600); T.deepEq(P.QUALITY, [0.85, 0.7]);
  });

  // 在 Exif 區段放一個 Orientation（0x0112）欄位。
  const withOrientation = (bytes, v) => {
    const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0x00, 0x2A, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, v, 0, 0, 0, 0, 0, 0];
    const len = payload.length + 2;
    const seg = [0xFF, 0xE1, len >> 8, len & 255].concat(payload);
    const out = new Uint8Array(bytes.length + seg.length);
    out.set(bytes.subarray(0, 2), 0); out.set(seg, 2); out.set(bytes.subarray(2), 2 + seg.length);
    return out;
  };
  const spyBitmap = async fn => {
    const orig = window.createImageBitmap, calls = [];
    window.createImageBitmap = function (b, o) { calls.push(o); return orig.apply(window, arguments); };
    try { await fn(); } finally { window.createImageBitmap = orig; }
    return calls;
  };

  await T.check('prepare：大圖用 createImageBitmap 的 resize 直接解碼到 1600 以內', async () => {
    let r;
    let calls = await spyBitmap(async () => { r = await P.prepare(await exifBlob(2000, 1000), 0); });
    T.eq(r.ok, true); T.eq(r.width, 1600); T.eq(r.height, 800);
    T.deepEq(calls[0], { resizeWidth: 1600, resizeHeight: 800, resizeQuality: 'high' }, 'JPEG');
    calls = await spyBitmap(async () => { r = await P.prepare(await mkBlob(1000, 2400, 'image/png'), 90); });
    T.eq(r.ok, true); T.eq(r.width, 1600); T.eq(r.height, 667);
    T.deepEq(calls[0], { resizeWidth: 667, resizeHeight: 1600, resizeQuality: 'high' }, 'PNG');
    calls = await spyBitmap(async () => { r = await P.prepare(await mkBlob(300, 200), 0); });
    T.eq(r.ok, true); T.eq(calls[0], undefined, '小圖不帶 resize');
    // EXIF 方向 5–8 會讓寬高對調，resize 的寬高不確定對應哪一邊，改成不帶 resize 解碼。
    const turned = new Blob([withOrientation(await bytesOf(await mkBlob(2000, 1000)), 6)], { type: 'image/jpeg' });
    calls = await spyBitmap(async () => { r = await P.prepare(turned, 0); });
    T.eq(r.ok, true); T.eq(calls[0], undefined, '方向 6 不帶 resize'); T.eq(Math.max(r.width, r.height), 1600);
    const upright = new Blob([withOrientation(await bytesOf(await mkBlob(2000, 1000)), 1)], { type: 'image/jpeg' });
    calls = await spyBitmap(async () => { r = await P.prepare(upright, 0); });
    T.eq(r.ok, true); T.deepEq(calls[0], { resizeWidth: 1600, resizeHeight: 800, resizeQuality: 'high' }, '方向 1');
  });

  await T.check('prepare：resize 解碼失敗退回一般解碼；大圖解碼失敗提示換一張或截圖縮小', async () => {
    const orig = window.createImageBitmap, origImage = window.Image;
    let r, n = 0;
    window.createImageBitmap = function (b, o) { n += 1; if (o) return Promise.reject(new Error('no resize')); return orig.apply(window, arguments); };
    try { r = await P.prepare(await exifBlob(2000, 1000), 0); } finally { window.createImageBitmap = orig; }
    T.eq(r.ok, true); T.eq(r.width, 1600); T.eq(n, 2, 'resize 失敗後再試一次不帶 resize');
    // 標頭讀得到、長邊超過 1600，但解碼全部失敗（例如記憶體不足）。
    const big = await exifBlob(2000, 1000);
    window.createImageBitmap = () => Promise.reject(new Error('oom'));
    window.Image = function () { const i = {}; setTimeout(() => i.onerror && i.onerror(new Error('decode')), 0); return i; };
    try { r = await P.prepare(big, 0); } finally { window.createImageBitmap = orig; window.Image = origImage; }
    T.deepEq(r, { ok: false, error: TX.errors.decodeLarge });
    T.ok(TX.errors.decodeLarge.indexOf('照片太大，請換一張或先截圖縮小') >= 0, TX.errors.decodeLarge);
  });

  await T.check('prepare：createImageBitmap 失敗時退回 <img>，object URL 用完 revoke', async () => {
    const orig = window.createImageBitmap, origRevoke = URL.revokeObjectURL, made = [], revoked = [];
    const origCreate = URL.createObjectURL;
    window.createImageBitmap = () => Promise.reject(new Error('no bitmap'));
    URL.createObjectURL = b => { const u = origCreate.call(URL, b); made.push(u); return u; };
    URL.revokeObjectURL = u => { revoked.push(u); return origRevoke.call(URL, u); };
    let r, bad;
    try {
      r = await P.prepare(await exifBlob(2000, 1000), 90);
      bad = await P.prepare(new Blob(['not an image'], { type: 'image/jpeg' }), 0);
    } finally {
      window.createImageBitmap = orig; URL.revokeObjectURL = origRevoke; URL.createObjectURL = origCreate;
    }
    T.eq(r.ok, true, String(r.error)); T.eq(r.width, 800); T.eq(r.height, 1600);
    T.eq(P.hasExif(b64bytes(r.data)), false);
    T.deepEq(bad, { ok: false, error: TX.errors.decode });
    T.eq(made.length, 2); T.deepEq(revoked, made, '每個 object URL 都 revoke');
  });
});
