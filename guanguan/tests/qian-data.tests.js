// 六十甲子籤資料檔：筆數、干支公式、詩句格式、status 規則、參考值、來源 id、不得出現事項判語欄位
T.suite('qianData', async () => {
  const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  const ganzhiOf = n => {
    const s = Math.floor((n - 1) / 6);
    return STEMS[s] + BRANCHES[(s % 2) + 2 * ((n - 1) % 6)];
  };
  const PUNCT = /[，。、；：！？「」『』（）()《》〈〉,.;:!?\s　…—]/;
  const STATUSES = ['verified', 'disputed', 'pending'];
  const SLIP_KEYS = ['id', 'ganzhi', 'lines', 'wuxingNote', 'allusions', 'status', 'checkedAgainst', 'variants'];
  const ALLUSION_KEYS = ['title', 'status', 'alt'];
  const VARIANT_KEYS = ['sourceId', 'line', 'field', 'text'];

  const Q = GG.QIAN;
  const trad = Q && Q.traditions && Q.traditions.find(t => t.id === '60jiazi');
  const ver = trad && trad.versions.find(v => v.id === 'std-60');
  const slips = ver ? ver.slips : [];
  const byId = n => slips.find(s => s.id === n);
  const sourceIds = (GG.SOURCES || []).map(s => s.id);

  await T.check('GG.QIAN 版本與結構：gg-qian-1.0.0、60jiazi／std-60、底本與對校來源', () => {
    T.ok(Q, 'GG.QIAN 未載入');
    T.eq(Q.version, 'gg-qian-1.0.0');
    T.ok(trad, '沒有 60jiazi'); T.eq(trad.name, '六十甲子籤');
    T.ok(ver, '沒有 std-60'); T.eq(ver.name, '六十甲子籤（60 首標準版）');
    T.eq(ver.baseSource, 'donghai-tianshenggong-qian');
    T.deepEq(ver.collationSources, ['xinzhuang-dizangan-qian', 'shoushanyan-qian']);
    T.eq(ver.note, '本工具採六十甲子籤 60 首標準版；部分廟宇使用 64 首版本，各廟詩文也可能略有差異。');
  });

  await T.check('60 筆、id 1–60 連續不重複', () => {
    T.eq(slips.length, 60, '筆數');
    slips.forEach((s, i) => T.eq(s.id, i + 1, '第 ' + (i + 1) + ' 筆 id'));
  });

  await T.check('干支依參考值公式（天干分組）；第 1 甲子、第 33 己巳、第 60 癸亥', () => {
    T.eq(ganzhiOf(1), '甲子'); T.eq(ganzhiOf(7), '乙丑'); T.eq(ganzhiOf(33), '己巳'); T.eq(ganzhiOf(60), '癸亥');
    slips.forEach(s => T.eq(s.ganzhi, ganzhiOf(s.id), '第 ' + s.id + ' 籤干支'));
  });

  await T.check('每首四句，每句非空且不含標點；五行方位句非空且不含標點', () => {
    slips.forEach(s => {
      T.ok(Array.isArray(s.lines) && s.lines.length === 4, '第 ' + s.id + ' 籤不是四句');
      s.lines.forEach((l, i) => {
        T.ok(typeof l === 'string' && l.length > 0, '第 ' + s.id + ' 籤第 ' + (i + 1) + ' 句為空');
        T.ok(!PUNCT.test(l), '第 ' + s.id + ' 籤第 ' + (i + 1) + ' 句含標點：' + l);
      });
      T.ok(typeof s.wuxingNote === 'string' && s.wuxingNote && !PUNCT.test(s.wuxingNote), '第 ' + s.id + ' 籤五行方位句');
    });
  });

  await T.check('status 只能是三值之一；disputed 必有 variants 或典故 alt；verified 不得帶 variants', () => {
    slips.forEach(s => {
      T.ok(STATUSES.includes(s.status), '第 ' + s.id + ' 籤 status：' + s.status);
      if (s.status === 'disputed') {
        const hasVar = Array.isArray(s.variants) && s.variants.length > 0;
        const hasAlt = s.allusions.some(a => Array.isArray(a.alt) && a.alt.length > 0);
        T.ok(hasVar || hasAlt, '第 ' + s.id + ' 籤 disputed 但沒有異文');
      }
      if (s.status === 'verified') T.ok(!s.variants, '第 ' + s.id + ' 籤 verified 卻有 variants');
      if (s.status === 'pending') T.ok(s.checkedAgainst.length <= 1, '第 ' + s.id + ' 籤 pending 卻有對校來源');
      s.allusions.forEach(a => {
        T.ok(typeof a.title === 'string' && a.title.length > 0, '第 ' + s.id + ' 籤典故標題為空');
        T.ok(STATUSES.includes(a.status), '第 ' + s.id + ' 籤典故 status：' + a.status);
        if (a.status === 'disputed') T.ok(Array.isArray(a.alt) && a.alt.length > 0, '第 ' + s.id + ' 籤典故 disputed 沒有 alt');
      });
      (s.variants || []).forEach(v => {
        T.ok(sourceIds.includes(v.sourceId), '第 ' + s.id + ' 籤異文來源不存在：' + v.sourceId);
        T.ok(typeof v.text === 'string' && v.text.length > 0, '第 ' + s.id + ' 籤異文為空');
        T.ok((v.line >= 1 && v.line <= 4) || v.field === 'wuxingNote', '第 ' + s.id + ' 籤異文位置不明');
      });
    });
  });

  await T.check('第 1、60 首詩句與五行方位等於參考值', () => {
    T.deepEq(byId(1).lines, ['日出便見風雲散', '光明清淨照世間', '一向前途通大道', '萬事清吉保平安']);
    T.eq(byId(1).wuxingNote, '屬金利秋宜其西方');
    T.ok(byId(1).allusions.some(a => a.title === '包公請雷驚仁宗' && a.status === 'verified'), '第 1 籤典故');
    T.deepEq(byId(60).lines, ['月出光輝本清吉', '浮雲總是蔽陰色', '戶內用心再作福', '當官分理便有益']);
  });

  await T.check('每筆 checkedAgainst 與底本、對校來源都是 GG.SOURCES 裡存在的 id', () => {
    [ver.baseSource].concat(ver.collationSources).forEach(id => T.ok(sourceIds.includes(id), '來源不存在：' + id));
    slips.forEach(s => {
      T.ok(Array.isArray(s.checkedAgainst) && s.checkedAgainst.length >= 1, '第 ' + s.id + ' 籤沒有 checkedAgainst');
      T.eq(s.checkedAgainst[0], ver.baseSource, '第 ' + s.id + ' 籤第一個核對來源應為底本');
      s.checkedAgainst.forEach(id => T.ok(sourceIds.includes(id), '第 ' + s.id + ' 籤來源不存在：' + id));
    });
  });

  await T.check('只允許定義的鍵；不得出現解曰、聖意、凡事、求財等事項判語', () => {
    const BANNED = ['解曰', '聖意', '凡事', '求財', '上上', '下下', '東坡解', '碧仙注'];
    slips.forEach(s => {
      Object.keys(s).forEach(k => T.ok(SLIP_KEYS.includes(k), '第 ' + s.id + ' 籤多出欄位：' + k));
      s.allusions.forEach(a => Object.keys(a).forEach(k => T.ok(ALLUSION_KEYS.includes(k), '第 ' + s.id + ' 籤典故多出欄位：' + k)));
      (s.variants || []).forEach(v => Object.keys(v).forEach(k => T.ok(VARIANT_KEYS.includes(k), '第 ' + s.id + ' 籤異文多出欄位：' + k)));
    });
    // 「凡事」也會出現在詩句本身（如第 4 籤「凡事不須多憂慮」），所以只檢查詩句以外的欄位
    const strip = slips.map(s => Object.assign({}, s, { lines: [], variants: (s.variants || []).filter(v => !v.line) }));
    const text = JSON.stringify(strip);
    BANNED.forEach(w => T.ok(!text.includes(w), '詩句以外出現判語字樣：' + w));
  });
});
