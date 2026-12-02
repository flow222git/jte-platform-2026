// 觀觀畫面小零件（擲筊與籤詩）：筊杯圖、籤號干支、詩句排版。只產生 HTML 字串，不碰 DOM、不含使用者文字。
// 線上求籤揭曉前的畫面只用 ganzhiOf（由籤號公式算出），這個檔案不讀 GG.QIAN，也不呼叫 GG.qian.find／snapshot（只引用 GG.qian 的籤系與版本 id）。
(() => {
  const GG = window.GG = window.GG || {};
  const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 六十甲子籤的籤號 → 干支（依天干分組，參考值公式見 constraints.md）：第 1 甲子、第 33 己巳、第 60 癸亥。
  function ganzhiOf(n) {
    if (!Number.isInteger(n) || n < 1 || n > 60) return '';
    const s = Math.floor((n - 1) / 6);
    return STEMS[s] + BRANCHES[(s % 2) + 2 * ((n - 1) % 6)];
  }

  // 依籤系取揭曉前可顯示的干支：只有六十甲子籤有（公式算出）；關帝一百籤的宮位要讀籤詩資料，揭曉前不顯示，回空字串。
  const ganzhiFor = (traditionId, n) => (traditionId === '60jiazi' ? ganzhiOf(n) : '');

  // 一片筊杯（細線月牙）：flat＝平面朝上（留白）、round＝凸面朝上（填色）、其他＝還沒擲（虛線）。
  const SHAPE = 'M8 34 C 20 6, 60 6, 72 34 C 56 25, 24 25, 8 34 Z';
  function pieceSVG(face) {
    const body = face === 'round'
      ? `<path d="${SHAPE}" fill="var(--warn)" fill-opacity=".78" stroke="var(--warn)" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M24 19 C 33 13, 47 13, 56 19" fill="none" stroke="var(--card)" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>`
      : face === 'flat'
        ? `<path d="${SHAPE}" fill="var(--card)" stroke="var(--ink-soft)" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M18 28 C 30 22, 50 22, 62 28" fill="none" stroke="var(--line)" stroke-width="1.2" stroke-linecap="round"/>`
        : `<path d="${SHAPE}" fill="none" stroke="var(--line)" stroke-width="1.6" stroke-dasharray="4 3" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 80 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`;
  }
  function pieceHTML(face) {
    const N = (GG.JIAOBEI_TEXT && GG.JIAOBEI_TEXT.faceName) || {};
    const f = face === 'flat' || face === 'round' ? face : 'blank';
    return `<span class="jb-piece" data-face="${f}"><span class="jb-svg">${pieceSVG(f)}</span><span class="cap">${esc(N[f])}</span></span>`;
  }
  const piecesHTML = (pieces, id) => `<div class="jb-pieces"${id ? ` id="${esc(id)}"` : ''}>${[0, 1].map(i => pieceHTML(pieces ? pieces[i] : null)).join('')}</div>`;

  // 籤詩四句（資料不含標點）：單句後「，」、雙句後「。」，一句一行（手機寬度不會把標點擠到下一行）。
  function poemHTML(lines) {
    const ls = Array.isArray(lines) ? lines : [];
    return ls.map((l, i) => `<p class="qian-line">${esc(l)}${i % 2 === 0 ? '，' : '。'}</p>`).join('');
  }

  GG.uiQian = { ganzhiOf, ganzhiFor, pieceSVG, pieceHTML, piecesHTML, poemHTML, TRADITION: GG.qian.TRADITION, VERSION: GG.qian.VERSION };
})();
