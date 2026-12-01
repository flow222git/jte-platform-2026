// 觀觀畫面：唯一碰 DOM 的檔案。所有使用者文字都經過 esc() 才進 innerHTML。
(() => {
  const GG = window.GG;
  const $app = document.getElementById('app');
  const store = GG.store.create();
  const STATUS = { pending: '待查證', verified: '已查證', disputed: '來源有異文', draft: '練息場自譯草稿' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const toLocalInput = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const fmt = iso => { const d = new Date(iso); return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const by = id => $app.querySelector('#' + id);
  let draft = null;

  document.getElementById('stamp').textContent = GG.CONFIG.stamp + (store.persistent ? '' : '・這個瀏覽器無法保存紀錄');
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    // 擲到一半切走會等於重擲，先確認；確定離開就丟掉這次。
    if (draft && draft.coins.length && !confirm('擲到一半離開，這次的結果不會保存。確定要離開嗎？')) return;
    draft = null;
    if (b.dataset.go === 'ask') showAsk(); else showHistory();
  }));

  function linesHTML(values) {
    return '<ol class="hexlines" aria-label="卦象，由上爻到初爻">' + values.map((v, i) => ({ v, i })).reverse().map(({ v, i }) =>
      `<li class="yao ${GG.hex.isYang(v) ? 'yang' : 'yin'} ${GG.hex.isMoving(v) ? 'moving' : ''}" aria-label="第${i + 1}爻${GG.hex.isMoving(v) ? '，動爻' : ''}"><span class="bar"></span><em>${GG.hex.isMoving(v) ? '動' : ''}</em></li>`
    ).join('') + '</ol>';
  }
  function coinsHTML(c) {
    return '<div class="coins">' + c.map(x => `<span class="coin ${x === 3 ? 'heads' : 'tails'}">${x === 3 ? '正' : '反'}</span>`).join('') + '</div>';
  }
  function copyText(text, btn) {
    const fallback = () => {
      const ta = document.createElement('textarea'); ta.value = text; ta.rows = 6;
      $app.appendChild(ta); ta.select(); btn.textContent = '請手動複製下方文字';
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { btn.textContent = '已複製'; }, fallback);
    else fallback();
  }

  function showAsk() {
    $app.innerHTML = `<section class="screen">
      <label class="field"><span>想問的事</span>
        <textarea id="q" rows="4" maxlength="300" placeholder="把這件事寫清楚一點，例如：我該不該在年底前接下這個合作？"></textarea></label>
      <label class="field"><span>起卦時間</span><input id="t" type="datetime-local" value="${toLocalInput(new Date())}"></label>
      <label class="field inline"><span>時間精度</span>
        <select id="p"><option value="exact">精確</option><option value="approx">大約</option></select></label>
      <details class="watch"><summary>預先登記觀察（選填）</summary>
        <label class="field"><span>觀察到哪一天</span><input id="wu" type="date"></label>
        <label class="field"><span>怎樣算應驗</span><textarea id="wc" rows="2" placeholder="例如：一個月內對方主動回覆"></textarea></label>
      </details>
      <div id="similar"></div>
      <div class="actions">
        <button type="button" class="primary" id="go">開始擲錢</button>
        <button type="button" id="manual">用實體銅錢輸入</button>
      </div>
    </section>`;
    let timeEdited = false;
    by('t').addEventListener('input', () => { timeEdited = true; });
    const start = (method, force) => {
      const q = by('q').value.trim();
      if (!q) { by('q').focus(); return; }
      if (!force) {
        const hit = GG.similar.findRecent(q, store.list(), new Date().toISOString());
        if (hit) {
          by('similar').innerHTML = `<div class="notice">這件事在 ${esc(fmt(hit.reading.castAt))} 已經問過（「${esc(hit.reading.question)}」）。同一件事不必反覆占問。
            <button type="button" class="link" id="seeOld">看上次的判讀</button> <button type="button" class="link" id="force">仍要起卦</button></div>`;
          by('seeOld').onclick = () => showReading(hit.reading.id);
          by('force').onclick = () => start(method, true);
          return;
        }
      }
      draft = {
        question: q, askedAt: new Date().toISOString(), timeEdited, castAtInput: by('t').value,
        timePrecision: by('p').value, watch: { until: by('wu').value || undefined, criteria: by('wc').value },
        method, coins: []
      };
      showCast();
    };
    by('go').onclick = () => start('crypto', false);
    by('manual').onclick = () => start('manual', false);
  }

  function showCast() {
    const n = draft.coins.length;
    const manual = draft.method === 'manual';
    const values = draft.coins.map(GG.cast.lineValue);
    const shown = manual
      ? `<div class="coins pick">${[0, 1, 2].map(i => `<button type="button" class="coin tails" data-i="${i}" aria-pressed="false" aria-label="第${i + 1}枚，目前反面">反</button>`).join('')}</div>`
      : (n ? coinsHTML(draft.coins[n - 1]) : '<div class="coins"><span class="coin blank"></span><span class="coin blank"></span><span class="coin blank"></span></div>');
    $app.innerHTML = `<section class="screen">
      <p class="q">${esc(draft.question)}</p>
      <p class="hint">第 ${n + 1} 爻（由下往上）${manual ? '：擲實體銅錢後，點選三枚的正反面' : ''}</p>
      ${shown}
      ${linesHTML(values)}
      <div class="actions"><button type="button" class="primary" id="toss">${manual ? '確定這一爻' : '擲錢'}</button></div>
      <p class="fine">正面=3、反面=2；三枚相加 6 老陰（動）、7 少陽、8 少陰、9 老陽（動）。擲出的結果不重擲。</p>
    </section>`;
    if (manual) {
      $app.querySelectorAll('.pick .coin').forEach(b => b.onclick = () => {
        const heads = !b.classList.contains('heads');
        b.classList.toggle('heads', heads); b.classList.toggle('tails', !heads);
        b.textContent = heads ? '正' : '反';
        b.setAttribute('aria-pressed', String(heads));
        b.setAttribute('aria-label', '第' + (+b.dataset.i + 1) + '枚，目前' + (heads ? '正面' : '反面'));
      });
    }
    by('toss').onclick = () => {
      const line = manual
        ? GG.cast.manualLine([...$app.querySelectorAll('.pick .coin')].map(b => (b.classList.contains('heads') ? 'heads' : 'tails')))
        : GG.cast.tossLine();
      draft.coins.push(line);
      if (draft.coins.length < 6) showCast(); else finish();
    };
    by('toss').focus();
  }

  function finish() {
    const castAt = draft.timeEdited && draft.castAtInput ? new Date(draft.castAtInput).toISOString() : new Date().toISOString();
    const r = GG.reading.create({
      question: draft.question, askedAt: draft.askedAt, castAt,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timePrecision: draft.timePrecision, castMethod: draft.method, coins: draft.coins, watch: draft.watch
    });
    draft = null;
    const res = store.add(r);
    renderReading(r, !res.ok ? res.error : store.persistent ? null : '這個瀏覽器無法保存紀錄');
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
  function showReading(id) {
    const r = store.get(id);
    if (!r) { showHistory(); return; }
    try {
      renderReading(r, null);
    } catch (e) {
      console.error(e);
      $app.innerHTML = `<section class="screen"><div class="notice warn">這筆紀錄的格式無法辨識，可能來自較新或較舊的版本。</div>
        <div class="actions"><button type="button" id="hist">回到紀錄</button></div></section>`;
      by('hist').onclick = showHistory;
    }
  }
  function renderReading(r, saveError) {
    const a = GG.reading.anchor(r);
    const P = GG.hex.byNumber(r.primaryHex), C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
    const meta = GG.rules.ZHUXI_V1_META.find(m => m.id === r.ruleTrace.ruleId);
    const changedValues = r.lines.map(v => (v === 6 ? 7 : v === 9 ? 8 : v));
    $app.innerHTML = `<section class="screen reading">
      ${saveError ? `<div class="notice warn">這次沒有存下來（${esc(saveError)}）。<button type="button" class="link" id="copy">複製這筆紀錄</button></div>` : ''}
      <p class="q">${esc(r.question)}</p>
      <p class="when">${esc(fmt(r.castAt))}${r.timePrecision === 'approx' ? '（大約）' : ''}・${r.castMethod === 'manual' ? '實體銅錢' : '線上擲錢'}</p>
      <div class="anchor"><h2>${esc(a.title)}</h2><p class="orig">${esc(a.original)}</p></div>
      <div class="pair">${linesHTML(r.lines)}${C ? `<span class="arrow" aria-hidden="true">→</span>${linesHTML(changedValues)}` : ''}</div>
      <p class="rule">${esc(meta.text)}</p>
      ${r.ruleTrace.readings.map(readingBlock).join('')}
      <p class="fine">白話為練息場自譯草稿，僅供參考。</p>
      ${r.riskFlags && r.riskFlags.length ? `<div class="notice warn">${esc(GG.CONFIG.riskNotice)}</div>` : ''}
      ${r.watch && (r.watch.until || r.watch.criteria) ? `<div class="watchbox"><h3>預先登記的觀察</h3>
        ${r.watch.until ? `<p>觀察到 ${esc(r.watch.until)}</p>` : ''}${r.watch.criteria ? `<p>怎樣算應驗：${esc(r.watch.criteria)}</p>` : ''}</div>` : ''}
      <details class="more"><summary>排盤與規則細節</summary>
        <p>本卦 ${esc(P.fullName)}（第 ${P.number} 卦）${C ? `・之卦 ${esc(C.fullName)}（第 ${C.number} 卦）` : ''}・動爻 ${r.movingLines.length ? esc(r.movingLines.join('、')) : '無'}</p>
        <p>錢面（由初爻起）：${r.coins.map(c => c.map(x => (x === 3 ? '正' : '反')).join('')).join(' / ')}</p>
        <p>規則集 ${esc(r.ruleSetVersion)}・${esc(r.ruleTrace.ruleId)}・${esc(STATUS[meta.status])}</p>
        <p>經文原文：本卦 ${esc(originalStatus(P))}${C ? `・之卦 ${esc(originalStatus(C))}` : ''}・白話：${esc(STATUS[P.provenance.literal.status])}・資料版本 ${esc(r.dataVersion)}</p>
      </details>
      ${saveError ? '' : followupHTML(r)}
      <div class="actions"><button type="button" id="new">再問一件事</button><button type="button" id="hist">看紀錄</button></div>
    </section>`;
    if (by('copy')) by('copy').onclick = () => copyText(JSON.stringify(r, null, 2), by('copy'));
    by('new').onclick = showAsk;
    by('hist').onclick = showHistory;
    if (by('addfu')) by('addfu').onclick = () => {
      const res = store.addFollowup(r.id, by('fu').value);
      if (res.ok) showReading(r.id);
      else if (res.error === 'not found') alert('找不到這筆紀錄');
      else if (res.error !== 'empty') alert('沒有存下來：' + res.error);
    };
    if (by('del')) by('del').onclick = () => {
      if (confirm('確定刪除這筆紀錄？刪除後無法復原。')) {
        const res = store.remove(r.id);
        if (res.ok) showHistory(); else alert('沒有刪除成功：' + res.error);
      }
    };
  }

  function showHistory() {
    const list = store.list();
    const rows = list.map(r => {
      let gua;
      try {
        const P = GG.hex.byNumber(r.primaryHex), C = r.changedHex ? GG.hex.byNumber(r.changedHex) : null;
        gua = esc(P.name) + (C ? ' → ' + esc(C.name) : '');
      } catch (e) {
        gua = '（紀錄格式無法辨識）';
      }
      return `<li><button type="button" class="row" data-id="${esc(r.id)}"><span class="when">${esc(fmt(r.castAt))}</span>
        <span class="q">${esc(r.question)}</span><span class="gua">${gua}</span></button></li>`;
    }).join('');
    $app.innerHTML = `<section class="screen"><h2 class="q">我的問事紀錄</h2>
      ${list.length ? '<ul class="hist">' + rows + '</ul>' : '<p class="fine">還沒有紀錄。</p>'}
      <div class="actions"><button type="button" id="export" ${list.length ? '' : 'disabled'}>匯出 JSON</button>
        <button type="button" class="danger" id="clear" ${list.length ? '' : 'disabled'}>全部刪除</button></div>
      <p class="fine">紀錄只存在這台裝置的瀏覽器裡，不會上傳。清除瀏覽器資料就會消失，建議定期匯出。</p></section>`;
    $app.querySelectorAll('.row').forEach(b => b.onclick = () => showReading(b.dataset.id));
    by('export').onclick = () => {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'guanguan-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    by('clear').onclick = () => {
      if (confirm('確定刪除全部 ' + list.length + ' 筆紀錄？刪除後無法復原。')) {
        const res = store.clear();
        if (res.ok) showHistory(); else alert('沒有刪除成功：' + res.error);
      }
    };
  }

  showAsk();
})();
