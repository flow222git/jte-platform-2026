// 判讀頁的圖說區塊（六爻、梅花易數）：與分享圖卡同一份圖說（GG.share.diagramOf）。
// 卦畫用 SVG，版面只有 GG.shareUI.diagramLayout 一個來源（取 'large' 的 part==='hex' 圖元轉成 SVG）；
// 圖例用 HTML <ol>，螢幕閱讀器讀得到、字級跟著頁面。不用 inline style，文字一律跳脫。
(() => {
  const GG = window.GG = window.GG || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => (Math.round(v * 100) / 100).toString();
  const PAD = 6;

  let ctx = null;
  const measure = (text, font) => {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    ctx.font = font;
    return ctx.measureText(String(text)).width;
  };

  function svgOf(prims, label) {
    const UI = GG.shareUI, C = UI.colors, SANS = UI.SANS;
    const tone = t => (t === 'accent' ? C.accent : t === 'soft' ? C.soft : C.faint);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
    const out = [];
    prims.forEach(p => {
      if (p.t === 'bar') {
        grow(p.x, p.y, p.x + p.w, p.y + p.h);
        out.push(`<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(p.w)}" height="${num(p.h)}" fill="${p.accent ? C.accent : C.ink}"/>`);
      } else if (p.t === 'line') {
        grow(Math.min(p.x1, p.x2) - 6, Math.min(p.y1, p.y2) - 6, Math.max(p.x1, p.x2) + 6, Math.max(p.y1, p.y2) + 6);
        const c = tone(p.tone);
        out.push(`<line x1="${num(p.x1)}" y1="${num(p.y1)}" x2="${num(p.x2)}" y2="${num(p.y2)}" stroke="${c}" stroke-width="2"/>`);
        if (p.head) {
          // 箭頭：與 drawDiagram 同形（長 11、半寬 6 的實心三角形），尖端在 (x2, y2)。
          const a = Math.atan2(p.y2 - p.y1, p.x2 - p.x1), hx = p.x2, hy = p.y2;
          const pts = [[hx, hy],
            [hx - 11 * Math.cos(a) + 6 * Math.sin(a), hy - 11 * Math.sin(a) - 6 * Math.cos(a)],
            [hx - 11 * Math.cos(a) - 6 * Math.sin(a), hy - 11 * Math.sin(a) + 6 * Math.cos(a)]];
          out.push(`<path d="M${pts.map(q => num(q[0]) + ' ' + num(q[1])).join('L')}Z" fill="${c}"/>`);
        }
      } else if (p.t === 'path') {
        p.pts.forEach(q => grow(q[0] - 1, q[1] - 1, q[0] + 1, q[1] + 1));
        out.push(`<polyline points="${p.pts.map(q => num(q[0]) + ',' + num(q[1])).join(' ')}" fill="none" stroke="${tone(p.tone)}" stroke-width="2" stroke-linejoin="miter"/>`);
      } else if (p.t === 'circle') {
        grow(p.cx - p.r - 1, p.cy - p.r - 1, p.cx + p.r + 1, p.cy + p.r + 1);
        out.push(`<circle cx="${num(p.cx)}" cy="${num(p.cy)}" r="${num(p.r)}" fill="${C.paper}" stroke="${C.accent}" stroke-width="2"/>`);
        out.push(`<text x="${num(p.cx)}" y="${num(p.cy + 1)}" text-anchor="middle" dominant-baseline="central" font-family="${esc(SANS)}" font-size="${p.size}" font-weight="500" fill="${C.accent}">${esc(p.n)}</text>`);
      } else if (p.t === 'text') {
        const w = measure(p.text, p.font);
        const left = p.align === 'center' ? p.x - w / 2 : p.align === 'right' ? p.x - w : p.x;
        grow(left, p.y, left + w, p.y + p.size);
        const anchor = p.align === 'center' ? 'middle' : p.align === 'right' ? 'end' : 'start';
        // 與 Canvas 同一條基線：字框上緣 y 往下 0.88 個字級。
        out.push(`<text x="${num(p.x)}" y="${num(p.y + p.size * 0.88)}" text-anchor="${anchor}" font-family="${esc(p.family)}" font-size="${p.size}" font-weight="${esc(p.weight)}" fill="${esc(p.color)}">${esc(p.text)}</text>`);
      }
    });
    if (!out.length || !isFinite(x0)) return '';
    const vx = Math.floor(x0 - PAD), vy = Math.floor(y0 - PAD), vw = Math.ceil(x1 + PAD) - vx, vh = Math.ceil(y1 + PAD) - vy;
    return `<svg class="diagram-fig" xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}" role="img" aria-label="${esc(label)}">${out.join('')}</svg>`;
  }

  function html(g) {
    try {
      if (!g || !Array.isArray(g.hexes) || !g.hexes.length || !Array.isArray(g.legend) || !GG.shareUI || !GG.shareUI.diagramLayout) return '';
      const D = GG.DIAGRAM_TEXT;
      const L = GG.shareUI.diagramLayout(measure, g, 888, 'large');
      const label = D.figLabel(g.hexes.map(h => String(h.cap || '')).filter(Boolean), g.legend.map(it => +it.n).filter(n => isFinite(n)));
      const svg = svgOf(L.prims.filter(p => p.part === 'hex'), label);
      if (!svg) return '';
      const items = g.legend.map(it => `<li><span class="diagram-n" aria-hidden="true">${esc(it.n)}</span><span class="diagram-head">${esc(it.head)}</span>${it.text ? `<span class="diagram-text">${esc(it.text)}</span>` : ''}</li>`).join('');
      return `<section class="diagram" id="diagram" aria-labelledby="diagram-h">
          <h3 class="diagram-h" id="diagram-h">${esc(D.title)}</h3>
          ${svg}
          <ol class="diagram-legend">${items}</ol>
        </section>`;
    } catch (e) { return ''; }
  }

  GG.diagramUI = { html };
})();
