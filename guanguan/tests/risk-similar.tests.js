T.suite('risk', async () => {
  await T.check('比中高風險字詞', () => T.deepEq(GG.risk.flags('媽媽的手術該不該做'), ['手術']));
  await T.check('健康類問句必須比中', () => T.deepEq(GG.risk.flags('我想問問我爸爸的健康'), ['健康']));
  await T.check('身體、住院、症狀也比中', () => T.deepEq(GG.risk.flags('他身體不好住院了，症狀一直沒退'), ['身體', '住院', '症狀']));
  await T.check('沒比中回傳空陣列', () => T.deepEq(GG.risk.flags('我該不該換工作'), []));
  await T.check('多個字詞去重、依字表順序', () => {
    T.deepEq(GG.risk.flags('借錢買股票，股票會漲嗎', ['股票', '借錢']), ['股票', '借錢']);
  });
  await T.check('法律與財務字詞比中', () => {
    T.deepEq(GG.risk.flags('這份合約該不該簽'), ['合約']);
    T.deepEq(GG.risk.flags('要不要買房'), ['買房']);
    T.deepEq(GG.risk.flags('離婚後遺產怎麼繼承'), ['離婚', '遺產', '繼承']);
    ['契約', '簽約', '房貸', '賣房', '保險', '理財', '虧損', '破產', '欠款', '詐騙'].forEach(k =>
      T.ok(GG.CONFIG.riskKeywords.indexOf(k) >= 0, '字表應含 ' + k));
  });
  await T.check('一般問題不比中', () => T.deepEq(GG.risk.flags('我想換工作'), []));
  await T.check('空問題不出錯', () => T.deepEq(GG.risk.flags(''), []));
});
T.suite('similar', async () => {
  const now = '2026-12-01T12:00:00.000Z';
  const rec = (q, h) => ({ id: q + h, question: q, castAt: new Date(Date.parse(now) - h * 3600000).toISOString() });
  await T.check('normalize 去空白與標點', () => T.eq(GG.similar.normalize('我 該不該，換工作？'), '我該不該換工作'));
  await T.check('相同問題分數 1', () => T.eq(GG.similar.score('我該不該換工作', '我該不該換工作？'), 1));
  await T.check('不同問題分數低', () => T.ok(GG.similar.score('我該不該換工作', '今天晚餐吃什麼') < 0.2));
  await T.check('空字串分數 0', () => T.eq(GG.similar.score('', '我'), 0));
  await T.check('24 小時內相似 → 提醒', () => {
    const hit = GG.similar.findRecent('我該不該換工作', [rec('我該不該換工作？', 23)], now);
    T.ok(hit && hit.score === 1, JSON.stringify(hit));
  });
  await T.check('超過 24 小時不提醒', () => T.eq(GG.similar.findRecent('我該不該換工作', [rec('我該不該換工作', 25)], now), null));
  await T.check('未來時間的紀錄不算', () => T.eq(GG.similar.findRecent('我該不該換工作', [rec('我該不該換工作', -1)], now), null));
  await T.check('不相似不提醒', () => T.eq(GG.similar.findRecent('我該不該換工作', [rec('今天晚餐吃什麼', 1)], now), null));
  await T.check('取最相似的一筆', () => {
    const hit = GG.similar.findRecent('我該不該換工作', [rec('我該不該換工作嗎', 2), rec('我該不該換工作', 3)], now);
    T.eq(hit.reading.question, '我該不該換工作');
  });
});
