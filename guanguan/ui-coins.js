// 觀觀畫面小零件：古錢圖、六爻堆疊與蓍草三變。只產生 HTML 字串，不碰 DOM、不含使用者文字。
// 古錢 SVG 與爻條樣式移植自 ven-i/index.html（coinSVG 約第 1387 行、yaoSymbol 約第 1491 行）。
(() => {
  const GG = window.GG = window.GG || {};
  const POS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  const LINE_NAME = { 6: '老陰（變爻）', 7: '少陽', 8: '少陰', 9: '老陽（變爻）' };

  // 方孔古錢（單色）：state = 'blank' | 'yang'（正面=3）| 'yin'（反面=2）
  function coinSVG(stt) {
    const col = stt === 'yang' ? 'var(--accent)' : (stt === 'yin' ? 'var(--ink-faint)' : 'var(--line)');
    const marks = stt === 'yang'
      ? `<g stroke="${col}" stroke-width="2" stroke-linecap="round">
        <line x1="30" y1="9" x2="30" y2="15"/><line x1="30" y1="45" x2="30" y2="51"/>
        <line x1="9" y1="30" x2="15" y2="30"/><line x1="45" y1="30" x2="51" y2="30"/></g>`
      : (stt === 'yin'
        ? `<g stroke="${col}" stroke-width="2" stroke-linecap="round" opacity=".7">
          <line x1="20" y1="20" x2="24" y2="24"/><line x1="40" y1="20" x2="36" y2="24"/>
          <line x1="20" y1="40" x2="24" y2="36"/><line x1="40" y1="40" x2="36" y2="36"/></g>`
        : '');
    const fill = stt === 'blank' ? 'none' : (stt === 'yang' ? 'var(--accent-soft)' : 'var(--paper)');
    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <circle cx="30" cy="30" r="27" fill="${fill}" stroke="${col}" stroke-width="2.5"/>
      <rect x="22" y="22" width="16" height="16" rx="1.5" fill="var(--paper)" stroke="${col}" stroke-width="2.5"/>
      ${marks}</svg>`;
  }
  const faceOf = c => (c === 3 ? 'yang' : 'yin');

  // 一條爻：陽=整條、陰=斷開；變爻在右側標記（老陽 ×、老陰 ○）。
  function yaoHTML(v, i, label) {
    const yang = GG.hex.isYang(v), moving = GG.hex.isMoving(v);
    const bar = yang ? '<span class="yseg"></span>' : '<span class="yseg"></span><span class="ygap"></span><span class="yseg"></span>';
    const name = POS[i] + '，' + LINE_NAME[v];
    return `<li class="yao" aria-label="${name}">${label ? `<span class="ynum">${POS[i]}</span>` : ''}<span class="ybar">${bar}</span><span class="ychange" aria-hidden="true">${moving ? (yang ? '×' : '○') : ''}</span></li>`;
  }

  // 六爻堆疊：資料由初爻起，畫面由上爻往下排。slots=true 時沒擲的爻畫灰色空位。
  function stackHTML(values, opts) {
    const o = Object.assign({ slots: false, label: true, cls: '' }, opts);
    let out = '';
    for (let i = 5; i >= 0; i--) {
      if (values[i] != null) out += yaoHTML(values[i], i, o.label);
      else if (o.slots) out += `<li class="yao empty" aria-label="${POS[i]}，還沒擲">${o.label ? `<span class="ynum">${POS[i]}</span>` : ''}<span class="ybar"><span class="yseg"></span></span><span class="ychange"></span></li>`;
    }
    return `<ol class="yao-stack ${o.cls}" aria-label="卦象，由上爻到初爻">${out}</ol>`;
  }

  // 每爻結果文字，例：「第 2 爻：9 · 老陽（變爻）」
  const resultText = (n, sum) => `第 ${n} 爻：${sum} · ${LINE_NAME[sum]}`;

  // 大衍筮法一爻的三變（GG.yarrow.line 的結果）：每一變的分堆、掛一、餘數與剩下的策數。line 為空時顯示起始的四十九策。
  const CHANGE = ['第一變', '第二變', '第三變'];
  const n = x => (Number.isInteger(x) ? x : '');
  function yarrowHTML(line, fresh) {
    if (!line || !Array.isArray(line.changes)) {
      return '<div class="ys-idle"><span class="ys-count">49</span> 策，分成兩堆後開始第一變</div>';
    }
    let before = 49;
    const rows = line.changes.map((c, i) => {
      const s = c.split || [], r = c.remainders || [];
      const row = `<li class="${fresh ? 'fresh' : ''}" style="${fresh ? 'animation-delay:' + (i * 0.25) + 's' : ''}">
        <span class="ys-n">${CHANGE[i]}</span>
        <span class="ys-do">${n(before)} 策分 ${n(s[0])}｜${n(s[1])}，掛一，餘 ${n(r[0])}、${n(r[1])}，去 ${n(c.removed)}</span>
        <span class="ys-left">剩 <b>${n(c.after)}</b> 策</span></li>`;
      before = c.after;
      return row;
    }).join('');
    return `<ol class="ys" aria-label="三變過程">${rows}</ol>`;
  }
  const yarrowResultText = (k, line) => `第 ${k} 爻：${line.changes[2].after} 策 ÷ 4 ＝ ${line.value} · ${LINE_NAME[line.value]}`;

  GG.ui = { POS, LINE_NAME, coinSVG, faceOf, yaoHTML, stackHTML, resultText, yarrowHTML, yarrowResultText };
})();
