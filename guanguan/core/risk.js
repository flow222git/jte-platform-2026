// 高風險問句比對：確定性字表，只決定是否顯示提醒，不阻擋起卦。
(() => {
  const GG = window.GG = window.GG || {};
  function flags(question, keywords = GG.CONFIG.riskKeywords) {
    const q = String(question || '');
    const out = [];
    keywords.forEach(k => { if (q.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  GG.risk = { flags };
})();
