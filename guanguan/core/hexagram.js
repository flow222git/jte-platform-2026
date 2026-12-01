// 排卦：lines（初爻在前，值 6/7/8/9）→ 本卦/動爻/之卦。以 binary 查 canonical 卦資料，不把二進位當文王序。
(() => {
  const GG = window.GG = window.GG || {};
  let byBin = null, byNum = null;
  function index() {
    if (byBin) return;
    byBin = {}; byNum = {};
    GG.HEXAGRAMS.list.forEach(h => { byBin[h.binary] = h; byNum[h.number] = h; });
  }
  const isYang = v => v === 7 || v === 9;
  const isMoving = v => v === 6 || v === 9;
  function checkLines(lines) {
    if (!Array.isArray(lines) || lines.length !== 6) throw new Error('需要 6 個爻值');
    lines.forEach(v => { if ([6, 7, 8, 9].indexOf(v) < 0) throw new Error('爻值只能是 6/7/8/9，收到 ' + v); });
  }
  function bitsOf(lines) {
    checkLines(lines);
    return lines.map(v => isYang(v) ? '1' : '0').join('');
  }
  function changedBitsOf(lines) {
    return lines.map(v => (isMoving(v) ? !isYang(v) : isYang(v)) ? '1' : '0').join('');
  }
  function byBinary(b) {
    index();
    const h = byBin[b];
    if (!h) throw new Error('查無此卦 ' + b);
    return h;
  }
  function byNumber(n) {
    index();
    const h = byNum[n];
    if (!h) throw new Error('查無此卦序 ' + n);
    return h;
  }
  function analyze(lines) {
    const primaryBinary = bitsOf(lines);
    const moving = [];
    lines.forEach((v, i) => { if (isMoving(v)) moving.push(i + 1); });
    const changedBinary = moving.length ? changedBitsOf(lines) : null;
    return {
      lines: lines.slice(),
      primary: byBinary(primaryBinary).number,
      primaryBinary,
      moving,
      changed: changedBinary ? byBinary(changedBinary).number : null,
      changedBinary
    };
  }
  function text(number, kind, position) {
    const h = byNumber(number);
    if (kind === 'judgment') return { label: '卦辭', original: h.judgment.original, literal: h.judgment.literal };
    if (kind === 'line') {
      const l = h.lines[position - 1];
      if (!l) throw new Error(h.name + ' 沒有第 ' + position + ' 爻');
      return { label: l.original.split(/[:：]/)[0], original: l.original, literal: l.literal };
    }
    if (kind === 'yong') {
      if (!h.yong) throw new Error(h.name + ' 沒有用九/用六');
      return { label: h.yong.label, original: h.yong.original, literal: h.yong.literal };
    }
    throw new Error('未知的經文種類 ' + kind);
  }
  GG.hex = { isYang, isMoving, bitsOf, byBinary, byNumber, analyze, text };
})();
