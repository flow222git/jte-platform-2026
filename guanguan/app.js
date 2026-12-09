// 觀觀畫面：唯一碰 DOM 的檔案（古錢與爻條的 HTML 字串在 ui-coins.js）。所有使用者文字都經過 esc() 才進 innerHTML。
// 首頁只有一個入口「開始問事」（showAsk）：勾一種方法走下面的單卦動線，勾兩種以上走多法合參（確認開席）。
// 動線照 ven-i 卜易：首頁 → 問事 → 靜心 → 擲錢或分蓍（n/6）→ 六爻已成、按「看卦象」→ 判讀。
// 梅花易數：問事 → 靜心 → 按下起卦（時間或兩個數字）→ 判讀。紀錄依 GG.methods.methodOf 分流顯示。
// 擲筊：問事 → 靜心 → 線上擲一次或實體三選一 → 結果（一問一筊，不重擲）。線上求籤：問事 → 靜心 → 求籤（只見籤號與干支）
// → 擲筊確認，非聖筊只能重抽、聖筊才揭曉並存檔。實體籤：問事 → 輸入籤系與籤號、比對版本 → 存檔。筊杯圖與詩句排版在 ui-qian.js。
// 多法合參（一問一席）：問事頁勾兩種以上 → 確認開席 → 逐一占（沿用上面的起卦畫面）→ 合參總結。席存在 guanguan_sessions_v1。
// 席內擲筊一問一筊、擲出即存；席內求籤每抽一支就把籤號記進席（castStarts），中途離開前抽過的次數也計入總結卡。
(() => {
  const GG = window.GG;
  const UI = GG.ui;
  const $app = document.getElementById('app');
  const $bar = document.getElementById('bar');
  const store = GG.store.create();
  const sessions = GG.sessionStore ? GG.sessionStore.create() : null;
  const OUTCOME = { hit: '應驗', miss: '未應驗', unclear: '無法判定' };
  const STATUS = { pending: '待查證', verified: '已查證', disputed: '來源有異文', draft: '練息場自譯草稿' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const toLocalInput = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const fmt = iso => { const d = new Date(iso); return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const by = id => document.getElementById(id);
  // 本機設定（目前只有子時換日方式）。讀寫失敗時退回預設，不影響起卦。
  const ZI_LABEL = { '23': '23:00 換日（子初換日）', '00': '00:00 換日（子正換日）' };
  // 選單上的說明比 ZI_LABEL 多一句待查證提醒；排盤區與紀錄仍用 ZI_LABEL。
  const ZI_OPTION = { '23': ZI_LABEL['23'], '00': ZI_LABEL['00'] + '（晚子時時干取次日，待查證）' };
  function loadSettings() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(GG.CONFIG.settingsKey) || '{}') || {}; } catch (e) { s = {}; }
    return { ziRule: ZI_LABEL[s.ziRule] ? s.ziRule : GG.CONFIG.ziRuleDefault };
  }
  function saveSettings(s) {
    try { localStorage.setItem(GG.CONFIG.settingsKey, JSON.stringify(s)); return true; } catch (e) { return false; }
  }
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LEAVE_MSG = '起卦到一半離開，這次的結果不會保存。確定要離開嗎？';
  const PAUSE_MS = 700; // 每爻擲完停一下再長出（ven-i 同值）
  let draft = null; // 進行中的這一卦：問題、設定、已擲錢面或已分蓍的爻；第六爻完成存檔後帶 saved
  let view = 0;     // 每次換畫面加一，讓延遲重繪不會蓋掉使用者已切走的畫面
  // 解盤後對談（試玩版）：只在記憶體。同一個對象（單筆紀錄或一席）的頁面重繪保留；換到別的畫面就清空（見 render）。
  let talkMem = null;
  // 網址 ?trial=talk／?trial=off 切換這台裝置的對談本機開關（只動 CONFIG.aiTalkTrialKey 這個鍵）；CONFIG.aiTalkTrial 為 false 時 ?trial=talk 不寫入。
  if (GG.ai && GG.ai.applyTrialParam) GG.ai.applyTrialParam(window.location.search);
  // 最近一次操作是滑鼠／觸控還是鍵盤：重繪後把焦點移到新按鈕時，只有鍵盤操作才顯示焦點框。
  let pointerUsed = false;
  document.addEventListener('pointerdown', () => { pointerUsed = true; document.documentElement.classList.add('pointer'); }, true);
  document.addEventListener('keydown', () => { pointerUsed = false; document.documentElement.classList.remove('pointer'); }, true);
  function refocus(el) {
    if (!el) return;
    try { el.focus({ focusVisible: !pointerUsed }); } catch (e) { el.focus(); }
  }

  document.getElementById('stamp').textContent = GG.CONFIG.stamp + (store.persistent ? '' : '・這個瀏覽器無法保存紀錄');
  // 線上求籤揭曉前已抽過籤也算起卦到一半：離開就不保存（看不到詩，不構成挑籤）。
  const midCast = () => !!(draft && !draft.saved && ((draft.coins && draft.coins.length) || (draft.yarrow && draft.yarrow.length) || (draft.qp && draft.qp.draws.length)));
  // 擲到一半切走等於重擲，先確認；確定離開就丟掉這次。
  // 席內線上求籤：問事紀錄不存，但抽過的籤號已記進席，離開確認要照實說。
  const leaveMsg = () => (draft && draft.seat && draft.qp ? GG.QIAN_TEXT.seatLeaveMsg : LEAVE_MSG);
  function leave() {
    if (midCast() && !confirm(leaveMsg())) return false;
    draft = null;
    return true;
  }
  // 多數瀏覽器不顯示自訂文字，只顯示內建的離開提示；仍帶上同一句，支援的瀏覽器會顯示。
  window.addEventListener('beforeunload', e => { if (midCast()) { e.preventDefault(); e.returnValue = leaveMsg(); return leaveMsg(); } });
  by('logo').addEventListener('click', () => { if (leave()) showHome(); });

  // 席內六爻：第一爻顯示時記一筆起卦開始（追加、不刪）；之後中途離開再重起，總結頁就看得到次數。
  function logCastStart() {
    if (!draft || !draft.seat || draft.startLogged || draft.seat.methodId !== 'liuyao' || !sessions) return;
    draft.startLogged = true;
    try { sessions.addCastStart(draft.seat.sessionId, { methodId: 'liuyao', at: new Date().toISOString() }); } catch (e) { /* 存不了也不擋起卦 */ }
  }
  const startsOf = (s, id) => (Array.isArray(s.castStarts) ? s.castStarts : []).filter(x => x && x.methodId === id).length;

  // 換畫面：內文進 #app，主按鈕進固定在底部的 #bar（沒有就收起）。
  // talkId：判讀頁傳入紀錄 id、合參總結頁傳入 'session:' + 席 id（對談對象的 key）；與記憶體中的對談同一個對象才保留，
  // 其餘一律清空（還沒回來的請求結果因此丟掉）。
  function render(html, barHTML, talkId) {
    view++;
    // 首頁主圖的換圖計時只活在首頁：任何換畫面都先取消（回首頁由 showHome 重新開始）。
    stopArt();
    if (talkMem && (talkId == null || talkMem.id !== talkId)) talkMem = null;
    // is-home 標記首頁（showHome 會再加回）；品牌列各畫面都顯示。
    document.body.classList.remove('is-home');
    // 拍照辨識的預覽網址與照片只活在實體籤畫面；換畫面就收掉。
    if (GG.uiPhoto) GG.uiPhoto.release();
    $app.innerHTML = `<div class="step">${html}</div>`;
    $bar.innerHTML = barHTML ? `<div class="bar-inner">${barHTML}</div>` : '';
    $bar.hidden = !barHTML;
    window.scrollTo(0, 0);
  }
  // 方法註冊表的起卦方式（銅錢／蓍草、時間／數字）；註冊表沒載入時回傳空陣列。
  const optionsOf = id => ((GG.methods && GG.methods.get(id)) || {}).castOptions || [];
  const optionName = (id, opt) => (optionsOf(id).find(o => o.id === opt) || {}).name || opt;
  const backLink = (label = '← 回首頁') => `<button type="button" class="home-link" id="back">${label}</button>`;
  const head = (eyebrow, title, hint) => `<p class="q-eyebrow">${eyebrow}</p><h2 class="q">${title}</h2>${hint ? `<p class="q-hint">${hint}</p>` : ''}`;
  function copyText(text, btn) {
    const fallback = () => {
      const ta = document.createElement('textarea'); ta.value = text; ta.rows = 6;
      $app.appendChild(ta); ta.select(); btn.textContent = '請手動複製下方文字';
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { btn.textContent = '已複製'; }, fallback);
    else fallback();
  }

  // 裝飾圖案（GG.ICONS）：裝飾用，alt 空、aria-hidden 不讀出；顯示大小由 guanguan.css 的 class 控制。
  const IC = GG.ICONS || {};
  const iconHTML = (key, cls) => {
    const x = IC[key];
    return x ? `<img src="assets/icons/${esc(x.file)}?v=${esc(IC.v)}" alt="" aria-hidden="true" width="${+x.w}" height="${+x.h}" loading="lazy" decoding="async" class="ic ${cls}">` : '';
  };
  // 擲筊結果文字（名稱＋筊面）前加該結果的小圖；文字照舊 escape。
  const jbResultHTML = x => iconHTML(x.icon, 'ic-jb') + esc(x.name + '（' + x.faces + '）');
  // DOM 組的狀態訊息與 AI 按鈕：在元素開頭插入小圖（文字仍以 textContent 設定）。
  const withIcon = (node, key, cls) => { node.insertAdjacentHTML('afterbegin', iconHTML(key, cls)); return node; };
  const aiLabelHTML = t => iconHTML('aiCompanion', 'ic-btn') + esc(t);

  // 首頁主圖（觀觀 × 參參，設計文件 2026-12-09-guanguan-sansan-art-design.md §4）：先顯示山徑，GG.ART.delayMs 後
  // 換成隨機一幅參參的圖（清單與文案在 data/art.js），之後停住。圖先載好才換；載入失敗就留在山徑，不顯示錯誤。
  // 這次要換的那一幅在進首頁時就選好，說明區先畫好但看不見（visibility），換圖時下方按鈕不會跳動。
  // 圖用 <img> 載入（SVG 內的 script 不執行）；自動換圖不用 aria-live 播報。
  // 2026-12-09 定案首頁不接參參：只在 CONFIG.homeArt 為 true 時用（預設關），程式保留。
  let artTimer = 0;    // 換圖計時
  let artRun = null;   // 這一次首頁的換圖狀態；離開首頁（render）就作廢
  let artLast = '';    // 同一次開頁上一次換上的那一幅，回首頁不重複
  function stopArt() {
    clearTimeout(artTimer);
    artTimer = 0;
    if (artRun) artRun.dead = true;
    artRun = null;
  }
  function pickArt() {
    const all = GG.ART && Array.isArray(GG.ART.items) ? GG.ART.items : [];
    const rest = all.filter(x => x && x.id !== artLast);
    const from = rest.length ? rest : all;
    return from.length ? from[Math.floor(Math.random() * from.length)] : null;
  }
  // 主圖的引文要查核過（verified）才顯示文字與出處；策展主題、作品的轉述與靜景照參參的說明顯示；none 只有標題。
  const artShowsText = it => !!it.text && (it.textKind === 'quote' ? it.verified === true : ['theme', 'paraphrase', 'still'].indexOf(it.textKind) >= 0);
  // 圖自己的文字與出處（依 artShowsText），與說明區最後一行「圖與文字來自參參　到參參看看 →」：首頁主圖與合參贈圖共用。
  const artWordsHTML = it => artShowsText(it)
    ? `<p class="art-text">${esc(it.text)}</p>${it.credit ? `<p class="art-credit">${esc(it.credit)}</p>` : ''}` : '';
  const artFromHTML = () => {
    const T = GG.ART.text || {};
    return `<p class="art-from">${esc(T.credit)}　<a href="${esc(GG.ART.siteUrl)}" target="_blank" rel="noopener">${esc(T.creditLink)}</a></p>`;
  };
  function artHTML(it) {
    const mtn = iconHTML('mountainPath', 'ic-mountain');
    if (!it) return mtn;
    return `<figure class="art" id="art"><div class="art-frame">${mtn}<img class="art-img" id="art-img" alt="" width="${+it.w}" height="${+it.h}" decoding="async" hidden></div>
      <figcaption class="art-cap"><p class="art-title">${esc(it.title)}</p>${artWordsHTML(it)}
        ${artFromHTML()}</figcaption></figure>`;
  }
  // 合參贈圖（設計文件 §6.4）：這則合參存的 art 在旗標開、而且 id 現在仍在 GG.ART.items 時才顯示，接在合參文字之後。
  // 依序：小標、圖（alt 取清單、網址帶發版號）、標題、AI 的理由、標籤、圖自己的文字與出處（同首頁規則）、參參連結。
  // 理由是 AI 寫的字，一律 esc 當純文字。圖載入失敗就整區收起，不留破圖。
  function artGiftNode(art) {
    if (!GG.CONFIG || GG.CONFIG.aiSynthesisArt !== true || !art || typeof art.id !== 'string' || typeof art.why !== 'string') return null;
    const it = GG.ART && Array.isArray(GG.ART.items) ? GG.ART.items.find(x => x && x.id === art.id) : null;
    if (!it) return null;
    const T = GG.ART.text || {};
    const box = el('section', 'art-gift');
    box.innerHTML = `<p class="art-gift-h">${esc(T.giftTitle)}</p>
      <figure class="art is-art"><div class="art-frame"><img class="art-img" src="assets/sansan/${esc(it.file)}?v=${esc(IC.v)}" alt="${esc(it.alt || '')}" width="${+it.w}" height="${+it.h}" decoding="async"></div>
      <figcaption class="art-cap"><p class="art-title">${esc(it.title)}</p><p class="art-why">${esc(art.why)}</p>
        <p class="art-gift-label">${esc(T.giftLabel)}</p>${artWordsHTML(it)}
        ${artFromHTML()}</figcaption></figure>`;
    box.querySelector('img').onerror = () => box.remove();
    return box;
  }
  function startArt(it) {
    if (!it) return;
    const run = artRun = { dead: false, ready: false, due: false };
    const url = 'assets/sansan/' + it.file + '?v=' + IC.v;
    const swap = () => {
      if (run.dead || !run.ready || !run.due) return;
      const fig = by('art'), img = by('art-img');
      run.dead = true;
      if (!fig || !img) return;
      img.src = url;
      img.alt = it.alt || '';
      img.hidden = false;
      fig.classList.add('is-art');
      artLast = it.id;
      // 減少動態：直接換，不加淡入淡出。一般：山徑淡出、參參的圖與說明淡入（Web Animations，不寫 inline style）。
      const ms = Math.max(0, +GG.ART.fadeMs || 0);
      if (reduceMotion() || !ms || !img.animate) return;
      fig.classList.add('art-fade');
      const opt = { duration: ms, easing: 'ease' };
      const mtn = fig.querySelector('.ic-mountain'), cap = fig.querySelector('.art-cap');
      if (mtn) mtn.animate([{ opacity: 1 }, { opacity: 0 }], opt);
      if (cap) cap.animate([{ opacity: 0 }, { opacity: 1 }], opt);
      img.animate([{ opacity: 0 }, { opacity: 1 }], opt).onfinish = () => fig.classList.remove('art-fade');
    };
    const pre = new Image();
    pre.onload = () => { run.ready = true; swap(); };
    pre.onerror = () => { run.dead = true; };
    pre.src = url;
    artTimer = setTimeout(() => { run.due = true; swap(); }, Math.max(0, +GG.ART.delayMs || 0));
  }
  function showHome() {
    const E = GG.ENTRY_TEXT || { title: '開始問事', sub: '', desc: '' };
    // 開場文案在資料檔 ENTRY_TEXT（motto、intro：每段一個陣列、一行一個字串）。
    const intro = (E.intro || []).map(b => `<div class="intro-block"><p>${b.map(esc).join('<br>')}</p></div>`).join('');
    // 2026-12-07 改版：品牌列（暫用標誌）在首頁也顯示，不再放置中大標誌；標語 → 山徑 → 說明，上下排列。
    // 標語依全形逗號切段（逗號留在前一段結尾），每段 inline-block：窄螢幕在逗號後換行、寬螢幕仍一行。
    const mottoHTML = (E.motto || '').split('，').map((s, i, a) => i < a.length - 1 ? s + '，' : s)
      .filter(s => s).map(s => `<span class="motto-seg">${esc(s)}</span>`).join('');
    // 首頁換圖只在旗標 CONFIG.homeArt 為 true 時做（2026-12-09 定案預設關）；關時與 #223 之前一樣只有山徑圖，
    // 不挑圖、不預載、不設計時器。
    const art = GG.CONFIG && GG.CONFIG.homeArt === true ? pickArt() : null;
    render(`<p class="intro-motto">${mottoHTML}</p>
      <div class="intro">${art ? artHTML(art) : iconHTML('mountainPath', 'ic-mountain')}<div class="intro-text">
        ${intro}
      </div></div>
      ${resumeHTML()}
      <button type="button" class="entry" id="enter">${iconHTML('qianCoins', 'ic-entry')}<div class="entry-title">${esc(E.title)}</div><div class="entry-sub">${esc(E.sub)}</div>
        <p class="entry-desc">${esc(E.desc)}</p><span class="entry-go">進入 →</span></button>
      ${E.jieqian ? `<button type="button" class="entry" id="enter-jieqian">${iconHTML('camera', 'ic-entry')}<div class="entry-title">${esc(E.jieqian.title)}</div><div class="entry-sub">${esc(E.jieqian.sub)}</div>
        <p class="entry-desc">${esc(E.jieqian.desc)}</p><span class="entry-go">進入 →</span></button>` : ''}
      <button type="button" class="hist-entry-link" id="hist">${iconHTML('journal', 'ic-btn')}我的問事紀錄 →</button>`);
    document.body.classList.add('is-home');
    startArt(art);
    by('enter').onclick = () => showAsk();
    if (by('enter-jieqian')) by('enter-jieqian').onclick = showJieqian;
    by('hist').onclick = showHistory;
    bindResume();
  }

  // 問事（首頁唯一入口）：問題、AI 建議（旗標開時）、方法清單可勾一種或多種，各自選起卦方式。
  // 勾一種 → 單卦流程：擲錢方式、梅花的兩個數字、是非題提示、時間精度與觀察登記只在這時出現，
  //   下一步先查 24 小時內的相似問題，再進靜心頁（實體籤直接進輸入頁）。
  // 勾兩種以上 → 確認開席（多法合參），行為與原本相同。prev 是這一頁收集的內容，用於返回修改。
  function showAsk(prev) {
    const A = GG.ENTRY_TEXT && GG.ENTRY_TEXT.ask;
    if (!castReady() || !A || !GG.HESHEN_TEXT) {
      render(`${backLink()}${head('問事', '想問什麼事？', '')}<div class="notice warn">${esc(A ? A.notReady : '頁面檔案版本不一致，請重新整理後再起卦。')}</div>`, '');
      by('back').onclick = showHome;
      return;
    }
    const p = prev || {};
    const T = H();
    const w = p.watch || {};
    const zi = ZI_LABEL[p.ziRule] ? p.ziRule : loadSettings().ziRule;
    const known = GG.METHODS.filter(m => m.status === 'live').map(m => m.id);
    const order = (p.order || []).filter(id => known.indexOf(id) >= 0);
    known.forEach(id => { if (order.indexOf(id) < 0) order.push(id); });
    const checked = p.checked || {}, opt = p.opt || {}, reasons = p.reasons || {};
    // 求籤的籤系（3d）：與起卦方式並列，依顯示順序（QIAN_TEXT.traditionOrder）排，預選第一個（關帝一百籤）；返回修改時帶回上次的選擇。
    const trads = tradsShown();
    const qtrad = trads.some(t => t.id === p.qtrad) ? p.qtrad : trads[0].id;
    // 籤系一律由提問者自己選；「請 AI 建議」出現時（條件同 aiHTML）補一句 AI 只挑方法。
    const tradNote = !GG.QIAN_TEXT.traditionChoose ? '' : `<p class="fine hs-trad-note">${esc(GG.QIAN_TEXT.traditionChoose)}${GG.CONFIG.aiSuggest === true && GG.ai && GG.ai.suggest ? esc(GG.QIAN_TEXT.traditionChooseAi || '') : ''}</p>`;
    const tradHTML = id => (id !== 'qian' ? '' : `<fieldset class="method hs-trad"><legend>${esc(GG.QIAN_TEXT.traditionLegend)}</legend>
          ${trads.map(t => `<label><input type="radio" name="qtrad" value="${esc(t.id)}" ${qtrad === t.id ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}${tradNote}</fieldset>`);
    const nums = Array.isArray(p.nums) ? p.nums : [];
    let suggestion = p.suggestion || null;
    // 2b「你和這件事」：只在只勾六爻時的單卦選項裡出現；模組沒載入就不顯示，照常起卦。
    const ysOn = ysReady();
    // 只勾一種時才出現的選項（原本單一卜卦問事頁的內容），放在該方法那一列裡。
    const soloHTML = id => (id === 'liuyao' ? `<div class="opts hs-solo" data-solo="liuyao">
          <fieldset class="method" id="mset"><legend>擲錢方式</legend>
            <label><input type="radio" name="m" value="crypto" ${p.method === 'manual' ? '' : 'checked'}> 線上擲古錢</label>
            <label><input type="radio" name="m" value="manual" ${p.method === 'manual' ? 'checked' : ''}> 用實體銅錢自己擲</label></fieldset>
          <p class="fine" id="odds">${esc(GG.CAST_ODDS_NOTE)}</p>
          ${ysOn ? ysFieldsHTML('ys', true) : ''}</div>`
      : id === 'meihua' ? `<div class="opts hs-solo" data-solo="meihua"><p class="fine" id="mhhint"></p>
          ${numsHTML(nums)}<p class="fine warn-text" id="nummsg" role="status"></p></div>`
        : id === 'jiaobei' ? `<div class="opts hs-solo" data-solo="jiaobei"><p class="fine">${esc(GG.JIAOBEI.yesNoHint)}</p></div>` : '');
    const rowHTML = (id, i) => {
      const m = GG.methods.get(id);
      const cur = m.castOptions.some(o => o.id === opt[id]) ? opt[id] : m.castOptions[0].id;
      return `<li class="hs-method" data-m="${esc(id)}">
        <div class="hs-top"><label class="hs-pick"><input type="checkbox" value="${esc(id)}" ${checked[id] ? 'checked' : ''}> ${iconHTML(m.icon, 'ic-row')}<span class="hs-name">${esc(m.name)}</span></label>
          <button type="button" class="link hs-up" ${i === 0 ? 'disabled' : ''} aria-label="把${esc(m.name)}往上移">往上移</button></div>
        <ul class="hs-good">${m.goodFor.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
        <fieldset class="method"><legend>起卦方式</legend>
          ${m.castOptions.map(o => `<label><input type="radio" name="opt-${esc(id)}" value="${esc(o.id)}" ${cur === o.id ? 'checked' : ''}> ${esc(o.name)}</label>`).join('')}</fieldset>
        ${tradHTML(id)}
        ${soloHTML(id)}
        <p class="fine hs-reason" ${reasons[id] ? '' : 'hidden'}>${esc(reasons[id] ? T.suggestBy + reasons[id] : '')}</p></li>`;
    };
    const aiHTML = GG.CONFIG.aiSuggest === true && GG.ai && GG.ai.suggest ? `<div class="hs-ai"><p class="fine">${esc(GG.CONFIG.aiSuggestConsent)}</p>
        <div class="actions"><button type="button" id="ai-suggest">${aiLabelHTML('請 AI 建議')}</button></div><p class="fine" id="ai-msg" role="status"></p></div>` : '';
    render(`${backLink()}${head(esc(A.eyebrow), esc(A.title), esc(A.hint))}
      <textarea id="q" rows="4" maxlength="300" aria-label="想問的事" placeholder="${esc(A.placeholder)}">${esc(p.question)}</textarea>
      <p class="fine" id="q-split">${esc(A.split)}</p>
      ${aiHTML}
      <div class="hs-set" role="group" aria-labelledby="hs-l"><div class="hs-legend-row">${iconHTML('guaCard', 'ic-gua')}<p class="hs-legend" id="hs-l">${esc(A.pickLegend)}</p></div>
        <ol class="hs-list" id="hs-list">${order.map(rowHTML).join('')}</ol></div>
      <p class="fine" id="modenote"></p>
      <p class="fine" id="ordernote">${esc(T.orderNote)}</p>
      <p class="fine">${esc(GG.METHODS_NOTE)}</p>
      <details class="watch" id="watch" ${p.timeEdited || p.intentAtInput || w.until || w.criteria ? 'open' : ''}><summary>起卦時間與預先登記觀察（選填）</summary>
        <label class="field"><span>這件事從什麼時候開始掛在心上</span><input id="it" type="datetime-local" value="${esc(p.intentAtInput || '')}"></label>
        <label class="field inline"><span>這個時間</span>
          <select id="ip"><option value="approx">大約</option><option value="exact" ${p.intentPrecision === 'exact' ? 'selected' : ''}>精確</option></select></label>
        <p class="fine">只記錄下來，不參與排盤。</p>
        <p class="fine warn-text" id="itmsg" role="status"></p>
        <div id="tfields">
        <label class="field"><span>起卦時間</span><input id="t" type="datetime-local" value="${esc(p.castAtInput || toLocalInput(new Date()))}"></label>
        <label class="field inline"><span>時間精度</span>
          <select id="p"><option value="exact">精確</option><option value="approx" ${p.timePrecision === 'approx' ? 'selected' : ''}>大約</option></select></label>
        </div>
        <p class="fine" id="tlock" hidden>梅花易數的起卦時間固定為按下起卦的那一刻，不能自行修改。</p>
        <label class="field inline"><span>子時換日</span>
          <select id="zi">${Object.keys(ZI_LABEL).map(k => `<option value="${k}" ${zi === k ? 'selected' : ''}>${ZI_OPTION[k]}</option>`).join('')}</select></label>
        <p class="fine" id="zimsg" role="status">目前設定：${esc(ZI_LABEL[zi])}。這是本機設定，之後起卦都照這個排盤。</p>
        <label class="field"><span>觀察到哪一天</span><input id="wu" type="date" value="${esc(w.until || '')}"></label>
        <label class="field"><span>怎樣算應驗</span><textarea id="wc" rows="2" placeholder="例如：一個月內對方主動回覆">${esc(w.criteria)}</textarea></label>
      </details>
      <p class="fine warn-text" id="pickmsg" role="status"></p>
      <div id="similar"></div>`,
    '<button type="button" class="btn btn-primary" id="next">下一步</button>');
    by('back').onclick = showHome;
    const list = by('hs-list');
    const rows = () => [...list.querySelectorAll('.hs-method')];
    const picked = name => { const x = $app.querySelector(`input[name="${name}"]:checked`); return x ? x.value : ''; };
    const optOf = id => picked('opt-' + id) || GG.methods.get(id).castOptions[0].id;
    const pickedIds = () => rows().filter(li => li.querySelector('input[type="checkbox"]').checked).map(li => li.dataset.m);
    const syncUp = () => rows().forEach((li, i) => { li.querySelector('.hs-up').disabled = i === 0; });
    let timeEdited = !!p.timeEdited;
    // 起心動念晚於起卦時間時只提醒，不擋。
    const checkIntent = () => {
      const ids = pickedIds();
      const it = by('it').value, t = timeEdited && ids[0] !== 'meihua' && by('t').value ? by('t').value : toLocalInput(new Date());
      by('itmsg').textContent = it && it > t ? '掛在心上的時間晚於起卦時間，請確認是否填錯（不影響起卦）。' : '';
    };
    // 依勾選數切換說明；只勾一種時顯示那一種的單卦選項。擲筊與籤不收觀察登記與起心動念，整區收起。
    const sync = () => {
      const ids = pickedIds(), solo = ids.length === 1 ? ids[0] : null;
      by('modenote').textContent = !ids.length ? A.modeNone : solo ? A.modeOne : A.modeMany(ids.length);
      by('ordernote').hidden = ids.length < 2;
      $app.querySelectorAll('.hs-solo').forEach(x => { x.hidden = x.dataset.solo !== solo; });
      by('watch').hidden = solo !== 'liuyao' && solo !== 'meihua';
      by('tfields').hidden = solo === 'meihua';
      by('tlock').hidden = solo !== 'meihua';
      by('mset').hidden = optOf('liuyao') !== 'coins';
      by('odds').hidden = optOf('liuyao') !== 'yarrow';
      const numbers = optOf('meihua') === 'numbers';
      by('nums').hidden = !numbers;
      by('mhhint').textContent = numbers ? GG.MEIHUA_NOTES.numbers : GG.MEIHUA_NOTES.time;
      checkIntent();
    };
    list.addEventListener('change', sync);
    list.addEventListener('click', e => {
      const b = e.target.closest('.hs-up');
      if (!b || b.disabled) return;
      const li = b.closest('.hs-method');
      list.insertBefore(li, li.previousElementSibling);
      syncUp();
      refocus(li.querySelector('.hs-up').disabled ? li.querySelector('input[type="checkbox"]') : li.querySelector('.hs-up'));
    });
    by('t').addEventListener('input', () => { timeEdited = true; checkIntent(); });
    by('it').addEventListener('input', checkIntent);
    by('zi').addEventListener('change', () => {
      const ok = saveSettings(Object.assign(loadSettings(), { ziRule: by('zi').value }));
      by('zimsg').textContent = '目前設定：' + ZI_LABEL[by('zi').value] + '。' + (ok ? '這是本機設定，之後起卦都照這個排盤。' : '這個瀏覽器無法保存設定，只用在這次起卦。');
    });
    sync();
    const ysRead = ysOn ? ysBind('ys', p.ys, GG.YONGSHEN.text.incomplete) : () => null;
    // 這一頁的全部內容（返回修改時原樣帶回）。
    const collect = () => {
      const st = {
        question: by('q').value.trim(), order: [], checked: {}, opt: {}, reasons, suggestion, askedAt: p.askedAt,
        qtrad: picked('qtrad') || trads[0].id,
        method: picked('m') === 'manual' ? 'manual' : 'crypto', nums: [by('n1').value, by('n2').value],
        timeEdited, castAtInput: by('t').value, timePrecision: by('p').value,
        intentAtInput: by('it').value, intentPrecision: by('ip').value, ziRule: by('zi').value,
        watch: { until: by('wu').value || undefined, criteria: by('wc').value },
        ys: ysRead()
      };
      rows().forEach(li => {
        const id = li.dataset.m;
        st.order.push(id);
        st.checked[id] = li.querySelector('input[type="checkbox"]').checked;
        st.opt[id] = optOf(id);
      });
      return st;
    };
    if (by('ai-suggest')) by('ai-suggest').onclick = async () => {
      const b = by('ai-suggest'), msg = by('ai-msg');
      const q = by('q').value.trim();
      if (!q) { refocus(by('q')); msg.textContent = '請先寫下要問的事。'; return; }
      b.disabled = true; b.innerHTML = aiLabelHTML('建議中…'); msg.textContent = '';
      const v = view;
      const res = await GG.ai.suggest(q);
      if (v !== view) return;
      b.disabled = false; b.innerHTML = aiLabelHTML('請 AI 建議');
      if (!res.ok) { msg.textContent = T.suggestFail + res.error + '。' + T.suggestFallback; return; }
      suggestion = { by: 'ai', items: res.items };
      // 建議的方法勾起來並排到前面（照 AI 給的順序）；理由一律以 textContent 顯示。
      Object.keys(reasons).forEach(k => delete reasons[k]);
      res.items.slice().reverse().forEach(it => {
        const li = rows().find(x => x.dataset.m === it.id);
        if (!li) return;
        reasons[it.id] = it.reason;
        li.querySelector('input[type="checkbox"]').checked = true;
        list.insertBefore(li, list.firstElementChild);
      });
      rows().forEach(li => {
        const r = li.querySelector('.hs-reason'), why = reasons[li.dataset.m];
        r.textContent = why ? T.suggestBy + why : '';
        r.hidden = !why;
      });
      syncUp();
      sync();
      msg.textContent = '已依建議勾選，仍可自行調整。';
    };
    const next = force => {
      const st = collect();
      if (!st.question) { refocus(by('q')); return; }
      const ids = st.order.filter(id => st.checked[id]);
      if (!ids.length) { by('pickmsg').textContent = T.pickNone; return; }
      by('pickmsg').textContent = '';
      if (ids.length > 1) {
        if (!heshenReady()) { by('pickmsg').textContent = A.notReadyMany; return; }
        showHeshenConfirm(st);
        return;
      }
      // 只勾一種：照原本單一卜卦的下一步。
      const pm = ids[0], o = st.opt[pm];
      let numbers = null;
      if (pm === 'meihua' && o === 'numbers') {
        numbers = readNumbers();
        by('nummsg').textContent = numbers ? '' : GG.MEIHUA_NOTES.numbersInvalid;
        if (!numbers) { refocus(by('n1')); return; }
      }
      if (!force) {
        const hit = GG.similar.findRecent(st.question, store.list(), new Date().toISOString());
        if (hit) {
          by('similar').innerHTML = `<div class="notice">這件事在 ${esc(fmt(hit.reading.castAt))} 已經問過（「${esc(hit.reading.question)}」）。同一件事不必反覆占問。
            <button type="button" class="link" id="seeOld">看上次的判讀</button> <button type="button" class="link" id="force">仍要起卦</button></div>`;
          by('seeOld').onclick = () => showReading(hit.reading.id);
          by('force').onclick = () => next(true);
          return;
        }
      }
      st.askedAt = st.askedAt || new Date().toISOString();
      draft = {
        question: st.question, askedAt: st.askedAt, timeEdited: st.timeEdited, castAtInput: st.castAtInput,
        timePrecision: st.timePrecision, intentAtInput: st.intentAtInput, intentPrecision: st.intentPrecision,
        ziRule: st.ziRule, watch: st.watch, method: st.method, coins: [], yarrow: [],
        pm, tool: pm === 'liuyao' && o === 'yarrow' ? 'yarrow' : 'coins', mhMethod: pm === 'meihua' && o === 'numbers' ? 'numbers' : 'time', numbers,
        castOption: pm === 'jiaobei' ? (o === 'physical' ? 'physical' : 'online')
          : pm === 'qian' ? (o === 'temple' ? 'temple' : 'online') : undefined,
        qianTrad: pm === 'qian' ? st.qtrad : undefined,
        // 選擇不完整就視為不指定（不擋起卦；#ys-sum 已先說明）
        ysChoice: pm === 'liuyao' ? ysChoiceOf(st.ys) : null,
        ask: st // 返回修改時帶回問事頁
      };
      // 實體籤已在廟裡抽好，不必再靜心，直接輸入。
      if (pm === 'qian' && draft.castOption === 'temple') showTempleQian();
      else showCalm();
    };
    by('next').onclick = () => next(false);
  }

  // 梅花數字起卦的兩個數字（#n1、#n2）：1 到 9999 的整數，否則回傳 null。
  function readNumbers() {
    const v = [by('n1').value.trim(), by('n2').value.trim()];
    if (!v.every(x => /^\d{1,4}$/.test(x))) return null;
    const out = v.map(Number);
    return out.every(x => x >= 1 && x <= 9999) ? out : null;
  }
  const numsHTML = nums => `<div class="nums" id="nums">
          <label class="field"><span>第一個數（上卦）</span><input id="n1" type="number" inputmode="numeric" min="1" max="9999" step="1" value="${esc(nums[0] || '')}"></label>
          <label class="field"><span>第二個數（下卦）</span><input id="n2" type="number" inputmode="numeric" min="1" max="9999" step="1" value="${esc(nums[1] || '')}"></label>
        </div>`;

  // 靜心（ven-i buyiQuestion：「卜易 · 靜心」與「靜好了，開始擲錢」）
  function showCalm() {
    if (draft.pm === 'jiaobei' || draft.pm === 'qian') { showCalmJQ(); return; }
    const manual = draft.method === 'manual';
    const meihua = draft.pm === 'meihua', yarrow = !meihua && draft.tool === 'yarrow';
    const how = meihua
      ? (draft.mhMethod === 'numbers'
        ? `你寫下的數字：${draft.numbers.join('、')}。按下起卦後，以這兩個數與起卦的時辰起出本卦、互卦與變卦。`
        : '按下起卦的那一刻就是起卦時間，以當下的農曆年、月、日與時辰起出本卦、互卦與變卦。')
      : yarrow ? '接下來分六次蓍草，每一爻按一次「分二」，三變得一爻，由下往上排成一卦。分出的結果不重分。'
        : (manual ? '準備好三枚銅錢。每一爻擲一次，再照實點出三枚的正反面。' : '接下來擲六次，每次三枚古錢，由下往上排成一卦。') + '擲出的結果不重擲。';
    const eyebrow = meihua ? '梅花易數 · 靜心' : '卜易 · 靜心';
    const label = meihua ? (draft.mhMethod === 'numbers' ? '靜好了，起卦' : '靜好了，以此刻起卦') : yarrow ? '靜好了，開始分蓍' : '靜好了，開始擲錢';
    render(`${backLink('← 返回修改')}${iconHTML('moon', 'ic-moon')}${head(eyebrow, '先靜下來，想著你的問題', '把心定下，將想問的事在心裡想清楚。占問貴在誠，問題越具體，越能對照。')}
      <div class="buyi-q">你問：${esc(draft.question)}</div>
      <p class="fine">${esc(how)}</p>
      <div id="castmsg"></div>`,
    `<button type="button" class="btn btn-primary" id="start">${label}</button>`);
    by('back').onclick = () => { const d = draft; draft = null; showAsk(d && d.ask); };
    by('start').onclick = () => (meihua ? castMeihua() : yarrow ? showYarrow(false) : showCast());
    refocus(by('start'));
  }

  // 梅花易數：按下就起卦並存檔，直接進判讀頁。曆法算不出來（例如超出農曆表範圍）就留在靜心頁說明。
  function castMeihua() {
    let r;
    try {
      // 梅花的卦由起卦當下的時間決定，鎖定按下的那一刻，不接受問事頁改過的時間。
      const castAt = new Date().toISOString();
      r = GG.reading.createMeihua(Object.assign(recordBase(castAt), {
        timePrecision: 'exact',
        meihuaInput: draft.mhMethod === 'numbers' ? { method: 'numbers', numbers: draft.numbers } : { method: 'time' }
      }));
    } catch (e) {
      console.error(e);
      const why = /範圍/.test(String(e && e.message)) ? '起卦時間超出曆法表支援的範圍' : /time ?zone/i.test(String(e && e.message)) ? '時區無法辨識' : '起卦計算沒有成功';
      by('castmsg').innerHTML = `<div class="notice warn">這次沒有起出卦：${esc(why)}。</div>`;
      return;
    }
    const res = store.add(r);
    const seatError = attachSeat(r, res);
    draft = null;
    renderReading(r, !res.ok ? res.error : store.persistent ? null : '這個瀏覽器無法保存紀錄', seatError);
  }

  // 蓍草（大衍筮法）：每按一次「分二」得一爻，顯示這一爻三變各剩幾策。第六爻完成就存檔，停在這頁等「看卦象」。
  function showYarrow(fresh) {
    const n = draft.yarrow.length;
    const done = n === 6;
    const values = draft.yarrow.map(y => y.value);
    const last = draft.yarrow[n - 1];
    const hint = done ? '這就是這次的卦。看清楚了，再進入判讀。' : '由下而上，一爻一爻分。每按一次「分二」，就照大衍筮法走完三變，得出一爻。';
    const result = last ? UI.yarrowResultText(n, last) : '按下方按鈕，分開四十九策';
    render(`${backLink()}${seatHTML()}${iconHTML('yarrow', 'ic-head')}${head(`卜易 · 分蓍（${n}/6）`, done ? '六爻已成' : `分第 ${n + 1} 爻`, hint)}
      ${UI.stackHTML(values, { slots: true })}
      <div class="ys-wrap">${n ? `<p class="ys-cap">第 ${n} 爻的三變</p>` : ''}${UI.yarrowHTML(last, !!fresh)}<div class="coin-result" id="result" role="status">${esc(result)}</div></div>
      <p class="fine">${esc(GG.YARROW_ODDS_LINE)}</p>
      <details class="rules"><summary>大衍筮法規則</summary><p class="fine">${esc(GG.YARROW_NOTE)}</p><p class="fine">${esc(GG.CAST_ODDS_NOTE)}</p></details>`,
    `<button type="button" class="btn btn-primary" id="toss">${done ? '看卦象' : '分二'}</button>`);
    if (n && fresh) $app.querySelectorAll('.yao-stack .yao')[6 - n].classList.add('fresh');
    by('back').onclick = () => { if (leave()) showHome(); };
    const btn = by('toss');
    if (done) {
      btn.onclick = () => { const s = draft.saved; draft = null; renderReading(s.r, s.error, s.seatError); };
      refocus(btn);
      return;
    }
    btn.onclick = () => {
      draft.yarrow.push(GG.yarrow.line());
      logCastStart();
      if (draft.yarrow.length === 6) save();
      showYarrow(true);
    };
    // 剛分完一爻時，等三變顯示完再讓按鈕可按，避免連按跳過過程。
    if (fresh && !reduceMotion()) {
      btn.disabled = true;
      const v = view;
      setTimeout(() => { if (v === view) { btn.disabled = false; refocus(btn); } }, PAUSE_MS + 300);
    } else refocus(btn);
  }

  // 擲錢（ven-i buyiToss）：六個空位由下往上長出；古錢翻面後顯示「第 n 爻：9 · 老陽（變爻）」。
  function showCast() {
    const n = draft.coins.length;
    const done = n === 6;
    const manual = draft.method === 'manual';
    const values = draft.coins.map(GG.cast.lineValue);
    const last = draft.coins[n - 1];
    const coins = manual && !done
      ? `<div class="coins pick">${[0, 1, 2].map(i => `<button type="button" class="coin-btn" data-i="${i}" aria-label="第${i + 1}枚，還沒選"><span class="coin">${UI.coinSVG('blank')}</span><span class="cap">未選</span></button>`).join('')}</div>`
      : `<div class="coins">${[0, 1, 2].map(i => `<span class="coin">${UI.coinSVG(done ? UI.faceOf(last[i]) : 'blank')}</span>`).join('')}</div>`;
    const hint = done ? '這就是這次的卦。看清楚了，再進入判讀。'
      : manual ? '擲實體銅錢後，點錢幣標出正反面（點一下切換），再按確定。'
        : '由下而上，一爻一爻擲。每擲一次＝三枚古錢，按下方按鈕擲出。';
    const result = done ? UI.resultText(6, values[5]) : manual ? '正面記 3、反面記 2' : '按下方按鈕，擲出三枚古錢';
    render(`${backLink()}${seatHTML()}${head(`卜易 · 擲錢（${n}/6）`, done ? '六爻已成' : `擲出第 ${n + 1} 爻`, hint)}
      ${UI.stackHTML(values, { slots: true })}
      <div class="coin-wrap">${coins}<div class="coin-result" id="result" role="status">${esc(result)}</div></div>
      <details class="rules"><summary>擲錢規則</summary><p class="fine">正面=3、反面=2；三枚相加 6 老陰（變）、7 少陽、8 少陰、9 老陽（變）。擲出的結果不重擲。</p></details>`,
    `<button type="button" class="btn btn-primary" id="toss" ${manual && !done ? 'disabled' : ''}>${done ? '看卦象' : manual ? '確定這一爻' : '擲這一爻'}</button>`);
    if (n) $app.querySelectorAll('.yao-stack .yao')[6 - n].classList.add('fresh');
    by('back').onclick = () => { if (leave()) showHome(); };
    const btn = by('toss');
    if (done) {
      btn.onclick = () => { const s = draft.saved; draft = null; renderReading(s.r, s.error, s.seatError); };
      refocus(btn);
      return;
    }
    const picks = [...$app.querySelectorAll('.pick .coin-btn')];
    picks.forEach(b => b.onclick = () => {
      const face = b.dataset.face === 'heads' ? 'tails' : 'heads';
      b.dataset.face = face;
      b.querySelector('.coin').innerHTML = UI.coinSVG(face === 'heads' ? 'yang' : 'yin');
      b.querySelector('.cap').textContent = face === 'heads' ? '正面' : '反面';
      b.setAttribute('aria-label', '第' + (+b.dataset.i + 1) + '枚，目前' + (face === 'heads' ? '正面' : '反面'));
      btn.disabled = picks.some(x => !x.dataset.face);
    });
    btn.onclick = () => {
      btn.disabled = true;
      picks.forEach(b => { b.disabled = true; });
      const line = manual ? GG.cast.manualLine(picks.map(b => b.dataset.face)) : GG.cast.tossLine();
      if (!manual) {
        $app.querySelectorAll('.coins .coin').forEach((c, i) => {
          const set = () => { c.innerHTML = UI.coinSVG(UI.faceOf(line[i])); };
          if (reduceMotion()) { set(); return; }
          c.classList.add('flip');
          setTimeout(() => { set(); c.classList.remove('flip'); }, 160);
        });
      }
      by('result').textContent = UI.resultText(n + 1, GG.cast.lineValue(line));
      draft.coins.push(line);
      logCastStart();
      if (draft.coins.length === 6) save(); // 第六爻擲完就存檔，之後停在擲錢頁等「看卦象」
      const v = view;
      setTimeout(() => { if (v === view && draft) showCast(); }, PAUSE_MS);
    };
    // 手動模式的確定鍵一開始是停用的，焦點放在第一枚錢幣。
    refocus(manual ? picks[0] : btn);
  }

  // 六爻與梅花共用的紀錄欄位（問題、時間、觀察登記、子時設定）。
  function recordBase(castAt) {
    return {
      question: draft.question, askedAt: draft.askedAt, castAt,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timePrecision: draft.timePrecision, watch: draft.watch,
      intentAt: draft.intentAtInput && !isNaN(new Date(draft.intentAtInput)) ? new Date(draft.intentAtInput).toISOString() : undefined,
      intentPrecision: draft.intentPrecision, ziRule: draft.ziRule || loadSettings().ziRule,
      sessionId: draft.seat ? draft.seat.sessionId : undefined
    };
  }
  // 席中的一占：問事紀錄存好之後才記進席；回傳要提醒使用者的話（沒有問題就回 null）。
  const SEAT_ERR = { complete: '這一席已經占完', 'wrong method': '這一席現在輪到的不是這種方法', 'not found': '找不到這一席', 'duplicate reading': '這一占已經記在席裡' };
  function attachSeat(r, res) {
    if (!draft || !draft.seat) return null;
    if (!res.ok) return '這一占沒有存下來，所以沒有記進席；回到這一席可以再占這種方法。';
    const a = sessions.attachReading(draft.seat.sessionId, r.id, draft.seat.methodId);
    return a.ok ? null : '這一占已存成問事紀錄，但沒有記進席（' + (SEAT_ERR[a.error] || storeErrText(a.error)) + '）。';
  }
  // 起卦畫面頂部的席進度：「第 1／2 種：六爻・蓍草（大衍筮法）」。
  const seatHTML = () => (draft && draft.seat
    ? `<p class="seat">多法合參・第 ${draft.seat.n}／${draft.seat.total} 種：${esc(draft.seat.label)}</p>` : '');
  function save() {
    const castAt = draft.timeEdited && draft.castAtInput ? new Date(draft.castAtInput).toISOString() : new Date().toISOString();
    const r = GG.reading.create(Object.assign(recordBase(castAt), { yongshenChoice: draft.ysChoice || undefined }, draft.tool === 'yarrow'
      ? { castMethod: 'crypto', castTool: 'yarrow', yarrow: draft.yarrow }
      : { castMethod: draft.method, castTool: 'coins', coins: draft.coins }));
    const res = store.add(r);
    draft.saved = { r, error: !res.ok ? res.error : store.persistent ? null : '這個瀏覽器無法保存紀錄', seatError: attachSeat(r, res) };
  }

  // ───── 擲筊、線上求籤、實體籤 ─────
  // 這幾個畫面都只讀 draft（問題、castOption，以及多法合參時的 draft.seat），席內也能直接沿用：
  // seatHTML 顯示席進度，simpleBase 帶 sessionId，存檔後 attachSeat 記進席。
  const QUI = GG.uiQian;
  const qianName = () => GG.methods.get('qian').name;
  // 籤系（3d）：名稱與首數取 GG.qian.traditions()（載入時整理好的清單，不讀籤詩資料，揭曉前也能用）。
  const tradOf = id => GG.qian.traditions().find(t => t.id === id) || null;
  const tradName = id => (tradOf(id) || {}).name || '';
  // 籤系的畫面顯示順序（問事頁、線上解籤、實體籤表單）：依 GG.QIAN_TEXT.traditionOrder 排，沒列到的照原順序排在後面；
  // 沒有 traditionOrder 就原樣。GG.qian.traditions() 本身的順序不動（舊席計畫的退路仍是第一套六十甲子籤）。
  // 用函式宣告（會提升）：問事頁 showAsk 寫在這之前。
  function tradsShown() {
    const all = GG.qian.traditions();
    const order = GG.QIAN_TEXT && Array.isArray(GG.QIAN_TEXT.traditionOrder) ? GG.QIAN_TEXT.traditionOrder : null;
    if (!order) return all;
    const rank = t => { const i = order.indexOf(t.id); return i < 0 ? order.length : i; };
    return all.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(x => x.t);
  }
  // 草稿的籤系：沒有（舊席計畫）就是清單第一套（六十甲子籤）。
  const draftTrad = () => (draft && tradOf(draft.qianTrad) ? draft.qianTrad : GG.qian.traditions()[0].id);
  // 「求籤・關帝一百籤」：畫面頁首的方法名稱帶籤系。
  const qianTradName = id => GG.QIAN_TEXT.withTradition(qianName(), tradName(id));
  // 擲筊與求籤紀錄的共用欄位。createJiaobei／createQian 只收這些欄位（不收觀察登記與起心動念）。
  function simpleBase(castAt, timePrecision) {
    return {
      question: draft.question, askedAt: draft.askedAt, castAt,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timePrecision: timePrecision === 'approx' ? 'approx' : 'exact',
      sessionId: draft.seat ? draft.seat.sessionId : undefined
    };
  }
  // 存檔並記進席；回傳 renderReading 要用的錯誤訊息。
  function storeNew(r) {
    const res = store.add(r);
    return { r, error: !res.ok ? res.error : store.persistent ? null : '這個瀏覽器無法保存紀錄', seatError: attachSeat(r, res) };
  }
  const castFail = (id, e) => {
    console.error(e);
    by(id).innerHTML = `<div class="notice warn">${esc(GG.QIAN_TEXT.saveFail)}${esc(e && e.message)}</div>`;
  };

  // 擲筊與線上求籤的靜心頁。
  function showCalmJQ() {
    const jb = draft.pm === 'jiaobei';
    const JT = GG.JIAOBEI_TEXT, QT = GG.QIAN_TEXT, X = jb ? JT : QT;
    const how = jb ? (draft.castOption === 'physical' ? JT.calmPhysical : JT.calmOnline) : QT.of(draftTrad(), 'calmOnline');
    const name = jb ? GG.methods.get(draft.pm).name : qianTradName(draftTrad());
    render(`${backLink('← 返回修改')}${seatHTML()}${iconHTML('moon', 'ic-moon')}${head(esc(name) + ' · ' + esc(X.calmEyebrow), esc(X.calmTitle), esc(X.calmHint))}
      <div class="buyi-q">你問：${esc(draft.question)}</div>
      ${jb ? `<p class="fine">${esc(GG.JIAOBEI.yesNoHint)}</p>` : ''}
      <p class="fine">${esc(how)}</p>
      <div id="castmsg"></div>`,
    `<button type="button" class="btn btn-primary" id="start">${esc(jb ? JT.startLabel : QT.drawLabel)}</button>`);
    by('back').onclick = () => { const d = draft; draft = null; showAsk(d && d.ask); };
    by('start').onclick = () => (jb ? showJiaobei() : startQianDraw());
    refocus(by('start'));
  }

  // 擲筊：線上按一次擲出兩片；實體三選一。存檔後直接進結果頁，結果頁不提供重擲。
  function showJiaobei() {
    const JT = GG.JIAOBEI_TEXT;
    const online = draft.castOption !== 'physical';
    const body = online
      ? QUI.piecesHTML(null, 'jb-cast')
      : `<div class="jb-choices" role="group" aria-label="${esc(JT.pickLegend)}">${GG.JIAOBEI.results.map(x =>
        `<button type="button" class="jb-pick" data-r="${esc(x.id)}" aria-pressed="false"><span class="jb-name">${iconHTML(x.icon, 'ic-jb')}${esc(x.name)}</span><span class="jb-faces">${esc(x.faces)}</span></button>`).join('')}</div>`;
    render(`${backLink()}${seatHTML()}${iconHTML('jiaobei', 'ic-head')}${head(esc(GG.methods.get('jiaobei').name) + ' · ' + esc(optionName('jiaobei', online ? 'online' : 'physical')), esc(JT.castTitle), esc(online ? JT.castHintOnline : JT.castHintPhysical))}
      <div class="buyi-q">你問：${esc(draft.question)}</div>
      ${body}
      <div class="coin-result" id="result" role="status"></div>
      <p class="fine">${esc(JT.noRetoss)}</p>
      <div id="castmsg"></div>`,
    `<button type="button" class="btn btn-primary" id="toss" ${online ? '' : 'disabled'}>${esc(online ? JT.tossLabel : JT.confirmLabel)}</button>`);
    by('back').onclick = () => { draft = null; showHome(); };
    const btn = by('toss');
    let chosen = null;
    const picks = [...$app.querySelectorAll('.jb-pick')];
    picks.forEach(b => b.onclick = () => {
      chosen = b.dataset.r;
      picks.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      btn.disabled = false;
    });
    btn.onclick = () => {
      btn.disabled = true;
      let saved;
      try {
        const toss = online ? GG.jiaobei.toss() : GG.jiaobei.fromResult(chosen);
        const r = GG.reading.createJiaobei(Object.assign(simpleBase(new Date().toISOString(), 'exact'), { toss, castMethod: online ? 'crypto' : 'manual' }));
        saved = storeNew(r);
      } catch (e) { castFail('castmsg', e); return; }
      picks.forEach(b => { b.disabled = true; });
      draft.saved = saved;
      const done = () => { if (draft && draft.saved === saved) draft = null; renderReading(saved.r, saved.error, saved.seatError); };
      if (!online || reduceMotion()) { done(); return; }
      // 線上：兩片翻面後停一下，讓人看清楚，再進結果頁。
      const x = GG.jiaobei.info(saved.r.jiaobei.result);
      $app.querySelectorAll('#jb-cast .jb-piece').forEach((p, i) => {
        const face = saved.r.jiaobei.pieces[i];
        const svg = p.querySelector('.jb-svg');
        svg.classList.add('flip');
        setTimeout(() => { p.outerHTML = QUI.pieceHTML(face); }, 160);
      });
      by('result').innerHTML = jbResultHTML(x);
      const v = view;
      setTimeout(() => { if (v === view) done(); }, PAUSE_MS);
    };
    refocus(online ? btn : picks[0]);
  }

  // 線上求籤：draft.qp 是 GG.qian.process(籤系)。揭曉前畫面只用籤號與 QUI.ganzhiOf，不讀籤詩資料。
  // 開始前只用 typeof 確認籤詩資料檔在不在（不讀內容）；不在就不讓求籤，免得揭曉時才失敗。
  function startQianDraw() {
    if (typeof GG.QIAN !== 'object' || GG.QIAN === null) {
      if (by('castmsg')) by('castmsg').innerHTML = `<div class="notice warn">${esc(GG.QIAN_TEXT.dataMissing)}</div>`;
      return;
    }
    draft.qp = GG.qian.process(draftTrad());
    drawQian();
    showQianDraw();
  }
  // 抽一支籤。席內每次求籤都記一筆起卦開始（含籤號），中途離開時抽過的籤也留在席紀錄裡。
  function drawQian() {
    draft.qp.draw();
    if (!draft.seat || draft.seat.methodId !== 'qian' || !sessions) return;
    const ds = draft.qp.draws, d = ds[ds.length - 1];
    // 存不了也不擋求籤，但留下紀錄。
    try {
      const res = sessions.addCastStart(draft.seat.sessionId, { methodId: 'qian', at: d.at, number: d.number, tradition: draftTrad() });
      if (!res || !res.ok) console.error('addCastStart 沒有存下來', res && res.error);
    } catch (e) { console.error(e); }
  }
  // 抽籤經過一行：六十甲子籤附干支（公式算出）；關帝一百籤只列籤號（宮位要讀籤詩資料，不讀）。
  const drawItem = (trad, p, i) => `<li>${esc(GG.QIAN_TEXT.drawItem(i + 1, p.number, QUI.ganzhiFor(trad, p.number), GG.jiaobei.info(p.confirm && p.confirm.result).name))}</li>`;
  function showQianDraw() {
    const QT = GG.QIAN_TEXT, ds = draft.qp.draws, d = ds[ds.length - 1], trad = draftTrad();
    const gz = QUI.ganzhiFor(trad, d.number);
    const c = d.confirm; // null（還沒擲筊確認）或 {result, pieces}（非聖筊）
    const x = c ? GG.jiaobei.info(c.result) : null;
    const past = ds.filter(p => p.confirm).map((p, i) => drawItem(trad, p, i)).join('');
    render(`${backLink()}${seatHTML()}${head(esc(qianTradName(trad)) + ' · ' + esc(QT.drawNth(ds.length)), esc(c ? QT.notShengTitle(x.name) : QT.drawnTitle), esc(c ? QT.notShengHint : QT.of(trad, 'drawnHint')))}
      <div class="buyi-q">你問：${esc(draft.question)}</div>
      <div class="qn-drawn"><p class="qn-number" id="qn-number">${esc(QT.slipNo(d.number))}</p>${gz ? `<p class="qn-gz">${esc(gz)}</p>` : ''}</div>
      ${QUI.piecesHTML(c ? c.pieces : null, 'jb-cast')}
      <div class="coin-result" id="result" role="status">${c ? jbResultHTML(x) : esc(QT.confirmPrompt)}</div>
      ${past ? `<details class="more"><summary>${esc(QT.drawsTitle)}</summary><ol class="qn-past">${past}</ol></details>` : ''}
      <p class="fine">${esc(QT.confirmNote)}</p>
      <p class="fine">${esc(QT.skipAskNote)}</p>
      <div id="castmsg"></div>`,
    c ? `<button type="button" class="btn btn-primary" id="redraw">${esc(QT.redrawLabel)}</button>`
      : `<button type="button" class="btn btn-primary" id="confirm">${esc(QT.confirmLabel)}</button>`);
    by('back').onclick = () => { if (leave()) showHome(); };
    if (c) {
      by('redraw').onclick = () => { drawQian(); showQianDraw(); };
      refocus(by('redraw'));
      return;
    }
    const btn = by('confirm');
    btn.onclick = () => {
      btn.disabled = true;
      const toss = GG.jiaobei.toss();
      const out = draft.qp.confirm(toss);
      // 聖筊當下就存檔（看到詩之前），之後離開也不會丟。
      if (out.revealed) {
        try {
          const r = GG.reading.createQian(Object.assign(simpleBase(draft.qp.draws[0].at, 'exact'), { castMethod: 'crypto', qian: { mode: 'online', tradition: trad, draws: draft.qp.draws } }));
          draft.saved = storeNew(r);
        } catch (e) { castFail('castmsg', e); return; }
      }
      const saved = draft.saved;
      const x2 = GG.jiaobei.info(toss.result);
      by('result').innerHTML = jbResultHTML(x2);
      $app.querySelectorAll('#jb-cast .jb-piece').forEach((p, i) => { p.outerHTML = QUI.pieceHTML(toss.pieces[i]); });
      const next = () => {
        if (saved) { if (draft && draft.saved === saved) draft = null; renderReading(saved.r, saved.error, saved.seatError); }
        else if (draft && draft.qp) showQianDraw();
      };
      if (reduceMotion()) { next(); return; }
      const v = view;
      setTimeout(() => { if (v === view) next(); }, PAUSE_MS);
    };
    refocus(btn);
  }

  // 實體籤：籤系、籤號、比對本工具版本；不一致或其他籤系時貼原文（必填）與廟名（選填）。求籤時間可補錄。
  // 3d：籤系清單取 GG.qian.traditions()（依 QIAN_TEXT.traditionOrder 顯示），預選問事頁（或席計畫）的籤系；籤號範圍隨籤系首數。
  // 籤紙兩欄（選填，三種籤系都有）：#qt-grade 籤紙上的吉凶（單行）、#qt-matters 事項判語（一行一則，空行濾掉）。
  // 線上解籤：首頁獨立入口。不經問事頁，直接進實體籤表單，問題欄放在表單裡。
  function showJieqian() {
    draft = { question: '', askedAt: null, pm: 'qian', castOption: 'temple', qianTrad: tradsShown()[0].id, jieqian: true };
    showTempleQian();
  }
  function showTempleQian() {
    const QT = GG.QIAN_TEXT;
    const seated = !!draft.seat;
    const jq = !!draft.jieqian, JT = (GG.ENTRY_TEXT || {}).jieqian || {};
    const trads = tradsShown(), trad0 = draftTrad();
    render(`${seated || jq ? backLink() : backLink('← 返回修改')}${seatHTML()}${jq ? head(esc(JT.eyebrow), esc(JT.formTitle), esc(JT.formHint))
      : head(esc(qianName()) + ' · ' + esc(optionName('qian', 'temple')), esc(QT.templeTitle), esc(QT.templeHint))}
      ${jq ? `<label class="field"><span>${esc(JT.questionLabel)}</span><textarea id="qt-question" rows="3" maxlength="300" placeholder="${esc(JT.questionPlaceholder)}"></textarea></label>`
        : `<div class="buyi-q">你問：${esc(draft.question)}</div>`}
      <div id="qt-photo"></div><div class="qp-result" id="qt-photo-result" hidden></div>
      <fieldset class="method"><legend>${esc(QT.traditionLegend)}</legend>
        ${trads.map(t => `<label><input type="radio" name="trad" value="${esc(t.id)}" ${t.id === trad0 ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}
        <label><input type="radio" name="trad" value="other"> ${esc(QT.otherTradition)}</label></fieldset>
      <div id="qt-num-wrap"><label class="field"><span id="qt-num-label">${esc(QT.numberLabel(tradOf(trad0).count))}</span>
        <input id="qt-num" type="number" inputmode="numeric" min="1" max="${+tradOf(trad0).count}" step="1"></label></div>
      <div class="qt-version" id="qt-version" hidden></div>
      <fieldset class="method" id="qt-match" hidden><legend>${esc(QT.matchQuestion)}</legend>
        <label><input type="radio" name="match" value="yes"> ${esc(QT.matchYes)}</label>
        <label><input type="radio" name="match" value="no"> ${esc(QT.matchNo)}</label></fieldset>
      <div class="opts" id="qt-user" hidden>
        <label class="field"><span>${esc(QT.userTextLabel)}</span><textarea id="qt-text" rows="5" maxlength="400"></textarea></label>
        <p class="fine" id="qt-ai-note">${esc(QT.userTextAiNote)}</p>
        <label class="field"><span>${esc(QT.templeLabel)}</span><input id="qt-temple" type="text" maxlength="60"></label>
      </div>
      <div class="opts qt-paper" id="qt-paper"><p class="fine" id="qt-paper-hint">${esc(QT.paperHint)}</p>
        <label class="field"><span>${esc(QT.paperGradeField)}</span><input id="qt-grade" type="text" autocomplete="off" maxlength="${+GG.reading.GRADE_MAX}"></label>
        <label class="field"><span>${esc(QT.paperMattersField)}</span><textarea id="qt-matters" rows="4"></textarea></label>
      </div>
      <label class="field"><span>${esc(QT.timeLabel)}</span><input id="qt-time" type="datetime-local" value="${esc(toLocalInput(new Date()))}"></label>
      <label class="field inline"><span>${esc(QT.precisionLabel)}</span>
        <select id="qt-prec"><option value="exact">${esc(QT.precision.exact)}</option><option value="approx">${esc(QT.precision.approx)}</option></select></label>
      <p class="fine warn-text" id="qt-msg" role="status"></p>
      <p class="fine" id="qt-version-note"></p>`,
    `<button type="button" class="btn btn-primary" id="save">${esc(QT.saveLabel)}</button>`);
    // 席內比照其他輪次頁回首頁（席仍在「未完成的席」裡）；表單已填內容時先確認，免得白填。
    const filled = () => ['qt-question', 'qt-num', 'qt-text', 'qt-temple', 'qt-grade', 'qt-matters'].some(id => by(id) && by(id).value.trim());
    by('back').onclick = () => {
      if (seated || jq) {
        if (filled() && !confirm(QT.templeLeaveMsg)) return;
        draft = null; showHome(); return;
      }
      const d = draft; draft = null; showAsk(d && d.ask);
    };
    const picked = name => { const x = $app.querySelector(`input[name="${name}"]:checked`); return x ? x.value : ''; };
    // 目前選的籤系（清單裡的一項）；選「其他或不確定」時為 null。
    const curTrad = () => tradOf(picked('trad'));
    // 查本工具版本；資料檔缺漏（GG.QIAN 沒載入或查不到這一首）時回 null，由畫面顯示錯誤。
    const lookupIn = (t, n) => { try { return (t && GG.qian.find(t.id, t.versionId, n)) || null; } catch (e) { console.error(e); return null; } };
    const lookup = n => lookupIn(curTrad(), n);
    const readNum = () => {
      const t = curTrad(), v = by('qt-num').value.trim();
      return t && /^\d{1,3}$/.test(v) && +v >= 1 && +v <= t.count ? +v : null;
    };
    let shown = null, missing = false;
    const sync = () => {
      const t = curTrad(), other = !t, n = other ? null : readNum();
      by('qt-num-wrap').hidden = other;
      if (t) {
        by('qt-num-label').textContent = QT.numberLabel(t.count);
        by('qt-num').max = String(t.count);
      }
      by('qt-version-note').textContent = t ? QT.of(t.id, 'versionNote') : '';
      by('qt-version-note').hidden = !t;
      const key = n ? t.id + ':' + n : null;
      if (key !== shown) {
        // 換了籤號或籤系，先前的「一致／不一致」不再適用。
        $app.querySelectorAll('input[name="match"]').forEach(x => { x.checked = false; });
        const s = n ? lookup(n) : null;
        by('qt-version').innerHTML = s ? `<p class="fine">${esc(QT.templeVersion(n, s.ganzhi || s.palace, s.title))}</p><div class="qian-poem">${QUI.poemHTML(s.lines)}</div>`
          : n ? `<div class="notice warn">${esc(QT.dataMissingTemple)}</div>` : '';
        shown = key;
        missing = !!n && !s;
      }
      by('qt-version').hidden = !n;
      // 查不到本工具版本就無從比對一致與否；仍可改選「其他或不確定」貼原文。
      by('qt-match').hidden = !n || missing;
      by('qt-user').hidden = !(other || (n && picked('match') === 'no'));
    };
    $app.querySelectorAll('input[name="trad"],input[name="match"]').forEach(x => x.addEventListener('change', sync));
    by('qt-num').addEventListener('input', sync);
    sync();

    // 拍照辨識（3c，3d 起兩套籤系）：結果只預填表單，使用者按原本的確認按鈕才建立紀錄；走過辨識就把 photo 帶進 createQian。
    // 辨識稿與 notes 一律 escape；籤系與籤號只採用 GG.photo.match 的比對結果，poemMatch 要使用者點候選才填。
    // 籤紙上的吉凶與事項判語照辨識稿預填（欄位空著才填），使用者可改。
    let photo = null;
    // 上一次辨識預填的值；使用者沒改過的，換新結果時先清掉（還原）。
    // trad：{ set, prev } 預填的籤系與預填前的籤系；num、text、grade、matters：預填進欄位的字串。
    const NO_PREFILL = () => ({ num: null, text: null, grade: null, matters: null, trad: null });
    let prefill = NO_PREFILL();
    const PT = GG.PHOTO_TEXT;
    const setTrad = v => { const x = $app.querySelector(`input[name="trad"][value="${v}"]`); if (x) x.checked = true; };
    const prefillTrad = v => {
      const prev = picked('trad');
      if (prev === v) return;
      setTrad(v);
      // 已有預填紀錄時保留最早的「預填前」籤系，還原時回到使用者原本的選擇。
      prefill.trad = { set: v, prev: prefill.trad ? prefill.trad.prev : prev };
    };
    const prefillField = (key, id, value) => {
      if (!value || by(id).value.trim()) return;
      by(id).value = value;
      prefill[key] = value;
    };
    const clearMatch = () => $app.querySelectorAll('input[name="match"]').forEach(x => { x.checked = false; });
    const fillTemple = o => { if (o.temple && !by('qt-temple').value.trim()) by('qt-temple').value = o.temple; };
    // 不預填廟名：選「一致」時紀錄不存廟名，預填會讓人以為有存；辨識稿的廟名仍保存在 photo.ocr。
    const useSlip = (tid, n) => {
      prefillTrad(tid);
      by('qt-num').value = String(n);
      prefill.num = String(n);
      clearMatch(); // 「是否與本工具版本一致」讓使用者看並排後自己選
    };
    // 辨識稿逐字並排：與資料檔原文不同的字用 class 標底色。
    const ocrLinesHTML = (o, slip) => {
      if (!o.lines.length) return `<p class="fine">${esc(PT.noLines)}</p>`;
      const out = [[]];
      GG.photo.diffChars(o.lines.join('\n'), slip.lines.join('')).forEach(x => {
        if (x.ch === '\n') out.push([]);
        else out[out.length - 1].push(x.same ? esc(x.ch) : `<mark class="qp-diff">${esc(x.ch)}</mark>`);
      });
      return out.map(l => `<p class="qian-line">${l.join('')}</p>`).join('');
    };
    const sideHTML = (c, kind, o) => {
      const t = tradOf(c.tradition), s = lookupIn(t, c.slipId);
      if (!s) return '';
      const tag = kind === 'poemMatch' ? `<span class="tag">${esc(PT.fromPoem)}</span>`
        : kind === 'conflict' ? `<span class="tag warn">${esc(PT.reference)}</span>` : '';
      return `<section class="qp-side" data-trad="${esc(t.id)}" data-slip="${+c.slipId}"><h3>${esc(PT.sideTitle(t.name, c.slipId))}${tag}</h3>
        ${typeof c.score === 'number' ? `<p class="fine">${esc(PT.score(c.score))}</p>` : ''}
        <div class="qp-cols"><div><p class="qp-col-h">${esc(PT.sideOcr)}</p>${ocrLinesHTML(o, s)}</div>
          <div><p class="qp-col-h">${esc(PT.sideCanon)}</p><div class="qian-poem">${QUI.poemHTML(s.lines)}</div></div></div>
        ${kind === 'poemMatch' ? `<div class="actions"><button type="button" class="qp-pick" data-trad="${esc(t.id)}" data-n="${+c.slipId}" aria-pressed="false">${esc(PT.pick(t.name, c.slipId))}</button></div>` : ''}</section>`;
    };
    const applyPhoto = res => {
      const m = res.match, o = res.ocr;
      photo = { recognizedAt: res.recognizedAt, ocr: o, matchKind: m.kind };
      clearMatch(); // 重新辨識：上一輪的「一致／不一致」不再適用
      // 上一輪預填、使用者沒改過的值先清掉；預填的籤系使用者沒改過就還原。
      [['num', 'qt-num'], ['text', 'qt-text'], ['grade', 'qt-grade'], ['matters', 'qt-matters']].forEach(([k, id]) => {
        if (prefill[k] !== null && by(id).value === prefill[k]) by(id).value = '';
      });
      if (prefill.trad && picked('trad') === prefill.trad.set) setTrad(prefill.trad.prev);
      prefill = NO_PREFILL();
      if (m.kind === 'consistent') useSlip(m.tradition, m.slipId);
      if (m.kind === 'other') {
        prefillTrad('other');
        if (o.lines.length) prefillField('text', 'qt-text', o.lines.join('\n'));
        fillTemple(o);
      }
      // 籤紙上的吉凶與事項判語（12 鍵辨識稿才有）：照抄的內容預填，本工具不比對。
      prefillField('grade', 'qt-grade', typeof o.grade === 'string' ? o.grade : '');
      prefillField('matters', 'qt-matters', Array.isArray(o.matters) ? o.matters.join('\n') : '');
      const paperFilled = prefill.grade !== null || prefill.matters !== null;
      // 並排：consistent 比對預填的那一首；poemMatch／conflict 比對候選；conflict 沒有候選時比對籤紙印的籤號（僅供參考）：
      // 已依線索定出籤系就只列那一套，否則列籤號落在其內的每一套。
      const sides = m.kind === 'consistent' ? [{ tradition: m.tradition, slipId: m.slipId }]
        : m.kind === 'poemMatch' || m.kind === 'conflict' ? m.candidates.slice() : [];
      if (m.kind === 'conflict' && !sides.length && Number.isInteger(o.slipNumber)) {
        GG.qian.traditions().filter(t => (m.tradition ? t.id === m.tradition : true) && o.slipNumber <= t.count)
          .forEach(t => sides.push({ tradition: t.id, slipId: o.slipNumber }));
      }
      const box = by('qt-photo-result');
      box.dataset.kind = m.kind;
      box.innerHTML = `<p class="qp-kind">${m.kind === 'unreadable' ? iconHTML('cloudSun', 'ic-note') : ''}${esc(PT.results[m.kind])}${m.kind === 'other' ? `<span class="tag warn">${esc(PT.unconfirmed)}</span>` : ''}</p>
        <ul class="qp-notes">${m.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
        ${m.kind === 'unreadable' ? `<p class="fine">${esc(PT.retakeTips)}</p>` : ''}
        <p class="fine">${esc(PT.read(o))}</p>
        ${o.unclear.length ? `<p class="fine">${esc(PT.unclear + o.unclear.join('、'))}</p>` : ''}
        ${paperFilled ? `<p class="fine" id="qp-paper-filled">${esc(PT.paperFilled)}</p>` : ''}
        ${sides.length && o.lines.length ? `<p class="fine">${esc(PT.diffNote)}</p>` : ''}
        ${sides.map(c => sideHTML(c, m.kind, o)).join('')}
        <p class="fine" id="qp-picked" role="status"></p>`;
      box.hidden = false;
      box.querySelectorAll('.qp-pick').forEach(b => {
        b.onclick = () => {
          const t = tradOf(b.dataset.trad), n = +b.dataset.n;
          useSlip(t.id, n);
          box.querySelectorAll('.qp-pick').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          by('qp-picked').textContent = PT.picked(t.name, n);
          sync();
        };
      });
      sync();
    };
    if (GG.uiPhoto) GG.uiPhoto.mount(by('qt-photo'), { icon: iconHTML('camera', 'ic-camera'), onApply: applyPhoto });

    by('save').onclick = () => {
      const msg = by('qt-msg');
      const say = (t, el) => { msg.textContent = t; if (el) refocus(el); };
      // 線上解籤：問題在表單裡，先確認有寫；存檔用的 question／askedAt 從這裡帶進草稿。
      if (jq) {
        const qv = by('qt-question').value.trim();
        if (!qv) { say(JT.questionMissing, by('qt-question')); return; }
        draft.question = qv;
        draft.askedAt = draft.askedAt || new Date().toISOString();
      }
      const t = curTrad(), other = !t, n = readNum(), m = picked('match');
      if (!other && !n) { say(QT.numberInvalid(t.count), by('qt-num')); return; }
      if (!other && !lookup(n)) { say(QT.dataMissingTemple); return; }
      if (!other && !m) { say(QT.matchNone, $app.querySelector('input[name="match"]')); return; }
      const needText = other || m === 'no';
      const text = by('qt-text').value.trim();
      if (needText && (!text || Array.from(text).length > 400)) { say(QT.userTextMissing, by('qt-text')); return; }
      // 籤紙兩欄：tab 先換成空白，去頭尾空白，判語一行一則、空行濾掉（createQian 對空白的一則會丟錯）；兩欄皆空就不帶 paper。
      // 上限與拒收的控制字元取 GG.reading（與 createQian 同一份）；仍不合格就給該欄的專屬訊息並聚焦該欄。
      const R = GG.reading, untab = v => v.replace(/\t/g, ' ');
      const grade = untab(by('qt-grade').value).trim();
      const matters = untab(by('qt-matters').value).split(/\r\n|[\r\n\u0085\u2028\u2029]/).map(x => x.trim()).filter(Boolean);
      if (R.PAPER_CTRL.test(grade)) { say(QT.paperGradeBadChar, by('qt-grade')); return; }
      if (Array.from(grade).length > R.GRADE_MAX) { say(QT.paperGradeInvalid, by('qt-grade')); return; }
      if (matters.some(x => R.PAPER_CTRL.test(x))) { say(QT.paperMattersBadChar, by('qt-matters')); return; }
      if (matters.length > R.MATTERS_MAX || matters.some(x => Array.from(x).length > R.MATTER_LEN)) { say(QT.paperMattersInvalid, by('qt-matters')); return; }
      const tv = by('qt-time').value, d = new Date(tv);
      if (!tv || isNaN(d)) { say(QT.timeInvalid, by('qt-time')); return; }
      if (d.getTime() > Date.now() + 60000) { say(QT.timeFuture, by('qt-time')); return; }
      const temple = needText ? by('qt-temple').value.trim() : '';
      const qian = other
        ? { mode: 'temple', tradition: null, userText: text, temple }
        : Object.assign({ mode: 'temple', tradition: t.id, slipId: n, matches: m === 'yes' }, m === 'no' ? { userText: text, temple } : {});
      if (photo) qian.photo = photo;
      if (grade || matters.length) qian.paper = { grade: grade || null, matters };
      let saved;
      try {
        saved = storeNew(GG.reading.createQian(Object.assign(simpleBase(d.toISOString(), by('qt-prec').value), { castMethod: 'manual', qian })));
      } catch (e) { say(QT.saveFail + String(e && e.message)); return; }
      draft = null;
      renderReading(saved.r, saved.error, saved.seatError);
    };
    refocus(by(jq ? 'qt-question' : 'qt-num'));
  }

  // 經文查證狀態，有勘誤就附註處數。
  function originalStatus(h) {
    const n = (h.corrections || []).length;
    return STATUS[h.provenance.original.status] + (n ? '（已依兩個來源勘誤 ' + n + ' 處）' : '');
  }
  function readingBlock(x) {
    const t = GG.hex.text(x.hex, x.kind, x.position);
    const h = GG.hex.byNumber(x.hex);
    return `<div class="read ${x.primary ? 'primary' : ''}">
      <div class="label">${esc(h.name)}・${esc(t.label)}${x.primary ? '<span class="tag">主</span>' : ''}${x.role ? `<span class="tag">${esc(x.role)}</span>` : ''}</div>
      <p class="orig">${esc(t.original)}</p><p class="lit">${esc(t.literal)}</p>
      <p class="fine status">經文：${esc(originalStatus(h))}</p></div>`;
  }
  function followupHTML(r) {
    const items = (r.followups || []).map(f => `<div class="fu"><span class="when">${esc(fmt(f.at))}</span><p>${esc(f.text)}</p></div>`).join('');
    return `<section class="followups"><h3>後來發生的事</h3>
      ${items || '<p class="fine">還沒有追記。原本的判讀不會被改寫，只能往後追加。</p>'}
      <textarea id="fu" rows="2" placeholder="記下實際發生的事"></textarea>
      <div class="actions"><button type="button" id="addfu">追記</button><button type="button" class="danger" id="del">刪除這筆</button></div>
    </section>`;
  }
  function watchHTML(r, h = 'h3') {
    const w = r.watch || {};
    if (!w.until && !w.criteria) return '';
    return `<div class="watchbox"><${h}>預先登記的觀察</${h}>
      ${w.until ? `<p>觀察到 ${esc(w.until)}</p>` : ''}${w.criteria ? `<p>怎樣算應驗：${esc(w.criteria)}</p>` : ''}</div>`;
  }
  // 擲筊與籤本來就不收觀察登記，回顧區不提「沒有預先登記」。
  const noWatchForm = r => { const m = GG.methods.methodOf(r); return m === 'jiaobei' || m === 'qian'; };
  const validReviews = r => (Array.isArray(r.reviews) ? r.reviews : []).filter(x => x && OUTCOME[x.outcome]);
  // 回顧：對照起卦時預先登記的觀察，判定應驗／未應驗／無法判定。只追加，不改原判讀。
  function reviewHTML(r) {
    const items = validReviews(r).slice().reverse().map(x => `<div class="fu"><span class="when">${esc(x.at ? fmt(x.at) : '')}</span>
      <span class="tag">${esc(OUTCOME[x.outcome])}</span>${x.note ? `<p>${esc(x.note)}</p>` : ''}</div>`).join('');
    return `<section class="review" aria-labelledby="rv-h"><h3 id="rv-h">回顧</h3>
      <p class="fine">過一段時間後回來對照：事情的發展和當初的判讀相不相符？回顧只會往後追加，原本的判讀不會被改寫。</p>
      ${watchHTML(r, 'h4') || (noWatchForm(r) ? '' : '<p class="fine">起卦時沒有預先登記觀察，請依實際情況判定。</p>')}
      <fieldset class="method"><legend>結果</legend>
        ${Object.keys(OUTCOME).map(k => `<label><input type="radio" name="rv" value="${k}"> ${OUTCOME[k]}</label>`).join('')}</fieldset>
      <textarea id="rvn" rows="2" maxlength="300" aria-label="回顧備註" placeholder="為什麼這樣判定（選填，最多 300 字）"></textarea>
      <p class="fine" id="rvmsg" role="status"></p>
      <div class="actions"><button type="button" id="addrv">記下回顧</button></div>
      ${items}
    </section>`;
  }
  // 起卦方式的顯示名稱。舊紀錄沒有 method 視為六爻、沒有 castTool 視為銅錢。
  // 擲筊與籤依 castMethod 對回註冊表的起卦方式；其他籤系的籤不掛「六十甲子籤」。
  const jqOption = r => (GG.methods.methodOf(r) === 'jiaobei' ? (r.castMethod === 'manual' ? 'physical' : 'online') : (r.castMethod === 'manual' ? 'temple' : 'online'));
  const qianMethodName = r => (r.slip && r.slip.tradition === null ? GG.QIAN_TEXT.otherTraditionName : qianName());
  // 求籤補上籤系名稱（「求籤・線上求籤・關帝一百籤」）；其他籤系的方法名稱已寫明，不再補。
  function castLabel(r) {
    const m = GG.methods.methodOf(r);
    if (m === 'jiaobei') return optionName('jiaobei', jqOption(r));
    if (m === 'qian') {
      const l = qianMethodName(r) + '・' + optionName('qian', jqOption(r));
      const t = r.slip && tradName(r.slip.tradition);
      return t ? GG.QIAN_TEXT.withTradition(l, t) : l;
    }
    if (m === 'meihua') {
      const c = r.meihua || {};
      return '梅花易數・' + optionName('meihua', c.method) + (c.method === 'numbers' && c.inputs ? '（' + c.inputs.a + '、' + c.inputs.b + '）' : '');
    }
    if (r.castTool === 'yarrow') return '蓍草（大衍筮法）';
    return r.castMethod === 'manual' ? '實體銅錢' : '線上擲錢';
  }
  // 紀錄列表上的方法名稱。
  function methodLabel(r) {
    const m = GG.methods.methodOf(r);
    if (m === 'jiaobei') return GG.methods.get('jiaobei').name + '・' + optionName('jiaobei', jqOption(r));
    if (m === 'qian') return castLabel(r);
    if (m === 'meihua') return GG.methods.get('meihua').name;
    return GG.methods.get('liuyao').name + '・' + (r.castTool === 'yarrow' ? '蓍草' : '銅錢');
  }
  // 判讀頁的三個時間：起心動念、提問、起卦（沒有的就省略）。
  function timesHTML(r) {
    const valid = iso => iso && !isNaN(new Date(iso));
    const rows = [];
    if (valid(r.intentAt)) rows.push(['起心動念', fmt(r.intentAt) + (r.intentPrecision === 'exact' ? '' : '（大約）')]);
    if (valid(r.askedAt)) rows.push(['提問', fmt(r.askedAt)]);
    const m = GG.methods.methodOf(r);
    const label = m === 'jiaobei' ? GG.JIAOBEI_TEXT.timeRow : m === 'qian' ? GG.QIAN_TEXT.timeRow : '起卦';
    rows.push([label, fmt(r.castAt) +(r.timePrecision === 'approx' ? '（大約）' : '') + '・' + castLabel(r)]);
    return `<dl class="times">${rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`;
  }

  // 六爻排盤區（najia-v1）：只呈現確定的排盤計算，不判旺衰、用神、應期。
  const POS_NAME = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  const gz = x => (x.stem || '') + (x.branch || '') + (x.element || '');
  // castAt 在曆法表支援範圍內才可能補排成功；超出範圍時補排只會得到同樣的錯誤。
  const modulesReady = () => !!(GG.cal && GG.najia && GG.reading && GG.reading.najiaSnapshot);
  // 起卦頁需要的 3a 模組（蓍草、梅花、方法註冊表）。
  const castReady = () => modulesReady() && !!(GG.methods && GG.yarrow && GG.meihua && GG.MEIHUA && GG.reading.createMeihua && GG.MEIHUA_NOTES && GG.METHODS && GG.CAST_ODDS_NOTE && GG.YARROW_ODDS_LINE)
    // 3b：擲筊與籤（只檢查模組在不在，不讀籤詩資料 GG.QIAN）。
    && !!(GG.jiaobei && GG.JIAOBEI && GG.qian && GG.qian.process && GG.reading.createJiaobei && GG.reading.createQian
      && GG.QIAN_TEXT && GG.QIAN_TEXT.optLegend && GG.JIAOBEI_TEXT && GG.uiQian)
    // 3d：多籤系（籤系清單、依籤系的文案、ui-qian 的 ganzhiFor）。
    && !!(GG.qian.traditions && GG.qian.traditions().length && typeof GG.QIAN_TEXT.of === 'function' && GG.uiQian.ganzhiFor);
  // 排盤與存檔的錯誤轉成給使用者看的說明；原始訊息只留在紀錄 JSON 裡。
  function najiaErrText(e) {
    const s = String(e || '');
    if (/超出支援範圍|早於節氣表範圍/.test(s)) return '起卦時間超出曆法表支援的範圍（1900 年小寒到 2100 年底）';
    if (/time ?zone/i.test(s)) return '紀錄裡的時區無法辨識';
    if (/時刻不是有效數字|日期無效/.test(s)) return '起卦時間無法辨識';
    if (/is not defined|Cannot read|undefined|not a function|模組/.test(s)) return '排盤模組沒有載入';
    return '排盤計算沒有成功';
  }
  function storeErrText(e) {
    return { 'bad najia': '排盤結果的格式不對，沒有存入', exists: '這筆紀錄已經有排盤了', 'not found': '找不到這筆紀錄' }[e]
      || (/損壞/.test(String(e)) ? '紀錄檔損壞，為避免覆蓋已停止寫入' : '瀏覽器沒有讓這筆資料寫入（可能是儲存空間不足）');
  }
  function castInRange(r) {
    const t = Date.parse(r.castAt);
    if (!isFinite(t)) return false;
    const range = GG.cal.supportedRange();
    return t >= range[0] && t < range[1];
  }
  function najiaBackfillFor(r) {
    if (!modulesReady()) return { najia: null, najiaError: '排盤模組沒有載入' };
    const tz = r.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    return GG.reading.najiaSnapshot(r.lines, r.castAt, tz, backfillZi(r));
  }
  // 補排的子時規則：紀錄起卦時有記下就用它，否則用目前的本機設定。
  const backfillZi = r => (ZI_LABEL[r.ziRule] ? r.ziRule : loadSettings().ziRule);
  const backfillZiNote = r => (ZI_LABEL[r.ziRule] ? '依起卦時記下的子時設定' : '依目前曆法設定');
  // ysMarks：2b 取出的本卦爻位（技術細節裡標 ys-row）；沒有就與原本完全相同。
  function najiaChartHTML(nj, backfillAt, backfillNote, ysMarks) {
    const marks = Array.isArray(ysMarks) ? ysMarks : [];
    const pl = nj.pillars || {};
    const pal = nj.palace || {};
    const lines = Array.isArray(nj.lines) ? nj.lines : [];
    const shi = lines.find(x => x.shi), ying = lines.find(x => x.ying);
    const voids = (nj.voidBranches || pl.voidBranches || []).join('');
    const summary = [pl.monthBranch ? '月建' + pl.monthBranch : '', pl.day ? '日辰' + pl.day : '', voids ? '旬空' + voids : ''].filter(Boolean).join('・')
      + '；本卦屬' + (pal.name || '') + '宮（' + (pal.generation || '') + '）'
      + (shi ? '，世在' + POS_NAME[shi.position - 1] : '') + (ying ? '、應在' + POS_NAME[ying.position - 1] : '');
    const b = nj.boundary || {};
    const why = [b.nearJieqi ? '起卦時間在' + (b.jieqiName || '節氣') + '交節前後兩小時內' : '', b.nearZi ? '起卦時間在 22:30 到 00:30 之間' : ''].filter(Boolean).join('；');
    const rows = lines.slice().reverse().map(x => {
      const c = x.changed;
      const mv = x.moving ? `<span class="nj-mv">動</span>${c ? `<span class="nj-chg">→ ${esc(gz(c))}・${esc(c.relative)}</span>` : ''}` : '';
      const ys = marks.indexOf(x.position) >= 0;
      return `<tr class="${[x.moving ? 'moving' : '', ys ? 'ys-row' : ''].filter(Boolean).join(' ')}"><th scope="row">${esc(POS_NAME[x.position - 1])}</th>
        <td data-l="六神">${esc(x.spirit)}</td><td data-l="六親">${esc(x.relative)}</td><td data-l="干支五行">${esc(gz(x))}</td>
        <td data-l="世應">${x.shi ? '世' : x.ying ? '應' : ''}${ys ? `<span class="nj-ys">${esc(GG.YONGSHEN.text.chartMark)}</span>` : ''}</td><td data-l="動變">${mv}</td></tr>`;
    }).join('');
    const hidden = (Array.isArray(nj.hidden) ? nj.hidden : []).map(h => {
      const f = lines[h.position - 1] || {};
      const fly = (h.flyingStem || f.stem || '') + (h.flyingBranch || f.branch || '') + (f.element || '');
      return `<li>${esc(POS_NAME[h.position - 1])}：伏神 ${esc(gz(h))}・${esc(h.relative)}，伏在飛神 ${esc(fly)}・${esc(h.flyingRelative || f.relative)} 之下</li>`;
    }).join('');
    const st = 'pending'; // najia-v1 規則集整體狀態：待查證（設計 §3；個別表的查證見 najia-tables.js）
    return `<details class="najia" id="najia"><summary><span class="nj-title">六爻排盤</span><span class="nj-sum">${esc(summary)}</span></summary>
      ${backfillAt ? `<p class="fine nj-backfill"><span class="tag warn">事後補排（${esc(backfillNote || '依目前曆法設定')}）</span> 補排於 ${esc(fmt(backfillAt))}</p>` : ''}
      <p class="nj-pillars">四柱：${[['年', pl.year], ['月', pl.month], ['日', pl.day], ['時', pl.hour]].filter(x => x[1]).map(x => `<span>${esc(x[1])}${esc(x[0])}</span>`).join('')}</p>
      <p class="fine">曆法設定：子時 ${esc(ZI_LABEL[pl.ziRule] || '未記錄')}・時區 ${esc(pl.timeZone || '未記錄')}${nj.calendarVersion ? '・節氣表 ' + esc(nj.calendarVersion) : ''}</p>
      ${b.nearJieqi || b.nearZi ? `<div class="notice warn">月建或日辰可能因曆法設定不同而改變。${why ? '（' + esc(why) + '）' : ''}</div>` : ''}
      <table class="nj-table"><thead><tr><th scope="col">爻位</th><th scope="col">六神</th><th scope="col">六親</th><th scope="col">干支五行</th><th scope="col">世應</th><th scope="col">動變</th></tr></thead>
        <tbody>${rows}</tbody></table>
      ${hidden ? `<div class="nj-hidden"><h4>伏神</h4><ul>${hidden}</ul></div>` : ''}
      <p class="fine">本宮：${esc(pal.name || '')}宮屬${esc(pal.element || '')}・規則集 ${esc(nj.ruleSetVersion || 'najia-v1')}<span class="tag warn">${esc(STATUS[st] || STATUS.pending)}</span></p>
      <p class="fine">排盤是確定的計算；旺衰、應期等判讀尚未加入。</p>
    </details>`;
  }
  function najiaHTML(r, saveError, ysMarks) {
    if (r.najia && Array.isArray(r.najia.lines)) return najiaChartHTML(r.najia, null, null, ysMarks);
    if (r.najiaBackfill && r.najiaBackfill.najia) {
      const used = r.najiaBackfill.najia.pillars && r.najiaBackfill.najia.pillars.ziRule;
      return najiaChartHTML(r.najiaBackfill.najia, r.najiaBackfill.at, ZI_LABEL[r.ziRule] && used === r.ziRule ? backfillZiNote(r) : '依目前曆法設定', ysMarks);
    }
    const head = '<section class="najia-empty" aria-labelledby="nj-h"><h3 id="nj-h">六爻排盤</h3>';
    const why = r.najiaError ? najiaErrText(r.najiaError) : '';
    if (!modulesReady()) {
      return head + `<p class="fine">這筆紀錄沒有排盤${why ? '（' + esc(why) + '）' : ''}。頁面檔案版本不一致，請重新整理後再補排。</p></section>`;
    }
    if (!castInRange(r)) {
      return head + `<p class="fine">這筆紀錄沒有排盤：${esc(najiaErrText('超出支援範圍'))}，補排也無法計算。</p></section>`;
    }
    if (saveError) return head + `<p class="fine">這筆紀錄沒有排盤${why ? '：' + esc(why) : ''}。</p></section>`;
    return head + `<p class="fine">${why ? '起卦當下沒有排出盤：' + esc(why) + '。' : '這筆紀錄在加入六爻排盤之前建立，還沒有排盤。'}可以用當時的起卦時間補排，結果會標明是事後補排，原判讀不會被改寫。</p>
      <p class="fine">補排的子時設定：${esc(ZI_LABEL[backfillZi(r)])}（${esc(backfillZiNote(r))}）。</p>
      <div class="actions"><button type="button" id="nj-fill">補排盤</button></div><p class="fine" id="nj-msg" role="status"></p></section>`;
  }

  // ───── 2b 六爻「你和這件事」（取用神 yongshen-v1）─────
  // 規則、選項與文案全取 GG.YONGSHEN；結果取紀錄上的快照（r.yongshen 起卦前選、r.yongshenBackfill 起卦後補標），
  // 快照沒有結果但現在有排盤時當場 resolve。白話區（#zone-plain）不寫專有名詞；出處與狀態讀資料檔目前的值。
  // 以快照的值查文案表：只認表上自己的鍵（快照被改成 'constructor' 之類時不會取到原型鏈上的東西）
  const ysOwn = (o, k) => (o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const ysReady = () => !!(GG.YONGSHEN && GG.YONGSHEN.text && GG.yongshen && GG.yongshen.normalize && GG.yongshen.stateOf && store.addYongshenBackfill);
  // 下拉選單的原始值 → 正規化的選擇；不指定或不完整回 null。
  const ysChoiceOf = raw => {
    if (!raw || !raw.who || raw.who === 'none' || !ysReady()) return null;
    const c = { who: raw.who };
    if (raw.topic) c.topic = raw.topic;
    if (raw.detail) c.detail = raw.detail;
    return GG.yongshen.normalize(c);
  };
  // 問事頁（px 'ys'）與補標（px 'ysb'）共用的三個下拉選單。
  const ysFieldsHTML = (px, ask) => {
    const YT = GG.YONGSHEN.text;
    return `<fieldset class="method ys" id="${px}"${ask ? '' : ` aria-label="${esc(YT.addFormLabel)}"`}>${ask ? `<legend>${esc(YT.askTitle)}</legend><p class="fine">${esc(YT.askHint)}</p>` : ''}
            <label class="field" id="${px}-who-f"><span>${esc(YT.q.who)}</span><select id="${px}-who"></select></label>
            <label class="field" id="${px}-topic-f" hidden><span id="${px}-topic-l"></span><select id="${px}-topic"></select></label>
            <label class="field" id="${px}-detail-f" hidden><span id="${px}-detail-l"></span><select id="${px}-detail"></select></label>
            <p class="fine" id="${px}-sum" role="status"></p><p class="fine" id="${px}-note" aria-live="polite"></p></fieldset>`;
  };
  // 依前一題決定後兩題要不要出現與有哪些選項；回傳讀目前值的函式。incomplete：選到一半時的提示。
  function ysBind(px, init, incomplete) {
    const Y = GG.YONGSHEN, YT = Y.text;
    const opts = (list, cur) => `<option value="">${esc(YT.pick)}</option>`
      + list.map(o => `<option value="${esc(o.id)}" ${o.id === cur ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
    const s0 = init || {};
    const who0 = Y.options.who.some(o => o.id === s0.who) ? s0.who : 'none';
    by(px + '-who').innerHTML = Y.options.who.map(o => `<option value="${esc(o.id)}" ${o.id === who0 ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
    const level = (key, list, cur, label) => {
      const f = by(px + '-' + key + '-f'), sel = by(px + '-' + key);
      const v = list && list.some(o => o.id === cur) ? cur : '';
      f.hidden = !list;
      by(px + '-' + key + '-l').textContent = list ? label : '';
      sel.innerHTML = list ? opts(list, v) : '';
      sel.value = v;
      return v;
    };
    const fill = s => {
      const who = by(px + '-who').value;
      const tl = who === 'self' || who === 'other' ? Y.options[who] : null;
      const topic = level('topic', tl, s.topic, tl ? YT.q[who] : '');
      const t = tl && tl.find(o => o.id === topic);
      const dk = t && t.detail;
      level('detail', dk ? Y.options.detail[dk] : null, s.detail, dk ? YT.q[dk] : '');
      const c = ysChoiceOf(read());
      const rule = c && GG.yongshen.ruleOf(GG.yongshen.ruleIdOf(c));
      by(px + '-sum').textContent = who === 'none' ? '' : rule ? YT.confirm(rule.subject) : incomplete;
      by(px + '-note').textContent = (who === 'other' ? YT.selfAskNote : '') + (who === 'self' && topic === 'health' ? YT.healthNote : '');
    };
    const read = () => ({ who: by(px + '-who').value, topic: by(px + '-topic').value, detail: by(px + '-detail').value });
    fill(s0);
    by(px).addEventListener('change', () => fill(read()));
    return read;
  }
  const ysChartOf = r => GG.yongshen.chartOf(r);
  // 這筆紀錄的「你和這件事」狀態；模組沒載入回 null（整區不顯示）。取哪一筆、怎麼補算與圖說共用 GG.yongshen.stateOf。
  function ysStateOf(r) {
    if (!ysReady()) return null;
    return Object.assign(GG.yongshen.stateOf(r), { added: !r.yongshen && !!r.yongshenBackfill });
  }
  // 2b 整區的輸出一次算好；資料或排盤壞掉丟錯時整區不顯示（也不給補標），判讀頁其他部分照常。
  const YS_NONE = { key: '', rule: '', tech: '', marks: null, ai: false };
  function ysViewOf(r, saveError) {
    try {
      const ys = ysStateOf(r);
      return { key: ysKeyHTML(ys, saveError), rule: ysRuleHTML(ys), tech: ysTechHTML(ys), marks: ysMarksOf(ys), ai: !!(ys && ys.res) };
    } catch (e) {
      console.error(e);
      return YS_NONE;
    }
  }
  // 白話區「你和這件事」。沒有排盤只給提示；沒選過給補標入口（沒存下來的紀錄不給）。
  function ysKeyHTML(ys, saveError) {
    if (!ys) return '';
    const YT = GG.YONGSHEN.text;
    const head = `<section class="anchor ys-key" id="ys-key" tabindex="-1" aria-labelledby="ys-key-h"><h3 id="ys-key-h">${esc(YT.blockTitle)}${ys.added ? `<span class="tag" id="ys-added">${esc(YT.addedTag)}</span>` : ''}</h3>`;
    if (!ys.res && !ys.nj) return head + `<p class="fine">${esc(YT.noChart)}</p></section>`;
    if (!ys.ent) {
      if (saveError) return '';
      return head + `<p class="fine">${esc(YT.addHint)}</p><div class="actions"><button type="button" id="ys-add">${esc(YT.addEntry)}</button></div>
        <div class="ys-form" id="ysb-box" hidden>${ysFieldsHTML('ysb', false)}
          <div class="actions"><button type="button" id="ysb-save">${esc(YT.addSave)}</button></div><p class="fine warn-text" id="ysb-msg" role="status"></p></div></section>`;
    }
    // 有選擇、有排盤卻算不出來（選擇被改壞、規則已拿掉、排盤沒有世爻）：只說明，不給半套
    if (!ys.res) return head + `<p class="fine">${esc(YT.cantMark)}</p></section>`;
    const res = ys.res, rule = GG.yongshen.ruleOf(res.ruleId);
    const subject = rule && rule.subject ? rule.subject : YT.subjectFallback;
    const lineAt = pos => (ys.nj && ys.nj.lines[pos - 1]) || null;
    const selfTarget = (rule && rule.target && rule.target.kind === 'shi') || (res.target && res.target.kind === 'shi');
    const desc = (pos, rel, g) => [POS_NAME[pos - 1], rel, g].filter(Boolean).join('・');
    const lead = s => `<span class="ys-lead">${esc(s)}</span>`;
    const shi = res.shi || {}, shiL = lineAt(shi.position);
    const out = [`<p class="ys-you">${lead(YT.you)}${esc(desc(shi.position, shi.relative, shiL ? gz(shiL) : shi.element))}</p>`];
    const cands = Array.isArray(res.candidates) ? res.candidates : [], picked = Array.isArray(res.picked) ? res.picked : [];
    if (res.found === 'none' || !picked.length) out.push(`<p class="ys-it">${lead(YT.itLabel(subject))}${esc(YT.where.none)}</p>`);
    picked.forEach(p => {
      const c = cands.find(x => x.position === p) || {};
      if (c.where === 'hidden' && !POS_NAME[p - 1]) return;
      const at = c.where === 'changed' ? YT.where.changed + '：' + desc(p, c.relative, gz(c))
        : c.where === 'hidden' ? YT.where.hidden(POS_NAME[p - 1]) + '：' + [c.relative, gz(c)].filter(Boolean).join('・')
          : desc(p, c.relative, gz(c));
      // 不寫生剋句：藏著的爻（只標位置、不判斷）；看的就是你自己（健康，世爻）
      const noRel = c.where === 'hidden' || selfTarget;
      const rel = noRel ? null : (Array.isArray(res.relations) ? res.relations : []).find(x => x.position === p && (!c.where || x.where === c.where));
      const rt = rel ? ysOwn(YT.relations, rel.type) : undefined;
      const sheng = rel && rel.type === 'yongShengShi' && Array.isArray(YT.shengRules) && YT.shengRules.indexOf(res.ruleId) >= 0;
      out.push(`<div class="ys-pair"><p class="ys-it">${lead(YT.itLabel(subject))}${esc(at)}</p>`
        + (typeof rt === 'string' ? `<p class="ys-rel">${esc(rt)}${sheng ? `<span class="ys-sheng">${esc(YT.shengNote)}</span>` : ''}</p>` : '') + '</div>');
    });
    // 一起看的爻：和標出的爻同一爻（例如姤卦官鬼就是應爻）不再列一次
    const sec = Array.isArray(res.secondary) ? res.secondary : [];
    sec.forEach(s => {
      if (picked.indexOf(s.position) >= 0) return;
      const l = lineAt(s.position);
      out.push(`<p class="ys-also">${lead(YT.alsoLabel)}${esc(s.role)}：${esc(desc(s.position, s.relative, l ? gz(l) : s.element))}</p>`);
    });
    // 規則說要一起看、本卦上卻沒有那一類：說一聲（resolve 找不到就不列，這裡用目前的規則比對快照）
    if (rule && Array.isArray(rule.secondary) && typeof YT.alsoAbsent === 'function') rule.secondary.forEach(t => {
      const hit = sec.some(s => (t.kind === 'ying' ? s.kind === 'ying' : s.kind === t.kind && s.relative === t.relative));
      if (!hit) out.push(`<p class="ys-also-none">${lead(YT.alsoLabel)}${esc(YT.alsoAbsent(t.label))}</p>`);
    });
    if (res.pickedBy === 'all' && picked.length > 1) out.push(`<p class="fine ys-multi">${esc(YT.multiNote)}</p>`);
    if (res.found === 'hidden') out.push(`<p class="fine ys-hidden">${esc(YT.hiddenNote)}</p>`);
    if (res.choice && res.choice.topic === 'health') out.push(`<p class="fine ys-health">${esc(YT.healthNote)}</p>`);
    out.push(`<p class="fine ys-half">${esc(YT.halfNote)}</p>`);
    return head + out.join('') + '</section>';
  }
  // 原文區「這次怎麼決定看哪一爻」：規則白話、引文、對校與學理狀態、其他說法；用到不現或兩現時附通則。
  // 對校狀態用資料檔的 statusLabel（不用共用 STATUS 的「已查證」）；每句引文標「對過刻本影像：某本」或「網路本，未對校」。
  function ysRuleItemHTML(rule) {
    const YT = GG.YONGSHEN.text, SL = YT.statusLabel || {};
    const qsrc = x => x.collated
      ? YT.quoteCollated + sourceTitle(x.collated) + (x.editionNote ? '；' + x.editionNote : '')
      : sourceTitle(x.sourceId) + '・' + YT.quoteWeb;
    return `<div class="ys-rule-item"><p class="ys-plain">${esc(rule.plain)}</p>
      ${(rule.quotes || []).map(x => `<blockquote class="quote"><p class="orig">${esc(x.text)}</p>
        <p class="fine ys-qsrc">出處：${esc([x.book, x.chapter, x.speaker].filter(Boolean).join('・'))}（${esc(qsrc(x))}）</p></blockquote>`).join('')}
      <p class="fine ys-status"><span class="tag ${rule.status === 'verified' ? '' : 'warn'} ys-col">${esc(ysOwn(SL, rule.status) || SL.pending || '')}</span><span class="tag ${rule.standing === 'consensus' ? '' : 'warn'} ys-standing">${esc(ysOwn(YT.standing, rule.standing) || rule.standing)}</span>${rule.standingNote ? ' ' + esc(rule.standingNote) : ''}</p>
      ${(rule.others || []).length ? `<p class="fine ys-others-h">${esc(YT.othersTitle)}</p>
        <ul class="ys-others">${rule.others.map(o => `<li>${esc(o.text)}（${esc(sourceTitle(o.sourceId))}）</li>`).join('')}</ul>` : ''}
      ${rule.note ? `<p class="fine">${esc(rule.note)}</p>` : ''}</div>`;
  }
  function ysRuleHTML(ys) {
    if (!ys || !ys.ent) return '';
    const Y = GG.YONGSHEN, YT = Y.text, res = ys.res;
    const id = res ? res.ruleId : GG.yongshen.ruleIdOf(ys.ent.choice);
    if (!id) return '';
    const rule = GG.yongshen.ruleOf(id);
    const t = res && res.target ? res.target : {};
    const parts = [rule ? ysRuleItemHTML(rule)
      : `<p class="fine ys-gone">${esc(YT.ruleGone)}</p><p class="fine">${esc([id, res && res.ruleSetVersion, t.kind, t.relative].filter(Boolean).join('・'))}</p>`];
    if (res && res.found !== 'primary') parts.push(ysRuleItemHTML(Y.general.absent));
    if (res && Array.isArray(res.candidates) && res.candidates.length > 1) parts.push(ysRuleItemHTML(Y.general.multi));
    const col = YT.collationNote ? `<p class="fine ys-collation">${esc(YT.collationNote)}<a href="${esc(YT.collationHref)}" target="_blank" rel="noopener">${esc(YT.collationPath)}</a></p>` : '';
    return `<section class="ys-rule" id="ys-rule" aria-labelledby="ys-rule-h"><h4 id="ys-rule-h">${esc(YT.ruleTitle)}</h4>${parts.join('')}${col}</section>`;
  }
  const ysTechHTML = ys => (ys && ys.res ? `<p id="ys-tech">${esc(GG.YONGSHEN.text.techLabel)} ${esc(ys.res.ruleSetVersion)}・${esc(ys.res.ruleId)}・${esc(ys.res.pickedBy || ys.res.found)}</p>` : '');
  const ysMarksOf = ys => (ys && ys.res && ys.res.found === 'primary' && Array.isArray(ys.res.picked) ? ys.res.picked : null);
  // 補標：就地展開選單，存一次就重繪判讀頁。
  function bindYsBackfill(r) {
    if (!by('ys-add')) return;
    const YT = GG.YONGSHEN.text;
    let read = null;
    by('ys-add').onclick = () => {
      by('ysb-box').hidden = false;
      by('ys-add').hidden = true;
      if (!read) {
        read = ysBind('ysb', {}, YT.addPick);
        // 補選了就清掉「請先選…」之類的提示
        by('ysb').addEventListener('change', () => { by('ysb-msg').textContent = ''; });
      }
      refocus(by('ysb-who'));
    };
    by('ysb-save').onclick = () => {
      const c = ysChoiceOf(read ? read() : null);
      if (!c) { by('ysb-msg').textContent = YT.addPick; return; }
      const nj = ysChartOf(r);
      let result = null;
      if (nj) {
        try { result = GG.yongshen.resolve(nj, c); } catch (e) { console.error(e); }
        // 有排盤卻算不出來就不存，免得留下一筆永遠標不出來的補標
        if (!result) { by('ysb-msg').textContent = YT.addErr.unresolved; return; }
      }
      const res = store.addYongshenBackfill(r.id, { at: new Date().toISOString(), choice: c, result });
      if (res.ok) {
        showReading(r.id);
        // 重繪後焦點會掉到 body：移到剛標出來的「你和這件事」
        refocus(by('ys-key'));
      } else by('ysb-msg').textContent = ysOwn(YT.addErr, res.error) || '沒有存下來：' + storeErrText(res.error) + '。';
    };
  }

  function showReading(id) {
    const r = store.get(id);
    if (!r) { showHistory(); return; }
    try {
      renderReading(r, null);
    } catch (e) {
      console.error(e);
      render(`<div class="notice warn">這筆紀錄的格式無法辨識，可能來自較新或較舊的版本。</div>
        <div class="actions"><button type="button" id="hist">回到紀錄</button></div>`);
      by('hist').onclick = showHistory;
    }
  }
  function renderReading(r, saveError, seatError) {
    const m = GG.methods.methodOf(r);
    if (m === 'meihua') renderMeihua(r, saveError, seatError);
    else if (m === 'jiaobei') renderJiaobei(r, saveError, seatError);
    else if (m === 'qian') renderQian(r, saveError, seatError);
    else renderLiuyao(r, saveError, seatError);
  }
  // 判讀頁上的席資訊：屬於哪一席的第幾種，底部主按鈕帶到下一種方法或合參總結。
  function seatOf(r) {
    if (!r.sessionId || !sessions) return null;
    const s = sessions.get(r.sessionId);
    const k = s && Array.isArray(s.readingIds) ? s.readingIds.indexOf(r.id) : -1;
    return k < 0 ? null : { s, k, next: GG.session.next(s) };
  }
  function seatStrip(r, seatError) {
    const x = seatOf(r);
    const warn = seatError ? `<div class="notice warn">${esc(seatError)}</div>` : '';
    if (!x) return { html: warn, bar: '' };
    const nm = x.next ? GG.methods.get(x.next.id).name : '';
    return {
      html: warn + `<p class="seat">多法合參・這一席的第 ${x.k + 1}／${x.s.plannedMethods.length} 種 <button type="button" class="link" id="seat-sum">看這一席</button></p>`,
      bar: `<button type="button" class="btn btn-primary" id="seat-next">${x.next ? '下一種：' + esc(nm) : '看合參總結'}</button>`
    };
  }
  function bindSeat(r) {
    const x = seatOf(r);
    if (!x) return;
    by('seat-sum').onclick = () => showSession(x.s.id);
    by('seat-next').onclick = () => (x.next ? showTurn(x.s.id) : showSession(x.s.id));
  }
  const saveErrorHTML = e => (e ? `<div class="notice warn">${iconHTML('cloudSun', 'ic-note')}這次沒有存下來（${esc(e)}）。<button type="button" class="link" id="copy">複製這筆紀錄</button></div>` : '');
  const riskHTML = r => (GG.risk.flags(r.question).length || (r.riskFlags && r.riskFlags.length) ? `<div class="notice warn">${esc(GG.CONFIG.riskNotice)}</div>` : '');
  // 判讀頁兩區（2026-12-02 使用者定案）：上面「白話解讀」放重點與 AI；下面「警語與原文」放提醒、經文或籤詩原文與出處，
  // 排盤、規則、資料版本等再收進「技術細節」。區名與說明取 GG.ZONE_TEXT。
  const zonePlain = html => `<section class="zone zone-plain" id="zone-plain" aria-labelledby="zp-h"><h3 class="zone-h" id="zp-h">${esc(GG.ZONE_TEXT.plain)}</h3>${html}</section>`;
  const zoneOrig = (html, tech) => `<section class="zone zone-orig" id="zone-orig" aria-labelledby="zo-h"><h3 class="zone-h" id="zo-h">${esc(GG.ZONE_TEXT.orig)}</h3>
    <p class="fine zone-hint">${esc(GG.ZONE_TEXT.origHint)}</p>${html}
    ${tech ? `<details class="more zone-tech" id="zone-tech"><summary>${esc(GG.ZONE_TEXT.tech)}</summary>${tech}</details>` : ''}</section>`;
  // 分享圖卡（2026-12-02）：按鈕放在判讀頁動作列，預覽面板開在 #share-box（見 ui-share.js）。
  const ACTIONS_HTML = `<div class="actions"><button type="button" id="share">${esc(GG.SHARE_TEXT.button)}</button><button type="button" id="new">再問一件事</button><button type="button" id="hist">看紀錄</button></div><div id="share-box"></div>`;
  const fig = (values, cap) => `<figure class="hexfig">${UI.stackHTML(values)}<figcaption>${cap}</figcaption></figure>`;
  // 蓍草紀錄每爻三變後剩下的策數（由初爻起），例：「44・40・36 → 9」。
  const yarrowTrail = y => (Array.isArray(y) ? y : []).map(l => (l.changes || []).map(c => c.after).join('・') + ' → ' + l.value).join(' / ');

  function renderLiuyao(r, saveError, seatError) {
    const st = seatStrip(r, seatError);
    const a = GG.reading.anchor(r);
    const P = GG.hex.byNumber(r.primaryHex), C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
    const meta = GG.rules.ZHUXI_V1_META.find(m => m.id === r.ruleTrace.ruleId);
    const changedValues = r.lines.map(v => (v === 6 ? 7 : v === 9 ? 8 : v));
    const yarrow = r.castTool === 'yarrow';
    const Zt = GG.ZONE_TEXT;
    const ys = ysViewOf(r, saveError);
    render(`${backLink()}<p class="q-eyebrow">卜易 · 卦象</p>
      ${st.html}${saveErrorHTML(saveError)}
      <div class="buyi-q">你問：${esc(r.question)}</div>
      ${zonePlain(`<section class="anchor ly-key"><h2>${esc(P.fullName)}${C ? ' 之 ' + esc(C.fullName) : ''}</h2>
          <dl class="ty">
            <div><dt>${esc(Zt.now)}</dt><dd>${esc(P.fullName)}</dd></div>
            <div><dt>${esc(Zt.toward)}</dt><dd>${C ? esc(C.fullName) : esc(Zt.noChange)}</dd></div>
          </dl>
          ${a.literal ? `<p class="lit anchor-lit" id="ly-key-lit"><span class="lit-label">${esc(Zt.keyLiteral)}</span>${esc(a.literal)}</p>` : ''}
        </section>
        ${ys.key}
        ${GG.diagramUI.html(GG.share.diagramOf(r))}
        ${ys.ai && GG.CONFIG.aiSendYongshen !== true ? `<p class="fine" id="ys-ai-note">${esc(GG.YONGSHEN.text.aiNotYet)}</p>` : ''}
        <section class="ai" id="ai" aria-labelledby="ai-h"></section>
        ${talkSlot(recordTalk(r))}`)}
      ${zoneOrig(`${riskHTML(r)}
        <p class="frame-note">${esc(GG.CONFIG.frameNote)}</p>
        <div class="anchor"><p class="lit-label">${esc(a.title)}</p><p class="orig">${esc(a.original)}</p></div>
        ${r.ruleTrace.readings.map(readingBlock).join('')}
        <p class="fine">白話為練息場自譯草稿，僅供參考。</p>
        ${ys.rule}`,
      `${timesHTML(r)}
        <div class="pair">${fig(r.lines, '本卦・' + esc(P.name))}${C ? `<span class="arrow" aria-hidden="true">→</span>${fig(changedValues, '之卦・' + esc(C.name))}` : ''}</div>
        <p class="rule">${esc(meta.text)}${meta.status === 'verified' ? '' : `<span class="tag warn">規則${esc(STATUS[meta.status])}</span>`}</p>
        ${najiaHTML(r, saveError, ys.marks)}
        ${ys.tech}
        <p>本卦 ${esc(P.fullName)}（第 ${P.number} 卦）${C ? `・之卦 ${esc(C.fullName)}（第 ${C.number} 卦）` : ''}・動爻 ${r.movingLines.length ? esc(r.movingLines.join('、')) : '無'}</p>
        ${yarrow ? `<p>蓍草三變剩下的策數（由初爻起）：${esc(yarrowTrail(r.yarrow))}</p><p class="fine">${esc(GG.CAST_ODDS_NOTE)}</p>`
          : Array.isArray(r.coins) ? `<p>錢面（由初爻起）：${r.coins.map(c => c.map(x => (x === 3 ? '正' : '反')).join('')).join(' / ')}</p>` : ''}
        <p>規則集 ${esc(r.ruleSetVersion)}・${esc(r.ruleTrace.ruleId)}・${esc(STATUS[meta.status])}</p>
        <p>經文原文：本卦 ${esc(originalStatus(P))}${C ? `・之卦 ${esc(originalStatus(C))}` : ''}・白話：${esc(STATUS[P.provenance.literal.status])}・資料版本 ${esc(r.dataVersion)}</p>`)}
      ${saveError ? watchHTML(r) : reviewHTML(r)}
      ${saveError ? '' : followupHTML(r)}
      ${ACTIONS_HTML}`, st.bar, r.id);
    if (by('nj-fill')) by('nj-fill').onclick = () => {
      const msg = by('nj-msg');
      const out = najiaBackfillFor(r);
      if (!out.najia) { msg.textContent = '這次沒有排出來：' + najiaErrText(out.najiaError) + '。'; return; }
      const res = store.addNajiaBackfill(r.id, { at: new Date().toISOString(), najia: out.najia });
      if (res.ok) showReading(r.id);
      else msg.textContent = '沒有存下來：' + storeErrText(res.error) + '。';
    };
    bindYsBackfill(r);
    // 2b-2：這一卦有標出結果、而且會送出這份標示時，逐則標示哪一則 AI 解讀沒有參考
    aiSection(r, by('ai'), { plain: GG.ZONE_TEXT.liuyaoAi, ysMarked: !!ys.ai && GG.CONFIG.aiSendYongshen === true });
    talkSection(recordTalk(r), by('talk'));
    bindRecord(r);
  }

  // 梅花易數判讀頁（meihua-v1）：本卦、互卦、變卦，體用五行與原典引文，卦辭與動爻爻辭。不做應期、不做吉凶斷語。
  const binValues = bin => bin.split('').map(b => (b === '1' ? 7 : 8));
  const POS_SIDE = { upper: '上卦', lower: '下卦' };
  // 體用關係的五行寫法，例：用卦火克體卦金。
  const REL_VERB = {
    'yong-sheng-ti': c => `用卦${c.yongElement}生體卦${c.tiElement}`,
    'ti-ke-yong': c => `體卦${c.tiElement}克用卦${c.yongElement}`,
    'bi-he': c => `體用同屬${c.tiElement}`,
    'ti-sheng-yong': c => `體卦${c.tiElement}生用卦${c.yongElement}`,
    'yong-ke-ti': c => `用卦${c.yongElement}克體卦${c.tiElement}`
  };
  const statusTag = st => `<span class="tag ${st === 'verified' ? '' : 'warn'}">${esc(STATUS[st] || STATUS.pending)}</span>`;
  const sourceTitle = id => (GG.SOURCES.find(x => x.id === id) || {}).title || id;
  // 起卦算式：照 ruleTrace 的輸入輸出寫出，整除時註明取 8 或 6。
  function meihuaCalcHTML(c) {
    const stepOf = id => (c.ruleTrace || []).find(x => x.ruleId === id) || {};
    const div = (sum, d, got) => `${sum} ÷ ${d}，${sum % d === 0 ? '整除，取 ' + d : '餘 ' + got}`;
    const i = c.inputs || {};
    const rows = [];
    if (c.method === 'time') {
      const bn = stepOf('branch-number').output || {}, tc = stepOf('time-cast').output || {};
      rows.push(`農曆：${i.yearBranch}年 ${i.leap ? '閏' : ''}${i.lunarMonth} 月 ${i.lunarDay} 日 ${i.hourBranch}時（年支數 ${bn.year}、時支數 ${bn.hour}）`);
      rows.push(`上卦：年支數＋月＋日＝${tc.upperSum}，${div(tc.upperSum, 8, tc.upperNum)} → ${c.upper}`);
      rows.push(`下卦：再加時支數＝${tc.lowerSum}，${div(tc.lowerSum, 8, tc.lowerNum)} → ${c.lower}`);
      rows.push(`動爻：${div(tc.lowerSum, 6, c.moving)} → ${POS_NAME[c.moving - 1]}`);
    } else {
      const ns = stepOf('numbers-cast'), nc = ns.output || {}, ni = ns.inputs || {};
      rows.push(`上卦：第一個數 ${div(i.a, 8, nc.upperNum)} → ${c.upper}`);
      rows.push(`下卦：第二個數 ${div(i.b, 8, nc.lowerNum)} → ${c.lower}`);
      rows.push(`動爻：兩數相加再加時支數（${i.hourBranch}時 ${ni.hourNum}）＝${nc.sum}，${div(nc.sum, 6, c.moving)} → ${POS_NAME[c.moving - 1]}`);
    }
    return `<ul class="mh-calc">${rows.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  }
  function meihuaRulesHTML(c) {
    const seen = [];
    (c.ruleTrace || []).forEach(x => { if (seen.indexOf(x.ruleId) < 0) seen.push(x.ruleId); });
    return `<ul class="mh-rules">${seen.map(id => {
      const rule = GG.MEIHUA.rules.find(x => x.id === id);
      return rule ? `<li>${esc(rule.text)}${statusTag(rule.status)}</li>` : '';
    }).join('')}</ul>`;
  }
  function renderMeihua(r, saveError, seatError) {
    const st = seatStrip(r, seatError);
    const c = r.meihua;
    const P = GG.hex.byNumber(c.primaryHex), M = GG.hex.byNumber(c.mutualHex), C = GG.hex.byNumber(c.changedHex);
    const rel = GG.MEIHUA.relations.find(x => x.id === c.relation);
    const verb = REL_VERB[c.relation];
    const q = rel && rel.quote;
    const N = GG.MEIHUA_NOTES;
    render(`${backLink()}<p class="q-eyebrow">梅花易數 · 卦象</p>
      ${st.html}${saveErrorHTML(saveError)}
      <div class="buyi-q">你問：${esc(r.question)}</div>
      ${zonePlain(`<section class="anchor mh-key"><h2>${esc(P.fullName)} 之 ${esc(C.fullName)}</h2>
          <dl class="ty">
            <div><dt>${esc(N.plain.now)}</dt><dd>${esc(P.fullName)}</dd></div>
            <div><dt>${esc(N.plain.toward)}</dt><dd>${esc(C.fullName)}</dd></div>
          </dl>
          ${N.plain.relations[c.relation] ? `<p class="mh-rel" id="mh-rel">${esc(N.plain.relations[c.relation])}</p>` : ''}
        </section>
        ${GG.diagramUI.html(GG.share.diagramOf(r))}
        <section class="ai" id="ai" aria-labelledby="ai-h"></section>
        ${talkSlot(recordTalk(r))}`)}
      ${zoneOrig(`${riskHTML(r)}
        <p class="frame-note">${esc(N.frame)}</p>
        <div class="anchor mh-quote">
          <p class="fine">${esc(N.relation)}</p>
          ${q && q.original ? `<blockquote class="quote"><p class="orig">${esc(q.original)}</p>
            <p class="fine">出處：${esc(sourceTitle(q.sourceId))}・${esc(q.location || '')}${statusTag(rel.status)}</p></blockquote>`
            : '<p class="fine">原典引文：未取得。</p>'}
        </div>
        ${readingBlock({ hex: c.primaryHex, kind: 'line', position: c.moving, role: '動爻' })}
        ${readingBlock({ hex: c.primaryHex, kind: 'judgment' })}
        <p class="fine">白話為練息場自譯草稿，僅供參考。</p>`,
      `${timesHTML(r)}
        <div class="trio">${fig(c.lines, '本卦・' + esc(P.name))}${fig(binValues(M.binary), '互卦・' + esc(M.name))}${fig(binValues(C.binary), '變卦・' + esc(C.name))}</div>
        <p class="fine">互卦 ${esc(M.fullName)}・動爻在${esc(POS_NAME[c.moving - 1])}</p>
        <dl class="ty">
          <div><dt>體卦</dt><dd>${esc(c.ti)}・${esc(c.tiElement)}（${esc(POS_SIDE[c.tiPosition])}）</dd></div>
          <div><dt>用卦</dt><dd>${esc(c.yong)}・${esc(c.yongElement)}（${esc(POS_SIDE[c.yongPosition])}，動爻所在）</dd></div>
          <div><dt>體用</dt><dd><b>${esc(rel ? rel.name : c.relation)}</b>${verb ? '：' + esc(verb(c)) : ''}</dd></div>
        </dl>
        ${meihuaCalcHTML(c)}
        <p>本卦 ${esc(P.fullName)}（第 ${P.number} 卦）・互卦 ${esc(M.fullName)}（第 ${M.number} 卦）・變卦 ${esc(C.fullName)}（第 ${C.number} 卦）</p>
        ${meihuaRulesHTML(c)}
        <p>規則集 ${esc(c.ruleSetVersion)}${statusTag('pending')}・表 ${esc(GG.MEIHUA.version)}</p>
        <p>經文原文：本卦 ${esc(originalStatus(P))}・白話：${esc(STATUS[P.provenance.literal.status])}</p>
        <p class="fine">${esc(N.scope)}</p>`)}
      ${saveError ? watchHTML(r) : reviewHTML(r)}
      ${saveError ? '' : followupHTML(r)}
      ${ACTIONS_HTML}`, st.bar, r.id);
    aiSection(r, by('ai'), {
      canAsk: GG.CONFIG.aiMeihua === true, ask: () => GG.ai.interpretMeihua(r),
      consent: GG.CONFIG.aiMeihuaConsent, title: N.ai.title, first: N.ai.button, redo: N.ai.redo, plain: N.ai.plain
    });
    talkSection(recordTalk(r), by('talk'));
    bindRecord(r);
  }

  // 擲筊結果頁：名稱、筊面、傳統意義、機率說明。一問一筊，不提供重擲，也沒有 AI 解讀。
  function renderJiaobei(r, saveError, seatError) {
    const st = seatStrip(r, seatError);
    const JT = GG.JIAOBEI_TEXT;
    const x = GG.jiaobei.info(r.jiaobei.result);
    const pieces = Array.isArray(r.jiaobei.pieces) ? QUI.piecesHTML(r.jiaobei.pieces) : '';
    render(`${backLink()}<p class="q-eyebrow">${esc(GG.methods.get('jiaobei').name)} · ${esc(JT.resultEyebrow)}</p>
      ${st.html}${saveErrorHTML(saveError)}
      <div class="buyi-q">你問：${esc(r.question)}</div>
      ${zonePlain(`<section class="anchor jb-result" id="jb-result">${pieces}
        <h2>${iconHTML(x.icon, 'ic-jb')}${esc(x.name)}</h2><p class="fine">${esc(x.faces)}</p><p class="orig">${esc(x.meaning)}</p></section>`)}
      ${zoneOrig(`${riskHTML(r)}
        <p class="frame-note">${esc(JT.frame)}</p>
        <p class="fine">${esc(JT.noRetoss)}</p>
        <p class="fine">${esc(GG.JIAOBEI.oddsNote)}</p>`, timesHTML(r))}
      ${saveError ? watchHTML(r) : reviewHTML(r)}
      ${saveError ? '' : followupHTML(r)}
      ${ACTIONS_HTML}`, st.bar);
    bindRecord(r);
  }

  // 席內實體籤補錄的求籤時間早於開席：照實提示（不擋）。開席時間取到分鐘，與 datetime-local 的精度一致，同一分鐘不算早。
  function qianBeforeSession(r, s) {
    if (GG.methods.methodOf(r) !== 'qian' || !r.sessionId) return false;
    const x = s || (sessions && sessions.get(r.sessionId));
    const c = x && Date.parse(x.createdAt), t = Date.parse(r.castAt);
    return isFinite(c) && isFinite(t) && t < Math.floor(c / 60000) * 60000;
  }
  // 異文：揭曉後讀資料檔「目前」的 variants 逐條列出（紀錄裡的快照不變）；來源名稱取 GG.SOURCES，查不到就用 id。
  function variantsHTML(slip) {
    if (slip.textSource !== 'canonical') return '';
    let data = null;
    try { data = GG.qian.find(slip.tradition, slip.version, slip.slipId); } catch (e) { console.error(e); }
    const vs = data && Array.isArray(data.variants) ? data.variants : [];
    if (!vs.length) return '';
    const QT = GG.QIAN_TEXT;
    const srcName = id => { const x = (GG.SOURCES || []).find(s => s.id === id); return x ? x.title : id; };
    const item = v => v.field === 'wuxingNote' ? QT.variantWuxing(srcName(v.sourceId), v.text)
      : Number.isInteger(v.line) ? QT.variantLine(v.line, srcName(v.sourceId), v.text) : '';
    const lis = vs.map(item).filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('');
    return lis ? `<div class="qian-variants" id="qian-variants"><h3>${esc(QT.labels.variants)}</h3><ul>${lis}</ul></div>` : '';
  }
  // 籤詩頁（線上揭曉與實體籤共用）：資料檔快照照錄詩四句、干支、五行方位、典故人物標題與對校狀態；
  // 使用者自貼的原文標「未確認」，一律 escape。AI 解籤只在 aiQian 與 aiNewMethods 都開啟時出現按鈕。
  // 各來源等第（關帝一百籤）：「台灣好廟網：上吉；流年知否：上上」，來源簡稱取 QIAN_TEXT.gradeSource，沒列的用 GG.SOURCES 標題。
  const gradeItems = grades => (Array.isArray(grades) ? grades : []).map(g => GG.QIAN_TEXT.gradeItem(GG.QIAN_TEXT.gradeSource[g.sourceId] || sourceTitle(g.sourceId), g.text));
  // 畫面上一個來源一個 span（分隔號「；」留在前一則尾端），手機寬度時各占一行（.qg-item）；整段文字與用 gradeSep 相連的字串相同。
  const gradesHTML = items => items.map((t, i) => `<span class="qg-item">${esc(t + (i < items.length - 1 ? GG.QIAN_TEXT.gradeSep : ''))}</span>`).join('');
  // 籤紙所印（slip.paper）：使用者照籤紙抄的吉凶與事項判語，標「籤紙所印」，一律 escape。
  function paperHTML(slip) {
    const p = slip.paper, QT = GG.QIAN_TEXT;
    if (!p || typeof p !== 'object') return '';
    const ms = Array.isArray(p.matters) ? p.matters : [];
    if (!p.grade && !ms.length) return '';
    return `<section class="qian-paper" id="qian-paper"><h3><span class="tag">${esc(QT.paperTag)}</span></h3>
      <dl class="ty">
        ${p.grade ? `<div><dt>${esc(QT.paperGradeLabel)}</dt><dd id="qian-paper-grade">${esc(p.grade)}</dd></div>` : ''}
        ${ms.length ? `<div><dt>${esc(QT.paperMattersLabel)}</dt><dd><ul id="qian-paper-matters">${ms.map(x => `<li>${esc(x)}</li>`).join('')}</ul></dd></div>` : ''}
      </dl>
      <p class="fine">${esc(QT.paperNote)}</p></section>`;
  }
  function renderQian(r, saveError, seatError) {
    const st = seatStrip(r, seatError);
    const QT = GG.QIAN_TEXT, L = QT.labels, slip = r.slip, trad = slip.tradition;
    const online = r.castMethod === 'crypto';
    const draws = online && Array.isArray(slip.draws) ? slip.draws : [];
    // 標題：本工具收錄的籤系寫籤系名稱與籤號（判讀頁與摘要同一套：括號放干支或宮位）；其他籤系用其他籤系的名稱。
    const tname = tradName(trad);
    const title = tname && slip.slipId != null ? QT.slipTitle(tname, slip.slipId, null)
      : qianMethodName(r) + (slip.slipId != null ? ' ' + QT.slipNo(slip.slipId) : '');
    let body, origBody = '', more = '';
    if (slip.textSource === 'user') {
      const sm = GG.methods.summary(r);
      body = `<section class="anchor qian-user"><h2>${esc(title)}<span class="tag warn">${esc(QT.unconfirmed)}</span></h2>
        ${slip.temple ? `<p class="fine">${esc(QT.templeShown)}${esc(slip.temple)}</p>` : ''}</section>`;
      origBody = `<div class="anchor qian-orig"><p class="lit-label">${esc(QT.userTitle)}</p>
        <p class="orig qian-usertext">${esc(sm.anchor.original)}</p>
        <p class="fine">${esc(QT.userNote)}</p></div>`;
    } else {
      const s = slip.textSnapshot || {};
      const al = Array.isArray(s.allusions) ? s.allusions : [];
      // 快照欄位依籤系：六十甲子籤有干支與五行方位；關帝一百籤有宮位、籤題與各來源等第。
      const guandi = s.palace != null;
      const mark = s.ganzhi || s.palace;
      const grades = guandi ? gradeItems(s.grades) : [];
      // 重點：籤號、籤題（關帝）、吉凶在白話區；詩在原文區；干支宮位、出處、對校、異文、典故收進「技術細節」。
      // 籤紙有寫吉凶時以籤紙為準，不再另列網路來源的等第。
      const paperGrade = slip.paper && slip.paper.grade;
      const keyGrades = paperGrade ? [] : [...new Set((Array.isArray(s.grades) ? s.grades : []).map(g => g && g.text).filter(Boolean))];
      body = `<section class="anchor qian-slip"><h2>${esc(title)}</h2>
        ${guandi && s.title ? `<p class="qian-sub">${esc(s.title)}</p>` : ''}
        ${keyGrades.length ? `<p class="qian-key" id="qian-key">${esc(QT.plain.gradeKey(keyGrades))}</p>` : ''}
      </section>`;
      origBody = `<div class="anchor qian-orig"><p class="lit-label">${esc(GG.ZONE_TEXT.poem)}</p>
        <div class="qian-poem" id="qian-poem">${QUI.poemHTML(s.lines)}</div></div>`;
      more = `${mark ? `<p class="fine">${esc(title)}（${esc(mark)}）</p>` : ''}
        <dl class="ty">
          ${guandi ? `<div><dt>${esc(L.palace)}</dt><dd id="qian-palace">${esc(s.palace)}</dd></div>
          <div><dt>${esc(L.title)}</dt><dd id="qian-title">${esc(s.title)}</dd></div>
          ${grades.length ? `<div><dt>${esc(L.grades)}</dt><dd id="qian-grades">${gradesHTML(grades)}</dd></div>` : ''}`
          : `<div><dt>${esc(L.wuxing)}</dt><dd>${esc(s.wuxingNote)}</dd></div>`}
          <div><dt>${esc(L.status)}</dt><dd>${esc(QT.of(trad, 'status')[s.status] || s.status)}</dd></div>
          ${draws.length ? `<div><dt>${esc(L.draws)}</dt><dd>${esc(QT.drawCount(draws.length))}</dd></div>` : ''}
        </dl>
        ${grades.length ? `<p class="fine">${esc(QT.gradesNote)}</p>` : ''}
        ${variantsHTML(slip)}
        ${al.length ? `<div class="qian-allusions"><h3>${esc(L.allusions)}</h3>
          ${al.some(a => a.status === 'pending') ? `<p class="fine" id="qian-allusions-note">${esc(QT.allusionsNote)}</p>` : ''}<ul>${al.map(a =>
          `<li>${esc(a.title)}${a.status === 'disputed' || a.status === 'pending' ? `<span class="tag warn">${esc(STATUS[a.status])}</span>` : ''}</li>`).join('')}</ul></div>` : ''}`;
    }
    const drawList = draws.map((p, i) => drawItem(trad, p, i)).join('');
    // 席內中途離開過：席記下的抽籤次數多於這筆紀錄的 draws，另起一行寫整席總數（原本那行不改）。
    const seatS = r.sessionId && sessions ? sessions.get(r.sessionId) : null;
    const seatDraws = seatS ? startsOf(seatS, 'qian') : 0;
    const seatTotal = seatDraws > draws.length ? `<p class="fine" id="qn-seat-total">${esc(QT.seatDrawTotal(seatDraws, seatDraws - draws.length))}</p>` : '';
    render(`${backLink()}${iconHTML('qianSlip', 'ic-head')}<p class="q-eyebrow">${esc(qianMethodName(r))} · ${esc(QT.slipEyebrow)}</p>
      ${st.html}${saveErrorHTML(saveError)}
      <div class="buyi-q">你問：${esc(r.question)}</div>
      ${qianBeforeSession(r) ? `<div class="notice warn">${esc(QT.beforeSession)}</div>` : ''}
      ${zonePlain(`${body}
        ${paperHTML(slip)}
        ${seatTotal}
        <section class="ai" id="ai" aria-labelledby="ai-h"></section>
        ${talkSlot(recordTalk(r))}`)}
      ${zoneOrig(`${riskHTML(r)}
        <p class="frame-note">${esc(slip.textSource === 'user' ? QT.userFrame : QT.of(trad, 'frame'))}</p>
        ${origBody}
        ${trad === null ? '' : `<p class="fine">${esc(QT.of(trad, 'versionNote'))}</p>`}`,
      `${more}
        ${online ? `<p class="fine">${esc(QT.confirmNote)}</p><p class="fine">${esc(QT.skipAskNote)}</p>` : ''}
        ${timesHTML(r)}`)}
      ${saveError ? watchHTML(r) : reviewHTML(r)}
      ${drawList ? `<details class="more"><summary>${esc(QT.drawsTitle)}</summary><ol class="qn-past">${drawList}</ol></details>` : ''}
      ${saveError ? '' : followupHTML(r)}
      ${ACTIONS_HTML}`, st.bar, r.id);
    aiSection(r, by('ai'), {
      canAsk: GG.CONFIG.aiQian === true && GG.CONFIG.aiNewMethods === true,
      ask: () => GG.ai.interpretQian(r),
      consent: GG.CONFIG.aiQianConsent, title: QT.aiTitle, first: QT.aiButton, redo: QT.aiRedo, plain: QT.plain
    });
    talkSection(recordTalk(r), by('talk'));
    bindRecord(r);
  }

  // 判讀頁共用的按鈕：返回、複製、再問、看紀錄、追記、回顧、刪除。追記與回顧只追加，不改原判讀。
  function bindRecord(r) {
    by('back').onclick = showHome;
    bindSeat(r);
    if (by('copy')) by('copy').onclick = () => copyText(JSON.stringify(r, null, 2), by('copy'));
    by('new').onclick = () => showAsk();
    by('hist').onclick = showHistory;
    // 分享圖卡取最新存檔（含剛存下的 AI 解讀）；沒存下來就用畫面上這筆。
    if (by('share')) by('share').onclick = () => GG.shareUI.open(by('share-box'),
      show => GG.share.cardData((store.get(r.id) || r), { showQuestion: show }), GG.share.fileName(r.castAt));
    if (by('addfu')) by('addfu').onclick = () => {
      const res = store.addFollowup(r.id, by('fu').value);
      if (res.ok) showReading(r.id);
      else if (res.error === 'not found') alert('找不到這筆紀錄');
      else if (res.error !== 'empty') alert('沒有存下來：' + res.error);
    };
    if (by('addrv')) by('addrv').onclick = () => {
      const pick = $app.querySelector('input[name="rv"]:checked');
      if (!pick) { by('rvmsg').textContent = '請先選一個結果。'; refocus($app.querySelector('input[name="rv"]')); return; }
      const res = store.addReview(r.id, { at: new Date().toISOString(), outcome: pick.value, note: by('rvn').value });
      if (res.ok) showReading(r.id);
      else by('rvmsg').textContent = res.error === 'not found' ? '找不到這筆紀錄。' : '沒有存下來：' + res.error;
    };
    if (by('del')) by('del').onclick = () => {
      const inSeat = !!seatOf(r) && GG.HESHEN_TEXT;
      if (confirm(inSeat ? GG.HESHEN_TEXT.deleteReadingInSession : '確定刪除這筆紀錄？刪除後無法復原。')) {
        const res = store.remove(r.id);
        if (res.ok) showHistory(); else alert('沒有刪除成功：' + res.error);
      }
    };
  }

  // AI 解讀區：不自動送出；只在按下按鈕時呼叫。模型輸出一律用 textContent，不進 innerHTML。
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function aiTextNodes(text) {
    const out = [];
    String(text).replace(/\r\n?/g, '\n').split(/\n\s*\n/).forEach(par => {
      const t = par.trim();
      if (!t) return;
      const lines = t.split('\n');
      // 單獨一行的【…】當小標，其餘照段落（段內換行保留）。
      if (/^【[^】]{1,24}】$/.test(lines[0].trim())) {
        out.push(el('p', 'ai-h', lines[0].trim()));
        const rest = lines.slice(1).join('\n').trim();
        if (rest) out.push(el('p', 'ai-p', rest));
      } else out.push(el('p', 'ai-p', t));
    });
    return out;
  }
  // 白話版（AI 解籤、梅花、六爻與合參）：依【小標】分段，小標換成 plain.aiHeads 的白話名稱；plain.aiOpen 的段落直接顯示，
  // 其餘依原順序收進 plain.aiMore（例如「看完整解籤」）。讀不到任何認得的小標時，照 aiTextNodes 全部顯示。文字一律走 textContent。
  function aiPlainNodes(text, plain) {
    const secs = [];
    let cur = null;
    aiTextNodes(text).forEach(n => {
      if (n.className === 'ai-h') { cur = { key: n.textContent.replace(/^【|】$/g, ''), nodes: [n] }; secs.push(cur); }
      else if (cur) cur.nodes.push(n);
      else secs.push({ key: '', nodes: [n] });
    });
    const known = secs.filter(s => Object.prototype.hasOwnProperty.call(plain.aiHeads, s.key));
    if (!known.length) return aiTextNodes(text);
    known.forEach(s => { s.nodes[0].textContent = plain.aiHeads[s.key]; });
    const open = secs.filter(s => !s.key || plain.aiOpen.indexOf(s.key) >= 0);
    const rest = secs.filter(s => open.indexOf(s) < 0);
    const out = [];
    open.forEach(s => s.nodes.forEach(n => out.push(n)));
    if (rest.length) {
      const d = el('details', 'more ai-more');
      d.appendChild(el('summary', null, plain.aiMore));
      rest.forEach(s => s.nodes.forEach(n => d.appendChild(n)));
      out.push(d);
    }
    return out;
  }
  const CHART_DROPPED = '這次 AI 沒有讀到六爻排盤（資料未通過檢查）';
  // opts 讓籤詩頁沿用同一區（結果一樣以 addAiReading 追加在紀錄上）：canAsk 為 false 時不出現按鈕、沒有舊結果就整區拿掉。
  // ysMarked（只有六爻判讀頁會傳）：為 true 時，沒有 yongshen 記號的那一則底下加一句 GG.YONGSHEN.text.aiNotUsed。
  function aiSection(r, box, opts) {
    if (!box) return;
    const o = Object.assign({ canAsk: true, ask: () => GG.ai.interpret(r), consent: GG.CONFIG.aiConsent, title: 'AI 解讀', first: '請 AI 解讀這一卦', redo: '再解讀一次' }, opts);
    const items = (Array.isArray(r.aiReadings) ? r.aiReadings : [])
      .filter(x => x && typeof x.text === 'string' && x.text.trim())
      .map(x => ({ at: x.at, model: x.model, text: x.text, yongshen: x.yongshen === true }));
    if (!o.canAsk && !items.length) { box.remove(); return; }
    let state = 'idle', error = '', errorChartDropped = false;
    const v = view;
    function draw() {
      box.textContent = '';
      box.appendChild(el('h3', null, o.title)).id = 'ai-h';
      items.slice().reverse().forEach(x => {
        const item = el('article', 'ai-item');
        const meta = el('p', 'when', (x.at ? fmt(x.at) : '') + (x.model ? '・' + x.model : ''));
        item.appendChild(meta);
        item.appendChild(el('p', 'ai-label', GG.CONFIG.aiLabel));
        if (o.plain) aiPlainNodes(x.text, o.plain).forEach(n => item.appendChild(n));
        else aiTextNodes(x.text).forEach(n => item.appendChild(n));
        const notUsed = GG.YONGSHEN && GG.YONGSHEN.text && GG.YONGSHEN.text.aiNotUsed;
        if (o.ysMarked === true && x.yongshen !== true && notUsed) item.appendChild(el('p', 'fine ai-ys-note', notUsed));
        if (x.chartDropped) item.appendChild(el('p', 'fine', CHART_DROPPED));
        if (x.unsaved) item.appendChild(el('p', 'notice warn', '這則解讀沒有存進紀錄（' + x.unsaved + '）。離開這一頁就會消失，需要的話請先自行複製。'));
        box.appendChild(item);
      });
      if (!o.canAsk) return;
      if (state === 'error') {
        box.appendChild(withIcon(el('div', 'notice warn', '這次沒有取得 AI 解讀：' + error), 'cloudSun', 'ic-note'));
        if (errorChartDropped) box.appendChild(el('p', 'fine', CHART_DROPPED));
      }
      box.appendChild(el('p', 'fine', o.consent));
      const actions = el('div', 'actions');
      const label = state === 'loading' ? '解讀中…' : state === 'error' ? '重試' : items.length ? o.redo : o.first;
      const b = withIcon(el('button', 'primary', label), 'aiCompanion', 'ic-btn');
      b.type = 'button'; b.id = 'ai-go';
      if (state === 'loading') { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
      b.onclick = ask;
      actions.appendChild(b);
      box.appendChild(actions);
      const live = el('p', 'sr-only', state === 'loading' ? '解讀中' : state === 'error' ? '這次沒有取得 AI 解讀' : '');
      live.setAttribute('role', 'status');
      box.appendChild(live);
    }
    async function ask() {
      if (state === 'loading') return;
      state = 'loading'; draw();
      const res = await o.ask();
      if (res.ok) {
        const entry = { at: new Date().toISOString(), model: res.model, text: res.text };
        if (res.yongshen === true) entry.yongshen = true; // 先設好，才會存進紀錄
        const saved = store.addAiReading(r.id, entry);
        if (!saved.ok) entry.unsaved = saved.error === 'not found' ? '這筆紀錄沒有存在這台裝置' : saved.error;
        if (res.chartDropped) entry.chartDropped = true; // 只在這次畫面顯示，不存進紀錄
        items.push(entry);
        state = 'idle';
      } else {
        state = 'error'; error = res.error; errorChartDropped = !!res.chartDropped;
      }
      if (v === view) draw(); // 使用者已切到別的畫面就不重繪（成功的解讀仍已存檔）
    }
    draw();
  }

  // ───── 解盤後對談（試玩版，mode:'talk'）─────
  // 對象（subject）是單筆紀錄（判讀頁，recordTalk）或一席（合參總結頁，sessionTalk），兩者共用同一套畫面、文案與行為：
  // { key: 記憶體鍵, base(): 原本的 AI 請求或 null, latestText(): 可帶入的最新 AI 文字, consent, includeLabel, call(turns, reading) }。
  // 只在開關開啟（CONFIG.aiTalk，或 CONFIG.aiTalkTrial 為 true 時的本機開關）且對象組得出原本的 AI 請求時，才有這一區；否則 DOM 裡沒有。
  // 對談只放在記憶體（talkMem）：不寫 localStorage、不寫進紀錄或席、不進分享圖卡。按「開始」不送任何請求，按「送出」才送。
  // 對談者的回覆一律用 textContent 顯示（保留換行）。
  const talkOn = t => !!(GG.ai && GG.ai.talkEnabled && GG.TALK_TEXT && GG.ai.talkEnabled() && t.base());
  const talkSlot = t => (talkOn(t) ? '<section class="talk" id="talk"></section>' : '');
  const TALK_TURNS_MAX = 16; // 一段對談含回覆最多 16 則
  const lastText = list => {
    const ok = (Array.isArray(list) ? list : []).filter(a => a && typeof a.text === 'string' && a.text.trim());
    return ok.length ? ok[ok.length - 1].text : '';
  };
  // 最新一則 AI 解讀文字（讀存檔，含這次在 AI 區剛取得的；存不了時退回畫面上這筆）。
  const latestAiText = r => lastText((store.get(r.id) || r).aiReadings);
  // 單筆紀錄（六爻／梅花／籤判讀頁）。key 沿用紀錄 id。
  const recordTalk = r => ({
    key: r.id,
    base: () => GG.ai.talkBase(r),
    latestText: () => latestAiText(r),
    consent: () => GG.CONFIG.aiTalkConsent,
    includeLabel: () => GG.TALK_TEXT.includeReading,
    call: (turns, reading) => GG.ai.talk(r, turns, reading)
  });
  // 一席（合參總結頁）：席已占完、各方法紀錄齊全、組得出合參請求才有。可帶入的是這一席最新一則 AI 合參文字（讀存檔，含剛取得的）。
  const sessionTalkKey = id => 'session:' + id;
  const sessionTalk = (s, recs) => ({
    key: sessionTalkKey(s.id),
    base: () => (GG.ai.talkBaseSession && s.status === 'complete' && recs.length === s.plannedMethods.length && recs.every(Boolean)
      ? GG.ai.talkBaseSession(s, recs) : null),
    latestText: () => lastText((sessions.get(s.id) || s).synthesis),
    consent: () => GG.CONFIG.aiTalkConsentSession,
    includeLabel: () => GG.TALK_TEXT.includeSynthesis,
    call: (turns, reading) => GG.ai.talkSession(s, recs, turns, reading)
  });
  // started：按過「開始」；reading：開始時決定要帶入的 AI 文字（沒勾或沒有就是空字串）；seq：用來丟掉結束或離開後才回來的結果。
  const newTalk = id => ({ id, mode: 'closed', started: false, withReading: true, reading: '', turns: [], pending: false, error: '', draft: '', seq: 0, redraw: null });
  function talkSection(t, box) {
    if (!box) return;
    if (!talkOn(t)) { box.remove(); return; }
    const TT = GG.TALK_TEXT;
    if (!talkMem || talkMem.id !== t.key) talkMem = newTalk(t.key);
    const mem = talkMem;
    // 同一個對象的頁面重繪時換成新的 box；還在跑的請求回來後用最新的 draw 畫。
    mem.redraw = draw;
    function draw(focusId) {
      if (!box.isConnected) return;
      box.textContent = '';
      if (mem.mode === 'closed') {
        const actions = el('div', 'actions talk-entry');
        const b = el('button', null, TT.entry);
        b.type = 'button'; b.id = 'talk-open';
        b.onclick = () => { mem.mode = mem.turns.length || mem.started ? 'open' : 'consent'; draw(mem.mode === 'open' ? 'talk-input' : 'talk-start'); };
        actions.appendChild(b);
        actions.appendChild(el('span', 'tag', TT.trialTag));
        box.appendChild(actions);
        if (mem.started) box.appendChild(el('p', 'fine', TT.resumeNote));
      } else if (mem.mode === 'consent') {
        box.appendChild(el('p', 'fine', t.consent()));
        if (t.latestText()) {
          const lab = el('label', 'field inline talk-with');
          const c = el('input');
          c.type = 'checkbox'; c.id = 'talk-with'; c.checked = mem.withReading;
          c.onchange = () => { mem.withReading = c.checked; };
          lab.appendChild(c);
          lab.appendChild(document.createTextNode(t.includeLabel()));
          box.appendChild(lab);
        }
        const actions = el('div', 'actions');
        const go = el('button', 'primary', TT.start);
        go.type = 'button'; go.id = 'talk-start';
        go.onclick = () => {
          // 只決定要不要帶入解讀文字，不送任何請求。
          const txt = t.latestText();
          mem.reading = txt && mem.withReading ? txt : '';
          mem.started = true; mem.mode = 'open';
          draw('talk-input');
        };
        actions.appendChild(go);
        actions.appendChild(backBtn());
        box.appendChild(actions);
      } else {
        const log = el('div', 'talk-log');
        mem.turns.forEach(t => {
          const item = el('div', 'talk-msg ' + (t.role === 'user' ? 'talk-user' : 'talk-ai'));
          item.appendChild(t.role === 'user' ? el('p', 'talk-who', TT.you) : el('p', 'fine talk-label', TT.replyLabel));
          item.appendChild(el('p', 'talk-text', t.text));
          log.appendChild(item);
        });
        if (mem.pending) log.appendChild(el('p', 'fine talk-wait', TT.waiting));
        if (log.childNodes.length) box.appendChild(log);
        if (mem.error) {
          box.appendChild(withIcon(el('div', 'notice warn', TT.errorPrefix + mem.error), 'cloudSun', 'ic-note'));
          const ra = el('div', 'actions');
          const rb = el('button', 'primary', TT.retry);
          rb.type = 'button'; rb.id = 'talk-retry';
          rb.onclick = () => send();
          ra.appendChild(rb);
          box.appendChild(ra);
        } else if (mem.turns.length >= TALK_TURNS_MAX) {
          box.appendChild(el('p', 'fine', TT.limit)).id = 'talk-limit';
        } else {
          const lab = el('label', 'sr-only', TT.inputLabel);
          lab.htmlFor = 'talk-input';
          box.appendChild(lab);
          const ta = el('textarea', 'talk-input');
          ta.id = 'talk-input'; ta.rows = 3; ta.maxLength = 1000; ta.value = mem.draft;
          ta.oninput = () => { mem.draft = ta.value; };
          box.appendChild(ta);
          const sa = el('div', 'actions');
          const sb = el('button', 'primary', mem.pending ? TT.waiting : TT.send);
          sb.type = 'button'; sb.id = 'talk-send';
          if (mem.pending) { sb.disabled = true; sb.setAttribute('aria-busy', 'true'); }
          sb.onclick = () => {
            const text = ta.value.trim();
            if (mem.pending || !text) { refocus(ta); return; }
            mem.turns.push({ role: 'user', text });
            mem.draft = '';
            send();
          };
          sa.appendChild(sb);
          box.appendChild(sa);
        }
        const actions = el('div', 'actions');
        actions.appendChild(backBtn());
        const end = el('button', null, TT.end);
        end.type = 'button'; end.id = 'talk-end';
        // 結束：清空這段對談、回到只剩入口；不確認、不追問、不總結。還沒回來的請求結果丟掉。
        end.onclick = () => {
          talkMem = newTalk(t.key);
          talkSection(t, box);
          refocus(by('talk-open'));
        };
        actions.appendChild(end);
        box.appendChild(actions);
      }
      const live = el('p', 'sr-only', mem.pending ? TT.srWaiting : mem.error ? TT.srError : '');
      live.setAttribute('role', 'status');
      box.appendChild(live);
      if (focusId) refocus(by(focusId));
    }
    // 回到解讀：收起，對談留在記憶體（請求還在跑也照收）。
    function backBtn() {
      const b = el('button', null, TT.back);
      b.type = 'button'; b.id = 'talk-back';
      b.onclick = () => { mem.mode = 'closed'; draw('talk-open'); };
      return b;
    }
    // 送出目前的 turns（最後一則是使用者的話）；失敗時留著那一則，重試送同一份，不重複加入。
    async function send() {
      if (mem.pending) return;
      mem.pending = true; mem.error = '';
      const seq = ++mem.seq;
      mem.redraw();
      const res = await t.call(mem.turns.map(x => ({ role: x.role, text: x.text })), mem.reading);
      if (talkMem !== mem || seq !== mem.seq) return; // 已離開這一頁或按了結束：結果丟掉
      mem.pending = false;
      if (res.ok) mem.turns.push({ role: 'assistant', text: res.reply });
      else mem.error = res.error;
      mem.redraw(mem.mode === 'open' ? (res.ok ? 'talk-input' : 'talk-retry') : null);
    }
    draw();
  }

  // ───── 多法合參（一問一席）─────
  const heshenReady = () => castReady() && !!(sessions && GG.session && GG.HESHEN_TEXT && GG.ENTRY_TEXT && GG.ai && GG.ai.synthesize);
  const H = () => GG.HESHEN_TEXT;
  const methodName = id => (GG.methods.get(id) || {}).name || id;
  // 求籤補上籤系名稱；舊席計畫沒有 tradition，讀作六十甲子籤。
  const planLabel = p => {
    const l = methodName(p.id) + '・' + optionName(p.id, p.castOption);
    return p.id === 'qian' ? GG.QIAN_TEXT.withTradition(l, tradName(p.tradition || GG.qian.traditions()[0].id)) : l;
  };
  const notReady = eyebrow => {
    render(`${backLink()}${head(eyebrow, '多法合參', '')}<div class="notice warn">頁面檔案版本不一致，請重新整理後再開席。</div>`, '');
    by('back').onclick = showHome;
  };

  // 未完成的席（首頁與紀錄頁共用）：每列按下去就回到該席，繼續占下一種方法。
  function resumeHTML() {
    if (!sessions || !GG.HESHEN_TEXT || !GG.session) return '';
    const open = sessions.list().filter(s => s.status !== 'complete' && Array.isArray(s.plannedMethods) && GG.session.next(s));
    if (!open.length) return '';
    const rows = open.map(s => {
      const nx = GG.session.next(s);
      return `<li><button type="button" class="row resume-row" data-resume="${esc(s.id)}">
        <span class="when">${esc(fmt(s.createdAt))}・多法合參・已占 ${(s.readingIds || []).length}／${s.plannedMethods.length}</span>
        <span class="hq">${esc(s.question)}</span><span class="gua">繼續：${esc(methodName(nx.id))} →</span></button></li>`;
    }).join('');
    return `<section class="resume" aria-labelledby="rs-h"><h3 id="rs-h">${esc(H().resumeTitle)}</h3>
      <p class="fine">${esc(H().resumeNote)}</p><ul class="hist">${rows}</ul></section>`;
  }
  function bindResume() {
    $app.querySelectorAll('[data-resume]').forEach(b => { b.onclick = () => showTurn(b.dataset.resume); });
  }

  // 確認開席：列出計畫與規則（不能追加、不能重占）。按下確定才建立席。
  function showHeshenConfirm(st) {
    const T = H();
    const plan = st.order.filter(id => st.checked[id]).map(id => Object.assign({ id, castOption: st.opt[id] }, id === 'qian' ? { tradition: st.qtrad } : {}));
    render(`${backLink('← 返回修改')}${iconHTML('heshen', 'ic-head')}${head('多法合參 · 開席', T.confirmTitle, '')}
      <div class="buyi-q">你問：${esc(st.question)}</div>
      <ol class="hs-plan">${plan.map((p, i) => `<li><span class="hs-n">第 ${i + 1} 種</span>${esc(planLabel(p))}</li>`).join('')}</ol>
      <ul class="hs-rules">${T.confirmRules.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div id="openmsg"></div>`,
    '<button type="button" class="btn btn-primary" id="open">確定開席</button>');
    by('back').onclick = () => showAsk(st);
    by('open').onclick = () => {
      let s;
      try {
        s = GG.session.create({
          question: st.question, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          plannedMethods: plan, suggestion: st.suggestion || { by: 'none', items: [] }
        });
      } catch (e) {
        by('openmsg').innerHTML = `<div class="notice warn">沒有開席：${esc(e && e.message)}</div>`;
        return;
      }
      const res = sessions.add(s);
      if (!res.ok) { by('openmsg').innerHTML = `<div class="notice warn">沒有開席：${esc(storeErrText(res.error))}。</div>`; return; }
      showTurn(s.id);
    };
  }

  // 席中的一占：輪到哪種方法就準備那種方法的起卦，之後沿用單一卜卦的擲錢、分蓍與梅花畫面。
  function showTurn(id) {
    if (!heshenReady()) { notReady('多法合參 · 靜心'); return; }
    const s = sessions.get(id);
    if (!s) { showHistory(); return; }
    const nx = GG.session.next(s);
    if (!nx) { showSession(id); return; }
    const T = H();
    const n = (s.readingIds || []).length + 1, total = s.plannedMethods.length;
    draft = {
      question: s.question, askedAt: new Date().toISOString(), timeEdited: false, castAtInput: '',
      timePrecision: 'exact', intentAtInput: '', intentPrecision: 'approx', ziRule: loadSettings().ziRule,
      watch: {}, method: 'crypto', coins: [], yarrow: [],
      pm: nx.id, tool: nx.id === 'liuyao' && nx.castOption === 'yarrow' ? 'yarrow' : 'coins',
      mhMethod: nx.id === 'meihua' && nx.castOption === 'numbers' ? 'numbers' : 'time', numbers: null,
      castOption: nx.id === 'jiaobei' || nx.id === 'qian' ? nx.castOption : undefined,
      qianTrad: nx.id === 'qian' ? nx.tradition : undefined, // 舊席沒有籤系：draftTrad() 讀作六十甲子籤
      seat: { sessionId: s.id, methodId: nx.id, n, total, label: planLabel(nx) }
    };
    // 實體籤已在廟裡抽好，和單一卜卦一樣直接進輸入頁（頁首有席進度）。
    if (nx.id === 'qian' && nx.castOption === 'temple') { showTempleQian(); return; }
    const jb = nx.id === 'jiaobei', qn = nx.id === 'qian';
    const meihua = nx.id === 'meihua', yarrow = !meihua && !jb && !qn && draft.tool === 'yarrow', numbers = meihua && draft.mhMethod === 'numbers';
    const JT = GG.JIAOBEI_TEXT, QT = GG.QIAN_TEXT;
    // 起卦開始紀錄：六爻記的是中途離開後重起；求籤記的是每一次抽籤（含籤號）。
    const starts = startsOf(s, nx.id);
    const startsNote = !starts ? '' : qn ? QT.seatDrawsBefore(starts) : T.restartTurn(starts);
    const extra = jb ? `<p class="fine">${esc(GG.JIAOBEI.yesNoHint)}</p><p class="fine">${esc(nx.castOption === 'physical' ? JT.calmPhysical : JT.calmOnline)}</p>`
      : qn ? `<p class="fine">${esc(QT.of(draftTrad(), 'calmOnline'))}</p><p class="fine">${esc(QT.seatDrawNote)}</p>`
      : meihua
      ? (numbers ? `<p class="fine">${esc(GG.MEIHUA_NOTES.numbers)}</p>${numsHTML([])}<p class="fine warn-text" id="nummsg" role="status"></p>`
        : `<p class="fine">${esc(GG.MEIHUA_NOTES.time)}</p>`)
      : yarrow ? `<p class="fine">接下來分六次蓍草，每一爻按一次「分二」，三變得一爻，由下往上排成一卦。分出的結果不重分。</p><p class="fine">${esc(GG.YARROW_ODDS_LINE)}</p>`
        : `<fieldset class="method" id="mset"><legend>擲錢方式</legend>
          <label><input type="radio" name="m" value="crypto" checked> 線上擲古錢</label>
          <label><input type="radio" name="m" value="manual"> 用實體銅錢自己擲</label></fieldset>
          <p class="fine">接下來擲六次，每次三枚，由下往上排成一卦。擲出的結果不重擲。</p>`;
    const done = (s.readingIds || []).map((rid, i) => planLabel(s.plannedMethods[i])).join('、');
    const label = jb ? JT.startLabel : qn ? QT.drawLabel
      : meihua ? (numbers ? '靜好了，起卦' : '靜好了，以此刻起卦') : yarrow ? '靜好了，開始分蓍' : '靜好了，開始擲錢';
    render(`${backLink()}${seatHTML()}${iconHTML('moon', 'ic-moon')}${head('多法合參 · 靜心', '先靜下來，想著你的問題', T.turnHint)}
      <div class="buyi-q">你問：${esc(s.question)}</div>
      ${done ? `<p class="fine">這一席已占：${esc(done)}。</p>` : ''}
      ${startsNote ? `<p class="fine">${esc(startsNote)}</p>` : ''}
      ${extra}
      <div id="castmsg"></div>`,
    `<button type="button" class="btn btn-primary" id="start">${esc(label)}</button>`);
    by('back').onclick = () => { draft = null; showHome(); };
    by('start').onclick = () => {
      if (jb) { showJiaobei(); return; }
      if (qn) { startQianDraw(); return; }
      if (numbers) {
        const v = readNumbers();
        by('nummsg').textContent = v ? '' : GG.MEIHUA_NOTES.numbersInvalid;
        if (!v) { refocus(by('n1')); return; }
        draft.numbers = v;
      }
      if (meihua) { castMeihua(); return; }
      if (!yarrow) { const m = $app.querySelector('input[name="m"]:checked'); draft.method = m && m.value === 'manual' ? 'manual' : 'crypto'; }
      if (yarrow) showYarrow(false); else showCast();
    };
    refocus(numbers ? by('n1') : by('start'));
  }

  // 合參總結：上半照規則並列各方法的摘要卡（可回到完整判讀），下半是 AI 合參（標明 AI 詮釋，只追加）。
  function showSession(id) {
    const s = sessions && sessions.get(id);
    if (!s || !GG.HESHEN_TEXT) { showHistory(); return; }
    draft = null;
    const T = H();
    const rids = Array.isArray(s.readingIds) ? s.readingIds : [];
    const recs = rids.map(rid => store.get(rid));
    const complete = s.status === 'complete';
    const cards = s.plannedMethods.map((p, i) => {
      const title = `<h3><span class="hs-n">第 ${i + 1} 種</span>${esc(planLabel(p))}</h3>`;
      const rid = rids[i], r = recs[i];
      if (!rid) return `<article class="hs-card pending">${title}<p class="fine">還沒占。</p></article>`;
      if (!r) return `<article class="hs-card">${title}<p class="fine">${esc(T.missingReading)}</p></article>`;
      let sm;
      try { sm = GG.methods.summary(r); } catch (e) { return `<article class="hs-card">${title}<p class="fine">這筆紀錄的格式無法辨識。</p></article>`; }
      const m = GG.methods.methodOf(r), QT = GG.QIAN_TEXT;
      const timeLabel = m === 'jiaobei' ? GG.JIAOBEI_TEXT.timeRow : m === 'qian' ? QT.timeRow : '起卦';
      // 求籤：席內每次抽籤都記在 castStarts，總次數含中途離開前抽的；紀錄本身的 draws 是揭曉那一輪的次數。
      let extra = '';
      if (m === 'qian') {
        const own = r.castMethod === 'crypto' && r.slip && Array.isArray(r.slip.draws) ? r.slip.draws.length : 0;
        const total = Math.max(startsOf(s, 'qian'), own);
        if (total) extra += `<p class="fine">${esc(QT.seatDrawTotal(total, total - own))}</p>`;
        if (qianBeforeSession(r, s)) extra += `<p class="fine"><span class="tag warn">${esc(QT.beforeSession)}</span></p>`;
        if (r.slip && r.slip.textSource === 'user') extra += `<p class="fine"><span class="tag warn">${esc(QT.cardUnconfirmed)}</span></p>`;
      } else if (p.id === 'liuyao' && startsOf(s, p.id) > 1) extra = `<p class="fine">${esc(T.restartCard(startsOf(s, p.id) - 1))}</p>`;
      return `<article class="hs-card">${title}
        <p class="when">${esc(timeLabel)} ${esc(fmt(sm.castAt))}${r.timePrecision === 'approx' ? esc('（' + QT.precision.approx + '）') : ''}</p>
        ${extra}
        <p class="hs-title">${esc(sm.anchor.title)}</p>
        <p class="fine">${esc(sm.anchor.label)}</p><p class="orig">${esc(sm.anchor.original)}</p>
        <p class="hs-core">${esc(sm.core)}</p>
        ${sm.sources.length ? `<p class="fine">來源：${esc(sm.sources.map(sourceTitle).join('、'))}</p>` : ''}
        <div class="actions"><button type="button" data-open="${esc(rid)}">看這一占的完整判讀</button></div></article>`;
    }).join('');
    const nx = GG.session.next(s);
    const talk = sessionTalk(s, recs); // 解盤後對談（試玩版）：對象是這一席
    render(`${backLink()}${iconHTML('heshen', 'ic-head')}${head('多法合參 · 總結', complete ? '這一席的合參' : '這一席還沒占完', '')}
      <div class="buyi-q">你問：${esc(s.question)}</div>
      <p class="fine">開席 ${esc(fmt(s.createdAt))}・${s.plannedMethods.length} 種方法・已占 ${rids.length}</p>
      ${complete ? `<p class="frame-note">${esc(T.summaryFrame)}</p>` : `<div class="notice">${esc(T.summaryIncomplete)}</div>`}
      <div class="hs-cards">${cards}</div>
      ${riskHTML({ question: s.question })}
      <section class="ai" id="syn" aria-labelledby="syn-h"></section>
      ${talkSlot(talk)}
      <div class="actions"><button type="button" id="sshare">${esc(GG.SHARE_TEXT.button)}</button><button type="button" id="hist">看紀錄</button><button type="button" class="danger" id="sdel">刪除這一席</button></div>
      <div id="share-box"></div>`,
    nx ? `<button type="button" class="btn btn-primary" id="cont">繼續占：${esc(methodName(nx.id))}</button>` : '', talk.key);
    by('back').onclick = showHome;
    by('hist').onclick = showHistory;
    if (by('cont')) by('cont').onclick = () => showTurn(s.id);
    $app.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => showReading(b.dataset.open); });
    by('sdel').onclick = () => deleteSession(s, showHistory);
    by('sshare').onclick = () => GG.shareUI.open(by('share-box'),
      show => GG.share.sessionCards((sessions.get(s.id) || s), rids.map(rid => store.get(rid)), { showQuestion: show }), (i, n) => GG.share.fileName(s.createdAt, i, n));
    synthesisSection(s, recs, by('syn'));
    talkSection(talk, by('talk'));
  }

  // AI 合參區：設定未開啟時不出現按鈕（已有的合參紀錄照樣顯示）；只在按下時送出，結果以 addSynthesis 追加。
  function synthesisSection(s, recs, box) {
    const T = H();
    const items = (Array.isArray(s.synthesis) ? s.synthesis : []).filter(x => x && typeof x.text === 'string' && x.text.trim())
      .map(x => Object.assign({ at: x.at, model: x.model, text: x.text }, x.art ? { art: x.art } : {}));
    // 席中有 AI 服務還不支援的方法（aiNewMethods 關閉時的擲筊、籤）：不出現按鈕，改說明待開放。
    const aiIds = GG.ai.aiMethodIds ? GG.ai.aiMethodIds() : ['liuyao', 'meihua'];
    const pending = GG.CONFIG.aiSynthesis === true && s.plannedMethods.some(p => aiIds.indexOf(p.id) < 0);
    const canAsk = !pending && GG.CONFIG.aiSynthesis === true && s.status === 'complete' && recs.length === s.plannedMethods.length && recs.every(Boolean);
    if (!canAsk && !pending && !items.length) { box.remove(); return; }
    let state = 'idle', error = '', errorChartDropped = false;
    const v = view;
    function draw() {
      box.textContent = '';
      const h = box.appendChild(el('h3', null, T.synthesisTitle));
      h.id = 'syn-h';
      h.appendChild(el('span', 'tag warn', T.synthesisTag));
      items.slice().reverse().forEach(x => {
        const item = el('article', 'ai-item');
        item.appendChild(el('p', 'when', (x.at ? fmt(x.at) : '') + (x.model ? '・' + x.model : '')));
        item.appendChild(el('p', 'ai-label', GG.CONFIG.aiLabel));
        aiPlainNodes(x.text, GG.ZONE_TEXT.synthesisAi).forEach(n => item.appendChild(n));
        const gift = artGiftNode(x.art); // 合參贈圖：接在合參文字之後
        if (gift) item.appendChild(gift);
        if (x.chartDropped) item.appendChild(el('p', 'fine', CHART_DROPPED));
        if (x.unsaved) item.appendChild(el('p', 'notice warn', '這則合參沒有存進紀錄（' + x.unsaved + '）。離開這一頁就會消失，需要的話請先自行複製。'));
        box.appendChild(item);
      });
      if (pending) { box.appendChild(el('p', 'fine', GG.QIAN_TEXT.synthesisPending)).id = 'syn-pending'; return; }
      if (!canAsk) return;
      if (state === 'error') {
        box.appendChild(withIcon(el('div', 'notice warn', '這次沒有取得 AI 合參：' + error), 'cloudSun', 'ic-note'));
        if (errorChartDropped) box.appendChild(el('p', 'fine', CHART_DROPPED));
      }
      box.appendChild(el('p', 'fine', T.synthesisNote));
      box.appendChild(el('p', 'fine', GG.CONFIG.aiSynthesisConsent || GG.CONFIG.aiConsent));
      const actions = el('div', 'actions');
      const label = state === 'loading' ? '合參中…' : state === 'error' ? '重試' : items.length ? T.synthesisRedo : '請 AI 合參';
      const b = withIcon(el('button', 'primary', label), 'aiCompanion', 'ic-btn');
      b.type = 'button'; b.id = 'syn-go';
      if (state === 'loading') { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
      b.onclick = ask;
      actions.appendChild(b);
      box.appendChild(actions);
      const live = el('p', 'sr-only', state === 'loading' ? '合參中' : state === 'error' ? '這次沒有取得 AI 合參' : '');
      live.setAttribute('role', 'status');
      box.appendChild(live);
    }
    async function ask() {
      if (state === 'loading') return;
      state = 'loading'; draw();
      const res = await GG.ai.synthesize(s, recs);
      if (res.ok) {
        const entry = { at: new Date().toISOString(), model: res.model, text: res.text };
        if (res.art) entry.art = res.art; // 合參贈圖（已經 GG.ai.cleanArt 驗過）跟著這則合參存
        const saved = sessions.addSynthesis(s.id, entry);
        if (!saved.ok) entry.unsaved = saved.error === 'not found' ? '這一席沒有存在這台裝置' : saved.error;
        if (res.chartDropped) entry.chartDropped = true; // 只在這次畫面顯示，不存進紀錄
        items.push(entry);
        state = 'idle';
        // 對談告知畫面開著時重畫，讓「帶入合參文字」勾選框跟著出現（只重畫對談區，不清掉對談）。
        if (v === view && talkMem && talkMem.id === sessionTalkKey(s.id) && talkMem.mode === 'consent' && talkMem.redraw) talkMem.redraw();
      } else {
        state = 'error'; error = res.error; errorChartDropped = !!res.chartDropped;
      }
      if (v === view) draw();
    }
    draw();
  }

  // 刪除席：先確認刪席，再問要不要一併刪除其中各占（只刪 sessionId 指向這一席的紀錄）。
  function deleteSession(s, after) {
    const T = H();
    if (!confirm(T.deleteSession)) return;
    const own = (s.readingIds || []).filter(rid => { const r = store.get(rid); return r && r.sessionId === s.id; });
    const alsoReadings = own.length ? confirm(T.deleteSessionReadings(own.length)) : false;
    const res = sessions.remove(s.id);
    if (!res.ok) { alert('沒有刪除成功：' + storeErrText(res.error)); return; }
    if (alsoReadings) {
      const bad = own.filter(rid => !store.remove(rid).ok).length;
      if (bad) alert('席已刪除，但有 ' + bad + ' 筆問事紀錄沒有刪除成功。');
    }
    after();
  }

  // 紀錄頁：單一卜卦與席並列（依時間新到舊）；席內各占不另列，從席的總結頁進入。同一問題文字的席相連顯示。
  function showHistory() {
    const list = store.list();
    const ss = sessions ? sessions.list() : [];
    const inSeat = new Set();
    ss.forEach(s => (Array.isArray(s.readingIds) ? s.readingIds : []).forEach(id => inSeat.add(id)));
    const loose = list.filter(r => !inSeat.has(r.id));
    const readingRow = r => {
      let gua;
      try {
        // 擲筊與籤沒有卦：擲筊列結果名稱；籤列籤號（與快照的干支），使用者自貼原文標未確認。
        const m = GG.methods.methodOf(r);
        if (m === 'jiaobei') {
          gua = esc(GG.jiaobei.info(r.jiaobei.result).name);
        } else if (m === 'qian') {
          const s = r.slip, QT = GG.QIAN_TEXT;
          const mark = s.textSnapshot && (s.textSnapshot.ganzhi || s.textSnapshot.palace);
          gua = s.slipId != null
            ? esc(QT.slipNo(s.slipId) + (mark ? '（' + mark + '）' : '')
              + (s.textSource === 'user' ? '・' + QT.unconfirmed : ''))
            : esc(QT.userTitle) + `<span class="tag warn">${esc(QT.unconfirmed)}</span>`;
        } else {
          const P = GG.hex.byNumber(r.primaryHex), C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
          gua = esc(P.name) + (C ? ' → ' + esc(C.name) : '');
        }
      } catch (e) {
        gua = '（紀錄格式無法辨識）';
      }
      const rv = validReviews(r);
      const last = rv.length ? rv[rv.length - 1] : null;
      let how = '';
      try { how = '・' + methodLabel(r); } catch (e) { how = ''; }
      return `<li><button type="button" class="row" data-id="${esc(r.id)}"><span class="when">${esc(fmt(r.castAt) + how)}</span>
        <span class="hq">${esc(r.question)}</span><span class="gua">${gua}${last ? `<span class="tag">${esc(OUTCOME[last.outcome])}</span>` : ''}</span></button></li>`;
    };
    const sessionRow = s => {
      const pm = Array.isArray(s.plannedMethods) ? s.plannedMethods : [];
      const n = (s.readingIds || []).length;
      const tag = s.status === 'complete' ? '<span class="tag">已占完</span>' : `<span class="tag warn">未完成 ${n}／${pm.length}</span>`;
      return `<li><button type="button" class="row srow" data-sid="${esc(s.id)}"><span class="when">${esc(fmt(s.createdAt))}・多法合參</span>
        <span class="hq">${esc(s.question)}</span><span class="gua">${esc(pm.map(p => methodName(p.id)).join('＋'))}${tag}</span></button></li>`;
    };
    // 同一問題文字的席歸成一組，排在該組最新一席的位置。
    const groups = [];
    ss.forEach(s => {
      const key = String(s.question || '').trim();
      const g = groups.find(x => x.key === key);
      if (g) g.items.push(s); else groups.push({ key, items: [s], t: String(s.createdAt) });
    });
    const entries = loose.map(r => ({ t: String(r.castAt), html: readingRow(r) }))
      .concat(groups.map(g => ({
        t: g.t,
        html: g.items.length > 1 && GG.HESHEN_TEXT
          ? `<li class="hgroup"><p class="fine hgroup-cap">${esc(H().sameQuestion(g.items.length))}</p><ul class="hist">${g.items.map(sessionRow).join('')}</ul></li>`
          : g.items.map(sessionRow).join('')
      })))
      .sort((a, b) => b.t.localeCompare(a.t));
    const any = list.length || ss.length;
    render(`${backLink()}${iconHTML('journal', 'ic-head')}${head('卜易 · 紀錄', '我的問事紀錄')}
      ${entries.length ? '<ul class="hist">' + entries.map(x => x.html).join('') + '</ul>' : '<p class="fine">還沒有紀錄。</p>'}
      <div class="actions"><button type="button" id="export" ${any ? '' : 'disabled'}>匯出 JSON</button>
        <button type="button" class="danger" id="clear" ${any ? '' : 'disabled'}>全部刪除</button></div>
      <p class="fine">紀錄只存在這台裝置的瀏覽器裡，不會上傳。清除瀏覽器資料就會消失，建議定期匯出。</p>`);
    by('back').onclick = showHome;
    $app.querySelectorAll('.row[data-id]').forEach(b => { b.onclick = () => showReading(b.dataset.id); });
    $app.querySelectorAll('.row[data-sid]').forEach(b => { b.onclick = () => showSession(b.dataset.sid); });
    by('export').onclick = () => {
      // 沿用問事的匯出格式（readings 不變），再加上 sessions。
      const out = JSON.parse(store.exportJSON());
      out.sessions = sessions ? JSON.parse(sessions.exportJSON()).sessions : [];
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'guanguan-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    by('clear').onclick = () => {
      if (confirm('確定刪除全部 ' + list.length + ' 筆問事紀錄' + (ss.length ? '與 ' + ss.length + ' 個席' : '') + '？刪除後無法復原。')) {
        const res = store.clear();
        const bad = ss.filter(s => !sessions.remove(s.id).ok).length;
        if (res.ok && !bad) showHistory(); else alert('沒有全部刪除成功：' + (res.ok ? bad + ' 個席沒有刪除' : res.error));
      }
    };
  }

  showHome();
})();
