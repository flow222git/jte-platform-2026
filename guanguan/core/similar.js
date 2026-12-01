// 一事不再占：24 小時內相似問題的溫和提醒（不阻擋）。
(() => {
  const GG = window.GG = window.GG || {};
  function normalize(s) { return String(s || '').replace(/[\s\p{P}\p{S}]/gu, ''); }
  function grams(s) {
    const t = normalize(s);
    if (t.length < 2) return t ? [t] : [];
    const g = [];
    for (let i = 0; i < t.length - 1; i++) g.push(t.slice(i, i + 2));
    return g;
  }
  function score(a, b) {
    const A = new Set(grams(a)), B = new Set(grams(b));
    if (!A.size || !B.size) return 0;
    let inter = 0;
    A.forEach(x => { if (B.has(x)) inter++; });
    return inter / (A.size + B.size - inter);
  }
  function findRecent(question, readings, nowIso, cfg = GG.CONFIG) {
    const now = Date.parse(nowIso), win = cfg.similarWindowHours * 3600000;
    let best = null, bestScore = 0;
    (readings || []).forEach(r => {
      const age = now - Date.parse(r.castAt);
      if (!(age >= 0 && age <= win)) return;
      const s = score(question, r.question);
      if (s >= cfg.similarThreshold && s > bestScore) { best = r; bestScore = s; }
    });
    return best ? { reading: best, score: bestScore } : null;
  }
  GG.similar = { normalize, score, findRecent };
})();
