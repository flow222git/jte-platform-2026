// 首頁 index.html 的發版檢查：本機 script 與樣式表都要帶同一個 ?v= 版本號，避免瀏覽器快取到新舊混搭的檔案。
T.suite('page', async () => {
  const VERSION = '3a1';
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
});
