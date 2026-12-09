T.suite('ai', async () => {
  const COIN = { 6: [2, 2, 2], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
  const mkReading = (lines, question) => GG.reading.create({
    question: question || '我該不該在年底前接下這個合作？', askedAt: '2026-12-01T00:00:00.000Z', castAt: '2026-12-01T00:00:00.000Z',
    timezone: 'Asia/Taipei', castMethod: 'crypto', coins: lines.map(v => COIN[v].slice()), id: 'gg-test'
  });
  // ── 以下逐字複製自 ven-i/worker.js（ggIsStr、ggValidHex、ggValidate 與常數）。這是 Worker 的副本，請勿在此修改；
  //    Worker 改了就整段重貼。標準版驗證區塊直接呼叫這些真函式，不再用手寫替身。──
  const GG_ROLES = ['貞', '悔'];
  const GG_TEXT_STATUS = ['verified', 'disputed', 'pending'];
  function ggIsStr(v, min, max) {
    return typeof v === 'string' && v.trim().length >= min && v.length <= max;
  }

  function ggValidHex(h) {
    return !!h && typeof h === 'object' && !Array.isArray(h)
      && Number.isInteger(h.number) && h.number >= 1 && h.number <= 64
      && ggIsStr(h.name, 1, 10) && ggIsStr(h.fullName, 1, 20);
  }

  // 依契約 §2.2 驗證;回傳錯誤字串,合法時回傳 null
  function ggValidate(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return '請求格式不對。';
    if (typeof p.question !== 'string' || !p.question.trim() || p.question.trim().length > 300) {
      return '問題請寫 1 到 300 字。';
    }
    const c = p.cast;
    if (!c || typeof c !== 'object' || Array.isArray(c)) return '排盤資料缺漏。';
    if (!ggValidHex(c.primary)) return '本卦資料不對。';
    if (c.changed !== null && !ggValidHex(c.changed)) return '之卦資料不對。';
    if (!Array.isArray(c.movingLines) || c.movingLines.length > 6
      || !c.movingLines.every((n) => Number.isInteger(n) && n >= 1 && n <= 6)
      || new Set(c.movingLines).size !== c.movingLines.length) {
      return '動爻資料不對。';
    }
    if (typeof c.ruleId !== 'string' || !/^ZX-[0-6]$/.test(c.ruleId)) return '規則編號不對。';
    if (typeof c.ruleText !== 'string' || c.ruleText.length > 200) return '規則說明不對。';
    // 跨欄位一致:有動爻才有之卦;規則編號的數字=動爻數
    if ((c.movingLines.length === 0) !== (c.changed === null)) return '之卦與動爻不一致。';
    if (Number(c.ruleId.slice(3)) !== c.movingLines.length) return '規則編號與動爻數不一致。';
    const r = p.readings;
    if (!Array.isArray(r) || r.length < 1 || r.length > 2) return '經文資料應為 1 到 2 筆。';
    let primaries = 0;
    for (const x of r) {
      if (!x || typeof x !== 'object' || Array.isArray(x)) return '經文資料格式不對。';
      if (!ggIsStr(x.hexName, 1, 20) || !ggIsStr(x.label, 1, 40)) return '經文標題不對。';
      if (x.role !== null && !GG_ROLES.includes(x.role)) return '經文角色不對。';
      if (typeof x.primary !== 'boolean') return '經文主讀標記不對。';
      if (x.primary) primaries += 1;
      if (!ggIsStr(x.original, 1, 200) || typeof x.literal !== 'string' || x.literal.length > 400) {
        return '經文長度不對。';
      }
      if (!GG_TEXT_STATUS.includes(x.textStatus)) return '經文查證狀態不對。';
    }
    if (primaries > 1) return '主讀最多一筆。';
    const f = p.riskFlags;
    if (!Array.isArray(f) || f.length > 20 || !f.every((s) => ggIsStr(s, 1, 10))) return '風險標記不對。';
    // 選填:納甲排盤事實(子專案 2a);有送就嚴格驗證
    if (p.najia !== undefined) {
      const nj = ggValidateNajia(p.najia, c.movingLines);
      if (nj) return nj;
    }
    // 選填:取用神事實(2b-2);須附排盤,且要和 Worker 自己依排盤算出的結果逐項相同
    if (p.yongshen !== undefined) {
      if (p.najia === undefined) return '取用神資料須附排盤。';
      const ys = ggValidateYongshen(p.yongshen, p.najia);
      if (ys) return ys;
    }
    return null;
  }
  // ── Worker 副本結束 ──
  const violation = ggValidate;

  // ── 以下 ggValidateNajia 逐字複製自 ven-i/worker.js（feat/guanguan-worker-najia），兩邊要一起改 ──
  // 驗證選填的 najia 排盤事實(契約見 docs/superpowers/specs/2026-12-01-guanguan-najia-2a-design.md §6);
  // 回傳錯誤字串,合法時回傳 null。前端 guanguan/tests/ai.tests.js 有一份逐字相同的副本,兩邊要一起改。
  function ggValidateNajia(n, movingLines) {
    const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const BRANCH_ELEMENT = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
    const ELEMENTS = ['木', '火', '土', '金', '水'];
    const RELATIVES = ['兄弟', '父母', '子孫', '官鬼', '妻財'];
    const SPIRITS = ['青龍', '朱雀', '勾陳', '螣蛇', '白虎', '玄武'];
    const PALACE_ELEMENT = { 乾: '金', 兌: '金', 離: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
    const GENERATIONS = ['本宮', '一世', '二世', '三世', '四世', '五世', '游魂', '歸魂'];
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    const isStem = (v) => typeof v === 'string' && STEMS.includes(v);
    const isBranch = (v) => typeof v === 'string' && BRANCHES.includes(v);
    // 干支須兩字且在六十甲子內(干支陰陽同位)
    const isGanzhi = (v) => typeof v === 'string' && v.length === 2 && isStem(v[0]) && isBranch(v[1])
      && STEMS.indexOf(v[0]) % 2 === BRANCHES.indexOf(v[1]) % 2;
    const sameElement = (x) => ELEMENTS.includes(x.element) && BRANCH_ELEMENT[x.branch] === x.element;

    if (!isObj(n)) return '排盤資料格式不對。';
    if (!onlyKeys(n, ['pillars', 'monthBranch', 'dayStem', 'dayBranch', 'voidBranches', 'ziRule', 'timezone', 'palace', 'lines', 'hidden'])) {
      return '排盤資料有不認得的欄位。';
    }
    const pl = n.pillars;
    if (!isObj(pl) || !onlyKeys(pl, ['year', 'month', 'day', 'hour'])
      || !isGanzhi(pl.year) || !isGanzhi(pl.month) || !isGanzhi(pl.day) || !isGanzhi(pl.hour)) {
      return '四柱干支不對。';
    }
    if (!isBranch(n.monthBranch) || n.monthBranch !== pl.month[1]) return '月建不對。';
    if (!isStem(n.dayStem) || !isBranch(n.dayBranch) || n.dayStem + n.dayBranch !== pl.day) return '日辰不對。';
    // 旬空依日干支推得:所在旬之首往後第 10、11 個地支
    let dayIdx = 0;
    while (dayIdx < 60 && (STEMS[dayIdx % 10] !== n.dayStem || BRANCHES[dayIdx % 12] !== n.dayBranch)) dayIdx += 1;
    const head = dayIdx - (dayIdx % 10);
    const v = n.voidBranches;
    if (!Array.isArray(v) || v.length !== 2 || v[0] !== BRANCHES[(head + 10) % 12] || v[1] !== BRANCHES[(head + 11) % 12]) {
      return '旬空不對。';
    }
    if (n.ziRule !== '23' && n.ziRule !== '00') return '子時換日設定不對。';
    if (typeof n.timezone !== 'string' || n.timezone.length < 1 || n.timezone.length > 64
      || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/.test(n.timezone)) {
      return '時區不對。';
    }
    const pa = n.palace;
    if (!isObj(pa) || !onlyKeys(pa, ['name', 'element', 'generation'])
      || typeof pa.name !== 'string' || !Object.prototype.hasOwnProperty.call(PALACE_ELEMENT, pa.name)
      || pa.element !== PALACE_ELEMENT[pa.name] || !GENERATIONS.includes(pa.generation)) {
      return '八宮資料不對。';
    }
    const ls = n.lines;
    if (!Array.isArray(ls) || ls.length !== 6) return '排盤須有六爻。';
    let shi = 0;
    let ying = 0;
    const moving = [];
    for (let i = 0; i < 6; i += 1) {
      const x = ls[i];
      if (!isObj(x) || !onlyKeys(x, ['position', 'spirit', 'relative', 'stem', 'branch', 'element', 'shi', 'ying', 'moving', 'changed'])) {
        return '爻的資料格式不對。';
      }
      if (x.position !== i + 1) return '爻位須依初爻到上爻排列。';
      if (!SPIRITS.includes(x.spirit) || !RELATIVES.includes(x.relative) || !isStem(x.stem) || !isBranch(x.branch) || !sameElement(x)) {
        return '爻的六神、六親、干支或五行不對。';
      }
      if (typeof x.shi !== 'boolean' || typeof x.ying !== 'boolean' || typeof x.moving !== 'boolean') return '世應動爻標記不對。';
      if (x.shi) shi += 1;
      if (x.ying) ying += 1;
      if (x.moving) moving.push(x.position);
      if (x.moving !== (x.changed !== undefined)) return '變爻與動爻不一致。';
      if (x.changed !== undefined) {
        const c = x.changed;
        if (!isObj(c) || !onlyKeys(c, ['stem', 'branch', 'element', 'relative'])
          || !isStem(c.stem) || !isBranch(c.branch) || !sameElement(c) || !RELATIVES.includes(c.relative)) {
          return '變爻資料不對。';
        }
      }
    }
    if (shi !== 1 || ying !== 1) return '世爻與應爻須各一個。';
    const want = Array.isArray(movingLines) ? movingLines.slice().sort((a, b) => a - b) : [];
    if (moving.length !== want.length || moving.some((p, i) => p !== want[i])) return '排盤動爻與起卦動爻不一致。';
    if (n.hidden !== undefined) {
      const h = n.hidden;
      if (!Array.isArray(h) || h.length > 6) return '伏神資料不對。';
      for (const x of h) {
        if (!isObj(x) || !onlyKeys(x, ['position', 'relative', 'stem', 'branch', 'element', 'flyingRelative'])
          || !Number.isInteger(x.position) || x.position < 1 || x.position > 6
          || !RELATIVES.includes(x.relative) || !isStem(x.stem) || !isBranch(x.branch) || !sameElement(x)
          || !RELATIVES.includes(x.flyingRelative)) {
          return '伏神資料不對。';
        }
      }
    }
    return null;
  }
  // ── 以下 GG_YS_RULES、GG_YS_GENERATES、GG_YS_OVERCOMES、GG_YS_STANDING、ggYongshenExpect、ggValidateYongshen 逐字複製自 ven-i/worker.js（2b-2），兩邊要一起改 ──
  // 18 條主題規則(不含通則 YS-ABSENT、YS-MULTI):ruleId → 問的是什麼、看哪一爻、學理狀態。
  // 複製自 guanguan/data/yongshen.js(canonical)的 RULES,兩邊要一起改;harness 第 16 節逐條比對。
  const GG_YS_RULES = {
    'YS-LOVE-M': { subject: '你問的那個人', kind: 'relative', relative: '妻財', standing: 'consensus' },
    'YS-LOVE-F': { subject: '你問的那個人', kind: 'relative', relative: '官鬼', standing: 'consensus' },
    'YS-LOVE-X': { subject: '你問的那個人', kind: 'ying', relative: null, standing: 'extension' },
    'YS-JOB': { subject: '你問的職位', kind: 'relative', relative: '官鬼', standing: 'extension' },
    'YS-MONEY': { subject: '你問的收入', kind: 'relative', relative: '妻財', standing: 'consensus' },
    'YS-EXAM-SCORE': { subject: '你問的考試成績', kind: 'relative', relative: '父母', standing: 'disputed' },
    'YS-EXAM-RANK': { subject: '你問的錄取結果', kind: 'relative', relative: '官鬼', standing: 'disputed' },
    'YS-HEALTH': { subject: '你自己的身體', kind: 'shi', relative: null, standing: 'consensus' },
    'YS-KIN-ELDER': { subject: '你問的那位長輩', kind: 'relative', relative: '父母', standing: 'consensus' },
    'YS-KIN-PEER': { subject: '你問的那位手足或同輩', kind: 'relative', relative: '兄弟', standing: 'consensus' },
    'YS-KIN-FRIEND': { subject: '你問的那位朋友', kind: 'relative', relative: '兄弟', standing: 'disputed' },
    'YS-KIN-JUNIOR': { subject: '你問的那個孩子或晚輩', kind: 'relative', relative: '子孫', standing: 'consensus' },
    'YS-KIN-PET': { subject: '你問的那隻寵物', kind: 'relative', relative: '子孫', standing: 'consensus' },
    'YS-KIN-SPOUSE-M': { subject: '你的伴侶', kind: 'relative', relative: '妻財', standing: 'consensus' },
    'YS-KIN-SPOUSE-F': { subject: '你的伴侶', kind: 'relative', relative: '官鬼', standing: 'consensus' },
    'YS-KIN-SPOUSE-X': { subject: '你的伴侶', kind: 'ying', relative: null, standing: 'extension' },
    'YS-OUTSIDER': { subject: '你問的那個人', kind: 'ying', relative: null, standing: 'consensus' },
    'YS-PARTY': { subject: '對方', kind: 'ying', relative: null, standing: 'consensus' },
  };
  // 五行相生、相剋(同 guanguan/data/najia-tables.js 的 elementGenerates、elementOvercomes)與學理狀態字樣
  const GG_YS_GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const GG_YS_OVERCOMES = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const GG_YS_STANDING = { consensus: '各書一致', disputed: '有爭議', extension: '觀觀延伸' };

  // 依驗證過的排盤 n 算出這條規則應標的爻;逐步照 guanguan/core/yongshen.js 的 resolve 移植,行為須一模一樣。
  // 回傳 { rule, shi(世爻那一爻), found, pickedBy, picked, relations, cands(picked 的候選,同順序), count(同類爻總數) }。
  // 前端 guanguan/tests/ai.tests.js 有一份逐字相同的副本,兩邊要一起改。
  function ggYongshenExpect(ruleId, n) {
    const rule = GG_YS_RULES[ruleId];
    const lines = n.lines;
    const shiLine = lines.find((l) => l.shi);
    const fromLine = (l) => ({ where: 'primary', position: l.position, relative: l.relative, stem: l.stem, branch: l.branch,
      element: l.element, moving: l.moving, shi: l.shi, ying: l.ying });
    const fromChanged = (l) => ({ where: 'changed', position: l.position, relative: l.changed.relative, stem: l.changed.stem,
      branch: l.changed.branch, element: l.changed.element, moving: false, shi: false });
    const fromHidden = (h) => ({ where: 'hidden', position: h.position, relative: h.relative, stem: h.stem, branch: h.branch,
      element: h.element, flyingRelative: h.flyingRelative, moving: false, shi: false });
    // 找爻:本卦 → 動爻變出來的爻 → 伏神
    let found = 'none';
    let cands = [];
    if (rule.kind === 'shi') {
      found = 'primary';
      cands = [fromLine(shiLine)];
    } else if (rule.kind === 'ying') {
      const y = lines.find((l) => l.ying);
      if (y) { found = 'primary'; cands = [fromLine(y)]; }
    } else {
      const prim = lines.filter((l) => l.relative === rule.relative);
      const chg = lines.filter((l) => l.moving && l.changed && l.changed.relative === rule.relative);
      const hid = (Array.isArray(n.hidden) ? n.hidden : []).filter((h) => h.relative === rule.relative);
      if (prim.length) { found = 'primary'; cands = prim.map(fromLine); }
      else if (chg.length) { found = 'changed'; cands = chg.map(fromChanged); }
      else if (hid.length) { found = 'hidden'; cands = hid.map(fromHidden); }
    }
    cands.sort((a, b) => a.position - b.position);
    // 兩現以上取捨:只在本卦上用持世、唯一動爻兩條;其餘全部列出
    let pickedBy = null;
    let picked = [];
    if (cands.length === 1) { pickedBy = 'only'; picked = [cands[0].position]; }
    else if (cands.length > 1) {
      const shiOnes = found === 'primary' ? cands.filter((x) => x.shi) : [];
      const movingOnes = found === 'primary' ? cands.filter((x) => x.moving) : [];
      if (shiOnes.length === 1) { pickedBy = 'shi'; picked = [shiOnes[0].position]; }
      else if (movingOnes.length === 1) { pickedBy = 'moving'; picked = [movingOnes[0].position]; }
      else { pickedBy = 'all'; picked = cands.map((x) => x.position); }
    }
    // 世爻五行對候選五行;候選就是本卦的世爻那一爻時記 chiShi
    const relationOf = (c) => {
      if (c.where === 'primary' && c.position === shiLine.position) return 'chiShi';
      if (c.element === shiLine.element) return 'biHe';
      if (GG_YS_GENERATES[c.element] === shiLine.element) return 'yongShengShi';
      if (GG_YS_GENERATES[shiLine.element] === c.element) return 'shiShengYong';
      if (GG_YS_OVERCOMES[c.element] === shiLine.element) return 'yongKeShi';
      if (GG_YS_OVERCOMES[shiLine.element] === c.element) return 'shiKeYong';
      return null;
    };
    const pickedCands = picked.map((p) => cands.find((x) => x.position === p));
    const relations = pickedCands.map((c) => ({ position: c.position, type: relationOf(c) }));
    return { rule, shi: shiLine, found, pickedBy, picked, relations, cands: pickedCands, count: cands.length };
  }

  // 驗證選填的 yongshen(須在 najia 驗證通過之後呼叫);回傳錯誤字串,合法時回傳 null。
  // 前端 guanguan/tests/ai.tests.js 有一份逐字相同的副本,兩邊要一起改。
  function ggValidateYongshen(y, n) {
    const KEYS = ['ruleSetVersion', 'ruleId', 'added', 'found', 'pickedBy', 'picked', 'relations'];
    if (!y || typeof y !== 'object' || Array.isArray(y)) return '取用神資料格式不對。';
    const ks = Object.keys(y);
    if (ks.length !== KEYS.length || !KEYS.every((k) => ks.includes(k))) return '取用神資料格式不對。';
    if (y.ruleSetVersion !== 'yongshen-v1') return '取用神規則版本不對。';
    if (typeof y.ruleId !== 'string' || !Object.prototype.hasOwnProperty.call(GG_YS_RULES, y.ruleId)) return '取用神規則編號不對。';
    if (typeof y.added !== 'boolean') return '取用神資料格式不對。';
    const e = ggYongshenExpect(y.ruleId, n);
    const bad = '取用神資料與排盤不一致。';
    // 爻位重複只會出在竄改過的排盤(hidden 帶同六親同爻位兩筆);照收會在區塊裡重複列同一爻,一律擋下
    if (new Set(e.picked).size !== e.picked.length) return bad;
    if (y.found !== e.found || y.pickedBy !== e.pickedBy) return bad;
    if (!Array.isArray(y.picked) || y.picked.length !== e.picked.length
      || !y.picked.every((v, i) => Number.isInteger(v) && v === e.picked[i])) {
      return bad;
    }
    if (!Array.isArray(y.relations) || y.relations.length !== e.relations.length) return bad;
    for (let i = 0; i < e.relations.length; i += 1) {
      const r = y.relations[i];
      if (!r || typeof r !== 'object' || Array.isArray(r)) return bad;
      const rk = Object.keys(r);
      if (rk.length !== 2 || !rk.includes('position') || !rk.includes('type')) return bad;
      if (r.position !== e.relations[i].position || r.type !== e.relations[i].type) return bad;
    }
    return null;
  }
  // ── 複製段結束 ──

  const mkAt = (lines, castAt, timezone, ziRule) => GG.reading.create({
    question: '這段合作接下來怎麼走？', askedAt: castAt, castAt, timezone, ziRule,
    castMethod: 'crypto', coins: lines.map(v => COIN[v].slice()), id: 'gg-test'
  });
  const withNajiaFlag = (on, fn) => {
    const prev = GG.CONFIG.aiSendNajia;
    GG.CONFIG.aiSendNajia = on;
    let out;
    try { out = fn(); } catch (e) { GG.CONFIG.aiSendNajia = prev; throw e; }
    if (out && typeof out.then === 'function') return out.finally(() => { GG.CONFIG.aiSendNajia = prev; });
    GG.CONFIG.aiSendNajia = prev;
    return out;
  };
  const NAJIA_DATES = [
    ['2026-12-01T00:00:00.000Z', 'Asia/Taipei', '23'],
    ['2024-02-04T08:30:00.000Z', 'Asia/Taipei', '23'],   // 立春前後
    ['2000-01-01T15:30:00.000Z', 'Asia/Taipei', '00'],   // 當地 23:30，夜子時
    ['1985-06-15T04:00:00.000Z', 'America/New_York', '23']
  ];

  await T.check('CONFIG.aiSendNajia 預設為 true（Worker PR #168 已部署）；旗標關閉時 buildRequest 不帶 najia', () => {
    T.eq(GG.CONFIG.aiSendNajia, true);
    const r = mkReading([9, 7, 8, 7, 6, 7]);
    T.ok(r.najia, '紀錄本身有排盤快照');
    T.ok('najia' in GG.ai.buildRequest(r), '旗標開啟時送 najia');
    withNajiaFlag(false, () => T.ok(!('najia' in GG.ai.buildRequest(r)), '旗標關閉時不送 najia'));
  });
  await T.check('aiSendNajia 開啟：4096 種爻組 × 數個日期都通過 Worker 的 najia 驗證', () => {
    const bad = [];
    let n = 0;
    withNajiaFlag(true, () => {
      NAJIA_DATES.forEach(([at, tz, zi]) => {
        T.allLineSets().forEach(lines => {
          const r = mkAt(lines, at, tz, zi);
          const p = JSON.parse(JSON.stringify(GG.ai.buildRequest(r)));
          n += 1;
          if (!p.najia) { bad.push(lines.join('') + '@' + at + ':缺 najia'); return; }
          const v = violation(p) || ggValidateNajia(p.najia, p.cast.movingLines);
          if (v) bad.push(lines.join('') + '@' + at + ':' + v);
        });
      });
    });
    T.eq(n, 4096 * NAJIA_DATES.length);
    T.eq(bad.length, 0, '不合契約：' + bad.slice(0, 5).join(' '));
  });
  await T.check('najia 內容取自紀錄快照（乾為天、甲子日旬空戌亥之類的欄位照抄）', () => {
    const r = mkAt([7, 7, 7, 7, 7, 7], '2026-12-01T00:00:00.000Z', 'Asia/Taipei', '23');
    const p = withNajiaFlag(true, () => GG.ai.buildRequest(r));
    const nj = r.najia;
    T.deepEq(p.najia.pillars, { year: nj.pillars.year, month: nj.pillars.month, day: nj.pillars.day, hour: nj.pillars.hour });
    T.eq(p.najia.monthBranch, nj.pillars.monthBranch); T.eq(p.najia.dayStem, nj.pillars.dayStem);
    T.deepEq(p.najia.voidBranches, nj.voidBranches);
    T.eq(p.najia.ziRule, '23'); T.eq(p.najia.timezone, 'Asia/Taipei');
    T.deepEq(p.najia.palace, { name: '乾', element: '金', generation: '本宮' });
    T.deepEq(p.najia.lines.map(x => x.stem + x.branch + x.element + x.relative), ['甲子水子孫', '甲寅木妻財', '甲辰土父母', '壬午火官鬼', '壬申金兄弟', '壬戌土父母']);
    T.deepEq(p.najia.lines.map(x => (x.shi ? '世' : '') + (x.ying ? '應' : '')), ['', '', '應', '', '', '世']);
    T.ok(!('hidden' in p.najia), '六親俱全時不帶 hidden');
    T.ok(p.najia.lines.every(x => !('changed' in x)), '靜卦沒有 changed');
  });
  await T.check('najia：天風姤伏神、動爻 changed 只取契約欄位', () => {
    const r = mkAt([8, 7, 7, 9, 7, 7], '2026-12-01T00:00:00.000Z', 'Asia/Taipei', '23');
    const p = withNajiaFlag(true, () => GG.ai.buildRequest(r));
    T.eq(p.najia.palace.generation, '一世');
    T.deepEq(p.najia.hidden, [{ position: 2, relative: '妻財', stem: '甲', branch: '寅', element: '木', flyingRelative: '子孫' }]);
    T.deepEq(Object.keys(p.najia.lines[3].changed).sort(), ['branch', 'element', 'relative', 'stem']);
    T.deepEq(p.cast.movingLines, [4]);
  });
  await T.check('najia：沒有快照時改用 najiaBackfill；兩者都沒有就不送', () => {
    withNajiaFlag(true, () => {
      const r = mkReading([7, 7, 7, 7, 7, 7]);
      const snap = r.najia;
      r.najia = null; r.najiaBackfill = { at: '2026-12-02T00:00:00.000Z', najia: snap };
      const p = GG.ai.buildRequest(r);
      T.ok(p.najia, '用補排盤'); T.eq(ggValidateNajia(p.najia, p.cast.movingLines), null);
      delete r.najiaBackfill;
      T.ok(!('najia' in GG.ai.buildRequest(r)), '沒有盤就不送');
    });
  });
  await T.check('ggValidateNajia 副本會擋下竄改', () => {
    const r = mkAt([9, 7, 7, 7, 7, 7], '2026-12-01T00:00:00.000Z', 'Asia/Taipei', '23');
    const base = JSON.stringify(withNajiaFlag(true, () => GG.ai.buildRequest(r)).najia);
    const mv = [1];
    const bad = [
      n => { n.pillars.year = '甲丑'; }, n => { n.monthBranch = '午'; }, n => { n.voidBranches = ['子', '丑']; },
      n => { n.ziRule = '24'; }, n => { n.timezone = 'Asia/Taipei;drop'; }, n => { n.timezone = 'A'.repeat(65); },
      n => { n.palace.generation = '六世'; }, n => { n.palace.element = '木'; }, n => { n.lines.pop(); },
      n => { n.lines[0].spirit = '麒麟'; }, n => { n.lines[0].relative = '朋友'; }, n => { n.lines[0].element = '火'; },
      n => { n.lines[0].moving = false; delete n.lines[0].changed; }, n => { n.lines[1].shi = 'yes'; },
      n => { n.lines[2].position = 9; }, n => { n.extra = 1; }, n => { n.hidden = new Array(7).fill(n.lines[0]); },
      n => { n.lines[0].changed.relative = '<x>'; }
    ];
    bad.forEach((f, i) => {
      const n = JSON.parse(base); f(n);
      T.ok(ggValidateNajia(n, mv) !== null, '第 ' + i + ' 種竄改應被擋');
    });
    T.eq(ggValidateNajia(JSON.parse(base), mv), null);
    T.ok(ggValidateNajia(JSON.parse(base), [2]) !== null, '動爻與 cast 不一致應被擋');
  });

  await T.check('buildRequest：4096 種爻組都符合契約', () => {
    const bad = [];
    T.allLineSets().forEach(lines => {
      const p = JSON.parse(JSON.stringify(GG.ai.buildRequest(mkReading(lines))));
      const v = violation(p);
      if (v) bad.push(lines.join('') + ':' + v);
    });
    T.eq(bad.length, 0, '不合契約：' + bad.slice(0, 5).join(' '));
  });
  await T.check('ZX-0：changed 為 null、讀本卦卦辭', () => {
    const p = GG.ai.buildRequest(mkReading([7, 7, 7, 7, 7, 7]));
    T.eq(p.cast.ruleId, 'ZX-0'); T.eq(p.cast.changed, null); T.deepEq(p.cast.movingLines, []);
    T.eq(p.readings.length, 1); T.eq(p.readings[0].label, '卦辭'); T.eq(p.readings[0].primary, true);
    T.eq(p.cast.primary.number, 1); T.eq(p.cast.primary.fullName, '乾為天');
    T.eq(p.cast.ruleText, GG.rules.ZHUXI_V1_META[0].text);
  });
  await T.check('ZX-3：兩讀為貞／悔，皆不標主', () => {
    const p = GG.ai.buildRequest(mkReading([9, 9, 9, 7, 7, 7]));
    T.eq(p.cast.ruleId, 'ZX-3');
    T.deepEq(p.readings.map(x => x.role), ['貞', '悔']);
    T.deepEq(p.readings.map(x => x.primary), [false, false]);
    T.ok(p.cast.changed && p.cast.changed.number > 0);
  });
  await T.check('ZX-2：主讀在前、從讀 role 為 null', () => {
    const p = GG.ai.buildRequest(mkReading([9, 6, 7, 7, 7, 7]));
    T.deepEq(p.readings.map(x => x.primary), [true, false]);
    T.deepEq(p.readings.map(x => x.role), [null, null]);
  });
  await T.check('riskFlags 依問題重算，不用存檔裡的值', () => {
    const r = mkReading([7, 7, 7, 7, 7, 7], '要不要去醫院開刀？');
    r.riskFlags = [];
    T.deepEq(GG.ai.buildRequest(r).riskFlags, ['醫', '開刀']);
  });
  await T.check('過長的問題截在 300 字內，不切斷代理對', () => {
    const r = mkReading([7, 7, 7, 7, 7, 7], 'a'.repeat(298) + '\u{2000B}' + '尾'.repeat(20));
    const p = GG.ai.buildRequest(r);
    T.ok(p.question.length <= 300, '長度 ' + p.question.length);
    T.eq(violation(p), null);
    const last = p.question.charCodeAt(p.question.length - 2);
    T.ok(!(last >= 0xd800 && last <= 0xdbff), '不留下半個代理對');
    T.eq(GG.ai.clip('一二三', 3), '一二三'); T.eq(GG.ai.clip('一二三四', 3), '一二…');
  });

  const reading = mkReading([9, 7, 7, 7, 7, 7]);
  const resp = (status, body) => Promise.resolve({ status, ok: status === 200, json: () => Promise.resolve(body) });
  await T.check('interpret 200：回傳文字與模型，送出的是契約 JSON', async () => {
    let sent = null;
    const res = await GG.ai.interpret(reading, (url, init) => { sent = { url, init }; return resp(200, { reading: '【此刻】\n內容', model: 'claude-x' }); });
    T.deepEq(res, { ok: true, text: '【此刻】\n內容', model: 'claude-x' });
    T.eq(sent.url, GG.CONFIG.aiEndpoint); T.eq(sent.init.method, 'POST');
    T.eq(violation(JSON.parse(sent.init.body)), null);
  });
  await T.check('interpret 429 / 403 / 400 / 502 / 其他 對應中文訊息', async () => {
    const map = { 429: '今天的解讀次數已用完', 403: '來源不被允許', 400: '資料格式不符', 502: '服務暫時無法回應', 500: '服務暫時無法回應', 404: '服務暫時無法回應' };
    for (const s of Object.keys(map)) {
      const res = await GG.ai.interpret(reading, () => resp(+s, { error: 'x' }));
      T.eq(res.ok, false); T.eq(res.error, map[s], 'status ' + s);
      T.eq(res.text, undefined);
    }
  });
  await T.check('interpret：帶 najia 被 400 時拿掉 najia 重送一次，以重送結果為準', async () => {
    const r = mkAt([9, 7, 7, 7, 7, 7], '2026-12-01T00:00:00.000Z', 'Asia/Taipei', '23');
    const prev = GG.CONFIG.aiSendNajia;
    GG.CONFIG.aiSendNajia = true;
    try {
      let bodies = [];
      let res = await GG.ai.interpret(r, (url, init) => {
        const b = JSON.parse(init.body); bodies.push(b);
        return b.najia ? resp(400, { error: '排盤資料不對。' }) : resp(200, { reading: '重送成功', model: 'm' });
      });
      T.eq(bodies.length, 2); T.ok(bodies[0].najia, '第一次帶 najia'); T.ok(!('najia' in bodies[1]), '重送不帶 najia');
      T.eq(violation(bodies[1]), null);
      T.deepEq(res, { ok: true, text: '重送成功', model: 'm', chartDropped: true });
      bodies = [];
      res = await GG.ai.interpret(r, (url, init) => { bodies.push(JSON.parse(init.body)); return resp(400, { error: 'x' }); });
      T.eq(bodies.length, 2, '只重送一次'); T.deepEq(res, { ok: false, status: 400, error: '資料格式不符', chartDropped: true });
      bodies = [];
      res = await GG.ai.interpret(r, (url, init) => { bodies.push(JSON.parse(init.body)); return resp(429, { error: 'x' }); });
      T.eq(bodies.length, 1, '非 400 不重送'); T.eq(res.status, 429); T.ok(!res.chartDropped, '沒重送不標 chartDropped');
      GG.CONFIG.aiSendNajia = false;
      let n = 0;
      res = await GG.ai.interpret(r, () => { n += 1; return resp(400, { error: 'x' }); });
      T.eq(n, 1, '沒帶 najia 的 400 不重送'); T.eq(res.ok, false); T.ok(!res.chartDropped);
    } finally { GG.CONFIG.aiSendNajia = prev; }
  });
  await T.check('interpret 網路錯誤', async () => {
    const res = await GG.ai.interpret(reading, () => Promise.reject(new TypeError('Failed to fetch')));
    T.deepEq(res, { ok: false, error: '連不上解讀服務' });
  });
  await T.check('interpret 逾時會中止請求', async () => {
    let aborted = false;
    const res = await GG.ai.interpret(reading, (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => { aborted = true; reject(new Error('AbortError')); });
    }), { timeoutMs: 30 });
    T.eq(res.ok, false); T.ok(res.error.indexOf('逾時') >= 0, res.error); T.ok(aborted, '應呼叫 abort');
  });
  await T.check('interpret 200 但沒有文字或 JSON 壞掉：視為失敗；成功時 text 一定是非空字串', async () => {
    for (const body of [{}, { reading: '' }, { reading: '   ' }, { reading: 5 }, null]) {
      const res = await GG.ai.interpret(reading, () => resp(200, body));
      T.eq(res.ok, false); T.eq(res.error, '服務沒有回傳解讀內容');
    }
    const broken = await GG.ai.interpret(reading, () => Promise.resolve({ status: 200, json: () => Promise.reject(new SyntaxError('bad')) }));
    T.eq(broken.ok, false);
    const noModel = await GG.ai.interpret(reading, () => resp(200, { reading: '內容' }));
    T.eq(noModel.ok, true); T.eq(noModel.text, '內容'); T.eq(noModel.model, '');
  });

  // ══ 3a 新模式（suggest／synthesis），3b 加上 qian 與擲筊、籤的 facts ══
  // 以下標準版區塊（3a 由 Task 9、3b 由 Task 6）要「逐字貼進 ven-i/worker.js」；3b 新增 ggValidateJiaobeiFacts、
  // ggValidateQianFacts、ggValidateQian，並擴充 ggValidateSuggest、ggValidateSynthesis 的方法 id；3c 新增 ggValidateSlipPhoto、ggValidateOcr。
  // 依賴（Worker 內已有同名函式，上方為其逐字副本）：ggIsStr、ggValidHex、ggValidate（單卦請求驗證）、ggValidateNajia。
  // ── 標準版開始（3a Task 9、3b Task 6 逐字複製）──
  // /guanguan 新模式的請求驗證。回傳錯誤字串，合法時回傳 null。未知欄位一律拒收。
  // 契約：
  //   suggest   請求 { mode:'suggest', question, methods:[{ id, name, goodFor:[string] }] }
  //             回應 { items:[{ id, reason }], model }
  //   synthesis 請求 { mode:'synthesis', question, riskFlags:[string], methods:[{ id, castAt, facts }] }（1–4 種、id 不重複）
  //             facts 依 facts.method（須與 id 相同）：liuyao＝{ method, cast, readings, najia? }；meihua＝見 ggValidateMeihuaFacts；
  //             jiaobei＝見 ggValidateJiaobeiFacts；qian＝見 ggValidateQianFacts
  //             回應 { reading, model }
  //   qian      請求 { mode:'qian', question, facts, riskFlags:[string] }（單支籤解讀；facts 同 synthesis 的 qian）
  //             回應 { reading, model }
  function ggValidateSuggest(p) {
    const METHOD_IDS = ['liuyao', 'meihua', 'jiaobei', 'qian'];
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    const isStr = ggIsStr;
    if (!isObj(p) || !onlyKeys(p, ['mode', 'question', 'methods'])) return '請求格式不對。';
    if (p.mode !== 'suggest') return '模式不對。';
    if (!isStr(p.question, 1, 300) || !p.question.trim()) return '問題請寫 1 到 300 字。';
    if (!Array.isArray(p.methods) || p.methods.length < 1 || p.methods.length > METHOD_IDS.length) return '方法清單不對。';
    const seen = [];
    for (const m of p.methods) {
      if (!isObj(m) || !onlyKeys(m, ['id', 'name', 'goodFor'])) return '方法資料格式不對。';
      if (typeof m.id !== 'string' || !METHOD_IDS.includes(m.id) || seen.includes(m.id)) return '方法編號不對。';
      seen.push(m.id);
      if (!isStr(m.name, 1, 20)) return '方法名稱不對。';
      if (!Array.isArray(m.goodFor) || m.goodFor.length < 1 || m.goodFor.length > 3
        || !m.goodFor.every((s) => isStr(s, 1, 200))) return '方法說明不對。';
    }
    return null;
  }

  // 梅花易數的 AI 事實（GG.methods.aiFacts 的 meihua 分支）；回傳錯誤字串或 null。
  function ggValidateMeihuaFacts(f) {
    const TRIGRAMS = ['乾', '兌', '離', '震', '巽', '坎', '艮', '坤'];
    const TRIGRAM_ELEMENT = { 乾: '金', 兌: '金', 離: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
    const RELATIONS = ['用生體', '體克用', '比和', '體生用', '用克體'];
    const TEXT_STATUS = ['verified', 'disputed', 'pending'];
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    const isStr = ggIsStr;
    // 生剋由五行算出：生＝木火土金水依序相生；克＝隔一位相克
    const ORDER = ['木', '火', '土', '金', '水'];
    const generates = (a, b) => ORDER[(ORDER.indexOf(a) + 1) % 5] === b;
    const overcomes = (a, b) => ORDER[(ORDER.indexOf(a) + 2) % 5] === b;
    const relationOf = (ti, yong) => {
      if (ti === yong) return '比和';
      if (generates(yong, ti)) return '用生體';
      if (generates(ti, yong)) return '體生用';
      if (overcomes(ti, yong)) return '體克用';
      return '用克體';
    };
    const hexOk = (h) => isObj(h) && onlyKeys(h, ['number', 'name', 'fullName']) && ggValidHex(h);
    const sideOk = (s) => isObj(s) && onlyKeys(s, ['trigram', 'element']) && typeof s.trigram === 'string'
      && TRIGRAMS.includes(s.trigram) && s.element === TRIGRAM_ELEMENT[s.trigram];
    if (!isObj(f) || !onlyKeys(f, ['method', 'castBy', 'primary', 'mutual', 'changed', 'movingLine', 'ti', 'yong',
      'relation', 'readings', 'relationQuote'])) return '梅花資料格式不對。';
    if (f.method !== 'meihua') return '梅花資料的方法不對。';
    if (f.castBy !== 'time' && f.castBy !== 'numbers') return '梅花起卦方式不對。';
    if (!hexOk(f.primary) || !hexOk(f.mutual) || !hexOk(f.changed)) return '梅花卦資料不對。';
    if (!Number.isInteger(f.movingLine) || f.movingLine < 1 || f.movingLine > 6) return '梅花動爻不對。';
    if (!sideOk(f.ti) || !sideOk(f.yong)) return '梅花體用資料不對。';
    if (typeof f.relation !== 'string' || !RELATIONS.includes(f.relation)) return '梅花體用關係不對。';
    if (f.relation !== relationOf(f.ti.element, f.yong.element)) return '梅花體用關係與五行不一致。';
    if (!Array.isArray(f.readings) || f.readings.length !== 2) return '梅花經文資料應為 2 筆。';
    let primaries = 0;
    for (const x of f.readings) {
      if (!isObj(x) || !onlyKeys(x, ['hexName', 'label', 'role', 'primary', 'original', 'literal', 'textStatus'])) {
        return '梅花經文格式不對。';
      }
      if (!isStr(x.hexName, 1, 20) || !isStr(x.label, 1, 40)) return '梅花經文標題不對。';
      if (x.role !== null) return '梅花經文角色不對。';
      if (typeof x.primary !== 'boolean') return '梅花經文主讀標記不對。';
      if (x.primary) primaries += 1;
      if (!isStr(x.original, 1, 200) || !isStr(x.literal, 0, 400)) return '梅花經文長度不對。';
      if (!TEXT_STATUS.includes(x.textStatus)) return '梅花經文查證狀態不對。';
    }
    if (primaries !== 1) return '梅花主讀須剛好一筆。';
    if (f.relationQuote !== undefined) {
      const q = f.relationQuote;
      if (!isObj(q) || !onlyKeys(q, ['original', 'status', 'sourceId']) || !isStr(q.original, 1, 100)
        || !TEXT_STATUS.includes(q.status) || !isStr(q.sourceId, 1, 40)) return '體用引文不對。';
    }
    return null;
  }

  // 六爻的 AI 事實：沿用單卦請求的檢查（cast、readings），najia 另驗。
  function ggValidateLiuyaoFacts(f) {
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    if (!isObj(f) || !Object.keys(f).every((k) => ['method', 'cast', 'readings', 'najia'].includes(k))) {
      return '六爻資料格式不對。';
    }
    if (f.method !== 'liuyao') return '六爻資料的方法不對。';
    if (!isObj(f.cast) || !Object.keys(f.cast).every((k) => ['primary', 'changed', 'movingLines', 'ruleId', 'ruleText'].includes(k))) {
      return '排盤資料有不認得的欄位。';
    }
    if (!Array.isArray(f.readings) || !f.readings.every((x) => isObj(x)
      && Object.keys(x).every((k) => ['hexName', 'label', 'role', 'primary', 'original', 'literal', 'textStatus'].includes(k)))) {
      return '經文資料有不認得的欄位。';
    }
    const hexKeys = (h) => onlyKeys(h, ['number', 'name', 'fullName']);
    if (!isObj(f.cast.primary) || !hexKeys(f.cast.primary)
      || (f.cast.changed !== null && (!isObj(f.cast.changed) || !hexKeys(f.cast.changed)))) {
      return '排盤的卦資料有不認得的欄位。';
    }
    const single = ggValidate({ question: 'x', cast: f.cast, readings: f.readings, riskFlags: [] });
    if (single) return single;
    if (f.najia !== undefined) {
      const nj = ggValidateNajia(f.najia, f.cast.movingLines);
      if (nj) return nj;
    }
    return null;
  }

  function ggValidateSynthesis(p) {
    const METHOD_IDS = ['liuyao', 'meihua', 'jiaobei', 'qian'];
    const FACTS = { liuyao: ggValidateLiuyaoFacts, meihua: ggValidateMeihuaFacts, jiaobei: ggValidateJiaobeiFacts, qian: ggValidateQianFacts };
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    const isStr = ggIsStr;
    if (!isObj(p) || !onlyKeys(p, ['mode', 'question', 'riskFlags', 'methods'])) return '請求格式不對。';
    if (p.mode !== 'synthesis') return '模式不對。';
    if (!isStr(p.question, 1, 300) || !p.question.trim()) return '問題請寫 1 到 300 字。';
    if (!Array.isArray(p.riskFlags) || p.riskFlags.length > 20 || !p.riskFlags.every((s) => isStr(s, 1, 10))) {
      return '風險標記不對。';
    }
    if (!Array.isArray(p.methods) || p.methods.length < 1 || p.methods.length > 4) return '合參的方法應為 1 到 4 種。';
    const seen = [];
    for (const m of p.methods) {
      if (!isObj(m) || !onlyKeys(m, ['id', 'castAt', 'facts'])) return '方法資料格式不對。';
      if (typeof m.id !== 'string' || !METHOD_IDS.includes(m.id) || seen.includes(m.id)) return '方法編號不對。';
      seen.push(m.id);
      if (!isStr(m.castAt, 20, 30) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/.test(m.castAt)) return '起卦時間不對。';
      // 依 facts.method 分派，且必須與 id 相同
      if (!isObj(m.facts) || m.facts.method !== m.id) return '方法資料與編號不一致。';
      const bad = FACTS[m.facts.method](m.facts);
      if (bad) return bad;
    }
    return null;
  }

  // 擲筊的 AI 事實（GG.methods.aiFacts 的 jiaobei 分支）；回傳錯誤字串或 null。名稱、faces、meaning 須成組對應。
  function ggValidateJiaobeiFacts(f) {
    const RESULTS = {
      聖筊: { faces: '一平一凸', meaning: '允、同意' },
      笑筊: { faces: '兩平', meaning: '不明，或請再想清楚' },
      陰筊: { faces: '兩凸', meaning: '否、不允' }
    };
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    if (!isObj(f) || !onlyKeys(f, ['method', 'castBy', 'result', 'faces', 'meaning'])) return '擲筊資料格式不對。';
    if (f.method !== 'jiaobei') return '擲筊資料的方法不對。';
    if (f.castBy !== 'online' && f.castBy !== 'physical') return '擲筊方式不對。';
    if (typeof f.result !== 'string' || !Object.prototype.hasOwnProperty.call(RESULTS, f.result)) return '擲筊結果不對。';
    if (f.faces !== RESULTS[f.result].faces || f.meaning !== RESULTS[f.result].meaning) return '擲筊結果與意義不一致。';
    return null;
  }

  // 籤詩的 AI 事實（GG.methods.aiFacts 的 qian 分支）；回傳錯誤字串或 null。
  // textSource：canonical＝工具資料檔的詩文快照；user＝使用者自貼原文（ganzhi、wuxingNote、status 為 null，slipId 可為 null）。
  // 干支只在 canonical 時依籤號公式檢查：天干索引 s＝floor((n−1)÷6)，地支索引＝(s mod 2)＋2×((n−1) mod 6)。
  // 3d 多籤系：tradition 是籤系顯示名稱，依名稱分籤系——「六十甲子籤」籤號 1–60、canonical 須干支與五行說明且干支相符；
  // 「關帝一百籤」籤號 1–100、canonical 須 palace 與 title、ganzhi 與 wuxingNote 為 null；其他名稱或 null 籤號 1–200。
  // canonical 的 tradition 必須是這兩個名稱之一。12 鍵必填（線上 v=3c1 前端只送這 12 鍵）；選填 5 鍵：
  // palace（兩個天干字|null）、title（≤20|null）、grades（[{ sourceId≤40, text≤8 }] ≤4，各來源等第）——只在關帝一百籤 canonical；
  // paperGrade（≤8|null）、paperMatters（string[0..15] 每則 ≤40）——籤紙上的等第與事項判語，只在實體籤（castBy:'temple'）。
  function ggValidateQianFacts(f) {
    const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const TEXT_STATUS = ['verified', 'disputed', 'pending'];
    const KEYS = ['method', 'castBy', 'tradition', 'version', 'slipId', 'ganzhi', 'lines', 'wuxingNote', 'allusions',
      'status', 'textSource', 'drawCount'];
    const OPTIONAL = ['palace', 'title', 'grades', 'paperGrade', 'paperMatters'];
    const JIAZI = '六十甲子籤', GUANDI = '關帝一百籤';
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    const hasAll = (o, keys) => keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));
    // 依碼點計字數（前端以碼點截斷自貼原文，罕用字不會被算成兩字）；拒收控制字元、換行類與 bidi 控制字元
    const isText = (v, max) => typeof v === 'string' && v.trim().length >= 1 && Array.from(v).length <= max
      && !/[\u0000-\u001F\u007F\u0085\u2028\u2029\u202A-\u202E\u2066-\u2069]/.test(v);
    const textOrNull = (v, max) => v === null || isText(v, max);
    const isPalace = (v) => typeof v === 'string' && v.length === 2 && STEMS.includes(v[0]) && STEMS.includes(v[1]);
    const gradeOk = (g) => isObj(g) && onlyKeys(g, ['sourceId', 'text']) && hasAll(g, ['sourceId', 'text'])
      && isText(g.sourceId, 40) && isText(g.text, 8);
    const has = (k) => Object.prototype.hasOwnProperty.call(f, k);
    const isGanzhi = (v) => typeof v === 'string' && v.length === 2 && STEMS.includes(v[0]) && BRANCHES.includes(v[1])
      && STEMS.indexOf(v[0]) % 2 === BRANCHES.indexOf(v[1]) % 2;
    const ganzhiOf = (n) => {
      const s = Math.floor((n - 1) / 6);
      return STEMS[s] + BRANCHES[(s % 2) + 2 * ((n - 1) % 6)];
    };
    if (!isObj(f) || !onlyKeys(f, KEYS.concat(OPTIONAL)) || !hasAll(f, KEYS)) return '籤詩資料格式不對。';
    if (f.method !== 'qian') return '籤詩資料的方法不對。';
    if (f.castBy !== 'online' && f.castBy !== 'temple') return '求籤方式不對。';
    if (f.textSource !== 'canonical' && f.textSource !== 'user') return '籤詩來源不對。';
    if (!textOrNull(f.tradition, 20) || !textOrNull(f.version, 40)) return '籤系資料不對。';
    const maxSlip = f.tradition === JIAZI ? 60 : (f.tradition === GUANDI ? 100 : 200);
    if (f.slipId !== null && (!Number.isInteger(f.slipId) || f.slipId < 1 || f.slipId > maxSlip)) return '籤號不對。';
    if (f.ganzhi !== null && !isGanzhi(f.ganzhi)) return '籤的干支不對。';
    if (!Array.isArray(f.lines) || f.lines.length < 1 || f.lines.length > 8 || !f.lines.every((s) => isText(s, 40))) {
      return '籤詩詩句應為 1 到 8 行、每行 1 到 40 字。';
    }
    if (!textOrNull(f.wuxingNote, 40)) return '籤的五行說明不對。';
    if (!Array.isArray(f.allusions) || f.allusions.length > 8 || !f.allusions.every((s) => isText(s, 20))) return '籤的典故標題不對。';
    if (f.status !== null && !TEXT_STATUS.includes(f.status)) return '籤詩查證狀態不對。';
    // 選填鍵：省略等同 null／空陣列
    const palace = has('palace') ? f.palace : null, title = has('title') ? f.title : null;
    const grades = has('grades') ? f.grades : [];
    const paperGrade = has('paperGrade') ? f.paperGrade : null, paperMatters = has('paperMatters') ? f.paperMatters : [];
    if (palace !== null && !isPalace(palace)) return '籤的宮位不對。';
    if (!textOrNull(title, 20)) return '籤題不對。';
    if (!Array.isArray(grades) || grades.length > 4 || !grades.every(gradeOk)) return '籤的各來源等第不對。';
    if (!textOrNull(paperGrade, 8)) return '籤紙上的吉凶等第不對。';
    if (!Array.isArray(paperMatters) || paperMatters.length > 15 || !paperMatters.every((s) => isText(s, 40))) return '籤紙上的事項判語不對。';
    if (f.castBy !== 'temple' && (paperGrade !== null || paperMatters.length !== 0)) return '只有實體籤才有籤紙上的吉凶與判語。';
    // 線上求籤一定用資料檔詩文並有抽籤次數；實體籤沒有抽籤次數
    if (f.castBy === 'online') {
      if (f.textSource !== 'canonical' || !Number.isInteger(f.drawCount) || f.drawCount < 1 || f.drawCount > 1000) return '抽籤次數不對。';
    } else if (f.drawCount !== null) {
      return '抽籤次數不對。';
    }
    if (f.textSource === 'canonical') {
      if (f.tradition !== JIAZI && f.tradition !== GUANDI) return '籤系不對。';
      if (f.version === null || f.slipId === null || f.status === null) return '籤詩資料缺漏。';
      if (f.tradition === JIAZI) {
        if (f.ganzhi === null || f.wuxingNote === null) return '籤詩資料缺漏。';
        if (f.ganzhi !== ganzhiOf(f.slipId)) return '籤號與干支不一致。';
        if (palace !== null || title !== null || grades.length !== 0) return '六十甲子籤不應有宮位、籤題或各來源等第。';
      } else {
        if (palace === null || title === null) return '籤詩資料缺漏。';
        if (f.ganzhi !== null || f.wuxingNote !== null) return '關帝一百籤不應有干支或五行說明。';
      }
    } else if (f.ganzhi !== null || f.wuxingNote !== null || f.status !== null) {
      return '自貼籤詩不應有干支、五行說明或查證狀態。';
    } else if (palace !== null || title !== null || grades.length !== 0) {
      return '自貼籤詩不應有宮位、籤題或各來源等第。';
    }
    return null;
  }

  // 單支籤解讀請求 { mode:'qian', question, facts, riskFlags }；回傳錯誤字串或 null。
  function ggValidateQian(p) {
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    if (!isObj(p) || !onlyKeys(p, ['mode', 'question', 'facts', 'riskFlags'])) return '請求格式不對。';
    if (p.mode !== 'qian') return '模式不對。';
    if (typeof p.question !== 'string' || !p.question.trim() || p.question.trim().length > 300) return '問題請寫 1 到 300 字。';
    const fl = p.riskFlags;
    if (!Array.isArray(fl) || fl.length > 20 || !fl.every((s) => ggIsStr(s, 1, 10))) return '風險標記不對。';
    return ggValidateQianFacts(p.facts);
  }

  // 梅花易數單卦解讀請求 { mode:'meihua', question, facts, riskFlags }；facts 與合參的梅花事實相同；回傳錯誤字串或 null。
  function ggValidateMeihua(p) {
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    if (!isObj(p) || !onlyKeys(p, ['mode', 'question', 'facts', 'riskFlags'])) return '請求格式不對。';
    if (p.mode !== 'meihua') return '模式不對。';
    if (typeof p.question !== 'string' || !p.question.trim() || p.question.trim().length > 300) return '問題請寫 1 到 300 字。';
    const fl = p.riskFlags;
    if (!Array.isArray(fl) || fl.length > 20 || !fl.every((s) => ggIsStr(s, 1, 10))) return '風險標記不對。';
    return ggValidateMeihuaFacts(p.facts);
  }

  // 拍照辨籤請求 { mode:'slipPhoto', image:{ mediaType:'image/jpeg', data:<base64> }, ocrSchema?:2 }；回傳錯誤字串或 null。
  // ocrSchema 選填、只能是 2（回 12 鍵辨識稿）；省略時回原 8 鍵（線上 v=3c1 前端）。
  // base64 只含 A–Z a–z 0–9 + / 與結尾最多兩個 =、長度是 4 的倍數；解碼後大小用公式算（長度÷4×3−結尾 = 個數），不實際解碼。
  // JPEG 檔頭 FF D8 FF 的 base64 一定以 /9j/ 起頭。
  function ggValidateSlipPhoto(p) {
    const MAX_BYTES = 1500000;
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
    const hasAll = (o, keys) => keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));
    if (!isObj(p) || !onlyKeys(p, ['mode', 'image', 'ocrSchema']) || !hasAll(p, ['mode', 'image'])) return '請求格式不對。';
    if (p.mode !== 'slipPhoto') return '模式不對。';
    if (Object.prototype.hasOwnProperty.call(p, 'ocrSchema') && p.ocrSchema !== 2) return '請求格式不對。';
    const img = p.image;
    if (!isObj(img) || !onlyKeys(img, ['mediaType', 'data']) || !hasAll(img, ['mediaType', 'data'])) return '照片格式不對。';
    if (img.mediaType !== 'image/jpeg') return '照片格式不對。';
    const d = img.data;
    if (typeof d !== 'string' || d.length === 0 || d.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return '照片格式不對。';
    const pad = d.endsWith('==') ? 2 : (d.endsWith('=') ? 1 : 0);
    const bytes = (d.length / 4) * 3 - pad;
    if (bytes < 1) return '照片格式不對。';
    if (bytes > MAX_BYTES) return '照片太大。';
    if (!d.startsWith('/9j/')) return '照片格式不對。';
    return null;
  }

  // 拍照辨籤的辨識稿（模型輸出，Worker 驗證後才轉給前端）；回傳錯誤字串或 null。
  // schema 省略：鍵必須剛好 8 個 { readable, slipNumber:1–200|null, ganzhi:合法干支|null, lines:[0..8] 每列 1–40 字,
  //   traditionLabel:≤20|null, temple:≤30|null, deity:≤20|null, unclear:[0..8] 每則 1–40 字 }；readable:false 時 lines 必須是空陣列。
  // schema===2：鍵必須剛好 12 個，原 8 鍵外加 grade:1–8 字|null、matters:[0..15] 每則 1–40 字、palace:兩個天干字|null、
  //   slipTitle:1–20 字|null；readable:false 時 lines 與 matters 都必須是空陣列。
  function ggValidateOcr(o, schema) {
    const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const BASE_KEYS = ['readable', 'slipNumber', 'ganzhi', 'lines', 'traditionLabel', 'temple', 'deity', 'unclear'];
    const v2 = schema === 2;
    const KEYS = v2 ? BASE_KEYS.concat(['grade', 'matters', 'palace', 'slipTitle']) : BASE_KEYS;
    const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const onlyKeys = (x, keys) => Object.keys(x).every((k) => keys.includes(k));
    const hasAll = (x, keys) => keys.every((k) => Object.prototype.hasOwnProperty.call(x, k));
    // 依碼點計字數；控制字元集合與 ggValidateQianFacts 相同
    const isText = (v, max) => typeof v === 'string' && v.trim().length >= 1 && Array.from(v).length <= max
      && !/[\u0000-\u001F\u007F\u0085\u2028\u2029\u202A-\u202E\u2066-\u2069]/.test(v);
    const textOrNull = (v, max) => v === null || isText(v, max);
    const isGanzhi = (v) => typeof v === 'string' && v.length === 2 && STEMS.includes(v[0]) && BRANCHES.includes(v[1])
      && STEMS.indexOf(v[0]) % 2 === BRANCHES.indexOf(v[1]) % 2;
    const textList = (v, max) => Array.isArray(v) && v.length <= (max || 8) && v.every((s) => isText(s, 40));
    const isPalace = (v) => typeof v === 'string' && v.length === 2 && STEMS.includes(v[0]) && STEMS.includes(v[1]);
    if (!isObj(o) || !onlyKeys(o, KEYS) || !hasAll(o, KEYS)) return '辨識結果格式不對。';
    if (typeof o.readable !== 'boolean') return '辨識結果的可讀標記不對。';
    if (o.slipNumber !== null && (!Number.isInteger(o.slipNumber) || o.slipNumber < 1 || o.slipNumber > 200)) return '辨識結果的籤號不對。';
    if (o.ganzhi !== null && !isGanzhi(o.ganzhi)) return '辨識結果的干支不對。';
    if (!textList(o.lines)) return '辨識結果的詩句應為 0 到 8 列、每列 1 到 40 字。';
    if (!textOrNull(o.traditionLabel, 20) || !textOrNull(o.temple, 30) || !textOrNull(o.deity, 20)) return '辨識結果的籤系、廟名或神明名不對。';
    if (!textList(o.unclear)) return '辨識結果的看不清說明不對。';
    if (o.readable === false && o.lines.length !== 0) return '辨識結果標為讀不到，卻有詩句。';
    if (v2) {
      if (!textOrNull(o.grade, 8)) return '辨識結果的吉凶等第不對。';
      if (!textList(o.matters, 15)) return '辨識結果的事項判語應為 0 到 15 則、每則 1 到 40 字。';
      if (o.palace !== null && !isPalace(o.palace)) return '辨識結果的宮位不對。';
      if (!textOrNull(o.slipTitle, 20)) return '辨識結果的籤題不對。';
      if (o.readable === false && o.matters.length !== 0) return '辨識結果標為讀不到，卻有事項判語。';
    }
    return null;
  }
  // ── 標準版結束 ──

  // 合參贈圖（設計文件 2026-12-09-guanguan-sansan-art-design.md §6.3）：Worker 在標準版區塊之外另加的合參請求驗證，
  // 這裡照 ven-i/worker.js 的 ggValidateSynthesisRequest 逐字抄一份（標準版的 ggValidateSynthesis 不動）：
  // 沒有 art 鍵就是 ggValidateSynthesis；有 art 時先拿掉 art 照原規則驗其餘欄位，再要求 art 恰好是數字 1。
  function ggValidateSynthesisRequest(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p) || !Object.prototype.hasOwnProperty.call(p, 'art')) return ggValidateSynthesis(p);
    // 用 Object.fromEntries 複製:JSON.parse 產生的自有鍵 "__proto__" 會留成自有鍵(Object.assign 會改掉原型,讓多出的鍵躲過嚴格欄位檢查)
    const rest = Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'art'));
    const bad = ggValidateSynthesis(rest);
    if (bad) return bad;
    if (p.art !== 1) return '贈圖欄位不對。';
    return null;
  }

  const NOW = '2026-12-01T00:00:00.000Z';
  const mkMeihua = mi => GG.reading.createMeihua({
    question: '這件事怎麼看', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', meihuaInput: mi, id: 'gg-test', now: NOW
  });
  const mkSession = (planned, status) => ({
    id: 'ggs-test', schema: 1, createdAt: NOW, timezone: 'Asia/Taipei', question: '年底前要不要接這個合作？',
    plannedMethods: planned, readingIds: planned.map((p, i) => 'r' + i), status: status || 'complete', synthesis: []
  });
  const withFlag = async (name, on, fn) => {
    const prev = GG.CONFIG[name];
    GG.CONFIG[name] = on;
    try { return await fn(); } finally { GG.CONFIG[name] = prev; }
  };

  await T.check('config：aiSuggest／aiSynthesis 已開啟（Worker 已上線）；aiSuggestConsent 說明問題在起卦前送出', () => {
    T.eq(GG.CONFIG.aiSuggest, true); T.eq(GG.CONFIG.aiSynthesis, true);
    const t = GG.CONFIG.aiSuggestConsent;
    T.ok(typeof t === 'string' && /問題/.test(t) && /起卦前/.test(t) && /按下/.test(t) && /這台裝置/.test(t));
    T.ok(!/[,;:?!]/.test(t), '全形標點');
  });

  // ── suggest ──
  await T.check('buildSuggestRequest：mode、問題截斷、方法清單取自註冊表，通過驗證', () => withFlag('aiNewMethods', false, () => {
    const p = JSON.parse(JSON.stringify(GG.ai.buildSuggestRequest('  ' + 'a'.repeat(298) + '\u{2000B}尾尾  ')));
    T.eq(p.mode, 'suggest'); T.ok(p.question.length <= 300);
    T.deepEq(Object.keys(p).sort(), ['methods', 'mode', 'question']);
    T.deepEq(p.methods.map(m => m.id), ['liuyao', 'meihua']);
    T.deepEq(p.methods[0], { id: 'liuyao', name: '六爻', goodFor: GG.METHODS[0].goodFor });
    T.eq(ggValidateSuggest(p), null);
    T.eq(ggValidateSuggest(JSON.parse(JSON.stringify(GG.ai.buildSuggestRequest('要不要換工作？')))), null);
  }));
  await T.check('aiNewMethods 為 false：建議請求只有六爻與梅花易數，通過 canonical 驗證；suggest 濾掉新方法', () => withFlag('aiNewMethods', false, async () => {
    T.eq(GG.CONFIG.aiNewMethods, false);
    T.ok(GG.METHODS.some(m => m.id === 'jiaobei') && GG.METHODS.some(m => m.id === 'qian'), '註冊表已有新方法');
    T.deepEq(GG.ai.aiMethodIds(), ['liuyao', 'meihua']);
    const p = JSON.parse(JSON.stringify(GG.ai.buildSuggestRequest('要不要換工作？')));
    T.deepEq(p.methods.map(m => m.id), ['liuyao', 'meihua']);
    T.eq(ggValidateSuggest(p), null);
    await withFlag('aiNewMethods', true, () => T.deepEq(GG.ai.aiMethodIds(), ['liuyao', 'meihua', 'jiaobei', 'qian']));
    await withFlag('aiSuggest', true, async () => {
      const res = await GG.ai.suggest('要不要換工作？', () => resp(200, { model: 'm', items: [{ id: 'qian', reason: '看籤詩。' }, { id: 'jiaobei', reason: '問可否。' }, { id: 'meihua', reason: '看體用。' }] }));
      T.eq(res.ok, true); T.deepEq(res.items.map(x => x.id), ['meihua']);
    });
  }));
  await T.check('suggest：旗標關閉時不送出', async () => {
    let n = 0;
    const res = await withFlag('aiSuggest', false, () => GG.ai.suggest('要不要換工作？', () => { n += 1; return resp(200, {}); }));
    T.eq(n, 0); T.eq(res.ok, false); T.ok(res.error.length > 0);
  });
  await T.check('suggest：空問題不送出', async () => {
    await withFlag('aiSuggest', true, async () => {
      let n = 0;
      const res = await GG.ai.suggest('   ', () => { n += 1; return resp(200, {}); });
      T.eq(n, 0); T.eq(res.ok, false);
    });
  });
  await T.check('suggest 200：只留清單內 id、去重、理由截斷；送出的是契約 JSON', async () => {
    await withFlag('aiSuggest', true, async () => {
      let sent = null;
      const res = await GG.ai.suggest('要不要換工作？', (url, init) => {
        sent = { url, init };
        return resp(200, { model: 'claude-x', items: [
          { id: 'meihua', reason: '想看我與這件事的相對位置。' + '長'.repeat(300) },
          { id: 'tarot', reason: '清單外' }, { id: 'liuyao', reason: '看來龍去脈。' }, { id: 'liuyao', reason: '重複' },
          { id: 'meihua' }, null, 5, { id: 7, reason: 'x' }
        ] });
      });
      T.eq(res.ok, true); T.eq(res.model, 'claude-x');
      T.deepEq(res.items.map(x => x.id), ['meihua', 'liuyao']);
      T.ok(res.items[0].reason.length <= 120, '理由截斷'); T.eq(res.items[1].reason, '看來龍去脈。');
      T.eq(sent.url, GG.CONFIG.aiEndpoint); T.eq(sent.init.method, 'POST');
      T.eq(ggValidateSuggest(JSON.parse(sent.init.body)), null);
    });
  });
  await T.check('suggest：全部被丟棄或格式不對回 ok:false；HTTP 錯誤照舊對應', async () => {
    await withFlag('aiSuggest', true, async () => {
      for (const body of [{}, { items: [] }, { items: 'x' }, { items: [{ id: 'tarot', reason: 'x' }] }, null]) {
        const res = await GG.ai.suggest('問題', () => resp(200, body));
        T.eq(res.ok, false, JSON.stringify(body));
      }
      T.eq((await GG.ai.suggest('問題', () => resp(429, {}))).error, '今天的解讀次數已用完');
      T.eq((await GG.ai.suggest('問題', () => Promise.reject(new TypeError('x')))).error, '連不上解讀服務');
    });
  });
  await T.check('ggValidateSuggest 擋下壞請求', () => {
    const base = JSON.stringify(GG.ai.buildSuggestRequest('要不要換工作？'));
    const bad = [
      p => { p.mode = 'synthesis'; }, p => { delete p.mode; }, p => { p.extra = 1; }, p => { p.question = '  '; },
      p => { p.question = 'a'.repeat(301); }, p => { p.methods = []; }, p => { p.methods[0].id = 'tarot'; },
      p => { p.methods[1].id = 'liuyao'; }, p => { p.methods[0].extra = 1; }, p => { p.methods[0].goodFor = []; },
      p => { p.methods[0].goodFor = 'x'; }, p => { p.methods[0].goodFor[0] = 'a'.repeat(201); }, p => { p.methods[0].name = ''; },
      p => { p.methods = 'x'; }, p => { p.methods.push({ id: 'liuyao', name: 'a', goodFor: ['a'] }); }
    ];
    bad.forEach((f, i) => { const p = JSON.parse(base); f(p); T.ok(ggValidateSuggest(p) !== null, '第 ' + i + ' 種應被擋'); });
    T.ok(ggValidateSuggest(null) !== null && ggValidateSuggest([]) !== null);
  });

  // ── synthesis ──
  const liuyaoRec = (lines, at) => mkAt(lines, at || NOW, 'Asia/Taipei', '23');
  const synthCases = () => {
    const out = [];
    [[9, 7, 8, 7, 7, 7], [7, 7, 7, 7, 7, 7], [6, 6, 6, 9, 9, 9]].forEach(l => out.push(['liuyao ' + l.join(''), liuyaoRec(l)]));
    out.push(['meihua time', mkMeihua({ method: 'time' })]);
    out.push(['meihua numbers', mkMeihua({ method: 'numbers', numbers: [2, 3] })]);
    out.push(['meihua 乾為天', mkMeihua({ method: 'numbers', numbers: [8, 8] })]);
    out.push(['meihua 乾乾', mkMeihua({ method: 'numbers', numbers: [1, 1] })]);
    return out;
  };
  await T.check('buildSynthesisRequest：各種紀錄（六爻銅錢與蓍草、有無 najia、梅花含乾為天）都通過驗證', () => {
    const cases = synthCases();
    const yarrow = liuyaoRec([8, 7, 9, 7, 7, 6]); yarrow.castTool = 'yarrow';
    cases.push(['liuyao yarrow', yarrow]);
    let n = 0;
    [true, false].forEach(on => withNajiaFlag(on, () => cases.forEach(([name, rec]) => {
      const planned = [{ id: GG.methods.methodOf(rec), castOption: 'x' }];
      const p = JSON.parse(JSON.stringify(GG.ai.buildSynthesisRequest(mkSession(planned), [rec])));
      n += 1;
      T.eq(ggValidateSynthesis(p), null, name + ' najia=' + on);
      T.eq(p.mode, 'synthesis'); T.eq(p.methods.length, 1); T.eq(p.methods[0].castAt, rec.castAt);
      if (planned[0].id === 'liuyao') T.eq('najia' in p.methods[0].facts, on, name + ' najia 旗標');
    })));
    T.eq(n, cases.length * 2);
  });
  await T.check('buildSynthesisRequest：梅花乾為天（體用同為乾）也合格，facts 即 aiFacts', () => {
    const rec = mkMeihua({ method: 'numbers', numbers: [8, 8] });
    const ten = GG.ai.buildSynthesisRequest(mkSession([{ id: 'meihua', castOption: 'numbers' }]), [rec]);
    T.eq(ggValidateSynthesis(JSON.parse(JSON.stringify(ten))), null);
    T.deepEq(ten.methods[0].facts, GG.methods.aiFacts(rec));
  });
  await T.check('buildSynthesisRequest：兩種方法並列、順序依席計畫；question 與 riskFlags 取自席；不含紀錄／席 id', () => {
    const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'time' });
    const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'time' }]);
    s.question = '要不要去醫院開刀？';
    const p = JSON.parse(JSON.stringify(GG.ai.buildSynthesisRequest(s, [a, b])));
    T.deepEq(p.methods.map(m => m.id), ['liuyao', 'meihua']);
    T.eq(p.question, s.question); T.deepEq(p.riskFlags, ['醫', '開刀']);
    T.eq(ggValidateSynthesis(p), null);
    const txt = JSON.stringify(p);
    T.ok(txt.indexOf('gg-test') < 0 && txt.indexOf('ggs-test') < 0);
  });
  await T.check('buildSynthesisRequest：長問題截斷', () => {
    const a = liuyaoRec([7, 7, 7, 7, 7, 7]);
    const s = mkSession([{ id: 'liuyao', castOption: 'coins' }]); s.question = '問'.repeat(400);
    const p = GG.ai.buildSynthesisRequest(s, [a]);
    T.ok(p.question.length <= 300); T.eq(ggValidateSynthesis(JSON.parse(JSON.stringify(p))), null);
  });
  await T.check('synthesize：旗標關閉、席未完成、紀錄與計畫不符，都不送出', async () => {
    const a = liuyaoRec([9, 7, 7, 7, 7, 7]);
    const done = mkSession([{ id: 'liuyao', castOption: 'coins' }]);
    let n = 0;
    const f = () => { n += 1; return resp(200, { reading: 'x', model: 'm' }); };
    let res = await withFlag('aiSynthesis', false, () => GG.ai.synthesize(done, [a], f));
    T.eq(res.ok, false); T.eq(n, 0, '旗標關閉');
    await withFlag('aiSynthesis', true, async () => {
      res = await GG.ai.synthesize(mkSession(done.plannedMethods, 'open'), [a], f);
      T.eq(res.ok, false); T.ok(/占完|完成/.test(res.error), res.error);
      res = await GG.ai.synthesize(done, [], f); T.eq(res.ok, false);
      res = await GG.ai.synthesize(done, [mkMeihua({ method: 'time' })], f); T.eq(res.ok, false, '方法與計畫不符');
      res = await GG.ai.synthesize(done, [a, a], f); T.eq(res.ok, false, '數量不符');
      res = await GG.ai.synthesize(null, [a], f); T.eq(res.ok, false);
      T.eq(n, 0, '以上都不該送出');
    });
  });
  await T.check('synthesize 200：回傳文字與模型，送出的是契約 JSON；HTTP 錯誤照舊對應', async () => {
    await withFlag('aiSynthesis', true, () => withFlag('aiSynthesisArt', true, async () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
      let sent = null;
      const res = await GG.ai.synthesize(s, [a, b], (url, init) => { sent = { url, init }; return resp(200, { reading: '【定錨】\n內容', model: 'claude-x' }); });
      T.deepEq(res, { ok: true, text: '【定錨】\n內容', model: 'claude-x' });
      // 合參贈圖旗標開（預設關，這裡明確打開）：請求多帶 art:1，依 Worker 的 ggValidateSynthesisRequest 驗證（其餘欄位仍照 ggValidateSynthesis）。
      const sentBody = JSON.parse(sent.init.body);
      T.eq(sentBody.art, 1, '旗標開：請求帶 art:1');
      T.eq(sent.url, GG.CONFIG.aiEndpoint); T.eq(ggValidateSynthesisRequest(sentBody), null);
      T.eq((await GG.ai.synthesize(s, [a, b], () => resp(400, {}))).error, '資料格式不符');
      T.eq((await GG.ai.synthesize(s, [a, b], () => resp(200, {}))).error, '服務沒有回傳解讀內容');
      T.eq((await GG.ai.synthesize(s, [a, b], () => resp(403, {}))).error, '來源不被允許');
    }));
  });
  await T.check('synthesize：najia 被 400 擋下時拿掉 najia 重送一次，結果帶 chartDropped', async () => {
    await withFlag('aiSynthesis', true, () => withFlag('aiSynthesisArt', true, async () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
      await withNajiaFlag(true, async () => {
        const bodies = [];
        const res = await GG.ai.synthesize(s, [a, b], (url, init) => {
          const p = JSON.parse(init.body); bodies.push(p);
          return 'najia' in p.methods[0].facts ? resp(400, {}) : resp(200, { reading: '無排盤解讀', model: 'm' });
        });
        T.eq(bodies.length, 2); T.ok('najia' in bodies[0].methods[0].facts); T.ok(!('najia' in bodies[1].methods[0].facts));
        T.eq(bodies[0].art, 1, '旗標開：第一次請求帶 art:1'); T.eq(bodies[1].art, 1, '旗標開：重送也帶 art:1');
        T.eq(ggValidateSynthesisRequest(bodies[1]), null);
        T.deepEq(res, { ok: true, text: '無排盤解讀', model: 'm', chartDropped: true });
        const bodies2 = [];
        const res2 = await GG.ai.synthesize(s, [a, b], (u, init) => { bodies2.push(JSON.parse(init.body)); return resp(400, {}); });
        T.eq(bodies2.length, 2, '只重送一次'); T.eq(res2.ok, false); T.eq(res2.chartDropped, true);
        const res3 = await GG.ai.synthesize(s, [a, b], () => resp(429, {}));
        T.eq(res3.chartDropped, undefined, '非 400 不重送');
      });
      let n = 0;
      await withNajiaFlag(false, async () => { await GG.ai.synthesize(s, [a, b], () => { n += 1; return resp(400, {}); }); });
      T.eq(n, 1, '沒有 najia 就不重送');
    }));
  });
  // ── 合參贈圖（設計文件 2026-12-09-guanguan-sansan-art-design.md §6.3、§6.4）──
  const artId = () => GG.ART.items[5].id;
  const WHY = '畫面裡的留白，和這次合參說的先停一停相應。';
  await T.check('config：aiSynthesisArt 預設關（2026-12-09 定案關閉，程式與 Worker 支援保留）', () => {
    T.eq(GG.CONFIG.aiSynthesisArt, false);
  });
  await T.check('cleanArt：合格才回 { id, why }（why 去頭尾空白），其餘一律回 null', () => {
    const id = artId();
    T.ok(typeof GG.ai.cleanArt === 'function', 'GG.ai.cleanArt 要匯出');
    T.deepEq(GG.ai.cleanArt({ id, why: WHY }), { id, why: WHY });
    T.deepEq(GG.ai.cleanArt({ id, why: '  ' + WHY + '  ' }), { id, why: WHY }, '去頭尾空白');
    T.deepEq(GG.ai.cleanArt({ id, why: WHY, extra: 1 }), { id, why: WHY }, '多的鍵不帶出來');
    T.deepEq(GG.ai.cleanArt({ id, why: '一二三四五六七八' }), { id, why: '一二三四五六七八' }, '剛好 8 字');
    T.deepEq(GG.ai.cleanArt({ id, why: '字'.repeat(60) }), { id, why: '字'.repeat(60) }, '剛好 60 字');
    T.deepEq(GG.ai.cleanArt({ id, why: '\u{2000B}'.repeat(60) }), { id, why: '\u{2000B}'.repeat(60) }, '以字元計（Array.from），不是 UTF-16 長度');
    const bad = [
      null, undefined, 1, 'x', [], [id, WHY], {},
      { why: WHY }, { id }, { id: 'no-such-art', why: WHY }, { id: 5, why: WHY }, { id: ' ' + id, why: WHY },
      { id, why: 5 }, { id, why: null }, { id, why: '一二三四五六七' }, { id, why: '   一二三四五六七   ' },
      { id, why: '字'.repeat(61) }, { id, why: '\u{2000B}'.repeat(61) },
      { id, why: '畫面裡的留白\n和這次合參相應' }, { id, why: '畫面裡的留白\r和這次合參相應' },
      { id, why: '畫面裡的<b>留白</b>相應' }, { id, why: '畫面裡的留白>和這次相應' },
      { id, why: '畫面裡的【留白】和這次相應' }, { id, why: '畫面裡的留白】和這次相應' }
    ];
    bad.forEach((x, i) => T.eq(GG.ai.cleanArt(x), null, '第 ' + i + ' 種應不合格：' + JSON.stringify(x)));
  });
  await T.check('cleanArt：理由不含控制與格式字元、網址、吉凶與神意字詞（與 Worker 的 ggArtWhyOk 同一套）', () => {
    const id = artId();
    const mid = code => '畫面裡的留白' + String.fromCharCode(code) + '和這次合參相應';
    const control = [0x0000, 0x0009, 0x0007, 0x007F, 0x202E, 0x200B, 0x200D, 0xFEFF, 0x2028, 0x2029].map(mid);
    const url = ['畫面裡的留白 https://a.example', '畫面裡的留白 HTTP:a.example', '畫面裡的留白 ftp://a.example', '畫面裡的留白 WWW.a.example'];
    const ban = ['畫面裡的留白，這件事大吉', '畫面裡的留白，前路有凶', '神明藉畫面裡的留白說話', '畫面裡的留白就是天意',
      '畫面裡的留白會保佑你', '畫面裡的留白，事情註定', '畫面裡的留白，事情注定', '這幅留白是給你的指示'];
    control.concat(url, ban).forEach((why, i) => {
      T.ok(Array.from(why).length >= 8 && Array.from(why).length <= 60, '案例長度要在 8–60 字內：' + i);
      T.eq(GG.ai.cleanArt({ id, why }), null, '第 ' + i + ' 種應不合格：' + JSON.stringify(why));
    });
    const fine = ['不必急，遠山一定還在原來的方向。', '離開網路片刻，畫中人示意先定下心來。', '遠山 A 點到 B 點，' + String.fromCharCode(0x3000) + '先停一停再走。'];
    fine.forEach(why => T.deepEq(GG.ai.cleanArt({ id, why }), { id, why }, '對照應合格：' + why));
  });
  await T.check('照抄的 ggValidateSynthesisRequest：帶 art 時自有的 "__proto__" 鍵不能繞過嚴格欄位檢查', () => {
    const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
    const ok = JSON.parse(JSON.stringify(GG.ai.buildSynthesisRequest(s, [liuyaoRec([9, 7, 7, 7, 7, 7]), mkMeihua({ method: 'numbers', numbers: [2, 3] })])));
    T.eq(ggValidateSynthesisRequest(Object.assign({}, ok, { art: 1 })), null, '合法請求帶 art:1 通過');
    const protoRaw = (obj, inner) => JSON.stringify(obj).replace(/\}$/, ',"__proto__":' + JSON.stringify(inner) + '}');
    const moved = key => { const o = Object.assign({}, ok, { art: 1 }); const v = o[key]; delete o[key]; return protoRaw(o, { [key]: v }); };
    T.eq(ggValidateSynthesisRequest(JSON.parse(protoRaw(ok, { x: 1 }))), '請求格式不對。', '不帶 art 時自有 __proto__ 鍵＝未知鍵');
    [protoRaw(Object.assign({}, ok, { art: 1 }), { x: 1 }), moved('methods'), moved('riskFlags')].forEach((raw, i) => {
      T.eq(ggValidateSynthesisRequest(JSON.parse(raw)), '請求格式不對。', '第 ' + i + ' 種 __proto__ 請求應回請求格式不對');
    });
  });
  await T.check('合參贈圖：旗標關不送 art、回應帶 art 也不回傳；旗標開送 art:1、合格才回傳', async () => {
    await withFlag('aiSynthesis', true, async () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
      const id = artId();
      const run = async body => {
        const sent = [];
        const res = await GG.ai.synthesize(s, [a, b], (url, init) => { sent.push(JSON.parse(init.body)); return resp(200, body); });
        return { res, sent };
      };
      await withFlag('aiSynthesisArt', false, async () => {
        const { res, sent } = await run({ reading: '正文', model: 'm', art: { id, why: WHY } });
        T.eq(sent.length, 1); T.ok(!('art' in sent[0]), '旗標關：請求不帶 art');
        T.eq(ggValidateSynthesis(sent[0]), null, '旗標關：請求就是原本的合參請求');
        T.deepEq(res, { ok: true, text: '正文', model: 'm' }, '旗標關：回傳沒有 art');
      });
      await withFlag('aiSynthesisArt', true, async () => {
        let x = await run({ reading: '正文', model: 'm', art: { id, why: '  ' + WHY + ' ' } });
        T.eq(x.sent[0].art, 1, '旗標開：請求帶 art:1');
        T.eq(ggValidateSynthesisRequest(x.sent[0]), null);
        const rest = Object.assign({}, x.sent[0]); delete rest.art;
        T.deepEq(rest, JSON.parse(JSON.stringify(GG.ai.buildSynthesisRequest(s, [a, b]))), '其餘內容與 buildSynthesisRequest 相同');
        T.deepEq(x.res, { ok: true, text: '正文', model: 'm', art: { id, why: WHY } }, '合格的 art 整理後回傳');
        x = await run({ reading: '正文', model: 'm' });
        T.deepEq(x.res, { ok: true, text: '正文', model: 'm' }, '回應沒有 art：回傳沒有 art 鍵');
        const bads = [null, 'x', [], { id }, { why: WHY }, { id: 'no-such-art', why: WHY }, { id, why: '太短了' },
          { id, why: '字'.repeat(61) }, { id, why: '畫面\n留白和這次合參相應' }, { id, why: '畫面<i>留白</i>相應' }, { id, why: '畫面【留白】和這次相應' }];
        for (const art of bads) {
          const y = await run({ reading: '正文', model: 'm', art });
          T.deepEq(y.res, { ok: true, text: '正文', model: 'm' }, '不合格的 art 不回傳，正文照常：' + JSON.stringify(art));
        }
        const e = await run({ model: 'm', art: { id, why: WHY } });
        T.eq(e.res.ok, false, '沒有正文仍是失敗'); T.eq(e.res.art, undefined);
      });
    });
  });
  await T.check('合參贈圖：buildSynthesisRequest 與 talkBaseSession 的回傳都不帶 art（旗標開也一樣）', async () => {
    await withFlag('aiSynthesis', true, () => withFlag('aiSynthesisArt', true, () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
      const p = GG.ai.buildSynthesisRequest(s, [a, b]);
      T.ok(!('art' in p), 'buildSynthesisRequest 不帶 art');
      T.eq(ggValidateSynthesis(JSON.parse(JSON.stringify(p))), null);
      const base = GG.ai.talkBaseSession(s, [a, b]);
      T.ok(base && !('art' in base), 'talkBaseSession 不帶 art');
      T.eq(ggValidateSynthesis(JSON.parse(JSON.stringify(base))), null);
      // synthesize 送出後，buildSynthesisRequest 的回傳仍不帶 art（art 只加在送出的副本上）
      return GG.ai.synthesize(s, [a, b], () => resp(200, { reading: 'x', model: 'm' })).then(() => {
        T.ok(!('art' in GG.ai.buildSynthesisRequest(s, [a, b])));
        T.ok(!('art' in GG.ai.talkBaseSession(s, [a, b])));
      });
    }));
  });

  await T.check('單卦 interpret 請求不帶 mode，仍通過原驗證，且不能冒充新模式', () => {
    const p = JSON.parse(JSON.stringify(GG.ai.buildRequest(reading)));
    T.ok(!('mode' in p)); T.eq(violation(p), null);
    T.ok(ggValidateSuggest(p) !== null && ggValidateSynthesis(p) !== null);
  });
  await T.check('ggValidateSynthesis 擋下壞請求', () => {
    const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
    const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
    const base = JSON.stringify(GG.ai.buildSynthesisRequest(s, [a, b]));
    const L = p => p.methods[0].facts, M = p => p.methods[1].facts;
    const bad = [
      p => { p.mode = 'suggest'; }, p => { p.extra = 1; }, p => { p.question = ''; }, p => { p.question = 'a'.repeat(301); },
      p => { p.riskFlags = 'x'; }, p => { p.riskFlags = new Array(21).fill('醫'); }, p => { delete p.riskFlags; },
      p => { p.methods = []; }, p => { p.methods = new Array(5).fill(p.methods[0]); }, p => { p.methods[1].id = 'liuyao'; },
      p => { p.methods[0].id = 'tarot'; }, p => { p.methods[0].extra = 1; }, p => { p.methods[0].castAt = '昨天'; },
      p => { p.methods[0].castAt = '2026-12-01'; }, p => { delete p.methods[0].facts; }, p => { p.methods[0].facts = 'x'; },
      p => { p.methods[0].id = 'meihua'; },
      p => { L(p).extra = 1; }, p => { L(p).method = 'meihua'; }, p => { L(p).cast.extra = 1; }, p => { L(p).cast.primary.extra = 1; }, p => { L(p).cast.changed.extra = 'x'; },
      p => { L(p).cast.primary.name = 'a'.repeat(11); }, p => { L(p).cast.primary = 'x'; }, p => { L(p).cast.ruleId = 'ZX-5'; },
      p => { L(p).cast.movingLines = [1, 1]; }, p => { L(p).readings = []; }, p => { L(p).readings[0].extra = 1; },
      p => { L(p).readings[0].textStatus = 'ok'; }, p => { L(p).najia.pillars.year = '甲丑'; }, p => { L(p).najia.extra = 1; },
      p => { M(p).extra = 1; }, p => { M(p).method = 'liuyao'; }, p => { M(p).castBy = 'dice'; }, p => { M(p).primary.number = 65; },
      p => { M(p).mutual.extra = 1; }, p => { delete M(p).changed; }, p => { M(p).movingLine = 7; }, p => { M(p).movingLine = 1.5; },
      p => { M(p).ti.trigram = '巽'; }, p => { M(p).ti.trigram = '龍'; M(p).ti.element = '金'; }, p => { M(p).yong.element = '木水'; },
      p => { M(p).ti.extra = 1; }, p => { M(p).relation = 'yong-ke-ti'; }, p => { M(p).relation = '大吉'; },
      p => { M(p).relation = M(p).relation === '比和' ? '體克用' : '比和'; },
      p => { M(p).primary.name = 'a'.repeat(11); },
      p => { M(p).readings.pop(); }, p => { M(p).readings[0].role = '貞'; }, p => { M(p).readings.forEach(x => { x.primary = false; }); },
      p => { M(p).readings.forEach(x => { x.primary = true; }); }, p => { M(p).readings[0].original = ''; },
      p => { M(p).readings[1].literal = 'a'.repeat(401); }, p => { M(p).readings[0].extra = 1; },
      p => { M(p).relationQuote = { original: 'x', status: 'verified' }; },
      p => { M(p).relationQuote = { original: 'x', status: 'maybe', sourceId: 's' }; },
      p => { M(p).relationQuote = 'x'; }
    ];
    bad.forEach((f, i) => { const p = JSON.parse(base); f(p); T.ok(ggValidateSynthesis(p) !== null, '第 ' + i + ' 種應被擋'); });
    T.eq(ggValidateSynthesis(JSON.parse(base)), null);
    T.ok(ggValidateSynthesis(null) !== null && ggValidateSynthesis([]) !== null);
  });

  // ══ 3b：擲筊與籤（AI 解籤、合參與建議涵蓋新方法）══
  const jbRec = over => GG.reading.createJiaobei(Object.assign({
    question: '這週要不要提案？', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', castMethod: 'crypto',
    toss: { result: 'sheng', pieces: ['flat', 'round'] }, id: 'gg-test', now: NOW
  }, over || {}));
  const qianDraws = () => {
    const p = GG.qian.process('60jiazi'), fr = GG.jiaobei.fromResult;
    p.draw(() => Uint8Array.from([6]), NOW); p.confirm(fr('xiao'), NOW);
    p.draw(() => Uint8Array.from([32]), NOW); p.confirm(fr('sheng'), NOW);
    return p.draws;
  };
  const qianRec = (q, question) => GG.reading.createQian({
    question: question || '換工作的事該怎麼看？', askedAt: NOW, castAt: NOW, timezone: 'Asia/Taipei', id: 'gg-test', now: NOW, qian: q
  });
  const qOnline = () => qianRec({ mode: 'online', tradition: '60jiazi', draws: qianDraws() });
  const qTemple = n => qianRec({ mode: 'temple', tradition: '60jiazi', slipId: n || 60, matches: true, temple: '某宮' });
  const qTempleUser = () => qianRec({ mode: 'temple', tradition: '60jiazi', slipId: 5, matches: false, userText: '第一句詩\n第二句詩' });
  const qOther = t => qianRec({ mode: 'temple', tradition: null, userText: t || '別的籤系一\n別的籤系二' });
  const qLong = () => qOther('甲'.repeat(45) + '\n' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => '第' + i + '行').join('\n'));
  const qianCases = () => [['online', qOnline()], ['temple 60', qTemple(60)], ['temple 1', qTemple(1)], ['temple user', qTempleUser()],
    ['other', qOther()], ['other long', qLong()], ['other 𠀋', qOther('\u{2000B}'.repeat(40))]];
  const jbCases = () => [['sheng online', jbRec()], ['yin physical', jbRec({ castMethod: 'manual', toss: GG.jiaobei.fromResult('yin') })],
    ['xiao online', jbRec({ toss: { result: 'xiao', pieces: ['flat', 'flat'] } })]];
  const clone = x => JSON.parse(JSON.stringify(x));

  await T.check('config：aiQian 與 aiNewMethods 已開啟（3b）；aiQianConsent 說明送出問題與籤詩（含自貼原文）、紀錄只在這台裝置；合參同意文補上籤詩與擲筊結果', () => {
    T.eq(GG.CONFIG.aiQian, true); T.eq(GG.CONFIG.aiNewMethods, true);
    const t = GG.CONFIG.aiQianConsent;
    T.ok(typeof t === 'string' && /按下/.test(t) && /問題/.test(t) && /籤詩/.test(t) && /貼/.test(t) && /原文/.test(t) && /這台裝置/.test(t), t);
    T.ok(!/[,;:?!()]/.test(t), '全形標點');
    T.ok(GG.CONFIG.aiSynthesisConsent.indexOf('籤詩與擲筊結果') >= 0);
    T.ok(!/[,;:?!()]/.test(GG.CONFIG.aiSynthesisConsent), '全形標點');
    T.eq(GG.QIAN_TEXT.synthesisPending, '這一席含擲筊或籤詩，AI 合參待服務更新後開放。');
  });

  await T.check('buildQianRequest：mode、question、facts 即 aiFacts、riskFlags 依問題重算；各種籤紀錄都通過 ggValidateQian', () => {
    qianCases().forEach(([name, r]) => {
      const p = clone(GG.ai.buildQianRequest(r));
      T.deepEq(Object.keys(p).sort(), ['facts', 'mode', 'question', 'riskFlags'], name);
      T.eq(p.mode, 'qian'); T.eq(p.question, r.question);
      T.deepEq(p.facts, clone(GG.methods.aiFacts(r)), name);
      T.eq(ggValidateQian(p), null, name + '：' + ggValidateQian(p));
      T.ok(JSON.stringify(p).indexOf('gg-test') < 0 && JSON.stringify(p).indexOf('某宮') < 0, name + ' 不含個資');
    });
    const risky = qianRec({ mode: 'temple', tradition: '60jiazi', slipId: 3, matches: true }, '要不要去醫院開刀？');
    risky.riskFlags = [];
    T.deepEq(GG.ai.buildQianRequest(risky).riskFlags, ['醫', '開刀']);
    const longQ = qianRec({ mode: 'temple', tradition: '60jiazi', slipId: 3, matches: true }, '問'.repeat(400));
    const lp = GG.ai.buildQianRequest(longQ);
    T.ok(lp.question.length <= 300); T.eq(ggValidateQian(clone(lp)), null);
    let threw = false;
    try { GG.ai.buildQianRequest(jbRec()); } catch (e) { threw = true; }
    T.ok(threw, '非籤紀錄應丟錯');
  });

  await T.check('自貼籤詩含 Tab、單獨 \\r、U+2028、\\u0007：lines 不含控制字元，請求通過標準驗證', () => {
    const text = '甲\t乙\r丙丁\u2028戊\u0007己\n\n  \r\n庚  辛\u2029壬';
    const r = qianRec({ mode: 'temple', tradition: '60jiazi', slipId: 5, matches: false, userText: text });
    const p = clone(GG.ai.buildQianRequest(r));
    T.deepEq(p.facts.lines, ['甲 乙', '丙丁', '戊 己', '庚 辛', '壬']);
    T.ok(p.facts.lines.every(l => !/[\u0000-\u001F\u007F\u2028\u2029]/.test(l)));
    T.eq(ggValidateQian(p), null, String(ggValidateQian(p)));
    const o = clone(GG.ai.buildQianRequest(qOther('一\t二\r三\u2028四\u0007五')));
    T.eq(ggValidateQian(o), null, String(ggValidateQian(o)));
  });

  await T.check('ggValidateQianFacts：60 首籤的資料檔快照都合格，干支依籤號公式', () => {
    const bad = [];
    for (let n = 1; n <= 60; n += 1) {
      const p = clone(GG.ai.buildQianRequest(qTemple(n)));
      const v = ggValidateQian(p);
      if (v) bad.push(n + ':' + v);
    }
    T.eq(bad.length, 0, bad.slice(0, 5).join(' '));
    const f = clone(GG.ai.buildQianRequest(qTemple(33)).facts);
    T.eq(f.ganzhi, '己巳'); T.eq(ggValidateQianFacts(f), null);
  });

  await T.check('ggValidateMeihua：梅花單卦解讀請求（facts 即 aiFacts）通過；壞請求擋下', () => {
    const base = { mode: 'meihua', question: '這件事怎麼看', facts: GG.methods.aiFacts(mkMeihua({ method: 'numbers', numbers: [3, 5] })), riskFlags: [] };
    T.eq(ggValidateMeihua(clone(base)), null, String(ggValidateMeihua(clone(base))));
    const t = clone(base); t.facts = GG.methods.aiFacts(mkMeihua({ method: 'time' }));
    T.eq(ggValidateMeihua(t), null, '時間起卦也通過');
    const bad = [
      p => { p.extra = 1; }, p => { p.mode = 'qian'; }, p => { p.question = ' '; }, p => { p.question = '問'.repeat(301); },
      p => { p.riskFlags = [''] ; }, p => { delete p.facts; }, p => { p.facts.method = 'liuyao'; }, p => { p.facts.movingLine = 0; },
      p => { p.facts.relation = p.facts.relation === '比和' ? '用生體' : '比和'; }
    ];
    bad.forEach((f, i) => { const p = clone(base); f(p); T.ok(ggValidateMeihua(p) !== null, '第 ' + i + ' 種應被擋'); });
  });
  await T.check('ggValidateQian／ggValidateQianFacts 擋下壞請求', () => {
    const base = JSON.stringify(GG.ai.buildQianRequest(qOnline()));
    const userBase = JSON.stringify(GG.ai.buildQianRequest(qTempleUser()));
    const F = p => p.facts;
    const bad = [
      p => { p.mode = 'synthesis'; }, p => { delete p.mode; }, p => { p.extra = 1; }, p => { p.question = '  '; },
      p => { p.question = 'a'.repeat(301); }, p => { p.riskFlags = 'x'; }, p => { p.riskFlags = new Array(21).fill('醫'); },
      p => { delete p.riskFlags; }, p => { p.riskFlags = ['a'.repeat(11)]; }, p => { p.facts = 'x'; }, p => { delete p.facts; },
      p => { F(p).extra = 1; }, p => { F(p).method = 'jiaobei'; }, p => { F(p).castBy = 'physical'; }, p => { delete F(p).drawCount; },
      p => { F(p).lines = []; }, p => { F(p).lines = new Array(9).fill('詩'); }, p => { F(p).lines[0] = 'a'.repeat(41); },
      p => { F(p).lines[0] = '  '; }, p => { F(p).lines[0] = 5; }, p => { F(p).lines = '詩'; },
      p => { F(p).textSource = 'web'; }, p => { F(p).tradition = null; }, p => { F(p).slipId = null; },
      p => { F(p).slipId = 61; }, p => { F(p).slipId = 0; }, p => { F(p).slipId = 1.5; }, p => { F(p).ganzhi = null; },
      p => { F(p).ganzhi = '甲子'; }, p => { F(p).ganzhi = '甲丑'; }, p => { F(p).status = 'good'; }, p => { F(p).status = '上上'; },
      p => { F(p).allusions = new Array(9).fill('典故'); }, p => { F(p).allusions = ['a'.repeat(21)]; }, p => { F(p).allusions = [{ title: 'x' }]; },
      p => { F(p).allusions = 'x'; }, p => { F(p).wuxingNote = 'a'.repeat(41); }, p => { F(p).wuxingNote = 5; },
      p => { F(p).tradition = 'a'.repeat(21); }, p => { F(p).version = 'a'.repeat(41); }, p => { F(p).drawCount = 0; },
      p => { F(p).drawCount = null; }, p => { F(p).drawCount = '3'; },
      p => { F(p).lines[0] += '\n'; }, p => { F(p).allusions = ['典\n故']; }, p => { F(p).tradition = '籤\n系'; },
      p => { F(p).version = '版\n本'; }, p => { F(p).wuxingNote = '木\n火'; }, p => { F(p).lines[0] = '詩\u2028句'; },
      p => { F(p).lines[0] = '詩\u0085句'; }, p => { F(p).allusions = ['典\u0085故']; },
      p => { F(p).version = null; }, p => { F(p).wuxingNote = null; }, p => { F(p).status = null; }
    ];
    bad.forEach((f, i) => { const p = JSON.parse(base); f(p); T.ok(ggValidateQian(p) !== null, '第 ' + i + ' 種應被擋'); });
    T.eq(ggValidateQian(JSON.parse(base)), null);
    const userBad = [
      p => { F(p).textSource = 'canonical'; }, p => { F(p).drawCount = 2; }, p => { F(p).ganzhi = '甲'; },
      p => { F(p).status = 'maybe'; }, p => { F(p).lines = []; }, p => { F(p).extra = 1; },
      p => { F(p).ganzhi = '甲子'; }, p => { F(p).wuxingNote = '木'; }, p => { F(p).status = 'verified'; }
    ];
    userBad.forEach((f, i) => { const p = JSON.parse(userBase); f(p); T.ok(ggValidateQian(p) !== null, '自貼第 ' + i + ' 種應被擋'); });
    T.eq(ggValidateQian(JSON.parse(userBase)), null);
    T.ok(ggValidateQian(null) !== null && ggValidateQian([]) !== null && ggValidateQianFacts(null) !== null);
    T.ok(ggValidateQian(clone(GG.ai.buildRequest(reading))) !== null, '單卦請求不能冒充 qian');
  });

  // ── 3d 多籤系 facts：依 tradition 名稱分籤系；選填鍵 palace、title、grades、paperGrade、paperMatters；拒收 bidi ──
  const BIDI = ['\u202A', '\u202B', '\u202C', '\u202D', '\u202E', '\u2066', '\u2067', '\u2068', '\u2069'];
  const guandiFacts = () => ({
    method: 'qian', castBy: 'temple', tradition: '關帝一百籤', version: '關帝一百籤（100 首標準版）', slipId: 1,
    ganzhi: null, lines: ['巍巍獨步向雲間', '玉殿千官第一班', '富貴榮華天付汝', '福如東海壽如山'], wuxingNote: null,
    allusions: [], status: 'verified', textSource: 'canonical', drawCount: null,
    palace: '甲甲', title: '漢高祖入關', grades: [{ sourceId: 'temple01', text: '大吉' }, { sourceId: 'goodfate', text: '上上' }]
  });
  const qianReq = f => ({ mode: 'qian', question: '這件事怎麼看？', facts: f, riskFlags: [] });
  await T.check('ggValidateQianFacts 3d：關帝一百籤 canonical 通過；籤號 1–100；選填鍵可省略也可帶', () => {
    T.eq(ggValidateQianFacts(guandiFacts()), null, String(ggValidateQianFacts(guandiFacts())));
    const g100 = guandiFacts(); g100.slipId = 100; T.eq(ggValidateQianFacts(g100), null);
    const online = guandiFacts(); online.castBy = 'online'; online.drawCount = 3; T.eq(ggValidateQianFacts(online), null);
    const paper = guandiFacts(); paper.paperGrade = '上上'; paper.paperMatters = new Array(15).fill('求'.repeat(40));
    T.eq(ggValidateQianFacts(paper), null, String(ggValidateQianFacts(paper)));
    const empties = guandiFacts(); empties.grades = []; empties.paperGrade = null; empties.paperMatters = [];
    T.eq(ggValidateQianFacts(empties), null, String(ggValidateQianFacts(empties)));
    const four = guandiFacts(); four.grades = new Array(4).fill({ sourceId: 's'.repeat(40), text: '吉'.repeat(8) });
    T.eq(ggValidateQianFacts(four), null);
    T.eq(ggValidateQian(qianReq(guandiFacts())), null);
    // 舊 12 鍵（線上 v=3c1）請求照過；六十甲子籤實體籤可帶籤紙等第與判語
    const old = clone(GG.ai.buildQianRequest(qTemple(33)));
    T.deepEq(Object.keys(old.facts).length, 12); T.eq(ggValidateQian(old), null);
    const oldPaper = clone(old); oldPaper.facts.paperGrade = '中平'; oldPaper.facts.paperMatters = ['求財：秋冬可得'];
    T.eq(ggValidateQian(oldPaper), null, String(ggValidateQian(oldPaper)));
    qianCases().forEach(([name, r]) => T.eq(ggValidateQian(clone(GG.ai.buildQianRequest(r))), null, name));
    // 其他籤系（自貼、名稱不認得或 null）籤號 1–200
    const other = clone(GG.ai.buildQianRequest(qOther())).facts; other.slipId = 200; T.eq(ggValidateQianFacts(other), null);
    other.tradition = '觀音一百籤'; other.slipId = 150; T.eq(ggValidateQianFacts(other), null);
    const guUser = guandiFacts(); guUser.textSource = 'user'; guUser.status = null; guUser.slipId = 88;
    delete guUser.palace; delete guUser.title; delete guUser.grades;
    T.eq(ggValidateQianFacts(guUser), null, '關帝一百籤自貼原文 ' + ggValidateQianFacts(guUser));
  });
  await T.check('ggValidateQianFacts 3d：擋下籤系不符、選填鍵越界、bidi', () => {
    const g = [
      f => { f.slipId = 101; }, f => { f.slipId = 0; }, f => { f.ganzhi = '甲子'; }, f => { f.wuxingNote = '東方木'; },
      f => { f.palace = null; }, f => { delete f.palace; }, f => { f.title = null; }, f => { delete f.title; },
      f => { f.palace = '甲子'; }, f => { f.palace = 'AB'; }, f => { f.palace = '甲'; }, f => { f.palace = '甲甲甲'; }, f => { f.palace = 5; },
      f => { f.title = '題'.repeat(21); }, f => { f.title = '  '; }, f => { f.title = 5; },
      f => { f.grades = 'x'; }, f => { f.grades = null; }, f => { f.grades = new Array(5).fill({ sourceId: 's', text: '吉' }); },
      f => { f.grades = [{ sourceId: 's', text: '吉'.repeat(9) }]; }, f => { f.grades = [{ sourceId: 's'.repeat(41), text: '吉' }]; },
      f => { f.grades = [{ sourceId: 's' }]; }, f => { f.grades = [{ text: '吉' }]; }, f => { f.grades = [{ sourceId: 's', text: '吉', x: 1 }]; },
      f => { f.grades = ['大吉']; }, f => { f.grades = [{ sourceId: '', text: '吉' }]; },
      f => { f.paperGrade = '吉'.repeat(9); }, f => { f.paperGrade = '  '; }, f => { f.paperGrade = 5; },
      f => { f.paperMatters = new Array(16).fill('求財'); }, f => { f.paperMatters = ['事'.repeat(41)]; },
      f => { f.paperMatters = ['  ']; }, f => { f.paperMatters = 'x'; }, f => { f.paperMatters = null; },
      f => { f.paperMatters = [5]; }, f => { f.extra = 1; },
      f => { f.tradition = '關帝籤'; }, f => { f.tradition = null; },
      f => { f.castBy = 'online'; f.drawCount = 3; f.paperGrade = '上上'; },
      f => { f.castBy = 'online'; f.drawCount = 3; f.paperMatters = ['求財：可得']; }
    ];
    g.forEach((m, i) => { const f = guandiFacts(); m(f); T.ok(ggValidateQianFacts(f) !== null, '關帝第 ' + i + ' 種應被擋'); });
    const sixty = clone(GG.ai.buildQianRequest(qTemple(33))).facts;
    const s = [
      f => { f.slipId = 61; }, f => { f.ganzhi = null; }, f => { f.wuxingNote = null; }, f => { f.palace = '甲甲'; },
      f => { f.title = '漢高祖入關'; }, f => { f.grades = [{ sourceId: 's', text: '吉' }]; }, f => { f.tradition = '六十甲子'; }
    ];
    s.forEach((m, i) => { const f = clone(sixty); m(f); T.ok(ggValidateQianFacts(f) !== null, '六十甲子第 ' + i + ' 種應被擋'); });
    const user = clone(GG.ai.buildQianRequest(qOther())).facts;
    const u = [f => { f.slipId = 201; }, f => { f.palace = '甲甲'; }, f => { f.title = '題'; }, f => { f.grades = [{ sourceId: 's', text: '吉' }]; }];
    u.forEach((m, i) => { const f = clone(user); m(f); T.ok(ggValidateQianFacts(f) !== null, '自貼第 ' + i + ' 種應被擋'); });
    const userSixty = clone(GG.ai.buildQianRequest(qTempleUser())).facts; userSixty.slipId = 61;
    T.ok(ggValidateQianFacts(userSixty) !== null, '六十甲子自貼籤號 61 擋');
    // 每個字串欄位含 bidi 控制字元都擋
    const strFields = [
      f => { f.version += '#'; }, f => { f.lines[0] += '#'; }, f => { f.allusions = ['典故#']; },
      f => { f.title += '#'; }, f => { f.grades[0].sourceId += '#'; }, f => { f.grades[0].text += '#'; },
      f => { f.paperGrade = '上上#'; }, f => { f.paperMatters = ['求財#']; }
    ];
    BIDI.forEach(ch => strFields.forEach((m, i) => {
      const f = guandiFacts(); m(f);
      const j = JSON.parse(JSON.stringify(f).split('#').join(ch));
      T.ok(ggValidateQianFacts(j) !== null, '字串欄位 ' + i + ' 含 U+' + ch.charCodeAt(0).toString(16) + ' 應被擋');
    }));
    const tr = guandiFacts(); tr.tradition = '關帝一百籤\u2066'; T.ok(ggValidateQianFacts(tr) !== null);
    const sx = clone(sixty); sx.wuxingNote += '\u202E'; T.ok(ggValidateQianFacts(sx) !== null, 'wuxingNote 含 bidi');
    const ot = clone(user); ot.tradition = '別的\u202E籤'; T.ok(ggValidateQianFacts(ot) !== null, '其他籤系名稱含 bidi');
  });

  await T.check('GG.qian.userLines：自貼原文的 bidi 控制字元清成空白，送 AI 前不被新驗證擋下', () => {
    T.deepEq(GG.qian.userLines('甲\u202E乙\u2066丙\n丁\u202A\u2069戊'), ['甲 乙 丙', '丁 戊']);
    const r = qOther('第一\u202E句詩\n第二\u2067句詩');
    const p = clone(GG.ai.buildQianRequest(r));
    T.ok(p.facts.lines.every(l => BIDI.every(ch => l.indexOf(ch) < 0)), JSON.stringify(p.facts.lines));
    T.eq(ggValidateQian(p), null, String(ggValidateQian(p)));
  });

  // ── 3d Task 5：實際紀錄組出的 facts 過標準版驗證（關帝一百籤、籤紙 paper）──
  const gdTemple = (n, over) => qianRec(Object.assign({ mode: 'temple', tradition: 'guandi100', slipId: n, matches: true, temple: '某宮' }, over || {}));
  const gdOnline = () => {
    const p = GG.qian.process('guandi100'), fr = GG.jiaobei.fromResult;
    p.draw(() => Uint8Array.from([186]), NOW); p.confirm(fr('yin'), NOW);
    p.draw(() => Uint8Array.from([99]), NOW); p.confirm(fr('sheng'), NOW);
    return qianRec({ mode: 'online', tradition: 'guandi100', draws: p.draws });
  };
  await T.check('3d facts：關帝一百籤 100 首實體 canonical 都過 ggValidateQian；帶 palace、title、grades，干支與五行為 null', () => {
    const bad = [];
    for (let n = 1; n <= 100; n += 1) {
      const p = clone(GG.ai.buildQianRequest(gdTemple(n)));
      const v = ggValidateQian(p);
      if (v) bad.push(n + ':' + v);
    }
    T.eq(bad.length, 0, bad.slice(0, 5).join(' '));
    const s = GG.qian.find('guandi100', 'std-100', 88), f = clone(GG.ai.buildQianRequest(gdTemple(88)).facts);
    T.deepEq(Object.keys(f).sort(), ['allusions', 'castBy', 'drawCount', 'ganzhi', 'grades', 'lines', 'method', 'palace', 'slipId',
      'status', 'textSource', 'title', 'tradition', 'version', 'wuxingNote'].sort());
    T.eq(f.tradition, '關帝一百籤'); T.eq(f.version, GG.QIAN.traditions[1].versions[0].name);
    T.eq(f.slipId, 88); T.eq(f.castBy, 'temple'); T.eq(f.drawCount, null); T.eq(f.textSource, 'canonical');
    T.eq(f.ganzhi, null); T.eq(f.wuxingNote, null); T.deepEq(f.allusions, []);
    T.eq(f.palace, s.palace); T.eq(f.title, s.title); T.deepEq(f.lines, s.lines); T.eq(f.status, s.status);
    T.deepEq(f.grades, s.grades.map(g => ({ sourceId: g.sourceId, text: g.text })));
    T.ok(JSON.stringify(f).indexOf('某宮') < 0, '不含個資');
  });
  await T.check('3d facts：關帝線上求籤過驗證（castBy online、drawCount、籤號 100）', () => {
    const p = clone(GG.ai.buildQianRequest(gdOnline()));
    T.eq(ggValidateQian(p), null, String(ggValidateQian(p)));
    T.eq(p.facts.castBy, 'online'); T.eq(p.facts.drawCount, 2); T.eq(p.facts.slipId, 100); T.eq(p.facts.palace, '癸癸');
    T.ok(!('paperGrade' in p.facts) && !('paperMatters' in p.facts), '線上沒有籤紙鍵');
  });
  await T.check('3d facts：關帝自貼原文不帶 palace、title、grades；六十甲子與其他籤系不帶宮位鍵；都過驗證', () => {
    const u = clone(GG.ai.buildQianRequest(gdTemple(61, { matches: false, userText: '廟裡的詩一\n廟裡的詩二' })));
    T.eq(ggValidateQian(u), null, String(ggValidateQian(u)));
    T.eq(u.facts.tradition, '關帝一百籤'); T.eq(u.facts.slipId, 61); T.eq(u.facts.textSource, 'user');
    ['palace', 'title', 'grades'].forEach(k => T.ok(!(k in u.facts), '自貼不帶 ' + k));
    [qOnline(), qTemple(33), qOther()].forEach(r => {
      const f = GG.methods.aiFacts(r);
      T.eq(Object.keys(f).length, 12, '沒有 paper 時仍是 12 鍵');
    });
  });
  await T.check('3d facts：實體籤 paper 帶 paperGrade、paperMatters，三種籤系都過驗證；沒有 paper 不帶這兩鍵', () => {
    const paper = { grade: '中平', matters: ['求財：秋冬可得', '婚姻：成'] };
    const cases = [
      ['六十甲子', qianRec({ mode: 'temple', tradition: '60jiazi', slipId: 33, matches: true, paper })],
      ['六十甲子自貼', qianRec({ mode: 'temple', tradition: '60jiazi', slipId: 5, matches: false, userText: '詩一\n詩二', paper })],
      ['關帝', gdTemple(1, { paper })],
      ['其他籤系', qianRec({ mode: 'temple', tradition: null, userText: '別的籤', paper })],
      ['只有判語', qianRec({ mode: 'temple', tradition: null, userText: '別的籤', paper: { grade: null, matters: ['求財：可得'] } })],
      ['只有等第', gdTemple(2, { paper: { grade: '上上', matters: [] } })],
      ['邊界', gdTemple(3, { paper: { grade: '吉'.repeat(8), matters: new Array(15).fill('事'.repeat(40)) } })]
    ];
    cases.forEach(([name, r]) => {
      const p = clone(GG.ai.buildQianRequest(r));
      T.eq(ggValidateQian(p), null, name + '：' + ggValidateQian(p));
      T.eq(p.facts.paperGrade, r.slip.paper.grade, name);
      T.deepEq(p.facts.paperMatters, r.slip.paper.matters, name);
    });
    const r = cases[0][1], f = GG.methods.aiFacts(r);
    f.paperMatters.push('改了'); T.eq(r.slip.paper.matters.length, 2, 'paperMatters 是拷貝');
    const sixty = clone(GG.ai.buildQianRequest(cases[0][1]).facts);
    ['palace', 'title', 'grades'].forEach(k => T.ok(!(k in sixty), '六十甲子不帶 ' + k));
    const none = GG.methods.aiFacts(gdTemple(4));
    T.ok(!('paperGrade' in none) && !('paperMatters' in none), '沒有 paper 不帶籤紙鍵');
  });

  // ── 3c slipPhoto（拍照辨籤）：請求與辨識稿的標準版驗證 ──
  const photoReq = data => ({ mode: 'slipPhoto', image: { mediaType: 'image/jpeg', data } });
  const JPEG_B64 = '/9j/4AAQSkZJRgABAQ==';
  await T.check('ggValidateSlipPhoto：合格請求通過；解碼後剛好 1,500,000 bytes 也通過', () => {
    T.eq(ggValidateSlipPhoto(photoReq(JPEG_B64)), null);
    T.eq(ggValidateSlipPhoto(photoReq('/9j/')), null);
    T.eq(ggValidateSlipPhoto(photoReq('/9j/4AA=')), null);
    T.eq(ggValidateSlipPhoto(photoReq('/9j/' + 'A'.repeat(2000000 - 4))), null, '1,500,000 bytes');
    T.eq(ggValidateSlipPhoto(photoReq('/9j/' + 'A'.repeat(2000000 - 8) + 'AAA=')), null, '1,499,999 bytes');
  });
  await T.check('ggValidateSlipPhoto 擋下壞請求', () => {
    const bad = [
      p => { p.extra = 1; }, p => { delete p.image; }, p => { delete p.mode; }, p => { p.mode = 'qian'; },
      p => { p.question = '這支籤怎麼說'; }, p => { p.image.extra = 1; }, p => { delete p.image.mediaType; },
      p => { delete p.image.data; }, p => { p.image.mediaType = 'image/png'; }, p => { p.image.mediaType = 'IMAGE/JPEG'; },
      p => { p.image = 'x'; }, p => { p.image = [JPEG_B64]; }, p => { p.image = null; }, p => { p.image.data = ''; },
      p => { p.image.data = 5; }, p => { p.image.data = null; }, p => { p.image.data = '/9j/4AA*'; },
      p => { p.image.data = '/9j/4AA-'; }, p => { p.image.data = '/9j/4A_A'; }, p => { p.image.data = '/9j/4AA'; },
      p => { p.image.data = '/9j/4AAQS'; }, p => { p.image.data = '/9j/A==='; },
      p => { p.image.data = '/9j/=AAA'; }, p => { p.image.data = '/9j/ 4AA'; }, p => { p.image.data = '/9j/4AA\n'; },
      p => { p.image.data = 'iVBORw0KGgo='; }, p => { p.image.data = 'AAAAAAAA'; }, p => { p.image.data = 'R0lGODlh'; },
      p => { p.image.data = '/9j/' + 'A'.repeat(2000000); }, p => { p.image.data = '/9j/' + 'A'.repeat(2000000 - 4) + 'AA=='; }
    ];
    bad.forEach((f, i) => { const p = photoReq(JPEG_B64); f(p); T.ok(ggValidateSlipPhoto(p) !== null, '第 ' + i + ' 種應被擋'); });
    T.ok(ggValidateSlipPhoto(null) !== null && ggValidateSlipPhoto([]) !== null && ggValidateSlipPhoto('x') !== null);
    T.eq(ggValidateSlipPhoto(photoReq('/9j/' + 'A'.repeat(2000000))), '照片太大。');
    T.eq(ggValidateSlipPhoto(photoReq('iVBORw0KGgo=')), '照片格式不對。');
  });

  const ocrOk = () => ({
    readable: true, slipNumber: 33, ganzhi: '己巳', lines: ['第一句詩', '第二句詩', '第三□詩', '第四句詩'],
    traditionLabel: '六十甲子籤', temple: '某某宮', deity: '天上聖母', unclear: ['第三句第二字看不清']
  });
  const ocrNone = () => ({
    readable: false, slipNumber: null, ganzhi: null, lines: [], traditionLabel: null, temple: null, deity: null, unclear: []
  });
  await T.check('ggValidateOcr：合格辨識稿（可讀、不可讀）通過；邊界值通過', () => {
    T.eq(ggValidateOcr(ocrOk()), null);
    T.eq(ggValidateOcr(ocrNone()), null);
    const edge = ocrOk();
    edge.slipNumber = 200; edge.ganzhi = '癸亥'; edge.lines = new Array(8).fill('詩'.repeat(40));
    edge.traditionLabel = '籤'.repeat(20); edge.temple = '宮'.repeat(30); edge.deity = '神'.repeat(20);
    edge.unclear = new Array(8).fill('看'.repeat(40));
    T.eq(ggValidateOcr(edge), null, String(ggValidateOcr(edge)));
    const cp = ocrOk(); cp.lines[0] = '\u{2000B}'.repeat(40); cp.temple = '\u{2000B}'.repeat(30);
    T.eq(ggValidateOcr(cp), null, '罕用字依碼點計字數');
    const nulls = ocrOk(); nulls.slipNumber = null; nulls.ganzhi = null; nulls.traditionLabel = null; nulls.temple = null;
    nulls.deity = null; nulls.unclear = []; nulls.lines = [];
    T.eq(ggValidateOcr(nulls), null, '可讀但欄位皆空也合格（交給前端判為讀不到）');
  });
  await T.check('ggValidateOcr 擋下壞辨識稿', () => {
    const bad = [
      o => { o.extra = 1; }, o => { delete o.unclear; }, o => { delete o.readable; }, o => { delete o.deity; },
      o => { o.readable = 'true'; }, o => { o.readable = 1; }, o => { o.slipNumber = '33'; }, o => { o.slipNumber = 0; },
      o => { o.slipNumber = 201; }, o => { o.slipNumber = 1.5; }, o => { o.slipNumber = -1; }, o => { o.ganzhi = '甲'; },
      o => { o.ganzhi = '甲丑'; }, o => { o.ganzhi = '乙子'; }, o => { o.ganzhi = '子甲'; }, o => { o.ganzhi = '甲子年'; },
      o => { o.ganzhi = 5; }, o => { o.lines = '詩'; }, o => { o.lines = null; }, o => { o.lines = new Array(9).fill('詩'); },
      o => { o.lines[0] = '詩'.repeat(41); }, o => { o.lines[0] = '   '; }, o => { o.lines[0] = ''; }, o => { o.lines[0] = 5; },
      o => { o.lines[0] = '詩\u0085句'; }, o => { o.lines[0] = '詩\u2028句'; }, o => { o.lines[0] = '詩\u2029句'; },
      o => { o.lines[0] = '詩\n句'; }, o => { o.lines[0] = '詩\u007F句'; }, o => { o.traditionLabel = '籤'.repeat(21); },
      o => { o.temple = '宮'.repeat(31); }, o => { o.deity = '神'.repeat(21); }, o => { o.traditionLabel = '  '; },
      o => { o.temple = 5; }, o => { o.deity = '神\u2028明'; }, o => { o.temple = '宮\u0085'; },
      o => { o.unclear = new Array(9).fill('看不清'); }, o => { o.unclear = ['看'.repeat(41)]; }, o => { o.unclear = ['  ']; },
      o => { o.unclear = 'x'; }, o => { o.unclear = null; }, o => { o.unclear = ['看\u2028不清']; },
      o => { o.readable = false; }, o => { o.lines = [['詩']]; }
    ];
    bad.forEach((f, i) => { const o = ocrOk(); f(o); T.ok(ggValidateOcr(o) !== null, '第 ' + i + ' 種應被擋'); });
    const noneBad = [o => { o.lines = ['詩']; }, o => { o.extra = null; }, o => { delete o.ganzhi; }];
    noneBad.forEach((f, i) => { const o = ocrNone(); f(o); T.ok(ggValidateOcr(o) !== null, '不可讀第 ' + i + ' 種應被擋'); });
    T.ok(ggValidateOcr(null) !== null && ggValidateOcr([]) !== null && ggValidateOcr('{}') !== null);
  });

  // ── 3d 辨識稿 12 鍵（ocrSchema:2）與 bidi ──
  const ocr12 = () => Object.assign(ocrOk(), { grade: '上上', matters: ['求財：秋冬可得', '婚姻：可成'], palace: '甲甲', slipTitle: '漢高祖入關' });
  const ocr12None = () => Object.assign(ocrNone(), { grade: null, matters: [], palace: null, slipTitle: null });
  await T.check('ggValidateOcr 3d：schema 2 驗 12 鍵（可讀、不可讀、邊界）；省略 schema 照舊 8 鍵', () => {
    T.eq(ggValidateOcr(ocr12(), 2), null, String(ggValidateOcr(ocr12(), 2)));
    T.eq(ggValidateOcr(ocr12None(), 2), null, String(ggValidateOcr(ocr12None(), 2)));
    const edge = ocr12(); edge.grade = '吉'.repeat(8); edge.matters = new Array(15).fill('事'.repeat(40));
    edge.palace = '癸癸'; edge.slipTitle = '題'.repeat(20); edge.slipNumber = 100;
    T.eq(ggValidateOcr(edge, 2), null, String(ggValidateOcr(edge, 2)));
    const rd = ocr12None(); rd.grade = '下下'; rd.palace = '戊癸'; rd.slipTitle = '某題';
    T.eq(ggValidateOcr(rd, 2), null, '讀不到詩句仍可有等第、宮位、籤題');
    T.eq(ggValidateOcr(ocrOk()), null); T.eq(ggValidateOcr(ocrNone()), null);
  });
  await T.check('ggValidateOcr 3d：擋下竄改的 12 鍵辨識稿、schema 錯配與 bidi', () => {
    const bad = [
      o => { o.grade = '吉'.repeat(9); }, o => { o.grade = '  '; }, o => { o.grade = 5; },
      o => { o.matters = new Array(16).fill('求財'); }, o => { o.matters = ['事'.repeat(41)]; }, o => { o.matters = ['  ']; },
      o => { o.matters = null; }, o => { o.matters = 'x'; }, o => { o.matters = [5]; },
      o => { o.palace = '甲子'; }, o => { o.palace = 'AB'; }, o => { o.palace = '甲'; }, o => { o.palace = 5; },
      o => { o.slipTitle = '題'.repeat(21); }, o => { o.slipTitle = '  '; }, o => { o.slipTitle = 5; },
      o => { o.readable = false; o.lines = []; },
      o => { delete o.grade; }, o => { delete o.matters; }, o => { delete o.palace; }, o => { delete o.slipTitle; }, o => { o.extra = 1; }
    ];
    bad.forEach((f, i) => { const o = ocr12(); f(o); T.ok(ggValidateOcr(o, 2) !== null, '12 鍵第 ' + i + ' 種應被擋'); });
    const none = ocr12None(); none.matters = ['求財：可得'];
    T.ok(ggValidateOcr(none, 2) !== null, 'readable:false 有 matters 擋');
    T.ok(ggValidateOcr(ocr12()) !== null, 'schema 省略卻帶新鍵擋');
    T.ok(ggValidateOcr(ocrOk(), 2) !== null, 'schema 2 少新鍵擋');
    const bidiAt = [
      (o, c) => { o.lines[0] += c; }, (o, c) => { o.traditionLabel += c; }, (o, c) => { o.temple += c; }, (o, c) => { o.deity += c; },
      (o, c) => { o.unclear[0] += c; }, (o, c) => { o.grade += c; }, (o, c) => { o.matters[0] += c; }, (o, c) => { o.slipTitle += c; }
    ];
    BIDI.forEach(c => bidiAt.forEach((f, i) => {
      const o = ocr12(); f(o, c); T.ok(ggValidateOcr(o, 2) !== null, '欄位 ' + i + ' 含 U+' + c.charCodeAt(0).toString(16) + ' 應被擋');
    }));
    const o8 = ocrOk(); o8.lines[0] += '\u202E'; T.ok(ggValidateOcr(o8) !== null, '8 鍵也擋 bidi');
  });
  await T.check('ggValidateSlipPhoto 3d：ocrSchema 選填，只能是 2', () => {
    const p = photoReq(JPEG_B64); p.ocrSchema = 2; T.eq(ggValidateSlipPhoto(p), null);
    [3, 1, '2', 2.5, null, true].forEach(v => {
      const q = photoReq(JPEG_B64); q.ocrSchema = v; T.ok(ggValidateSlipPhoto(q) !== null, 'ocrSchema ' + String(v) + ' 應被擋');
    });
    T.eq(ggValidateSlipPhoto(photoReq(JPEG_B64)), null, '省略照過');
  });
  await T.check('checkOcr 3d：schema 2 與 canonical ggValidateOcr 結論一致', () => {
    const muts = [
      o => o, o => { o.grade = null; o.palace = null; o.slipTitle = null; o.matters = []; }, o => { o.grade = '吉'.repeat(9); },
      o => { o.matters = new Array(16).fill('求財'); }, o => { o.palace = '甲子'; }, o => { o.palace = 'AB'; },
      o => { o.slipTitle = '題'.repeat(21); }, o => { delete o.grade; }, o => { o.lines[0] += '\u2066'; },
      o => { o.matters[0] += '\u202E'; }, o => { o.readable = false; o.lines = []; }
    ];
    [ocr12, ocr12None].forEach(base => muts.forEach((f, i) => {
      const o = base(); f(o);
      T.eq(GG.photo.checkOcr(o, 2), ggValidateOcr(o, 2), base.name + ' 第 ' + i + ' 組');
      T.eq(GG.photo.checkOcr(o), ggValidateOcr(o), base.name + ' 第 ' + i + ' 組（省略 schema）');
    }));
    T.eq(GG.photo.checkOcr(ocrOk(), 2), ggValidateOcr(ocrOk(), 2));
  });

  // ── 3c 前端：GG.photo.checkOcr（前端自己的一份）、buildSlipPhotoRequest、recognizeSlip ──
  await T.check('checkOcr 與 canonical ggValidateOcr 結論一致（多組合格與不合格案例，錯誤訊息也相同）', () => {
    const muts = [
      o => o, o => { o.slipNumber = 200; }, o => { o.slipNumber = 1; }, o => { o.slipNumber = null; }, o => { o.ganzhi = null; },
      o => { o.ganzhi = '癸亥'; }, o => { o.ganzhi = '甲子'; }, o => { o.lines = []; }, o => { o.lines = new Array(8).fill('詩'.repeat(40)); },
      o => { o.lines[0] = '\u{2000B}'.repeat(40); }, o => { o.traditionLabel = null; o.temple = null; o.deity = null; },
      o => { o.traditionLabel = '籤'.repeat(20); o.temple = '宮'.repeat(30); o.deity = '神'.repeat(20); },
      o => { o.unclear = []; }, o => { o.unclear = new Array(8).fill('看'.repeat(40)); }, o => { o.lines[0] = ' 詩 '; },
      o => { o.readable = false; o.lines = []; },
      o => { o.extra = 1; }, o => { delete o.unclear; }, o => { delete o.readable; }, o => { delete o.ganzhi; },
      o => { o.readable = 'true'; }, o => { o.readable = 1; }, o => { o.readable = null; }, o => { o.slipNumber = '33'; },
      o => { o.slipNumber = 0; }, o => { o.slipNumber = 201; }, o => { o.slipNumber = 1.5; }, o => { o.slipNumber = -1; },
      o => { o.slipNumber = NaN; }, o => { o.ganzhi = '甲'; }, o => { o.ganzhi = '甲丑'; }, o => { o.ganzhi = '乙子'; },
      o => { o.ganzhi = '子甲'; }, o => { o.ganzhi = '甲子年'; }, o => { o.ganzhi = 5; }, o => { o.ganzhi = ''; },
      o => { o.lines = '詩'; }, o => { o.lines = null; }, o => { o.lines = new Array(9).fill('詩'); },
      o => { o.lines[0] = '詩'.repeat(41); }, o => { o.lines[0] = '   '; }, o => { o.lines[0] = ''; }, o => { o.lines[0] = 5; },
      o => { o.lines[0] = '詩\u0085句'; }, o => { o.lines[0] = '詩\u2028句'; }, o => { o.lines[0] = '詩\u2029句'; },
      o => { o.lines[0] = '詩\n句'; }, o => { o.lines[0] = '詩\u007F句'; }, o => { o.lines[0] = '詩\u0000'; },
      o => { o.lines[0] = '\u3000'; }, o => { o.traditionLabel = '籤'.repeat(21); }, o => { o.temple = '宮'.repeat(31); },
      o => { o.deity = '神'.repeat(21); }, o => { o.traditionLabel = '  '; }, o => { o.temple = 5; },
      o => { o.deity = '神\u2028明'; }, o => { o.temple = '宮\u0085'; }, o => { o.unclear = new Array(9).fill('看不清'); },
      o => { o.unclear = ['看'.repeat(41)]; }, o => { o.unclear = ['  ']; }, o => { o.unclear = 'x'; }, o => { o.unclear = null; },
      o => { o.unclear = ['看\u2028不清']; }, o => { o.readable = false; }, o => { o.lines = [['詩']]; },
      o => { o.slipNumber = 61; o.ganzhi = null; o.lines = []; }, o => { o.unclear = [5]; }
    ];
    let good = 0, bad = 0;
    [ocrOk, ocrNone].forEach(base => muts.forEach((f, i) => {
      const o = base(); f(o);
      const want = ggValidateOcr(o), got = GG.photo.checkOcr(o);
      T.eq(got, want, base.name + ' 第 ' + i + ' 組');
      if (want === null) good += 1; else bad += 1;
    }));
    [null, undefined, [], '{}', 5, true].forEach(x => T.eq(GG.photo.checkOcr(x), ggValidateOcr(x), String(x)));
    T.ok(good >= 15 && bad >= 60, '合格 ' + good + '、不合格 ' + bad);
  });

  const prepFake = () => ({ ok: true, data: JPEG_B64, width: 1, height: 1, bytes: 10 });
  const realPrepared = async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 30;
    const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 40, 30);
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    return GG.photo.prepare(blob, 0);
  };
  await T.check('buildSlipPhotoRequest：輸出通過 ggValidateSlipPhoto（假資料與真的 prepare 結果）；3d 起帶 ocrSchema:2', async () => {
    const p = clone(GG.ai.buildSlipPhotoRequest(prepFake()));
    T.deepEq(p, { mode: 'slipPhoto', image: { mediaType: 'image/jpeg', data: JPEG_B64 }, ocrSchema: 2 });
    T.eq(ggValidateSlipPhoto(p), null);
    const real = await realPrepared();
    T.eq(real.ok, true, String(real.error));
    const q = clone(GG.ai.buildSlipPhotoRequest(real));
    T.deepEq(Object.keys(q).sort(), ['image', 'mode', 'ocrSchema']); T.deepEq(Object.keys(q.image).sort(), ['data', 'mediaType']);
    T.eq(ggValidateSlipPhoto(q), null, String(ggValidateSlipPhoto(q)));
  });

  await T.check('config：aiSlipPhoto 已開啟（真模型驗收通過）；aiSlipPhotoConsent 照設計文件原文', () => {
    T.eq(GG.CONFIG.aiSlipPhoto, true);
    T.eq(GG.CONFIG.aiSlipPhotoConsent, '按下『送出辨識』後，這張照片會經 Cloudflare 送到 Anthropic 的 Claude 辨識籤紙上的字。照片在送出前已縮小並移除拍攝資訊（含位置），本工具不保存照片；照片中若有人臉或其他個人資料，請先避開再拍。');
  });

  await T.check('recognizeSlip：旗標關閉不送；照片沒處理好不送', async () => {
    let n = 0;
    const f = () => { n += 1; return resp(200, { ocr: ocr12(), model: 'm' }); };
    let res = await withFlag('aiSlipPhoto', false, () => GG.ai.recognizeSlip(prepFake(), f));
    T.deepEq(res, { ok: false, error: '這項 AI 功能尚未開放' }); T.eq(n, 0);
    await withFlag('aiSlipPhoto', true, async () => {
      for (const p of [null, undefined, { ok: false, error: 'x' }, { ok: true }, { ok: true, data: '' }, { ok: true, data: 5 }]) {
        res = await GG.ai.recognizeSlip(p, f);
        T.eq(res.ok, false); T.eq(res.error, GG.PHOTO_TEXT.errors.decode);
      }
      T.eq(n, 0, '不該送出');
    });
  });

  await T.check('recognizeSlip：送出前再驗 data（base64、長度、FF D8、無 EXIF），不合格不呼叫 fetch', async () => {
    const E = GG.PHOTO_TEXT.errors;
    const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
    // FF D8 之後接一段 APP1 Exif 區段。
    const exif = b64(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, 0, 16, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0, 0x2A, 0, 0, 0, 8, 0xFF, 0xD9]));
    const png = b64(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13]));
    const big = new Uint8Array(GG.photo.MAX_BYTES + 1); big[0] = 0xFF; big[1] = 0xD8;
    const cases = [
      ['帶 EXIF 的 JPEG', exif, E.decode], ['PNG', png, E.decode],
      ['非法字元', '/9j/4AAQ*kZJRgABAQ==', E.decode], ['長度不是 4 的倍數', '/9j/4AAQSkZJRgABAQ=', E.decode],
      ['等號太多', '/9j/4AAQSkZJRgAB===', E.decode], ['中間有等號', '/9j/4A==SkZJRgABAQ==', E.decode],
      ['有空白', '/9j/ 4AAQSkZJRgABAQ=', E.decode], ['只有等號', '====', E.decode],
      ['超過上限', b64(big), E.tooLarge]
    ];
    await withFlag('aiSlipPhoto', true, async () => {
      let n = 0;
      const f = () => { n += 1; return resp(200, { ocr: ocr12(), model: 'm' }); };
      for (const [name, data, err] of cases) {
        const res = await GG.ai.recognizeSlip({ ok: true, data, width: 1, height: 1, bytes: 1 }, f);
        T.deepEq(res, { ok: false, error: err }, name);
      }
      T.eq(n, 0, '都不該送出');
      const ok = await GG.ai.recognizeSlip(prepFake(), f);
      T.eq(ok.ok, true); T.eq(n, 1, '合格的照常送出');
    });
  });

  await T.check('recognizeSlip 成功：回 12 鍵 ocr 與 model；送出的是 slipPhoto 契約 JSON（ocrSchema:2）；回 8 鍵當不合格', async () => {
    await withFlag('aiSlipPhoto', true, async () => {
      let sent = null;
      const res = await GG.ai.recognizeSlip(prepFake(), (url, init) => { sent = { url, init }; return resp(200, { ocr: ocr12(), model: 'claude-x' }); });
      T.deepEq(res, { ok: true, ocr: ocr12(), model: 'claude-x' });
      T.eq(sent.url, GG.CONFIG.aiEndpoint); T.eq(sent.init.method, 'POST');
      T.eq(ggValidateSlipPhoto(JSON.parse(sent.init.body)), null);
      T.eq(JSON.parse(sent.init.body).ocrSchema, 2, '請求帶 ocrSchema:2');
      const none = await GG.ai.recognizeSlip(prepFake(), () => resp(200, { ocr: ocr12None() }));
      T.deepEq(none, { ok: true, ocr: ocr12None(), model: '' });
      // 請求要 12 鍵，回 8 鍵（例如舊版 Worker）不收
      const old = await GG.ai.recognizeSlip(prepFake(), () => resp(200, { ocr: ocrOk(), model: 'm' }));
      T.deepEq(old, { ok: false, status: 200, error: GG.PHOTO_TEXT.errors.invalid });
    });
  });

  await T.check('recognizeSlip 錯誤：400／502 照片無法辨識、413 太大、429、其他、網路錯誤、逾時', async () => {
    await withFlag('aiSlipPhoto', true, async () => {
      const E = GG.PHOTO_TEXT.errors;
      const map = { 400: E.rejected, 502: E.rejected, 413: E.tooLarge, 429: E.quota, 403: '來源不被允許', 500: '服務暫時無法回應' };
      T.eq(E.rejected, '這張照片沒辦法辨識，請補拍或手動填寫。');
      T.eq(E.quota, '今天的辨識次數已用完，請明天再試，或先手動填寫。');
      for (const s of Object.keys(map)) {
        const res = await GG.ai.recognizeSlip(prepFake(), () => resp(+s, { error: 'x' }));
        T.eq(res.ok, false); T.eq(res.error, map[s], 'status ' + s); T.eq(res.ocr, undefined);
      }
      let res = await GG.ai.recognizeSlip(prepFake(), () => Promise.reject(new TypeError('Failed to fetch')));
      T.deepEq(res, { ok: false, error: E.network });
      // 網路錯誤靠 send 的標記判斷，不比對文案：MSG.network 換掉也一樣認得。
      const saved = GG.ai.MSG.network;
      GG.ai.MSG.network = '改過的文案';
      try { res = await GG.ai.recognizeSlip(prepFake(), () => Promise.reject(new TypeError('Failed to fetch'))); }
      finally { GG.ai.MSG.network = saved; }
      T.deepEq(res, { ok: false, error: E.network });
      let aborted = false;
      res = await GG.ai.recognizeSlip(prepFake(), (url, init) => new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => { aborted = true; reject(new Error('AbortError')); });
      }), { timeoutMs: 30 });
      T.eq(res.ok, false); T.ok(res.error.indexOf('逾時') >= 0, res.error); T.ok(aborted, '應呼叫 abort');
    });
  });

  await T.check('recognizeSlip：200 但 ocr 不合格（checkOcr 不過）或 JSON 壞掉，回錯誤不回 ocr', async () => {
    await withFlag('aiSlipPhoto', true, async () => {
      const E = GG.PHOTO_TEXT.errors;
      const badOcr = [Object.assign(ocr12(), { extra: 1 }), Object.assign(ocr12(), { slipNumber: 0 }),
        Object.assign(ocr12None(), { lines: ['詩'] }), Object.assign(ocr12(), { ganzhi: '甲丑' }),
        Object.assign(ocr12(), { palace: '甲子' }), Object.assign(ocr12(), { grade: '一二三四五六七八九' }),
        Object.assign(ocr12None(), { matters: ['求財'] }), ocrOk(), null, [], 'x'];
      for (const o of badOcr) {
        const res = await GG.ai.recognizeSlip(prepFake(), () => resp(200, { ocr: o, model: 'm' }));
        T.eq(res.ok, false, JSON.stringify(o)); T.eq(res.error, E.invalid); T.eq(res.ocr, undefined);
      }
      for (const body of [{}, null, { reading: '內容' }]) {
        const res = await GG.ai.recognizeSlip(prepFake(), () => resp(200, body));
        T.eq(res.ok, false); T.eq(res.error, E.invalid);
      }
      const broken = await GG.ai.recognizeSlip(prepFake(), () => Promise.resolve({ status: 200, json: () => Promise.reject(new SyntaxError('bad')) }));
      T.eq(broken.ok, false); T.eq(broken.error, E.invalid);
    });
  });

  await T.check('ggValidateJiaobeiFacts：三種結果合格；名稱、faces、meaning 對不上或有未知鍵就擋', () => {
    jbCases().forEach(([name, r]) => T.eq(ggValidateJiaobeiFacts(clone(GG.methods.aiFacts(r))), null, name));
    const base = JSON.stringify(GG.methods.aiFacts(jbRec()));
    const bad = [
      f => { f.result = '大吉'; }, f => { f.result = 'sheng'; }, f => { f.meaning = '否、不允'; }, f => { f.faces = '兩平'; },
      f => { f.extra = 1; }, f => { f.castBy = 'temple'; }, f => { f.method = 'qian'; }, f => { delete f.meaning; }, f => { delete f.castBy; }
    ];
    bad.forEach((g, i) => { const f = JSON.parse(base); g(f); T.ok(ggValidateJiaobeiFacts(f) !== null, '第 ' + i + ' 種應被擋'); });
    [g => { g.result = '聖\n筊'; }, g => { g.faces = '一平\n一凸'; }].forEach(g => { const f = JSON.parse(base); g(f); T.ok(ggValidateJiaobeiFacts(f) !== null, '擲筊文字含換行'); });
    T.ok(ggValidateJiaobeiFacts(null) !== null && ggValidateJiaobeiFacts([]) !== null);
  });

  await T.check('interpretMeihua：請求過 ggValidateMeihua；aiMeihua 關閉或不是梅花紀錄都不送出', async () => {
    for (const mi of [{ method: 'numbers', numbers: [12, 34] }, { method: 'time' }]) {
      const p = GG.ai.buildMeihuaRequest(mkMeihua(mi));
      T.eq(p.mode, 'meihua'); T.eq(ggValidateMeihua(clone(p)), null, String(ggValidateMeihua(clone(p))));
    }
    const r = mkMeihua({ method: 'numbers', numbers: [3, 5] });
    let n = 0, sent = null;
    const f = (url, init) => { n += 1; sent = JSON.parse(init.body); return resp(200, { reading: 'x', model: 'm' }); };
    let res;
    await withFlag('aiMeihua', false, async () => { res = await GG.ai.interpretMeihua(r, f); T.eq(res.ok, false); T.eq(n, 0, '旗標關閉不送'); });
    await withFlag('aiMeihua', true, async () => {
      res = await GG.ai.interpretMeihua(liuyaoRec([7, 7, 7, 7, 7, 7]), f); T.eq(res.ok, false, '六爻紀錄');
      res = await GG.ai.interpretMeihua(null, f); T.eq(res.ok, false);
      T.eq(n, 0, '以上都不該送出');
      res = await GG.ai.interpretMeihua(r, f);
      T.eq(res.ok, true); T.eq(n, 1); T.eq(ggValidateMeihua(sent), null, '實際送出的本文過標準版');
    });
  });
  await T.check('interpretQian：aiQian 關閉、或 aiNewMethods 關閉、或不是籤紀錄，都不送出', async () => {
    const r = qOnline();
    let n = 0;
    const f = () => { n += 1; return resp(200, { reading: 'x', model: 'm' }); };
    let res;
    await withFlag('aiQian', false, () => withFlag('aiNewMethods', false, async () => {
      res = await GG.ai.interpretQian(r, f);
      T.eq(res.ok, false); T.ok(res.error.length > 0); T.eq(n, 0, '兩旗標都關閉');
    }));
    await withFlag('aiQian', true, () => withFlag('aiNewMethods', false, async () => {
      res = await GG.ai.interpretQian(r, f);
      T.eq(res.ok, false); T.eq(n, 0, 'aiNewMethods 關閉時 Worker 還不支援');
    }));
    await withFlag('aiQian', true, () => withFlag('aiNewMethods', true, async () => {
      res = await GG.ai.interpretQian(jbRec(), f); T.eq(res.ok, false, '擲筊紀錄');
      res = await GG.ai.interpretQian(liuyaoRec([7, 7, 7, 7, 7, 7]), f); T.eq(res.ok, false, '六爻紀錄');
      res = await GG.ai.interpretQian(null, f); T.eq(res.ok, false);
    }));
    await withFlag('aiQian', false, () => withFlag('aiNewMethods', true, async () => {
      res = await GG.ai.interpretQian(r, f); T.eq(res.ok, false, 'aiQian 關閉');
    }));
    T.eq(n, 0, '以上都不該送出');
    await withFlag('aiQian', true, () => withFlag('aiNewMethods', true, async () => {
      res = await GG.ai.interpretQian(r, f); T.eq(res.ok, true, '兩旗標都開啟才送出'); T.eq(n, 1);
    }));
  });

  await T.check('interpretQian：組請求丟例外時回前端專用訊息，不送出', async () => {
    await withFlag('aiQian', true, () => withFlag('aiNewMethods', true, async () => {
      const orig = GG.methods.aiFacts;
      let n = 0;
      GG.methods.aiFacts = () => { throw new Error('boom'); };
      try {
        const res = await GG.ai.interpretQian(qOnline(), () => { n += 1; return resp(200, { reading: 'x', model: 'm' }); });
        T.deepEq(res, { ok: false, error: '這筆籤紀錄的資料不完整，無法送出。' });
        T.eq(n, 0);
      } finally { GG.methods.aiFacts = orig; }
    }));
  });

  await T.check('interpretQian 200：回傳文字與模型，送出的是契約 JSON；HTTP 錯誤照舊對應', async () => {
    await withFlag('aiQian', true, () => withFlag('aiNewMethods', true, async () => {
      for (const [name, r] of qianCases()) {
        let sent = null;
        const res = await GG.ai.interpretQian(r, (url, init) => { sent = { url, init }; return resp(200, { reading: '【籤詩】\n內容', model: 'claude-x' }); });
        T.deepEq(res, { ok: true, text: '【籤詩】\n內容', model: 'claude-x' }, name);
        T.eq(sent.url, GG.CONFIG.aiEndpoint); T.eq(sent.init.method, 'POST');
        T.eq(ggValidateQian(JSON.parse(sent.init.body)), null, name);
      }
      const r = qOnline();
      T.eq((await GG.ai.interpretQian(r, () => resp(429, {}))).error, '今天的解讀次數已用完');
      T.eq((await GG.ai.interpretQian(r, () => resp(400, {}))).error, '資料格式不符');
      T.eq((await GG.ai.interpretQian(r, () => resp(403, {}))).error, '來源不被允許');
      T.eq((await GG.ai.interpretQian(r, () => resp(502, {}))).error, '服務暫時無法回應');
      T.eq((await GG.ai.interpretQian(r, () => resp(200, {}))).error, '服務沒有回傳解讀內容');
      T.eq((await GG.ai.interpretQian(r, () => Promise.reject(new TypeError('x')))).error, '連不上解讀服務');
    }));
  });

  await T.check('aiNewMethods 開啟：建議清單含四種方法並通過 ggValidateSuggest；suggest 收下擲筊與籤', async () => {
    await withFlag('aiNewMethods', true, async () => {
      const p = clone(GG.ai.buildSuggestRequest('要不要換工作？'));
      T.deepEq(p.methods.map(m => m.id), ['liuyao', 'meihua', 'jiaobei', 'qian']);
      T.eq(ggValidateSuggest(p), null);
      await withFlag('aiSuggest', true, async () => {
        const res = await GG.ai.suggest('要不要換工作？', () => resp(200, { model: 'm', items: [{ id: 'qian', reason: '看籤詩。' }, { id: 'jiaobei', reason: '問可否。' }] }));
        T.eq(res.ok, true); T.deepEq(res.items.map(x => x.id), ['qian', 'jiaobei']);
      });
    });
    const five = clone(GG.ai.buildSuggestRequest('x'));
    five.methods = ['liuyao', 'meihua', 'jiaobei', 'qian', 'tarot'].map(id => ({ id, name: 'a', goodFor: ['a'] }));
    T.ok(ggValidateSuggest(five) !== null, '清單外 id 仍擋');
  });

  await T.check('buildSynthesisRequest：含擲筊與籤的席（四種並列、各種籤紀錄）都通過 ggValidateSynthesis', () => {
    const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'time' });
    let n = 0;
    qianCases().forEach(([qn, q]) => jbCases().forEach(([jn, j]) => {
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'time' },
        { id: 'jiaobei', castOption: 'online' }, { id: 'qian', castOption: 'online' }]);
      const p = clone(GG.ai.buildSynthesisRequest(s, [a, b, j, q]));
      n += 1;
      T.deepEq(p.methods.map(m => m.id), ['liuyao', 'meihua', 'jiaobei', 'qian']);
      T.deepEq(p.methods[3].facts, clone(GG.methods.aiFacts(q)));
      T.eq(ggValidateSynthesis(p), null, qn + '/' + jn + '：' + ggValidateSynthesis(p));
    }));
    T.eq(n, 21);
    const solo = clone(GG.ai.buildSynthesisRequest(mkSession([{ id: 'qian', castOption: 'temple' }]), [qTempleUser()]));
    T.eq(ggValidateSynthesis(solo), null);
  });

  await T.check('ggValidateSynthesis：依 facts.method 分派；新方法的 facts 壞掉或與 id 不符都擋', () => {
    const s = mkSession([{ id: 'jiaobei', castOption: 'online' }, { id: 'qian', castOption: 'online' }]);
    const base = JSON.stringify(GG.ai.buildSynthesisRequest(s, [jbRec(), qOnline()]));
    const J = p => p.methods[0].facts, Q = p => p.methods[1].facts;
    const bad = [
      p => { p.methods[0].id = 'qian'; }, p => { p.methods[1].id = 'jiaobei'; }, p => { J(p).method = 'qian'; },
      p => { J(p).result = '大吉'; }, p => { J(p).meaning = '否、不允'; }, p => { J(p).extra = 1; },
      p => { Q(p).ganzhi = '甲子'; }, p => { Q(p).lines = new Array(9).fill('詩'); }, p => { Q(p).extra = 1; },
      p => { Q(p).status = '上上'; }, p => { Q(p).method = 'liuyao'; }, p => { p.methods[1].facts = p.methods[0].facts; },
      p => { p.methods[0].id = 'tarot'; J(p).method = 'tarot'; }
    ];
    bad.forEach((f, i) => { const p = JSON.parse(base); f(p); T.ok(ggValidateSynthesis(p) !== null, '第 ' + i + ' 種應被擋'); });
    T.eq(ggValidateSynthesis(JSON.parse(base)), null);
  });

  await T.check('synthesize：aiNewMethods 關閉時，席中有擲筊或籤就不送出，回 synthesisPending；開啟後照常送出', async () => {
    await withFlag('aiSynthesis', true, async () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]);
      const s1 = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'jiaobei', castOption: 'online' }]);
      const s2 = mkSession([{ id: 'qian', castOption: 'online' }]);
      let n = 0;
      const f = () => { n += 1; return resp(200, { reading: '合參', model: 'm' }); };
      let res;
      await withFlag('aiNewMethods', false, async () => {
        res = await GG.ai.synthesize(s1, [a, jbRec()], f);
        T.deepEq(res, { ok: false, error: GG.QIAN_TEXT.synthesisPending });
        res = await GG.ai.synthesize(s2, [qOnline()], f);
        T.deepEq(res, { ok: false, error: GG.QIAN_TEXT.synthesisPending });
        T.eq(n, 0, '不該送出');
        res = await GG.ai.synthesize(mkSession([{ id: 'liuyao', castOption: 'coins' }]), [a], f);
        T.eq(res.ok, true, '只有六爻照常'); T.eq(n, 1);
      });
      await withFlag('aiNewMethods', true, () => withFlag('aiSynthesisArt', true, async () => {
        let sent = null;
        res = await GG.ai.synthesize(s1, [a, jbRec()], (url, init) => { sent = init; return resp(200, { reading: '合參', model: 'm' }); });
        T.deepEq(res, { ok: true, text: '合參', model: 'm' });
        const sentBody = JSON.parse(sent.body);
        T.eq(sentBody.art, 1, '合參贈圖旗標開：請求帶 art:1');
        T.eq(ggValidateSynthesisRequest(sentBody), null);
      }));
    });
  });

  // ══ 2b-2 前端：單卦 AI 請求附上「你和這件事」的事實（yongshen；契約見設計文件 2b §8，驗證用上方複製段）══
  const YS_CHOICES = [
    { who: 'self', topic: 'love', detail: 'm' }, { who: 'self', topic: 'love', detail: 'f' }, { who: 'self', topic: 'love', detail: 'x' },
    { who: 'self', topic: 'job', detail: 'position' }, { who: 'self', topic: 'money' }, { who: 'self', topic: 'exam', detail: 'score' },
    { who: 'self', topic: 'exam', detail: 'rank' }, { who: 'self', topic: 'health' }, { who: 'other', topic: 'elder' },
    { who: 'other', topic: 'peer' }, { who: 'other', topic: 'friend' }, { who: 'other', topic: 'junior' }, { who: 'other', topic: 'pet' },
    { who: 'other', topic: 'spouse', detail: 'm' }, { who: 'other', topic: 'spouse', detail: 'f' }, { who: 'other', topic: 'spouse', detail: 'x' },
    { who: 'other', topic: 'outsider' }, { who: 'party' }
  ];
  const YS_KEYS = ['ruleSetVersion', 'ruleId', 'added', 'found', 'pickedBy', 'picked', 'relations'];
  // 同步版的旗標切換（上面的 withFlag 是 async）
  const withFlags = (flags, fn) => {
    const prev = {};
    Object.keys(flags).forEach(k => { prev[k] = GG.CONFIG[k]; GG.CONFIG[k] = flags[k]; });
    try { return fn(); } finally { Object.keys(prev).forEach(k => { GG.CONFIG[k] = prev[k]; }); }
  };
  // 起卦前選的（r.yongshen，由 reading.create 存快照）
  const ysRec = (lines, choice, at) => GG.reading.create({
    question: '這段合作接下來怎麼走？', askedAt: at || NOW, castAt: at || NOW, timezone: 'Asia/Taipei', ziRule: '23',
    castMethod: 'crypto', coins: lines.map(v => COIN[v].slice()), id: 'gg-test', yongshenChoice: choice
  });
  // 同一筆紀錄拿掉「你和這件事」：請求其餘部分要和它逐字相同
  const noYs = r => { const c = JSON.parse(JSON.stringify(r)); delete c.yongshen; delete c.yongshenBackfill; return c; };
  const reqJSON = r => JSON.stringify(GG.ai.buildRequest(r));

  await T.check('2b-2 config：aiSendYongshen 預設 true；aiConsent 說明會送出問題類型（有選才送）', () => {
    T.eq(GG.CONFIG.aiSendYongshen, true);
    T.eq(GG.CONFIG.aiConsent, '按下後，會把你的問題、這一卦的卦象、經文與六爻排盤，以及你為這一卦選的問題類型（有選才送），送到練息場的 AI 服務（經 Cloudflare 轉給 Anthropic 的 Claude）產生解讀。紀錄本身仍只存在這台裝置。');
    T.eq(typeof GG.ai.yongshenFacts, 'function', 'GG.ai.yongshenFacts 供測試');
  });

  await T.check('2b-2 buildRequest：一批真的排盤 × 18 條規則都通過 Worker 驗證，yongshen 恰好七個鍵、與引擎結果相同', () => {
    const bad = [];
    const cover = { found: {}, pickedBy: {} };
    let n = 0;
    withFlags({ aiSendNajia: true, aiSendYongshen: true }, () => {
      // 每 4 種爻組取 1（1024 種，涵蓋 64 個本卦）；另取 256 種拿掉伏神的盤，才會出現 found:none／pickedBy:null
      const variants = [];
      T.allLineSets().forEach((l, i) => { if (i % 4 === 0) variants.push([l, false]); if (i % 16 === 1) variants.push([l, true]); });
      variants.forEach(([lines, dropHidden]) => {
        const r = ysRec(lines, null);
        if (dropHidden) delete r.najia.hidden;
        YS_CHOICES.forEach(choice => {
          r.yongshen = { at: NOW, choice, result: GG.yongshen.resolve(r.najia, choice) };
          const p = JSON.parse(reqJSON(r));
          n += 1;
          const tag = lines.join('') + (dropHidden ? '(無伏神)' : '') + ' ' + GG.yongshen.ruleIdOf(choice);
          if (!p.yongshen) { bad.push(tag + ':缺 yongshen'); return; }
          const ks = Object.keys(p.yongshen);
          if (ks.length !== 7 || !YS_KEYS.every(k => ks.indexOf(k) >= 0)) { bad.push(tag + ':鍵 ' + ks.join()); return; }
          const v = violation(p);
          if (v) { bad.push(tag + ':' + v); return; }
          const res = r.yongshen.result;
          if (p.yongshen.added !== false || p.yongshen.ruleId !== res.ruleId || JSON.stringify(p.yongshen.picked) !== JSON.stringify(res.picked)) bad.push(tag + ':內容不符');
          cover.found[p.yongshen.found] = (cover.found[p.yongshen.found] || 0) + 1;
          cover.pickedBy[String(p.yongshen.pickedBy)] = (cover.pickedBy[String(p.yongshen.pickedBy)] || 0) + 1;
        });
      });
    });
    T.eq(n, (1024 + 256) * 18);
    T.eq(bad.length, 0, '不合契約：' + bad.slice(0, 5).join(' '));
    ['primary', 'changed', 'hidden', 'none'].forEach(f => T.ok(cover.found[f] > 0, '沒涵蓋 found=' + f + ' ' + JSON.stringify(cover.found)));
    ['only', 'shi', 'moving', 'all', 'null'].forEach(b => T.ok(cover.pickedBy[b] > 0, '沒涵蓋 pickedBy=' + b + ' ' + JSON.stringify(cover.pickedBy)));
  });

  await T.check('2b-2 buildRequest：起卦前選的 added:false；只有補標的 added:true；relations 只帶 position、type', () => {
    withFlags({ aiSendNajia: true, aiSendYongshen: true }, () => {
      const r = ysRec([9, 7, 8, 7, 7, 7], { who: 'self', topic: 'money' });
      T.ok(r.yongshen && r.yongshen.result, '前提：起卦前選的有快照');
      const p = GG.ai.buildRequest(r);
      T.eq(p.yongshen.added, false);
      T.eq(p.yongshen.ruleSetVersion, 'yongshen-v1'); T.eq(p.yongshen.ruleId, 'YS-MONEY');
      T.ok(p.yongshen.relations.every(x => Object.keys(x).sort().join() === 'position,type'), 'relations 不帶 where');
      T.eq(violation(JSON.parse(JSON.stringify(p))), null);
      const b = noYs(r);
      b.yongshenBackfill = { at: NOW, choice: { who: 'party' }, result: GG.yongshen.resolve(b.najia, { who: 'party' }) };
      const pb = GG.ai.buildRequest(b);
      T.eq(pb.yongshen.added, true); T.eq(pb.yongshen.ruleId, 'YS-PARTY');
      T.eq(violation(JSON.parse(JSON.stringify(pb))), null);
      // 補標存的 result 是 null（當時沒有排盤）但現在有排盤：stateOf 當場算，照樣送
      b.yongshenBackfill.result = null;
      const pc = GG.ai.buildRequest(b);
      T.eq(pc.yongshen && pc.yongshen.ruleId, 'YS-PARTY'); T.eq(violation(JSON.parse(JSON.stringify(pc))), null);
    });
  });

  await T.check('2b-2 buildRequest：旗標關、沒有排盤、aiSendNajia 關、沒有選、規則集不是現行版本、stateOf 丟錯，都不送 yongshen，其餘逐字相同', () => {
    const r = ysRec([9, 7, 8, 7, 7, 7], { who: 'self', topic: 'money' });
    withFlags({ aiSendNajia: true, aiSendYongshen: true }, () => T.ok('yongshen' in GG.ai.buildRequest(r), '前提：旗標開會送'));
    const same = (rec, label, flags) => withFlags(Object.assign({ aiSendNajia: true, aiSendYongshen: true }, flags), () => {
      const p = GG.ai.buildRequest(rec);
      T.ok(!('yongshen' in p), label + '：不該送 yongshen');
      T.eq(JSON.stringify(p), reqJSON(noYs(rec)), label + '：其餘要與沒選時逐字相同');
    });
    same(r, '旗標關', { aiSendYongshen: false });
    same(r, '旗標不是 true', { aiSendYongshen: 'true' });
    same(r, 'aiSendNajia 關', { aiSendNajia: false });
    const noChart = JSON.parse(JSON.stringify(r)); noChart.najia = null;
    same(noChart, '沒有排盤（快照仍有結果）');
    same(noYs(r), '沒有選');
    const old = JSON.parse(JSON.stringify(r)); old.yongshen.result.ruleSetVersion = 'yongshen-v0';
    same(old, '快照的規則集不是現行版本');
    const badPicked = JSON.parse(JSON.stringify(r)); badPicked.yongshen.result.picked = 'x';
    same(badPicked, '快照的 picked 不是陣列');
    const badPos = JSON.parse(JSON.stringify(r)); badPos.yongshen.result.picked = [1.5];
    same(badPos, '快照的 picked 不是整數');
    const ysPrev = GG.yongshen;
    GG.yongshen = { stateOf() { throw new Error('壞掉'); } };
    try { same(r, 'stateOf 丟錯'); T.eq(GG.ai.yongshenFacts(r), null); } finally { GG.yongshen = ysPrev; }
    const yPrev = GG.YONGSHEN;
    GG.YONGSHEN = undefined;
    try { same(r, 'GG.YONGSHEN 沒載入'); } finally { GG.YONGSHEN = yPrev; }
    T.eq(GG.ai.yongshenFacts(noYs(r)), null, '沒有選回 null');
    const f = GG.ai.yongshenFacts(r);
    T.deepEq(Object.keys(f), YS_KEYS, '恰好七個鍵、依契約順序');
  });

  await T.check('2b-2 合參：六爻 facts 不帶 yongshen（即使紀錄有標），仍通過標準版合參驗證', () => {
    withFlags({ aiSendNajia: true, aiSendYongshen: true }, () => {
      const r = ysRec([9, 7, 8, 7, 7, 7], { who: 'self', topic: 'money' });
      T.ok('yongshen' in GG.ai.buildRequest(r), '前提：單卦會送');
      const p = JSON.parse(JSON.stringify(GG.ai.buildSynthesisRequest(mkSession([{ id: 'liuyao', castOption: 'coins' }]), [r])));
      T.ok(!('yongshen' in p.methods[0].facts), '合參 facts 沒有 yongshen');
      T.ok(!('yongshen' in GG.ai.liuyaoFacts(r)), 'liuyaoFacts 沒有 yongshen');
      T.ok(!('yongshen' in GG.methods.aiFacts(r)), 'aiFacts 沒有 yongshen');
      T.eq(ggValidateSynthesis(p), null);
    });
  });

  await T.check('2b-2 interpret：回應帶 yongshen:true 結果才帶 yongshen:true；400 先拿掉 yongshen、再拿掉 najia，最多送三次', async () => {
    const r = ysRec([9, 7, 8, 7, 7, 7], { who: 'self', topic: 'money' });
    const prevN = GG.CONFIG.aiSendNajia, prevY = GG.CONFIG.aiSendYongshen;
    GG.CONFIG.aiSendNajia = true; GG.CONFIG.aiSendYongshen = true;
    try {
      // (a) 回應的 yongshen 記號
      let bodies = [];
      const rec = reply => (url, init) => { bodies.push(JSON.parse(init.body)); return reply(bodies[bodies.length - 1], bodies.length); };
      let res = await GG.ai.interpret(r, rec(() => resp(200, { reading: '有參考', model: 'm', yongshen: true })));
      T.deepEq(res, { ok: true, text: '有參考', model: 'm', yongshen: true });
      T.ok(bodies[0].yongshen && bodies[0].najia, '送出的請求帶 yongshen 與 najia'); T.eq(violation(bodies[0]), null);
      for (const v of [undefined, 'true', 1, false]) {
        res = await GG.ai.interpret(r, () => resp(200, Object.assign({ reading: '沒參考', model: 'm' }, v === undefined ? {} : { yongshen: v })));
        T.deepEq(res, { ok: true, text: '沒參考', model: 'm' }, '回應 yongshen=' + v + ' 不帶記號');
      }
      // (b) 第一次 400 → 第二次不帶 yongshen、仍帶 najia
      bodies = [];
      res = await GG.ai.interpret(r, rec((b, i) => (i === 1 ? resp(400, { error: 'x' }) : resp(200, { reading: '重送', model: 'm' }))));
      T.eq(bodies.length, 2); T.ok(bodies[0].yongshen, '第一次帶 yongshen');
      T.ok(!('yongshen' in bodies[1]) && bodies[1].najia, '第二次不帶 yongshen、仍帶 najia');
      T.eq(violation(bodies[1]), null);
      T.deepEq(res, { ok: true, text: '重送', model: 'm', yongshenDropped: true });
      // (c) 連兩次 400 → 第三次也不帶 najia；最多三次
      bodies = [];
      res = await GG.ai.interpret(r, rec((b, i) => (i < 3 ? resp(400, { error: 'x' }) : resp(200, { reading: '第三次', model: 'm' }))));
      T.eq(bodies.length, 3); T.ok(!('najia' in bodies[2]) && !('yongshen' in bodies[2]), '第三次沒有 najia、yongshen');
      T.eq(violation(bodies[2]), null);
      T.deepEq(res, { ok: true, text: '第三次', model: 'm', yongshenDropped: true, chartDropped: true });
      bodies = [];
      res = await GG.ai.interpret(r, rec(() => resp(400, { error: 'x' })));
      T.eq(bodies.length, 3, '一直 400 也只送三次');
      T.deepEq(res, { ok: false, status: 400, error: '資料格式不符', yongshenDropped: true, chartDropped: true });
      // 拿掉 yongshen 後不是 400：不再重送，仍標 yongshenDropped
      bodies = [];
      res = await GG.ai.interpret(r, rec((b, i) => (i === 1 ? resp(400, { error: 'x' }) : resp(429, { error: 'x' }))));
      T.eq(bodies.length, 2);
      T.deepEq(res, { ok: false, status: 429, error: '今天的解讀次數已用完', yongshenDropped: true });
      // (d) 非 400 不重送
      for (const s of [403, 429, 500, 502]) {
        bodies = [];
        res = await GG.ai.interpret(r, rec(() => resp(s, { error: 'x' })));
        T.eq(bodies.length, 1, s + ' 不重送'); T.ok(!('yongshenDropped' in res) && !('chartDropped' in res), s + ' 不標記');
      }
      // (e) 沒帶 yongshen 的請求：400 照舊只拿掉 najia 一次，不標 yongshenDropped
      bodies = [];
      res = await GG.ai.interpret(noYs(r), rec(() => resp(400, { error: 'x' })));
      T.eq(bodies.length, 2); T.ok(!('yongshen' in bodies[0]));
      T.deepEq(res, { ok: false, status: 400, error: '資料格式不符', chartDropped: true });
      // (M1) 最後一次送出的請求沒帶 yongshen 時，不採信回應的 yongshen 記號
      bodies = [];
      res = await GG.ai.interpret(r, rec((b, i) => (i === 1 ? resp(400, { error: 'x' }) : resp(200, { reading: '重送', model: 'm', yongshen: true }))));
      T.eq(bodies.length, 2); T.ok(!('yongshen' in bodies[1]), '重送不帶 yongshen');
      T.deepEq(res, { ok: true, text: '重送', model: 'm', yongshenDropped: true }, '拿掉 yongshen 後回應帶記號也不採信');
      bodies = [];
      res = await GG.ai.interpret(noYs(r), rec(() => resp(200, { reading: '沒送', model: 'm', yongshen: true })));
      T.eq(bodies.length, 1); T.ok(!('yongshen' in bodies[0]));
      T.deepEq(res, { ok: true, text: '沒送', model: 'm' }, '沒帶 yongshen 的請求不採信回應的記號');
      // (M6) 拿掉 yongshen 重送時網路錯誤：不再重送，ok:false、帶 yongshenDropped、沒有 chartDropped
      bodies = [];
      res = await GG.ai.interpret(r, rec((b, i) => (i === 1 ? resp(400, { error: 'x' }) : Promise.reject(new TypeError('Failed to fetch')))));
      T.eq(bodies.length, 2, '網路錯誤不再重送');
      T.deepEq(res, { ok: false, error: '連不上解讀服務', yongshenDropped: true });
    } finally { GG.CONFIG.aiSendNajia = prevN; GG.CONFIG.aiSendYongshen = prevY; }
  });

  // ── 解盤後對談（試玩版，mode:'talk'；實作計畫 A1／B）──
  const memStorage = init => {
    const m = Object.assign({}, init);
    return { m, getItem: k => (Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } };
  };
  const badStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const TK = () => GG.CONFIG.aiTalkTrialKey;
  const talkTurns = n => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: (i % 2 ? '回覆' : '問題') + i }));

  await T.check('talk config：aiTalk 預設 false；本機開關鍵名；告知文字說明送出與不送出的內容、不保存、對方是 AI；文案都在 TALK_TEXT', () => {
    T.eq(GG.CONFIG.aiTalk, false, 'aiTalk 預設關閉');
    T.eq(GG.CONFIG.aiTalkTrial, false, 'aiTalkTrial 預設關閉：本機開關暫不生效（2026-12-09 先撤下阿析）');
    T.eq(GG.CONFIG.aiTalkTrialKey, 'guanguan_talk_trial');
    const c = GG.CONFIG.aiTalkConsent;
    ['問題', '排盤', '籤', '你剛打的字', '勾選', 'AI 解讀文字', '其他紀錄', '追記', '不保存', '離開這一頁就消失', 'AI', '不是老師', '能預言的人', 'Cloudflare', 'Anthropic 的 Claude']
      .forEach(k => T.ok(c.indexOf(k) >= 0, '告知文字缺「' + k + '」'));
    const TT = GG.TALK_TEXT;
    T.eq(TT.entry, '跟阿析聊聊這次的結果'); T.eq(TT.trialTag, '試驗中');
    T.eq(TT.replyLabel, '阿析（Axi）・AI 對談，試驗中；不是解讀，也不能預言。');
    T.eq(TT.inputLabel, '想跟阿析說的話');
    T.eq(TT.waiting, '阿析在想…'); T.eq(TT.srWaiting, '阿析在想');
    T.eq(TT.resumeNote, '剛才和阿析的對談還在，按下就能接著聊。');
    T.eq(TT.errors.quota, '今天的對談次數已用完');
    ['includeReading', 'start', 'send', 'waiting', 'back', 'end', 'limit', 'retry', 'errorPrefix', 'inputLabel'].forEach(k => T.ok(typeof TT[k] === 'string' && TT[k], 'TALK_TEXT 缺 ' + k));
  });

  await T.check('talk 對談者阿析：兩段告知都介紹「阿析（Axi）」並說明是 AI、不是老師；回覆標籤含「阿析」；對談文案沒有半形標點', () => {
    const TT = GG.TALK_TEXT;
    [GG.CONFIG.aiTalkConsent, GG.CONFIG.aiTalkConsentSession].forEach((c, i) => {
      ['阿析（Axi）', '練息場的 AI 對談者', '阿析是 AI', '不是老師', '能預言的人'].forEach(k => T.ok(c.indexOf(k) >= 0, '告知 ' + i + ' 缺「' + k + '」'));
      T.ok(c.indexOf('和你對談的是 AI，') < 0, '告知 ' + i + ' 仍是舊句');
    });
    T.ok(TT.replyLabel.indexOf('阿析') >= 0, 'replyLabel 含阿析');
    T.ok(TT.entry.indexOf('阿析') >= 0 && TT.inputLabel.indexOf('阿析') >= 0, '入口與輸入框標籤含阿析');
    const texts = [GG.CONFIG.aiTalkConsent, GG.CONFIG.aiTalkConsentSession];
    Object.keys(TT).forEach(k => { if (typeof TT[k] === 'string') texts.push(TT[k]); });
    Object.keys(TT.errors).forEach(k => texts.push(TT.errors[k]));
    texts.forEach(t => T.ok(!/[,.:;!?()]/.test(t), '有半形標點：' + t));
  });

  await T.check('talkEnabled：aiTalkTrial 開時，旗標或本機開關為 \'1\' 才開；其他值、讀不到 localStorage 都當沒開', () => withFlag('aiTalk', false, () => withFlag('aiTalkTrial', true, () => {
    T.eq(GG.ai.talkEnabled(memStorage()), false, '都沒開');
    T.eq(GG.ai.talkEnabled(memStorage({ [TK()]: '1' })), true, '本機開關');
    ['0', 'true', 'talk', ''].forEach(v => T.eq(GG.ai.talkEnabled(memStorage({ [TK()]: v })), false, '值為 ' + JSON.stringify(v) + ' 不算開'));
    T.eq(GG.ai.talkEnabled(badStorage), false, '讀不到 localStorage');
    GG.CONFIG.aiTalk = true;
    T.eq(GG.ai.talkEnabled(memStorage()), true, '旗標開');
    T.eq(GG.ai.talkEnabled(badStorage), true, '旗標開時不看 localStorage');
  })));

  await T.check('talkEnabled：aiTalkTrial 為 false 時本機開關不生效；aiTalk 為 true 仍開', () => withFlag('aiTalk', false, () => withFlag('aiTalkTrial', false, () => {
    T.eq(GG.ai.talkEnabled(memStorage()), false, '都沒開');
    T.eq(GG.ai.talkEnabled(memStorage({ [TK()]: '1' })), false, 'aiTalkTrial 關：本機開關為 \'1\' 也不開');
    T.eq(GG.ai.talkEnabled(badStorage), false, '讀不到 localStorage');
    GG.CONFIG.aiTalk = true;
    T.eq(GG.ai.talkEnabled(memStorage({ [TK()]: '1' })), true, '旗標開');
    T.eq(GG.ai.talkEnabled(badStorage), true, '旗標開時不看 localStorage');
  })));

  await T.check('applyTrialParam：aiTalkTrial 開時 ?trial=talk 寫入、?trial=off 移除、其他參數不動；localStorage 不能用時不丟錯', () => withFlag('aiTalkTrial', true, () => {
    const s = memStorage({ other: 'x' });
    GG.ai.applyTrialParam('?t=123', s); T.deepEq(s.m, { other: 'x' }, '沒有 trial 不動');
    GG.ai.applyTrialParam('?trial=yes', s); T.deepEq(s.m, { other: 'x' }, '其他值不動');
    GG.ai.applyTrialParam('?t=1&trial=talk', s); T.deepEq(s.m, { other: 'x', [TK()]: '1' }, 'talk 寫入');
    GG.ai.applyTrialParam('?trial=off', s); T.deepEq(s.m, { other: 'x' }, 'off 移除、別的鍵不動');
    GG.ai.applyTrialParam('?trial=talk', badStorage);
    GG.ai.applyTrialParam('?trial=off', badStorage);
    GG.ai.applyTrialParam(undefined, s);
    T.ok(true, '不丟錯');
  }));

  await T.check('applyTrialParam：aiTalkTrial 為 false 時 ?trial=talk 不寫入，?trial=off 仍移除', () => withFlag('aiTalkTrial', false, () => {
    const s = memStorage({ other: 'x' });
    GG.ai.applyTrialParam('?trial=talk', s); T.deepEq(s.m, { other: 'x' }, 'talk 不寫入');
    GG.ai.applyTrialParam('?t=1&trial=talk', s); T.deepEq(s.m, { other: 'x' }, '帶其他參數也不寫入');
    const s2 = memStorage({ other: 'x', [TK()]: '1' });
    GG.ai.applyTrialParam('?trial=off', s2); T.deepEq(s2.m, { other: 'x' }, 'off 仍移除、別的鍵不動');
    GG.ai.applyTrialParam('?trial=talk', badStorage);
    GG.ai.applyTrialParam('?trial=off', badStorage);
    T.ok(true, '不丟錯');
  }));

  await T.check('talkBase：六爻＝buildRequest（無 mode）、梅花＝buildMeihuaRequest、籤＝buildQianRequest，且各自通過 Worker 驗證', () => {
    const ly = mkReading([9, 7, 8, 7, 7, 6]);
    const b1 = GG.ai.talkBase(ly);
    T.deepEq(b1, GG.ai.buildRequest(ly)); T.ok(!('mode' in b1), '六爻沒有 mode'); T.eq(violation(b1), null);
    const mh = mkMeihua({ method: 'numbers', numbers: [12, 34] });
    const b2 = GG.ai.talkBase(mh);
    T.deepEq(b2, GG.ai.buildMeihuaRequest(mh)); T.eq(b2.mode, 'meihua'); T.eq(ggValidateMeihua(b2), null);
    for (const [name, x] of qianCases()) {
      const b3 = GG.ai.talkBase(x);
      T.deepEq(b3, GG.ai.buildQianRequest(x), name); T.eq(b3.mode, 'qian'); T.eq(ggValidateQian(b3), null, name);
    }
  });

  await T.check('talkBase 回 null：擲筊、空問題、組不出來、紀錄不存在、該方法的 AI 旗標沒開', async () => {
    for (const [name, x] of jbCases()) T.eq(GG.ai.talkBase(x), null, '擲筊 ' + name);
    T.eq(GG.ai.talkBase(null), null);
    const blankQ = clone(mkReading([7, 7, 7, 7, 7, 7])); blankQ.question = '  ';
    T.eq(GG.ai.talkBase(blankQ), null, '六爻空問題');
    const brokenLy = clone(mkReading([7, 7, 7, 7, 7, 7])); delete brokenLy.ruleTrace;
    T.eq(GG.ai.talkBase(brokenLy), null, '六爻缺 ruleTrace');
    const brokenMh = clone(mkMeihua({ method: 'numbers', numbers: [12, 34] })); brokenMh.meihua = null;
    T.eq(GG.ai.talkBase(brokenMh), null, '梅花缺 meihua');
    const mh = mkMeihua({ method: 'numbers', numbers: [12, 34] }), qn = qTemple(5);
    await withFlag('aiMeihua', false, () => T.eq(GG.ai.talkBase(mh), null, 'aiMeihua 關'));
    await withFlag('aiQian', false, () => T.eq(GG.ai.talkBase(qn), null, 'aiQian 關'));
    await withFlag('aiNewMethods', false, () => T.eq(GG.ai.talkBase(qn), null, 'aiNewMethods 關'));
  });

  await T.check('buildTalkRequest：{mode, base, turns, reading?}；沒有解讀文字時不帶 reading；user／assistant／reading 各自截斷', () => {
    const r = mkReading([9, 7, 8, 7, 7, 6]);
    const turns = talkTurns(3);
    const a = GG.ai.buildTalkRequest(r, turns);
    T.deepEq(Object.keys(a), ['mode', 'base', 'turns']);
    T.eq(a.mode, 'talk'); T.deepEq(a.base, GG.ai.buildRequest(r)); T.deepEq(a.turns, turns);
    [undefined, null, '', '  \n '].forEach(v => T.ok(!('reading' in GG.ai.buildTalkRequest(r, turns, v)), 'reading=' + JSON.stringify(v) + ' 不帶 reading'));
    T.eq(GG.ai.buildTalkRequest(r, turns, '解讀全文').reading, '解讀全文');
    const long = GG.ai.buildTalkRequest(r, [{ role: 'user', text: '問'.repeat(1500) }, { role: 'assistant', text: '答'.repeat(7000) }, { role: 'user', text: '短' }], '讀'.repeat(9000));
    T.eq(long.turns[0].text.length, 1000); T.ok(long.turns[0].text.endsWith('…'));
    T.eq(long.turns[1].text.length, 6000); T.ok(long.turns[1].text.endsWith('…'));
    T.eq(long.turns[2].text, '短');
    T.eq(long.reading.length, 8000); T.ok(long.reading.endsWith('…'));
    T.deepEq(Object.keys(long.turns[0]), ['role', 'text'], '每則只有 role、text');
    let threw = false;
    try { GG.ai.buildTalkRequest(jbRec(), turns); } catch (e) { threw = true; }
    T.ok(threw, 'base 組不出來時丟錯');
  });

  await T.check('talk：開關沒開、base 為 null、turns 不合格（空、偶數則、不交替、超過 15、空字）都不送出', async () => {
    let calls = 0;
    const f = () => { calls++; return resp(200, { reply: 'x', model: 'm', promptVersion: 'p' }); };
    const r = mkReading([9, 7, 8, 7, 7, 6]);
    await withFlag('aiTalk', false, async () => {
      const res = await GG.ai.talk(r, talkTurns(1), '', f, { storage: memStorage() });
      T.eq(res.ok, false); T.eq(calls, 0, '開關沒開不送');
    });
    await withFlag('aiTalk', true, async () => {
      T.eq((await GG.ai.talk(jbRec(), talkTurns(1), '', f)).ok, false, '擲筊不送');
      const bad = [[], talkTurns(2), talkTurns(17), [{ role: 'assistant', text: 'a' }], [{ role: 'user', text: 'a' }, { role: 'user', text: 'b' }, { role: 'user', text: 'c' }],
        [{ role: 'user', text: '  ' }], [{ role: 'user', text: 'a', extra: 1 }].map(t => ({ role: t.role, text: 5 }))];
      for (const t of bad) {
        const res = await GG.ai.talk(r, t, '', f);
        T.deepEq(res, { ok: false, error: '資料格式不符' }, JSON.stringify(t).slice(0, 60));
      }
      T.eq(calls, 0, '都沒有送出');
    });
    // 本機開關開啟（旗標關、aiTalkTrial 開）時照常送
    await withFlag('aiTalk', false, () => withFlag('aiTalkTrial', true, async () => {
      const res = await GG.ai.talk(r, talkTurns(1), '', f, { storage: memStorage({ [TK()]: '1' }) });
      T.eq(res.ok, true); T.eq(calls, 1, '本機開關開啟時送出');
    }));
  });

  await T.check('talk 200：回 {ok, reply, model, promptVersion}；送出的是 talk 請求（六爻、梅花、籤）；有勾才帶 reading', async () => withFlag('aiTalk', true, async () => {
    const recs = [['六爻', mkReading([9, 7, 8, 7, 7, 6])], ['梅花', mkMeihua({ method: 'time' })], ['籤', qTemple(5)]];
    for (const [name, r] of recs) {
      const bodies = [];
      const f = (url, init) => { bodies.push({ url, init, body: JSON.parse(init.body) }); return resp(200, { reply: '  回覆一\n回覆二  ', model: 'claude-x', promptVersion: 'genzen-v0.1+gg-talk-1' }); };
      const res = await GG.ai.talk(r, talkTurns(3), '剛才的解讀', f);
      T.deepEq(res, { ok: true, reply: '回覆一\n回覆二', model: 'claude-x', promptVersion: 'genzen-v0.1+gg-talk-1' }, name);
      T.eq(bodies.length, 1);
      T.eq(bodies[0].url, GG.CONFIG.aiEndpoint); T.eq(bodies[0].init.method, 'POST');
      T.deepEq(bodies[0].body, { mode: 'talk', base: GG.ai.talkBase(r), turns: talkTurns(3), reading: '剛才的解讀' }, name + ' 請求形狀');
      await GG.ai.talk(r, talkTurns(1), '', f);
      T.ok(!('reading' in bodies[1].body), name + ' 沒勾不帶 reading');
    }
  }));

  await T.check('talk 失敗：缺 reply／不是字串／空白視為失敗；429 用對談文案；其他狀態沿用 MSG；網路錯誤；回傳只有 ok、error', async () => withFlag('aiTalk', true, async () => {
    const r = mkReading([9, 7, 8, 7, 7, 6]);
    const E = GG.TALK_TEXT.errors;
    for (const body of [{}, { reply: 5, model: 'm' }, { reply: '   ' }, null, { reading: '這是解讀不是回覆' }]) {
      T.deepEq(await GG.ai.talk(r, talkTurns(1), '', () => resp(200, body)), { ok: false, error: E.empty }, JSON.stringify(body));
    }
    T.deepEq(await GG.ai.talk(r, talkTurns(1), '', () => resp(429, { error: 'x' })), { ok: false, error: '今天的對談次數已用完' });
    T.deepEq(await GG.ai.talk(r, talkTurns(1), '', () => resp(400, { error: 'x' })), { ok: false, error: GG.ai.MSG[400] });
    T.deepEq(await GG.ai.talk(r, talkTurns(1), '', () => resp(403, { error: 'x' })), { ok: false, error: GG.ai.MSG[403] });
    T.deepEq(await GG.ai.talk(r, talkTurns(1), '', () => resp(502, { error: 'x' })), { ok: false, error: GG.ai.MSG.other });
    T.deepEq(await GG.ai.talk(r, talkTurns(1), '', () => Promise.reject(new TypeError('Failed to fetch'))), { ok: false, error: GG.ai.MSG.network });
    const t = await GG.ai.talk(r, talkTurns(1), '', () => new Promise(() => {}), { timeoutMs: 20 });
    T.deepEq(t, { ok: false, error: GG.ai.MSG.timeout });
  }));

  // ── 解盤後對談：對象是一席（合參總結頁，2026-12-08）──
  const synPair = () => [mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'time' }]), [liuyaoRec([9, 7, 8, 7, 7, 6]), mkMeihua({ method: 'time' })]];
  const synFour = () => [mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'time' }, { id: 'jiaobei', castOption: 'online' }, { id: 'qian', castOption: 'online' }]),
    [liuyaoRec([9, 7, 7, 7, 7, 7]), mkMeihua({ method: 'time' }), jbRec(), qOnline()]];

  await T.check('talk config（合參）：合參版告知說明送出與不送出的內容、不保存、對方是 AI；勾選框文案在 TALK_TEXT.includeSynthesis', () => {
    const c = GG.CONFIG.aiTalkConsentSession;
    T.ok(typeof c === 'string' && c !== GG.CONFIG.aiTalkConsent);
    ['這一席的問題', '各方法', '起卦時間', '你剛打的字', '勾選', 'AI 合參文字', '其他紀錄', '追記', '不保存', '離開這一頁就消失', '不是老師', '能預言的人', 'Cloudflare', 'Anthropic 的 Claude']
      .forEach(k => T.ok(c.indexOf(k) >= 0, '合參版告知缺「' + k + '」'));
    T.ok(!/[,;:?!]/.test(c), '全形標點');
    T.eq(GG.TALK_TEXT.includeSynthesis, '帶入這一席的 AI 合參文字');
  });

  await T.check('talkBaseSession：回傳與 buildSynthesisRequest 相同（兩種、四種方法），且通過 ggValidateSynthesis', () => {
    for (const [s, recs] of [synPair(), synFour()]) {
      const b = GG.ai.talkBaseSession(s, recs);
      T.deepEq(b, GG.ai.buildSynthesisRequest(s, recs), recs.length + ' 種方法');
      T.eq(b.mode, 'synthesis');
      T.eq(ggValidateSynthesis(clone(b)), null);
    }
  });

  await T.check('talkBaseSession 回 null：席未完成、紀錄不齊或缺一筆、與計畫不符、空問題、aiSynthesis 關、席內有 aiMethodIds 不支援的方法', async () => {
    const [s, recs] = synPair();
    T.eq(GG.ai.talkBaseSession(null, recs), null, '沒有席');
    T.eq(GG.ai.talkBaseSession(Object.assign({}, s, { status: 'open' }), recs), null, '席未完成');
    T.eq(GG.ai.talkBaseSession(s, recs.slice(0, 1)), null, '紀錄少一筆');
    T.eq(GG.ai.talkBaseSession(s, [recs[0], null]), null, '紀錄缺一筆（null）');
    T.eq(GG.ai.talkBaseSession(s, null), null, '紀錄不是陣列');
    T.eq(GG.ai.talkBaseSession(s, recs.slice().reverse()), null, '順序與計畫不符');
    T.eq(GG.ai.talkBaseSession(Object.assign({}, s, { question: '  ' }), recs), null, '空問題');
    await withFlag('aiSynthesis', false, () => T.eq(GG.ai.talkBaseSession(s, recs), null, 'aiSynthesis 關'));
    const [s4, r4] = synFour();
    await withFlag('aiNewMethods', false, () => {
      T.eq(GG.ai.talkBaseSession(s4, r4), null, 'aiNewMethods 關時含擲筊與籤的席');
      T.deepEq(GG.ai.talkBaseSession(s, recs), GG.ai.buildSynthesisRequest(s, recs), 'aiNewMethods 關時六爻＋梅花仍可');
    });
  });

  await T.check('buildTalkSessionRequest：base 是合參請求本身；turns 截斷與 reading 規則同單筆；組不出來丟錯', () => {
    const [s, recs] = synPair();
    const a = GG.ai.buildTalkSessionRequest(s, recs, talkTurns(3));
    T.deepEq(Object.keys(a), ['mode', 'base', 'turns']);
    T.eq(a.mode, 'talk'); T.deepEq(a.base, GG.ai.buildSynthesisRequest(s, recs)); T.deepEq(a.turns, talkTurns(3));
    T.eq(GG.ai.buildTalkSessionRequest(s, recs, talkTurns(1), '合參全文').reading, '合參全文');
    T.eq(GG.ai.buildTalkSessionRequest(s, recs, talkTurns(1), '讀'.repeat(9000)).reading.length, 8000);
    T.ok(!('reading' in GG.ai.buildTalkSessionRequest(s, recs, talkTurns(1), '  ')));
    let threw = false;
    try { GG.ai.buildTalkSessionRequest(Object.assign({}, s, { status: 'open' }), recs, talkTurns(1)); } catch (e) { threw = true; }
    T.ok(threw, '席未完成時丟錯');
  });

  await T.check('talkSession：送出 {mode:talk, base:合參請求, turns, reading?}；開關沒開、席未完成、turns 不合格都不送', async () => {
    const [s, recs] = synPair();
    const bodies = [];
    const f = (url, init) => { bodies.push(JSON.parse(init.body)); return resp(200, { reply: '回覆', model: 'm', promptVersion: 'p' }); };
    await withFlag('aiTalk', false, async () => {
      const off = await GG.ai.talkSession(s, recs, talkTurns(1), '', f, { storage: memStorage() });
      T.deepEq(Object.keys(off), ['ok', 'error']); T.eq(off.ok, false);
      T.eq(bodies.length, 0, '開關沒開不送');
    });
    await withFlag('aiTalk', true, async () => {
      T.eq((await GG.ai.talkSession(Object.assign({}, s, { status: 'open' }), recs, talkTurns(1), '', f)).ok, false, '席未完成');
      T.eq((await GG.ai.talkSession(s, recs, talkTurns(2), '', f)).ok, false, 'turns 偶數則');
      T.eq(bodies.length, 0, '都沒有送出');
      const res = await GG.ai.talkSession(s, recs, talkTurns(3), '這一席的合參', f);
      T.deepEq(res, { ok: true, reply: '回覆', model: 'm', promptVersion: 'p' });
      T.deepEq(bodies[0], clone({ mode: 'talk', base: GG.ai.buildSynthesisRequest(s, recs), turns: talkTurns(3), reading: '這一席的合參' }), '請求形狀');
      T.eq(bodies[0].base.mode, 'synthesis', 'base 是合參請求');
      T.deepEq(await GG.ai.talkSession(s, recs, talkTurns(1), '', () => resp(429, {})), { ok: false, error: GG.TALK_TEXT.errors.quota });
    });
  });
});
