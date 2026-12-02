// 拍照辨籤的畫面（3c）：實體籤表單最上方的「拍照辨識」流程。
// 按鈕 → 同意說明 → 選照片 → 預覽（可轉 90 度）→ 送出辨識 → 結果交給 onApply 預填表單；辨識不建立紀錄。
// 照片只在記憶體：不寫 localStorage、IndexedDB、sessionStorage 或快取；預覽用的 object URL 在取消、重拍、
// 辨識完成與離開畫面（release）時 revoke。文字一律來自 GG.PHOTO_TEXT 與 GG.CONFIG，進 innerHTML 前 escape。
(() => {
  const GG = window.GG = window.GG || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let live = null; // 目前掛著的流程；同一時間只有一個

  // 收掉目前的流程：revoke 預覽網址、丟掉照片，之後才回來的辨識結果一律不採用。換畫面時由 app.js 呼叫。
  function release() {
    if (!live) return;
    live.drop();
    live.dead = true;
    live = null;
  }

  // mount(host, { onApply(result), icon })：result = { match, ocr, recognizedAt }。
  // icon 是按鈕前的圖示 HTML（由 app.js 的 iconHTML 產生，沒有圖檔時是空字串）。
  // GG.CONFIG.aiSlipPhoto 不是 true 時什麼都不畫。
  function mount(host, opts) {
    release();
    if (!host) return null;
    host.innerHTML = '';
    if (!GG.CONFIG || GG.CONFIG.aiSlipPhoto !== true || !GG.photo || !GG.ai || !GG.PHOTO_TEXT) return null;
    const o = opts || {};
    const TX = GG.PHOTO_TEXT, B = TX.buttons;
    const st = { dead: false, url: null, file: null, rot: 0, busy: false };
    st.drop = () => {
      if (st.url) { URL.revokeObjectURL(st.url); st.url = null; }
      st.file = null;
      st.rot = 0;
    };
    live = st;
    const $ = sel => host.querySelector(sel);
    const draw = html => { host.innerHTML = `<div class="qp">${html}</div>`; };
    const consentHTML = () => `<p class="fine qp-consent" id="qp-consent">${esc(GG.CONFIG.aiSlipPhotoConsent)}</p>`;

    function idle() {
      st.drop();
      draw(`<div class="actions"><button type="button" id="qp-start">${o.icon || ''}${esc(B.photo)}</button></div>`);
      $('#qp-start').onclick = consent;
    }
    function consent() {
      draw(`${consentHTML()}<div class="actions"><button type="button" class="primary" id="qp-agree">${esc(B.agree)}</button>
        <button type="button" id="qp-cancel">${esc(B.cancel)}</button></div>`);
      $('#qp-agree').onclick = () => pickFile();
      $('#qp-cancel').onclick = idle;
    }
    // 同意說明留在選照片上方，使用者選照片時仍看得到。
    function pickFile() {
      st.drop();
      draw(`${consentHTML()}<label class="field"><span>${esc(TX.fileLabel)}</span>
        <input type="file" id="qp-file" accept="image/*" capture="environment"></label>
        <div class="actions"><button type="button" id="qp-cancel">${esc(B.cancel)}</button></div>`);
      const input = $('#qp-file');
      input.onchange = () => {
        const f = input.files && input.files[0];
        input.value = ''; // 不留在 input 裡；照片只放在 st.file
        if (f) preview(f);
      };
      $('#qp-cancel').onclick = idle;
    }
    function preview(file) {
      st.drop();
      st.file = file;
      st.url = URL.createObjectURL(file);
      draw(`<div class="qp-preview"><img id="qp-img" class="qp-rot-0" src="${esc(st.url)}" alt="${esc(TX.previewAlt)}"></div>
        <p class="fine">${esc(TX.previewNote)}</p>
        <p class="fine warn-text" id="qp-msg" role="status"></p>
        <div class="actions"><button type="button" id="qp-rotate">${esc(B.rotate)}</button>
          <button type="button" class="primary" id="qp-send">${esc(B.send)}</button>
          <button type="button" id="qp-retake">${esc(B.retake)}</button>
          <button type="button" id="qp-cancel">${esc(B.cancel)}</button></div>`);
      $('#qp-rotate').onclick = () => {
        st.rot = (st.rot + 90) % 360;
        $('#qp-img').className = 'qp-rot-' + st.rot;
      };
      $('#qp-send').onclick = send;
      $('#qp-retake').onclick = () => pickFile();
      $('#qp-cancel').onclick = idle;
    }
    const say = t => { const m = $('#qp-msg'); if (m) m.textContent = t; };
    const setBusy = on => {
      st.busy = on;
      host.querySelectorAll('button').forEach(b => { b.disabled = on; });
    };
    // 錯誤時留在預覽：表單不動，可以再送或重拍。
    async function send() {
      if (st.busy || !st.file) return;
      setBusy(true);
      say(TX.status.processing);
      const prepared = await GG.photo.prepare(st.file, st.rot);
      if (st.dead) return;
      if (!prepared.ok) { setBusy(false); say(prepared.error); return; }
      say(TX.status.recognizing);
      const res = await GG.ai.recognizeSlip(prepared);
      if (st.dead) return;
      if (!res.ok) { setBusy(false); say(res.error); return; }
      const result = { match: GG.photo.match(res.ocr), ocr: res.ocr, recognizedAt: new Date().toISOString() };
      st.busy = false;
      done();
      if (typeof o.onApply === 'function') o.onApply(result);
    }
    function done() {
      st.drop();
      draw(`<p class="fine" role="status">${esc(TX.doneNote)}</p>
        <div class="actions"><button type="button" id="qp-again">${esc(B.again)}</button></div>`);
      $('#qp-again').onclick = () => pickFile();
    }

    idle();
    return { release };
  }

  GG.uiPhoto = { mount, release };
})();
