// 六爻納甲排盤核心（najia-v1）：八宮世應、納甲、六親、六神、變爻、伏神、旬空。純函式，無 DOM。
// 所有表一律查 GG.NAJIA_TABLES（guanguan/data/najia-tables.js），不在這裡另寫一份。
// 只做確定的排盤計算；旺衰、用神、應期、月破日破都屬 2b，不在此處判斷。
//
// chart(analysis, pillars)
//   analysis：GG.hex.analyze 的輸出；實際只用 primaryBinary、moving、changedBinary（初爻在前，陽＝1）。
//   pillars：GG.cal.pillars 的輸出，或任何具備下列欄位的物件（書上占例只有月建、日辰時可用 pillarsFromGanzhi 建）：
//     必要：dayStem、dayBranch（日干支，六神與旬空依此）
//     選填：monthBranch（月建，只轉存）、voidBranches（給了就必須與日干支推得的旬空相同）、
//           year／month／day／hour（{stem,branch} 或干支字串，只轉存）、ziRule、timeZone（只轉存）
(() => {
  const GG = window.GG = window.GG || {};
  const RULESET = 'najia-v1';
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const T = () => GG.NAJIA_TABLES;
  const src = key => (T().provenance[key] && T().provenance[key].sourceIds.slice()) || [];
  const conv = key => T().provenance.conventions[key].sourceIds.slice();

  // ── 八宮：由八純卦依序變爻產生，再與 NAJIA_TABLES.palaces 交叉檢查 ──
  let palaceMap = null;
  const flip = (b, pos) => b.slice(0, pos - 1) + (b[pos - 1] === '1' ? '0' : '1') + b.slice(pos);
  function buildPalaces() {
    if (palaceMap) return palaceMap;
    const tb = T(), gens = tb.worldLine.generations;
    const map = {};
    Object.keys(tb.palaces).forEach(name => {
      const head = GG.hex.byNumber(tb.palaces[name][0][0]).binary;
      const seq = [head];
      let b = head;
      for (let pos = 1; pos <= 5; pos++) { b = flip(b, pos); seq.push(b); } // 一世到五世
      const youhun = flip(b, 4);                                           // 游魂：五世再變四爻
      const guihun = head.slice(0, 3) + youhun.slice(3);                   // 歸魂：下卦全變回本宮下卦
      seq.push(youhun, guihun);
      seq.forEach((bin, i) => {
        const want = tb.palaces[name][i];
        const got = GG.hex.byBinary(bin);
        if (got.number !== want[0] || got.fullName !== want[1]) {
          throw new Error('najia：八宮演算與查表不符 ' + name + '宮' + gens[i] + ' 演算 ' + got.fullName + ' 表 ' + want[1]);
        }
        if (map[bin]) throw new Error('najia：' + got.fullName + ' 同時屬 ' + map[bin].palace + ' 與 ' + name);
        const world = tb.worldLine.world[i];
        const r = world + tb.worldLine.responseOffset;
        map[bin] = Object.freeze({
          palace: name, element: tb.palaceElement[name], generation: gens[i],
          world, response: r > 6 ? r - 6 : r
        });
      });
    });
    if (Object.keys(map).length !== 64) throw new Error('najia：八宮未覆蓋 64 卦');
    palaceMap = map;
    return map;
  }
  function checkBinary(b) {
    if (typeof b !== 'string' || !/^[01]{6}$/.test(b)) throw new Error('najia：卦的 binary 須為 6 位 0/1，收到 ' + b);
  }
  function palaceOf(binary) {
    checkBinary(binary);
    return Object.assign({}, buildPalaces()[binary]);
  }

  // ── 納甲：依內外卦查表 ──
  function najiaOf(binary) {
    const h = GG.hex.byBinary(binary), nj = T().najia;
    const gz = nj[h.lower].inner.concat(nj[h.upper].outer);
    return gz.map(s => ({ stem: s[0], branch: s[1], element: T().branchElement[s[1]] }));
  }

  // ── 六親：以宮五行為我 ──
  function relativeOf(me, other) {
    const tb = T(), rr = tb.relativeRule;
    if (me === other) return rr.same;
    if (tb.elementGenerates[other] === me) return rr.generatesMe;
    if (tb.elementGenerates[me] === other) return rr.iGenerate;
    if (tb.elementOvercomes[other] === me) return rr.overcomesMe;
    if (tb.elementOvercomes[me] === other) return rr.iOvercome;
    throw new Error('najia：五行 ' + me + '、' + other + ' 無生剋關係');
  }

  // ── 日干支 → 旬空 ──
  function ganzhiIndex(stem, branch) {
    const s = STEMS.indexOf(stem), b = BRANCHES.indexOf(branch);
    if (s < 0 || b < 0) throw new Error('najia：不是干支 ' + stem + branch);
    for (let i = 0; i < 60; i++) if (i % 10 === s && i % 12 === b) return i;
    throw new Error('najia：' + stem + branch + ' 不在六十甲子');
  }
  function voidOf(stem, branch) {
    const idx = ganzhiIndex(stem, branch);
    const head = idx - (idx % 10);
    return T().xunVoid['甲' + BRANCHES[head % 12]].slice();
  }

  const gzStr = p => p == null ? null : (typeof p === 'string' ? p : (p.stem || '') + (p.branch || ''));

  // 書上占例只給干支時用：{ year?, month?（'寅' 或 '丙寅'）, day（必填，'甲子'）, hour? } → chart 可用的 pillars
  function pillarsFromGanzhi(o) {
    o = o || {};
    const day = o.day;
    if (typeof day !== 'string' || day.length !== 2) throw new Error('najia：日辰須為兩字干支，收到 ' + day);
    ganzhiIndex(day[0], day[1]);
    let monthBranch = null;
    if (o.month != null) {
      const m = String(o.month);
      monthBranch = m[m.length - 1];
      if (BRANCHES.indexOf(monthBranch) < 0) throw new Error('najia：月建不是地支 ' + m);
      if (m.length === 2) ganzhiIndex(m[0], m[1]);
    }
    return {
      year: o.year || null, month: o.month && String(o.month).length === 2 ? o.month : null,
      day, hour: o.hour || null,
      monthBranch, dayStem: day[0], dayBranch: day[1],
      voidBranches: voidOf(day[0], day[1]),
      source: 'ganzhi'
    };
  }

  function chart(analysis, pillars) {
    if (!analysis) throw new Error('najia：缺卦（analysis）');
    if (!pillars) throw new Error('najia：缺 pillars');
    const tb = T();
    const pb = analysis.primaryBinary;
    checkBinary(pb);
    const moving = (analysis.moving || []).slice();
    const cb = moving.length ? analysis.changedBinary : null;
    if (moving.length) {
      checkBinary(cb);
      let want = pb;
      moving.forEach(p => { want = flip(want, p); });
      if (want !== cb) throw new Error('najia：changedBinary 與動爻不符');
    }
    const dayStem = pillars.dayStem, dayBranch = pillars.dayBranch;
    if (STEMS.indexOf(dayStem) < 0) throw new Error('najia：缺日干或日干不合法 ' + dayStem);
    if (BRANCHES.indexOf(dayBranch) < 0) throw new Error('najia：缺日支或日支不合法 ' + dayBranch);
    const derivedVoid = voidOf(dayStem, dayBranch);
    if (pillars.voidBranches && pillars.voidBranches.join('') !== derivedVoid.join('')) {
      throw new Error('najia：pillars.voidBranches 與日干支 ' + dayStem + dayBranch + ' 推得的旬空不符');
    }
    const trace = [];

    const pal = palaceOf(pb);
    const hexName = GG.hex.byBinary(pb).fullName;
    trace.push({ ruleId: RULESET + '.palace', input: { binary: pb, hexagram: hexName },
      output: { palace: pal.palace, element: pal.element, generation: pal.generation, world: pal.world, response: pal.response },
      sourceIds: Array.from(new Set(src('palaces').concat(src('worldLine'), src('palaceElement')))) });

    const nj = najiaOf(pb);
    trace.push({ ruleId: RULESET + '.najia', input: { binary: pb, lower: GG.hex.byBinary(pb).lower, upper: GG.hex.byBinary(pb).upper },
      output: nj.map(x => x.stem + x.branch + x.element), sourceIds: Array.from(new Set(src('najia').concat(src('branchElement')))) });

    const rels = nj.map(x => relativeOf(pal.element, x.element));
    trace.push({ ruleId: RULESET + '.relative', input: { palaceElement: pal.element, elements: nj.map(x => x.element) },
      output: rels.slice(), sourceIds: src('relativeRule') });

    const order = tb.spiritOrder;
    const start = order.indexOf(tb.spiritStart[dayStem]);
    const spirits = [0, 1, 2, 3, 4, 5].map(i => order[(start + i) % 6]);
    trace.push({ ruleId: RULESET + '.spirit', convention: tb.conventions.spiritBy, input: { dayStem },
      output: spirits.slice(), sourceIds: Array.from(new Set(src('spiritStart').concat(src('spiritOrder')))) });

    const lines = nj.map((x, i) => {
      const pos = i + 1;
      return { position: pos, spirit: spirits[i], relative: rels[i], stem: x.stem, branch: x.branch, element: x.element,
        shi: pos === pal.world, ying: pos === pal.response, moving: moving.indexOf(pos) >= 0 };
    });

    // 變爻：變卦另排納甲；六親依本卦宮五行
    let changedOut = [];
    if (cb) {
      const cnj = najiaOf(cb);
      moving.forEach(pos => {
        const x = cnj[pos - 1];
        const c = { stem: x.stem, branch: x.branch, element: x.element, relative: relativeOf(pal.element, x.element) };
        lines[pos - 1].changed = c;
        changedOut.push(Object.assign({ position: pos }, c));
      });
    }
    trace.push({ ruleId: RULESET + '.changed', convention: tb.conventions.changedLineRelativeBy,
      input: { moving: moving.slice(), changedBinary: cb, changedHexagram: cb ? GG.hex.byBinary(cb).fullName : null, palaceElement: pal.element },
      output: changedOut, sourceIds: Array.from(new Set(conv('changedLineRelativeBy').concat(src('najia'), src('relativeRule')))) });

    // 伏神：本卦缺哪種六親，就取本宮純卦中該六親所在的同位爻（純卦若有兩爻同六親，兩爻都列）
    const present = {}; rels.forEach(r => { present[r] = true; });
    const rr = tb.relativeRule;
    const all = [rr.generatesMe, rr.same, rr.iGenerate, rr.overcomesMe, rr.iOvercome];
    const missing = all.filter(r => !present[r]);
    const hidden = [];
    const headBin = GG.hex.byNumber(tb.palaces[pal.palace][0][0]).binary;
    const headNj = najiaOf(headBin);
    missing.forEach(r => {
      const found = [];
      headNj.forEach((x, i) => {
        if (relativeOf(pal.element, x.element) === r) found.push(i);
      });
      if (!found.length) throw new Error('najia：' + pal.palace + '宮純卦中找不到 ' + r);
      found.forEach(i => hidden.push({ position: i + 1, relative: r, stem: headNj[i].stem, branch: headNj[i].branch,
        element: headNj[i].element, flyingRelative: rels[i] }));
    });
    hidden.sort((a, b) => a.position - b.position);
    trace.push({ ruleId: RULESET + '.hidden', convention: tb.conventions.hiddenSpirit,
      input: { missing, palaceHead: GG.hex.byBinary(headBin).fullName },
      output: hidden.map(h => Object.assign({}, h)),
      note: '2a 不判用神，卦中缺的六親一律列伏神；取本宮純卦同位爻，純卦有兩爻同六親時兩爻都列',
      sourceIds: conv('hiddenSpirit') });

    trace.push({ ruleId: RULESET + '.void', input: { dayStem, dayBranch, given: pillars.voidBranches ? pillars.voidBranches.slice() : null },
      output: derivedVoid.slice(), sourceIds: src('xunVoid') });

    return {
      ruleSetVersion: RULESET,
      palace: { name: pal.palace, element: pal.element, generation: pal.generation },
      lines,
      hidden,
      pillars: {
        year: gzStr(pillars.year), month: gzStr(pillars.month), day: dayStem + dayBranch, hour: gzStr(pillars.hour),
        monthBranch: pillars.monthBranch || null, dayStem, dayBranch,
        ziRule: pillars.ziRule || null, timeZone: pillars.timeZone || null
      },
      voidBranches: derivedVoid,
      ruleTrace: trace
    };
  }

  GG.najia = Object.freeze({ palaceOf, chart, pillarsFromGanzhi, relativeOf, voidOf });
})();
