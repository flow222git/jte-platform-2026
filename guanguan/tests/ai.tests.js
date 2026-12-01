T.suite('ai', async () => {
  const COIN = { 6: [2, 2, 2], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
  const mkReading = (lines, question) => GG.reading.create({
    question: question || '我該不該在年底前接下這個合作？', askedAt: '2026-12-01T00:00:00.000Z', castAt: '2026-12-01T00:00:00.000Z',
    timezone: 'Asia/Taipei', castMethod: 'crypto', coins: lines.map(v => COIN[v].slice()), id: 'gg-test'
  });
  // 照 Worker 端的檢查逐條驗，回傳第一個不合的理由（合格回傳 null）。
  function violation(p) {
    const str = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max;
    const hex = h => h && Number.isInteger(h.number) && h.number >= 1 && h.number <= 64 && str(h.name, 1, 20) && str(h.fullName, 1, 20);
    if (!str(p.question, 1, 300) || !p.question.trim()) return 'question';
    const c = p.cast;
    if (!c || !hex(c.primary)) return 'primary';
    if (!Array.isArray(c.movingLines) || c.movingLines.some(n => !Number.isInteger(n) || n < 1 || n > 6)) return 'movingLines';
    if (new Set(c.movingLines).size !== c.movingLines.length) return 'movingLines 重複';
    if ((c.changed === null) !== (c.movingLines.length === 0)) return 'changed';
    if (c.changed !== null && !hex(c.changed)) return 'changed 格式';
    if (!/^ZX-[0-6]$/.test(c.ruleId) || +c.ruleId.slice(3) !== c.movingLines.length) return 'ruleId';
    if (!str(c.ruleText, 1, 200)) return 'ruleText';
    if (!Array.isArray(p.readings) || p.readings.length < 1 || p.readings.length > 2) return 'readings 數量';
    if (p.readings.filter(x => x.primary === true).length > 1) return '多個 primary';
    for (const x of p.readings) {
      if (!str(x.hexName, 1, 20) || !str(x.label, 1, 20)) return 'hexName/label';
      if (!(x.role === '貞' || x.role === '悔' || x.role === null)) return 'role';
      if (typeof x.primary !== 'boolean') return 'primary 型別';
      if (!str(x.original, 1, 200)) return 'original';
      if (!str(x.literal, 0, 400)) return 'literal';
      if (['verified', 'disputed', 'pending'].indexOf(x.textStatus) < 0) return 'textStatus';
    }
    if (!Array.isArray(p.riskFlags) || p.riskFlags.length > 20 || p.riskFlags.some(f => !str(f, 1, 10))) return 'riskFlags';
    return null;
  }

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
    try { return fn(); } finally { GG.CONFIG.aiSendNajia = prev; }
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
});
