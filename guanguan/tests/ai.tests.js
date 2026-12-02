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

  // ══ 3a 新模式（suggest／synthesis）══
  // 以下 ggValidateSuggest／ggValidateSynthesis 是 Task 9 要「逐字貼進 ven-i/worker.js」的標準版本。
  // 依賴（Worker 內已有同名函式，上方為其逐字副本）：ggIsStr、ggValidHex、ggValidate（單卦請求驗證）、ggValidateNajia。
  // ── 標準版開始（Task 9 逐字複製）──
  // /guanguan 新模式的請求驗證。回傳錯誤字串，合法時回傳 null。未知欄位一律拒收。
  // 契約：
  //   suggest   請求 { mode:'suggest', question, methods:[{ id, name, goodFor:[string] }] }
  //             回應 { items:[{ id, reason }], model }
  //   synthesis 請求 { mode:'synthesis', question, riskFlags:[string], methods:[{ id, castAt, facts }] }（1–4 種、id 不重複）
  //             facts 依 id：liuyao＝{ method, cast, readings, najia? }；meihua＝見 ggValidateMeihuaFacts
  //             回應 { reading, model }
  function ggValidateSuggest(p) {
    const METHOD_IDS = ['liuyao', 'meihua'];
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
    const METHOD_IDS = ['liuyao', 'meihua'];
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
      const bad = m.id === 'liuyao' ? ggValidateLiuyaoFacts(m.facts) : ggValidateMeihuaFacts(m.facts);
      if (bad) return bad;
    }
    return null;
  }
  // ── 標準版結束 ──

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
  await T.check('buildSuggestRequest：mode、問題截斷、方法清單取自註冊表，通過驗證', () => {
    const p = JSON.parse(JSON.stringify(GG.ai.buildSuggestRequest('  ' + 'a'.repeat(298) + '\u{2000B}尾尾  ')));
    T.eq(p.mode, 'suggest'); T.ok(p.question.length <= 300);
    T.deepEq(Object.keys(p).sort(), ['methods', 'mode', 'question']);
    T.deepEq(p.methods.map(m => m.id), ['liuyao', 'meihua']);
    T.deepEq(p.methods[0], { id: 'liuyao', name: '六爻', goodFor: GG.METHODS[0].goodFor });
    T.eq(ggValidateSuggest(p), null);
    T.eq(ggValidateSuggest(JSON.parse(JSON.stringify(GG.ai.buildSuggestRequest('要不要換工作？')))), null);
  });
  await T.check('aiNewMethods 為 false：建議請求只有六爻與梅花易數，通過 canonical 驗證；suggest 濾掉新方法', async () => {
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
  });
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
    await withFlag('aiSynthesis', true, async () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
      let sent = null;
      const res = await GG.ai.synthesize(s, [a, b], (url, init) => { sent = { url, init }; return resp(200, { reading: '【定錨】\n內容', model: 'claude-x' }); });
      T.deepEq(res, { ok: true, text: '【定錨】\n內容', model: 'claude-x' });
      T.eq(sent.url, GG.CONFIG.aiEndpoint); T.eq(ggValidateSynthesis(JSON.parse(sent.init.body)), null);
      T.eq((await GG.ai.synthesize(s, [a, b], () => resp(400, {}))).error, '資料格式不符');
      T.eq((await GG.ai.synthesize(s, [a, b], () => resp(200, {}))).error, '服務沒有回傳解讀內容');
      T.eq((await GG.ai.synthesize(s, [a, b], () => resp(403, {}))).error, '來源不被允許');
    });
  });
  await T.check('synthesize：najia 被 400 擋下時拿掉 najia 重送一次，結果帶 chartDropped', async () => {
    await withFlag('aiSynthesis', true, async () => {
      const a = liuyaoRec([9, 7, 7, 7, 7, 7]), b = mkMeihua({ method: 'numbers', numbers: [2, 3] });
      const s = mkSession([{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }]);
      await withNajiaFlag(true, async () => {
        const bodies = [];
        const res = await GG.ai.synthesize(s, [a, b], (url, init) => {
          const p = JSON.parse(init.body); bodies.push(p);
          return 'najia' in p.methods[0].facts ? resp(400, {}) : resp(200, { reading: '無排盤解讀', model: 'm' });
        });
        T.eq(bodies.length, 2); T.ok('najia' in bodies[0].methods[0].facts); T.ok(!('najia' in bodies[1].methods[0].facts));
        T.eq(ggValidateSynthesis(bodies[1]), null);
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
    });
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
});
