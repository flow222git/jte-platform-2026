// 分享圖卡的繪圖與預覽面板。內容由 GG.share（core/share.js）整理，這裡只負責畫：
// Canvas 2D 畫 1080×1350（4:5）圖卡，宣紙底、墨字、松綠細線，不用 emoji、不載外部 script。
// 圖完全在本機產生，不呼叫網路；PNG 由 Canvas 輸出，不含 EXIF 或位置。
(() => {
  const GG = window.GG = window.GG || {};
  const W = 1080, H = 1350, M = 96;
  const C = { paper: '#f6f3ec', card: '#fffdf8', ink: '#23211c', soft: '#5c574c', faint: '#938c7e', line: '#e4ddcf', accent: '#3a5a52', warn: '#9a6a4a' };
  const SERIF = '"Noto Serif TC","Songti TC","PMingLiU",serif';
  const SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  const NO_START = '，。、；：！？）」』》〉…,.;:!?)';

  // 中文逐字換行：measure(str) 回寬度；行首不放標點（標點留在上一行尾）；超過 maxLines 時最後一行補「…」。
  function wrapLines(measure, text, width, maxLines) {
    const chars = Array.from(String(text || '').replace(/\s*\n\s*/g, ''));
    const lines = [];
    let cur = '';
    chars.forEach(ch => {
      if (cur && measure(cur + ch) > width && NO_START.indexOf(ch) < 0) { lines.push(cur); cur = ch; }
      else cur += ch;
    });
    if (cur) lines.push(cur);
    if (!maxLines || lines.length <= maxLines) return lines;
    const out = lines.slice(0, maxLines);
    let last = out[maxLines - 1];
    while (last && measure(last + '…') > width) last = Array.from(last).slice(0, -1).join('');
    out[maxLines - 1] = last + '…';
    return out;
  }

  const font = (size, w, fam) => `${w} ${size}px ${fam}`;

  // 版面：依限制（每段白話行數、AI 行數、要不要卦畫）算出要畫的區塊與總高度；放不下就逐步縮。
  function layout(ctx, d, lim) {
    const blocks = [];
    const width = W - 2 * M;
    const labelW = l => { ctx.font = font(26, 500, SANS); return Math.ceil(ctx.measureText(l).width) + 24; };
    const text = (str, size, w, fam, color, maxLines, gapAfter, label, fixedIndent) => {
      // label：左側小字標籤（松綠、黑體），內文從標籤右邊起排；fixedIndent 讓同一組段落對齊同一欄。
      const indent = label ? (fixedIndent || labelW(label)) : 0;
      ctx.font = font(size, w, fam);
      const lines = wrapLines(s => ctx.measureText(s).width, str, width - indent, maxLines);
      const lh = Math.round(size * 1.5);
      blocks.push({ t: 'text', lines, size, w, fam, color, lh, label, indent, h: lines.length * lh + (gapAfter || 0) });
    };
    const rule = () => blocks.push({ t: 'rule', h: 44 });
    const S = GG.SHARE_TEXT;
    // 頁首：合參的方法圖卡前面加「多法合參・」；頁碼畫在右上（draw）。
    text((d.sessionOf ? d.sessionOf + '・' : '') + d.methodName + (d.date ? '・' + d.date : ''), 30, 500, SANS, C.accent, 1, 10);
    rule();
    text(d.questionShown ? S.questionPrefix + d.question : d.question, 34, 500, SERIF, d.questionShown ? C.soft : C.faint, 2, 0);
    rule();
    if (d.title) text(d.title + (d.tag ? '（' + d.tag + '）' : ''), 60, 700, SERIF, C.ink, 2, 4);
    if (d.subtitle) text(d.subtitle, 32, 400, SANS, C.soft, 1, 4);
    // hexes：true 為一般大小，'small' 為縮小卦畫（合參方法圖卡的 AI 段落較長時用）。
    if (lim.hexes && d.hexes && d.hexes.length) blocks.push({ t: 'hexes', hexes: d.hexes, small: lim.hexes === 'small', h: lim.hexes === 'small' ? 186 : 252 });
    else if (d.title) blocks.push({ t: 'gap', h: 18 });
    if (d.aiParts) {
      // 合參三段版：各方法結果縮成一兩行小字（放不下就省略），AI 區分綜合結論、各方法、結論建議。
      if (lim.rows && d.plain && d.plain.length) text(d.plain.map(p => p.label + '：' + p.text).join('、'), 28, 400, SANS, C.soft, 2, 6);
      if (lim.parts) {
        rule();
        text(S.aiLabel, 26, 500, SANS, C.accent, 1, 0);
        const last = d.aiParts.length - 1;
        const col = Math.max.apply(null, d.aiParts.map(p => labelW(p.label)));
        d.aiParts.forEach((p, i) => text(p.text, 32, 500, SERIF, C.ink, i === 0 ? lim.parts[0] : i === last ? lim.parts[2] : lim.parts[1], 12, p.label, col));
      }
    } else (d.plain || []).forEach(p => text(p.text, 36, 500, SERIF, C.ink, lim.plain, 14, p.label));
    if (d.aiText && lim.syn) {
      // 合參的方法圖卡：合參 AI 對這個方法的完整段落。
      rule();
      text(d.aiTitle || S.aiLabel, 26, 500, SANS, C.accent, 1, 0);
      text(d.aiText, 32, 500, SERIF, C.ink, lim.syn, 0);
    }
    if (!d.aiParts && d.aiKey && lim.ai) {
      rule();
      text(S.aiLabel, 26, 500, SANS, C.accent, 1, 0);
      text(d.aiKey, 36, 500, SERIF, C.ink, lim.ai, 0);
    }
    return { blocks, h: blocks.reduce((a, b) => a + b.h, 0) };
  }
  // syn：合參方法圖卡的 AI 段落行數上限。
  const LIMITS = [
    { plain: 3, ai: 5, syn: 9, hexes: true }, { plain: 2, ai: 4, syn: 7, hexes: true }, { plain: 3, ai: 5, syn: 9, hexes: 'small' },
    { plain: 2, ai: 4, syn: 7, hexes: 'small' }, { plain: 2, ai: 4, syn: 9, hexes: false },
    { plain: 2, ai: 3, syn: 7, hexes: false }, { plain: 1, ai: 3, syn: 6, hexes: false }, { plain: 1, ai: 2, syn: 4, hexes: false },
    { plain: 1, ai: 0, syn: 3, hexes: false }
  ];
  // 合參三段版的限制：parts 為［綜合結論、每種方法、結論建議］的行數上限；rows 為要不要列各方法結果。
  const PART_LIMITS = [
    { rows: true, parts: [3, 2, 4] }, { rows: true, parts: [3, 2, 3] }, { rows: true, parts: [2, 2, 2] }, { rows: false, parts: [3, 2, 3] },
    { rows: false, parts: [2, 2, 2] }, { rows: false, parts: [2, 1, 2] }, { rows: false, parts: [1, 1, 1] }, { rows: false, parts: null }
  ];

  function drawHexes(ctx, hexes, y, small) {
    const bw = small ? 130 : 170, bh = small ? 12 : 16, gap = small ? 9 : 13, colGap = small ? 100 : 120;
    const total = hexes.length * bw + (hexes.length - 1) * colGap;
    let x = (W - total) / 2;
    hexes.forEach(hx => {
      for (let i = 5; i >= 0; i--) {
        const v = hx.lines[i], yy = y + (5 - i) * (bh + gap);
        ctx.fillStyle = v === 6 || v === 9 ? C.accent : C.ink;
        if (v === 7 || v === 9) ctx.fillRect(x, yy, bw, bh);
        else { ctx.fillRect(x, yy, bw * 0.42, bh); ctx.fillRect(x + bw * 0.58, yy, bw * 0.42, bh); }
      }
      ctx.fillStyle = C.soft; ctx.font = font(26, 400, SANS); ctx.textAlign = 'center';
      ctx.fillText(hx.cap, x + bw / 2, y + 6 * (bh + gap) + (small ? 30 : 34));
      ctx.textAlign = 'left';
      x += bw + colGap;
    });
  }

  // 畫圖卡；logo 為已載入的 Image（可為 null，頁尾只畫文字）。回傳實際用的限制（測試用）。
  function draw(canvas, d, logo) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.textBaseline = 'alphabetic';
    const footTop = H - 236;
    const list = d.aiParts ? PART_LIMITS : LIMITS;
    let L = null, lim = list[list.length - 1];
    for (const x of list) { const l = layout(ctx, d, x); if (M + l.h <= footTop - 20) { L = l; lim = x; break; } }
    if (!L) L = layout(ctx, d, lim);
    let y = M;
    L.blocks.forEach(b => {
      if (b.t === 'rule') { ctx.fillStyle = C.line; ctx.fillRect(M, y + 20, W - 2 * M, 2); }
      else if (b.t === 'hexes') drawHexes(ctx, b.hexes, y + 16, b.small);
      else if (b.t === 'text') {
        if (b.label) { ctx.font = font(26, 500, SANS); ctx.fillStyle = C.accent; ctx.fillText(b.label, M, y + b.size - 3); }
        ctx.font = font(b.size, b.w, b.fam); ctx.fillStyle = b.color;
        b.lines.forEach((ln, i) => ctx.fillText(ln, M + (b.indent || 0), y + b.size + i * b.lh));
      }
      y += b.h;
    });
    if (d.page) { ctx.font = font(26, 400, SANS); ctx.fillStyle = C.faint; ctx.textAlign = 'right'; ctx.fillText(d.page, W - M, M + 27); ctx.textAlign = 'left'; }
    // 頁尾：細線、logo、標語、網址。
    ctx.fillStyle = C.line; ctx.fillRect(M, footTop, W - 2 * M, 2);
    let tx = M;
    if (logo && logo.naturalWidth) { ctx.drawImage(logo, M, footTop + 40, 130, 130); tx = M + 160; }
    ctx.fillStyle = C.accent; ctx.font = font(36, 500, SERIF);
    ctx.fillText(d.footer.motto, tx, footTop + 98);
    ctx.fillStyle = C.faint; ctx.font = font(24, 400, SANS);
    ctx.fillText(d.footer.url, tx, footTop + 148);
    return lim;
  }

  const loadLogo = () => new Promise(res => {
    const I = GG.ICONS && GG.ICONS.logo;
    if (!I) { res(null); return; }
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'assets/icons/' + I.file + '?v=' + GG.ICONS.v;
  });
  // 等字型：頁面 CSS 已載入思源宋體與黑體，這裡確保圖卡用到的字重可用；最多等 2.5 秒，逾時就用系統字型。
  // 網頁字型依字元分段載入，所以要用圖卡上實際的字去載。
  const textOf = d => [d.sessionOf, d.page, d.aiTitle, d.aiText, d.methodName, d.date, d.question, d.title, d.subtitle, d.tag, d.aiKey, GG.SHARE_TEXT.aiLabel, GG.SHARE_TEXT.questionPrefix,
    d.footer && d.footer.motto, d.footer && d.footer.url].concat((d.plain || []).map(p => p.label + '：' + p.text + '、'), (d.hexes || []).map(h => h.cap),
    (d.aiParts || []).map(p => p.label + p.text)).filter(Boolean).join('');
  function fontsReady(d) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const t = textOf(d) + '…（）';
    const all = Promise.all([font(60, 700, SERIF), font(36, 500, SERIF), font(30, 500, SANS), font(26, 400, SANS)].map(f => document.fonts.load(f, t))).catch(() => {});
    return Promise.race([all, new Promise(r => setTimeout(r, 2500))]);
  }
  const toBlob = canvas => new Promise(res => { try { canvas.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); } });

  // 預覽面板：box 為放面板的容器；getData(showQuestion) 回一張圖卡內容或一組（合參多張）；
  // name 為下載檔名，或 (i, n) => 檔名。分享時一次帶出全部圖；下載時逐張存。再按一次按鈕會收起。
  function open(box, getData, name) {
    const S = GG.SHARE_TEXT;
    if (box.firstChild) { close(box); return; }
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const nameOf = (i, n) => (typeof name === 'function' ? name(i, n) : name);
    const panel = el('section', 'share-panel'); panel.id = 'share-panel';
    panel.setAttribute('aria-labelledby', 'share-h');
    panel.appendChild(el('h3', null, S.title)).id = 'share-h';
    panel.appendChild(el('p', 'fine', S.hint));
    const lab = el('label', 'share-q');
    const cb = el('input'); cb.type = 'checkbox'; cb.id = 'share-q';
    lab.appendChild(cb); lab.appendChild(document.createTextNode(S.showQuestion));
    panel.appendChild(lab);
    const strip = el('div', 'share-imgs'); strip.id = 'share-imgs';
    panel.appendChild(strip);
    const count = el('p', 'fine share-count'); count.id = 'share-count'; count.hidden = true;
    panel.appendChild(count);
    const msg = el('p', 'notice warn'); msg.id = 'share-msg'; msg.hidden = true; msg.setAttribute('role', 'status');
    panel.appendChild(msg);
    const actions = el('div', 'actions');
    const go = el('button', 'primary', S.share); go.type = 'button'; go.id = 'share-go'; go.hidden = true;
    const dl = el('button', null, S.download); dl.type = 'button'; dl.id = 'share-dl'; dl.disabled = true;
    const cl = el('button', null, S.close); cl.type = 'button'; cl.id = 'share-close';
    actions.appendChild(go); actions.appendChild(dl); actions.appendChild(cl);
    panel.appendChild(actions);
    box.appendChild(panel);
    let blobs = [], urls = [], seq = 0;
    const say = t => { msg.textContent = t; msg.hidden = !t; };
    const release = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };
    const filesOf = () => blobs.map((b, i) => new File([b], nameOf(i, blobs.length), { type: 'image/png' }));
    async function redraw() {
      const my = ++seq;
      dl.disabled = true; go.hidden = true; say('');
      const raw = getData(cb.checked);
      const list = Array.isArray(raw) ? raw : [raw];
      const [logo] = await Promise.all([loadLogo(), Promise.all(list.map(fontsReady))]);
      if (my !== seq || !panel.isConnected) return;
      const out = [];
      for (const d of list) {
        const canvas = document.createElement('canvas');
        draw(canvas, d, logo);
        const b = await toBlob(canvas);
        if (my !== seq || !panel.isConnected) return;
        if (!b) { say(S.drawFailed); return; }
        out.push(b);
      }
      release();
      blobs = out;
      urls = out.map(b => URL.createObjectURL(b));
      // 重畫時沿用原本的 img（張數變了才增刪），預覽不會跳動。
      while (strip.children.length > urls.length) strip.lastChild.remove();
      urls.forEach((u, i) => {
        let img = strip.children[i];
        if (!img) { img = el('img', 'share-img'); img.width = W; img.height = H; strip.appendChild(img); }
        if (i === 0) img.id = 'share-img';
        img.alt = urls.length > 1 ? S.previewAltN(i + 1, urls.length) : S.previewAlt;
        img.src = u;
      });
      strip.classList.toggle('many', urls.length > 1);
      count.hidden = urls.length < 2;
      count.textContent = urls.length > 1 ? S.countNote(urls.length) : '';
      dl.disabled = false;
      go.hidden = !(navigator.canShare && navigator.share && navigator.canShare({ files: filesOf() }));
    }
    cb.onchange = redraw;
    dl.onclick = () => {
      urls.forEach((u, i) => {
        const a = el('a'); a.href = u; a.download = nameOf(i, urls.length); a.style.display = 'none';
        document.body.appendChild(a); a.click(); a.remove();
      });
    };
    go.onclick = async () => {
      if (!blobs.length) return;
      try { await navigator.share({ files: filesOf() }); }
      catch (e) { if (!e || e.name !== 'AbortError') say(S.shareFailed); }
    };
    cl.onclick = () => close(box);
    panel._release = () => { seq++; release(); };
    panel.scrollIntoView && panel.scrollIntoView({ block: 'nearest' });
    return redraw();
  }
  function close(box) {
    const p = box.querySelector('#share-panel');
    if (p && p._release) p._release();
    box.textContent = '';
  }

  GG.shareUI = { W, H, wrapLines, draw, open, close, fontsReady };
})();
