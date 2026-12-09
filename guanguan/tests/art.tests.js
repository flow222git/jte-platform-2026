// 觀觀 × 參參 共用圖（GG.ART，data/art.js）的資料檢查。設計文件：docs/superpowers/specs/2026-12-09-guanguan-sansan-art-design.md §3、§5、§7。
// 首頁換圖的畫面行為在 page.tests.js。
T.suite('art', async () => {
  const A = window.GG && GG.ART;
  const KINDS = ['quote', 'paraphrase', 'theme', 'still', 'none'];
  await T.check('GG.ART：來源、網址、時間與固定文案', () => {
    T.ok(A, '缺 GG.ART（data/art.js 沒載入）');
    T.eq(A.source.repo, 'sansan', 'source.repo');
    T.ok(/^[0-9a-f]{40}$/.test(A.source.commit), '來源 commit 要是完整 40 碼：' + A.source.commit);
    T.ok(/^\d{4}-\d{2}-\d{2}$/.test(A.source.syncedAt), 'syncedAt 只記日期：' + A.source.syncedAt);
    T.eq(A.siteUrl, 'https://flow222git.github.io/sansan-site/', '參參公開網站');
    T.eq(A.delayMs, 5000, '山徑停留 5 秒');
    T.eq(A.fadeMs, 600, '淡出淡入 600ms');
    T.deepEq(A.text, { credit: '圖與文字來自參參', creditLink: '到參參看看 →',
      giftTitle: '送你一幅圖', giftLabel: 'AI 依這次合參挑的圖，不是占斷的一部分。' }, '說明區最後一行與合參贈圖區的文案');
  });
  await T.check('GG.ART.items：70 幅（主圖 14、作品 56），id 與檔名不重複，欄位齊全', () => {
    const L = A.items;
    T.eq(L.length, 70, '幅數');
    T.eq(L.filter(x => x.kind === 'hero').length, 14, '主圖數');
    T.eq(L.filter(x => x.kind === 'work').length, 56, '作品數');
    T.eq(new Set(L.map(x => x.id)).size, 70, 'id 重複');
    T.eq(new Set(L.map(x => x.file)).size, 70, '檔名重複');
    L.forEach(x => {
      const w = x.id + '：';
      T.ok(new RegExp('^' + x.kind + '-\\d\\d-[a-z0-9-]+$').test(x.id), w + 'id 格式要與 kind 相符');
      T.eq(x.file, x.id + '.svg', w + '檔名');
      T.ok(!/-(base|part)\.svg$/.test(x.file), w + '不收動態用的 base／part');
      T.ok(Number.isInteger(x.w) && Number.isInteger(x.h) && x.w > 0 && x.h > 0, w + '寬高');
      T.ok(typeof x.title === 'string' && x.title.trim() && !/^\d/.test(x.title), w + '標題要有、且不帶編號：' + x.title);
      T.ok(typeof x.alt === 'string' && x.alt.trim().length > 0, w + 'alt');
      T.ok(KINDS.indexOf(x.textKind) >= 0, w + 'textKind：' + x.textKind);
      T.ok(typeof x.text === 'string' && typeof x.credit === 'string', w + 'text／credit 要是字串');
      T.eq(typeof x.verified, 'boolean', w + 'verified 要是布林');
      if (x.textKind === 'none') T.ok(x.text === '' && x.credit === '', w + '沒有文字時 text、credit 為空');
      else T.ok(x.text.trim().length > 0, w + '有 textKind 就要有文字');
      if (x.textKind === 'theme') T.ok(x.credit.indexOf('非原典引句') >= 0, w + 'theme 的出處要註明非原典引句');
    });
  });
  await T.check('作品只有 paraphrase／still、credit 不帶原典出處；主圖的 textKind 依參參資料', () => {
    const W = A.items.filter(x => x.kind === 'work'), H = A.items.filter(x => x.kind === 'hero');
    W.forEach(x => {
      T.ok(x.textKind === 'paraphrase' || x.textKind === 'still', x.id + ' 作品的 textKind：' + x.textKind);
      T.ok(/^參參/.test(x.credit), x.id + ' 作品的 credit 要以「參參」開頭：' + x.credit);
      T.eq(x.textKind === 'still', x.credit.indexOf('靜景') >= 0, x.id + ' 靜景');
      T.eq(x.verified, false, x.id + ' 作品不標 verified');
    });
    T.eq(H.filter(x => x.textKind === 'quote').length, 11, '主圖引文 11 句');
    T.deepEq(H.filter(x => x.textKind === 'theme').map(x => x.id), ['hero-13-autumn', 'hero-14-window-tea'], '主圖策展主題');
    T.deepEq(H.filter(x => x.textKind === 'none').map(x => x.id), ['hero-08-persimmons'], '主圖沒有文字');
  });
  await T.check('verified 只出現在查核表裡、而且文字逐字相同的主圖引文', async () => {
    const res = await fetch('../tools/art-quotes-verified.json', { cache: 'no-store' });
    T.eq(res.status, 200, '查核表拿不到');
    const table = await res.json();
    T.ok(Array.isArray(table.verified), '查核表要有 verified 陣列');
    table.verified.forEach(e => T.ok(e && typeof e.id === 'string' && typeof e.text === 'string', '查核表每筆要有 id、text'));
    A.items.forEach(x => {
      const want = x.textKind === 'quote' && table.verified.some(e => e.id === x.id && e.text === x.text);
      T.eq(x.verified, want, x.id + ' 的 verified 要與查核表一致');
    });
  });
  await T.check('assets/sansan/manifest.json 與 GG.ART 一致；作者一律「參參」、有授權說明、記來源 commit', async () => {
    const res = await fetch('../assets/sansan/manifest.json', { cache: 'no-store' });
    T.eq(res.status, 200, 'manifest 拿不到');
    const m = await res.json();
    T.deepEq(m.source, A.source, '來源 commit 與同步日期');
    T.eq(m.author, '參參', '作者');
    T.ok(typeof m.license === 'string' && m.license.length > 0, '授權說明');
    T.eq(m.items.length, A.items.length, '幅數');
    m.items.forEach((x, i) => {
      const a = A.items[i];
      T.ok(a && x.id === a.id && x.file === a.file && x.w === a.w && x.h === a.h && x.alt === a.alt, '第 ' + (i + 1) + ' 幅與 GG.ART 不同：' + x.id);
      T.eq(x.author, '參參', x.id + ' 作者');
      T.ok(x.license && /^assets\/(heroes|works)\/[\w-]+\.svg$/.test(x.sourceFile), x.id + ' 授權說明與來源檔');
    });
  });
  await T.check('每幅 SVG 都拿得到，不含 script、外連、內嵌圖片、use、樣式表、foreignObject，且有固有尺寸', async () => {
    for (const x of A.items) {
      const res = await fetch('../assets/sansan/' + x.file, { cache: 'no-store' });
      T.eq(res.status, 200, x.file + ' 拿不到');
      const t = (await res.text()).trim();
      T.ok(/^<svg[\s>]/.test(t), x.file + ' 要以 <svg 開頭');
      ['<script', 'href=', '<image', '<use', '<style', '<foreignObject', 'url(http', '@import', 'javascript:'].forEach(bad =>
        T.ok(t.toLowerCase().indexOf(bad.toLowerCase()) < 0, x.file + ' 不得含 ' + bad));
      const root = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
      T.eq(root.nodeName, 'svg', x.file + ' 解析失敗');
      T.eq(root.getAttribute('viewBox'), '0 0 ' + x.w + ' ' + x.h, x.file + ' 的 viewBox 要等於 w／h');
      T.ok(+root.getAttribute('width') === x.w && +root.getAttribute('height') === x.h,
        x.file + ' 的根元素要有 width／height 且等於 w／h：' + root.getAttribute('width') + '×' + root.getAttribute('height'));
    }
  });
});
