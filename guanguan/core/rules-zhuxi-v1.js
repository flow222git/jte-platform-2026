// 變爻規則集 zhuxi-v1:依朱熹《易學啟蒙·考變占》。狀態 pending，經使用者審過才改 verified。
(() => {
  const GG = window.GG = window.GG || {};
  const SRC = 'zhuxi-qimeng-kaobianzhan';
  const META = [
    { id: 'ZX-0', moving: 0, text: '六爻不變：讀本卦卦辭。' },
    { id: 'ZX-1', moving: 1, text: '一爻變：讀本卦這一個動爻的爻辭。' },
    { id: 'ZX-2', moving: 2, text: '二爻變：讀本卦兩個動爻的爻辭，以上面那一爻為主。' },
    { id: 'ZX-3', moving: 3, text: '三爻變：讀本卦與之卦的卦辭，本卦為貞、之卦為悔；原典「前十卦主貞，後十卦主悔」尚未實作，故不標主從。' },
    { id: 'ZX-4', moving: 4, text: '四爻變：讀之卦兩個不變爻的爻辭，以下面那一爻為主。' },
    { id: 'ZX-5', moving: 5, text: '五爻變：讀之卦唯一不變爻的爻辭。' },
    { id: 'ZX-6', moving: 6, text: '六爻全變：乾讀用九、坤讀用六，其他卦讀之卦卦辭。' }
  ].map(m => Object.assign(m, { status: 'pending', sourceId: SRC }));

  const stays = moving => [1, 2, 3, 4, 5, 6].filter(p => moving.indexOf(p) < 0);

  function zhuxiV1(a) {
    const m = a.moving, n = m.length, P = a.primary, C = a.changed;
    let ruleId, readings;
    if (n === 0) {
      ruleId = 'ZX-0'; readings = [{ hex: P, kind: 'judgment', primary: true }];
    } else if (n === 1) {
      ruleId = 'ZX-1'; readings = [{ hex: P, kind: 'line', position: m[0], primary: true }];
    } else if (n === 2) {
      ruleId = 'ZX-2';
      readings = [{ hex: P, kind: 'line', position: m[1], primary: true }, { hex: P, kind: 'line', position: m[0], primary: false }];
    } else if (n === 3) {
      ruleId = 'ZX-3';
      // 原典「前十卦主貞，後十卦主悔」尚未實作，兩讀都不標主從。
      readings = [{ hex: P, kind: 'judgment', primary: false, role: '貞' }, { hex: C, kind: 'judgment', primary: false, role: '悔' }];
    } else if (n === 4) {
      const s = stays(m);
      ruleId = 'ZX-4';
      readings = [{ hex: C, kind: 'line', position: s[0], primary: true }, { hex: C, kind: 'line', position: s[1], primary: false }];
    } else if (n === 5) {
      ruleId = 'ZX-5'; readings = [{ hex: C, kind: 'line', position: stays(m)[0], primary: true }];
    } else {
      ruleId = 'ZX-6';
      readings = (P === 1 || P === 2) ? [{ hex: P, kind: 'yong', primary: true }] : [{ hex: C, kind: 'judgment', primary: true }];
    }
    return {
      ruleSetId: 'zhuxi-v1', ruleId, status: 'pending', readings,
      trace: { movingCount: n, moving: m.slice(), primary: P, changed: C }
    };
  }
  GG.rules = { zhuxiV1, ZHUXI_V1_META: META };
})();
