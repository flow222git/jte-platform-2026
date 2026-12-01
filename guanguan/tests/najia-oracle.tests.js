// 納甲排盤交叉比對：GG.najia 對京房一卦引擎（window.JINGFANG_ORACLE，由 extract_jingfang_oracle.py 逐字抽出），
// 以及《增刪卜易》驗收占例（GG.NAJIA_ACCEPTANCE）。
// 只比排盤部分。不比：月建（京房用固定日期近似節氣）、旺衰與判讀、京房的對宮伏象、
// 變爻六親（京房不排變爻，改由古籍占例驗收）。理由見 guanguan/docs/najia-verification.md「對照差異」。
T.suite('najia-oracle', async () => {
  const N = GG.najia;
  const H = GG.hex;
  const J = window.JINGFANG_ORACLE;
  const MAX_SHOW = 5;
  const show = list => list.slice(0, MAX_SHOW).join('；') + (list.length > MAX_SHOW ? '；……共 ' + list.length + ' 筆' : '');
  const none = (list, what) => { if (list.length) throw new Error(what + ' 不一致：' + show(list)); };
  const name = bin => H.byBinary(bin).fullName;
  // 爻值：陽 7、陰 8；moving 指定的爻改成 9/6
  const linesOf = (binary, moving) => binary.split('').map((b, i) => {
    const mv = (moving || []).indexOf(i + 1) >= 0;
    return b === '1' ? (mv ? 9 : 7) : (mv ? 6 : 8);
  });

  await T.check('京房對照組已載入，且沒有外洩成 window.JingFang', () => {
    T.ok(J && typeof J.analyze === 'function', 'JINGFANG_ORACLE.analyze');
    T.ok(typeof J.dayGanzhiFromGregorian === 'function', 'dayGanzhiFromGregorian');
    T.ok(typeof J.annotateTime === 'function' && typeof J.buildTimeContext === 'function', 'annotateTime/buildTimeContext');
    T.ok(typeof window.JingFang === 'undefined', 'window.JingFang 不該存在');
  });

  // ── 4096 組爻值：本卦與變卦的八宮、世應、納甲干支、六親 ──
  const PLACEHOLDER = { dayStem: '甲', dayBranch: '子' }; // 這一段不比六神與旬空，日干支只為滿足 chart 的必要欄位
  const bucket = { hex: [], palace: [], shiying: [], najia: [], relative: [], moving: [],
    changedPalace: [], changedNajia: [], hidden: [] };
  const staticCache = {};
  const staticOf = bin => staticCache[bin] || (staticCache[bin] = J.analyze(linesOf(bin, [])));
  let changedLineCount = 0, hiddenCount = 0;

  T.allLineSets().forEach(values => {
    const a = H.analyze(values);
    const c = N.chart(a, PLACEHOLDER);
    const j = J.analyze(values);
    const pb = a.primaryBinary, cb = a.changedBinary || pb;
    const tag = values.join('') + ' ' + name(pb);

    if (j.lines.join('') !== pb || j.changedLines.join('') !== cb ||
        j.hexagram.number !== H.byBinary(pb).number || j.changedHexagram.number !== H.byBinary(cb).number) {
      bucket.hex.push(tag + ' 卦 觀觀 ' + pb + '→' + cb + ' 京房 ' + j.lines.join('') + '→' + j.changedLines.join(''));
      return;
    }

    if (c.palace.name !== j.palace.palace || c.palace.element !== j.palace.palaceElement || c.palace.generation !== j.palace.generation) {
      bucket.palace.push(tag + ' 宮 觀觀 ' + c.palace.name + c.palace.element + c.palace.generation +
        ' 京房 ' + j.palace.palace + j.palace.palaceElement + j.palace.generation);
    }
    const p = N.palaceOf(pb);
    if (p.world !== j.palace.worldLine || p.response !== j.palace.responseLine) {
      bucket.shiying.push(tag + ' 世應 觀觀 ' + p.world + '/' + p.response + ' 京房 ' + j.palace.worldLine + '/' + j.palace.responseLine);
    }

    c.lines.forEach((l, i) => {
      const d = j.lineDetails[i];
      const pos = '第' + (i + 1) + '爻';
      if (l.stem !== d.najia.stem || l.branch !== d.najia.branch || l.element !== d.najia.element) {
        bucket.najia.push(tag + ' ' + pos + ' 納甲 觀觀 ' + l.stem + l.branch + l.element + ' 京房 ' + d.najia.stem + d.najia.branch + d.najia.element);
      }
      if (l.relative !== d.relative) {
        bucket.relative.push(tag + ' ' + pos + ' 六親 觀觀 ' + l.relative + ' 京房 ' + d.relative);
      }
      if (l.shi !== (d.role.indexOf('世') >= 0) || l.ying !== (d.role.indexOf('應') >= 0)) {
        bucket.shiying.push(tag + ' ' + pos + ' 世應標記 觀觀 ' + (l.shi ? '世' : '') + (l.ying ? '應' : '') + ' 京房 ' + d.role.join(''));
      }
      if (l.moving !== d.moving) {
        bucket.moving.push(tag + ' ' + pos + ' 動爻 觀觀 ' + l.moving + ' 京房 ' + d.moving);
      }
    });

    if (a.changedBinary) {
      const cp = N.palaceOf(cb), jc = j.changedPalace;
      if (cp.palace !== jc.palace || cp.generation !== jc.generation || cp.world !== jc.worldLine || cp.response !== jc.responseLine) {
        bucket.changedPalace.push(tag + ' 變卦' + name(cb) + ' 觀觀 ' + cp.palace + cp.generation + cp.world + '/' + cp.response +
          ' 京房 ' + jc.palace + jc.generation + jc.worldLine + '/' + jc.responseLine);
      }
      // 京房不排變爻納甲；拿它對變卦（當成靜卦）的納甲來比變出之爻的干支
      const js = staticOf(cb);
      a.moving.forEach(pos => {
        changedLineCount++;
        const x = c.lines[pos - 1].changed, d = js.lineDetails[pos - 1].najia;
        if (!x || x.stem !== d.stem || x.branch !== d.branch || x.element !== d.element) {
          bucket.changedNajia.push(tag + ' 第' + pos + '爻變 觀觀 ' + (x ? x.stem + x.branch + x.element : '缺') + ' 京房變卦 ' + d.stem + d.branch + d.element);
        }
      });
    }

    // 伏神：觀觀只列缺的六親；京房每爻都給「本宮同位」伏象（palace 欄）。觀觀列出的每一筆都要和京房同位的本宮伏象相同。
    c.hidden.forEach(h => {
      hiddenCount++;
      const hd = j.hiddenDetails[h.position - 1];
      const d = hd.palace;
      if (h.stem !== d.najia.stem || h.branch !== d.najia.branch || h.element !== d.element || h.relative !== d.relative ||
          h.flyingRelative !== hd.flying.relative) {
        bucket.hidden.push(tag + ' 第' + h.position + '爻伏 觀觀 ' + h.stem + h.branch + h.element + h.relative + '（飛' + h.flyingRelative + '）' +
          ' 京房本宮伏 ' + d.najia.stem + d.najia.branch + d.element + d.relative + '（飛' + hd.flying.relative + '）');
      }
    });
  });

  await T.check('4096 組爻值：本卦與變卦卦序一致', () => none(bucket.hex, '卦'));
  await T.check('4096 組爻值：本卦八宮、宮五行、世代一致', () => none(bucket.palace, '八宮'));
  await T.check('4096 組爻值：世應爻位與標記一致', () => none(bucket.shiying, '世應'));
  await T.check('4096 組爻值：本卦六爻納甲干支與五行一致', () => none(bucket.najia, '納甲'));
  await T.check('4096 組爻值：本卦六親一致', () => none(bucket.relative, '六親'));
  await T.check('4096 組爻值：動爻位置一致', () => none(bucket.moving, '動爻'));
  await T.check('4096 組爻值：變卦八宮、世代、世應一致', () => none(bucket.changedPalace, '變卦八宮'));
  await T.check('4096 組爻值：變出之爻干支與京房變卦納甲一致（共 ' + changedLineCount + ' 爻）', () => {
    T.ok(changedLineCount > 0, '沒有比到任何變爻');
    none(bucket.changedNajia, '變爻納甲');
  });
  await T.check('4096 組爻值：伏神與京房本宮同位伏象一致（共 ' + hiddenCount + ' 筆）', () => {
    T.ok(hiddenCount > 0, '沒有比到任何伏神');
    none(bucket.hidden, '伏神');
  });

  // ── 64 卦 × 日期：日干支、六神、日旬空（月建不比）──
  // 日期：2026-01-01 起連續 60 天（涵蓋六十甲子、十天干、六旬，並跨 1、2 月的特殊處理），
  // 加上 1901–2099 每隔約 5 年取一天與幾個特殊日（閏日、基準日），共 100 天以上。
  const dates = [];
  for (let k = 0; k < 60; k++) {
    const t = new Date(Date.UTC(2026, 0, 1 + k));
    dates.push([t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]);
  }
  for (let y = 1901, k = 0; y <= 2099; y += 5, k++) dates.push([y, 1 + (k * 7) % 12, 1 + (k * 11) % 28]);
  dates.push([1949, 10, 1], [2000, 1, 1], [2000, 2, 29], [2024, 2, 29], [1900, 3, 1], [2100, 2, 28], [2100, 3, 1]);

  const [lo, hi] = GG.cal.supportedRange();
  const dayBucket = [], calBucket = [], spiritBucket = [], voidBucket = [];
  let spiritCount = 0, viaPillars = 0;
  dates.forEach(([y, m, d]) => {
    const ds = y + '-' + m + '-' + d;
    const dp = GG.cal.dayPillar(y, m, d);
    const ours = dp.stem + dp.branch;
    const theirs = J.dayGanzhiFromGregorian(y, m, d);
    if (ours !== theirs) dayBucket.push(ds + ' 日干支 觀觀 ' + ours + ' 京房 ' + theirs);
    // 支援範圍內走實際排盤路徑：台北正午的 GG.cal.pillars
    let pillars = { dayStem: dp.stem, dayBranch: dp.branch };
    const noon = Date.UTC(y, m - 1, d, 4); // 台北 12:00
    if (noon >= lo && noon < hi) {
      pillars = GG.cal.pillars(noon, 'Asia/Taipei', '23');
      viaPillars++;
      if (pillars.dayStem + pillars.dayBranch !== ours) calBucket.push(ds + ' pillars 日柱 ' + pillars.dayStem + pillars.dayBranch + ' dayPillar ' + ours);
    }
    const ctx = J.buildTimeContext({ dayGanzhi: theirs });
    GG.HEXAGRAMS.list.forEach(h => {
      const c = N.chart(H.analyze(linesOf(h.binary, [])), pillars);
      const ann = J.annotateTime(J.analyze(linesOf(h.binary, [])), ctx);
      const os = c.lines.map(l => l.spirit).join(''), js = ann.map(x => x.spirit).join('');
      spiritCount++;
      if (os !== js) spiritBucket.push(ds + ' ' + h.fullName + ' 六神 觀觀 ' + os + ' 京房 ' + js);
      const ov = c.voidBranches.join(''), jv = ctx.voidBranches.join('');
      if (ov !== jv) voidBucket.push(ds + ' ' + h.fullName + ' 旬空 觀觀 ' + ov + ' 京房 ' + jv);
      c.lines.forEach((l, i) => {
        if ((c.voidBranches.indexOf(l.branch) >= 0) !== ann[i].isVoid) {
          voidBucket.push(ds + ' ' + h.fullName + ' 第' + (i + 1) + '爻空亡標記 京房 ' + ann[i].isVoid);
        }
      });
    });
  });

  await T.check('日干支：' + dates.length + ' 個日期 GG.cal.dayPillar 與京房 dayGanzhiFromGregorian 一致', () => {
    T.ok(dates.length >= 50, '日期數');
    none(dayBucket, '日干支');
  });
  await T.check('日干支：支援範圍內 ' + viaPillars + ' 天，GG.cal.pillars 台北正午的日柱與 dayPillar 一致', () => {
    T.ok(viaPillars >= 50, '走 pillars 路徑的日期太少：' + viaPillars);
    none(calBucket, 'pillars 日柱');
  });
  await T.check('六神：64 卦 × ' + dates.length + ' 天（' + spiritCount + ' 盤）依日干起，初爻到上爻一致', () => {
    T.eq(spiritCount, 64 * dates.length, '比對盤數');
    none(spiritBucket, '六神');
  });
  await T.check('日旬空：64 卦 × ' + dates.length + ' 天，旬空地支與各爻空亡標記一致', () => none(voidBucket, '旬空'));

  // ── 《增刪卜易》驗收占例 ──
  const L = GG.NAJIA_ACCEPTANCE;
  await T.check('驗收占例：共 10 例，皆有本卦與來源', () => {
    T.eq(L.length, 10, '占例數');
    L.forEach(ex => T.ok(ex.original && ex.source && ex.source.url, ex.id));
  });

  for (const ex of L) {
    await T.check('驗收占例 ' + ex.id + '（' + ex.original.fullName + (ex.changed ? '之' + ex.changed.fullName : '') + '）', () => {
      const skip = k => ex.skipChecks.indexOf(k) >= 0;
      const errs = [];
      const cmp = (k, got, want) => { if (!skip(k) && got !== want) errs.push(k + ' 排盤 ' + got + ' 書上 ' + want); };

      const a = H.analyze(linesOf(ex.original.binary, ex.moving));
      cmp('original.number', H.byBinary(a.primaryBinary).number, ex.original.number);
      cmp('original.fullName', H.byBinary(a.primaryBinary).fullName, ex.original.fullName);
      if (ex.changed) {
        cmp('changed.binary', a.changedBinary, ex.changed.binary);
        cmp('changed.number', a.changedBinary && H.byBinary(a.changedBinary).number, ex.changed.number);
      } else {
        cmp('changed', a.changedBinary, null);
      }

      // 書上只有干支：直接用干支建 pillars。沒有日辰的占例用佔位日柱，六神與旬空不比。
      const hasDay = !!(ex.dayStem && ex.dayBranch);
      const pillars = N.pillarsFromGanzhi({ month: ex.monthBranch || undefined, day: hasDay ? ex.dayStem + ex.dayBranch : '甲子' });
      const c = N.chart(a, pillars);
      if (ex.monthBranch) cmp('monthBranch', c.pillars.monthBranch, ex.monthBranch);

      const b = ex.book;
      if (b.palace != null) cmp('palace', c.palace.name, b.palace);
      if (b.generation != null) cmp('generation', c.palace.generation, b.generation);
      const shi = c.lines.filter(l => l.shi).map(l => l.position), ying = c.lines.filter(l => l.ying).map(l => l.position);
      cmp('world', shi.join(','), String(b.world));
      cmp('response', ying.join(','), String(b.response));

      b.lines.forEach(bl => {
        const l = c.lines[bl.position - 1];
        cmp('lines.' + bl.position, l.relative + l.branch + l.element, bl.relative + bl.branch + bl.element);
      });

      cmp('moving', c.lines.filter(l => l.moving).map(l => l.position).join(','), ex.moving.join(','));
      cmp('changedLines.count', c.lines.filter(l => l.changed).length, b.changedLines.length);
      b.changedLines.forEach(bl => {
        const x = c.lines[bl.position - 1].changed;
        cmp('changedLines.' + bl.position, x ? x.relative + x.branch + x.element : '無變爻', bl.relative + bl.branch + bl.element);
      });

      // hiddenMode 'subset'：書上列的伏神都要出現在排盤中（位置、六親、地支、五行、飛神地支）
      T.eq(ex.hiddenMode, 'subset', ex.id + ' hiddenMode');
      b.hidden.forEach(bh => {
        const k = 'hidden.' + bh.position;
        if (skip(k)) return;
        const hit = c.hidden.filter(h => h.position === bh.position && h.relative === bh.relative &&
          h.branch === bh.branch && h.element === bh.element);
        if (!hit.length) {
          errs.push(k + ' 書上 ' + bh.relative + bh.branch + bh.element + ' 排盤伏神 ' +
            (c.hidden.map(h => h.position + h.relative + h.branch + h.element).join('、') || '無'));
          return;
        }
        cmp(k + '.flying', c.lines[bh.position - 1].branch, bh.flyingBranch);
      });

      if (hasDay) {
        if (b.spirits) b.spirits.forEach((s, i) => cmp('spirits.' + (i + 1), c.lines[i].spirit, s));
        T.eq(ex.voidMode, 'subset', ex.id + ' voidMode');
        ex.voidStated.forEach(v => { if (!skip('void.' + v) && c.voidBranches.indexOf(v) < 0) errs.push('void 書上空 ' + v + ' 排盤旬空 ' + c.voidBranches.join('')); });
      } else {
        T.ok(!b.spirits && !ex.voidStated.length, ex.id + ' 無日辰卻列了六神或旬空');
      }

      if (errs.length) throw new Error(errs.join('；'));
    });
  }

  await T.check('驗收占例：skipChecks 只跳過書上前後不一的六神格，且都在 anomalies 有說明', () => {
    L.forEach(ex => {
      ex.skipChecks.forEach(k => T.ok(/^spirits\.[1-6]$/.test(k), ex.id + ' 非預期的 skip ' + k));
      if (ex.skipChecks.length) T.ok(ex.anomalies.length > 0, ex.id + ' 有 skip 卻沒寫 anomalies');
    });
  });
});
