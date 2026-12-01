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
