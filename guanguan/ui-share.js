// 分享圖卡的繪圖與預覽面板。內容由 GG.share（core/share.js）整理，這裡只負責畫：
// Canvas 2D 畫 1080×1350（4:5）圖卡，和紙底、墨字、細線，不用 emoji、不載外部 script。
// 圖完全在本機產生，不呼叫網路；PNG 由 Canvas 輸出，不含 EXIF 或位置。
(() => {
  const GG = window.GG = window.GG || {};
  const W = 1080, H = 1350, M = 96;
  // 色票同 guanguan.css 的 :root 代幣（2026-12-07 和紙、墨改版）；line 為 rgba(53,54,49,.2) 疊在 paper 上的實色。
  const C = { paper: '#F2EEE4', card: '#EDE7DA', ink: '#353631', soft: '#5C5950', faint: '#6C675D', line: '#CCC9C0', accent: '#56604A', warn: '#74503C' };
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
    // hexes：'large' 為大版（只對圖說有意義：卦畫在上、圖例在下；沒有圖說的圖卡當成 true），true 為一般大小，
    // 'small' 為縮小卦畫（合參方法圖卡的 AI 段落較長時用）。
    // 圖說（d.diagram）：取代卦畫區塊，左邊標號碼的卦畫、右邊圖例；畫了圖說就省略 covers 裡那幾列白話。
    let dia = null;
    if (lim.hexes && d.diagram) {
      try { dia = diagramLayout((s, f) => { ctx.font = f; return ctx.measureText(s).width; }, d.diagram, width, lim.hexes === 'large' ? 'large' : lim.hexes === 'small' ? 'small' : 'normal'); }
      catch (e) { dia = null; }
    }
    const covered = dia && Array.isArray(d.diagram.covers) ? d.diagram.covers : [];
    const plain = (d.plain || []).filter(p => covered.indexOf(p.label) < 0);
    // 大版上下留白略少（12＋20），讓六爻白話三行的單張圖卡也放得下大版。
    const pad = lim.hexes === 'large' ? [12, 20] : [16, 24];
    if (dia) blocks.push({ t: 'diagram', L: dia, top: pad[0], h: pad[0] + dia.h + pad[1] });
    else if (lim.hexes && d.hexes && d.hexes.length) blocks.push({ t: 'hexes', hexes: d.hexes, small: lim.hexes === 'small', h: lim.hexes === 'small' ? 186 : 252 });
    else if (d.title) blocks.push({ t: 'gap', h: 18 });
    if (d.aiParts) {
      // 合參三段版：各方法結果縮成一兩行小字（放不下就省略），AI 區分綜合結論、各方法、結論建議。
      if (lim.rows && plain.length) text(plain.map(p => p.label + '：' + p.text).join('、'), 28, 400, SANS, C.soft, 2, 6);
      if (lim.parts) {
        rule();
        text(S.aiLabel, 26, 500, SANS, C.accent, 1, 0);
        const last = d.aiParts.length - 1;
        const col = Math.max.apply(null, d.aiParts.map(p => labelW(p.label)));
        d.aiParts.forEach((p, i) => text(p.text, 32, 500, SERIF, C.ink, i === 0 ? lim.parts[0] : i === last ? lim.parts[2] : lim.parts[1], 12, p.label, col));
      }
    } else plain.forEach(p => text(p.text, 36, 500, SERIF, C.ink, lim.plain, 14, p.label));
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
    { plain: 3, ai: 5, syn: 9, hexes: 'large' },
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

  // 圖說版面（純函式，不碰 canvas、不讀 DOM）：measure(text, fontCss) 回文字寬；g 為 GG.share.diagramOf 的結果；
  // width 為可用寬；size 為 'large'（直排：卦畫在上置中、圖例在下）、'normal'、'small'（橫排：卦畫在左、圖例在右）。回傳 { h, prims }，座標相對於區塊左上角。圖元：
  //   {t:'bar', x, y, w, h, accent}                     爻的一段（陰爻兩段）；accent 為動爻（松綠）
  //   {t:'circle', cx, cy, r, n, size}                  號碼圓圈：細線框、紙色底、置中數字（size 為數字字級）
  //   {t:'line', x1, y1, x2, y2, head, tone}            細線；head 為真時在 (x2, y2) 畫箭頭；tone 'accent'|'soft'|'faint'
  //   {t:'path', pts:[[x, y]…], tone}                   折線（梅花框三爻的方括號）
  //   {t:'text', x, y, text, size, weight, family, font, color, align}
  //                                                      y 為字框上緣（字框高 = size）；align 'left'|'center'|'right'
  // 每個圖元另有 part：'hex'（卦畫區）或 'legend'（圖例）。
  const DIA = {
    normal: { bw: 150, bh: 16, gap: 14, tg: 12, r: 17, num: 22, cap: 26, head: 26, body: 24, lhHead: 34, lhBody: 31, item: 12, arrow: 40, col: 36, capGap: 12, lab: 24 },
    large: { bw: 200, bh: 20, gap: 16, tg: 14, r: 20, num: 26, cap: 28, lab: 28, head: 32, body: 30, lhHead: 44, lhBody: 40, item: 0, arrow: 48, col: 16, capGap: 12, sp: 24 },
    small: { bw: 110, bh: 12, gap: 10, tg: 8, r: 15, num: 22, cap: 24, head: 24, body: 24, lhHead: 31, lhBody: 31, item: 10, arrow: 32, col: 28, capGap: 10, lab: 24 }
  };
  function diagramLayout(measure, g, width, size) {
    const K = DIA[size] || DIA.normal, small = size === 'small', large = size === 'large';
    const { bw, bh, gap, tg, r } = K;
    const hexP = [], legP = [];
    const hexes = (g.hexes || []).slice(0, 2);
    const lineMarks = g.lineMarks || [], brackets = g.brackets || [], hexMarks = g.hexMarks || [], arrow = g.arrow || null;
    const labF = font(K.lab, 500, SANS), capF = font(K.cap, 400, SANS);
    const txt = (arr, part, x, y, text, size, weight, fam, color, align) => arr.push({
      t: 'text', x, y, text, size, weight, family: fam, font: font(size, weight, fam), color, align: align || 'left', part
    });
    const circle = (arr, part, cx, cy, n) => arr.push({ t: 'circle', cx, cy, r, n, size: K.num, part });
    // 爻的縱向位置：第 p 爻（1–6，由下到上）；上下卦之間多留 tg。
    const topPad = hexMarks.length ? 2 * r + (large ? 8 : 12) : Math.max(0, Math.ceil(r - bh / 2) + 2);
    const hh = 6 * bh + 5 * gap + tg;
    const Y = p => topPad + (6 - p) * (bh + gap) + (p <= 3 ? tg : 0);
    const YC = p => Y(p) + bh / 2;
    const capW = hexes.map(hx => measure(hx.cap || '', capF));
    // 左側：梅花的方括號＋號碼（含生克箭頭標籤），或六爻世應的號碼＋引線。
    const left0 = lineMarks.filter(m => m.hex === 0 && m.side === 'left');
    // 左側號碼（世、應、你問的事）相鄰兩爻都有時放不下，往左錯開一欄：只錯開到兩圈不相碰的距離（上下錯開，比右側動爻省寬度）。
    // 只有一欄時位置與以前相同。
    const leftPlaced = [];
    left0.slice().sort((a, b) => a.line - b.line).forEach(m => {
      const cy = YC(m.line);
      let col = 0;
      while (leftPlaced.some(p => p.col === col && Math.abs(p.cy - cy) < 2 * r + 2)) col++;
      leftPlaced.push({ m, cy, col });
    });
    const leftCols = leftPlaced.reduce((a, p) => Math.max(a, p.col + 1), 1);
    const leftStep = Math.ceil(Math.sqrt(Math.max(0, (2 * r + 2) * (2 * r + 2) - (bh + gap) * (bh + gap)))) + 1;
    let leftCx = r + 1 + (leftCols - 1) * leftStep, bx = 0, hexX = 0;
    const biHe = !!(arrow && arrow.from == null);
    const lw = arrow && arrow.label ? measure(arrow.label, labF) : 0;
    if (brackets.length) {
      leftCx = Math.ceil(Math.max(r + 1, biHe ? lw / 2 + 1 : lw + 7));
      bx = Math.ceil(leftCx + Math.max(r, biHe ? lw / 2 : 0) + 8);
      hexX = bx + 12;
    } else if (left0.length) hexX = Math.ceil(leftCx + r + 16);
    hexX = Math.max(hexX, Math.ceil(((capW[0] || 0) - bw) / 2) + 1);
    // 右側：動爻號碼；相鄰兩爻都動時圓圈放不下，改交錯成兩欄（第二欄加引線）。
    const hexR0 = hexX + bw;
    const placed = [];
    lineMarks.filter(m => m.hex === 0 && m.side === 'right').slice().sort((a, b) => a.line - b.line).forEach(m => {
      const cy = YC(m.line);
      let col = 0;
      while (placed.some(p => p.col === col && Math.abs(p.cy - cy) < 2 * r + 2)) col++;
      placed.push({ m, cy, col });
    });
    const cols = placed.reduce((a, p) => Math.max(a, p.col + 1), 0);
    const colX = c => hexR0 + 10 + r + c * (2 * r + 4);
    const rightEnd = cols ? colX(cols - 1) + r : hexR0;
    const xs = [hexX];
    let ax1 = 0, ax2 = 0;
    if (hexes.length > 1) { ax1 = rightEnd + 12; ax2 = ax1 + K.arrow; xs.push(ax2 + 12); }
    // 爻
    hexes.forEach((hx, i) => {
      const mv = Array.isArray(hx.moving) ? hx.moving : [];
      for (let p = 1; p <= 6; p++) {
        const v = hx.lines[p - 1], accent = mv.indexOf(p) >= 0 || v === 6 || v === 9, y = Y(p);
        if (v === 7 || v === 9) hexP.push({ t: 'bar', x: xs[i], y, w: bw, h: bh, accent, part: 'hex' });
        else {
          hexP.push({ t: 'bar', x: xs[i], y, w: bw * 0.42, h: bh, accent, part: 'hex' });
          hexP.push({ t: 'bar', x: xs[i] + bw * 0.58, y, w: bw * 0.42, h: bh, accent, part: 'hex' });
        }
      }
      txt(hexP, 'hex', xs[i] + bw / 2, topPad + hh + K.capGap, hx.cap || '', K.cap, 400, SANS, C.soft, 'center');
    });
    // 梅花：方括號與號碼；兩個號碼之間的生克箭頭（比和只標字）。
    const bc = {};
    brackets.forEach(b => {
      const y1 = Y(Math.max(b.from, b.to)), y2 = Y(Math.min(b.from, b.to)) + bh;
      hexP.push({ t: 'path', pts: [[hexX - 4, y1], [bx, y1], [bx, y2], [hexX - 4, y2]], tone: 'faint', part: 'hex' });
      bc[b.n] = { cx: leftCx, cy: (y1 + y2) / 2 };
      circle(hexP, 'hex', leftCx, (y1 + y2) / 2, b.n);
    });
    if (arrow && arrow.label) {
      if (biHe) {
        const cs = Object.keys(bc).map(k => bc[k]);
        if (cs.length >= 2) txt(hexP, 'hex', leftCx, (cs[0].cy + cs[1].cy) / 2 - K.lab / 2, arrow.label, K.lab, 500, SANS, C.accent, 'center');
      } else if (bc[arrow.from] && bc[arrow.to]) {
        const f = bc[arrow.from], t = bc[arrow.to], dir = t.cy > f.cy ? 1 : -1;
        hexP.push({ t: 'line', x1: leftCx, y1: f.cy + dir * (r + 3), x2: leftCx, y2: t.cy - dir * (r + 3), head: true, tone: 'accent', part: 'hex' });
        txt(hexP, 'hex', leftCx - 6, (f.cy + t.cy) / 2 - K.lab / 2, arrow.label, K.lab, 500, SANS, C.accent, 'right');
      }
    }
    // 六爻世應：號碼在左，一小段引線接到爻。
    left0.forEach(m => {
      const p = leftPlaced.find(q => q.m === m), cx = leftCx - p.col * leftStep;
      circle(hexP, 'hex', cx, p.cy, m.n);
      hexP.push({ t: 'line', x1: cx + r + 2, y1: p.cy, x2: hexX - 4, y2: p.cy, tone: 'faint', part: 'hex' });
    });
    placed.forEach(p => {
      const cx = colX(p.col);
      if (p.col > 0) hexP.push({ t: 'line', x1: hexR0 + 3, y1: p.cy, x2: cx - r - 2, y2: p.cy, tone: 'faint', part: 'hex' });
      circle(hexP, 'hex', cx, p.cy, p.m.n);
    });
    // 號碼標整個卦：卦的正上方置中。
    hexMarks.forEach(m => { if (xs[m.hex] != null) circle(hexP, 'hex', xs[m.hex] + bw / 2, r + 1, m.n); });
    // 本卦 → 變卦（之卦）的箭頭，畫在上下卦之間的高度。
    if (hexes.length > 1) {
      const my = (Y(4) + bh + Y(3)) / 2;
      hexP.push({ t: 'line', x1: ax1, y1: my, x2: ax2, y2: my, head: true, tone: 'soft', part: 'hex' });
    }
    const hexRight = Math.ceil(Math.max(rightEnd, xs[xs.length - 1] + bw, xs.reduce((a, x, i) => Math.max(a, x + bw / 2 + capW[i] / 2), 0)));
    const hexH = topPad + hh + K.capGap + K.cap + 2;
    // 圖例：號碼圓圈＋標題（墨色、較重）＋說明（淡色）。縮小版與大版放得下就同一行。
    // 大版的圖例在卦畫下方、靠左佔滿寬度；其餘在卦畫右邊。
    const legX = large ? 0 : hexRight + K.col, tx = legX + 2 * r + (large ? 14 : 12), tw = width - tx;
    const hf = font(K.head, 500, SANS), bf = font(K.body, 400, SANS), sp = K.sp || Math.round(K.body * 0.6);
    let ly = 0;
    // 圖例換行：wrapLines 會讓避頭的標點（如「）」「、」）掛在行尾而超出右緣。只在這種情況改排：
    // 標點連同前一個字一起換到下一行（連著好幾個標點就一起帶下去，行首不放標點）；改排後超過兩行、
    // 仍超出右緣或行首仍是標點，就維持原樣。沒有超出右緣的圖例結果與 wrapLines 相同。
    // 全卦掃描（tests/share.tests.js）確認沒有你問的事的 4096 組爻排出來與加這條規則以前完全相同。
    const legWrap = (text, f) => {
      const m = s => measure(s, f), ls = wrapLines(m, text, tw, 2);
      if (!ls.some(l => m(l) > tw)) return ls;
      const out = [];
      let cur = '';
      Array.from(String(text || '')).forEach(ch => {
        if (!cur || m(cur + ch) <= tw) { cur += ch; return; }
        const cs = Array.from(cur);
        let j = cs.length - 1;
        if (NO_START.indexOf(ch) >= 0) while (j > 0 && NO_START.indexOf(cs[j]) >= 0) j--;
        if (NO_START.indexOf(ch) >= 0 && j > 0) { out.push(cs.slice(0, j).join('')); cur = cs.slice(j).join('') + ch; }
        else { out.push(cur); cur = ch; }
      });
      if (cur) out.push(cur);
      const ok = out.length <= 2 && !out.some(l => m(l) > tw || NO_START.indexOf(Array.from(l)[0]) >= 0);
      return ok ? out : ls;
    };
    // 兩行內排得完整、不超出右緣
    const fits = (ls, text, f) => ls.join('') === String(text || '') && !ls.some(l => measure(l, f) > tw);
    (g.legend || []).forEach((it, i) => {
      if (i) ly += K.item;
      const top = ly;
      const hw = measure(it.head, hf);
      if ((small || large) && hw + sp + measure(it.text, bf) <= tw) {
        txt(legP, 'legend', tx, ly + (K.lhHead - K.head) / 2, it.head, K.head, 500, SANS, C.ink);
        txt(legP, 'legend', tx + hw + sp, ly + (K.lhHead - K.body) / 2, it.text, K.body, 400, SANS, C.soft);
        ly += K.lhHead;
      } else {
        // 你問的事那一條帶 headShort（稱呼換成「你問的事」）：完整標題兩行排不下時改用，爻位與六親照寫
        let hl = legWrap(it.head, hf);
        if (it.headShort && !fits(hl, it.head, hf)) {
          const sl = legWrap(it.headShort, hf);
          if (fits(sl, it.headShort, hf)) hl = sl;
        }
        hl.forEach(ln => { txt(legP, 'legend', tx, ly + (K.lhHead - K.head) / 2, ln, K.head, 500, SANS, C.ink); ly += K.lhHead; });
        legWrap(it.text, bf).forEach(ln => { txt(legP, 'legend', tx, ly + (K.lhBody - K.body) / 2, ln, K.body, 400, SANS, C.soft); ly += K.lhBody; });
      }
      circle(legP, 'legend', legX + r, top + K.lhHead / 2, it.n);
    });
    const shift = (arr, dx, dy) => arr.forEach(p => {
      if (p.t === 'circle') { p.cx += dx; p.cy += dy; }
      else if (p.t === 'line') { p.x1 += dx; p.x2 += dx; p.y1 += dy; p.y2 += dy; }
      else if (p.t === 'path') p.pts.forEach(q => { q[0] += dx; q[1] += dy; });
      else { p.x += dx; p.y += dy; }
    });
    let h;
    if (large) {
      // 卦畫水平置中；圖例接在卦畫下方。
      h = Math.ceil(hexH + K.col + ly);
      shift(hexP, Math.max(0, Math.floor((width - hexRight) / 2)), 0);
      shift(legP, 0, hexH + K.col);
    } else {
      // 橫排：兩邊取較高者，另一邊垂直置中。
      h = Math.ceil(Math.max(hexH, ly));
      shift(hexP, 0, Math.floor((h - hexH) / 2));
      shift(legP, 0, Math.floor((h - ly) / 2));
    }
    return { h, prims: hexP.concat(legP) };
  }

  function drawDiagram(ctx, x, y, L) {
    ctx.save();
    const tone = t => (t === 'accent' ? C.accent : t === 'soft' ? C.soft : C.faint);
    L.prims.forEach(p => {
      if (p.t === 'bar') { ctx.fillStyle = p.accent ? C.accent : C.ink; ctx.fillRect(x + p.x, y + p.y, p.w, p.h); }
      else if (p.t === 'line' || p.t === 'path') {
        const pts = p.t === 'line' ? [[p.x1, p.y1], [p.x2, p.y2]] : p.pts;
        ctx.strokeStyle = tone(p.tone); ctx.lineWidth = 2; ctx.lineJoin = 'miter';
        ctx.beginPath();
        pts.forEach((q, i) => (i ? ctx.lineTo(x + q[0], y + q[1]) : ctx.moveTo(x + q[0], y + q[1])));
        ctx.stroke();
        if (p.head) {
          const a = Math.atan2(p.y2 - p.y1, p.x2 - p.x1), hx = x + p.x2, hy = y + p.y2;
          ctx.fillStyle = tone(p.tone);
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - 11 * Math.cos(a) + 6 * Math.sin(a), hy - 11 * Math.sin(a) - 6 * Math.cos(a));
          ctx.lineTo(hx - 11 * Math.cos(a) - 6 * Math.sin(a), hy - 11 * Math.sin(a) + 6 * Math.cos(a));
          ctx.closePath(); ctx.fill();
        }
      } else if (p.t === 'circle') {
        ctx.beginPath(); ctx.arc(x + p.cx, y + p.cy, p.r, 0, Math.PI * 2);
        ctx.fillStyle = C.paper; ctx.fill();
        ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = C.accent; ctx.font = font(p.size, 500, SANS);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(p.n), x + p.cx, y + p.cy + 1);
        ctx.textBaseline = 'alphabetic';
      } else if (p.t === 'text') {
        ctx.font = p.font; ctx.fillStyle = p.color; ctx.textAlign = p.align; ctx.textBaseline = 'alphabetic';
        ctx.fillText(p.text, x + p.x, y + p.y + p.size * 0.88);
      }
    });
    ctx.restore();
  }

  // 畫圖卡；logo 為已載入的暫用標誌 Image（可為 null，頁尾只畫文字）。回傳實際用的限制（測試用）。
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
      else if (b.t === 'diagram') drawDiagram(ctx, M, y + b.top, b.L);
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
    const I = GG.ICONS && GG.ICONS.mark;
    if (!I) { res(null); return; }
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'assets/icons/' + I.file + '?v=' + GG.ICONS.v;
  });
  // 等字型：頁面 CSS 已載入思源宋體與黑體，這裡確保圖卡用到的字重可用；最多等 2.5 秒，逾時就用系統字型。
  // 網頁字型依字元分段載入，所以要用圖卡上實際的字去載。
  const textOf = d => [d.sessionOf, d.page, d.aiTitle, d.aiText, d.methodName, d.date, d.question, d.title, d.subtitle, d.tag, d.aiKey, GG.SHARE_TEXT.aiLabel, GG.SHARE_TEXT.questionPrefix,
    d.footer && d.footer.motto, d.footer && d.footer.url].concat((d.plain || []).map(p => p.label + '：' + p.text + '、'), (d.hexes || []).map(h => h.cap),
    (d.aiParts || []).map(p => p.label + p.text), diagramText(d.diagram)).filter(Boolean).join('');
  // 圖說會畫到的字：圖例標題與說明、箭頭標籤、卦名小字、號碼。
  const diagramText = g => (g && typeof g === 'object' ? [].concat((g.legend || []).map(x => x.head + x.text), (g.hexes || []).map(h => h.cap),
    g.arrow && g.arrow.label, '123456') : []);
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

  // colors／SANS 給判讀頁的圖說 SVG（ui-diagram.js）沿用同一套宣紙／墨／松綠。
  GG.shareUI = { W, H, wrapLines, draw, open, close, fontsReady, diagramLayout, colors: C, SANS, NO_START };
})();
