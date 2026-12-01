// 六爻納甲排盤核心:八宮世應、納甲、六親、六神、變爻、伏神、旬空、ruleTrace
// 參考值與範例盤見 .superpowers/sdd/najia/global-constraints.md。
T.suite('najia', async () => {
  const N = GG.najia;
  const H = GG.hex;
  const NT = GG.NAJIA_TABLES;
  const RELS = ['父母', '兄弟', '子孫', '官鬼', '妻財'];
  // 爻值:陽 7、陰 8;moving 指定的爻改成 9/6
  const linesOf = (binary, moving) => binary.split('').map((b, i) => {
    const mv = (moving || []).indexOf(i + 1) >= 0;
    return b === '1' ? (mv ? 9 : 7) : (mv ? 6 : 8);
  });
  const binOf = name => GG.HEXAGRAMS.list.filter(h => h.fullName === name)[0].binary;
  const dayP = (stem, branch, monthBranch) => ({ dayStem: stem, dayBranch: branch, monthBranch: monthBranch || '寅' });
  const row = l => l.stem + l.branch + l.element + l.relative;

  await T.check('palaceOf:64 卦各屬八宮之一,每宮 8 卦,與 NAJIA_TABLES.palaces 一致', () => {
    const count = {};
    GG.HEXAGRAMS.list.forEach(h => {
      const p = N.palaceOf(h.binary);
      T.ok(NT.palaceElement[p.palace], h.fullName + ' 宮名 ' + p.palace);
      count[p.palace] = (count[p.palace] || 0) + 1;
      const gi = NT.worldLine.generations.indexOf(p.generation);
      T.ok(gi >= 0, h.fullName + ' generation ' + p.generation);
      T.eq(NT.palaces[p.palace][gi][0], h.number, h.fullName + ' 在宮表位置');
    });
    T.eq(Object.keys(count).length, 8, '宮數');
    Object.keys(count).forEach(k => T.eq(count[k], 8, k + ' 宮卦數'));
  });

  await T.check('世應:本宮6 一世1 二世2 三世3 四世4 五世5 游魂4 歸魂3,應=世+3', () => {
    const want = { '本宮': 6, '一世': 1, '二世': 2, '三世': 3, '四世': 4, '五世': 5, '游魂': 4, '歸魂': 3 };
    GG.HEXAGRAMS.list.forEach(h => {
      const p = N.palaceOf(h.binary);
      T.eq(p.world, want[p.generation], h.fullName + ' 世');
      T.eq(p.response, p.world + 3 > 6 ? p.world - 3 : p.world + 3, h.fullName + ' 應');
    });
  });

  await T.check('乾宮八卦逐一:乾為天、天風姤、天山遯、天地否、風地觀、山地剝、火地晉(游魂)、火天大有(歸魂)', () => {
    const names = ['乾為天', '天風姤', '天山遯', '天地否', '風地觀', '山地剝', '火地晉', '火天大有'];
    const gens = ['本宮', '一世', '二世', '三世', '四世', '五世', '游魂', '歸魂'];
    const worlds = [6, 1, 2, 3, 4, 5, 4, 3];
    names.forEach((n, i) => {
      const p = N.palaceOf(binOf(n));
      T.eq(p.palace, '乾', n); T.eq(p.element, '金', n);
      T.eq(p.generation, gens[i], n); T.eq(p.world, worlds[i], n);
    });
  });

  await T.check('範例盤:乾為天(乾宮本宮,金),世上爻、應三爻,無伏神', () => {
    const c = N.chart(H.analyze(linesOf('111111')), dayP('甲', '子'));
    T.eq(c.ruleSetVersion, 'najia-v1');
    T.deepEq(c.palace, { name: '乾', element: '金', generation: '本宮' });
    T.deepEq(c.lines.map(row), ['甲子水子孫', '甲寅木妻財', '甲辰土父母', '壬午火官鬼', '壬申金兄弟', '壬戌土父母']);
    T.deepEq(c.lines.map(l => l.position), [1, 2, 3, 4, 5, 6]);
    T.deepEq(c.lines.map(l => l.shi), [false, false, false, false, false, true]);
    T.deepEq(c.lines.map(l => l.ying), [false, false, true, false, false, false]);
    T.deepEq(c.lines.map(l => l.moving), [false, false, false, false, false, false]);
    T.ok(c.lines.every(l => !('changed' in l)), '靜爻不附 changed');
    T.deepEq(c.hidden, []);
  });

  await T.check('範例盤:天風姤(乾宮一世,金),世初爻、應四爻,伏神妻財甲寅木伏二爻辛亥水子孫下', () => {
    const c = N.chart(H.analyze(linesOf('011111')), dayP('甲', '子'));
    T.deepEq(c.palace, { name: '乾', element: '金', generation: '一世' });
    T.deepEq(c.lines.map(row), ['辛丑土父母', '辛亥水子孫', '辛酉金兄弟', '壬午火官鬼', '壬申金兄弟', '壬戌土父母']);
    T.deepEq(c.lines.map(l => l.shi), [true, false, false, false, false, false]);
    T.deepEq(c.lines.map(l => l.ying), [false, false, false, true, false, false]);
    T.deepEq(c.hidden, [{ position: 2, relative: '妻財', stem: '甲', branch: '寅', element: '木', flyingRelative: '子孫' }]);
  });

  await T.check('六神:10 個日干的初爻六神,並由下往上依序輪轉', () => {
    const want = { '甲': '青龍', '乙': '青龍', '丙': '朱雀', '丁': '朱雀', '戊': '勾陳',
      '己': '螣蛇', '庚': '白虎', '辛': '白虎', '壬': '玄武', '癸': '玄武' };
    const order = ['青龍', '朱雀', '勾陳', '螣蛇', '白虎', '玄武'];
    const a = H.analyze(linesOf('111111'));
    Object.keys(want).forEach((s, i) => {
      const c = N.chart(a, dayP(s, '子丑寅卯辰巳午未申酉'[i])); // 甲子、乙丑……癸酉
      T.eq(c.lines[0].spirit, want[s], s + ' 日初爻');
      const k = order.indexOf(want[s]);
      T.deepEq(c.lines.map(l => l.spirit), [0, 1, 2, 3, 4, 5].map(i => order[(k + i) % 6]), s + ' 日六爻');
    });
  });

  await T.check('性質:4096 組爻值本卦、變卦、伏神的六親與五行都是列舉值,不出現「未定」', () => {
    const ELS = ['金', '木', '水', '火', '土'];
    const p = dayP('丙', '午');
    T.allLineSets().forEach(v => {
      const c = N.chart(H.analyze(v), p);
      T.eq(c.lines.length, 6);
      c.lines.forEach(l => {
        T.ok(RELS.indexOf(l.relative) >= 0 && ELS.indexOf(l.element) >= 0, v.join('') + ' 爻 ' + l.position + ' ' + l.relative);
        if (l.moving) {
          T.ok(l.changed && RELS.indexOf(l.changed.relative) >= 0 && ELS.indexOf(l.changed.element) >= 0, v.join('') + ' 變爻 ' + l.position);
        } else T.ok(!l.changed, v.join('') + ' 靜爻不應有 changed');
      });
      c.hidden.forEach(h => T.ok(RELS.indexOf(h.relative) >= 0 && RELS.indexOf(h.flyingRelative) >= 0, v.join('') + ' 伏神'));
      T.ok(JSON.stringify(c).indexOf('未定') < 0, v.join('') + ' 出現未定');
      T.eq(c.lines.filter(l => l.shi).length, 1); T.eq(c.lines.filter(l => l.ying).length, 1);
    });
  });

  await T.check('變爻六親依本卦宮:乾為天初爻動 → 變姤初爻辛丑土,依乾宮金論為父母', () => {
    const c = N.chart(H.analyze(linesOf('111111', [1])), dayP('甲', '子'));
    T.eq(c.lines[0].moving, true);
    T.deepEq(c.lines[0].changed, { stem: '辛', branch: '丑', element: '土', relative: '父母' });
    T.ok(!c.lines[1].changed);
  });

  await T.check('變爻六親依本卦宮:坤為地(土)初爻動 → 變地雷復初爻庚子水,依坤宮土論為妻財', () => {
    const c = N.chart(H.analyze(linesOf('000000', [1])), dayP('甲', '子'));
    T.deepEq(c.lines[0].changed, { stem: '庚', branch: '子', element: '水', relative: '妻財' });
  });

  await T.check('變卦屬他宮時仍依本卦宮:火天大有(乾宮金)上爻動 → 變雷天大壯,上爻庚戌土論父母', () => {
    const c = N.chart(H.analyze(linesOf(binOf('火天大有'), [6])), dayP('甲', '子'));
    T.deepEq(c.lines[5].changed, { stem: '庚', branch: '戌', element: '土', relative: '父母' });
  });

  await T.check('伏神:六親齊全時 hidden 為空;缺幾種就列幾種,且取本宮純卦同位爻', () => {
    GG.HEXAGRAMS.list.forEach(h => {
      const c = N.chart(H.analyze(linesOf(h.binary)), dayP('甲', '子'));
      const present = {}; c.lines.forEach(l => { present[l.relative] = true; });
      const missing = RELS.filter(r => !present[r]);
      const hiddenRels = {}; c.hidden.forEach(x => { hiddenRels[x.relative] = true; });
      T.deepEq(Object.keys(hiddenRels).sort(), missing.slice().sort(), h.fullName + ' 伏神六親');
      if (!missing.length) T.deepEq(c.hidden, [], h.fullName);
      const head = N.chart(H.analyze(linesOf(H.byNumber(NT.palaces[c.palace.name][0][0]).binary)), dayP('甲', '子'));
      c.hidden.forEach(x => {
        const src = head.lines[x.position - 1];
        T.eq(src.stem + src.branch + src.relative, x.stem + x.branch + x.relative, h.fullName + ' 伏神同位');
        T.eq(x.flyingRelative, c.lines[x.position - 1].relative, h.fullName + ' 飛神');
      });
    });
  });

  await T.check('旬空取自 pillars;只給日干支時由 xunVoid 推出', () => {
    const a = H.analyze(linesOf('111111'));
    T.deepEq(N.chart(a, dayP('甲', '子')).voidBranches, ['戌', '亥']);
    T.deepEq(N.chart(a, dayP('癸', '亥')).voidBranches, ['子', '丑']);
    T.deepEq(N.chart(a, dayP('戊', '午')).voidBranches, ['子', '丑']);
    T.deepEq(N.chart(a, { dayStem: '甲', dayBranch: '子', voidBranches: ['戌', '亥'] }).voidBranches, ['戌', '亥']);
    T.throws(() => N.chart(a, { dayStem: '甲', dayBranch: '子', voidBranches: ['申', '酉'] }), '旬空與日柱不符');
  });

  await T.check('chart 接受 GG.cal.pillars 輸出:六神、旬空、pillars 欄位一致', () => {
    const P = GG.cal.pillars(Date.UTC(2024, 2, 11, 4, 0), 'Asia/Taipei', '23'); // 甲戌日
    const c = N.chart(H.analyze(linesOf('011111', [2])), P);
    T.eq(c.lines[0].spirit, '青龍');
    T.deepEq(c.voidBranches, P.voidBranches);
    T.eq(c.pillars.day, '甲戌'); T.eq(c.pillars.dayStem, '甲'); T.eq(c.pillars.monthBranch, P.monthBranch);
    T.eq(c.pillars.year, P.year.stem + P.year.branch); T.eq(c.pillars.hour, P.hour.stem + P.hour.branch);
  });

  await T.check('pillarsFromGanzhi:只有月建、日辰(書上占例)也能排盤', () => {
    const p = N.pillarsFromGanzhi({ month: '寅', day: '甲子' });
    T.deepEq([p.monthBranch, p.dayStem, p.dayBranch], ['寅', '甲', '子']);
    const c = N.chart(H.analyze(linesOf('111111')), p);
    T.deepEq(c.voidBranches, ['戌', '亥']);
    T.eq(c.pillars.day, '甲子'); T.eq(c.pillars.year, null); T.eq(c.pillars.month, null);
    T.eq(N.pillarsFromGanzhi({ month: '丙寅', day: '乙丑' }).monthBranch, '寅');
    T.throws(() => N.pillarsFromGanzhi({ day: '甲丑' }), '非六十甲子');
    T.throws(() => N.chart(H.analyze(linesOf('111111')), { dayBranch: '子' }), '缺日干');
  });

  await T.check('每個結果都附 ruleTrace(ruleId、input、output、sourceIds),含伏神約定 id', () => {
    const c = N.chart(H.analyze(linesOf('011111', [1])), dayP('甲', '子'));
    T.ok(Array.isArray(c.ruleTrace) && c.ruleTrace.length >= 6);
    c.ruleTrace.forEach(r => {
      T.ok(typeof r.ruleId === 'string' && r.ruleId.indexOf('najia-v1.') === 0, r.ruleId);
      T.ok('input' in r && 'output' in r, r.ruleId);
      T.ok(Array.isArray(r.sourceIds) && r.sourceIds.length > 0, r.ruleId + ' sourceIds');
    });
    const ids = c.ruleTrace.map(r => r.ruleId);
    ['najia-v1.palace', 'najia-v1.najia', 'najia-v1.relative', 'najia-v1.spirit', 'najia-v1.changed', 'najia-v1.hidden', 'najia-v1.void']
      .forEach(id => T.ok(ids.indexOf(id) >= 0, '缺 ' + id));
    const hid = c.ruleTrace.filter(r => r.ruleId === 'najia-v1.hidden')[0];
    T.eq(hid.convention, NT.conventions.hiddenSpirit);
    const chg = c.ruleTrace.filter(r => r.ruleId === 'najia-v1.changed')[0];
    T.eq(chg.convention, NT.conventions.changedLineRelativeBy);
    const known = GG.SOURCES.map(x => x.id);
    c.ruleTrace.forEach(r => r.sourceIds.forEach(id => T.ok(known.indexOf(id) >= 0, r.ruleId + ' 未知來源 ' + id)));
  });

  await T.check('輸入錯誤主動拒絕:非法 binary、未知日干', () => {
    T.throws(() => N.palaceOf('11111'));
    T.throws(() => N.chart(H.analyze(linesOf('111111')), dayP('X', '子')));
  });
});
