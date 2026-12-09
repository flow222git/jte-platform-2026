// 首頁 index.html 的發版檢查：本機 script 與樣式表都要帶同一個 ?v= 版本號，避免瀏覽器快取到新舊混搭的檔案。
// 注意：這個測試檔用的是真實同源 localStorage（會建立並清掉測試資料），請在乾淨的瀏覽器設定檔（無個人資料）下執行。
T.suite('page', async () => {
  const VERSION = '3e10';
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
  const openApp = qs => new Promise((resolve, reject) => {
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
    f.src = '../index.html?' + (qs ? qs + '&' : '') + 't=' + Date.now();
    document.body.appendChild(f);
  });
  const q = (f, sel) => f.contentWindow.document.querySelector(sel);
  const html = f => f.contentWindow.document.documentElement.outerHTML;
  const text = f => f.contentWindow.document.body.textContent;
  const noHScroll = (f, where) => {
    const d = f.contentWindow.document.documentElement;
    T.ok(d.scrollWidth <= d.clientWidth, where + ' 在 375px 寬度出現水平捲動：' + d.scrollWidth + ' > ' + d.clientWidth);
  };
  // 判讀頁兩區（2026-12-02）：先「白話解讀」再「警語與原文」；AI 區在白話區；框架說明在原文區；技術細節預設收起。
  const zones = (f, GG, where) => {
    const Z = GG.ZONE_TEXT, p = q(f, '#zone-plain'), o = q(f, '#zone-orig');
    T.ok(p && o, where + ' 缺兩區');
    if (!p || !o) return;
    T.eq(p.querySelector('.zone-h').textContent, Z.plain, where + ' 白話區名');
    T.eq(o.querySelector('.zone-h').textContent, Z.orig, where + ' 原文區名');
    T.ok(p.compareDocumentPosition(o) & 4, where + ' 白話區要在原文區前面');
    if (q(f, '#ai')) T.ok(p.contains(q(f, '#ai')), where + ' AI 區要在白話區');
    T.ok(o.contains(q(f, '.frame-note')), where + ' 框架說明要在原文區');
    const t = q(f, '#zone-tech');
    T.ok(t && o.contains(t) && !t.open && t.querySelector('summary').textContent === Z.tech, where + ' 技術細節在原文區且預設收起');
  };
  // 圖說區塊（2026-12-03）：在白話區、重點之後、AI 之前；SVG 卦畫＋圖例清單與 diagramOf 一致；不用 inline style。
  const diagram = (f, GG, rec, keySel, where) => {
    const d = q(f, '#diagram'), k = q(f, keySel), ai = q(f, '#ai');
    T.ok(d, where + ' 缺圖說');
    if (!d) return;
    T.ok(q(f, '#zone-plain').contains(d), where + ' 圖說要在白話區');
    T.ok(k && (k.compareDocumentPosition(d) & 4), where + ' 圖說要在 ' + keySel + ' 之後');
    T.ok(ai && (d.compareDocumentPosition(ai) & 4), where + ' 圖說要在 AI 區之前');
    T.eq(d.querySelector('.diagram-h').textContent, GG.DIAGRAM_TEXT.title, where + ' 圖說標題');
    const svg = d.querySelector('svg.diagram-fig');
    T.ok(svg && svg.getAttribute('role') === 'img' && (svg.getAttribute('aria-label') || '').trim().length > 0, where + ' SVG 要有 role=img 與 aria-label');
    T.ok(svg && svg.querySelectorAll('rect').length > 0, where + ' SVG 沒畫出爻');
    const g = GG.share.diagramOf(rec), lis = [...d.querySelectorAll('ol.diagram-legend li')];
    T.eq(lis.length, g.legend.length, where + ' 圖例條數');
    g.legend.forEach((it, i) => T.ok(lis[i] && lis[i].textContent.indexOf(it.head) >= 0 && lis[i].textContent.indexOf(it.text) >= 0, where + ' 圖例第 ' + (i + 1) + ' 條'));
    T.eq(d.querySelectorAll('[style]').length + (d.hasAttribute('style') ? 1 : 0), 0, where + ' 圖說不用 inline style');
    noHScroll(f, where + '（圖說）');
  };
  // 裝飾圖案：檔名對、帶發版號、alt 空、aria-hidden、有 width／height，且不用 inline style。
  const icons = (f, names, where) => {
    const imgs = [...f.contentWindow.document.querySelectorAll('#app img')];
    names.forEach(n => {
      const img = imgs.find(x => x.getAttribute('src') === 'assets/icons/' + n + '.svg?v=' + VERSION);
      T.ok(img, where + ' 缺圖案 ' + n + '：' + imgs.map(x => x.getAttribute('src')).join('|'));
      if (!img) return;
      T.eq(img.getAttribute('alt'), '', n + ' 的 alt 要是空字串');
      T.eq(img.getAttribute('aria-hidden'), 'true', n + ' 要 aria-hidden');
      T.ok(+img.getAttribute('width') > 0 && +img.getAttribute('height') > 0, n + ' 要有 width／height');
      T.ok(!img.getAttribute('style'), n + ' 不用 inline style');
      T.eq(img.getAttribute('loading'), 'lazy', n + ' loading');
    });
  };
  await T.check('首頁只有一個「開始問事」入口（說明列出四種方法），「我的問事紀錄」照舊；首頁圖案 alt 空', async () => {
    const f = await openApp();
    try {
      const W = f.contentWindow, E = W.GG.ENTRY_TEXT;
      T.eq(W.document.querySelectorAll('#app .entry').length, 2, '首頁入口數（開始問事、線上解籤）');
      T.ok(q(f, '#enter-jieqian') && q(f, '#enter-jieqian .entry-title').textContent === E.jieqian.title, '線上解籤入口標題取 ENTRY_TEXT.jieqian');
      T.ok(q(f, '#enter') && q(f, '#enter .entry-title').textContent === E.title, '入口標題要取 ENTRY_TEXT.title');
      T.eq(E.title, '開始問事');
      T.eq(q(f, '#enter .entry-sub').textContent, E.sub);
      ['六爻', '梅花易數', '擲筊', '六十甲子籤'].forEach(k => T.ok(q(f, '#enter .entry-desc').textContent.indexOf(k) >= 0, '入口說明缺 ' + k));
      T.ok(!q(f, '#enter-multi') && !E.single && !E.multi, '舊的單一／多法入口與文案應移除');
      T.ok(!/單一卜卦|多法合參/.test(q(f, '#app').textContent), '首頁不該再出現兩種入口的名稱');
      T.ok(q(f, '#hist'), '要有「我的問事紀錄」');
      icons(f, ['mountain-path', 'qian-coins', 'journal'], '首頁');
      T.ok(q(f, '#enter-jieqian img[src="assets/icons/phone-scan.svg?v=' + VERSION + '"]'), '線上解籤入口要有 phone-scan 圖');
      // 2026-12-07 改版：首頁也顯示品牌列（暫用標誌＋觀觀），不再放置中的大標誌。
      const brand = W.document.querySelector('.brand');
      T.ok(W.getComputedStyle(brand).display !== 'none', '首頁也看得到品牌列');
      const mark = q(f, '.brand .brand-mark');
      T.ok(mark, '品牌列缺暫用標誌 .brand-mark');
      if (mark) {
        T.eq(mark.getAttribute('src'), 'assets/icons/mark.svg?v=' + VERSION, '標誌 src 要帶 ?v= 發版號');
        T.eq(mark.getAttribute('alt'), '', '標誌 alt 要是空字串');
        T.eq(mark.getAttribute('aria-hidden'), 'true', '標誌要 aria-hidden');
        T.ok(W.document.getElementById('logo').contains(mark), '標誌在首頁按鈕裡');
      }
      T.eq(W.document.getElementById('logo').getAttribute('aria-label'), '觀觀首頁', '首頁按鈕 aria-label 不變');
      T.ok(!q(f, '#app .ic-logo'), '首頁不該再有置中大標誌 .ic-logo');
      const motto = q(f, '#app .intro-motto'), mtn = q(f, '#app .ic-mountain'), blk = q(f, '#app .intro-block');
      T.ok(motto && mtn && blk, '首頁缺標語、山徑或說明');
      if (motto) {
        // 標語依全形逗號切段（每段 inline-block），窄螢幕在逗號後換行；文字仍是資料檔原文。
        T.eq(motto.textContent, E.motto, '標語文字要等於 ENTRY_TEXT.motto');
        T.eq(motto.querySelectorAll('.motto-seg').length, E.motto.split('，').filter(s => s).length, '標語依「，」切段，每段一個 .motto-seg');
      }
      const icoLinks = Array.from(W.document.querySelectorAll('link[rel*="icon"]'));
      T.eq(icoLinks.length, 2, 'index.html 要有兩個 favicon link');
      icoLinks.forEach(l => T.ok((l.getAttribute('href') || '').endsWith('?v=' + VERSION), 'favicon href 要以 ?v=' + VERSION + ' 結尾：' + l.getAttribute('href')));
      if (motto && mtn && blk) {
        T.ok(motto.compareDocumentPosition(mtn) & 4, '山徑要在標語之後');
        T.ok(mtn.compareDocumentPosition(blk) & 4, '說明要在山徑之後');
        T.ok(blk.compareDocumentPosition(q(f, '#enter')) & 4, '入口要在說明之後');
        T.ok(q(f, '#enter').compareDocumentPosition(q(f, '#hist')) & 4, '紀錄連結要在入口之後');
        T.ok(mtn.getBoundingClientRect().bottom <= blk.getBoundingClientRect().top + 1, '山徑不和說明並排（在說明上方）');
      }
      q(f, '#enter').click();
      T.ok(W.getComputedStyle(brand).display !== 'none', '其他畫面要看得到品牌列');
      W.document.getElementById('logo').click();
      T.ok(W.getComputedStyle(brand).display !== 'none', '回首頁品牌列照樣顯示');
      const GGi = W.GG;
      GGi.METHODS.forEach(m => T.ok(GGi.ICONS[m.icon], '方法 ' + m.id + ' 的圖示鍵不在 GG.ICONS：' + m.icon));
      GGi.JIAOBEI.results.forEach(x => T.ok(GGi.ICONS[x.icon], '擲筊結果 ' + x.id + ' 的圖示鍵不在 GG.ICONS：' + x.icon));
      noHScroll(f, '首頁');
    } finally { f.remove(); }
  });
  await T.check('多法合參問題頁：列出方法；設定檔 aiSuggest 已開；關閉時不顯示「請 AI 建議」', async () => {
    const f = await openApp();
    try {
      const W = f.contentWindow;
      T.eq(W.GG.CONFIG.aiSuggest, true, '設定檔的 aiSuggest 應為 true（Worker 已上線）');
      W.GG.CONFIG.aiSuggest = false; // 只改 iframe 內的記憶體，檢查關閉時的畫面
      q(f, '#enter').click();
      const rows = W.document.querySelectorAll('.hs-method');
      T.eq(rows.length, W.GG.METHODS.filter(m => m.status === 'live').length, '方法清單筆數');
      T.ok(!q(f, '#ai-suggest'), 'aiSuggest 為 false 卻出現建議按鈕');
      W.GG.CONFIG.aiSuggest = true; // 只改 iframe 內的記憶體，不送任何請求
      q(f, '#logo').click();
      q(f, '#enter').click();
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
  // ───── 3b：擲筊、線上求籤、實體籤（單一卜卦）─────
  await T.check('index.html 載入 3b 新檔案（擲筊、籤詩、ui-qian），且依相依順序', async () => {
    const files = (await localRefs()).map(u => u.replace(/\?.*$/, '')).filter(u => /\.js$/.test(u));
    ['data/jiaobei.js', 'data/qian-60jiazi.js', 'core/jiaobei.js', 'core/qian.js', 'ui-qian.js'].forEach(f => T.ok(files.includes(f), '沒有載入 ' + f));
    const before = (a, b) => T.ok(files.indexOf(a) >= 0 && files.indexOf(a) < files.indexOf(b), a + ' 要在 ' + b + ' 之前');
    before('data/jiaobei.js', 'core/jiaobei.js');
    before('data/qian-60jiazi.js', 'core/qian.js');
    before('core/jiaobei.js', 'core/qian.js');
    before('core/qian.js', 'core/reading.js');
    before('ui-qian.js', 'app.js');
  });
  await T.check('index.html 載入關帝一百籤資料檔（3d）：在 qian-60jiazi.js 之後、core/qian.js 之前；頁內籤系清單有兩套', async () => {
    const files = (await localRefs()).map(u => u.replace(/\?.*$/, '')).filter(u => /\.js$/.test(u));
    const at = f => files.indexOf(f);
    T.ok(at('data/qian-guandi100.js') >= 0, '沒有載入 data/qian-guandi100.js');
    T.ok(at('data/qian-60jiazi.js') < at('data/qian-guandi100.js'), 'qian-guandi100.js 要在 qian-60jiazi.js 之後');
    T.ok(at('data/qian-guandi100.js') < at('core/qian.js'), 'qian-guandi100.js 要在 core/qian.js 之前');
    const f = await openApp();
    try {
      T.deepEq(f.contentWindow.GG.qian.traditions().map(t => t.id + ':' + t.count), ['60jiazi:60', 'guandi100:100']);
    } finally { f.remove(); }
  });
  await T.check('籤系顯示順序 QIAN_TEXT.traditionOrder：關帝一百籤在前；每個 id 都在 GG.qian.traditions() 裡；traditions() 本身仍是六十甲子籤、關帝一百籤', async () => {
    const f = await openApp();
    try {
      const GG = f.contentWindow.GG;
      const ids = GG.qian.traditions().map(t => t.id);
      T.deepEq(ids, ['60jiazi', 'guandi100'], 'traditions() 順序不變');
      const order = GG.QIAN_TEXT.traditionOrder;
      T.ok(Array.isArray(order) && order.length > 0, '要有 traditionOrder');
      T.deepEq(Array.from(order), ['guandi100', '60jiazi']);
      order.forEach(id => T.ok(ids.indexOf(id) >= 0, 'traditionOrder 有不存在的籤系：' + id));
      T.eq(new Set(order).size, order.length, 'traditionOrder 不可重複');
    } finally { f.remove(); }
  });

  const waitFor = (f, sel, ms = 5000) => new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function poll() {
      const x = q(f, sel);
      if (x) { resolve(x); return; }
      if (Date.now() - t0 > ms) { reject(new Error('等不到 ' + sel)); return; }
      setTimeout(poll, 30);
    })();
  });
  // 亂數注入：只改 iframe 內的 crypto.getRandomValues。長度 2（擲筊兩片）與長度 1（抽籤號）依序取用預設的位元組，
  // 其他長度（紀錄 id 等）照用真亂數。
  const rigRandom = (W, plan) => {
    const real = W.crypto.getRandomValues.bind(W.crypto);
    W.crypto.getRandomValues = a => {
      const list = plan[a.length];
      if (list && list.length) { a.set(list.shift()); return a; }
      return real(a);
    };
  };
  const idsOf = GG => GG.store.create().list().map(r => r.id);
  const newIds = (GG, before) => idsOf(GG).filter(id => before.indexOf(id) < 0);
  const cleanup = (GG, before) => newIds(GG, before).forEach(id => GG.store.create().remove(id));
  const pick = (f, name, value) => {
    const x = q(f, `input[name="${name}"][value="${value}"]`);
    if (!x) throw new Error('找不到選項 ' + name + '=' + value);
    x.checked = true;
    x.dispatchEvent(new f.contentWindow.Event('change', { bubbles: true }));
  };
  const setVal = (f, sel, v) => {
    const x = q(f, sel);
    if (!x) throw new Error('找不到欄位 ' + sel);
    x.value = v;
    x.dispatchEvent(new f.contentWindow.Event('input', { bubbles: true }));
    x.dispatchEvent(new f.contentWindow.Event('change', { bubbles: true }));
  };
  // 問事頁：只勾 ids 這幾種方法（其餘取消），並觸發 change 讓畫面同步。
  const check = (f, ids) => {
    f.contentWindow.document.querySelectorAll('.hs-method').forEach(li => {
      const c = li.querySelector('input[type="checkbox"]');
      const want = ids.indexOf(li.dataset.m) >= 0;
      if (c.checked !== want) { c.checked = want; c.dispatchEvent(new f.contentWindow.Event('change', { bubbles: true })); }
    });
  };
  // 在問事頁填問題、只勾一種方法並選起卦方式，按下一步；遇到「已經問過」提示就按「仍要起卦」。
  // trad：求籤時明確點選問事頁的籤系（預選已改為關帝一百籤，假設六十甲子籤的測試要自己點）。
  const ask = (f, question, pm, optVal, trad) => {
    q(f, '#q').value = question;
    check(f, [pm]);
    if (optVal) pick(f, 'opt-' + pm, optVal);
    if (trad) pick(f, 'qtrad', trad);
    q(f, '#next').click();
    if (q(f, '#force')) q(f, '#force').click();
  };

  // ───── 首頁單一入口（2026-12-02）：勾一種走單卦，勾兩種以上開席 ─────
  const sidsOf = GG => GG.sessionStore.create().list().map(s => s.id);
  const newSids = (GG, before) => sidsOf(GG).filter(id => before.indexOf(id) < 0);
  const cleanupS = (GG, before) => newSids(GG, before).forEach(id => GG.sessionStore.create().remove(id));
  const until = (fn, ms = 8000) => new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function poll() {
      let v = null;
      try { v = fn(); } catch (e) { v = null; }
      if (v) { resolve(v); return; }
      if (Date.now() - t0 > ms) { reject(new Error('等候逾時')); return; }
      setTimeout(poll, 30);
    })();
  });
  const shown = (f, sel) => { const x = q(f, sel); return !!x && !x.closest('[hidden]'); };
  const appText = f => q(f, '#app').textContent + q(f, '#bar').textContent;

  // ───── 首頁主圖（觀觀 × 參參，2026-12-09）：先山徑，GG.ART.delayMs 後換成隨機一幅參參的圖，之後停住 ─────
  // 測試不真的等 5 秒：在 iframe 內把 GG.ART.delayMs 調短，再按品牌標誌回首頁，重新開始計時。
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const artFig = f => q(f, '#art');
  const isArt = f => !!(artFig(f) && artFig(f).classList.contains('is-art'));
  // opts：items 換掉清單（只在 iframe 內）、delay、fade、reduce（true／false 時改寫 iframe 的 matchMedia）。
  const homeArt = (f, opts = {}) => {
    const W = f.contentWindow, A = W.GG.ART;
    if (opts.items) A.items = opts.items;
    A.delayMs = opts.delay == null ? 40 : opts.delay;
    if (opts.fade != null) A.fadeMs = opts.fade;
    if (opts.reduce != null) {
      W.matchMedia = mq => ({ matches: !!opts.reduce && /prefers-reduced-motion:\s*reduce/.test(mq), media: mq,
        addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    }
    W.document.getElementById('logo').click();
  };
  const artSrcItem = (f, W) => {
    const src = (q(f, '#art-img') || {}).getAttribute ? q(f, '#art-img').getAttribute('src') : '';
    const m = (src || '').match(/^assets\/sansan\/([\w-]+\.svg)\?v=(.+)$/);
    return m ? { file: m[1], v: m[2], item: W.GG.ART.items.find(x => x.file === m[1]) } : null;
  };
  const visible = (W, el) => !!el && W.getComputedStyle(el).visibility === 'visible' && !el.closest('[hidden]');
  // 2026-12-09 定案：首頁不接參參，旗標 GG.CONFIG.homeArt 預設關。以下換圖測試在旗標開時跑：
  // 只改 iframe 內的設定，按品牌標誌回首頁重畫，測完還原。
  const withHomeArt = async (f, fn) => {
    const C = f.contentWindow.GG.CONFIG, prev = C.homeArt;
    C.homeArt = true;
    f.contentWindow.document.getElementById('logo').click();
    try { return await fn(); } finally { C.homeArt = prev; }
  };
  const sansanLoads = W => W.performance.getEntriesByType('resource').filter(e => /\/assets\/sansan\//.test(e.name)).map(e => e.name);
  await T.check('首頁主圖：旗標 homeArt 預設關——只有山徑圖，沒有參參的圖文與連結，過了 delayMs 也不換、不載參參的圖', async () => {
    T.eq(GG.CONFIG.homeArt, false, '設定檔 homeArt 預設關');
    const f = await openApp();
    try {
      const W = f.contentWindow;
      T.eq(W.GG.CONFIG.homeArt, false, 'iframe 內 homeArt 預設關');
      const check0 = where => {
        T.ok(!q(f, '#art') && !q(f, '#art-img') && !q(f, '#app figure'), where + '：首頁沒有 #art 圖框');
        T.ok(!q(f, '.art-cap') && !q(f, '#app [class^="art"], #app [class*=" art"]'), where + '：沒有參參的說明區');
        T.ok(![...W.document.querySelectorAll('#app a')].some(a => (a.getAttribute('href') || '').indexOf(W.GG.ART.siteUrl) === 0 || /sansan/.test(a.getAttribute('href') || '')), where + '：沒有連到參參的連結');
        T.ok(q(f, '#app').textContent.indexOf(W.GG.ART.text.credit) < 0, where + '：沒有「圖與文字來自參參」');
        const mtn = q(f, '#app .intro > img.ic-mountain');
        T.ok(mtn, where + '：山徑圖直接在 .intro 裡（與 #223 之前相同）');
        T.ok(mtn && mtn.nextElementSibling && mtn.nextElementSibling.classList.contains('intro-text'), where + '：山徑圖後面接開場文字');
        T.eq(sansanLoads(W).length, 0, where + '：沒有載入 assets/sansan/ 的檔：' + sansanLoads(W).join(', '));
      };
      check0('一開頁');
      W.GG.ART.delayMs = 40;
      W.document.getElementById('logo').click();
      check0('回首頁');
      await sleep(600);
      check0('過了 delayMs');
      T.ok(!q(f, '#app img[src*="assets/sansan/"]'), '畫面上沒有參參的圖');
      noHScroll(f, '首頁（旗標關）');
    } finally { f.remove(); }
  });
  await T.check('首頁主圖：index.html 載入 data/art.js；一開始是山徑圖，說明區已預留但看不見，沒有 aria-live', async () => {
    const files = (await localRefs()).map(u => u.replace(/\?.*$/, ''));
    T.ok(files.indexOf('data/art.js') >= 0 && files.indexOf('data/art.js') < files.indexOf('app.js'), 'data/art.js 要在 app.js 之前載入');
    T.ok(files.indexOf('data/art.js') > files.indexOf('data/config.js'), 'data/art.js 在 config.js 之後');
    const f = await openApp();
    try { await withHomeArt(f, async () => {
      const W = f.contentWindow, A = W.GG.ART, fig = artFig(f);
      T.ok(A && A.items.length === 70, 'iframe 內要有 GG.ART');
      T.ok(fig && fig.tagName === 'FIGURE', '首頁要有 figure#art');
      if (!fig) return;
      T.ok(!isArt(f), '一開始不是參參的圖');
      T.ok(fig.querySelector('.art-frame .ic-mountain'), '山徑圖在圖框裡');
      const img = q(f, '#art-img');
      T.ok(img && img.hidden && !img.getAttribute('src'), '參參的圖一開始隱藏、還沒有 src');
      const cap = fig.querySelector('figcaption.art-cap');
      T.ok(cap && W.getComputedStyle(cap).visibility === 'hidden', '說明區預留但看不見');
      T.ok(cap && cap.getBoundingClientRect().height > 20, '說明區在山徑階段就佔好高度');
      T.ok(!fig.querySelector('[aria-live]') && !fig.closest('[aria-live]'), '自動換圖不用 aria-live');
      const from = cap && cap.lastElementChild;
      T.ok(from && from.classList.contains('art-from'), '說明區最後一行是出處列');
      if (from) {
        T.eq(from.textContent, A.text.credit + '　' + A.text.creditLink, '出處列文字');
        const a = from.querySelector('a');
        T.ok(a && a.getAttribute('href') === A.siteUrl && a.getAttribute('target') === '_blank' && /\bnoopener\b/.test(a.getAttribute('rel') || ''),
          '連到參參公開網站、新分頁、rel=noopener');
      }
      T.ok(!fig.querySelector('[style]') && !fig.hasAttribute('style'), '主圖區不用 inline style');
      noHScroll(f, '首頁主圖（山徑）');
    }); } finally { f.remove(); }
  });
  await T.check('首頁主圖：delayMs 後換成清單裡的一幅（alt 取清單、淡入淡出）；之後停住；「開始問事」位置不變', async () => {
    const f = await openApp();
    try { await withHomeArt(f, async () => {
      const W = f.contentWindow;
      homeArt(f, { delay: 900, fade: 3000, reduce: false });
      T.ok(!isArt(f), '回首頁先是山徑');
      // 畫面進場有 .step 的上浮動畫（transform），等它跑完再量位置。
      await Promise.all(q(f, '#app .step').getAnimations().map(a => a.finished));
      T.ok(!isArt(f), '量位置時還是山徑');
      const top0 = q(f, '#enter').getBoundingClientRect().top, hist0 = q(f, '#hist').getBoundingClientRect().top;
      await until(() => isArt(f), 4000);
      const got = artSrcItem(f, W), img = q(f, '#art-img');
      T.ok(got && got.item, '換上的是清單裡的一幅：' + img.getAttribute('src'));
      T.eq(got && got.v, VERSION, '圖網址帶發版號');
      if (got && got.item) {
        T.eq(img.getAttribute('alt'), got.item.alt, 'alt 取清單');
        T.ok(+img.getAttribute('width') === got.item.w && +img.getAttribute('height') === got.item.h, 'img 帶清單的寬高');
        T.eq(q(f, '#art .art-title').textContent, got.item.title, '標題');
      }
      T.ok(!img.hidden, '參參的圖顯示');
      T.ok(artFig(f).classList.contains('art-fade'), '一般動態設定：換圖時加淡入淡出的 class');
      T.ok(visible(W, q(f, '#art .art-cap')), '說明區看得見');
      T.ok(Math.abs(q(f, '#enter').getBoundingClientRect().top - top0) < 0.5, '「開始問事」按鈕不可跳動');
      T.ok(Math.abs(q(f, '#hist').getBoundingClientRect().top - hist0) < 0.5, '紀錄連結不可跳動');
      const src = img.getAttribute('src');
      await sleep(700);
      T.eq(q(f, '#art-img').getAttribute('src'), src, '換過一次就停住');
      noHScroll(f, '首頁主圖（參參）');
    }); } finally { f.remove(); }
  });
  await T.check('首頁主圖：說明依 textKind 與 verified 顯示（主圖引文要查核過才顯示文字與出處）', async () => {
    const f = await openApp();
    try { await withHomeArt(f, async () => {
      const W = f.contentWindow, L = W.GG.ART.items.slice();
      const hq = L.find(x => x.kind === 'hero' && x.textKind === 'quote');
      const cases = [
        { it: Object.assign({}, hq, { verified: false }), text: false, why: '主圖引文未查核：只顯示標題' },
        { it: Object.assign({}, hq, { verified: true }), text: true, why: '主圖引文已查核：顯示文字與出處' },
        { it: L.find(x => x.textKind === 'theme'), text: true, why: '策展主題' },
        { it: L.find(x => x.textKind === 'none'), text: false, why: '沒有文字' },
        { it: L.find(x => x.kind === 'work' && x.textKind === 'paraphrase' && x.credit === '參參轉述'), text: true, why: '作品轉述（出處改寫為參參轉述）' },
        { it: L.find(x => x.kind === 'work' && x.textKind === 'paraphrase' && x.credit !== '參參轉述'), text: true, why: '作品轉述（參參原樣說明）' },
        { it: L.find(x => x.textKind === 'still'), text: true, why: '靜景' }
      ];
      for (const c of cases) {
        T.ok(c.it, c.why + '：清單裡找不到這一類');
        if (!c.it) continue;
        homeArt(f, { items: [c.it], delay: 20, reduce: true });
        await until(() => isArt(f), 4000);
        const cap = q(f, '#art .art-cap');
        T.eq(cap.querySelector('.art-title').textContent, c.it.title, c.why + '：標題');
        const t = cap.querySelector('.art-text'), cr = cap.querySelector('.art-credit');
        if (c.text) {
          T.ok(t && t.textContent === c.it.text, c.why + '：文字');
          T.ok(cr && cr.textContent === c.it.credit, c.why + '：出處');
        } else {
          T.ok(!t && !cr, c.why + '：不該有文字與出處');
          T.ok(!c.it.text || cap.textContent.indexOf(c.it.text) < 0, c.why + '：文字不該出現');
        }
        T.ok(cap.lastElementChild.classList.contains('art-from'), c.why + '：最後一行是出處列');
      }
    }); } finally { f.remove(); }
  });
  await T.check('首頁主圖：離開首頁就取消計時；回首頁重新從山徑開始；同一次開頁不重複上一幅', async () => {
    const f = await openApp();
    try { await withHomeArt(f, async () => {
      const W = f.contentWindow;
      homeArt(f, { delay: 150, reduce: true });
      const fig = artFig(f);
      q(f, '#enter').click();
      await sleep(500);
      T.ok(!fig.classList.contains('is-art'), '離開首頁後舊的圖框不該再換');
      T.ok(!q(f, '#art') && !q(f, '#art-img'), '問事頁沒有主圖');
      W.document.getElementById('logo').click();
      T.ok(!isArt(f), '回首頁重新從山徑開始');
      let prev = '';
      for (let i = 0; i < 4; i++) {
        if (i) homeArt(f, { delay: 20, reduce: true });
        await until(() => isArt(f), 4000);
        const got = artSrcItem(f, W);
        T.ok(got && got.item, '第 ' + (i + 1) + ' 次換上清單裡的一幅');
        T.ok(got && got.file !== prev, '第 ' + (i + 1) + ' 次不重複上一幅：' + (got && got.file));
        prev = got ? got.file : prev;
      }
    }); } finally { f.remove(); }
  });
  await T.check('首頁主圖：圖載入失敗就留在山徑圖，不顯示錯誤', async () => {
    const f = await openApp();
    try { await withHomeArt(f, async () => {
      const W = f.contentWindow, base = W.GG.ART.items.find(x => x.kind === 'hero');
      homeArt(f, { items: [Object.assign({}, base, { id: 'hero-99-missing', file: 'hero-99-missing.svg' })], delay: 20, reduce: true });
      await sleep(800);
      T.ok(!isArt(f), '載入失敗不換圖');
      T.ok(q(f, '#art-img').hidden, '參參的圖維持隱藏');
      T.eq(W.getComputedStyle(q(f, '#art .art-cap')).visibility, 'hidden', '說明區維持看不見');
      T.ok(!q(f, '#app .notice') && !/錯誤|失敗/.test(q(f, '#app').textContent.replace(q(f, '#art').textContent, '')), '不顯示錯誤訊息');
    }); } finally { f.remove(); }
  });
  await T.check('首頁主圖：減少動態時直接換，不加淡入淡出的 class、沒有動畫', async () => {
    const f = await openApp();
    try { await withHomeArt(f, async () => {
      const W = f.contentWindow;
      homeArt(f, { delay: 60, fade: 3000, reduce: true });
      const fig = artFig(f);
      let faded = false;
      const mo = new W.MutationObserver(() => { if (fig.classList.contains('art-fade')) faded = true; });
      mo.observe(fig, { attributes: true, attributeFilter: ['class'] });
      await until(() => isArt(f), 4000);
      await sleep(50);
      mo.disconnect();
      T.ok(!faded && !fig.classList.contains('art-fade'), '減少動態時不該加 art-fade');
      const anims = fig.getAnimations ? fig.getAnimations({ subtree: true }).filter(a => a.playState === 'running') : [];
      T.eq(anims.length, 0, '減少動態時不該有進行中的動畫');
      T.ok(visible(W, q(f, '#art .art-cap')), '說明區直接顯示');
    }); } finally { f.remove(); }
  });

  await T.check('問事頁（單一入口）：標題中性；勾一種時出現該方法的單卦選項且沒有「席」「合參」字樣；勾兩種說明開席；一種都沒勾有提示', async () => {
    const f = await openApp();
    try {
      const W = f.contentWindow, GG = W.GG, A = GG.ENTRY_TEXT.ask;
      q(f, '#enter').click();
      T.eq(q(f, '.q-eyebrow').textContent, A.eyebrow, '眉標');
      T.eq(A.eyebrow, '問事');
      T.ok(!/多法合參/.test(appText(f)), '標題不該再寫多法合參');
      ['liuyao', 'meihua', 'jiaobei', 'qian'].forEach(id => T.ok(q(f, `.hs-method[data-m="${id}"] input[type="checkbox"]`), '問事頁缺方法 ' + id));
      icons(f, ['gua-card', 'yarrow', 'plum', 'jiaobei', 'qian-slip'], '問事頁');
      T.ok(q(f, '.hs-method[data-m="meihua"] .hs-pick img.ic-row') && q(f, '.hs-method[data-m="meihua"] .hs-name').textContent === '梅花易數', '方法圖示放在名稱旁，名稱文字照舊');
      check(f, []);
      T.eq(q(f, '#modenote').textContent, A.modeNone, '都沒勾的說明');
      q(f, '#q').value = '測試：都沒勾方法';
      q(f, '#next').click();
      T.eq(q(f, '#pickmsg').textContent, GG.HESHEN_TEXT.pickNone, '都沒勾要提示');
      T.ok(q(f, '#hs-list'), '都沒勾時留在問事頁');
      // 擲筊：是非題提示；不收觀察登記
      check(f, ['jiaobei']);
      T.ok(shown(f, '[data-solo="jiaobei"]') && q(f, '[data-solo="jiaobei"]').textContent.indexOf(GG.JIAOBEI.yesNoHint) >= 0, '只勾擲筊要顯示是非題提示');
      T.ok(!shown(f, '[data-solo="liuyao"]') && !shown(f, '[data-solo="meihua"]'), '其他方法的單卦選項應收起');
      T.ok(!shown(f, '#watch'), '擲筊不顯示觀察登記');
      T.ok(q(f, 'input[name="opt-jiaobei"][value="online"]') && q(f, 'input[name="opt-jiaobei"][value="physical"]'), '擲筊的線上／實體方式');
      T.eq(q(f, '#modenote').textContent, A.modeOne, '勾一種的說明');
      T.ok(!/席|合參/.test(appText(f)), '只勾一種時畫面不該有「席」「合參」：' + (appText(f).match(/.{0,12}(席|合參).{0,12}/) || [''])[0]);
      // 六爻：起卦工具（銅錢／蓍草）與擲錢方式（線上／實體）
      check(f, ['liuyao']);
      T.ok(q(f, 'input[name="opt-liuyao"][value="coins"]') && q(f, 'input[name="opt-liuyao"][value="yarrow"]'), '六爻的起卦工具');
      pick(f, 'opt-liuyao', 'coins');
      T.ok(shown(f, '#mset') && q(f, 'input[name="m"][value="crypto"]') && q(f, 'input[name="m"][value="manual"]'), '銅錢要能選線上或實體');
      T.ok(!shown(f, '#odds'), '銅錢不顯示蓍草機率說明');
      T.ok(shown(f, '#watch') && shown(f, '#tfields') && !shown(f, '#tlock'), '六爻顯示觀察登記與起卦時間');
      pick(f, 'opt-liuyao', 'yarrow');
      T.ok(!shown(f, '#mset') && shown(f, '#odds'), '蓍草收起擲錢方式、顯示機率說明');
      T.ok(!/席|合參/.test(appText(f)), '只勾六爻時畫面不該有「席」「合參」');
      // 梅花：時間鎖定、數字起卦欄
      check(f, ['meihua']);
      T.ok(shown(f, '#watch') && !shown(f, '#tfields') && shown(f, '#tlock'), '梅花的起卦時間鎖定');
      pick(f, 'opt-meihua', 'numbers');
      T.ok(shown(f, '#n1') && shown(f, '#n2'), '數字起卦要出現兩個數字欄');
      pick(f, 'opt-meihua', 'time');
      T.ok(!shown(f, '#n1'), '時間起卦不顯示數字欄');
      // 籤：線上／實體，不收觀察登記
      check(f, ['qian']);
      T.ok(q(f, 'input[name="opt-qian"][value="online"]') && q(f, 'input[name="opt-qian"][value="temple"]'), '籤的線上／實體');
      T.ok(!shown(f, '#watch'), '籤不顯示觀察登記');
      T.ok(!/席|合參/.test(appText(f)), '只勾籤時畫面不該有「席」「合參」');
      noHScroll(f, '問事頁（勾一種）');
      // 勾兩種：說明開席，單卦選項全部收起
      check(f, ['liuyao', 'qian']);
      T.eq(q(f, '#modenote').textContent, A.modeMany(2), '勾兩種的說明');
      T.ok(/開席/.test(q(f, '#modenote').textContent), '勾兩種要說明開席');
      T.ok(shown(f, '#ordernote'), '勾兩種才說明順序');
      T.ok(!shown(f, '#watch') && !shown(f, '#mset') && !shown(f, '[data-solo="liuyao"]'), '勾兩種時單卦選項收起');
      noHScroll(f, '問事頁（勾兩種）');
    } finally { f.remove(); }
  });

  await T.check('只勾六爻・銅錢・線上擲古錢：靜心頁有月亮圖案，擲六爻後存檔；24 小時內同一問題會提醒，返回修改帶回內容', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    const question = '測試：六爻單卦線上擲錢 ' + Date.now();
    try {
      q(f, '#enter').click();
      const A = GG.ENTRY_TEXT.ask;
      T.eq(q(f, '#q').placeholder, A.placeholder, '問題欄例句取 ENTRY_TEXT');
      T.ok(!/該不該|要不要/.test(A.placeholder), '例句不用二選一問法');
      T.ok(/期限/.test(q(f, '.q-hint').textContent) && q(f, '#q-split').textContent === A.split, '問法提示：一件事加期限、二選一拆開問');
      q(f, '#q').value = question;
      check(f, ['liuyao']);
      pick(f, 'opt-liuyao', 'coins');
      pick(f, 'm', 'crypto');
      q(f, '#watch').open = true;
      q(f, '#wc').value = '一週內有回音';
      q(f, '#next').click();
      T.ok(!q(f, '#force'), '新問題不該出現相似提醒');
      T.ok(/靜好了，開始擲錢/.test(q(f, '#start').textContent), '靜心頁按鈕：' + q(f, '#start').textContent);
      icons(f, ['moon'], '靜心頁');
      T.ok(!/席|合參/.test(appText(f)), '單卦靜心頁不該有「席」「合參」');
      noHScroll(f, '靜心頁');
      q(f, '#start').click();
      for (let i = 0; i < 6; i++) {
        await until(() => { const b = q(f, '#toss'); return b && !b.disabled && q(f, '.q-eyebrow').textContent.indexOf('（' + i + '/6）') >= 0; });
        q(f, '#toss').click();
      }
      await until(() => q(f, '#toss') && /看卦象/.test(q(f, '#toss').textContent) && !q(f, '#toss').disabled);
      const made = newIds(GG, before);
      T.eq(made.length, 1, '六爻擲完應存一筆');
      const r = GG.store.create().get(made[0]);
      T.eq(GG.methods.methodOf(r), 'liuyao', 'method');
      T.eq(r.castMethod, 'crypto', 'castMethod');
      T.eq(r.castTool, 'coins', 'castTool');
      T.eq(r.coins.length, 6, '六爻');
      T.eq(r.watch.criteria, '一週內有回音', '觀察登記照存');
      T.ok(!r.sessionId, '單卦不屬於席');
      q(f, '#toss').click();
      T.ok(q(f, '#new'), '看卦象後進判讀頁');
      zones(f, GG, '六爻判讀頁');
      diagram(f, GG, r, '.ly-key', '六爻判讀頁');
      const zp = q(f, '#zone-plain'), zo = q(f, '#zone-orig'), P = GG.hex.byNumber(r.primaryHex);
      T.ok(zp.contains(q(f, '.ly-key')) && q(f, '.ly-key h2').textContent.indexOf(P.fullName) === 0, '卦名重點在白話區');
      T.ok(zo.contains(q(f, '.orig')) && zo.textContent.indexOf(GG.reading.anchor(r).original) >= 0, '經文原文在原文區');
      T.ok(q(f, '#zone-tech').contains(q(f, '.pair')), '卦圖在技術細節');
      noHScroll(f, '六爻判讀頁');
      q(f, '#zone-tech').open = true;
      noHScroll(f, '六爻判讀頁（展開技術細節）');
      q(f, '#zone-tech').open = false;
      // 六爻 AI：存一則六段解讀後重開，小標換白話，限制與經文收進「看完整解讀」
      const ai = ['【一句定錨】', '重點。', '', '【當下處境】', '處境。', '', '【經文怎麼說】', '經文。', '', '【可能的走向】', '走向。', '', '【可以做的事與觀察訊號】', '可做。', '', '【這次解讀的限制】', '限制。'].join(String.fromCharCode(10));
      T.ok(GG.store.create().addAiReading(r.id, { text: ai, model: 'test' }).ok, '寫入測試解讀');
      q(f, '#hist').click(); q(f, `.row[data-id="${r.id}"]`).click();
      await waitFor(f, '.ai-item');
      T.eq([...q(f, '.ai-item').querySelectorAll('.ai-h')].map(x => x.textContent).join('|'), '重點|可能的走向|可以做的事|現在的處境|經文在說什麼|提醒');
      const d = q(f, '.ai-item details.ai-more');
      T.ok(d && !d.open && d.querySelector('summary').textContent === GG.ZONE_TEXT.liuyaoAi.aiMore, '其餘收進看完整解讀');
      // 同一問題再問：24 小時內提醒
      q(f, '#new').click();
      T.ok(q(f, '#hs-list'), '「再問一件事」回到問事頁');
      q(f, '#q').value = question;
      check(f, ['liuyao']);
      q(f, '#next').click();
      T.ok(q(f, '#force') && q(f, '#seeOld'), '24 小時內同一問題要提醒');
      T.eq(newIds(GG, before).length, 1, '提醒時不該存檔');
      q(f, '#force').click();
      T.ok(q(f, '#start'), '仍要起卦就進靜心頁');
      q(f, '#back').click();
      T.eq(q(f, '#q').value, question, '返回修改要帶回問題');
      T.ok(q(f, '.hs-method[data-m="liuyao"] input[type="checkbox"]').checked, '返回修改要保留勾選');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('返回修改：單卦（六爻蓍草＋觀察、實體銅錢、實體筊杯、實體籤）與開席確認頁都回到問事頁並保留內容', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    const checkedIds = () => [...W.document.querySelectorAll('.hs-method')].filter(li => li.querySelector('input[type="checkbox"]').checked).map(li => li.dataset.m);
    const val = name => { const x = q(f, `input[name="${name}"]:checked`); return x ? x.value : ''; };
    const go = () => { q(f, '#next').click(); if (q(f, '#force')) q(f, '#force').click(); };
    try {
      q(f, '#enter').click();
      q(f, '#q').value = '測試：返回修改 ' + Date.now();
      const question = q(f, '#q').value;
      check(f, ['liuyao']);
      pick(f, 'opt-liuyao', 'yarrow');
      q(f, '#watch').open = true;
      q(f, '#wc').value = '對方回覆';
      q(f, '#p').value = 'approx';
      go();
      T.ok(/分蓍/.test(q(f, '#start').textContent), '蓍草靜心頁');
      q(f, '#back').click();
      T.eq(q(f, '#q').value, question, '問題');
      T.deepEq(checkedIds(), ['liuyao'], '勾選');
      T.eq(val('opt-liuyao'), 'yarrow', '起卦工具');
      T.eq(q(f, '#wc').value, '對方回覆', '怎樣算應驗');
      T.eq(q(f, '#p').value, 'approx', '時間精度');
      T.ok(q(f, '#watch').open && shown(f, '#watch'), '觀察區保持展開');
      pick(f, 'opt-liuyao', 'coins');
      pick(f, 'm', 'manual');
      go();
      T.ok(text(f).indexOf('準備好三枚銅錢') >= 0, '實體銅錢靜心頁');
      q(f, '#back').click();
      T.eq(val('m'), 'manual', '擲錢方式');
      check(f, ['jiaobei']);
      pick(f, 'opt-jiaobei', 'physical');
      go();
      T.ok(text(f).indexOf(GG.JIAOBEI_TEXT.calmPhysical) >= 0, '實體筊杯靜心頁');
      icons(f, ['moon'], '擲筊靜心頁');
      q(f, '#back').click();
      T.deepEq(checkedIds(), ['jiaobei'], '擲筊勾選');
      T.eq(val('opt-jiaobei'), 'physical', '擲筊方式');
      check(f, ['qian']);
      pick(f, 'opt-qian', 'temple');
      go();
      T.ok(q(f, '#qt-num'), '實體籤直接進輸入頁');
      T.ok(/返回修改/.test(q(f, '#back').textContent), '實體籤（單卦）返回鍵');
      q(f, '#back').click();
      T.eq(val('opt-qian'), 'temple', '籤的方式');
      T.eq(q(f, '#q').value, question, '多次返回後問題仍在');
      // 勾兩種 → 開席確認 → 返回修改
      check(f, ['liuyao', 'meihua']);
      pick(f, 'opt-meihua', 'numbers');
      q(f, '#next').click();
      T.ok(q(f, '#open') && /開席/.test(text(f)), '勾兩種進確認開席頁');
      T.eq(newSids(GG, sBefore).length, 0, '確認前不建立席');
      q(f, '#back').click();
      T.deepEq(checkedIds(), ['liuyao', 'meihua'], '開席頁返回保留勾選');
      T.eq(val('opt-meihua'), 'numbers', '開席頁返回保留起卦方式');
      T.eq(q(f, '#q').value, question, '開席頁返回保留問題');
      T.eq(newIds(GG, before).length, 0, '都沒有存檔');
      // 紀錄頁：雲朵圖案
      q(f, '#logo').click();
      q(f, '#hist').click();
      icons(f, ['journal'], '紀錄頁');
      noHScroll(f, '紀錄頁');
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });

  await T.check('只勾梅花・數字起卦：數字不合格擋下；合格就靜心並起卦存檔', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      q(f, '#q').value = '測試：梅花單卦數字 ' + Date.now();
      check(f, ['meihua']);
      pick(f, 'opt-meihua', 'numbers');
      setVal(f, '#n1', '0'); setVal(f, '#n2', '5');
      q(f, '#next').click();
      T.eq(q(f, '#nummsg').textContent, GG.MEIHUA_NOTES.numbersInvalid, '數字不合格要提示');
      setVal(f, '#n1', '12'); setVal(f, '#n2', '34');
      q(f, '#next').click();
      if (q(f, '#force')) q(f, '#force').click();
      T.ok(text(f).indexOf('12、34') >= 0, '靜心頁列出數字');
      q(f, '#start').click();
      const made = newIds(GG, before);
      T.eq(made.length, 1, '梅花起卦存一筆');
      T.eq(GG.methods.methodOf(GG.store.create().get(made[0])), 'meihua', 'method');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('梅花判讀頁：有「請 AI 解讀這一卦」與同意說明；舊的「還不能請 AI」句拿掉；存過的解讀小標白話、後段收合', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, A = GG.MEIHUA_NOTES.ai;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      q(f, '#q').value = '測試：梅花 AI 解讀 ' + Date.now();
      check(f, ['meihua']);
      pick(f, 'opt-meihua', 'numbers');
      setVal(f, '#n1', '12'); setVal(f, '#n2', '34');
      q(f, '#next').click();
      if (q(f, '#force')) q(f, '#force').click();
      q(f, '#start').click();
      await waitFor(f, '#ai');
      T.eq(GG.CONFIG.aiMeihua, true, '設定檔 aiMeihua 已開（Worker #189 已部署）');
      T.ok(q(f, '#ai-go') && q(f, '#ai-go').textContent.indexOf(A.button) >= 0, '要有請 AI 解讀按鈕');
      T.ok(text(f).indexOf(GG.CONFIG.aiMeihuaConsent) >= 0, '要顯示同意說明');
      T.ok(text(f).indexOf('還不能請 AI 解讀') < 0, '舊說明拿掉');
      // 兩區：白話解讀放卦名、現況與走向、體用的傳統看法與 AI；警語與原文放框架說明、原典引文、經文；排盤收進技術細節
      const rec = GG.store.create().get(newIds(GG, before)[0]);
      zones(f, GG, '梅花判讀頁');
      diagram(f, GG, rec, '.mh-key', '梅花判讀頁');
      T.ok(q(f, '#zone-plain').contains(q(f, '.mh-key')), '重點在白話解讀區');
      T.ok(q(f, '#zone-orig').contains(q(f, '.mh-quote')), '原典引文在警語與原文區');
      const more = q(f, '#zone-tech');
      T.ok(more.contains(q(f, '.trio')) && /體卦/.test(more.textContent) && /互卦/.test(more.textContent), '卦圖、體用、互卦在技術細節');
      T.ok(!/體卦|互卦|動爻/.test(q(f, '.mh-key').textContent), '重點區不出現體卦、互卦、動爻');
      noHScroll(f, '梅花判讀頁');
      more.open = true;
      noHScroll(f, '梅花判讀頁（展開技術細節）');
      more.open = false;
      T.eq(q(f, '#mh-rel').textContent, GG.MEIHUA_NOTES.plain.relations[rec.meihua.relation], '體用的傳統看法白話');
      T.ok(Object.keys(GG.MEIHUA_NOTES.plain.relations).sort().join() === GG.MEIHUA.relations.map(x => x.id).sort().join(), '五種體用都有白話');
      const id = newIds(GG, before)[0];
      const ai = ['【一句定錨】', '重點一句。', '', '【卦象白話】', '卦象。', '', '【與這個問題的對照】', '對照。', '', '【可觀察的訊號】', '訊號。', '', '【限制】', '限制。'].join(String.fromCharCode(10));
      T.ok(GG.store.create().addAiReading(id, { text: ai, model: 'test' }).ok);
      q(f, '#hist').click();
      q(f, `.row[data-id="${id}"]`).click();
      await waitFor(f, '.ai-item');
      const item = q(f, '.ai-item');
      T.eq([...item.querySelectorAll('.ai-h')].map(x => x.textContent).join('|'), '重點|對你問的事|卦象在說什麼|可以留意的事|提醒');
      const d = item.querySelector('details.ai-more');
      T.ok(d && !d.open && d.querySelector('summary').textContent === A.plain.aiMore, '其餘收進看完整解讀');
      W.GG.CONFIG.aiMeihua = false;
      q(f, '#hist').click(); q(f, `.row[data-id="${id}"]`).click();
      await waitFor(f, '.ai-item');
      T.ok(!q(f, '#ai-go'), '旗標關閉時沒有按鈕，但已存的解讀仍顯示');
    } finally { cleanup(GG, before); f.remove(); }
  });
  await T.check('擲筊（線上）：擲出兩片筊面；結果頁有名稱、筊面、意義、機率說明，沒有重擲與 AI 按鈕；紀錄頁標擲筊', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      rigRandom(W, { 2: [[1, 0]] }); // 一平一凸＝聖筊
      q(f, '#enter').click();
      ask(f, '測試：擲筊線上這件事可以嗎', 'jiaobei', 'online');
      q(f, '#start').click();
      T.eq(W.document.querySelectorAll('.jb-piece').length, 2, '擲筊頁應有兩片筊杯');
      icons(f, ['jiaobei'], '擲筊頁');
      q(f, '#toss').click();
      const box = await waitFor(f, '#jb-result');
      icons(f, ['jiaobei-sheng'], '擲筊結果頁');
      T.eq(box.querySelector('h2').textContent, '聖筊', '結果名稱文字照舊（圖示不取代文字）');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '應存下一筆紀錄');
      const r = GG.store.create().get(made[0]);
      T.eq(r.method, 'jiaobei', 'method');
      T.eq(r.castMethod, 'crypto', 'castMethod');
      T.deepEq(r.jiaobei, { result: 'sheng', pieces: ['flat', 'round'] }, '擲筊結果');
      const x = GG.JIAOBEI.results.find(y => y.id === 'sheng');
      [x.name, x.faces, x.meaning].forEach(s => T.ok(box.textContent.indexOf(s) >= 0, '結果頁缺 ' + s));
      T.ok(text(f).indexOf(GG.JIAOBEI.oddsNote) >= 0, '結果頁缺機率說明');
      T.eq(box.querySelectorAll('.jb-piece').length, 2, '線上擲筊結果頁要畫出兩片筊面');
      const btns = [...W.document.querySelectorAll('button')].map(b => b.textContent);
      T.ok(!btns.some(t => /重擲|再擲|重抽/.test(t)), '結果頁不該有重擲按鈕：' + btns.join('|'));
      T.ok(!q(f, '#ai-go'), '擲筊結果頁不該有 AI 按鈕');
      T.ok(text(f).indexOf('起卦時沒有預先登記觀察') < 0, '擲筊不收觀察登記，不該顯示「沒有預先登記觀察」');
      T.ok(!/六爻|銅錢/.test(q(f, '.times').textContent), '時間列不該標六爻：' + q(f, '.times').textContent);
      zones(f, GG, '擲筊結果頁');
      T.ok(!q(f, '#diagram'), '擲筊結果頁不該有圖說');
      T.ok(q(f, '#zone-plain').contains(box), '擲筊結果在白話區');
      T.ok(q(f, '#zone-orig').textContent.indexOf(GG.JIAOBEI.oddsNote) >= 0, '機率說明在原文區');
      noHScroll(f, '擲筊結果頁');
      q(f, '#hist').click();
      const row = q(f, `.row[data-id="${made[0]}"]`);
      T.ok(row, '紀錄頁沒有這筆擲筊');
      T.ok(/擲筊/.test(row.textContent) && !/六爻/.test(row.textContent), '紀錄頁方法標示錯誤：' + row.textContent);
      T.ok(row.textContent.indexOf('聖筊') >= 0, '紀錄頁要列出擲筊結果');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('擲筊（實體）：三選一後存檔，不記兩片的面；結果頁沒有重擲按鈕', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      ask(f, '測試：實體筊杯問一件事可不可行', 'jiaobei', 'physical');
      q(f, '#start').click();
      T.eq(W.document.querySelectorAll('.jb-pick').length, 3, '實體筊杯要有三個選項');
      T.ok(q(f, '#toss').disabled, '還沒選結果時確定鍵應停用');
      q(f, '.jb-pick[data-r="yin"]').click();
      T.ok(!q(f, '#toss').disabled, '選了結果後確定鍵應可按');
      q(f, '#toss').click();
      const box = await waitFor(f, '#jb-result');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '應存下一筆紀錄');
      const r = GG.store.create().get(made[0]);
      T.eq(r.castMethod, 'manual', 'castMethod');
      T.deepEq(r.jiaobei, { result: 'yin', pieces: null }, '實體筊杯只記結果');
      T.ok(box.textContent.indexOf('陰筊') >= 0, '結果頁缺結果名稱');
      const btns = [...W.document.querySelectorAll('button')].map(b => b.textContent);
      T.ok(!btns.some(t => /重擲|再擲|重抽/.test(t)), '結果頁不該有重擲按鈕：' + btns.join('|'));
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('線上求籤：揭曉前只有籤號與干支、DOM 不含詩句、不讀籤詩資料；非聖筊只能重抽；聖筊揭曉並記下抽籤次數', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    const slip33 = GG.qian.find('60jiazi', 'std-60', 33), slip5 = GG.qian.find('60jiazi', 'std-60', 5);
    // 監看：揭曉前不得讀 GG.QIAN、不得呼叫 GG.qian.find／snapshot。
    let reads = 0, calls = 0;
    // GG.QIAN 換成計數的 Proxy：讀取任何內容（traditions 等）都計一次；揭曉前的 typeof 存在檢查不讀內容，不計。
    const QIAN = GG.QIAN, find = GG.qian.find, snapshot = GG.qian.snapshot;
    const spyQIAN = new Proxy(QIAN, {
      get(t, k) { reads++; return t[k]; },
      has(t, k) { reads++; return k in t; },
      ownKeys(t) { reads++; return Reflect.ownKeys(t); },
      getOwnPropertyDescriptor(t, k) { reads++; return Reflect.getOwnPropertyDescriptor(t, k); }
    });
    Object.defineProperty(GG, 'QIAN', { configurable: true, enumerable: true, get() { return spyQIAN; } });
    GG.qian.find = function () { calls++; return find.apply(this, arguments); };
    GG.qian.snapshot = function () { calls++; return snapshot.apply(this, arguments); };
    const noPoem = (slip, where) => slip.lines.forEach(l => T.ok(html(f).indexOf(l) < 0, where + ' DOM 出現詩句：' + l));
    try {
      // 第一支：位元組 32 → 第 33 籤；擲筊兩凸＝陰筊。重抽：位元組 4 → 第 5 籤；一平一凸＝聖筊。
      rigRandom(W, { 1: [[32], [4]], 2: [[0, 0], [1, 0]] });
      q(f, '#enter').click();
      ask(f, '測試：線上求籤看看這件事', 'qian', 'online', '60jiazi');
      T.ok(/求籤/.test(q(f, '#start').textContent), '靜心頁的按鈕應為求籤');
      q(f, '#start').click();
      const num = await waitFor(f, '#qn-number');
      T.ok(/第\s*33\s*籤/.test(num.textContent) && text(f).indexOf('己巳') >= 0, '抽籤後要顯示籤號與干支：' + num.textContent);
      noPoem(slip33, '抽到籤號後');
      T.ok(q(f, '#confirm') && /擲筊確認/.test(q(f, '#confirm').textContent), '要有擲筊確認按鈕');
      q(f, '#confirm').click();
      await waitFor(f, '#redraw');
      T.ok(text(f).indexOf('陰筊') >= 0, '非聖筊要顯示擲筊結果');
      T.ok(!q(f, '#confirm') && !q(f, '#qian-poem'), '非聖筊時只能重抽');
      T.eq(W.document.querySelectorAll('#bar button').length, 1, '非聖筊時底部只有重抽一個按鈕');
      noPoem(slip33, '非聖筊後');
      T.eq(newIds(GG, before).length, 0, '揭曉前不該存檔');
      q(f, '#redraw').click();
      await waitFor(f, '#confirm');
      T.ok(/第\s*5\s*籤/.test(q(f, '#qn-number').textContent) && text(f).indexOf('甲申') >= 0, '重抽後要顯示新籤號與干支');
      noPoem(slip5, '重抽後');
      T.eq(reads, 0, '揭曉前讀了 GG.QIAN ' + reads + ' 次');
      T.eq(calls, 0, '揭曉前呼叫了 GG.qian.find／snapshot ' + calls + ' 次');
      GG.CONFIG.aiQian = false; // 只改 iframe 內的記憶體：驗證關閉時揭曉頁不出現 AI 解籤按鈕（設定檔現為開啟）
      q(f, '#confirm').click();
      const poem = await waitFor(f, '#qian-poem');
      icons(f, ['qian-slip'], '籤詩頁');
      T.ok(poem.textContent.indexOf(slip5.lines[0] + '，' + slip5.lines[1] + '。') >= 0, '詩句要加全形標點：' + poem.textContent);
      T.ok(poem.textContent.indexOf(slip5.lines[2] + '，' + slip5.lines[3] + '。') >= 0, '詩句後兩句');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '聖筊後應存下一筆紀錄');
      const r = GG.store.create().get(made[0]);
      T.eq(r.method, 'qian', 'method');
      T.eq(r.castMethod, 'crypto', 'castMethod');
      T.eq(r.slip.slipId, 5, 'slipId');
      T.eq(r.slip.draws.length, 2, '抽籤紀錄照實保留兩次');
      T.eq(r.slip.draws[0].number, 33, '第一支籤號');
      const QT = GG.QIAN_TEXT, t = text(f);
      [QT.drawCount(2), QT.confirmNote, QT.skipAskNote, QT.versionNote, slip5.wuxingNote, QT.status[slip5.status], slip5.allusions[0].title, '甲申']
        .forEach(s => T.ok(t.indexOf(s) >= 0, '揭曉頁缺：' + s));
      T.ok(!q(f, '#ai-go'), 'aiQian 關閉時不該有 AI 解籤按鈕');
      T.ok(![...W.document.querySelectorAll('button')].some(b => /重抽|擲筊確認/.test(b.textContent)), '揭曉後不可重來');
      noHScroll(f, '揭曉頁');
      q(f, '#hist').click();
      const row = q(f, `.row[data-id="${made[0]}"]`);
      T.ok(row && /求籤・線上求籤/.test(row.textContent) && /第 5 籤/.test(row.textContent) && !/六爻/.test(row.textContent), '紀錄頁籤的標示：' + (row && row.textContent));
      GG.CONFIG.aiQian = true; GG.CONFIG.aiNewMethods = false; // 只開 aiQian：按了必定失敗，所以不出現按鈕
      row.click();
      T.ok(!q(f, '#ai-go'), '只開 aiQian、沒開 aiNewMethods 時不該有 AI 解籤按鈕');
      q(f, '#hist').click();
      GG.CONFIG.aiQian = true; GG.CONFIG.aiNewMethods = true; // 只改 iframe 內的記憶體，不送任何請求
      q(f, `.row[data-id="${made[0]}"]`).click();
      T.ok(q(f, '#ai-go') && /解籤/.test(q(f, '#ai-go').textContent), '旗標開啟時應出現「請 AI 解籤」');
      T.ok(text(f).indexOf(GG.CONFIG.aiQianConsent) >= 0, '要顯示 AI 解籤的同意說明');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('線上求籤中途離開：抽籤紀錄不保存', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      rigRandom(W, { 1: [[0]], 2: [[0, 0]] });
      W.confirm = () => true; // 離開確認直接按確定
      q(f, '#enter').click();
      ask(f, '測試：求籤到一半就離開', 'qian', 'online');
      q(f, '#start').click();
      await waitFor(f, '#confirm');
      q(f, '#confirm').click();
      await waitFor(f, '#redraw');
      q(f, '#logo').click();
      T.ok(q(f, '#enter'), '應回到首頁');
      T.eq(newIds(GG, before).length, 0, '中途離開不該存下任何紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('實體籤：選「其他或不確定」出現原文欄；不一致時原文必填、標「未確認」且使用者文字經 escape；一致時存本工具版本', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    const slip2 = GG.qian.find('60jiazi', 'std-60', 2);
    try {
      q(f, '#enter').click();
      ask(f, '測試：廟裡抽到的實體籤', 'qian', 'temple');
      T.ok(q(f, 'input[name="trad"]'), '沒有籤系選項');
      T.ok(q(f, '#qt-user').hidden, '一開始不該出現原文欄');
      pick(f, 'trad', 'other');
      T.ok(!q(f, '#qt-user').hidden && q(f, '#qt-text'), '選其他時要出現原文欄');
      T.eq(q(f, '#qt-text').maxLength, 400, '原文欄上限');
      T.ok(q(f, '#qt-num-wrap').hidden, '其他籤系不需要籤號');
      T.ok(q(f, '#qt-time') && q(f, '#qt-prec'), '要能補錄求籤時間與精度');
      noHScroll(f, '實體籤輸入頁');
      q(f, '#save').click();
      T.eq(newIds(GG, before).length, 0, '原文空白時不該存檔');
      T.ok(/原文/.test(q(f, '#qt-msg').textContent), '原文空白要提示：' + q(f, '#qt-msg').textContent);
      pick(f, 'trad', '60jiazi');
      T.ok(q(f, '#qt-user').hidden, '換回六十甲子籤、還沒說一致與否時不顯示原文欄');
      setVal(f, '#qt-num', '2');
      T.ok(q(f, '#qt-version').textContent.indexOf(slip2.lines[0]) >= 0, '要顯示本工具版本的詩文');
      T.ok(text(f).indexOf(GG.QIAN_TEXT.matchQuestion) >= 0, '要問與手上的籤詩是否一致');
      pick(f, 'match', 'no');
      T.ok(!q(f, '#qt-user').hidden, '不一致時要出現原文欄');
      setVal(f, '#qt-text', '<b id="xss">廟裡的詩</b>\n第二行');
      setVal(f, '#qt-temple', '測試宮');
      q(f, '#qt-prec').value = 'approx';
      q(f, '#save').click();
      const user = await waitFor(f, '.qian-user');
      T.ok(!q(f, '#xss'), '使用者原文不得成為 HTML');
      T.ok(q(f, '.qian-usertext').textContent.indexOf('<b id="xss">廟裡的詩</b>') >= 0, '原文要照字顯示');
      T.ok(q(f, '#zone-orig').contains(q(f, '.qian-usertext')) && q(f, '#zone-plain').contains(user), '自貼原文在原文區，標題與未確認在白話區');
      T.ok([...user.querySelectorAll('.tag')].some(x => x.textContent === GG.QIAN_TEXT.unconfirmed), '使用者原文要標「未確認」');
      T.ok(text(f).indexOf('測試宮') >= 0, '要顯示廟名');
      let made = newIds(GG, before);
      T.eq(made.length, 1, '應存下一筆紀錄');
      let r = GG.store.create().get(made[0]);
      T.eq(r.castMethod, 'manual', 'castMethod');
      T.eq(r.timePrecision, 'approx', 'timePrecision');
      T.eq(r.slip.textSource, 'user', 'textSource');
      T.eq(r.slip.slipId, 2, 'slipId');
      T.eq(r.slip.temple, '測試宮', 'temple');
      // 一致：存本工具版本，典故有異文的標「來源有異文」。
      q(f, '#new').click();
      ask(f, '測試：另一支實體籤與本工具相同', 'qian', 'temple');
      pick(f, 'trad', '60jiazi');
      setVal(f, '#qt-num', '2');
      pick(f, 'match', 'yes');
      T.ok(q(f, '#qt-user').hidden, '一致時不需要原文欄');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      T.ok(text(f).indexOf(slip2.lines[0] + '，') >= 0, '一致時顯示本工具版本的詩');
      T.ok([...W.document.querySelectorAll('.qian-allusions .tag')].some(x => x.textContent === '來源有異文'), '有異文的典故要標「來源有異文」');
      T.ok(text(f).indexOf('抽了') < 0, '實體籤沒有抽籤次數');
      made = newIds(GG, before);
      T.eq(made.length, 2, '應再存一筆');
      r = made.map(id => GG.store.create().get(id)).find(x => x.slip.textSource === 'canonical');
      T.ok(r && r.slip.slipId === 2, '一致時存資料檔快照');
      q(f, '#hist').click();
      made.forEach(id => {
        const row = q(f, `.row[data-id="${id}"]`);
        T.ok(row && /籤/.test(row.textContent) && !/六爻/.test(row.textContent), '紀錄頁實體籤標示：' + (row && row.textContent));
      });
    } finally { cleanup(GG, before); f.remove(); }
  });
  await T.check('線上解籤：首頁獨立入口直接進實體籤表單；問題必填、存成實體籤紀錄；有 AI 解籤按鈕；返回回首頁', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, JT = GG.ENTRY_TEXT.jieqian;
    const before = idsOf(GG);
    const slip7 = GG.qian.find('guandi100', 'std-100', 7);
    try {
      q(f, '#enter-jieqian').click();
      T.ok(q(f, '#qt-question') && q(f, '#qt-num'), '應直接進實體籤表單並有問題欄');
      T.eq(q(f, '#qt-question').maxLength, 300, '問題欄上限與問事頁相同');
      T.ok(text(f).indexOf(JT.formTitle) >= 0 && text(f).indexOf(JT.eyebrow) >= 0, '標頭用線上解籤文案');
      T.ok(!q(f, '.buyi-q'), '問題可編輯，不該顯示唯讀的「你問」');
      T.ok(q(f, '#qt-photo'), '要有拍照區');
      noHScroll(f, '線上解籤表單');
      // 沒寫問題不能存
      pick(f, 'trad', 'guandi100');
      setVal(f, '#qt-num', '7');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      T.eq(newIds(GG, before).length, 0, '問題空白時不該存檔');
      T.eq(q(f, '#qt-msg').textContent, JT.questionMissing, '問題空白的提示');
      T.eq(W.document.activeElement && W.document.activeElement.id, 'qt-question', '提示後聚焦問題欄');
      setVal(f, '#qt-question', '測試：線上解籤問工作');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      T.ok(text(f).indexOf(slip7.lines[0]) >= 0, '判讀頁顯示關帝第 7 籤');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '應存下一筆紀錄');
      const r = GG.store.create().get(made[0]);
      T.eq(r.question, '測試：線上解籤問工作', 'question');
      T.eq(r.castMethod, 'manual', '存成實體籤');
      T.eq(r.slip.tradition, 'guandi100', 'tradition');
      T.ok(r.askedAt, '要有 askedAt');
      if (GG.CONFIG.aiQian === true && GG.CONFIG.aiNewMethods === true) T.ok(q(f, '#ai-go') && /解籤/.test(q(f, '#ai-go').textContent), '判讀頁要有「請 AI 解籤」');
      // 返回：表單有填時先確認，確定後回首頁、不存檔
      q(f, '#logo').click();
      q(f, '#enter-jieqian').click();
      setVal(f, '#qt-question', '測試：填了一半');
      W.confirm = () => false;
      q(f, '#back').click();
      T.ok(q(f, '#qt-question'), '取消確認要留在表單');
      W.confirm = () => true;
      q(f, '#back').click();
      T.ok(q(f, '#enter-jieqian'), '確定離開回首頁');
      T.eq(newIds(GG, before).length, 1, '離開不該多存紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });
  await T.check('解籤判讀頁白話版：重點（籤題、詩、吉凶）直接顯示，宮位與出處收進完整資料；AI 解籤小標白話、後段收合', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, P = GG.QIAN_TEXT.plain;
    const before = idsOf(GG);
    const s7 = GG.qian.find('guandi100', 'std-100', 7);
    try {
      q(f, '#enter-jieqian').click();
      setVal(f, '#qt-question', '測試：白話判讀頁');
      pick(f, 'trad', 'guandi100');
      setVal(f, '#qt-num', '7');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      zones(f, GG, '解籤判讀頁');
      T.ok(!q(f, '#diagram'), '解籤判讀頁不該有圖說');
      const more = q(f, '#zone-tech');
      T.ok(more.contains(q(f, '#qian-palace')) && more.contains(q(f, '#qian-grades')), '宮位、各來源等第在技術細節裡');
      T.ok(q(f, '#zone-plain').contains(q(f, '.qian-slip')) && q(f, '#zone-plain').contains(q(f, '#qian-key')), '籤題與吉凶在白話區');
      T.ok(q(f, '#zone-orig').contains(q(f, '#qian-poem')) && q(f, '#zone-orig').textContent.indexOf(GG.ZONE_TEXT.poem) >= 0, '籤詩原文在原文區');
      T.ok(!q(f, '.qian-slip').contains(q(f, '#qian-palace')), '重點區不出現宮位');
      T.ok(q(f, '.qian-slip h2').textContent.indexOf('（') < 0, '標題不帶宮位括號');
      T.eq(q(f, '.qian-sub').textContent, s7.title, '籤題直接顯示');
      const texts = [...new Set(s7.grades.map(g => g.text))];
      T.eq(q(f, '#qian-key').textContent, P.gradeKey(texts), '吉凶重點去重後並列');
      // AI 解籤：存一則五段解讀後重開，前兩段顯示白話小標，其餘收進「看完整解籤」
      const id = newIds(GG, before)[0];
      const ai = ['【一句定錨】', '重點一句。', '', '【詩句白話】', '白話。', '', '【與這個問題的對照】', '對照。', '', '【可觀察的訊號】', '訊號。', '', '【限制】', '限制。'].join(String.fromCharCode(10));
      T.ok(GG.store.create().addAiReading(id, { text: ai, model: 'test' }).ok, '寫入測試解讀');
      q(f, '#hist').click();
      q(f, `.row[data-id="${id}"]`).click();
      await waitFor(f, '.ai-item');
      const item = q(f, '.ai-item');
      const heads = [...item.querySelectorAll('.ai-h')].map(x => x.textContent);
      T.eq(heads.join('|'), '重點|對你問的事|籤詩在說什麼|可以留意的事|提醒', '小標換白話、顯示段在前：' + heads.join('|'));
      const d = item.querySelector('details.ai-more');
      T.ok(d && !d.open && d.querySelector('summary').textContent === P.aiMore, '其餘段落收進看完整解籤');
      T.ok(!d.textContent.includes('重點一句') && d.textContent.includes('白話。') && d.textContent.includes('限制。'), '顯示段與收合段內容分對');
      T.ok(!/【/.test(item.textContent), '畫面不再出現【】小標');
    } finally { cleanup(GG, before); f.remove(); }
  });
  // ───── 3b Task 7 審查小項：揭曉前資料檔缺漏的出路 ─────
  await T.check('籤詩資料檔缺漏：線上求籤不讓開始並顯示錯誤；實體籤查不到版本時顯示錯誤', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      GG.QIAN = undefined; // 只改 iframe 內的記憶體，模擬資料檔沒有載入
      q(f, '#enter').click();
      ask(f, '測試：籤詩資料沒有載入時求籤', 'qian', 'online');
      q(f, '#start').click();
      T.ok(!q(f, '#qn-number'), '資料檔缺漏時不該開始求籤');
      T.ok(text(f).indexOf(GG.QIAN_TEXT.dataMissing) >= 0, '要顯示資料缺漏的說明');
      T.ok(q(f, '#start'), '應留在靜心頁');
      q(f, '#logo').click();
      T.ok(q(f, '#enter'), '沒有抽籤，離開不需確認');
      q(f, '#enter').click();
      ask(f, '測試：籤詩資料沒有載入時記實體籤', 'qian', 'temple');
      setVal(f, '#qt-num', '2');
      T.ok(text(f).indexOf(GG.QIAN_TEXT.dataMissingTemple) >= 0, '實體籤查不到版本時要顯示錯誤');
      T.eq(newIds(GG, before).length, 0, '不該存下紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });

  // ───── 3b 終審修正：對校狀態文案、異文逐條列出、典故待查證、自貼原文送 AI 的上限說明 ─────
  await T.check('籤詩判讀頁：第 5 籤列出詩句異文、第 7 籤列出五行方位異文；對校狀態文案涵蓋兩種；典故 pending 標「待查證」並附說明', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, QT = GG.QIAN_TEXT;
    const before = idsOf(GG);
    const srcTitle = id => GG.SOURCES.find(s => s.id === id).title;
    const open = (n, first) => {
      if (!first) q(f, '#new').click(); else q(f, '#enter').click();
      ask(f, '測試：終審異文第 ' + n + ' 籤', 'qian', 'temple', '60jiazi');
      setVal(f, '#qt-num', String(n));
      T.ok(q(f, '#qt-version').textContent.indexOf(QT.templeVersion(n, GG.qian.find('60jiazi', 'std-60', n).ganzhi)) >= 0, '實體籤本工具版本標示');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      return waitFor(f, '#qian-poem');
    };
    try {
      T.ok(/詩句/.test(QT.status.disputed) && /五行方位/.test(QT.status.disputed), 'disputed 文案要涵蓋詩句與五行方位：' + QT.status.disputed);
      // 第 5 籤：詩句異文（第 1 句）。
      await open(5, true);
      const s5 = GG.qian.find('60jiazi', 'std-60', 5);
      const v5 = q(f, '#qian-variants');
      T.ok(v5, '第 5 籤要列出異文');
      const lines5 = [...v5.querySelectorAll('li')].map(x => x.textContent);
      T.deepEq(lines5, s5.variants.map(v => QT.variantLine(v.line, srcTitle(v.sourceId), v.text)));
      T.ok(lines5[0].indexOf('第 1 句，') === 0 && lines5[0].indexOf('作：只恐前途命有變') > 0, '第 5 籤異文文案：' + lines5[0]);
      T.ok(text(f).indexOf(QT.status.disputed) >= 0, '第 5 籤對校狀態');
      const al = [...W.document.querySelectorAll('.qian-allusions li')];
      const pend = s5.allusions.filter(a => a.status === 'pending').length;
      T.eq(al.filter(li => [...li.querySelectorAll('.tag')].some(t => t.textContent === '待查證')).length, pend, 'pending 典故都要標「待查證」');
      T.ok(al.filter(li => !li.querySelector('.tag')).length === s5.allusions.filter(a => a.status === 'verified').length, 'verified 典故不掛標籤');
      T.eq(q(f, '#qian-allusions-note') && q(f, '#qian-allusions-note').textContent, QT.allusionsNote, '典故區說明');
      noHScroll(f, '第 5 籤判讀頁');
      // 第 7 籤：詩句一致、只有五行方位不同。
      await open(7);
      const s7 = GG.qian.find('60jiazi', 'std-60', 7);
      const lines7 = [...q(f, '#qian-variants').querySelectorAll('li')].map(x => x.textContent);
      T.deepEq(lines7, [QT.variantWuxing(srcTitle('xinzhuang-dizangan-qian'), '屬金利秋宜其西方')]);
      T.ok(lines7[0].indexOf('五行方位，') === 0, '第 7 籤異文文案：' + lines7[0]);
      T.ok(s7.variants.every(v => v.field === 'wuxingNote'), '第 7 籤只有五行方位異文');
      T.ok(text(f).indexOf(QT.status.disputed) >= 0, '第 7 籤對校狀態');
      // 第 2 籤 verified：不列異文。
      await open(2);
      T.ok(!q(f, '#qian-variants'), 'verified 的籤不列異文');
      // 異文經 escape：暫改 iframe 記憶體裡的資料檔。
      const v = s5.variants[0], keep = v.text;
      try {
        v.text = '<b id="xssv">x</b>';
        await open(5);
        T.ok(!q(f, '#xssv'), '異文要 escape');
        T.ok(q(f, '#qian-variants').textContent.indexOf('<b id="xssv">x</b>') >= 0, '異文照字顯示');
      } finally { v.text = keep; }
    } finally { cleanup(GG, before); f.remove(); }
  });
  await T.check('實體籤原文欄附近說明送 AI 的上限（與 GG.qian.LINES_MAX、LINE_LEN 一致）', async () => {
    const f = await openApp();
    const GG = f.contentWindow.GG, QT = GG.QIAN_TEXT;
    try {
      q(f, '#enter').click();
      ask(f, '測試：實體籤原文說明', 'qian', 'temple');
      pick(f, 'trad', 'other');
      const n = q(f, '#qt-ai-note');
      T.ok(n && !q(f, '#qt-user').hidden && q(f, '#qt-user').contains(n), '原文欄附近要有說明');
      T.eq(n.textContent, QT.userTextAiNote);
      T.ok(QT.userTextAiNote.indexOf(GG.qian.LINES_MAX + ' 句') >= 0 && QT.userTextAiNote.indexOf(GG.qian.LINE_LEN + ' 字') >= 0, '文案數字與程式一致');
    } finally { f.remove(); }
  });

  // ───── 3b Task 8：多法合參接上擲筊與六十甲子籤 ─────
  const pad2 = n => String(n).padStart(2, '0');
  const localInput = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());

  await T.check('多法合參：梅花＋擲筊＋線上求籤（中途離開再回來）可占完；抽籤記進席並計入總結卡；aiNewMethods 關閉時沒有 #syn-go 而有說明句', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    const QT = GG.QIAN_TEXT;
    try {
      // 擲筊一平一凸＝聖筊；第一支籤 33、陰筊（中途離開）；回來再抽第 5 籤、聖筊。
      rigRandom(W, { 1: [[32], [4]], 2: [[1, 0], [0, 0], [1, 0]] });
      const asked = [];
      W.confirm = m => { asked.push(m); return true; };
      q(f, '#enter').click();
      T.eq(W.document.querySelectorAll('.hs-method').length, 4, '方法清單要有四種');
      q(f, '#q').value = '測試：多法合參含擲筊與籤';
      ['meihua', 'jiaobei', 'qian'].forEach(id => { q(f, `.hs-method[data-m="${id}"] input[type="checkbox"]`).checked = true; });
      pick(f, 'opt-meihua', 'numbers'); pick(f, 'opt-jiaobei', 'online'); pick(f, 'opt-qian', 'online');
      q(f, '#next').click();
      T.ok(text(f).indexOf('求籤・線上求籤') >= 0 && text(f).indexOf('擲筊・線上擲筊') >= 0, '開席頁列出計畫');
      q(f, '#open').click();
      const sid = newSids(GG, sBefore)[0];
      T.ok(sid, '應建立一席');
      const ss = GG.sessionStore.create();
      // 第 1 種：梅花（數字）
      setVal(f, '#n1', '12'); setVal(f, '#n2', '34');
      q(f, '#start').click();
      (await waitFor(f, '#seat-next')).click();
      // 第 2 種：擲筊
      T.ok(/第 2／3 種/.test(q(f, '.seat').textContent), '席進度：' + q(f, '.seat').textContent);
      T.ok(text(f).indexOf(GG.JIAOBEI.yesNoHint) >= 0, '席內擲筊要有是非題提示');
      noHScroll(f, '席內擲筊靜心頁');
      q(f, '#start').click();
      (await waitFor(f, '#toss')).click();
      await waitFor(f, '#jb-result');
      T.eq(ss.get(sid).readingIds.length, 2, '擲出即存並記進席');
      T.ok(text(f).indexOf('起卦時沒有預先登記觀察') < 0, '擲筊不顯示「沒有預先登記觀察」');
      q(f, '#seat-next').click();
      // 第 3 種：線上求籤，抽一支、陰筊後離開
      T.ok(text(f).indexOf(QT.seatDrawNote) >= 0, '席內求籤要說明抽籤會記進席');
      q(f, '#start').click();
      await waitFor(f, '#confirm');
      T.deepEq(ss.get(sid).castStarts, [{ methodId: 'qian', at: ss.get(sid).castStarts[0].at, number: 33 }], '每次求籤都記一筆（含籤號）');
      q(f, '#confirm').click();
      await waitFor(f, '#redraw');
      asked.length = 0;
      q(f, '#logo').click();
      T.deepEq(asked, [QT.seatLeaveMsg], '席內求籤離開要說明籤號已記進席');
      T.eq(newIds(GG, before).length, 2, '中途離開不存這一占');
      const resume = q(f, `[data-resume="${sid}"]`);
      T.ok(resume, '首頁要有未完成的席');
      resume.click();
      T.ok(text(f).indexOf(QT.seatDrawsBefore(1)) >= 0, '回來時要說明之前抽過的次數');
      T.ok(text(f).indexOf(GG.HESHEN_TEXT.restartTurn(1)) < 0, '求籤不套用六爻的重新起卦說明');
      q(f, '#start').click();
      await waitFor(f, '#confirm');
      q(f, '#confirm').click();
      await waitFor(f, '#qian-poem');
      T.ok(q(f, '#qn-seat-total') && q(f, '#qn-seat-total').textContent === QT.seatDrawTotal(2, 1), '揭曉頁另起一行寫整席抽籤總數');
      T.ok(text(f).indexOf(QT.drawCount(1)) >= 0, '原本那行（這一輪的次數）不改');
      const s = ss.get(sid);
      T.deepEq(s.castStarts.map(x => x.number), [33, 5], '離開前的籤號也留在席紀錄裡');
      T.eq(s.status, 'complete', '三種都占完');
      T.ok(/看合參總結/.test(q(f, '#seat-next').textContent), '最後一種的主按鈕是看合參總結');
      T.eq(GG.CONFIG.aiNewMethods, true, '設定檔的 aiNewMethods 應為 true');
      T.eq(GG.CONFIG.aiSynthesis, true, '設定檔的 aiSynthesis 應為 true');
      GG.CONFIG.aiNewMethods = false; // 只改 iframe 內的記憶體：驗證關閉時的說明句
      q(f, '#seat-next').click();
      T.eq(W.document.querySelectorAll('.hs-card').length, 3, '總結卡三張');
      T.ok(text(f).indexOf(QT.seatDrawTotal(2, 1)) >= 0, '總結卡要顯示抽籤總次數（含離開前）');
      T.ok(text(f).indexOf(GG.HESHEN_TEXT.restartCard(1)) < 0, '求籤卡不套用六爻的重新起卦說明');
      T.ok(!q(f, '#syn-go'), 'aiNewMethods 關閉時，含新方法的席不該有 AI 合參按鈕');
      T.ok(q(f, '#syn') && q(f, '#syn').textContent.indexOf(QT.synthesisPending) >= 0, '要顯示 AI 合參待開放的說明');
      noHScroll(f, '合參總結頁');
      // 各方法都能從卡片展開回各自判讀頁
      const opens = [...W.document.querySelectorAll('[data-open]')].map(b => b.dataset.open);
      T.eq(opens.length, 3, '每張卡都有完整判讀按鈕');
      const expect = ['.trio', '#jb-result', '#qian-poem'];
      for (let i = 0; i < 3; i++) {
        q(f, `[data-open="${opens[i]}"]`).click();
        T.ok(q(f, expect[i]), '第 ' + (i + 1) + ' 張卡應打開 ' + expect[i]);
        q(f, '#seat-sum').click();
      }
      GG.CONFIG.aiNewMethods = true; // 只改 iframe 內的記憶體，不送任何請求
      q(f, '#hist').click();
      q(f, `[data-sid="${sid}"]`).click();
      T.ok(q(f, '#syn-go'), 'aiNewMethods 開啟後應出現 AI 合參按鈕');
      T.ok(text(f).indexOf(QT.synthesisPending) < 0, 'aiNewMethods 開啟後不該有待開放說明句');
      // 合參 AI：小標換白話，重點、一致與不同直接顯示，其餘收進「看完整合參」
      const syn = ['【一句定錨】', '重點。', '', '【各體系觀點】', '各法。', '', '【共同之處】', '共同。', '', '【歧異之處】', '歧異。', '', '【可觀察的訊號】', '訊號。', '', '【限制】', '限制。'].join(String.fromCharCode(10));
      T.ok(ss.addSynthesis(sid, { text: syn, model: 'test' }).ok, '寫入測試合參');
      q(f, '#hist').click();
      q(f, `[data-sid="${sid}"]`).click();
      await waitFor(f, '#syn .ai-item');
      T.eq([...q(f, '#syn .ai-item').querySelectorAll('.ai-h')].map(x => x.textContent).join('|'), '重點|說法一致的地方|說法不同的地方|各方法怎麼看|可以留意的事|提醒', '舊格式六段合參');
      const sd = q(f, '#syn .ai-item details.ai-more');
      T.ok(sd && !sd.open && sd.querySelector('summary').textContent === GG.ZONE_TEXT.synthesisAi.aiMore, '合參其餘收進看完整合參');
      // 現行七段（多了【結論與建議】）：直接顯示的段落依原文順序，結論建議排在說法不同之後；舊的六段那則照樣顯示
      const syn7 = ['【一句定錨】', '重點。', '', '【各體系觀點】', '各法。', '', '【共同之處】', '共同。', '', '【歧異之處】', '歧異。', '', '【可觀察的訊號】', '訊號。', '', '【結論與建議】', '結論。', '', '【限制】', '限制。'].join(String.fromCharCode(10));
      T.ok(ss.addSynthesis(sid, { text: syn7, model: 'test' }).ok, '寫入七段測試合參');
      q(f, '#hist').click();
      q(f, `[data-sid="${sid}"]`).click();
      await waitFor(f, '#syn .ai-item');
      const synItems = [...f.contentWindow.document.querySelectorAll('#syn .ai-item')];
      T.eq(synItems.length, 2, '兩則合參都顯示');
      const heads = it => [...it.querySelectorAll('.ai-h')].map(x => x.textContent).join('|');
      T.eq(heads(synItems[0]), '重點|說法一致的地方|說法不同的地方|結論建議|各方法怎麼看|可以留意的事|提醒', '七段合參（新的在上）');
      T.eq([...synItems[0].querySelectorAll('details.ai-more .ai-h')].map(x => x.textContent).join('|'), '各方法怎麼看|可以留意的事|提醒', '七段合參收合的段落');
      T.eq(heads(synItems[1]), '重點|說法一致的地方|說法不同的地方|各方法怎麼看|可以留意的事|提醒', '舊格式六段合參仍正常顯示');
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });

  await T.check('多法合參：實體籤補錄時間早於開席，判讀頁與總結卡顯示「求籤時間早於開席」；使用者原文總結卡照實標示', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    const QT = GG.QIAN_TEXT;
    try {
      const ss = GG.sessionStore.create();
      const s = GG.session.create({ question: '測試：席內實體籤早於開席', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'temple' }] });
      T.ok(ss.add(s).ok, '測試席沒有存入');
      q(f, '#logo').click();
      q(f, `[data-resume="${s.id}"]`).click();
      T.ok(q(f, '#qt-num') && q(f, '.seat'), '實體籤直接進輸入頁並顯示席進度');
      noHScroll(f, '席內實體籤輸入頁');
      setVal(f, '#qt-num', '2');
      pick(f, 'match', 'no');
      setVal(f, '#qt-text', '廟裡的詩第一行\n第二行');
      setVal(f, '#qt-time', localInput(new Date(Date.parse(s.createdAt) - 2 * 86400000)));
      q(f, '#save').click();
      await waitFor(f, '.qian-user');
      T.ok(text(f).indexOf(QT.beforeSession) >= 0, '判讀頁要顯示求籤時間早於開席');
      T.eq(ss.get(s.id).status, 'complete', '記進席');
      q(f, '#seat-next').click();
      const card = q(f, '.hs-card');
      T.ok(card.textContent.indexOf(QT.beforeSession) >= 0, '總結卡要顯示求籤時間早於開席');
      T.ok(card.textContent.indexOf(QT.cardUnconfirmed) >= 0, '總結卡要寫「使用者提供原文・未確認」');
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });

  await T.check('多法合參：實體籤時間與開席同一分鐘，不顯示「早於開席」', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    try {
      const ss = GG.sessionStore.create();
      const s = GG.session.create({ question: '測試：席內實體籤同一分鐘', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'temple' }] });
      T.ok(ss.add(s).ok, '測試席沒有存入');
      q(f, '#logo').click();
      q(f, `[data-resume="${s.id}"]`).click();
      setVal(f, '#qt-num', '2');
      pick(f, 'match', 'yes');
      setVal(f, '#qt-time', localInput(new Date(s.createdAt)));
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      T.ok(text(f).indexOf(GG.QIAN_TEXT.beforeSession) < 0, '同一分鐘不算早於開席');
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });
  await T.check('多法合參：席內實體籤返回鍵回首頁；表單已填時先確認，取消就留在原頁、內容不清掉', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    const QT = GG.QIAN_TEXT;
    try {
      const ss = GG.sessionStore.create();
      const s = GG.session.create({ question: '測試：席內實體籤返回', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'temple' }] });
      T.ok(ss.add(s).ok, '測試席沒有存入');
      const asked = [];
      let answer = false;
      W.confirm = m => { asked.push(m); return answer; };
      q(f, '#logo').click();
      q(f, `[data-resume="${s.id}"]`).click();
      T.ok(/回首頁/.test(q(f, '#back').textContent), '席內返回鍵比照輪次頁：' + q(f, '#back').textContent);
      // 沒填東西：直接回首頁，不確認
      q(f, '#back').click();
      T.eq(asked.length, 0, '沒填內容不需確認');
      T.ok(q(f, '#enter') && q(f, `[data-resume="${s.id}"]`), '回到首頁，席仍在未完成清單');
      q(f, `[data-resume="${s.id}"]`).click();
      setVal(f, '#qt-num', '7');
      pick(f, 'match', 'no');
      setVal(f, '#qt-text', '手上的詩');
      q(f, '#back').click();
      T.deepEq(asked, [QT.templeLeaveMsg], '已填內容要先確認');
      T.ok(q(f, '#qt-num') && q(f, '#qt-num').value === '7' && q(f, '#qt-text').value === '手上的詩', '取消後留在原頁，內容不清掉');
      answer = true;
      q(f, '#back').click();
      T.ok(q(f, '#enter'), '確認後回首頁');
      T.eq(newIds(GG, before).length, 0, '不該存下紀錄');
      T.eq(ss.get(s.id).readingIds.length, 0, '席沒有占位');
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });

  // ───── 3c：拍照辨籤（實體籤表單）─────
  // 旗標只在 iframe 的記憶體裡打開（GG.CONFIG.aiSlipPhoto = true），資料檔預設維持 false；辨識服務一律用假的 fetch，不送出任何請求。
  // 3d 起請求帶 ocrSchema:2，Worker 回 12 鍵（原 8 鍵＋grade、matters、palace、slipTitle）。
  const ocrOf = x => Object.assign({ readable: true, slipNumber: null, ganzhi: null, lines: [], traditionLabel: null, temple: null, deity: null, unclear: [],
    grade: null, matters: [], palace: null, slipTitle: null }, x);
  // 假的辨識服務：記下每次請求的 body，回傳指定的狀態碼與內容。
  const fakeFetch = (W, status, body) => {
    const calls = [];
    W.fetch = (url, init) => {
      calls.push({ url, body: init && init.body });
      return W.Promise.resolve({ status, json: () => W.Promise.resolve(body) });
    };
    return calls;
  };
  // 監看 object URL 的建立與 revoke（只改 iframe 內的 URL）。
  const spyURL = W => {
    const made = [], gone = [];
    const mk = W.URL.createObjectURL.bind(W.URL), rv = W.URL.revokeObjectURL.bind(W.URL);
    W.URL.createObjectURL = b => { const u = mk(b); made.push(u); return u; };
    W.URL.revokeObjectURL = u => { gone.push(u); rv(u); };
    return { made, gone, open: () => made.filter(u => gone.indexOf(u) < 0) };
  };
  // 合成一張小 JPEG（左紅右藍），經 DataTransfer 放進 file input 並觸發 change。
  const choosePhoto = async f => {
    const W = f.contentWindow, c = W.document.createElement('canvas');
    c.width = 64; c.height = 48;
    const g = c.getContext('2d');
    g.fillStyle = '#d00'; g.fillRect(0, 0, 32, 48); g.fillStyle = '#00d'; g.fillRect(32, 0, 32, 48);
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
    const dt = new W.DataTransfer();
    dt.items.add(new W.File([blob], 'slip.jpg', { type: 'image/jpeg' }));
    const input = q(f, '#qp-file');
    input.files = dt.files;
    input.dispatchEvent(new W.Event('change', { bubbles: true }));
  };
  // 走完「拍照辨識 → 同意 → 選照片 → 送出辨識」，等到辨識完成（出現「再拍一張」）。again：已在完成畫面，直接重拍。
  const recognize = async (f, again) => {
    if (again) q(f, '#qp-again').click();
    else { q(f, '#qp-start').click(); q(f, '#qp-agree').click(); }
    await choosePhoto(f);
    (await waitFor(f, '#qp-send')).click();
    await waitFor(f, '#qp-again');
  };
  // localStorage 與 sessionStorage 都不得出現照片：沒有長段 base64，也找不到送出的那段資料。
  const noPhotoInStorage = (W, sent) => {
    [W.localStorage, W.sessionStorage].forEach(st => {
      for (let i = 0; i < st.length; i++) {
        const v = st.getItem(st.key(i)) || '';
        T.ok(!/[A-Za-z0-9+/]{200,}/.test(v), '儲存空間不該有 base64：' + st.key(i));
        if (sent) T.ok(v.indexOf(sent.slice(0, 80)) < 0, '儲存空間不該有送出的照片：' + st.key(i));
      }
    });
  };
  const resultBox = f => q(f, '#qt-photo-result');
  const noteTexts = f => [...resultBox(f).querySelectorAll('.qp-notes li')].map(x => x.textContent);

  await T.check('拍照辨識：資料檔已開啟；關閉時實體籤表單沒有按鈕；index.html 在 app.js 前載入 ui-photo.js', async () => {
    const files = (await localRefs()).map(u => u.replace(/\?.*$/, '')).filter(u => /\.js$/.test(u));
    T.ok(files.includes('ui-photo.js'), '沒有載入 ui-photo.js');
    T.ok(files.indexOf('core/photo.js') < files.indexOf('ui-photo.js') && files.indexOf('core/ai.js') < files.indexOf('ui-photo.js')
      && files.indexOf('ui-photo.js') < files.indexOf('app.js'), 'ui-photo.js 要在 core/photo.js、core/ai.js 之後、app.js 之前');
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      T.eq(GG.CONFIG.aiSlipPhoto, true, '資料檔要是 true（已驗收開啟）');
      GG.CONFIG.aiSlipPhoto = false;
      T.ok(GG.uiPhoto && typeof GG.uiPhoto.mount === 'function', '缺 GG.uiPhoto.mount');
      q(f, '#enter').click();
      ask(f, '測試：開關關閉時的實體籤', 'qian', 'temple');
      T.ok(q(f, '#qt-num'), '實體籤輸入頁');
      T.ok(!q(f, '#qp-start'), '關閉時不該有拍照辨識按鈕');
      T.ok(appText(f).indexOf(GG.PHOTO_TEXT.buttons.photo) < 0, '關閉時畫面不該出現「拍照辨識」');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識：先顯示同意說明才出現選照片；預覽可轉 90 度；取消、重拍、離開畫面都 revoke 預覽網址', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const calls = fakeFetch(W, 200, { ocr: ocrOf({}), model: 'test' });
      const urls = spyURL(W);
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識預覽', 'qian', 'temple');
      const start = q(f, '#qp-start');
      T.ok(start && start.textContent.indexOf(PT.buttons.photo) >= 0, '要有拍照辨識按鈕');
      T.ok(start.compareDocumentPosition(q(f, 'input[name="trad"]')) & W.Node.DOCUMENT_POSITION_FOLLOWING, '按鈕要在表單最上方（籤系之前）');
      T.ok(!q(f, '#qp-file'), '按下前不該有選照片');
      start.click();
      T.ok(q(f, '#qp-consent') && q(f, '#qp-consent').textContent === GG.CONFIG.aiSlipPhotoConsent, '要先顯示同意說明');
      T.ok(!q(f, '#qp-file'), '同意前不該出現選照片');
      q(f, '#qp-cancel').click();
      T.ok(q(f, '#qp-start') && !q(f, '#qp-consent'), '取消回到按鈕');
      q(f, '#qp-start').click();
      q(f, '#qp-agree').click();
      const input = q(f, '#qp-file');
      T.ok(input, '同意後出現選照片');
      T.eq(input.getAttribute('accept'), 'image/*', 'accept');
      T.eq(input.getAttribute('capture'), 'environment', 'capture');
      T.ok(q(f, '#qp-consent') && (q(f, '#qp-consent').compareDocumentPosition(input) & W.Node.DOCUMENT_POSITION_FOLLOWING), '同意說明在選照片之前');
      await choosePhoto(f);
      const img = await waitFor(f, '#qp-img');
      T.eq(urls.made.length, 1, '預覽建一個 object URL');
      T.eq(img.getAttribute('src'), urls.made[0], '預覽用 object URL');
      T.ok(img.classList.contains('qp-rot-0'), '一開始不旋轉');
      q(f, '#qp-rotate').click();
      T.ok(q(f, '#qp-img').classList.contains('qp-rot-90'), '轉 90 度');
      T.ok(!q(f, '#qp-img').getAttribute('style'), '旋轉用 class，不用 inline style');
      noHScroll(f, '拍照預覽');
      T.eq(calls.length, 0, '還沒按送出不該送任何請求');
      q(f, '#qp-retake').click();
      T.deepEq(urls.open(), [], '重拍要 revoke 預覽網址');
      T.ok(q(f, '#qp-file') && !q(f, '#qp-img'), '重拍回到選照片');
      await choosePhoto(f);
      await waitFor(f, '#qp-img');
      q(f, '#qp-cancel').click();
      T.deepEq(urls.open(), [], '取消要 revoke 預覽網址');
      T.ok(q(f, '#qp-start'), '取消回到按鈕');
      q(f, '#qp-start').click();
      q(f, '#qp-agree').click();
      await choosePhoto(f);
      await waitFor(f, '#qp-img');
      T.eq(urls.open().length, 1, '預覽中');
      q(f, '#back').click();
      T.deepEq(urls.open(), [], '離開畫面要 revoke 預覽網址');
      T.eq(calls.length, 0, '整個過程沒有送出');
      T.eq(newIds(GG, before).length, 0, '不該存下紀錄');
      noPhotoInStorage(W);
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識 consistent：預填籤系與籤號、不預填廟名（選一致時廟名存不下），「是否一致」不預選；辨識不自動建紀錄；確認後紀錄有 photo；照片不進儲存空間', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    const s2 = GG.qian.find('60jiazi', 'std-60', 2);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const ocr = ocrOf({ slipNumber: 2, ganzhi: s2.ganzhi, lines: s2.lines.slice(), temple: '<img id="xss" src="x">測試宮' });
      const calls = fakeFetch(W, 200, { ocr, model: 'test' });
      const urls = spyURL(W);
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識一致', 'qian', 'temple');
      icons(f, ['phone-scan'], '拍照辨識按鈕');
      T.ok(q(f, '#qp-start img.ic-camera') && q(f, '#qp-start').textContent === PT.buttons.photo, '拍照圖示在按鈕裡，按鈕文字照舊');
      await recognize(f);
      T.eq(calls.length, 1, '送出一次');
      const req = JSON.parse(calls[0].body);
      T.eq(req.mode, 'slipPhoto', 'mode');
      T.eq(req.image.mediaType, 'image/jpeg', 'mediaType');
      T.ok(/^\/9j\//.test(req.image.data), '送出的是 JPEG 的 base64');
      T.deepEq(urls.open(), [], '辨識完預覽網址要 revoke');
      T.ok(!q(f, '#qp-img'), '辨識完不再顯示照片');
      T.eq(newIds(GG, before).length, 0, '辨識不該自動建立紀錄');
      const m = GG.photo.match(ocr);
      T.eq(m.kind, 'consistent', '測試資料應為 consistent');
      T.ok(shown(f, '#qt-photo-result') && resultBox(f).textContent.indexOf(PT.results.consistent) >= 0, '結果說明');
      T.deepEq(noteTexts(f), m.notes, 'notes 要逐條顯示');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '籤系選六十甲子');
      T.eq(q(f, '#qt-num').value, '2', '籤號預填');
      T.ok(!q(f, 'input[name="match"]:checked'), '「是否一致」不預選');
      T.ok(!q(f, '#qt-match').hidden, '要問是否一致');
      T.eq(q(f, '#qt-temple').value, '', 'consistent 不預填廟名（辨識稿的廟名仍存在 photo.ocr）');
      T.ok(PT.doneNote.indexOf('預填') < 0, '完成提示不提預填（unreadable／conflict 不預填）');
      T.ok(PT.read({ slipNumber: 2, ganzhi: s2.ganzhi }).indexOf('、') >= 0 && PT.read({ slipNumber: 2, ganzhi: s2.ganzhi }).indexOf('・') < 0, '讀到的欄位用「、」分隔');
      T.ok(!W.document.getElementById('xss'), '辨識稿不得成為 HTML');
      const side = q(f, '.qp-side[data-slip="2"]');
      T.ok(side, '要並排辨識稿與本工具版本');
      T.ok(side.textContent.indexOf(s2.lines[0]) >= 0, '並排要有本工具原文');
      T.eq(side.querySelectorAll('.qp-diff').length, 0, '完全相同時沒有差異標示');
      noHScroll(f, '辨識結果（consistent）');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '確認後才建立一筆');
      const r = GG.store.create().get(made[0]);
      T.ok(r.slip.photo, '紀錄要有 photo');
      T.deepEq(Object.keys(r.slip.photo).sort(), ['matchKind', 'ocr', 'recognizedAt'], 'photo 只有三個鍵');
      T.eq(r.slip.photo.matchKind, 'consistent', 'matchKind');
      T.deepEq(r.slip.photo.ocr, ocr, 'ocr 照存');
      T.ok(!isNaN(Date.parse(r.slip.photo.recognizedAt)), 'recognizedAt');
      T.eq(r.slip.slipId, 2, 'slipId');
      T.eq(r.slip.textSource, 'canonical', 'textSource');
      noPhotoInStorage(W, req.image.data);
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識 conflict：逐條列出矛盾點、籤號不填、沒有採用按鈕；並排以 class 標出不同的字；只讀到干支時候選分數為 null 也能顯示', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    const s3 = GG.qian.find('60jiazi', 'std-60', 3), s7 = GG.qian.find('60jiazi', 'std-60', 7), s9 = GG.qian.find('60jiazi', 'std-60', 9);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const lines = s7.lines.slice();
      lines[0] = '□' + Array.from(lines[0]).slice(1).join('');
      const ocr = ocrOf({ slipNumber: 2, ganzhi: s3.ganzhi, lines });
      fakeFetch(W, 200, { ocr, model: 'test' });
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識矛盾', 'qian', 'temple');
      await recognize(f);
      const m = GG.photo.match(ocr);
      T.eq(m.kind, 'conflict', '測試資料應為 conflict');
      T.ok(m.notes.length >= 2, '測試資料應有多條矛盾');
      T.ok(resultBox(f).textContent.indexOf(PT.results.conflict) >= 0, '結果說明');
      T.deepEq(noteTexts(f), m.notes, '矛盾點逐條列出（每條一行）');
      T.eq(q(f, '#qt-num').value, '', '籤號不填');
      T.ok(!q(f, '.qp-pick'), 'conflict 沒有採用按鈕');
      const side = q(f, '.qp-side[data-slip="7"]');
      T.ok(side, '要並排最接近的候選');
      const marks = side.querySelectorAll('.qp-diff');
      T.eq(marks.length, 1, '不同的字要標出');
      T.eq(marks[0].textContent, '□', '標出的是讀不到的那個字');
      T.ok(![...side.querySelectorAll('*')].some(x => x.getAttribute('style')), '不用 inline 樣式');
      // 再拍一張：只讀到干支
      const ocr2 = ocrOf({ ganzhi: s9.ganzhi });
      fakeFetch(W, 200, { ocr: ocr2, model: 'test' });
      await recognize(f, true);
      const m2 = GG.photo.match(ocr2);
      T.eq(m2.kind, 'conflict', '只讀到干支是 conflict');
      T.eq(m2.candidates[0].score, null, '候選分數為 null');
      T.deepEq(noteTexts(f), m2.notes, '換成新結果的說明');
      T.ok(q(f, '.qp-side[data-slip="9"]'), '只讀到干支也列出對應的那一首');
      T.ok(!q(f, '.qp-side[data-slip="7"]'), '舊結果要清掉');
      T.ok(q(f, '.qp-side[data-slip="9"]').textContent.indexOf(PT.noLines) >= 0, '沒有詩句時照實說');
      T.eq(q(f, '#qt-num').value, '', '籤號仍不填');
      T.eq(newIds(GG, before).length, 0, '辨識不該自動建立紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識 poemMatch：籤號不預填，候選按鈕標「由詩句比對推得」，點了才填；確認後紀錄 matchKind 為 poemMatch', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    const s5 = GG.qian.find('60jiazi', 'std-60', 5);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const ocr = ocrOf({ lines: s5.lines.slice() });
      fakeFetch(W, 200, { ocr, model: 'test' });
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識詩句比對', 'qian', 'temple');
      await recognize(f);
      const m = GG.photo.match(ocr);
      T.eq(m.kind, 'poemMatch', '測試資料應為 poemMatch');
      T.eq(q(f, '#qt-num').value, '', '點選前籤號不填');
      T.ok(resultBox(f).textContent.indexOf(PT.results.poemMatch) >= 0, '結果說明');
      T.ok(resultBox(f).textContent.indexOf(PT.fromPoem) >= 0, '標「由詩句比對推得」');
      T.deepEq([...W.document.querySelectorAll('.qp-pick')].map(b => +b.dataset.n), m.candidates.map(c => c.slipId), '每個候選一個按鈕');
      q(f, '.qp-pick[data-n="5"]').click();
      T.eq(q(f, '#qt-num').value, '5', '點了才填籤號');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '籤系六十甲子');
      T.ok(q(f, '#qt-version').textContent.indexOf(s5.lines[0]) >= 0, '顯示本工具版本');
      T.ok(!q(f, 'input[name="match"]:checked'), '「是否一致」不預選');
      T.eq(newIds(GG, before).length, 0, '點候選不建立紀錄');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '確認後建立一筆');
      const r = GG.store.create().get(made[0]);
      T.eq(r.slip.slipId, 5, 'slipId');
      T.eq(r.slip.photo.matchKind, 'poemMatch', 'matchKind');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識 other：籤系選其他、詩句填入自貼原文並標未確認，辨識稿經 escape；確認後存 photo', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const ocr = ocrOf({ traditionLabel: '觀音<i id="xss3">', lines: ['<b id="xss">測試詩句</b>第一行', '第二行內容'], temple: '測試寺' });
      fakeFetch(W, 200, { ocr, model: 'test' });
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識其他籤系', 'qian', 'temple');
      await recognize(f);
      const m = GG.photo.match(ocr);
      T.eq(m.kind, 'other', '測試資料應為 other');
      T.ok(resultBox(f).textContent.indexOf(PT.results.other) >= 0, '結果說明');
      T.deepEq(noteTexts(f), m.notes, 'notes 逐條');
      T.ok(q(f, 'input[name="trad"][value="other"]').checked, '籤系選其他');
      T.ok(q(f, '#qt-num-wrap').hidden, '其他籤系不需要籤號');
      T.eq(q(f, '#qt-text').value, ocr.lines.join('\n'), '詩句填入自貼原文');
      T.eq(q(f, '#qt-temple').value, '測試寺', '廟名預填');
      T.ok([...resultBox(f).querySelectorAll('.tag')].some(x => x.textContent === PT.unconfirmed), '標「未確認」');
      T.ok(!W.document.getElementById('xss') && !W.document.getElementById('xss3'), '辨識稿與 notes 不得成為 HTML');
      noHScroll(f, '辨識結果（other）');
      T.eq(newIds(GG, before).length, 0, '辨識不該自動建立紀錄');
      q(f, '#save').click();
      await waitFor(f, '.qian-user');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '確認後建立一筆');
      const r = GG.store.create().get(made[0]);
      T.eq(r.slip.tradition, null, 'tradition');
      T.eq(r.slip.userText, ocr.lines.join('\n'), 'userText');
      T.eq(r.slip.photo.matchKind, 'other', 'matchKind');
      T.ok(!W.document.getElementById('xss'), '判讀頁原文也不得成為 HTML');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識重新辨識：上一輪 other 預填的籤系「其他」，換成非 other 結果時還原六十甲子；使用者自己選的「其他」不動', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const other = ocrOf({ traditionLabel: '觀音', lines: ['測試詩句第一行', '第二行內容'] });
      fakeFetch(W, 200, { ocr: other, model: 'test' });
      q(f, '#enter').click();
      ask(f, '測試：重新辨識還原籤系', 'qian', 'temple', '60jiazi');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '起始籤系為六十甲子');
      await recognize(f);
      T.ok(q(f, 'input[name="trad"][value="other"]').checked, 'other 預填籤系「其他」');
      fakeFetch(W, 200, { ocr: ocrOf({ readable: false }), model: 'test' });
      await recognize(f, true);
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, 'unreadable：預填的「其他」要還原為六十甲子');
      T.ok(!q(f, '#qt-num-wrap').hidden, '籤號欄重新出現');
      T.eq(q(f, '#qt-text').value, '', '預填的自貼原文也清掉');
      // 使用者自己先選「其他」：辨識沒有改籤系，換結果時不該被還原
      pick(f, 'trad', 'other');
      fakeFetch(W, 200, { ocr: other, model: 'test' });
      await recognize(f, true);
      fakeFetch(W, 200, { ocr: ocrOf({ lines: GG.qian.find('60jiazi', 'std-60', 5).lines.slice() }), model: 'test' });
      await recognize(f, true);
      T.ok(q(f, 'input[name="trad"][value="other"]').checked, '使用者自己選的「其他」不動');
      T.eq(newIds(GG, before).length, 0, '辨識不該自動建立紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識 unreadable 與錯誤：429 顯示用量說明、表單不清空、可再送；unreadable 提示補拍且不動表單', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const calls = fakeFetch(W, 429, {});
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識讀不到', 'qian', 'temple');
      setVal(f, '#qt-num', '7');
      pick(f, 'match', 'yes');
      q(f, '#qp-start').click();
      q(f, '#qp-agree').click();
      await choosePhoto(f);
      (await waitFor(f, '#qp-send')).click();
      await until(() => q(f, '#qp-msg').textContent === PT.errors.quota);
      T.eq(calls.length, 1, '送出一次');
      T.ok(!q(f, '#qp-send').disabled, '錯誤後可以再送');
      T.eq(q(f, '#qt-num').value, '7', '表單不清空');
      T.ok(!shown(f, '#qt-photo-result'), '沒有結果');
      fakeFetch(W, 200, { ocr: ocrOf({ readable: false }), model: 'test' });
      q(f, '#qp-send').click();
      await waitFor(f, '#qp-again');
      T.ok(resultBox(f).textContent.indexOf(PT.results.unreadable) >= 0, '讀不到的說明');
      T.ok(resultBox(f).textContent.indexOf(PT.retakeTips) >= 0, '補拍提示');
      icons(f, ['cloud-sun'], '讀不到字的說明');
      T.eq(q(f, '#qt-num').value, '7', 'unreadable 不動表單');
      T.ok(!q(f, 'input[name="match"]:checked'), '重新辨識要清掉上一輪的「一致／不一致」');
      T.eq(newIds(GG, before).length, 0, '不該存下紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識：一問一席內的實體籤也能用，確認後紀錄有 photo 並記進席', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    const s2 = GG.qian.find('60jiazi', 'std-60', 2);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      const ss = GG.sessionStore.create();
      const s = GG.session.create({ question: '測試：席內拍照辨識', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'temple' }] });
      T.ok(ss.add(s).ok, '測試席沒有存入');
      const calls = fakeFetch(W, 200, { ocr: ocrOf({ slipNumber: 2, ganzhi: s2.ganzhi }), model: 'test' });
      q(f, '#logo').click();
      q(f, `[data-resume="${s.id}"]`).click();
      T.ok(q(f, '.seat') && q(f, '#qp-start'), '席內實體籤要有拍照辨識按鈕');
      await recognize(f);
      T.eq(q(f, '#qt-num').value, '2', '籤號預填');
      T.eq(newIds(GG, before).length, 0, '辨識不該自動建立紀錄');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '確認後建立一筆');
      T.eq(GG.store.create().get(made[0]).slip.photo.matchKind, 'consistent', 'matchKind');
      T.eq(ss.get(s.id).status, 'complete', '記進席');
      noPhotoInStorage(W, JSON.parse(calls[0].body).image.data);
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });

  // ───── 3d Task 6：求籤多籤系畫面與籤紙吉凶欄 ─────
  await T.check('首頁開場：取資料檔 ENTRY_TEXT.intro，新句「來體驗看看科學的盡頭」，不含「不是預言」「照見此刻的處境」', async () => {
    const f = await openApp();
    try {
      const E = f.contentWindow.GG.ENTRY_TEXT, blocks = [...f.contentWindow.document.querySelectorAll('.intro-block')];
      T.eq(blocks.length, E.intro.length, '開場段數');
      blocks.forEach((b, i) => T.eq(b.textContent, E.intro[i].join(''), '第 ' + (i + 1) + ' 段'));
      T.eq(blocks[1].querySelectorAll('br').length, 1, '新段落兩行');
      T.ok(blocks[1].textContent === '來體驗看看科學的盡頭，再決定你要怎麼走。', blocks[1].textContent);
      const t = q(f, '#app').textContent;
      T.ok(t.indexOf('不是預言') < 0 && t.indexOf('照見此刻的處境') < 0, '首頁不該再有舊句');
      T.eq(q(f, '.intro-motto').textContent, E.motto);
      noHScroll(f, '首頁');
    } finally { f.remove(); }
  });

  // 問事頁只勾求籤：選起卦方式與籤系後按下一步。
  const askQian = (f, question, optVal, trad) => {
    q(f, '#q').value = question;
    check(f, ['qian']);
    pick(f, 'opt-qian', optVal);
    if (trad) pick(f, 'qtrad', trad);
    q(f, '#next').click();
    if (q(f, '#force')) q(f, '#force').click();
  };

  await T.check('問事頁求籤列：籤系單選（關帝一百籤／六十甲子籤，預設關帝一百籤）與起卦方式並列；說明提兩套籤系', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    try {
      q(f, '#enter').click();
      const row = q(f, '.hs-method[data-m="qian"]');
      const radios = [...row.querySelectorAll('input[name="qtrad"]')];
      T.deepEq(radios.map(x => x.value), ['guandi100', '60jiazi']);
      T.deepEq(radios.map(x => x.closest('label').textContent.trim()), ['關帝一百籤', '六十甲子籤']);
      T.ok(radios[0].checked && !radios[1].checked, '預設關帝一百籤');
      T.eq(row.querySelector('.hs-name').textContent, '求籤');
      T.ok(/六十甲子籤/.test(row.textContent) && /關帝一百籤/.test(row.querySelector('.hs-good').textContent), '說明提兩套籤系');
      T.ok(!q(f, '.hs-method[data-m="jiaobei"] input[name="qtrad"]'), '其他方法沒有籤系');
      // 籤系一律由提問者自己選：說明在籤系單選下方；有「請 AI 建議」時補一句 AI 只挑方法
      const QT = GG.QIAN_TEXT;
      const notes = row.querySelectorAll('.hs-trad-note');
      T.eq(notes.length, 1, '求籤列有一行籤系說明');
      T.eq(notes[0].textContent, QT.traditionChoose + QT.traditionChooseAi, '預設有 AI 建議：說明含 AI 不替你選籤');
      T.ok(!q(f, '.hs-method:not([data-m="qian"]) .hs-trad-note'), '其他方法沒有籤系說明');
      const aiWas = GG.CONFIG.aiSuggest;
      try {
        GG.CONFIG.aiSuggest = false; // 只改 iframe 內的記憶體，檢查關閉 AI 建議時的說明
        q(f, '#logo').click();
        q(f, '#enter').click();
        T.eq(q(f, '.hs-method[data-m="qian"] .hs-trad-note').textContent, QT.traditionChoose, '無 AI 建議：只說請自行選擇');
      } finally { GG.CONFIG.aiSuggest = aiWas; }
      noHScroll(f, '問事頁');
    } finally { f.remove(); }
  });

  await T.check('線上求籤關帝一百籤：揭曉前只有籤號（無干支、無宮位、不讀籤詩資料）；聖筊後判讀頁列宮位、籤題、各來源等第附出處名、詩句異文；紀錄列帶籤系名稱', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, QT = GG.QIAN_TEXT;
    const before = idsOf(GG);
    const s88 = GG.qian.find('guandi100', 'std-100', 88), s99 = GG.qian.find('guandi100', 'std-100', 99);
    let reads = 0, calls = 0;
    const QIAN = GG.QIAN, find = GG.qian.find, snapshot = GG.qian.snapshot;
    const spyQIAN = new Proxy(QIAN, {
      get(t, k) { reads++; return t[k]; },
      has(t, k) { reads++; return k in t; },
      ownKeys(t) { reads++; return Reflect.ownKeys(t); },
      getOwnPropertyDescriptor(t, k) { reads++; return Reflect.getOwnPropertyDescriptor(t, k); }
    });
    try {
      // 第一支：位元組 87 → 第 88 籤，兩凸＝陰筊；重抽：位元組 98 → 第 99 籤，一平一凸＝聖筊。
      rigRandom(W, { 1: [[87], [98]], 2: [[0, 0], [1, 0]] });
      q(f, '#enter').click();
      askQian(f, '測試：關帝線上求籤', 'online', 'guandi100');
      T.ok(text(f).indexOf(QT.of('guandi100', 'calmOnline')) >= 0, '靜心頁用關帝的說明（不提干支）');
      T.ok(/關帝一百籤/.test(q(f, '.q-eyebrow') ? q(f, '.q-eyebrow').textContent : text(f)), '靜心頁標出籤系');
      Object.defineProperty(GG, 'QIAN', { configurable: true, enumerable: true, get() { return spyQIAN; } });
      GG.qian.find = function () { calls++; return find.apply(this, arguments); };
      GG.qian.snapshot = function () { calls++; return snapshot.apply(this, arguments); };
      q(f, '#start').click();
      const num = await waitFor(f, '#qn-number');
      T.ok(/第\s*88\s*籤/.test(num.textContent), '籤號：' + num.textContent);
      T.eq(q(f, '.qn-gz') ? q(f, '.qn-gz').textContent : '', '', '關帝揭曉前不顯示干支');
      T.ok(text(f).indexOf(s88.palace) < 0 && text(f).indexOf(s88.title) < 0, '揭曉前不顯示宮位與籤題');
      T.ok(text(f).indexOf(QT.of('guandi100', 'drawnHint')) >= 0, '提示用關帝文案');
      s88.lines.forEach(l => T.ok(html(f).indexOf(l) < 0, '揭曉前 DOM 出現詩句'));
      q(f, '#confirm').click();
      await waitFor(f, '#redraw');
      q(f, '#redraw').click();
      await waitFor(f, '#confirm');
      T.ok(/第\s*99\s*籤/.test(q(f, '#qn-number').textContent), '重抽後籤號');
      T.ok(q(f, '.qn-past') && q(f, '.qn-past').textContent.indexOf(QT.drawItem(1, 88, '', '陰筊')) >= 0, '抽籤經過不帶空括號');
      T.eq(reads, 0, '揭曉前讀了 GG.QIAN ' + reads + ' 次');
      T.eq(calls, 0, '揭曉前呼叫了 find／snapshot ' + calls + ' 次');
      Object.defineProperty(GG, 'QIAN', { configurable: true, enumerable: true, writable: true, value: QIAN });
      GG.qian.find = find; GG.qian.snapshot = snapshot;
      q(f, '#confirm').click();
      await waitFor(f, '#qian-poem');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '聖筊後存一筆');
      const r = GG.store.create().get(made[0]);
      T.eq(r.slip.tradition, 'guandi100'); T.eq(r.slip.version, 'std-100'); T.eq(r.slip.slipId, 99);
      T.deepEq(r.slip.draws.map(d => d.number), [88, 99]);
      T.eq(q(f, '.qian-slip h2').textContent, '關帝一百籤 第 99 籤', '重點標題不帶宮位：' + q(f, '.qian-slip h2').textContent);
      T.ok(q(f, '#zone-tech').textContent.indexOf('關帝一百籤 第 99 籤（癸壬）') >= 0, '技術細節裡標題括號放宮位');
      T.eq(q(f, '#qian-palace').textContent, s99.palace);
      T.eq(q(f, '#qian-title').textContent, s99.title);
      T.eq(q(f, '#qian-grades').textContent, '台灣好廟網：上吉；流年知否：上上', '各來源等第附出處名、不擇一');
      const t = text(f);
      [QT.of('guandi100', 'frame'), QT.of('guandi100', 'versionNote'), QT.of('guandi100', 'status').disputed, QT.gradesNote, QT.drawCount(2)]
        .forEach(s => T.ok(t.indexOf(s) >= 0, '判讀頁缺：' + s));
      T.ok(t.indexOf(QT.versionNote) < 0 && t.indexOf(QT.labels.wuxing) < 0 && t.indexOf('undefined') < 0, '關帝判讀頁不該有六十甲子的版本說明、五行方位或 undefined');
      T.eq(q(f, '#qian-variants').querySelectorAll('li').length, 2, '第 99 籤兩句異文');
      T.ok(!q(f, '#qian-paper'), '線上求籤沒有籤紙欄');
      noHScroll(f, '關帝判讀頁');
      q(f, '#hist').click();
      const row = q(f, `.row[data-id="${made[0]}"]`);
      T.ok(row && row.textContent.indexOf('求籤・線上求籤・關帝一百籤') >= 0 && row.textContent.indexOf('第 99 籤（癸壬）') >= 0, '紀錄列：' + (row && row.textContent));
      noHScroll(f, '紀錄頁');
    } finally {
      Object.defineProperty(GG, 'QIAN', { configurable: true, enumerable: true, writable: true, value: QIAN });
      GG.qian.find = find; GG.qian.snapshot = snapshot;
      cleanup(GG, before); f.remove();
    }
  });

  await T.check('線上求籤六十甲子籤（問事頁點選）：紀錄列與判讀頁時間列帶「六十甲子籤」', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG);
    try {
      rigRandom(W, { 1: [[4]], 2: [[1, 0]] });
      q(f, '#enter').click();
      askQian(f, '測試：六十甲子線上求籤帶籤系', 'online', '60jiazi');
      q(f, '#start').click();
      (await waitFor(f, '#confirm')).click();
      await waitFor(f, '#qian-poem');
      T.ok(q(f, '.times').textContent.indexOf('求籤・線上求籤・六十甲子籤') >= 0, '時間列：' + q(f, '.times').textContent);
      const id = newIds(GG, before)[0];
      T.eq(GG.store.create().get(id).slip.tradition, '60jiazi');
      q(f, '#hist').click();
      const row = q(f, `.row[data-id="${id}"]`);
      T.ok(row && row.textContent.indexOf('求籤・線上求籤・六十甲子籤') >= 0 && row.textContent.indexOf('第 5 籤（甲申）') >= 0, '紀錄列：' + (row && row.textContent));
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('實體籤關帝一百籤：籤系預選問事頁的選擇、籤號 1–100；籤紙兩欄（照籤紙寫、空行濾掉、超長擋下）；判讀頁標「籤紙所印」並 escape', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, QT = GG.QIAN_TEXT;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      askQian(f, '測試：關帝實體籤', 'temple', 'guandi100');
      T.deepEq([...W.document.querySelectorAll('input[name="trad"]')].map(x => x.value), ['guandi100', '60jiazi', 'other']);
      T.ok(q(f, 'input[name="trad"][value="guandi100"]').checked, '籤系預選關帝一百籤');
      T.eq(q(f, '#qt-num-label').textContent, QT.numberLabel(100));
      T.eq(q(f, '#qt-num').max, '100');
      T.ok(shown(f, '#qt-grade') && shown(f, '#qt-matters'), '籤紙兩欄要出現');
      T.eq(q(f, '#qt-paper-hint').textContent, QT.paperHint);
      T.eq(q(f, '#qt-matters').tagName, 'TEXTAREA', '事項判語多行');
      noHScroll(f, '關帝實體籤輸入頁');
      setVal(f, '#qt-num', '101');
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.numberInvalid(100), '101 超出範圍');
      setVal(f, '#qt-num', '5');
      const s5 = GG.qian.find('guandi100', 'std-100', 5);
      T.ok(q(f, '#qt-version').textContent.indexOf(QT.templeVersion(5, s5.palace)) >= 0 && q(f, '#qt-version').textContent.indexOf(s5.title) >= 0, '本工具版本列宮位與籤題');
      // 同一籤號換籤系：版本跟著換。
      pick(f, 'trad', '60jiazi');
      T.eq(q(f, '#qt-num-label').textContent, QT.numberLabel(60));
      T.ok(q(f, '#qt-version').textContent.indexOf(QT.templeVersion(5, GG.qian.find('60jiazi', 'std-60', 5).ganzhi)) >= 0, '換籤系後版本跟著換');
      pick(f, 'trad', 'guandi100');
      setVal(f, '#qt-num', '99');
      pick(f, 'match', 'yes');
      setVal(f, '#qt-grade', '一二三四五六七八九');
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.paperGradeInvalid, '吉凶超過 8 字擋下');
      setVal(f, '#qt-grade', ' 上上 ');
      setVal(f, '#qt-matters', Array.from({ length: 16 }, (_, i) => '事' + i).join('\n'));
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.paperMattersInvalid, '判語超過 15 則擋下');
      setVal(f, '#qt-matters', '一'.repeat(41));
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.paperMattersInvalid, '單則超過 40 字擋下');
      T.eq(newIds(GG, before).length, 0, '擋下時不存檔');
      setVal(f, '#qt-matters', '求財：秋冬可得\n\n   \n<b id="xm">婚姻</b>：可成\n');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '存一筆');
      const r = GG.store.create().get(made[0]);
      T.eq(r.slip.tradition, 'guandi100'); T.eq(r.slip.slipId, 99); T.eq(r.castMethod, 'manual');
      T.deepEq(r.slip.paper, { grade: '上上', matters: ['求財：秋冬可得', '<b id="xm">婚姻</b>：可成'] }, '空行濾掉、去頭尾空白');
      const p = q(f, '#qian-paper');
      T.ok(p, '判讀頁要有籤紙所印區');
      T.ok([...p.querySelectorAll('.tag')].some(x => x.textContent === QT.paperTag), '標「籤紙所印」');
      T.eq(q(f, '#qian-paper-grade').textContent, '上上');
      T.deepEq([...p.querySelectorAll('#qian-paper-matters li')].map(x => x.textContent), ['求財：秋冬可得', '<b id="xm">婚姻</b>：可成']);
      T.ok(!q(f, '#xm'), '判語要 escape');
      T.eq(q(f, '#qian-grades').textContent, '台灣好廟網：上吉；流年知否：上上', '實體籤一致時也列各來源等第');
      T.ok(q(f, '.times').textContent.indexOf('求籤・實體籤（手動輸入）・關帝一百籤') >= 0, '時間列帶籤系');
      noHScroll(f, '關帝實體籤判讀頁');
      // 六十甲子籤、籤紙留空：不寫 paper，判讀頁沒有籤紙區。
      q(f, '#new').click();
      askQian(f, '測試：六十甲子實體籤不填籤紙', 'temple', '60jiazi');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '預選問事頁所選的六十甲子籤');
      setVal(f, '#qt-num', '61');
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.numberInvalid(60), '六十甲子 61 超出範圍');
      setVal(f, '#qt-num', '2');
      pick(f, 'match', 'yes');
      setVal(f, '#qt-grade', '   ');
      setVal(f, '#qt-matters', '\n  \n');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const r2 = GG.store.create().get(newIds(GG, before).find(id => id !== made[0]));
      T.ok(!('paper' in r2.slip), '籤紙兩欄皆空時不寫 paper');
      T.ok(!q(f, '#qian-paper'), '沒有籤紙區');
      // 其他籤系也能記籤紙。
      q(f, '#new').click();
      askQian(f, '測試：其他籤系記籤紙', 'temple');
      pick(f, 'trad', 'other');
      setVal(f, '#qt-text', '別的籤第一句\n第二句');
      setVal(f, '#qt-grade', '下下');
      q(f, '#save').click();
      await waitFor(f, '.qian-user');
      T.eq(q(f, '#qian-paper-grade').textContent, '下下', '其他籤系也顯示籤紙所印');
      T.ok(!q(f, '#qian-paper-matters'), '沒有判語就不列判語');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('多法合參：求籤可選關帝一百籤；開席頁計畫帶籤系；席內抽關帝 61–100 號照記；合參請求帶宮位等新欄位', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    try {
      rigRandom(W, { 1: [[87]], 2: [[1, 0], [1, 0]] });
      q(f, '#enter').click();
      q(f, '#q').value = '測試：多法合參關帝籤';
      check(f, ['jiaobei', 'qian']);
      pick(f, 'opt-jiaobei', 'online'); pick(f, 'opt-qian', 'online'); pick(f, 'qtrad', 'guandi100');
      q(f, '#next').click();
      T.ok(q(f, '.hs-plan').textContent.indexOf('求籤・線上求籤・關帝一百籤') >= 0, '開席頁計畫：' + q(f, '.hs-plan').textContent);
      noHScroll(f, '開席頁');
      q(f, '#open').click();
      const sid = newSids(GG, sBefore)[0];
      const ss = GG.sessionStore.create();
      T.deepEq(ss.get(sid).plannedMethods.map(p => p.tradition), [undefined, 'guandi100'], '計畫記下籤系');
      q(f, '#start').click();
      (await waitFor(f, '#toss')).click();
      (await waitFor(f, '#seat-next')).click();
      T.ok(text(f).indexOf(GG.QIAN_TEXT.of('guandi100', 'calmOnline')) >= 0, '席內求籤說明依籤系');
      q(f, '#start').click();
      await waitFor(f, '#confirm');
      T.eq(ss.get(sid).castStarts[0].number, 88, '關帝 88 號記進席');
      q(f, '#confirm').click();
      await waitFor(f, '#qian-poem');
      const s = ss.get(sid);
      T.eq(s.status, 'complete');
      const recs = s.readingIds.map(id => GG.store.create().get(id));
      T.eq(recs[1].slip.tradition, 'guandi100');
      const req = GG.ai.buildSynthesisRequest(s, recs);
      const fq = req.methods[1].facts;
      T.eq(fq.tradition, '關帝一百籤'); T.eq(fq.palace, '壬辛'); T.eq(fq.title, GG.qian.find('guandi100', 'std-100', 88).title);
      T.eq(fq.grades.length, 2, '合參帶各來源等第');
      q(f, '#seat-next').click();
      T.ok(q(f, '.hs-card h3') && [...W.document.querySelectorAll('.hs-card h3')][1].textContent.indexOf('求籤・線上求籤・關帝一百籤') >= 0, '總結卡標題帶籤系');
      T.ok(text(f).indexOf('undefined') < 0, '總結頁不該有 undefined');
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });

  await T.check('多法合參：席內實體籤預選計畫的籤系；籤紙欄送進合參（paperGrade、paperMatters）', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    try {
      const ss = GG.sessionStore.create();
      const s = GG.session.create({ question: '測試：席內關帝實體籤', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'temple', tradition: 'guandi100' }] });
      T.ok(ss.add(s).ok, '測試席沒有存入');
      q(f, '#logo').click();
      q(f, `[data-resume="${s.id}"]`).click();
      T.ok(q(f, 'input[name="trad"][value="guandi100"]').checked, '預選計畫的籤系');
      setVal(f, '#qt-num', '1');
      pick(f, 'match', 'yes');
      setVal(f, '#qt-grade', '大吉');
      setVal(f, '#qt-matters', '功名：有');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const done = ss.get(s.id);
      T.eq(done.status, 'complete');
      const req = GG.ai.buildSynthesisRequest(done, done.readingIds.map(id => GG.store.create().get(id)));
      const fq = req.methods[0].facts;
      T.eq(fq.paperGrade, '大吉'); T.deepEq(fq.paperMatters, ['功名：有']); T.eq(fq.palace, '甲甲');
      q(f, '#seat-next').click();
      T.ok(q(f, '.hs-card h3').textContent.indexOf('求籤・實體籤（手動輸入）・關帝一百籤') >= 0, '總結卡：' + q(f, '.hs-card h3').textContent);
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });
  await T.check('多法合參：舊席計畫沒有籤系仍讀作六十甲子籤（選單關帝排前面也一樣）；席進度與總結卡標六十甲子籤', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG;
    const before = idsOf(GG), sBefore = sidsOf(GG);
    try {
      const ss = GG.sessionStore.create();
      const s = GG.session.create({ question: '測試：舊席沒有籤系', timezone: 'Asia/Taipei', plannedMethods: [{ id: 'qian', castOption: 'temple' }] });
      T.ok(ss.add(s).ok, '測試席沒有存入');
      T.eq(ss.get(s.id).plannedMethods[0].tradition, undefined, '測試席計畫不帶籤系');
      q(f, '#logo').click();
      q(f, `[data-resume="${s.id}"]`).click();
      T.deepEq([...W.document.querySelectorAll('input[name="trad"]')].map(x => x.value), ['guandi100', '60jiazi', 'other'], '選單顯示順序');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '沒有籤系的舊席計畫預選六十甲子籤');
      T.ok(!q(f, 'input[name="trad"][value="guandi100"]').checked, '不預選關帝一百籤');
      T.eq(q(f, '#qt-num').max, '60', '籤號上限隨六十甲子籤');
      T.ok(q(f, '.seat').textContent.indexOf('求籤・實體籤（手動輸入）・六十甲子籤') >= 0, '席進度：' + q(f, '.seat').textContent);
      setVal(f, '#qt-num', '2');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      T.eq(GG.store.create().get(ss.get(s.id).readingIds[0]).slip.tradition, '60jiazi');
      q(f, '#seat-next').click();
      T.ok(q(f, '.hs-card h3').textContent.indexOf('求籤・實體籤（手動輸入）・六十甲子籤') >= 0, '總結卡：' + q(f, '.hs-card h3').textContent);
    } finally { cleanup(GG, before); cleanupS(GG, sBefore); f.remove(); }
  });
  // ───── 3d Task 7：拍照辨識兩套籤系與籤紙吉凶 ─────
  await T.check('拍照辨識關帝一百籤 consistent：請求帶 ocrSchema:2；預填籤系、籤號、籤紙吉凶與判語；紀錄存 12 鍵 ocr 與 paper；各來源等第手機一個來源一行', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    const s88 = GG.qian.find('guandi100', 'std-100', 88);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      T.ok(!('TRADITION' in GG.uiQian) && !('VERSION' in GG.uiQian), 'GG.uiQian 不再帶相容常數');
      const ocr = ocrOf({ slipNumber: 88, palace: s88.palace, lines: s88.lines.slice(), traditionLabel: '關帝一百籤', slipTitle: s88.title,
        grade: '上吉', matters: ['求財：可得', '<b id="xg">婚姻</b>：可成'] });
      const calls = fakeFetch(W, 200, { ocr, model: 'test' });
      q(f, '#enter').click();
      ask(f, '測試：拍照辨識關帝一致', 'qian', 'temple', '60jiazi');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '起始籤系為六十甲子');
      await recognize(f);
      T.eq(JSON.parse(calls[0].body).ocrSchema, 2, '請求帶 ocrSchema:2');
      const m = GG.photo.match(ocr);
      T.eq(m.kind, 'consistent'); T.eq(m.tradition, 'guandi100');
      T.deepEq(noteTexts(f), m.notes, 'notes 逐條顯示');
      T.ok(q(f, 'input[name="trad"][value="guandi100"]').checked, '籤系預填關帝一百籤');
      T.eq(q(f, '#qt-num').value, '88', '籤號預填');
      T.eq(q(f, '#qt-num').max, '100', '籤號範圍隨籤系');
      T.eq(q(f, '#qt-grade').value, '上吉', '吉凶預填');
      T.eq(q(f, '#qt-matters').value, '求財：可得\n<b id="xg">婚姻</b>：可成', '判語預填，一行一則');
      T.ok(!W.document.getElementById('xg'), '判語不得成為 HTML');
      T.eq(q(f, '#qp-paper-filled').textContent, PT.paperFilled, '說明預填了籤紙兩欄、本工具沒有比對');
      T.ok(resultBox(f).textContent.indexOf('宮位' + s88.palace) >= 0 && resultBox(f).textContent.indexOf(s88.title) >= 0, '讀到的欄位列宮位與籤題');
      const side = q(f, '.qp-side[data-trad="guandi100"][data-slip="88"]');
      T.ok(side, '並排關帝第 88 籤');
      T.ok(side.textContent.indexOf(PT.sideTitle('關帝一百籤', 88)) >= 0 && side.textContent.indexOf(s88.lines[0]) >= 0, '並排標題寫籤系、有本工具原文');
      T.ok(q(f, '#qt-version').textContent.indexOf(s88.title) >= 0, '本工具版本列關帝第 88 籤');
      noHScroll(f, '辨識結果（關帝 consistent）');
      pick(f, 'match', 'yes');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const made = newIds(GG, before);
      T.eq(made.length, 1, '確認後建立一筆');
      const r = GG.store.create().get(made[0]);
      T.eq(r.slip.tradition, 'guandi100'); T.eq(r.slip.slipId, 88); T.eq(r.slip.textSource, 'canonical');
      T.deepEq(r.slip.photo.ocr, ocr, 'ocr 存 12 鍵');
      T.eq(Object.keys(r.slip.photo.ocr).length, 12);
      T.deepEq(r.slip.paper, { grade: '上吉', matters: ['求財：可得', '<b id="xg">婚姻</b>：可成'] }, '預填的籤紙兩欄存進 paper');
      const items = [...q(f, '#qian-grades').querySelectorAll('.qg-item')];
      T.eq(items.length, s88.grades.length, '一個來源一個 span');
      T.ok(items.every(x => W.getComputedStyle(x).display === 'block'), '手機寬度一個來源一行');
      T.eq(q(f, '#qian-grades').textContent, '台灣好廟網：上吉；流年知否：上吉', '文字照舊以「；」相連');
      noHScroll(f, '關帝判讀頁（拍照）');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('拍照辨識重新辨識（3d）：預填的籤系、籤號、吉凶、判語沒改過就清掉並還原；使用者改過的不動；61–100、1–60 只讀到籤號、關帝 poemMatch 的畫面', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, PT = GG.PHOTO_TEXT;
    const before = idsOf(GG);
    const g12 = GG.qian.find('guandi100', 'std-100', 12), g5 = GG.qian.find('guandi100', 'std-100', 5);
    try {
      GG.CONFIG.aiSlipPhoto = true;
      fakeFetch(W, 200, { ocr: ocrOf({ slipNumber: 12, palace: g12.palace, grade: '中平', matters: ['求財：守舊'] }), model: 'test' });
      q(f, '#enter').click();
      ask(f, '測試：拍照重新辨識兩套籤系', 'qian', 'temple', '60jiazi');
      await recognize(f);
      T.ok(q(f, 'input[name="trad"][value="guandi100"]').checked, '預填關帝');
      T.eq(q(f, '#qt-num').value, '12'); T.eq(q(f, '#qt-grade').value, '中平'); T.eq(q(f, '#qt-matters').value, '求財：守舊');
      setVal(f, '#qt-grade', '中吉'); // 使用者改過
      fakeFetch(W, 200, { ocr: ocrOf({ readable: false }), model: 'test' });
      await recognize(f, true);
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, '預填的籤系還原為原本的六十甲子');
      T.eq(q(f, '#qt-num').value, '', '預填的籤號清掉');
      T.eq(q(f, '#qt-grade').value, '中吉', '使用者改過的吉凶不動');
      T.eq(q(f, '#qt-matters').value, '', '預填的判語清掉');
      T.ok(!q(f, '#qp-paper-filled'), '這次沒有預填籤紙');
      // 61–100 只讀到籤號：conflict，並排關帝該首僅供參考，籤號不填
      const o77 = ocrOf({ slipNumber: 77 });
      fakeFetch(W, 200, { ocr: o77, model: 'test' });
      await recognize(f, true);
      T.deepEq(noteTexts(f), GG.photo.match(o77).notes);
      T.ok(q(f, '.qp-side[data-trad="guandi100"][data-slip="77"]'), '列關帝第 77 籤');
      T.eq(W.document.querySelectorAll('.qp-side').length, 1);
      T.eq(q(f, '#qt-num').value, ''); T.ok(!q(f, '.qp-pick'), 'conflict 沒有採用按鈕');
      T.ok(q(f, 'input[name="trad"][value="60jiazi"]').checked, 'conflict 不動籤系');
      // 1–60 只讀到籤號：兩套的同號都並排供參考
      fakeFetch(W, 200, { ocr: ocrOf({ slipNumber: 12 }), model: 'test' });
      await recognize(f, true);
      T.ok(q(f, '.qp-side[data-trad="60jiazi"][data-slip="12"]') && q(f, '.qp-side[data-trad="guandi100"][data-slip="12"]'), '兩套第 12 籤都並排');
      // 關帝 poemMatch：候選按鈕帶籤系，點了才填籤系與籤號
      const og = ocrOf({ lines: g5.lines.slice() });
      fakeFetch(W, 200, { ocr: og, model: 'test' });
      await recognize(f, true);
      T.eq(q(f, '#qt-num').value, '', '點選前不填');
      const b = q(f, '.qp-pick[data-trad="guandi100"][data-n="5"]');
      T.ok(b && b.textContent === PT.pick('關帝一百籤', 5), '候選按鈕寫籤系');
      b.click();
      T.ok(q(f, 'input[name="trad"][value="guandi100"]').checked, '點了才填籤系');
      T.eq(q(f, '#qt-num').value, '5');
      T.eq(q(f, '#qp-picked').textContent, PT.picked('關帝一百籤', 5));
      T.ok(q(f, '#qt-version').textContent.indexOf(g5.lines[0]) >= 0, '顯示關帝第 5 籤');
      T.eq(newIds(GG, before).length, 0, '辨識不該自動建立紀錄');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('籤紙兩欄送出：tab 換成空白；其他控制字元給專屬訊息並聚焦該欄；#qt-grade maxlength 取 GG.reading.GRADE_MAX', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, QT = GG.QIAN_TEXT, R = GG.reading;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      askQian(f, '測試：籤紙特殊字元', 'temple', 'guandi100');
      T.eq(q(f, '#qt-grade').getAttribute('maxlength'), String(R.GRADE_MAX));
      setVal(f, '#qt-num', '5');
      pick(f, 'match', 'yes');
      setVal(f, '#qt-grade', '上\u0001上');
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.paperGradeBadChar, '吉凶有控制字元');
      T.eq(W.document.activeElement, q(f, '#qt-grade'), '聚焦吉凶欄');
      setVal(f, '#qt-grade', '上\t上');
      setVal(f, '#qt-matters', '求財\t秋冬可得\n婚姻\u202E可成');
      q(f, '#save').click();
      T.eq(q(f, '#qt-msg').textContent, QT.paperMattersBadChar, '判語有 bidi 控制字元');
      T.eq(W.document.activeElement, q(f, '#qt-matters'), '聚焦判語欄');
      T.eq(newIds(GG, before).length, 0, '擋下時不存檔');
      setVal(f, '#qt-matters', '求財\t秋冬可得\n\t\n婚姻：可成');
      q(f, '#save').click();
      await waitFor(f, '#qian-poem');
      const r = GG.store.create().get(newIds(GG, before)[0]);
      T.deepEq(r.slip.paper, { grade: '上 上', matters: ['求財 秋冬可得', '婚姻：可成'] }, 'tab 換成空白、只有 tab 的行濾掉');
    } finally { cleanup(GG, before); f.remove(); }
  });
  // ───── 3d Task 8：判讀頁 frame 定稿；畫面與載入的程式不含免責舊句 ─────
  const OLD_LINES = ['不是預言', '不是必然結果', '不附白話解說與吉凶等第', '參考角度', '非預言'];
  await T.check('本機載入的程式檔不含免責舊句（不是預言、不是必然結果、不附白話解說與吉凶等第、參考角度）', async () => {
    const refs = (await localRefs()).filter(u => /\.js(\?|$)/.test(u));
    T.ok(refs.length >= 10, '找到的本機程式檔太少：' + refs.length);
    for (const u of refs) {
      const src = await (await fetch('../' + u, { cache: 'no-store' })).text();
      OLD_LINES.forEach(s => T.ok(src.indexOf(s) < 0, u + ' 仍有：' + s));
    }
  });
  await T.check('判讀頁 frame 定稿：六爻、梅花、擲筊照設計文件 §8；六十甲子籤與關帝一百籤同句；自貼原文只講照錄原文；畫面不含免責舊句', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, QT = GG.QIAN_TEXT, R = GG.reading;
    const before = idsOf(GG);
    const now = new Date().toISOString();
    const base = o => Object.assign({ question: '測試：判讀頁文案定稿', askedAt: now, castAt: now, timezone: 'Asia/Taipei', now }, o);
    const COIN = { 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
    const user = '廟裡的詩第一句\n第二句';
    try {
      const cases = [
        ['六爻', R.create(base({ castMethod: 'crypto', coins: [9, 7, 7, 8, 8, 8].map(v => COIN[v].slice()) })), '以下依傳統易學框架解讀；之卦是事情的趨向。'],
        ['梅花', R.createMeihua(base({ meihuaInput: { method: 'numbers', numbers: [12, 34] } })), '以下依傳統易學框架解讀；變卦是趨向，體用生克是古人斷事的依據。'],
        ['擲筊', R.createJiaobei(base({ castMethod: 'manual', toss: GG.jiaobei.fromResult('yin') })), '以下照錄傳統對這個結果的說法。'],
        ['六十甲子籤', R.createQian(base({ qian: { mode: 'temple', tradition: '60jiazi', slipId: 2, matches: true } })), '以下照錄籤詩原文與對校狀態。'],
        ['關帝一百籤', R.createQian(base({ qian: { mode: 'temple', tradition: 'guandi100', slipId: 1, matches: true } })), '以下照錄籤詩原文與對校狀態。'],
        ['六十甲子籤自貼原文', R.createQian(base({ qian: { mode: 'temple', tradition: '60jiazi', slipId: 2, matches: false, userText: user } })), QT.userFrame],
        ['關帝一百籤自貼原文', R.createQian(base({ qian: { mode: 'temple', tradition: 'guandi100', slipId: 1, matches: false, userText: user } })), QT.userFrame],
        ['其他籤系自貼原文', R.createQian(base({ qian: { mode: 'temple', tradition: null, userText: user } })), QT.userFrame]
      ];
      T.eq(QT.userFrame, '以下照錄你貼上的原文。');
      cases.forEach(c => T.ok(GG.store.create().add(c[1]).ok, c[0] + ' 存檔'));
      for (const [name, r, frame] of cases) {
        q(f, '#hist').click();
        q(f, '.row[data-id="' + r.id + '"]').click();
        const fn = await waitFor(f, '.frame-note');
        T.eq(fn.textContent, frame, name + ' 判讀頁 frame');
        const t = text(f);
        OLD_LINES.forEach(s => T.ok(t.indexOf(s) < 0, name + ' 判讀頁仍有：' + s));
      }
    } finally { cleanup(GG, before); f.remove(); }
  });
  // ───── 分享圖卡（2026-12-02）─────
  await T.check('index.html 載入 core/share.js 與 ui-share.js，且在 app.js 之前', async () => {
    const files = (await localRefs()).map(u => u.replace(/\?.*$/, '')).filter(u => /\.js$/.test(u));
    const before = (a, b) => T.ok(files.indexOf(a) >= 0 && files.indexOf(a) < files.indexOf(b), a + ' 要在 ' + b + ' 之前');
    before('core/methods.js', 'core/share.js');
    before('core/share.js', 'app.js');
    before('ui-share.js', 'app.js');
  });
  const shareImg = async (f, ms = 8000) => {
    const img = await waitFor(f, '#share-img');
    const t0 = Date.now();
    while (!(img.getAttribute('src') && img.complete && img.naturalWidth > 0)) {
      if (Date.now() - t0 > ms) throw new Error('圖卡預覽沒有畫出來');
      await new Promise(r => setTimeout(r, 50));
    }
    return img;
  };
  await T.check('分享圖卡：四種判讀頁與合參頁有按鈕；預覽 1080×1350、問題預設不勾、不支援分享時只能下載、不送網路請求', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, S = GG.SHARE_TEXT;
    const rs = GG.store.create(), ss = GG.sessionStore.create();
    const made = [], sids = [];
    let calls = 0;
    const origFetch = W.fetch;
    W.fetch = function () { calls++; return origFetch.apply(this, arguments); };
    Object.defineProperty(W.navigator, 'canShare', { value: undefined, configurable: true });
    try {
      const base = { question: '測試：分享圖卡 ' + Date.now(), castAt: '2026-12-01T04:00:00Z', timezone: 'Asia/Taipei' };
      const COIN = { 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
      const recs = [
        GG.reading.create(Object.assign({ castMethod: 'crypto', coins: [9, 7, 7, 8, 8, 8].map(v => COIN[v].slice()) }, base)),
        GG.reading.createMeihua(Object.assign({ meihuaInput: { method: 'numbers', numbers: [12, 34] } }, base)),
        GG.reading.createJiaobei(Object.assign({ castMethod: 'crypto', toss: { result: 'sheng', pieces: ['flat', 'round'] } }, base)),
        GG.reading.createQian(Object.assign({ qian: { mode: 'temple', tradition: 'guandi100', slipId: 99, matches: true } }, base))
      ];
      recs.forEach(r => { T.ok(rs.add(r).ok, '測試紀錄沒有存入'); made.push(r.id); });
      for (const r of recs) {
        q(f, '#logo').click(); q(f, '#hist').click();
        q(f, `.row[data-id="${r.id}"]`).click();
        const b = await waitFor(f, '#share');
        T.eq(b.textContent, S.button, GG.methods.methodOf(r) + ' 按鈕文字');
        b.click();
        const img = await shareImg(f);
        T.eq(img.naturalWidth, 1080, '寬'); T.eq(img.naturalHeight, 1350, '高');
        T.ok(!q(f, '#share-q').checked, '問題預設不勾');
        T.ok(q(f, '#share-go').hidden, '不支援檔案分享時不出現「分享」');
        T.ok(!q(f, '#share-dl').disabled, '可以下載');
        T.ok(q(f, '#share-msg').hidden, '沒有錯誤訊息');
        const first = img.getAttribute('src');
        q(f, '#share-q').click();
        const t0 = Date.now();
        while (img.getAttribute('src') === first && Date.now() - t0 < 5000) await new Promise(x => setTimeout(x, 50));
        T.ok(img.getAttribute('src') !== first, '勾選問題後重畫');
        noHScroll(f, '分享預覽');
        q(f, '#share-close').click();
        T.ok(!q(f, '#share-panel'), '收起後面板消失');
      }
      const s = GG.session.create({ question: base.question, timezone: 'Asia/Taipei', plannedMethods: [{ id: 'meihua', castOption: 'numbers' }] });
      const r2 = GG.reading.createMeihua(Object.assign({ meihuaInput: { method: 'numbers', numbers: [5, 9] }, sessionId: s.id }, base));
      T.ok(rs.add(r2).ok && ss.add(s).ok, '測試席沒有存入'); made.push(r2.id); sids.push(s.id);
      T.ok(ss.attachReading(s.id, r2.id, 'meihua').ok);
      q(f, '#logo').click(); q(f, '#hist').click();
      q(f, '[data-sid="' + s.id + '"]').click();
      (await waitFor(f, '#sshare')).click();
      const img = await shareImg(f);
      T.eq(img.naturalWidth, 1080, '合參圖卡寬');
      const imgs = [...f.contentDocument.querySelectorAll('#share-imgs .share-img')];
      T.eq(imgs.length, 2, '合參分成總覽一張＋梅花一張');
      T.ok(!q(f, '#share-count').hidden, '多張時說明張數');
      noHScroll(f, '合參多張預覽');
      T.eq(calls, 0, '產圖過程不該送出網路請求');
    } finally {
      W.fetch = origFetch;
      made.forEach(id => rs.remove(id));
      sids.forEach(id => ss.remove(id));
      f.remove();
    }
  });
  await T.check('分享圖卡換行：行首不放標點、超過行數補「…」', () => {
    const wl = window.GG.shareUI ? window.GG.shareUI.wrapLines : null;
    T.ok(wl, '測試頁要載入 ui-share.js');
    if (!wl) return;
    const m = s => Array.from(s).length * 10;
    T.deepEq(wl(m, '一二三四五六', 30, 0), ['一二三', '四五六']);
    T.deepEq(wl(m, '一二三，四五', 30, 0), ['一二三，', '四五'], '逗號不放行首');
    T.deepEq(wl(m, '一二三四五六七八九', 30, 2), ['一二三', '四五…']);
  });

  // ───── 2b「你和這件事」（取用神）：問事頁三個選單、判讀頁兩區區塊、起卦後補標 ─────
  // 線上擲古錢擲滿六爻，停在「看卦象」。
  const castSix = async f => {
    q(f, '#start').click();
    for (let i = 0; i < 6; i++) {
      await until(() => { const b = q(f, '#toss'); return b && !b.disabled && q(f, '.q-eyebrow').textContent.indexOf('（' + i + '/6）') >= 0; });
      q(f, '#toss').click();
    }
    await until(() => q(f, '#toss') && /看卦象/.test(q(f, '#toss').textContent) && !q(f, '#toss').disabled);
  };
  const noRetryButton = (f, where) => {
    const bs = [...f.contentWindow.document.querySelectorAll('button')];
    T.ok(!bs.some(b => /再問一次|重新起卦/.test(b.textContent)), where + ' 不該有「再問一次」「重新起卦」按鈕');
  };
  // 從首頁點進紀錄判讀頁
  const openRecord = (f, id) => { q(f, '#logo').click(); q(f, '#hist').click(); q(f, `.row[data-id="${id}"]`).click(); };
  const YS_COIN = { 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3] };
  const ysBase = () => ({ question: '測試：2b 你和這件事 ' + Date.now(), castAt: '2026-12-01T04:00:00Z', timezone: 'Asia/Taipei',
    castMethod: 'crypto', coins: [9, 7, 7, 8, 8, 8].map(v => YS_COIN[v].slice()) });

  await T.check('2b 問事頁：只勾六爻才有「你和這件事」三個選單（預設不指定、逐題出現、確認句與提醒）；選收入起卦存快照；判讀頁白話區與原文區的區塊', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, YT = GG.YONGSHEN.text;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      q(f, '#q').value = '測試：2b 收入 ' + Date.now();
      check(f, ['liuyao']);
      pick(f, 'opt-liuyao', 'coins');
      pick(f, 'm', 'crypto');
      T.ok(shown(f, '#ys') && q(f, '#ys legend').textContent === YT.askTitle, '只勾六爻要有選單區，標題取 askTitle');
      T.eq(q(f, '#ys-note').getAttribute('aria-live'), 'polite', '提醒會被讀出');
      T.ok(q(f, '[data-solo="liuyao"]').contains(q(f, '#ys')), '選單放在六爻的單卦選項裡');
      T.eq(q(f, '#ys-who').value, 'none', '預設不指定');
      T.ok(!shown(f, '#ys-topic') && !shown(f, '#ys-detail'), '不指定時後兩題收起');
      T.eq(q(f, '#ys-sum').textContent, '', '不指定時沒有確認句');
      T.ok(q(f, '#ys').textContent.indexOf('用神') < 0, '問事頁不出現「用神」');
      pick(f, 'opt-liuyao', 'yarrow');
      T.ok(shown(f, '#ys'), '蓍草也有選單');
      pick(f, 'opt-liuyao', 'coins');
      check(f, ['liuyao', 'meihua']);
      T.ok(!shown(f, '#ys'), '勾兩種時沒有選單');
      check(f, ['liuyao']);
      setVal(f, '#ys-who', 'self');
      T.ok(shown(f, '#ys-topic') && !shown(f, '#ys-detail'), '選「我自己的事」後出現第二題');
      T.eq(q(f, '#ys-sum').textContent, YT.incomplete, '還沒選完要提示');
      setVal(f, '#ys-topic', 'love');
      T.ok(shown(f, '#ys-detail'), '感情要第三題');
      T.eq([...q(f, '#ys-detail').options].filter(o => o.value).map(o => o.value).join(','), 'm,f,x', '感情第三題三選一');
      setVal(f, '#ys-topic', 'health');
      T.ok(!shown(f, '#ys-detail'), '健康沒有第三題');
      T.ok(q(f, '#ys').textContent.indexOf(YT.healthNote) >= 0, '健康要加不能取代醫療');
      setVal(f, '#ys-who', 'other');
      T.eq(q(f, '#ys-topic').value, '', '換第一題要清掉第二題');
      T.ok(q(f, '#ys').textContent.indexOf(YT.selfAskNote) >= 0, '替某人問要加親占提醒');
      setVal(f, '#ys-who', 'party');
      T.ok(!shown(f, '#ys-topic') && !shown(f, '#ys-detail'), '外人、單位沒有第二題');
      T.eq(q(f, '#ys-sum').textContent, YT.confirm(GG.yongshen.ruleOf('YS-PARTY').subject), '外人、單位的確認句');
      setVal(f, '#ys-who', 'self');
      setVal(f, '#ys-topic', 'money');
      const rule = GG.yongshen.ruleOf('YS-MONEY');
      T.eq(q(f, '#ys-sum').textContent, YT.confirm(rule.subject), '收入的確認句');
      noHScroll(f, '問事頁（你和這件事）');
      q(f, '#next').click();
      if (q(f, '#force')) q(f, '#force').click();
      await castSix(f);
      const made = newIds(GG, before);
      T.eq(made.length, 1, '起卦存一筆');
      const r = GG.store.create().get(made[0]);
      T.deepEq(r.yongshen && r.yongshen.choice, { who: 'self', topic: 'money' }, '紀錄存選擇');
      T.eq(r.yongshen.result && r.yongshen.result.ruleId, 'YS-MONEY', '紀錄存取用神快照');
      const res = r.yongshen.result;
      q(f, '#toss').click();
      const zp = q(f, '#zone-plain'), zo = q(f, '#zone-orig'), key = q(f, '#ys-key');
      T.ok(key && zp.contains(key), '「你和這件事」在白話區');
      T.ok(q(f, '.ly-key').compareDocumentPosition(key) & 4, '在卦名重點之後');
      T.ok(key.compareDocumentPosition(q(f, '#diagram')) & 4, '在圖說之前');
      T.eq(key.querySelector('h3').textContent.indexOf(YT.blockTitle), 0, '標題取 blockTitle');
      ['.ys-you', '.ys-it', '.ys-half'].forEach(s => T.ok(key.querySelector(s), '缺 ' + s));
      // 藏著的爻只標位置、不寫生剋句（擲出來的卦是亂數，收入可能落在伏神）
      T.eq(!!key.querySelector('.ys-rel'), res.found === 'primary' || res.found === 'changed', '看得到的爻才有生剋句');
      T.eq(key.querySelectorAll('.ys-it').length, res.found === 'none' ? 1 : res.picked.length, '每個取出的爻一行');
      T.ok(key.querySelector('.ys-it').textContent.indexOf(rule.subject) >= 0, '稱呼用 subject');
      if (res.relations.length && key.querySelector('.ys-rel')) T.ok(key.querySelector('.ys-rel').textContent.indexOf(YT.relations[res.relations[0].type]) === 0, '關係句取 relations 文案');
      const shownSec = res.secondary.filter(s => res.picked.indexOf(s.position) < 0);
      T.eq(key.querySelectorAll('.ys-also').length, shownSec.length, '一起標的爻各一行（和標出的爻同一爻的不重列）');
      T.eq(key.querySelector('.ys-half').textContent, YT.halfNote, '固定的只看生剋句');
      T.ok(zp.textContent.indexOf('用神') < 0 && zp.textContent.indexOf('伏神') < 0, '白話區不出現「用神」「伏神」');
      T.ok(!q(f, '#ys-add') && !q(f, '#ys-added'), '起卦前選的不顯示補標與補標標籤');
      // 2b-2：旗標開（預設）時改成逐則標示，不出現整區說明；旗標關的情況在本測試最後驗
      T.ok(!q(f, '#ys-ai-note'), '旗標開：不出現整區的 AI 說明');
      const rb = q(f, '#ys-rule');
      T.ok(rb && zo.contains(rb), '規則區在原文區');
      T.ok(rb.textContent.indexOf(YT.ruleTitle) >= 0 && rb.textContent.indexOf(rule.plain) >= 0, '規則區有標題與白話規則');
      T.eq(rb.querySelector('.ys-standing') && rb.querySelector('.ys-standing').textContent, YT.standing[rule.standing], '學理狀態標籤');
      T.eq(rule.status, 'pending', '前提：收入這條還有引文沒對過刻本');
      T.eq(rb.querySelector('.ys-status .ys-col') && rb.querySelector('.ys-status .ys-col').textContent, YT.statusLabel.pending, '對校狀態標籤取資料檔文案');
      T.ok(rb.textContent.indexOf('已查證') < 0 && rb.textContent.indexOf('待查證') < 0, '不用共用的查證字樣');
      T.ok(rb.textContent.indexOf(rule.quotes[0].text) >= 0, '列出引文原文');
      if (rule.others.length) T.ok(rb.textContent.indexOf(YT.othersTitle) >= 0 && rb.textContent.indexOf(rule.others[0].text) >= 0, '其他說法');
      const tech = q(f, '#zone-tech');
      T.ok(tech.contains(q(f, '#ys-tech')) && ['yongshen-v1', 'YS-MONEY', res.pickedBy].every(s => q(f, '#ys-tech').textContent.indexOf(s) >= 0), '技術細節列規則集、規則 id、取法');
      const prim = res.found === 'primary' ? res.picked.length : 0;
      T.eq(W.document.querySelectorAll('#najia tr.ys-row').length, prim, '納甲表標出取出的那幾列');
      noRetryButton(f, '判讀頁');
      diagram(f, GG, r, '.ly-key', '判讀頁（你和這件事）');
      noHScroll(f, '判讀頁（你和這件事）');
      tech.open = true;
      noHScroll(f, '判讀頁（你和這件事，展開技術細節）');
      // 旗標關（aiSendYongshen 不為 true）：維持 2b 的整區說明
      GG.CONFIG.aiSendYongshen = false;
      openRecord(f, r.id);
      const note = q(f, '#ys-ai-note');
      T.ok(note && note.textContent === YT.aiNotYet && (note.compareDocumentPosition(q(f, '#ai')) & 4), '旗標關：AI 區上方說明 AI 還沒參考');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('2b 問事頁：返回修改帶回三個選單；少第三題照常起卦但不標；判讀頁補標一次（起卦後才標），再補回 exists', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, YT = GG.YONGSHEN.text;
    const before = idsOf(GG);
    try {
      q(f, '#enter').click();
      q(f, '#q').value = '測試：2b 返回修改 ' + Date.now();
      check(f, ['liuyao']);
      pick(f, 'opt-liuyao', 'coins');
      pick(f, 'm', 'crypto');
      setVal(f, '#ys-who', 'other');
      setVal(f, '#ys-topic', 'spouse');
      setVal(f, '#ys-detail', 'f');
      q(f, '#next').click();
      if (q(f, '#force')) q(f, '#force').click();
      T.ok(q(f, '#start'), '進靜心頁');
      q(f, '#back').click();
      T.eq(q(f, '#ys-who').value, 'other', '帶回第一題');
      T.eq(q(f, '#ys-topic').value, 'spouse', '帶回第二題');
      T.eq(q(f, '#ys-detail').value, 'f', '帶回第三題');
      T.ok(shown(f, '#ys-topic') && shown(f, '#ys-detail'), '帶回後顯示後兩題');
      setVal(f, '#ys-who', 'self');
      setVal(f, '#ys-topic', 'love');
      T.eq(q(f, '#ys-sum').textContent, YT.incomplete, '少第三題要提示');
      q(f, '#next').click();
      if (q(f, '#force')) q(f, '#force').click();
      T.ok(q(f, '#start'), '少第三題不擋起卦');
      await castSix(f);
      const made = newIds(GG, before);
      T.eq(made.length, 1, '起卦存一筆');
      const st = GG.store.create();
      T.ok(!('yongshen' in st.get(made[0])), '不完整的選擇不存');
      q(f, '#toss').click();
      const add = q(f, '#ys-add');
      T.ok(add && q(f, '#ys-key').contains(add) && add.textContent === YT.addEntry, '沒選的紀錄有補標入口');
      T.ok(!q(f, '#ys-ai-note') && !q(f, '#ys-rule'), '沒有結果時沒有 AI 說明與規則區');
      T.ok(!shown(f, '#ysb-who'), '按下前不展開選單');
      add.click();
      T.ok(shown(f, '#ysb-who') && shown(f, '#ysb-save'), '按下後就地展開');
      q(f, '#ysb-save').click();
      T.ok(q(f, '#ysb-msg').textContent.length > 0, '沒選就存要說明');
      T.ok(!st.get(made[0]).yongshenBackfill, '沒選不存');
      setVal(f, '#ysb-who', 'party');
      T.eq(q(f, '#ysb-msg').textContent, '', '選了之後清掉剛才的提示');
      T.eq(q(f, '#ysb-sum').textContent, YT.confirm(GG.yongshen.ruleOf('YS-PARTY').subject), '補標也有確認句');
      T.eq(q(f, '#ysb').getAttribute('aria-label'), YT.addFormLabel, '補標選單有名稱');
      T.ok(YT.addFormLabel && YT.addFormLabel.indexOf('用神') < 0, '補標選單名稱不出現「用神」');
      T.eq(q(f, '#ysb-note').getAttribute('aria-live'), 'polite', '補標提醒會被讀出');
      q(f, '#ysb-save').click();
      T.eq(W.document.activeElement, q(f, '#ys-key'), '存好後焦點移到「你和這件事」');
      const r = st.get(made[0]);
      T.ok(r.yongshenBackfill && r.yongshenBackfill.choice.who === 'party' && r.yongshenBackfill.result.ruleId === 'YS-PARTY', '補標存選擇與快照');
      T.ok(q(f, '#ys-added') && q(f, '#ys-added').textContent === YT.addedTag, '補標的標「起卦後才標」');
      T.ok(!q(f, '#ys-add'), '補標後不再有入口');
      T.ok(q(f, '#ys-key .ys-it') && q(f, '#ys-rule'), '補標後顯示結果與規則');
      T.eq(st.addYongshenBackfill(r.id, { choice: { who: 'party' }, result: null }).error, 'exists', '再補回 exists');
      noRetryButton(f, '補標後判讀頁');
      noHScroll(f, '補標後判讀頁');
    } finally { cleanup(GG, before); f.remove(); }
  });

  await T.check('2b 判讀頁：手寫結果驗兩現分不出來、伏神、規則已改版；沒有排盤只顯示提示、不給補標', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, Y = GG.YONGSHEN, YT = Y.text;
    const st = GG.store.create(), made = [];
    const POS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
    try {
      const mk = () => { const r = GG.reading.create(ysBase()); T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id); return r; };
      // 兩現分不出來：取兩個非世爻的本卦爻
      const r1 = mk();
      const ls = r1.najia.lines.filter(l => !l.shi).slice(0, 2);
      const shiL = r1.najia.lines.find(l => l.shi);
      const cand = l => ({ where: 'primary', position: l.position, relative: l.relative, stem: l.stem, branch: l.branch, element: l.element, moving: false, shi: false, ying: !!l.ying });
      const multi = { ruleSetVersion: 'yongshen-v1', choice: { who: 'other', topic: 'elder' }, ruleId: 'YS-KIN-ELDER',
        target: { kind: 'relative', relative: '父母' }, found: 'primary', candidates: ls.map(cand), picked: ls.map(l => l.position), pickedBy: 'all',
        secondary: [], shi: { position: shiL.position, relative: shiL.relative, element: shiL.element },
        relations: ls.map(l => ({ where: 'primary', position: l.position, type: 'biHe' })), ruleTrace: [] };
      T.ok(st.addYongshenBackfill(r1.id, { choice: { who: 'other', topic: 'elder' }, result: multi }).ok, '寫入兩現');
      openRecord(f, r1.id);
      T.eq(W.document.querySelectorAll('#ys-key .ys-it').length, 2, '兩現兩行');
      T.eq(W.document.querySelectorAll('#ys-key .ys-rel').length, 2, '兩行各一句關係');
      T.ok(q(f, '#ys-key .ys-multi') && q(f, '#ys-key .ys-multi').textContent === YT.multiNote, '兩現分不出來要說明');
      T.ok(!q(f, '#ys-key .ys-hidden'), '不是伏神');
      T.ok(q(f, '#ys-rule').textContent.indexOf(Y.general.multi.plain) >= 0, '規則區列兩現通則');
      T.eq(W.document.querySelectorAll('#najia tr.ys-row').length, 2, '納甲表兩列');
      T.ok(q(f, '#zone-plain').textContent.indexOf('用神') < 0, '白話區不出現「用神」');
      // 伏神：只標位置
      const r2 = mk();
      const hid = { ruleSetVersion: 'yongshen-v1', choice: { who: 'self', topic: 'money' }, ruleId: 'YS-MONEY',
        target: { kind: 'relative', relative: '妻財' }, found: 'hidden',
        candidates: [{ where: 'hidden', position: 2, relative: '妻財', stem: '甲', branch: '寅', element: '木', moving: false, shi: false, ying: false }],
        picked: [2], pickedBy: 'only', secondary: [], shi: multi.shi, relations: [{ where: 'hidden', position: 2, type: 'biHe' }], ruleTrace: [] };
      T.ok(st.addYongshenBackfill(r2.id, { choice: { who: 'self', topic: 'money' }, result: hid }).ok, '寫入伏神');
      openRecord(f, r2.id);
      T.ok(q(f, '#ys-key .ys-hidden') && q(f, '#ys-key .ys-hidden').textContent === YT.hiddenNote, '伏神只標不判');
      T.ok(!q(f, '#ys-key .ys-rel'), '藏著的爻不寫生剋句');
      T.ok(q(f, '#ys-key .ys-it').textContent.indexOf(YT.where.hidden(POS[1])) >= 0, '寫出藏在哪一爻底下');
      T.ok(q(f, '#ys-rule').textContent.indexOf(Y.general.absent.plain) >= 0, '規則區列不現通則');
      T.eq(W.document.querySelectorAll('#najia tr.ys-row').length, 0, '伏神不在表上標列');
      T.ok(q(f, '#zone-plain').textContent.indexOf('用神') < 0 && q(f, '#zone-plain').textContent.indexOf('伏神') < 0, '白話區不出現專有名詞');
      // 規則已改版：照快照顯示並註明
      const r3 = mk();
      const gone = Object.assign({}, multi, { ruleId: 'YS-OLD-GONE', found: 'primary', candidates: [cand(ls[0])], picked: [ls[0].position], pickedBy: 'only',
        relations: [{ where: 'primary', position: ls[0].position, type: 'yongShengShi' }] });
      T.ok(st.addYongshenBackfill(r3.id, { choice: { who: 'other', topic: 'elder' }, result: gone }).ok, '寫入舊規則');
      openRecord(f, r3.id);
      T.ok(q(f, '#ys-rule').textContent.indexOf(YT.ruleGone) >= 0 && q(f, '#ys-rule').textContent.indexOf('YS-OLD-GONE') >= 0, '規則已改版要註明');
      T.ok(q(f, '#ys-key .ys-rel') && q(f, '#ys-key .ys-rel').textContent.indexOf(YT.shengNote) < 0, '規則已改版：不加求財、婚姻的出處句');
      // 沒有排盤：只顯示提示
      const r4 = GG.reading.create(Object.assign(ysBase(), { castAt: '1850-01-01T04:00:00Z' }));
      T.ok(st.add(r4).ok, '測試紀錄沒有存入'); made.push(r4.id);
      openRecord(f, r4.id);
      T.ok(q(f, '#ys-key') && q(f, '#ys-key').textContent.indexOf(YT.noChart) >= 0, '沒有排盤只顯示提示');
      T.ok(!q(f, '#ys-add'), '沒有排盤不給補標');
      noHScroll(f, '判讀頁（手寫結果）');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  // 終審項：每一項各自一個檢查（各自先失敗、再修）。共用：開頁、手上的卦寫一筆補標、結束刪掉這次建的紀錄。
  const ysFinal = async (fn) => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, YT = GG.YONGSHEN.text;
    const st = GG.store.create(), made = [];
    const COIN = Object.assign({ 6: [2, 2, 2] }, YS_COIN);
    const all = sel => [...W.document.querySelectorAll(sel)];
    const mk = (lines, choice, tweak) => {
      const r = GG.reading.create(Object.assign(ysBase(), { coins: lines.map(v => COIN[v].slice()) }));
      T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id);
      const res = GG.yongshen.resolve(r.najia, choice);
      if (tweak) tweak(res);
      T.ok(st.addYongshenBackfill(r.id, { choice, result: res }).ok, '寫入補標');
      openRecord(f, r.id);
      return { r, res };
    };
    try { await fn({ f, W, GG, YT, all, mk }); noHScroll(f, '判讀頁（終審）'); }
    finally { made.forEach(id => st.remove(id)); f.remove(); }
  };
  const JIN = [8, 8, 8, 7, 8, 7], GOU = [8, 7, 7, 7, 7, 7];
  const yss = res => res.relations.forEach(x => { x.type = 'yongShengShi'; });

  await T.check('2b 判讀頁終審：健康看的就是你自己，不寫生剋句', () => ysFinal(({ f, YT, all, mk }) => {
    mk([9, 7, 7, 8, 8, 8], { who: 'self', topic: 'health' });
    T.ok(q(f, '#ys-key .ys-it'), '健康有標出');
    T.eq(all('#ys-key .ys-rel').length, 0, '健康不寫生剋句');
    T.ok(q(f, '#ys-key').textContent.indexOf(YT.relations.chiShi) < 0, '不寫「這件事就落在你身上」');
  }));

  await T.check('2b 判讀頁終審：一起看的爻不在卦上要說一聲（火地晉問收入，沒有子孫）', () => ysFinal(({ f, YT, all, mk }) => {
    const j = mk(JIN, { who: 'self', topic: 'money' });
    T.ok(!j.r.najia.lines.some(l => l.relative === '子孫') && j.res.secondary.length === 0, '前提：晉卦上沒有子孫');
    const none = all('#ys-key .ys-also-none');
    T.eq(none.length, 1, '一起看的爻沒出現要一行說明');
    T.ok(none[0] && none[0].textContent.indexOf(YT.alsoAbsent('財的來源')) >= 0, '說明取 alsoAbsent');
    T.ok(q(f, '#zone-plain').textContent.indexOf('用神') < 0 && q(f, '#zone-plain').textContent.indexOf('伏神') < 0, '白話區不出現專有名詞');
  }));

  await T.check('2b 判讀頁終審：標出的爻就是應爻時，不再列一次「一起看 對方」（天風姤女方問感情）', () => ysFinal(({ f, all, mk }) => {
    const g = mk(GOU, { who: 'self', topic: 'love', detail: 'f' });
    const y = g.r.najia.lines.find(l => l.ying).position;
    T.ok(g.res.picked.indexOf(y) >= 0 && g.res.secondary.some(s => s.position === y), '前提：姤的官鬼就是應爻');
    T.eq(all('#ys-key .ys-also').length, g.res.secondary.filter(s => g.res.picked.indexOf(s.position) < 0).length, '同一爻不重複列');
    T.eq(all('#ys-key .ys-also-none').length, 0, '找得到就不說沒出現');
  }));

  await T.check('2b 判讀頁終審：生你、合你的出處句只在求財與感情；快照的 type 不取原型鏈', () => ysFinal(({ f, GG, YT, mk }) => {
    mk(JIN, { who: 'self', topic: 'money' }, yss);
    T.ok(q(f, '#ys-key .ys-rel') && q(f, '#ys-key .ys-rel').textContent.indexOf(YT.shengNote) >= 0, '求財加出處句');
    T.ok(GG.YONGSHEN.text.shengRules.indexOf('YS-MONEY') >= 0, '出處句的規則清單在資料檔');
    const e = mk(JIN, { who: 'other', topic: 'elder' }, yss);
    T.eq(e.res.found, 'primary', '前提：晉卦上有父母');
    T.ok(q(f, '#ys-key .ys-rel') && q(f, '#ys-key').textContent.indexOf(YT.shengNote) < 0, '長輩不加求財、婚姻的出處句');
    mk(JIN, { who: 'self', topic: 'money' }, res => res.relations.forEach(x => { x.type = 'constructor'; }));
    T.ok(q(f, '#ys-key .ys-it'), '照樣標出');
    const t = q(f, '#ys-key').textContent;
    T.ok(!q(f, '#ys-key .ys-rel') && t.indexOf('function') < 0 && t.indexOf('native code') < 0, '不把原型鏈上的東西當文案');
  }));

  await T.check('2b 原文區：對校狀態取資料檔文案（不熟的人已對過刻本影像、外人單位待對校），附對校紀錄連結，每句引文標版本', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, Y = GG.YONGSHEN, YT = Y.text;
    const st = GG.store.create(), made = [];
    const title = id => GG.SOURCES.find(s => s.id === id).title;
    const mk = choice => { const r = GG.reading.create(ysBase());
      r.yongshenBackfill = { at: '2026-12-01T05:00:00Z', choice, result: null };
      T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id); return r; };
    const verify = (choice, ruleId, want) => {
      const rule = GG.yongshen.ruleOf(ruleId);
      T.eq(rule.status, want, '前提：' + ruleId + ' 是 ' + want);
      openRecord(f, mk(choice).id);
      const rb = q(f, '#ys-rule'), item = rb && rb.querySelector('.ys-rule-item');
      T.ok(rb && q(f, '#zone-orig').contains(rb), ruleId + ' 規則區在原文區');
      const col = item.querySelector('.ys-status .ys-col');
      T.eq(col && col.textContent, YT.statusLabel[want], ruleId + ' 對校狀態文案');
      T.eq(col.classList.contains('warn'), want !== 'verified', ruleId + ' 待對校才用提醒色');
      T.ok(item.querySelector('.ys-status .ys-standing'), ruleId + ' 學理狀態標籤照舊');
      T.ok(rb.textContent.indexOf('已查證') < 0, ruleId + ' 不用「已查證」');
      const link = rb.querySelector('.ys-collation a');
      T.ok(rb.querySelector('.ys-collation').textContent.indexOf(YT.collationNote) >= 0, ruleId + ' 對校說明');
      T.ok(link && link.getAttribute('href') === YT.collationHref && link.textContent === YT.collationPath, ruleId + ' 對校紀錄連結');
      const srcs = [...item.querySelectorAll('blockquote .ys-qsrc')];
      T.eq(srcs.length, rule.quotes.length, ruleId + ' 每句引文一行出處');
      rule.quotes.forEach((x, i) => {
        const t = srcs[i].textContent;
        if (x.collated) T.ok(t.indexOf(YT.quoteCollated) >= 0 && t.indexOf(title(x.collated)) >= 0, ruleId + ' 已對校引文標版本：' + t);
        else T.ok(t.indexOf(YT.quoteWeb) >= 0 && t.indexOf(YT.quoteCollated) < 0, ruleId + ' 未對校引文標網路本：' + t);
      });
      T.ok(q(f, '#zone-plain').textContent.indexOf('用神') < 0 && q(f, '#zone-plain').textContent.indexOf('伏神') < 0, ruleId + ' 白話區不出現專有名詞');
      return rule;
    };
    try {
      verify({ who: 'other', topic: 'outsider' }, 'YS-OUTSIDER', 'verified');
      const party = verify({ who: 'party' }, 'YS-PARTY', 'pending');
      T.ok(party.quotes.some(x => x.collated) && party.quotes.some(x => !x.collated), '前提：外人單位兩種引文都有');
      noHScroll(f, '判讀頁（對校狀態）');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  await T.check('2b 判讀頁：快照沒存結果但有排盤就當場算；選擇被改壞、快照有空項目都不拖垮判讀頁', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, Y = GG.YONGSHEN, YT = Y.text;
    const st = GG.store.create(), made = [];
    const BAD = '這筆紀錄的格式無法辨識';
    const mk = ys => { const r = GG.reading.create(ysBase()); Object.assign(r, ys(r)); T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id); return r; };
    const pageOk = (label) => {
      T.ok(q(f, '#zone-plain'), label + '：判讀頁照常顯示');
      T.ok(W.document.body.textContent.indexOf(BAD) < 0, label + '：不該出現「格式無法辨識」');
      T.ok(W.document.body.textContent.indexOf('undefined') < 0, label + '：不該出現 undefined');
      T.ok(q(f, '#zone-plain').textContent.indexOf('用神') < 0 && q(f, '#zone-plain').textContent.indexOf('伏神') < 0, label + '：白話區不出現專有名詞');
    };
    try {
      // (a) 補標存了選擇、result 是 null，但紀錄有排盤：當場算出來
      const ra = mk(() => ({ yongshenBackfill: { at: '2026-12-01T05:00:00Z', choice: { who: 'party' }, result: null } }));
      openRecord(f, ra.id);
      pageOk('result null');
      T.ok(q(f, '#ys-key .ys-it'), '有排盤就當場標出來');
      T.ok(q(f, '#ys-added'), '補標的仍標「起卦後才標」');
      // (b) 選擇被改壞、result null、有排盤：resolve 回 null，只給一句說明
      const rb = mk(() => ({ yongshen: { choice: { who: 'other', topic: 'nonexistent' }, result: null } }));
      openRecord(f, rb.id);
      pageOk('選擇被改壞');
      T.ok(q(f, '#ys-key') && q(f, '#ys-key').textContent.indexOf(YT.cantMark) >= 0, '標不出來要說明');
      T.ok(!q(f, '#ys-key .ys-it') && !q(f, '#ys-add'), '不給半套結果、不給補標');
      T.ok(!q(f, '#ys-rule') && !q(f, '#ys-tech') && !q(f, '#ys-ai-note'), '沒有規則區、技術行、AI 說明');
      T.eq(W.document.querySelectorAll('#najia tr.ys-row').length, 0, '納甲表不標列');
      // (c) 快照的 candidates／relations／secondary 有空項目：照樣顯示能顯示的
      const rc = mk(r => {
        const l = r.najia.lines.find(x => !x.shi), s = r.najia.lines.find(x => x.shi);
        return { yongshen: { choice: { who: 'self', topic: 'money' }, result: { ruleSetVersion: 'yongshen-v1', choice: { who: 'self', topic: 'money' }, ruleId: 'YS-MONEY',
          target: { kind: 'relative', relative: '妻財' }, found: 'primary',
          candidates: [null, { where: 'primary', position: l.position, relative: l.relative, stem: l.stem, branch: l.branch, element: l.element }, 'x'],
          picked: [l.position], pickedBy: 'only', secondary: [null, 3], shi: { position: s.position, relative: s.relative, element: s.element },
          relations: [null, { where: 'primary', position: l.position, type: 'biHe' }], ruleTrace: [] } } };
      });
      openRecord(f, rc.id);
      pageOk('快照有空項目');
      T.eq(W.document.querySelectorAll('#ys-key .ys-it').length, 1, '能顯示的那一爻照樣顯示');
      T.ok(q(f, '#ys-key .ys-rel'), '關係句照樣顯示');
      T.eq(W.document.querySelectorAll('#ys-key .ys-also').length, 0, '空的一起標項目略過');
      // 藏在不存在的爻位底下：不寫那句
      const rd = mk(r => {
        const s = r.najia.lines.find(x => x.shi);
        return { yongshen: { choice: { who: 'self', topic: 'money' }, result: { ruleSetVersion: 'yongshen-v1', choice: { who: 'self', topic: 'money' }, ruleId: 'YS-MONEY',
          target: { kind: 'relative', relative: '妻財' }, found: 'hidden',
          candidates: [{ where: 'hidden', position: 9, relative: '妻財', stem: '甲', branch: '寅', element: '木' }],
          picked: [9], pickedBy: 'only', secondary: [], shi: { position: s.position, relative: s.relative, element: s.element },
          relations: [{ where: 'hidden', position: 9, type: 'biHe' }], ruleTrace: [] } } };
      });
      openRecord(f, rd.id);
      pageOk('爻位超出範圍');
      // (d) 排盤壞掉讓取爻丟錯：判讀頁照常，2b 整區不顯示
      const re = mk(r => {
        const nj = JSON.parse(JSON.stringify(r.najia));
        nj.lines.forEach(x => { x.element = '鐵' + x.position; });
        T.ok((() => { try { GG.yongshen.resolve(nj, { who: 'self', topic: 'money' }); return false; } catch (e) { return true; } })(), '前提：這個排盤會讓取爻丟錯');
        return { najia: nj, yongshen: { choice: { who: 'self', topic: 'money' }, result: null } };
      });
      openRecord(f, re.id);
      T.ok(q(f, '#zone-plain') && W.document.body.textContent.indexOf(BAD) < 0, '排盤壞掉：判讀頁照常顯示');
      T.ok(!q(f, '#ys-key') && !q(f, '#ys-rule') && !q(f, '#ys-tech'), '排盤壞掉：2b 整區不顯示');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  // ───── 2b-2：AI 解讀送出「你和這件事」的事實，逐則標示有沒有參考 ─────
  const AI6 = ['【一句定錨】', '重點。', '', '【當下處境】', '處境。', '', '【經文怎麼說】', '經文。', '', '【可能的走向】', '走向。', '', '【可以做的事與觀察訊號】', '可做。', '', '【這次解讀的限制】', '限制。'].join(String.fromCharCode(10));
  // 每則 AI 解讀依 model 欄位認（測試寫入的 model 各不相同）
  const aiItemOf = (f, model) => [...f.contentWindow.document.querySelectorAll('.ai-item')].find(x => x.querySelector('.when').textContent.indexOf(model) >= 0);
  const waitItems = (f, n, ms = 5000) => new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function poll() {
      const k = f.contentWindow.document.querySelectorAll('.ai-item').length;
      if (k >= n) { resolve(); return; }
      if (Date.now() - t0 > ms) { reject(new Error('等不到第 ' + n + ' 則 AI 解讀')); return; }
      setTimeout(poll, 30);
    })();
  });

  await T.check('2b-2 判讀頁（旗標開）：有標出結果時沒有整區說明；逐則標示沒有參考的那一則，有記號的不標', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, YT = GG.YONGSHEN.text;
    const st = GG.store.create(), made = [];
    try {
      T.eq(GG.CONFIG.aiSendYongshen, true, '設定檔預設開');
      const r = GG.reading.create(Object.assign(ysBase(), { yongshenChoice: { who: 'self', topic: 'money' } }));
      T.ok(r.yongshen && r.yongshen.result, '前提：有標出結果');
      T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id);
      T.ok(st.addAiReading(r.id, { text: AI6, model: 'ys-old' }).ok);
      T.ok(st.addAiReading(r.id, { text: AI6, model: 'ys-used', yongshen: true }).ok);
      openRecord(f, r.id);
      await waitItems(f, 2);
      T.ok(!q(f, '#ys-ai-note'), '旗標開：不出現整區的 aiNotYet');
      const old = aiItemOf(f, 'ys-old'), used = aiItemOf(f, 'ys-used');
      T.ok(old && used, '兩則都在');
      const n = old.querySelectorAll('.ai-ys-note');
      T.eq(n.length, 1, '沒有記號的那一則有一句說明');
      T.ok(n[0].tagName === 'P' && n[0].classList.contains('fine') && n[0].textContent === YT.aiNotUsed, '說明取 aiNotUsed、p.fine');
      T.eq(used.querySelectorAll('.ai-ys-note').length, 0, '有記號的那一則不標');
      T.ok(q(f, '#zone-plain').textContent.indexOf('用神') < 0, '白話區不出現「用神」');
      noHScroll(f, '判讀頁（AI 逐則標示）');
      // 沒有標出結果的六爻紀錄：不標
      const r2 = GG.reading.create(ysBase());
      T.ok(st.add(r2).ok); made.push(r2.id);
      T.ok(st.addAiReading(r2.id, { text: AI6, model: 'ys-none' }).ok);
      openRecord(f, r2.id);
      await waitItems(f, 1);
      T.eq(W.document.querySelectorAll('.ai-ys-note').length, 0, '沒有標出結果的六爻紀錄不標');
      T.ok(!q(f, '#ys-ai-note'), '也沒有整區說明');
      // 梅花與求籤的 AI 區：不標
      const now = new Date().toISOString();
      const base = o => Object.assign({ question: '測試：2b-2 其他方法 ' + Date.now(), askedAt: now, castAt: now, timezone: 'Asia/Taipei', now }, o);
      const others = [
        ['梅花', GG.reading.createMeihua(base({ meihuaInput: { method: 'numbers', numbers: [12, 34] } }))],
        ['求籤', GG.reading.createQian(base({ qian: { mode: 'temple', tradition: 'guandi100', slipId: 1, matches: true } }))]
      ];
      for (const [name, x] of others) {
        T.ok(st.add(x).ok, name + ' 存檔'); made.push(x.id);
        T.ok(st.addAiReading(x.id, { text: AI6, model: 'ys-' + name }).ok, name + ' 寫入解讀');
        openRecord(f, x.id);
        await waitItems(f, 1);
        T.eq(W.document.querySelectorAll('.ai-ys-note').length, 0, name + ' 的 AI 區不標');
      }
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  await T.check('2b-2 判讀頁：按下 AI 解讀送出 yongshen；回應帶記號的那一則不標、存進紀錄；回應沒帶的那一則標「沒有參考」', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, YT = GG.YONGSHEN.text;
    const st = GG.store.create(), made = [];
    try {
      const r = GG.reading.create(Object.assign(ysBase(), { yongshenChoice: { who: 'self', topic: 'money' } }));
      T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id);
      openRecord(f, r.id);
      let calls = fakeFetch(W, 200, { reading: AI6, model: 'ys-yes', yongshen: true });
      (await waitFor(f, '#ai-go')).click();
      await waitItems(f, 1);
      T.eq(calls.length, 1, '送出一次');
      const body = JSON.parse(calls[0].body);
      T.ok(body.yongshen && body.yongshen.ruleId === 'YS-MONEY' && body.yongshen.added === false, '請求帶 yongshen 事實');
      T.eq(aiItemOf(f, 'ys-yes').querySelectorAll('.ai-ys-note').length, 0, '回應帶記號：新的一則不標');
      const saved = st.get(r.id).aiReadings;
      T.eq(saved.length, 1); T.eq(saved[0].yongshen, true, '存進紀錄的項目帶 yongshen:true');
      calls = fakeFetch(W, 200, { reading: AI6, model: 'ys-no' });
      (await waitFor(f, '#ai-go')).click();
      await waitItems(f, 2);
      const no = aiItemOf(f, 'ys-no');
      T.ok(no && no.querySelector('.ai-ys-note') && no.querySelector('.ai-ys-note').textContent === YT.aiNotUsed, '回應沒帶：新的一則標「沒有參考」');
      T.eq(aiItemOf(f, 'ys-yes').querySelectorAll('.ai-ys-note').length, 0, '前一則仍不標');
      const saved2 = st.get(r.id).aiReadings;
      T.eq(saved2.length, 2); T.ok(!('yongshen' in saved2[1]), '沒帶記號的不存這個鍵');
      // 重開紀錄：依存下的記號照樣標
      openRecord(f, r.id);
      await waitItems(f, 2);
      T.eq(aiItemOf(f, 'ys-yes').querySelectorAll('.ai-ys-note').length, 0, '重開：有記號的不標');
      T.eq(aiItemOf(f, 'ys-no').querySelectorAll('.ai-ys-note').length, 1, '重開：沒記號的標');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  await T.check('2b-2 判讀頁（旗標關）：整區說明 aiNotYet 照舊出現，不逐則標示；按下 AI 解讀不送 yongshen', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, YT = GG.YONGSHEN.text;
    const st = GG.store.create(), made = [];
    try {
      GG.CONFIG.aiSendYongshen = false;
      const r = GG.reading.create(Object.assign(ysBase(), { yongshenChoice: { who: 'self', topic: 'money' } }));
      T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id);
      T.ok(st.addAiReading(r.id, { text: AI6, model: 'ys-off' }).ok);
      openRecord(f, r.id);
      await waitItems(f, 1);
      const note = q(f, '#ys-ai-note');
      T.ok(note && note.textContent === YT.aiNotYet && (note.compareDocumentPosition(q(f, '#ai')) & 4), '旗標關：AI 區上方說明 AI 還沒參考');
      T.eq(W.document.querySelectorAll('.ai-ys-note').length, 0, '旗標關：不逐則標示');
      const calls = fakeFetch(W, 200, { reading: AI6, model: 'ys-off2' });
      (await waitFor(f, '#ai-go')).click();
      await waitItems(f, 2);
      T.ok(!('yongshen' in JSON.parse(calls[0].body)), '旗標關：請求不帶 yongshen');
      T.eq(W.document.querySelectorAll('.ai-ys-note').length, 0, '旗標關：新的一則也不標');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  // ───── 解盤後對談（試玩版，2026-12-08）─────
  // 只改 iframe 內的 GG.CONFIG 與 fetch；本機開關鍵在 finally 還原成測試前的值。
  const lsDump = W => JSON.stringify(Object.keys(W.localStorage).sort().map(k => [k, W.localStorage.getItem(k)]));
  // reply：{status, body}，或依第幾次呼叫回傳 {status, body} 的函式。回傳每次送出的 JSON。
  const talkFetch = (W, reply) => {
    const calls = [];
    W.fetch = (url, init) => {
      calls.push(JSON.parse(init.body));
      const x = typeof reply === 'function' ? reply(calls.length) : reply;
      return W.Promise.resolve({ status: x.status, json: () => W.Promise.resolve(x.body) });
    };
    return calls;
  };
  const talkRecs = GG => {
    const now = new Date().toISOString();
    const base = o => Object.assign({ question: '測試：對談 ' + Date.now(), askedAt: now, castAt: now, timezone: 'Asia/Taipei', now }, o);
    return [
      ['六爻', GG.reading.create(ysBase())],
      ['梅花', GG.reading.createMeihua(base({ meihuaInput: { method: 'numbers', numbers: [12, 34] } }))],
      ['籤', GG.reading.createQian(base({ qian: { mode: 'temple', tradition: 'guandi100', slipId: 1, matches: true } }))]
    ];
  };
  const talkCount = (f, sel) => f.contentWindow.document.querySelectorAll(sel).length;
  const talkSend = async (f, words, n) => {
    setVal(f, '#talk-input', words);
    q(f, '#talk-send').click();
    await until(() => talkCount(f, '.talk-ai') >= n || q(f, '#talk-retry'));
  };
  const jsonOf = x => JSON.parse(JSON.stringify(x));

  await T.check('對談（旗標關、沒有本機開關）：六爻、梅花、籤判讀頁 DOM 裡都沒有入口；旗標開時擲筊、梅花旗標關也沒有', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, st = GG.store.create(), made = [];
    const key = GG.CONFIG.aiTalkTrialKey, prev = W.localStorage.getItem(key);
    try {
      W.localStorage.removeItem(key);
      T.eq(GG.CONFIG.aiTalk, false, '設定檔 aiTalk 預設關閉');
      const recs = talkRecs(GG);
      for (const [name, r] of recs) {
        T.ok(st.add(r).ok, name + ' 存檔'); made.push(r.id);
        T.ok(st.addAiReading(r.id, { text: AI6, model: 'talk-off' }).ok);
        openRecord(f, r.id);
        await waitFor(f, '#zone-plain');
        T.ok(!q(f, '#talk') && !q(f, '.talk') && !q(f, '#talk-open'), name + '：DOM 裡不該有對談區');
        T.ok(text(f).indexOf(GG.TALK_TEXT.entry) < 0, name + '：畫面不該有入口文字');
      }
      GG.CONFIG.aiTalk = true;
      const now = new Date().toISOString();
      const jb = GG.reading.createJiaobei({ question: '測試：對談擲筊', askedAt: now, castAt: now, timezone: 'Asia/Taipei', castMethod: 'crypto', toss: { result: 'sheng', pieces: ['flat', 'round'] }, now });
      T.ok(st.add(jb).ok); made.push(jb.id);
      openRecord(f, jb.id);
      await waitFor(f, '#jb-result');
      T.ok(!q(f, '#talk'), '擲筊沒有入口');
      GG.CONFIG.aiMeihua = false;
      openRecord(f, recs[1][1].id);
      await waitFor(f, '#zone-plain');
      T.ok(!q(f, '#talk'), 'aiMeihua 關時梅花沒有入口');
      GG.CONFIG.aiMeihua = true;
      for (const [name, r] of recs) {
        openRecord(f, r.id);
        await waitFor(f, '#talk-open');
        T.ok(q(f, '#zone-plain').lastElementChild === q(f, '#talk'), name + '：入口在白話區最下面');
        T.ok(q(f, '#ai').compareDocumentPosition(q(f, '#talk')) & 4, name + '：入口在 AI 區之後');
      }
      noHScroll(f, '對談入口');
    } finally {
      made.forEach(id => st.remove(id));
      if (prev === null) W.localStorage.removeItem(key); else W.localStorage.setItem(key, prev);
      f.remove();
    }
  });

  // 2026-12-09 起 aiTalkTrial 預設 false（先撤下阿析）。iframe 載入時 app.js 已用預設設定跑過 applyTrialParam，
  // 所以這裡在 iframe 內把 aiTalkTrial 設為 true（只改記憶體），再用同一個網址重跑一次 applyTrialParam，證明恢復試玩時的行為不變。
  await T.check('對談本機開關（aiTalkTrial 開）：網址 ?trial=talk 寫入後出現入口（旗標仍是 false），?trial=off 移除後入口消失', async () => {
    const key = window.GG.CONFIG.aiTalkTrialKey, prev = localStorage.getItem(key);
    localStorage.removeItem(key);
    let f = await openApp('trial=talk');
    let st = f.contentWindow.GG.store.create();
    const made = [];
    try {
      const W = f.contentWindow, GG = W.GG;
      GG.CONFIG.aiTalkTrial = true; // 只改 iframe 內的記憶體
      GG.ai.applyTrialParam(W.location.search);
      T.eq(W.localStorage.getItem(key), '1', '?trial=talk 寫入本機開關');
      T.eq(GG.CONFIG.aiTalk, false, '旗標仍關閉');
      const r = GG.reading.create(ysBase());
      T.ok(st.add(r).ok); made.push(r.id);
      openRecord(f, r.id);
      T.ok(await waitFor(f, '#talk-open'), '本機開關開啟時出現入口');
      T.eq(q(f, '#talk .tag').textContent, GG.TALK_TEXT.trialTag, '旁邊標「試驗中」');
      f.remove();
      f = await openApp('trial=off');
      st = f.contentWindow.GG.store.create();
      f.contentWindow.GG.CONFIG.aiTalkTrial = true; // 只改 iframe 內的記憶體
      T.eq(f.contentWindow.localStorage.getItem(key), null, '?trial=off 移除本機開關');
      openRecord(f, r.id);
      await waitFor(f, '#zone-plain');
      T.ok(!q(f, '#talk'), '移除後沒有入口');
    } finally {
      made.forEach(id => st.remove(id));
      if (prev === null) localStorage.removeItem(key); else localStorage.setItem(key, prev);
      f.remove();
    }
  });

  await T.check('對談（六爻）：入口→告知（預設勾）→開始不送→送出帶 base 與最新解讀；回覆純文字、保留換行、標小字；429 重試不重複；回到解讀保留、結束清空；localStorage 前後逐字相同', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, TT = GG.TALK_TEXT, st = GG.store.create(), made = [];
    try {
      GG.CONFIG.aiTalk = true; // 只改 iframe 內的記憶體
      const r = GG.reading.create(ysBase());
      T.ok(st.add(r).ok, '測試紀錄沒有存入'); made.push(r.id);
      T.ok(st.addAiReading(r.id, { text: '舊的解讀', model: 'talk-1' }).ok);
      T.ok(st.addAiReading(r.id, { text: AI6, model: 'talk-2' }).ok);
      openRecord(f, r.id);
      const before = lsDump(W);
      const calls = talkFetch(W, { status: 200, body: { reply: '<b>第一行</b>\n第二行', model: 'x', promptVersion: 'p' } });
      const entry = await waitFor(f, '#talk-open');
      T.eq(entry.textContent, TT.entry, '入口文字');
      T.ok(!entry.classList.contains('primary'), '入口是次要按鈕');
      T.ok(!q(f, '#talk-input') && q(f, '#talk').textContent.indexOf(GG.CONFIG.aiTalkConsent) < 0, '按入口前沒有告知與輸入框');
      entry.click();
      T.ok(q(f, '#talk').textContent.indexOf(GG.CONFIG.aiTalkConsent) >= 0, '按下後出現告知');
      const cb = q(f, '#talk-with');
      T.ok(cb && cb.checked, '有 AI 解讀時出現勾選框且預設勾');
      T.ok(cb && cb.closest('label').textContent.indexOf(TT.includeReading) >= 0, '勾選框文字');
      T.ok(!q(f, '#talk-input'), '按開始前沒有輸入框');
      q(f, '#talk-start').click();
      T.eq(calls.length, 0, '按開始不送任何請求');
      const ta = q(f, '#talk-input');
      T.ok(ta, '開始後出現輸入框');
      T.eq(ta.tagName, 'TEXTAREA'); T.eq(ta.maxLength, 1000, 'maxlength=1000');
      T.ok(ta.labels && ta.labels.length === 1 && ta.labels[0].textContent === TT.inputLabel, '輸入框有 label');
      setVal(f, '#talk-input', '   ');
      q(f, '#talk-send').click();
      T.eq(calls.length, 0, '空白不送');
      setVal(f, '#talk-input', '這一卦想再問問\n第二行');
      q(f, '#talk-send').click();
      T.eq(calls.length, 1, '送出一次');
      T.ok(q(f, '.talk-wait') && q(f, '.talk-wait').textContent === TT.waiting, '等候時顯示「回覆中…」');
      T.ok(q(f, '#talk-send').disabled && q(f, '#talk-send').getAttribute('aria-busy') === 'true', '等候時送出鍵 aria-busy');
      T.eq(q(f, '#talk [role="status"]').textContent, TT.srWaiting, 'sr-only 狀態');
      T.eq(q(f, '.talk-user .talk-text').textContent, '這一卦想再問問\n第二行', '先顯示自己的話');
      const b0 = calls[0];
      T.deepEq(Object.keys(b0), ['mode', 'base', 'turns', 'reading'], '請求只有四個鍵');
      T.eq(b0.mode, 'talk');
      T.deepEq(b0.base, jsonOf(GG.ai.buildRequest(r)), 'base＝原本的六爻請求');
      T.ok(!('mode' in b0.base), '六爻 base 沒有 mode');
      T.deepEq(b0.turns, [{ role: 'user', text: '這一卦想再問問\n第二行' }]);
      T.eq(b0.reading, AI6, '勾選時帶最新一則 AI 解讀');
      await until(() => q(f, '.talk-ai'));
      const ai = q(f, '.talk-ai');
      T.eq(ai.querySelector('.talk-label').textContent, TT.replyLabel, '回覆上方小字');
      T.eq(ai.querySelector('.talk-text').textContent, '<b>第一行</b>\n第二行', '回覆照原文顯示');
      T.ok(!ai.querySelector('b'), '回覆不當 HTML');
      T.eq(W.getComputedStyle(ai.querySelector('.talk-text')).whiteSpace, 'pre-wrap', '保留換行');
      T.eq(q(f, '#talk [role="status"]').textContent, '', '完成後狀態清空');
      noHScroll(f, '對談區');
      // 回到解讀：收起、保留；再按入口接續
      q(f, '#talk-back').click();
      T.ok(q(f, '#talk-open') && !q(f, '#talk-input') && !q(f, '.talk-log'), '回到解讀收起對談區');
      T.ok(q(f, '#talk').textContent.indexOf(TT.resumeNote) >= 0, '說明對談還在');
      q(f, '#talk-open').click();
      T.eq(talkCount(f, '.talk-msg'), 2, '再按入口接續剛才的對談');
      T.ok(q(f, '#talk-input'), '接續時直接有輸入框');
      // 第二輪：429 → 重試送同一則
      const calls2 = talkFetch(W, n => (n === 1 ? { status: 429, body: { error: 'x' } } : { status: 200, body: { reply: '第二則回覆', model: 'x' } }));
      await talkSend(f, '第二句', 2);
      T.ok(q(f, '#talk-retry'), '失敗時有重試');
      T.ok(q(f, '#talk .notice.warn').textContent.indexOf(TT.errorPrefix + TT.errors.quota) >= 0, '429 顯示對談用量文案');
      T.eq(q(f, '#talk [role="status"]').textContent, TT.srError);
      T.ok(!q(f, '#talk-input'), '失敗時不能再打新的話');
      q(f, '#talk-retry').click();
      await until(() => talkCount(f, '.talk-ai') >= 2);
      T.eq(calls2.length, 2);
      T.deepEq(calls2[1], calls2[0], '重試送同一份請求');
      T.deepEq(calls2[1].turns.map(t => t.role), ['user', 'assistant', 'user']);
      T.eq(calls2[1].turns[1].text, '<b>第一行</b>\n第二行', '前一則回覆照原文送回');
      T.eq(talkCount(f, '.talk-user'), 2, '使用者訊息沒有重複加入');
      T.ok(!q(f, '#talk .notice.warn'), '成功後錯誤訊息拿掉');
      // 結束：清空、不追問
      q(f, '#talk-end').click();
      T.ok(q(f, '#talk-open') && !q(f, '.talk-msg') && q(f, '#talk').textContent.indexOf(TT.resumeNote) < 0, '結束後只剩入口');
      T.ok(!/總結|確定/.test(q(f, '#talk').textContent), '結束不追問、不總結');
      q(f, '#talk-open').click();
      T.ok(q(f, '#talk-start') && !q(f, '.talk-msg'), '結束後再開要重看告知');
      T.eq(lsDump(W), before, 'localStorage（含紀錄）在整段對談前後逐字相同');
      T.eq(st.get(r.id).aiReadings.length, 2, '對談不寫進 AI 解讀');
      T.ok(JSON.stringify(GG.share.cardData(st.get(r.id), { showQuestion: true })).indexOf('第二則回覆') < 0, '不進分享圖卡');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  await T.check('對談（梅花、籤）：base 為各自原本的請求；取消勾選不帶 reading；沒有 AI 解讀時沒有勾選框也不帶 reading', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, st = GG.store.create(), made = [];
    try {
      GG.CONFIG.aiTalk = true;
      const recs = talkRecs(GG);
      for (const [name, x, mode, withAi] of [['梅花', recs[1][1], 'meihua', true], ['籤', recs[2][1], 'qian', false]]) {
        T.ok(st.add(x).ok, name + ' 存檔'); made.push(x.id);
        if (withAi) T.ok(st.addAiReading(x.id, { text: '解讀文字', model: 'm' }).ok);
        openRecord(f, x.id);
        const calls = talkFetch(W, { status: 200, body: { reply: '好', model: 'x' } });
        (await waitFor(f, '#talk-open')).click();
        if (withAi) {
          q(f, '#talk-with').click();
          T.ok(!q(f, '#talk-with').checked, name + '：取消勾選');
        } else T.ok(!q(f, '#talk-with'), name + '：沒有 AI 解讀時沒有勾選框');
        q(f, '#talk-start').click();
        await talkSend(f, '想問問', 1);
        T.eq(calls.length, 1);
        T.ok(!('reading' in calls[0]), name + '：不帶 reading');
        T.eq(calls[0].base.mode, mode, name + '：base.mode');
        T.deepEq(calls[0].base, jsonOf(GG.ai.talkBase(x)), name + '：base＝原本的請求');
      }
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  await T.check('對談：含回覆到 16 則收起輸入框並說明上限；送出時最多 15 則', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, TT = GG.TALK_TEXT, st = GG.store.create(), made = [];
    try {
      GG.CONFIG.aiTalk = true;
      const r = GG.reading.create(ysBase());
      T.ok(st.add(r).ok); made.push(r.id);
      openRecord(f, r.id);
      const calls = talkFetch(W, { status: 200, body: { reply: '回', model: 'x' } });
      (await waitFor(f, '#talk-open')).click();
      T.ok(!q(f, '#talk-with'), '沒有 AI 解讀時沒有勾選框');
      q(f, '#talk-start').click();
      for (let i = 1; i <= 8; i++) {
        T.ok(q(f, '#talk-input'), '第 ' + i + ' 次送出前有輸入框');
        await talkSend(f, '第' + i + '句', i);
      }
      T.eq(calls.length, 8);
      T.eq(calls[7].turns.length, 15, '最後一次送出 15 則');
      T.ok(calls.every(c => !('reading' in c)), '沒有解讀文字時都不帶 reading');
      T.eq(talkCount(f, '.talk-msg'), 16);
      T.ok(!q(f, '#talk-input') && !q(f, '#talk-send'), '到上限收起輸入框');
      T.eq(q(f, '#talk-limit').textContent, TT.limit, '上限說明');
      T.ok(q(f, '#talk-end') && q(f, '#talk-back'), '仍可結束或回到解讀');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  await T.check('對談：請求沒回來就離開判讀頁，結果丟掉、回來時已清空；同一頁重繪（加追記）保留對談', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, TT = GG.TALK_TEXT, st = GG.store.create(), made = [];
    try {
      GG.CONFIG.aiTalk = true;
      const r = GG.reading.create(ysBase());
      T.ok(st.add(r).ok); made.push(r.id);
      openRecord(f, r.id);
      let resolveIt = null;
      W.fetch = () => new W.Promise(res => { resolveIt = res; });
      (await waitFor(f, '#talk-open')).click();
      q(f, '#talk-start').click();
      setVal(f, '#talk-input', '還沒回來就走');
      q(f, '#talk-send').click();
      T.ok(resolveIt && q(f, '.talk-wait'), '請求送出、等候中');
      q(f, '#hist').click();
      resolveIt({ status: 200, json: () => W.Promise.resolve({ reply: '遲到的回覆', model: 'x' }) });
      await new Promise(res => setTimeout(res, 80));
      T.ok(text(f).indexOf('遲到的回覆') < 0, '離開後回來的結果不顯示');
      openRecord(f, r.id);
      await waitFor(f, '#talk-open');
      T.ok(!q(f, '.talk-msg') && text(f).indexOf('遲到的回覆') < 0 && q(f, '#talk').textContent.indexOf(TT.resumeNote) < 0, '回到判讀頁時對談已清空');
      // 同一頁重繪：加一則追記後對談仍在
      talkFetch(W, { status: 200, body: { reply: '留著', model: 'x' } });
      q(f, '#talk-open').click();
      q(f, '#talk-start').click();
      await talkSend(f, '先聊一句', 1);
      q(f, '#fu').value = '測試追記';
      q(f, '#addfu').click();
      await waitFor(f, '#talk');
      T.eq(talkCount(f, '.talk-msg'), 2, '同一筆紀錄重繪後對談保留');
      T.ok(text(f).indexOf('測試追記') >= 0, '追記已存');
    } finally { made.forEach(id => st.remove(id)); f.remove(); }
  });

  // ───── 解盤後對談：合參總結頁（對象是一席，2026-12-08）─────
  // 建一席六爻＋梅花；attach 為 false 時只占了第一種（席未完成）。測試資料在各自的 finally 刪除。
  const talkSeat = (GG, rs, ss, made, sids, attach) => {
    const b0 = ysBase();
    const s = GG.session.create({ question: b0.question, timezone: 'Asia/Taipei', plannedMethods: [{ id: 'liuyao', castOption: 'coins' }, { id: 'meihua', castOption: 'numbers' }] });
    const a = GG.reading.create(Object.assign({ sessionId: s.id }, b0));
    const m = GG.reading.createMeihua({ question: b0.question, castAt: b0.castAt, timezone: 'Asia/Taipei', meihuaInput: { method: 'numbers', numbers: [12, 34] }, sessionId: s.id });
    T.ok(ss.add(s).ok && rs.add(a).ok && rs.add(m).ok, '測試席沒有存入'); made.push(a.id, m.id); sids.push(s.id);
    T.ok(ss.attachReading(s.id, a.id, 'liuyao').ok);
    if (attach !== false) T.ok(ss.attachReading(s.id, m.id, 'meihua').ok);
    return { id: s.id, recs: [a, m] };
  };
  const openSeat = (f, sid) => { q(f, '#logo').click(); q(f, '#hist').click(); q(f, `[data-sid="${sid}"]`).click(); };

  await T.check('對談（合參總結頁）：旗標關、沒有本機開關時 DOM 沒有對談區；開關開但席未完成、aiSynthesis 關也沒有；占完才出現在 AI 合參區之後', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, rs = GG.store.create(), ss = GG.sessionStore.create(), made = [], sids = [];
    const key = GG.CONFIG.aiTalkTrialKey, prev = W.localStorage.getItem(key);
    try {
      W.localStorage.removeItem(key);
      T.eq(GG.CONFIG.aiTalk, false, '設定檔 aiTalk 預設關閉');
      const done = talkSeat(GG, rs, ss, made, sids);
      const open = talkSeat(GG, rs, ss, made, sids, false);
      openSeat(f, done.id);
      await waitFor(f, '.hs-card');
      T.ok(!q(f, '#talk') && !q(f, '.talk') && !q(f, '#talk-open'), '旗標關：合參頁 DOM 裡不該有對談區');
      T.ok(text(f).indexOf(GG.TALK_TEXT.entry) < 0, '旗標關：畫面不該有入口文字');
      GG.CONFIG.aiTalk = true; // 只改 iframe 內的記憶體
      openSeat(f, open.id);
      await waitFor(f, '.hs-card');
      T.ok(!q(f, '#talk'), '席未完成：沒有對談區');
      GG.CONFIG.aiSynthesis = false;
      openSeat(f, done.id);
      await waitFor(f, '.hs-card');
      T.ok(!q(f, '#talk'), 'aiSynthesis 關：沒有對談區');
      GG.CONFIG.aiSynthesis = true;
      openSeat(f, done.id);
      await waitFor(f, '#talk-open');
      T.ok(q(f, '#syn').compareDocumentPosition(q(f, '#talk')) & 4, '對談區在 AI 合參區之後');
      T.eq(q(f, '#talk .tag').textContent, GG.TALK_TEXT.trialTag, '旁邊標「試驗中」');
      noHScroll(f, '合參頁對談入口');
    } finally {
      made.forEach(id => rs.remove(id)); sids.forEach(id => ss.remove(id));
      if (prev === null) W.localStorage.removeItem(key); else W.localStorage.setItem(key, prev);
      f.remove();
    }
  });

  await T.check('對談（合參總結頁）：告知用合參版；勾選框帶最新合參文字；base＝合參請求；請 AI 合參後對談保留且新合參可帶入；看完整判讀後回來已清空；不寫 localStorage', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, TT = GG.TALK_TEXT, rs = GG.store.create(), ss = GG.sessionStore.create(), made = [], sids = [];
    try {
      GG.CONFIG.aiTalk = true;
      const seat = talkSeat(GG, rs, ss, made, sids);
      // 沒有合參文字：沒有勾選框、不帶 reading
      openSeat(f, seat.id);
      let calls = talkFetch(W, { status: 200, body: { reply: '好', model: 'x' } });
      (await waitFor(f, '#talk-open')).click();
      T.ok(q(f, '#talk').textContent.indexOf(GG.CONFIG.aiTalkConsentSession) >= 0, '合參頁用合參版告知');
      T.ok(q(f, '#talk').textContent.indexOf(GG.CONFIG.aiTalkConsent) < 0, '合參頁不用單筆版告知');
      T.ok(!q(f, '#talk-with'), '沒有合參文字時沒有勾選框');
      q(f, '#talk-start').click();
      T.eq(calls.length, 0, '按開始不送');
      await talkSend(f, '沒有合參也想問', 1);
      T.eq(calls.length, 1);
      T.ok(!('reading' in calls[0]), '不帶 reading');
      T.eq(calls[0].base.mode, 'synthesis', 'base 是合參請求');
      const recsNow = () => seat.recs.map(r => rs.get(r.id));
      T.deepEq(calls[0].base, jsonOf(GG.ai.talkBaseSession(ss.get(seat.id), recsNow())), 'base＝talkBaseSession');
      T.deepEq(calls[0].base, jsonOf(GG.ai.buildSynthesisRequest(ss.get(seat.id), recsNow())), 'base＝buildSynthesisRequest');
      q(f, '#talk-end').click();
      // 有合參文字：勾選框預設勾、文字是合參版、帶最新一則
      T.ok(ss.addSynthesis(seat.id, { text: '舊的合參', model: 'm1' }).ok);
      T.ok(ss.addSynthesis(seat.id, { text: '最新的合參', model: 'm2' }).ok);
      openSeat(f, seat.id);
      const before = lsDump(W);
      calls = talkFetch(W, { status: 200, body: { reply: '回一句', model: 'x' } });
      (await waitFor(f, '#talk-open')).click();
      const cb = q(f, '#talk-with');
      T.ok(cb && cb.checked, '有合參文字時出現勾選框且預設勾');
      T.ok(cb && cb.closest('label').textContent.indexOf(TT.includeSynthesis) >= 0, '勾選框用合參版文字');
      T.ok(cb && cb.closest('label').textContent.indexOf(TT.includeReading) < 0, '不用單筆版文字');
      q(f, '#talk-start').click();
      await talkSend(f, '想再問', 1);
      T.eq(calls[0].reading, '最新的合參', '帶最新一則合參文字');
      T.eq(lsDump(W), before, 'localStorage（含席與紀錄）在對談前後逐字相同');
      T.ok(JSON.stringify(ss.get(seat.id)).indexOf('回一句') < 0, '對談不寫進席');
      noHScroll(f, '合參頁對談區');
      // 請 AI 合參：只重畫合參區，進行中的對談保留
      W.fetch = (url, init) => {
        const b = JSON.parse(init.body);
        const body = b.mode === 'synthesis' ? { reading: '剛取得的合參', model: 'syn' } : { reply: '第二句回覆', model: 'x' };
        calls.push(b);
        return W.Promise.resolve({ status: 200, json: () => W.Promise.resolve(body) });
      };
      q(f, '#syn-go').click();
      await until(() => text(f).indexOf('剛取得的合參') >= 0);
      T.eq(talkCount(f, '.talk-msg'), 2, '請 AI 合參後對談仍在');
      T.ok(q(f, '#talk-input'), '輸入框仍在');
      // 結束後重開：帶的是剛取得的合參
      q(f, '#talk-end').click();
      q(f, '#talk-open').click();
      q(f, '#talk-start').click();
      await talkSend(f, '再問一句', 1);
      T.eq(calls[calls.length - 1].mode, 'talk');
      T.eq(calls[calls.length - 1].reading, '剛取得的合參', '新取得的合參文字可帶入');
      // 告知畫面開著時取得合參：勾選框跟著出現（用沒有合參的新席）
      const seat2 = talkSeat(GG, rs, ss, made, sids);
      openSeat(f, seat2.id);
      (await waitFor(f, '#talk-open')).click();
      T.ok(!q(f, '#talk-with'), '新席沒有勾選框');
      q(f, '#syn-go').click();
      await until(() => q(f, '#talk-with'));
      T.ok(q(f, '#talk-with').checked && q(f, '#talk-start'), '取得合參後告知畫面出現勾選框');
      // 看這一占的完整判讀 → 回來：已清空
      q(f, '#talk-start').click();
      await talkSend(f, '離開前一句', 1);
      T.eq(talkCount(f, '.talk-msg'), 2);
      q(f, '[data-open]').click();
      await waitFor(f, '#zone-plain');
      openSeat(f, seat2.id);
      await waitFor(f, '#talk-open');
      T.ok(!q(f, '.talk-msg') && q(f, '#talk').textContent.indexOf(TT.resumeNote) < 0, '看完整判讀後回到合參頁，對談已清空');
    } finally {
      made.forEach(id => rs.remove(id)); sids.forEach(id => ss.remove(id));
      f.remove();
    }
  });

  // ───── 合參贈圖（設計文件 2026-12-09-guanguan-sansan-art-design.md §6.4）─────
  // 直接改本機存的席（測試存下的 art 不合格、含 HTML 時的顯示端行為；這種資料 addSynthesis 本身存不進去）。
  const editSeat = (W, sid, fn) => {
    const key = 'guanguan_sessions_v1', l = JSON.parse(W.localStorage.getItem(key));
    fn(l.find(x => x && x.id === sid));
    W.localStorage.setItem(key, JSON.stringify(l));
  };
  const synFetch = (W, calls, body) => {
    W.fetch = (url, init) => {
      const b = JSON.parse(init.body);
      calls.push(b);
      return W.Promise.resolve({ status: 200, json: () => W.Promise.resolve(JSON.parse(JSON.stringify(body))) });
    };
  };
  const askSyn = async (f, want) => {
    (await waitFor(f, '#syn-go')).click();
    await until(() => text(f).indexOf(want) >= 0);
  };
  // 2026-12-09 定案：合參贈圖關閉，旗標 GG.CONFIG.aiSynthesisArt 預設關。以下贈圖測試在旗標開時跑：
  // 只改 iframe 內的設定，測完還原（同上方 withHomeArt）。
  const withSynArt = async (f, fn) => {
    const C = f.contentWindow.GG.CONFIG, prev = C.aiSynthesisArt;
    C.aiSynthesisArt = true;
    try { return await fn(); } finally { C.aiSynthesisArt = prev; }
  };
  await T.check('合參贈圖預設關：不動旗標走一次合參，請求不帶 art、沒有贈圖也不存；席裡已存 art 的合參不顯示贈圖，合參文字照常', async () => {
    T.eq(window.GG.CONFIG.aiSynthesisArt, false, '設定檔 aiSynthesisArt 預設關');
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, A = GG.ART, rs = GG.store.create(), ss = GG.sessionStore.create(), made = [], sids = [];
    try {
      T.eq(GG.CONFIG.aiSynthesisArt, false, 'iframe 內 aiSynthesisArt 預設關');
      const it = A.items[10];
      const why = '畫面裡的留白，和這次合參說的先停一停相應。';
      // 走一次合參：回應帶了合格 art 也不顯示、不存
      const s1 = talkSeat(GG, rs, ss, made, sids);
      const calls = [];
      synFetch(W, calls, { reading: '預設關的合參正文', model: 'syn', art: { id: it.id, why } });
      openSeat(f, s1.id);
      await askSyn(f, '預設關的合參正文');
      T.eq(calls.length, 1); T.eq(calls[0].mode, 'synthesis');
      T.ok(!('art' in calls[0]), '預設關：請求不帶 art');
      T.ok(!q(f, '.art-gift'), '預設關：頁面沒有贈圖');
      T.ok(!('art' in ss.get(s1.id).synthesis[0]), '預設關：不存 art');
      // 席裡已存有 art 的合參：不顯示贈圖，合參文字照常
      const s2 = talkSeat(GG, rs, ss, made, sids);
      T.ok(ss.addSynthesis(s2.id, { text: '預設關先存的合參正文', model: 'm', art: { id: it.id, why } }).ok);
      T.deepEq(ss.get(s2.id).synthesis[0].art, { id: it.id, why }, '席裡存有合格的 art');
      openSeat(f, s2.id);
      await until(() => text(f).indexOf('預設關先存的合參正文') >= 0);
      T.ok(q(f, '#syn .ai-item'), '合參文字照常顯示');
      T.ok(!q(f, '.art-gift'), '預設關：已存的 art 不顯示');
    } finally {
      made.forEach(id => rs.remove(id)); sids.forEach(id => ss.remove(id));
      f.remove();
    }
  });
  await T.check('合參贈圖：合格 art 顯示在合參文字之後（圖、標題、理由、標籤、圖的文字、參參連結）並存進席；重開同一席仍是同一幅；手機不橫向捲動', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, A = GG.ART, rs = GG.store.create(), ss = GG.sessionStore.create(), made = [], sids = [];
    try {
      T.eq(GG.CONFIG.aiSynthesisArt, false, '設定檔 aiSynthesisArt 預設關（以下在旗標開時跑）');
      await withSynArt(f, async () => {
      T.eq(A.text.giftTitle, '送你一幅圖'); T.eq(A.text.giftLabel, 'AI 依這次合參挑的圖，不是占斷的一部分。');
      const it = A.items.find(x => x.textKind === 'quote' && x.verified === true && x.credit);
      const why = '畫面裡雲慢慢升起，和這次合參說的先停一停相應。';
      const seat = talkSeat(GG, rs, ss, made, sids);
      const calls = [];
      synFetch(W, calls, { reading: '贈圖測試的合參正文', model: 'syn', art: { id: it.id, why: '  ' + why + ' ' } });
      openSeat(f, seat.id);
      await askSyn(f, '贈圖測試的合參正文');
      T.eq(calls.length, 1); T.eq(calls[0].mode, 'synthesis'); T.eq(calls[0].art, 1, '請求帶 art:1');
      const checkGift = where => {
        const g = q(f, '#syn .art-gift');
        T.ok(g, where + '：要有贈圖區');
        if (!g) return;
        const item = g.closest('.ai-item');
        T.ok(item && item.textContent.indexOf('贈圖測試的合參正文') >= 0, where + '：贈圖在這則合參裡');
        const body = [...item.querySelectorAll('p')].find(p => p.textContent.indexOf('贈圖測試的合參正文') >= 0);
        T.ok(body && (body.compareDocumentPosition(g) & 4), where + '：贈圖在合參文字之後');
        const img = g.querySelector('img');
        T.ok(img, where + '：要有圖');
        T.eq(img.getAttribute('src'), 'assets/sansan/' + it.file + '?v=' + GG.ICONS.v, where + '：圖的網址帶發版號');
        T.eq(img.getAttribute('alt'), it.alt, where + '：alt 取清單');
        const t = g.textContent;
        T.ok(t.indexOf(A.text.giftTitle) >= 0, where + '：小標');
        T.eq(g.querySelector('.art-title').textContent, it.title, where + '：標題');
        T.eq(g.querySelector('.art-why').textContent, why, where + '：AI 的理由（去頭尾空白）');
        T.eq(g.querySelector('.art-gift-label').textContent, A.text.giftLabel, where + '：標籤');
        T.eq(g.querySelector('.art-text').textContent, it.text, where + '：查核過的引文照首頁規則顯示');
        T.eq(g.querySelector('.art-credit').textContent, it.credit, where + '：出處');
        const order = ['.art-title', '.art-why', '.art-gift-label', '.art-text', '.art-from'].map(s => g.querySelector(s));
        order.slice(1).forEach((x, i) => T.ok(order[i].compareDocumentPosition(x) & 4, where + '：順序第 ' + (i + 2) + ' 項'));
        const a = g.querySelector('.art-from a');
        T.ok(g.querySelector('.art-from').textContent.indexOf(A.text.credit) >= 0, where + '：圖與文字來自參參');
        T.ok(a && a.getAttribute('href') === A.siteUrl && a.target === '_blank' && a.rel === 'noopener', where + '：到參參看看連結');
        T.eq(a && a.textContent, A.text.creditLink);
      };
      checkGift('剛取得');
      const saved = ss.get(seat.id).synthesis;
      T.eq(saved.length, 1);
      T.deepEq(saved[0].art, { id: it.id, why }, '存進席的是整理後的 art');
      await until(() => { const i = q(f, '#syn .art-gift img'); return i && i.complete && i.naturalWidth > 0; });
      noHScroll(f, '合參贈圖');
      // 離開再回到同一席：同一幅
      q(f, '[data-open]').click();
      await waitFor(f, '#zone-plain');
      openSeat(f, seat.id);
      await waitFor(f, '#syn .art-gift');
      checkGift('重開同一席');
      T.eq(W.document.querySelectorAll('#syn .art-gift').length, 1, '只有一幅');
      await until(() => { const i = q(f, '#syn .art-gift img'); return i && i.complete && i.naturalWidth > 0; });
      noHScroll(f, '重開的合參贈圖');
      // 沒有引文的作品：只顯示標題（不出現 art-text）時也照首頁規則
      const none = A.items.find(x => x.textKind === 'quote' && x.verified !== true);
      if (none) {
        editSeat(W, seat.id, s => { s.synthesis[0].art.id = none.id; });
        openSeat(f, seat.id);
        await waitFor(f, '#syn .art-gift');
        T.eq(q(f, '#syn .art-gift .art-title').textContent, none.title);
        T.ok(!q(f, '#syn .art-gift .art-text') && !q(f, '#syn .art-gift .art-credit'), '未查核的引文不顯示文字與出處（同首頁）');
      }
      });
    } finally {
      made.forEach(id => rs.remove(id)); sids.forEach(id => ss.remove(id));
      f.remove();
    }
  });
  await T.check('合參贈圖：回應沒有 art 或 art 不合格 → 不顯示也不存；旗標關 → 請求不帶 art、不顯示；addSynthesis 丟掉不合格的 art 但合參照存', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, A = GG.ART, rs = GG.store.create(), ss = GG.sessionStore.create(), made = [], sids = [];
    try { await withSynArt(f, async () => {
      const it = A.items[10];
      const why = '畫面裡的留白，和這次合參說的先停一停相應。';
      // 回應沒有 art
      const s1 = talkSeat(GG, rs, ss, made, sids);
      let calls = [];
      synFetch(W, calls, { reading: '沒有贈圖的合參正文', model: 'syn' });
      openSeat(f, s1.id);
      await askSyn(f, '沒有贈圖的合參正文');
      T.eq(calls[0].art, 1, '旗標開仍帶 art:1');
      T.ok(!q(f, '.art-gift'), '回應沒有 art：不顯示');
      T.ok(!('art' in ss.get(s1.id).synthesis[0]), '回應沒有 art：不存');
      // 回應的 art 不合格
      const s2 = talkSeat(GG, rs, ss, made, sids);
      calls = [];
      synFetch(W, calls, { reading: '贈圖不合格的合參正文', model: 'syn', art: { id: 'no-such-art', why } });
      openSeat(f, s2.id);
      await askSyn(f, '贈圖不合格的合參正文');
      T.ok(!q(f, '.art-gift'), 'art 不合格：不顯示');
      T.ok(!('art' in ss.get(s2.id).synthesis[0]), 'art 不合格：不存');
      // 旗標關：請求不帶 art，回應帶了合格 art 也不顯示、不存；已存 art 的席也不顯示
      const s3 = talkSeat(GG, rs, ss, made, sids);
      T.ok(ss.addSynthesis(s3.id, { text: '先存的合參', model: 'm', art: { id: it.id, why } }).ok);
      T.deepEq(ss.get(s3.id).synthesis[0].art, { id: it.id, why }, 'addSynthesis 存下合格的 art');
      GG.CONFIG.aiSynthesisArt = false; // 只改 iframe 內的記憶體
      calls = [];
      synFetch(W, calls, { reading: '旗標關的合參正文', model: 'syn', art: { id: it.id, why } });
      openSeat(f, s3.id);
      await waitFor(f, '#syn-go');
      T.ok(!q(f, '.art-gift'), '旗標關：已存的 art 不顯示');
      await askSyn(f, '旗標關的合參正文');
      T.ok(!('art' in calls[0]), '旗標關：請求不帶 art');
      T.ok(!q(f, '.art-gift'), '旗標關：不顯示');
      T.ok(!('art' in ss.get(s3.id).synthesis[1]), '旗標關：不存');
      GG.CONFIG.aiSynthesisArt = true;
      openSeat(f, s3.id);
      await waitFor(f, '#syn .art-gift');
      T.eq(W.document.querySelectorAll('#syn .art-gift').length, 1, '旗標開回來：先存的那則顯示');
      // addSynthesis：不合格的 art 丟掉，合參照存
      const s4 = talkSeat(GG, rs, ss, made, sids);
      const bads = [{ id: 'no-such-art', why }, { id: it.id, why: '太短' }, { id: it.id, why: '<b>' + why + '</b>' }, 'x', null, [it.id, why]];
      bads.forEach((art, i) => {
        T.ok(ss.addSynthesis(s4.id, { text: '第 ' + i + ' 則', model: 'm', art }).ok, '第 ' + i + ' 則照存');
        const last = ss.get(s4.id).synthesis.slice(-1)[0];
        T.eq(last.text, '第 ' + i + ' 則'); T.ok(!('art' in last), '第 ' + i + ' 種不合格的 art 不存：' + JSON.stringify(art));
      });
      T.ok(ss.addSynthesis(s4.id, { text: '沒有 art', model: 'm' }).ok);
      T.ok(!('art' in ss.get(s4.id).synthesis.slice(-1)[0]), '沒有 art 就不寫這個鍵');
    }); } finally {
      made.forEach(id => rs.remove(id)); sids.forEach(id => ss.remove(id));
      f.remove();
    }
  });
  await T.check('合參贈圖：存下的 id 不在清單不顯示；理由含 HTML 字樣照字面顯示不變成元素；圖載入失敗整區收起', async () => {
    const f = await openApp();
    const W = f.contentWindow, GG = W.GG, A = GG.ART, rs = GG.store.create(), ss = GG.sessionStore.create(), made = [], sids = [];
    const itIdx = 12, file0 = A.items[itIdx].file;
    try { await withSynArt(f, async () => {
      const it = A.items[itIdx];
      const why = '畫面裡的留白，和這次合參說的先停一停相應。';
      const seat = talkSeat(GG, rs, ss, made, sids);
      T.ok(ss.addSynthesis(seat.id, { text: '存好的合參正文', model: 'm', art: { id: it.id, why } }).ok);
      openSeat(f, seat.id);
      await waitFor(f, '#syn .art-gift');
      // id 不在清單
      editSeat(W, seat.id, s => { s.synthesis[0].art.id = 'gone-from-list'; });
      openSeat(f, seat.id);
      await waitFor(f, '#syn .ai-item');
      T.ok(text(f).indexOf('存好的合參正文') >= 0, '合參文字照常');
      T.ok(!q(f, '.art-gift'), 'id 不在清單：不顯示');
      // 理由含 HTML 字樣：照字面
      const evil = '<b id="gg-evil-b">粗</b><img id="gg-evil-img" src="x" onerror="window.ggEvil=1">';
      editSeat(W, seat.id, s => { s.synthesis[0].art = { id: it.id, why: evil }; });
      openSeat(f, seat.id);
      await waitFor(f, '#syn .art-gift');
      T.ok(!q(f, '#gg-evil-b') && !q(f, '#gg-evil-img'), '理由裡的 HTML 不可變成元素');
      T.eq(q(f, '#syn .art-gift .art-why').textContent, evil, '照字面顯示');
      T.eq(q(f, '#syn .art-gift .art-why').children.length, 0);
      // 圖載入失敗：整區收起，不留破圖（只改 iframe 內記憶體的檔名）
      editSeat(W, seat.id, s => { s.synthesis[0].art = { id: it.id, why }; });
      it.file = 'no-such-file-for-test.svg';
      openSeat(f, seat.id);
      await waitFor(f, '#syn .ai-item');
      await until(() => !q(f, '.art-gift'));
      T.ok(!q(f, '.art-gift') && text(f).indexOf('存好的合參正文') >= 0, '圖載入失敗：整區收起，合參文字照常');
    }); } finally {
      A.items[itIdx].file = file0;
      made.forEach(id => rs.remove(id)); sids.forEach(id => ss.remove(id));
      f.remove();
    }
  });

  // 2026-12-09 先撤下阿析：預設設定（aiTalk、aiTalkTrial 都是 false）下，本機開關與 ?trial=talk 都不給入口。
  await T.check('對談先撤下（預設設定）：本機開關為 \'1\' 或用 ?trial=talk 開頁，單筆判讀頁與合參總結頁都沒有對談區；?trial=talk 不寫入本機開關', async () => {
    const key = window.GG.CONFIG.aiTalkTrialKey, prev = localStorage.getItem(key);
    const made = [], sids = [];
    let f = null, rs = null, ss = null;
    const noTalk = (where) => {
      T.ok(!q(f, '#talk') && !q(f, '.talk') && !q(f, '#talk-open'), where + '：DOM 裡不該有對談區');
      T.ok(text(f).indexOf(f.contentWindow.GG.TALK_TEXT.entry) < 0, where + '：畫面不該有入口文字');
    };
    try {
      localStorage.setItem(key, '1');
      f = await openApp();
      let GG = f.contentWindow.GG;
      rs = GG.store.create(); ss = GG.sessionStore.create();
      T.eq(GG.CONFIG.aiTalk, false, '設定檔 aiTalk 預設關閉');
      T.eq(GG.CONFIG.aiTalkTrial, false, '設定檔 aiTalkTrial 預設關閉');
      T.eq(f.contentWindow.localStorage.getItem(key), '1', '本機開關鍵為 1');
      const r = GG.reading.create(ysBase());
      T.ok(rs.add(r).ok, '測試紀錄沒有存入'); made.push(r.id);
      T.ok(rs.addAiReading(r.id, { text: AI6, model: 'talk-off-1' }).ok);
      const seat = talkSeat(GG, rs, ss, made, sids);
      openRecord(f, r.id);
      await waitFor(f, '#zone-plain');
      noTalk('本機開關：單筆判讀頁');
      openSeat(f, seat.id);
      await waitFor(f, '.hs-card');
      noTalk('本機開關：合參總結頁');
      // 對照：同一份資料在 aiTalkTrial 改回 true 時會出現入口（確定上面不是因為別的條件而沒有）
      GG.CONFIG.aiTalkTrial = true; // 只改 iframe 內的記憶體
      openRecord(f, r.id);
      T.ok(await waitFor(f, '#talk-open'), '對照：aiTalkTrial 開時單筆判讀頁有入口');
      openSeat(f, seat.id);
      await waitFor(f, '.hs-card');
      T.ok(await waitFor(f, '#talk-open'), '對照：aiTalkTrial 開時合參總結頁有入口');
      f.remove(); f = null;
      localStorage.removeItem(key);
      f = await openApp('trial=talk');
      GG = f.contentWindow.GG;
      rs = GG.store.create(); ss = GG.sessionStore.create();
      T.eq(f.contentWindow.localStorage.getItem(key), null, '?trial=talk 不寫入本機開關');
      openRecord(f, r.id);
      await waitFor(f, '#zone-plain');
      noTalk('?trial=talk：單筆判讀頁');
      openSeat(f, seat.id);
      await waitFor(f, '.hs-card');
      noTalk('?trial=talk：合參總結頁');
    } finally {
      if (rs) made.forEach(id => rs.remove(id));
      if (ss) sids.forEach(id => ss.remove(id));
      if (prev === null) localStorage.removeItem(key); else localStorage.setItem(key, prev);
      if (f) f.remove();
    }
  });

  // 2026-12-07 視覺改版：圖檔都在、SVG 安全；文字色對紙與區塊底的對比 ≥ 4.5。
  await T.check('GG.ICONS 每一項的 SVG 都拿得到，且不含 script、外連、內嵌圖片、use、樣式表、foreignObject', async () => {
    const I = window.GG.ICONS;
    T.ok(I && I.v, '缺 GG.ICONS');
    T.eq(I.v, VERSION, 'GG.ICONS.v 要等於發版號');
    const keys = Object.keys(I).filter(k => k !== 'v');
    T.ok(keys.length >= 17, '圖示太少：' + keys.length);
    T.ok(!('logo' in I) && !('eye' in I) && I.mark && I.mark.file === 'mark.svg', 'logo 鍵改名 mark、eye 已刪');
    for (const k of keys) {
      const it = I[k];
      T.ok(/\.svg$/.test(it.file), k + ' 要是 .svg：' + it.file);
      T.ok(+it.w > 0 && +it.h > 0, k + ' 要有 w／h');
      const res = await fetch('../assets/icons/' + it.file, { cache: 'no-store' });
      T.eq(res.status, 200, k + ' 檔案拿不到：' + it.file);
      const t = (await res.text()).trim();
      T.ok(/^<svg[\s>]/.test(t), k + ' 內容要以 <svg 開頭');
      ['<script', 'href=', '<image', '<use', '<style', '<foreignObject'].forEach(bad =>
        T.ok(t.toLowerCase().indexOf(bad.toLowerCase()) < 0, k + ' 不得含 ' + bad));
      const vb = t.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
      T.ok(vb && +vb[1] === +it.w && +vb[2] === +it.h, k + ' 的 w／h 要等於 viewBox：' + (vb ? vb[1] + '×' + vb[2] : '無'));
      // 固有尺寸：沒有 width／height 的 SVG 畫進 Canvas（分享圖卡）可能畫不出來或尺寸不對。
      const root = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
      T.ok(root.hasAttribute('width') && root.hasAttribute('height'), k + ' 的根元素要有 width、height');
      T.ok(+root.getAttribute('width') === +it.w && +root.getAttribute('height') === +it.h,
        k + ' 的 width／height 要等於 GG.ICONS 的 w／h：' + root.getAttribute('width') + '×' + root.getAttribute('height'));
    }
  });
  await T.check('文字色對紙與區塊底的對比 ≥ 4.5；主按鈕紙色字對墨底 ≥ 4.5', async () => {
    const f = await openApp();
    try {
      const W = f.contentWindow, cs = W.getComputedStyle(W.document.documentElement);
      const hex = name => {
        const v = cs.getPropertyValue(name).trim();
        const m = v.match(/^#([0-9a-f]{6})$/i);
        T.ok(m, name + ' 要是六位色碼：' + v);
        return m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)) : [0, 0, 0];
      };
      const lum = rgb => { const c = rgb.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      ['--ink', '--ink-soft', '--ink-faint', '--accent', '--warn'].forEach(fg => ['--paper', '--card'].forEach(bg => {
        const r = ratio(hex(fg), hex(bg));
        T.ok(r >= 4.5, fg + ' 對 ' + bg + ' 對比 ' + r.toFixed(2) + ' 低於 4.5');
      }));
      // 標籤、動爻列等以 --accent-soft／--warn-soft 為底的文字（--ink-faint 不放在這兩種底上）
      ['--ink', '--ink-soft', '--accent', '--warn'].forEach(fg => ['--accent-soft', '--warn-soft'].forEach(bg => {
        const r = ratio(hex(fg), hex(bg));
        T.ok(r >= 4.5, fg + ' 對 ' + bg + ' 對比 ' + r.toFixed(2) + ' 低於 4.5');
      }));
      const r = ratio(hex('--paper'), hex('--ink'));
      T.ok(r >= 4.5, '主按鈕紙色字對墨底對比 ' + r.toFixed(2) + ' 低於 4.5');
      T.eq(hex('--paper').join(','), '242,238,228', '--paper 為 #F2EEE4');
      q(f, '#enter').click();
      const btn = q(f, '#bar .btn-primary');
      T.ok(btn, '問事頁要有主按鈕');
      if (btn) {
        const b = W.getComputedStyle(btn);
        T.eq(b.backgroundColor, 'rgb(53, 54, 49)', '主按鈕墨色實心');
      }
    } finally { f.remove(); }
  });
});
