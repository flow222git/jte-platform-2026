// 首頁 index.html 的發版檢查：本機 script 與樣式表都要帶同一個 ?v= 版本號，避免瀏覽器快取到新舊混搭的檔案。
T.suite('page', async () => {
  await T.check('index.html 本機 script 與樣式表都帶同一個 ?v= 版本號', async () => {
    const html = await (await fetch('../index.html', { cache: 'no-store' })).text();
    const refs = [];
    html.replace(/<script[^>]*\ssrc="([^"]+)"/g, (m, u) => { refs.push(u); return m; });
    html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"|<link[^>]*href="([^"]+)"[^>]*rel="stylesheet"/g, (m, a, b) => { refs.push(a || b); return m; });
    const local = refs.filter(u => !/^(https?:)?\/\//.test(u));
    T.ok(local.length >= 10, '找到的本機檔案太少：' + local.length);
    T.ok(local.some(u => /^core\/najia\.js\?/.test(u)) && local.some(u => /^core\/calendar\.js\?/.test(u)), '缺 najia.js 或 calendar.js');
    const vs = local.map(u => { const m = u.match(/\?v=([\w.-]+)$/); return m ? m[1] : null; });
    local.forEach((u, i) => T.ok(vs[i], '沒有 ?v= 版本號：' + u));
    T.eq(new Set(vs).size, 1, '版本號不一致 ' + JSON.stringify(vs));
  });
});
