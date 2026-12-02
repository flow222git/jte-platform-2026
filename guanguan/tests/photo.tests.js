// 拍照辨籤：正規化、相似度、確定性比對（五種判定）、逐字對齊、文案
T.suite('photo', async () => {
  const P = GG.photo, TX = GG.PHOTO_TEXT;
  const slip = n => GG.qian.find(GG.qian.TRADITION, GG.qian.VERSION, n);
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
  await T.check('consistent 需要六十甲子線索：只讀到籤號判 conflict，不預填', () => {
    const r = P.match(ocr({ slipNumber: 33 }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null); T.deepEq(r.candidates, []);
    T.ok(hasNote(r, '只讀到籤號，無法確認是六十甲子籤，請對照籤紙填寫'), JSON.stringify(r.notes));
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
    T.ok(hasNote(r, '籤號與干支一致，但詩句與第 12 籤差異很大'), JSON.stringify(r.notes));
    T.ok(hasNote(r, '第 10 籤'), '應提到詩句較接近第 10 籤');
  });
  await T.check('conflict：只有籤號與詩句，詩句不合', () => {
    const r = P.match(ocr({ slipNumber: 5, lines: slip(40).lines.slice() }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.ok(hasNote(r, '詩句與第 5 籤差異很大'));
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
    T.deepEq(r.candidates, [{ slipId: 12, score: 1 }]);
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
  await T.check('other：其他籤系名稱各關鍵字', () => {
    ['關帝靈籤', '關聖帝君籤', '雷雨師一百籤', '六十四首', '一百首', '百首籤詩'].forEach(l => {
      T.eq(P.match(ocr({ slipNumber: 3, traditionLabel: l })).kind, 'other', l);
    });
  });
  await T.check('other：籤號 61；沒有詩句時不提自貼原文', () => {
    const r = P.match(ocr({ slipNumber: 61 }));
    T.eq(r.kind, 'other'); T.eq(r.slipId, null);
    T.ok(!r.notes.includes(TX.notes.otherFillUser));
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
    T.ok(r.notes.includes(TX.conflictFields.ganzhiPoem('乙未', 12, 10)), JSON.stringify(r.notes));
    const r2 = P.match(ocr({ ganzhi: '甲丑', lines: slip(12).lines.slice() }));
    T.eq(r2.kind, 'conflict'); T.eq(r2.slipId, null);
    T.ok(r2.notes.includes(TX.conflictFields.ganzhiPoemInvalid('甲丑', 12)), JSON.stringify(r2.notes));
  });
  await T.check('沒籤號時干支交叉檢查：干支相符仍為 poemMatch，候選只留干支相符者', () => {
    const r = P.match(ocr({ ganzhi: '乙亥', lines: slip(12).lines.slice() }));
    T.eq(r.kind, 'poemMatch');
    T.deepEq(r.candidates, [{ slipId: 12, score: 1 }]);
  });
  await T.check('只讀到干支（沒籤號、沒詩句）：conflict，候選列該首 score:null，不預填', () => {
    const r = P.match(ocr({ ganzhi: '乙亥', traditionLabel: '六十甲子籤' }));
    T.eq(r.kind, 'conflict'); T.eq(r.slipId, null);
    T.deepEq(r.candidates, [{ slipId: 12, score: null }]);
    T.ok(hasNote(r, '干支乙亥對應第 12 籤，僅供參考'), JSON.stringify(r.notes));
    // 詩句列全是讀不到記號，也算只讀到干支
    const r2 = P.match(ocr({ ganzhi: '乙亥', lines: ['□□□□□□□', '○○◎◎'] }));
    T.eq(r2.kind, 'conflict'); T.deepEq(r2.candidates, [{ slipId: 12, score: null }]);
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
    T.eq(r3.kind, 'poemMatch'); T.deepEq(r3.candidates, [{ slipId: 12, score: 1 }]);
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
    T.eq(pm.kind, 'poemMatch'); T.deepEq(pm.candidates, [{ slipId: 1, score: 0.8 }]);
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
      T.deepEq(Object.keys(r), ['kind', 'slipId', 'candidates', 'notes']);
    });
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
    ['decode', 'tooLarge', 'unreadable', 'network'].forEach(k => T.ok(typeof TX.errors[k] === 'string' && TX.errors[k], 'errors.' + k));
    T.eq(TX.fromPoem, '由詩句比對推得');
    T.eq(TX.unconfirmed, '未確認');
    T.eq(TX.conflictFields.ganzhi(12, '乙未', 10), '籤紙印第 12 籤，但干支乙未對應的是第 10 籤');
    T.eq(TX.conflictFields.poem(12, true), '籤號與干支一致，但詩句與第 12 籤差異很大');
    const all = JSON.stringify(TX);
    T.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(all), '不用 emoji');
  });
});
