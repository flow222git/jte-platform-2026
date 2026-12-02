// 一問一席：同一個問題、事先定好要用哪幾種方法的席。純函式，無 DOM。
// 開席後計畫不可追加；問事紀錄（readingIds）只能依序占位。
(() => {
  const GG = window.GG = window.GG || {};

  function newId() {
    const b = new Uint8Array(6);
    crypto.getRandomValues(b);
    return 'ggs-' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  const copy = x => JSON.parse(JSON.stringify(x));

  // 只接受 live 方法，且起卦方式必須是該方法的 castOptions 之一；不符就丟錯。
  function checkPlanned(list) {
    if (!Array.isArray(list) || list.length < 1) throw new Error('席至少要選一種方法');
    const seen = [];
    return list.map(p => {
      const id = p && p.id;
      const m = GG.methods.get(id);
      if (!m) throw new Error('未知的方法：' + id);
      if (m.status !== 'live') throw new Error('方法尚未開放：' + id);
      if (seen.indexOf(id) >= 0) throw new Error('方法重複：' + id);
      if (!m.castOptions.some(o => o.id === p.castOption)) throw new Error('起卦方式不屬於' + m.name + '：' + p.castOption);
      seen.push(id);
      return { id, castOption: p.castOption };
    });
  }

  function create(input) {
    const i = input || {};
    const question = String(i.question || '').trim();
    if (!question) throw new Error('請先寫下要問的事');
    const s = {
      id: i.id || newId(),
      schema: 1,
      createdAt: i.createdAt || new Date().toISOString(),
      timezone: i.timezone,
      question,
      plannedMethods: checkPlanned(i.plannedMethods),
      readingIds: [],
      status: 'open',
      synthesis: []
    };
    if (i.suggestion) s.suggestion = copy(i.suggestion);
    return s;
  }

  // 照計畫順序，回下一個還沒占位的方法；全部占完回 null。
  function next(session) {
    const n = (session.readingIds || []).length;
    const p = session.plannedMethods[n];
    return p ? { id: p.id, castOption: p.castOption } : null;
  }

  GG.session = { create, next };
})();
