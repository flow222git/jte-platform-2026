// 首頁 index.html 的發版檢查：本機 script 與樣式表都要帶同一個 ?v= 版本號，避免瀏覽器快取到新舊混搭的檔案。
// 注意：這個測試檔用的是真實同源 localStorage（會建立並清掉測試資料），請在乾淨的瀏覽器設定檔（無個人資料）下執行。
T.suite('page', async () => {
  const VERSION = '3a2';
  const localRefs = async () => {
    const html = await (await fetch('../index.html', { cache: 'no-store' })).text();
    const refs = [];
    html.replace(/<script[^>]*\ssrc="([^"]+)"/g, (m, u) => { refs.push(u); return m; });
    html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"|<link[^>]*href="([^"]+)"[^>]*rel="stylesheet"/g, (m, a, b) => { refs.push(a || b); return m; });
    return refs.filter(u => !/^(https?:)?\/\//.test(u));
  };
  await T.check('index.html 本機 script 與樣式表都帶同一個 ?v= 版本號', async () => {
    const local = await localRefs();
    T.ok(local.length >= 10, '找到的本機檔案太少：' + local.length);
    T.ok(local.some(u => /^core\/najia\.js\?/.test(u)) && local.some(u => /^core\/calendar\.js\?/.test(u)), '缺 najia.js 或 calendar.js');
    const vs = local.map(u => { const m = u.match(/\?v=([\w.-]+)$/); return m ? m[1] : null; });
    local.forEach((u, i) => T.ok(vs[i], '沒有 ?v= 版本號：' + u));
    T.eq(new Set(vs).size, 1, '版本號不一致 ' + JSON.stringify(vs));
    T.eq(vs[0], VERSION, '發版號應為 ' + VERSION);
  });
  await T.check('index.html 載入 3a 新檔案，且依相依順序', async () => {
    const files = (await localRefs()).map(u => u.replace(/\?.*$/, '')).filter(u => /\.js$/.test(u));
    const need = ['data/lunar.js', 'data/meihua-tables.js', 'data/methods.js', 'core/yarrow.js', 'core/meihua.js',
      'core/methods.js', 'core/session.js', 'core/session-store.js'];
    need.forEach(f => T.ok(files.includes(f), '沒有載入 ' + f));
    const before = (a, b) => T.ok(files.indexOf(a) >= 0 && files.indexOf(a) < files.indexOf(b), a + ' 要在 ' + b + ' 之前');
    before('data/lunar.js', 'core/calendar.js');
    before('data/meihua-tables.js', 'core/meihua.js');
    before('core/hexagram.js', 'core/meihua.js');
    before('data/methods.js', 'core/methods.js');
    before('core/store.js', 'core/session-store.js');
    before('core/session.js', 'core/session-store.js');
    before('core/methods.js', 'app.js');
    before('core/yarrow.js', 'app.js');
    T.eq(files[files.length - 1], 'app.js', 'app.js 要最後載入');
    T.eq(new Set(files).size, files.length, '有重複載入的檔案');
  });

  // 以下用 iframe 實際開首頁（同源、測試專用的瀏覽器設定檔）。測試自己建立的席與紀錄一律在 finally 刪除。
  const openApp = () => new Promise((resolve, reject) => {
    const f = document.createElement('iframe');
    f.style.cssText = 'width:375px;height:700px;position:absolute;left:-9999px';
    const timer = setTimeout(() => reject(new Error('首頁載入逾時')), 15000);
    f.onload = () => {
      const t0 = Date.now();
      (function wait() {
        const w = f.contentWindow;
        if (w.document.querySelector('#app .step')) { clearTimeout(timer); resolve(f); return; }
        if (Date.now() - t0 > 10000) { clearTimeout(timer); reject(new Error('首頁沒有畫出內容')); return; }
        setTimeout(wait, 50);
      })();
    };
    f.src = '../index.html?t=' + Date.now();
    document.body.appendChild(f);
  });
  const q = (f, sel) => f.contentWindow.document.querySelector(sel);
  await T.check('首頁有「單一卜卦」與「多法合參」兩個入口', async () => {
    const f = await openApp();
    try {
      T.ok(q(f, '#enter') && /單一卜卦/.test(q(f, '#enter').textContent), '沒有單一卜卦入口');
      T.ok(q(f, '#enter-multi') && /多法合參/.test(q(f, '#enter-multi').textContent), '沒有多法合參入口');
    } finally { f.remove(); }
  });
  await T.check('多法合參問題頁：列出方法；設定檔 aiSuggest 已開；關閉時不顯示「請 AI 建議」', async () => {
    const f = await openApp();
    try {
      const W = f.contentWindow;
      T.eq(W.GG.CONFIG.aiSuggest, true, '設定檔的 aiSuggest 應為 true（Worker 已上線）');
      W.GG.CONFIG.aiSuggest = false; // 只改 iframe 內的記憶體，檢查關閉時的畫面
      q(f, '#enter-multi').click();
      const rows = W.document.querySelectorAll('.hs-method');
      T.eq(rows.length, W.GG.METHODS.filter(m => m.status === 'live').length, '方法清單筆數');
      T.ok(!q(f, '#ai-suggest'), 'aiSuggest 為 false 卻出現建議按鈕');
      W.GG.CONFIG.aiSuggest = true; // 只改 iframe 內的記憶體，不送任何請求
      q(f, '#logo').click();
      q(f, '#enter-multi').click();
      T.ok(q(f, '#ai-suggest'), 'aiSuggest 為 true 時應出現建議按鈕');
    } finally { f.remove(); }
  });
  await T.check('合參總結頁：設定檔 aiSynthesis 已開；關閉時不顯示 AI 合參按鈕；未完成的席出現在首頁', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const rs = GG.store.create(), ss = GG.sessionStore.create();
    const ids = { r: null, done: null, open: null };
    try {
      const done = GG.session.create({ question: '測試：合參頁面', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'meihua', castOption: 'numbers' }] });
      const open = GG.session.create({ question: '測試：未完成的席', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'meihua', castOption: 'time' }] });
      ids.done = done.id; ids.open = open.id;
      const r = GG.reading.createMeihua({ question: done.question, castAt: '2024-06-01T04:00:00Z', timezone: 'Asia/Taipei',
        meihuaInput: { method: 'numbers', numbers: [12, 34] }, sessionId: done.id });
      ids.r = r.id;
      T.ok(rs.add(r).ok && ss.add(done).ok && ss.add(open).ok, '測試資料沒有存入');
      T.ok(ss.attachReading(done.id, r.id, 'meihua').ok, 'attachReading 失敗');
      T.eq(GG.CONFIG.aiSynthesis, true, '設定檔的 aiSynthesis 應為 true（Worker 已上線）');
      GG.CONFIG.aiSynthesis = false; // 只改 iframe 內的記憶體，檢查關閉時的畫面
      q(f, '#logo').click();
      T.ok(q(f, '[data-resume="' + open.id + '"]'), '首頁沒有未完成的席');
      T.ok(!q(f, '[data-resume="' + done.id + '"]'), '已完成的席不該出現在未完成清單');
      q(f, '#hist').click();
      T.ok(q(f, '[data-sid="' + done.id + '"]'), '紀錄頁沒有列出席');
      T.ok(!q(f, '.row[data-id="' + r.id + '"]'), '席內的問事不該在紀錄頁另列一行');
      q(f, '[data-sid="' + done.id + '"]').click();
      T.ok(q(f, '.hs-card'), '總結頁沒有方法卡');
      T.ok(!q(f, '#syn-go'), 'aiSynthesis 為 false 卻出現 AI 合參按鈕');
      GG.CONFIG.aiSynthesis = true; // 只改 iframe 內的記憶體，不送任何請求
      q(f, '#hist').click();
      q(f, '[data-sid="' + done.id + '"]').click();
      T.ok(q(f, '#syn-go'), 'aiSynthesis 為 true 時應出現 AI 合參按鈕');
    } finally {
      if (ids.r) rs.remove(ids.r);
      if (ids.done) ss.remove(ids.done);
      if (ids.open) ss.remove(ids.open);
      f.remove();
    }
  });
});
